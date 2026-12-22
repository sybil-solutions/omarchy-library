pragma ComponentBehavior: Bound

import QtQuick
import Quickshell
import Quickshell.Io
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "Model.js" as Model

// A library reader in the Omarchy bar. The bar widget is the book mark; the
// panel is the book. This file owns where the reader is and what is
// remembered (place, highlights, bookmarks, notes), and hands the drawing to
// one view at a time: Pages sets a reading part on pages, Library is the
// shelf, SearchView searches the open book. Card and full screen are the same
// panel at two sizes.
Panel {
  id: root
  moduleName: "sero.library"
  ipcTarget: "sero.library"
  property bool alwaysLoad: false
  implicitWidth: button.implicitWidth
  implicitHeight: button.implicitHeight

  Theme {
    id: theme
    bar: root.bar
    serif: literata.status === FontLoader.Ready ? literata.name : theme.ui
    followTheme: root.store.followTheme === true
    language: Model.translationLanguage(root.translation ? root.translation.id : root.translationId)
  }

  readonly property string stateDir: Quickshell.env("HOME") + "/.local/state/omarchy/sero.library"
  property bool storageReady: false
  readonly property string statePath: stateDir + "/library.json"

  property bool stateLoaded: false
  property bool shelfLoaded: false
  property bool used: false
  property var store: defaultState()
  property var shelf: ({ groups: [], books: [], recommended: [] })
  property string translationId: "notes-underground"
  property var translation: null
  property string loadingId: ""
  property bool loading: false
  property string loadError: ""
  property string book: "notes-underground"
  property int chapter: 1
  property int selectedVerse: 0
  // read · library · search · keys
  property string mode: "read"
  property bool typeOpen: false
  property bool editingNote: false
  property string notice: ""
  property bool fullscreen: false
  property var pending: null
  property var trail: []
  property var flow: null
  readonly property alias pageView: pages
  readonly property alias searchView: searchView
  readonly property alias libraryView: libraryView
  property var searchIndex: null
  property string searchIndexId: ""

  function defaultState() {
    return {
      version: 1,
      last: { book: "notes-underground", chapter: 1, verse: 0 },
      highlights: {}, bookmarks: {}, notes: {},
      fontSize: 18, followTheme: false, fullscreen: false,
      recent: []
    };
  }

  function dataPath(name) {
    var relative = name === "library.json" ? "data/library.json" : "data/" + name + "/all.json";
    return decodeURIComponent(String(Qt.resolvedUrl(relative)).replace(/^file:\/\//, ""));
  }

  function shelfBook(id) {
    var list = root.shelf.books || [];
    for (var i = 0; i < list.length; i++) if (list[i].book === id) return list[i];
    return null;
  }

  function shelfOrder() {
    return (root.shelf.books || []).map(function(item) { return item.book; });
  }

  FileView {
    id: shelfFile
    path: root.dataPath("library.json")
    printErrors: false
    onLoaded: {
      try {
        var parsed = JSON.parse(text());
        if (parsed && Array.isArray(parsed.books)) {
          root.shelf = parsed;
          root.shelfLoaded = true;
        }
      } catch (e) { root.shelfLoaded = false; }
    }
    onLoadFailed: root.shelfLoaded = false
  }

  FileView {
    id: stateFile
    path: root.storageReady ? root.statePath : ""
    printErrors: false
    onLoaded: {
      if (root.stateLoaded || !root.storageReady) return;
      try { root.applyState(JSON.parse(text())); }
      catch (e) { root.stateLoaded = true; root.started(); }
    }
    onLoadFailed: {
      if (root.storageReady && !root.stateLoaded) {
        root.stateLoaded = true;
        root.started();
      }
    }
  }

  Timer { id: saveTimer; interval: 350; onTriggered: root.saveState() }

  function sanitizeBucket(raw, bucket) {
    var out = {}, clean = raw && typeof raw === "object" ? raw : {};
    for (var key in clean) {
      if (!/^[a-z0-9-]+:\d+:\d+$/.test(key)) continue;
      var value = clean[key];
      if (bucket === "highlights") {
        var colour = parseInt(value, 10);
        if (colour >= 1 && colour <= 6) out[key] = colour;
      } else if (bucket === "bookmarks") {
        var mark = Number(value);
        if (isFinite(mark) && mark > 0) out[key] = Math.floor(mark);
      } else if (bucket === "notes") {
        var note = String(value).replace(/\r\n?/g, "\n").slice(0, 4000);
        if (note.trim()) out[key] = note;
      }
    }
    return out;
  }

  function applyState(raw) {
    var next = defaultState();
    if (raw && typeof raw === "object") {
      var last = raw.last && typeof raw.last === "object" ? raw.last : {};
      if (Model.canonBook(String(last.book))) {
        next.last = {
          book: String(last.book),
          chapter: Math.max(1, parseInt(last.chapter, 10) || 1),
          verse: Math.max(0, parseInt(last.verse, 10) || 0)
        };
      }
      next.highlights = root.sanitizeBucket(raw.highlights, "highlights");
      next.bookmarks = root.sanitizeBucket(raw.bookmarks, "bookmarks");
      next.notes = root.sanitizeBucket(raw.notes, "notes");
      next.fontSize = Model.clamp(parseInt(raw.fontSize, 10) || root.standardFont, root.smallestFont, root.largestFont);
      next.followTheme = raw.followTheme === true;
      next.fullscreen = raw.fullscreen === true;
      var recent = Array.isArray(raw.recent) ? raw.recent : [];
      for (var i = 0; i < recent.length && next.recent.length < 12; i++) {
        var place = recent[i];
        if (place && Model.canonBook(String(place.book))) {
          next.recent.push({
            book: String(place.book),
            chapter: Math.max(1, parseInt(place.chapter, 10) || 1),
            verse: Math.max(0, parseInt(place.verse, 10) || 0),
            at: Number(place.at) || 0
          });
        }
      }
    }
    root.store = next;
    root.translationId = next.last.book;
    root.book = next.last.book;
    root.chapter = next.last.chapter;
    root.selectedVerse = next.last.verse;
    root.stateLoaded = true;
    root.started();
  }

  function started() {
    if (root.opened || root.alwaysLoad) {
      if (root.opened) {
        root.used = true;
        root.fullscreen = root.store.fullscreen === true;
      }
      root.ensureTranslation();
      if (root.opened) root.focusKeys();
    }
  }

  function saveState() {
    if (!root.stateLoaded || !root.used) return;
    var saved = {
      version: 1,
      last: { book: root.book, chapter: root.chapter, verse: root.selectedVerse },
      highlights: root.store.highlights,
      bookmarks: root.store.bookmarks,
      notes: root.store.notes,
      fontSize: root.store.fontSize,
      followTheme: root.store.followTheme === true,
      fullscreen: root.store.fullscreen === true,
      recent: root.store.recent || []
    };
    stateFile.setText(JSON.stringify(saved, null, 2) + "\n");
  }

  function saveSoon() { saveTimer.restart(); }

  function update(changes) {
    root.store = Object.assign({}, root.store, changes);
    root.saveSoon();
  }

  // ---- Loading an edition --------------------------------------------
  function ensureTranslation() {
    if (!root.storageReady && !root.alwaysLoad) return;
    if (root.translation && root.translation.id === root.translationId) {
      root.rebuild();
      return;
    }
    if (root.loading && root.loadingId === root.translationId) return;
    root.loading = true;
    root.loadError = "";
    root.loadingId = root.translationId;
    bookFile.path = root.dataPath(root.translationId);
  }

  FileView {
    id: bookFile
    printErrors: false
    onLoaded: {
      var parsed = null;
      try { parsed = JSON.parse(text()); }
      catch (e) {
        root.loadError = "This book’s text could not be read.";
        console.warn("Library: invalid JSON for", root.translationId, String(e));
      }
      if (parsed) root.adopt(parsed);
      else { root.loading = false; root.loadingId = ""; }
    }
    onLoadFailed: {
      root.loading = false;
      root.loadingId = "";
      root.loadError = "Could not open this book from the local library.";
      console.warn("Library: failed to load", root.translationId, root.dataPath(root.translationId));
    }
  }

  function adopt(data) {
    if (!data || !Array.isArray(data.books) || !Array.isArray(data.chapters)) {
      root.loading = false; root.loadingId = "";
      console.warn("Library: invalid edition schema for", root.translationId);
      return;
    }
    if (String(data.id) !== root.translationId) {
      root.loading = false; root.loadingId = "";
      console.warn("Library: edition id mismatch", root.translationId, data.id);
      return;
    }
    if (!Model.hasBook(data, root.translationId)) {
      root.loading = false;
      root.loadingId = "";
      root.loadError = "This edition is missing from the library data.";
      console.warn("Library: missing book model for", root.translationId);
      return;
    }
    root.translation = data;
    root.loading = false;
    root.loadingId = "";
    root.loadError = "";
    var wanted = root.pending;
    root.pending = null;
    if (wanted && wanted.book === data.id) root.place(wanted.book, wanted.chapter, wanted.verse, "");
    else root.place(data.id, root.chapter, root.selectedVerse, "", true);
  }

  function rebuild() {
    if (!root.translation) { root.flow = null; return; }
    var count = Model.chapterCount(root.translation, root.book);
    if (root.chapter < 1 || root.chapter > count) root.chapter = Model.clamp(root.chapter, 1, Math.max(1, count));
    if (root.selectedVerse > 0 && !Model.verseData(root.translation, root.book, root.chapter, root.selectedVerse))
      root.selectedVerse = 0;
    root.flow = Model.chapterFlow(root.translation, root.book, root.chapter, root.htmlOptions);
  }

  function searchIndexFor(data) {
    if (!data) return [];
    if (root.searchIndexId !== data.id) {
      root.searchIndex = Model.buildSearchIndex(data);
      root.searchIndexId = data.id;
    }
    return root.searchIndex;
  }

  readonly property var htmlOptions: ({
    redLetters: false, plain: theme.plain, rtl: theme.rtl, accent: theme.hex(theme.accent)
  })

  // ---- Moving through a book -----------------------------------------
  function place(bookId, chapterNumber, verseNumber, landing, restoring) {
    if (!root.translation || root.translation.id !== bookId) return;
    var count = Math.max(1, Model.chapterCount(root.translation, bookId));
    var target = Model.clamp(chapterNumber || 1, 1, count);
    var stays = pages.ready && root.book === bookId && root.chapter === target;
    root.book = bookId;
    root.chapter = target;
    root.selectedVerse = verseNumber || 0;
    root.editingNote = false;
    pages.landing = landing || "";
    if (stays && root.selectedVerse > 0) pages.showVerse(root.selectedVerse);
    if (!restoring) root.noteRecent();
    root.rebuild();
    root.saveSoon();
  }

  function goTo(bookId, chapterNumber, verseNumber) {
    if (!Model.canonBook(bookId)) return;
    root.remember();
    root.setMode("read");
    var wanted = root.pending || { book: bookId, chapter: chapterNumber || 1, verse: verseNumber || 0 };
    root.pending = wanted;
    if (!root.translation || root.translation.id !== bookId) {
      root.translationId = bookId;
      root.book = bookId;
      root.chapter = chapterNumber || 1;
      root.selectedVerse = verseNumber || 0;
      root.loading = false;
      root.ensureTranslation();
      return;
    }
    root.pending = null;
    root.place(wanted.book, wanted.chapter, wanted.verse, "");
  }

  function remember() {
    if (!root.translation) return;
    var here = { book: root.book, chapter: root.chapter, verse: root.selectedVerse };
    var trail = root.trail.slice();
    var top = trail.length ? trail[trail.length - 1] : null;
    if (top && top.book === here.book && top.chapter === here.chapter) return;
    trail.push(here);
    if (trail.length > 24) trail.shift();
    root.trail = trail;
  }

  readonly property string backLabel: root.trail.length
    ? titleForPlace(root.trail[root.trail.length - 1]) : ""

  function titleForPlace(place) {
    var info = root.shelfBook(place.book);
    var title = info ? info.title : Model.canonReference(place.book, place.chapter, place.verse);
    var titles = info && info.chapterTitles && info.chapterTitles[place.book];
    var part = titles && titles[place.chapter - 1];
    return part && part !== title ? title + " · " + part : title;
  }

  function goBack() {
    if (!root.trail.length) return;
    var trail = root.trail.slice();
    var there = trail.pop();
    root.trail = trail;
    root.setMode("read");
    root.goTo(there.book, there.chapter, there.verse);
  }

  function noteRecent() {
    root.store = Model.touchPlace(root.store, root.book, root.chapter, root.selectedVerse, Date.now());
    root.saveSoon();
  }

  function stepChapter(delta, landing) {
    if (!root.translation) return false;
    var next = Model.nextChapter(root.translation, root.book, root.chapter, delta);
    if (!next) {
      root.say(delta > 0 ? "The last reading part of this book" : "The first reading part of this book");
      return false;
    }
    root.place(next.book, next.chapter, 0, landing || "");
    return true;
  }

  function stepBook(delta) {
    var order = root.shelfOrder();
    if (!order.length) return;
    var at = order.indexOf(root.book);
    var target = at < 0 ? 0 : at + delta;
    if (target < 0 || target >= order.length) return;
    root.goTo(order[target], 1, 0);
  }

  function turnPage(direction) {
    if (!pages.ready) return;
    if (pages.turn(direction)) return;
    root.stepChapter(direction, direction < 0 ? "last" : "");
  }

  function moveSelection(delta) {
    var numbers = pages.verseNumbers || [];
    if (!numbers.length) return;
    var at = numbers.indexOf(root.selectedVerse);
    if (at < 0) at = delta > 0 ? 0 : numbers.length - 1;
    else at = Math.max(0, Math.min(numbers.length - 1, at + delta));
    root.selectVerse(numbers[at]);
  }

  function selectVerse(number) {
    if (!number) { root.selectedVerse = 0; root.saveSoon(); return; }
    root.selectedVerse = number;
    pages.showVerse(number);
    root.saveSoon();
  }

  // ---- Marks and notes ------------------------------------------------
  function chapterMarks(bucket) {
    var map = {}, source = bucket || {};
    var prefix = root.book + ":" + root.chapter + ":";
    for (var key in source) {
      if (key.indexOf(prefix) !== 0) continue;
      var verse = parseInt(key.slice(prefix.length), 10);
      if (verse > 0) map[verse] = source[key];
    }
    return map;
  }

  readonly property var verseHighlights: chapterMarks(root.store.highlights)
  readonly property var verseBookmarks: chapterMarks(root.store.bookmarks)
  readonly property var verseNotes: chapterMarks(root.store.notes)

  readonly property var bookmarkList: {
    var out = [], marks = root.store.bookmarks || {};
    for (var key in marks) {
      var parts = String(key).split(":");
      if (parts.length !== 3) continue;
      var book = parseInt(parts[1], 10), verse = parseInt(parts[2], 10);
      if (book > 0 && verse > 0) out.push({ book: parts[0], chapter: book, verse: verse, key: key });
    }
    out.sort(function(a, b) { return Number(marks[b.key] || 0) - Number(marks[a.key] || 0); });
    return out.slice(0, 8);
  }

  readonly property string chapterTitle: root.translation
    ? Model.partTitle(root.translation, root.book, root.chapter) : ""
  readonly property string selectedReference: root.translation
    ? Model.referenceLabel(root.translation, root.book, root.chapter, root.selectedVerse) : ""
  readonly property var previousPlace: root.translation ? Model.nextChapter(root.translation, root.book, root.chapter, -1) : null
  readonly property var nextPlace: root.translation ? Model.nextChapter(root.translation, root.book, root.chapter, 1) : null
  readonly property bool singleChapter: Model.chapterCount(root.translation, root.book) < 2

  function selectedKey() {
    return root.selectedVerse > 0 ? Model.verseKey(root.book, root.chapter, root.selectedVerse) : "";
  }

  function selectedVerseData() {
    return root.selectedVerse > 0 ? Model.verseData(root.translation, root.book, root.chapter, root.selectedVerse) : null;
  }

  function setHighlight(color) {
    var key = root.selectedKey();
    if (!key) { root.say("Select a passage first: j or a click"); return; }
    var nextVal = (color === 0 || root.store.highlights[key] === color) ? 0 : color;
    root.store = Model.touchMark(root.store, "highlights", key, nextVal, Date.now());
    root.saveSoon();
  }

  function toggleBookmark() {
    var key = root.selectedKey();
    if (!key) { root.say("Select a passage first: j or a click"); return; }
    var nextVal = root.store.bookmarks[key] ? 0 : Date.now();
    root.store = Model.touchMark(root.store, "bookmarks", key, nextVal, Date.now());
    root.saveSoon();
    root.say(root.store.bookmarks[key] ? "Bookmarked " + root.selectedReference : "Bookmark removed");
  }

  function startNote() {
    if (!root.selectedVerse) { root.say("Select a passage first: j or a click"); return; }
    root.editingNote = true;
    Qt.callLater(function() {
      noteField.text = root.store.notes[root.selectedKey()] || "";
      noteField.forceActiveFocus();
      noteField.selectAll();
    });
  }

  function cancelNote() { root.editingNote = false; root.focusKeys(); }

  function commitNote() {
    var key = root.selectedKey();
    if (!key) return;
    var trimmed = noteField.text.trim();
    root.store = Model.touchMark(root.store, "notes", key, trimmed, Date.now());
    root.saveSoon();
    root.editingNote = false;
    root.say(root.store.notes[key] ? "Note saved" : "Note removed");
    root.focusKeys();
  }

  function copyVerse() {
    var item = root.selectedVerseData();
    if (!item) { root.say("Select a passage first: j or a click"); return; }
    var reference = Model.referenceLabel(root.translation, root.book, root.chapter, root.selectedVerse, item[1]);
    copyProc.command = ["wl-copy", Model.plainText(item) + "\n— " + reference];
    copyProc.running = true;
    root.say("Copied " + reference);
  }

  function copyReference() {
    copyProc.command = ["wl-copy", root.selectedVerse > 0 ? root.selectedReference : root.chapterTitle];
    copyProc.running = true;
  }

  // ---- Text size and colours -----------------------------------------
  readonly property int smallestFont: 14
  readonly property int largestFont: 30
  readonly property int standardFont: 18
  readonly property int fontSize: root.store.fontSize || root.standardFont

  function setFont(size) {
    var next = Model.clamp(Math.round(size), root.smallestFont, root.largestFont);
    if (next === root.fontSize) {
      root.say(next === root.largestFont ? next + " px · the largest" : next + " px · the smallest");
      return;
    }
    root.update({ fontSize: next });
    root.say(next + " px");
  }

  function adjustFont(delta) { root.setFont(root.fontSize + delta); }
  function resetFont() { root.setFont(root.standardFont); }

  function setFollowTheme(follow) {
    if ((root.store.followTheme === true) === follow) return;
    root.update({ followTheme: follow });
    root.say(follow ? "The colours of the Omarchy theme" : "The Library colours");
  }

  function toggleType() {
    root.typeOpen = !root.typeOpen;
    root.focusKeys();
  }

  function toggleFullscreen(force) {
    var next = force === undefined ? !root.fullscreen : force === true;
    if (next === root.fullscreen) return;
    root.fullscreen = next;
    root.update({ fullscreen: next });
    root.focusKeys();
  }

  function hide(asCard) {
    if (asCard === true && root.fullscreen) {
      root.fullscreen = false;
      root.update({ fullscreen: false });
    }
    root.close();
  }

  function say(text) {
    root.notice = text;
    noticeTimer.restart();
  }

  // ---- Modes and keyboard --------------------------------------------
  function focusKeys() {
    Qt.callLater(function() {
      if (root.typeOpen) catcher.forceActiveFocus();
      else if (root.editingNote) noteField.forceActiveFocus();
      else if (root.mode === "library" && libraryView.pane === "list") libraryView.focusList();
      else if (root.mode === "search") searchView.focusField();
      else catcher.forceActiveFocus();
    });
  }

  function setMode(next) {
    root.typeOpen = false;
    root.editingNote = false;
    root.mode = next;
    if (next !== "library" && next !== "search") root.focusKeys();
  }

  function toggleMode(next) {
    if (root.mode === next) { root.setMode("read"); return; }
    root.setMode(next);
  }

  function openLibrary(jump) {
    root.setMode("library");
    libraryView.show(jump === true);
  }

  function openSearch() {
    root.setMode("search");
    Qt.callLater(searchView.show);
  }

  function back() {
    if (root.editingNote) { root.cancelNote(); return; }
    if (root.typeOpen) { root.toggleType(); return; }
    if (root.mode === "library") { libraryView.back(); return; }
    if (root.mode !== "read") { root.setMode("read"); return; }
    if (root.fullscreen) { root.toggleFullscreen(false); return; }
    root.close();
  }

  function handleMove(dx, dy) {
    if (root.typeOpen) {
      if (dx) root.adjustFont(dx);
      return;
    }
    if (root.mode === "read") {
      if (dy) root.moveSelection(dy);
      if (dx) root.turnPage(dx);
    } else if (root.mode === "library") libraryView.move(dx, dy);
    else if (root.mode === "search") searchView.move(dy);
    else if (root.mode === "keys" && dy) keysView.scroll(dy);
  }

  function handleReturn() {
    if (root.typeOpen) root.toggleType();
    else if (root.mode === "read") { if (root.selectedVerse > 0) root.copyVerse(); }
    else if (root.mode === "library") libraryView.activate();
    else if (root.mode === "search") searchView.open(searchView.cursor);
  }

  function handleSpace(modifiers) {
    if (root.typeOpen) root.toggleType();
    else if (root.mode === "read") root.turnPage(modifiers & Qt.ShiftModifier ? -1 : 1);
    else if (root.mode === "library") libraryView.activate();
  }

  function handleText(text, modifiers) {
    if (modifiers & (Qt.ControlModifier | Qt.AltModifier | Qt.MetaModifier)) return;
    var key = text.toLowerCase();
    if (root.typeOpen) {
      if (text === "+" || text === "=") root.adjustFont(1);
      else if (text === "-" || text === "_") root.adjustFont(-1);
      else if (text === "0") root.resetFont();
      else if (key === "o") root.setFollowTheme(root.store.followTheme !== true);
      else if (key === "a") root.toggleType();
      return;
    }
    if (root.mode === "library") { libraryView.typed(text); return; }
    if (root.mode === "search") return;
    if (root.mode !== "read") return;
    if (key === "g") root.openLibrary(true);
    else if (key === "c") root.openLibrary(false);
    else if (text === "/") root.openSearch();
    else if (text === "?") root.toggleMode("keys");
    else if (key === "b") root.toggleBookmark();
    else if (key === "n") root.startNote();
    else if (key === "y") root.copyVerse();
    else if (key === "f") root.toggleFullscreen();
    else if (key === "a") root.toggleType();
    else if (key === "o") root.setFollowTheme(root.store.followTheme !== true);
    else if (text === "+" || text === "=") root.adjustFont(1);
    else if (text === "-" || text === "_") root.adjustFont(-1);
    else if (text === "[") root.stepChapter(-1);
    else if (text === "]") root.stepChapter(1);
    else if (text === "{") root.stepBook(-1);
    else if (text === "}") root.stepBook(1);
    else if (text >= "1" && text <= "6") root.setHighlight(parseInt(text, 10));
    else if (text === "0") root.setHighlight(0);
    else if (text === "\b" || text === "\u007f") root.goBack();
  }

  function handleKey(event) {
    if (root.mode !== "read") return;
    if ((event.modifiers & Qt.ControlModifier) && !(event.modifiers & (Qt.AltModifier | Qt.MetaModifier))) {
      if (event.key === Qt.Key_Plus || event.key === Qt.Key_Equal) { root.adjustFont(1); event.accepted = true; }
      else if (event.key === Qt.Key_Minus || event.key === Qt.Key_Underscore) { root.adjustFont(-1); event.accepted = true; }
      else if (event.key === Qt.Key_0 || event.key === Qt.Key_ParenRight) { root.resetFont(); event.accepted = true; }
      return;
    }
    if (root.typeOpen) return;
    if (event.key === Qt.Key_PageDown) { root.turnPage(1); event.accepted = true; }
    else if (event.key === Qt.Key_PageUp) { root.turnPage(-1); event.accepted = true; }
    else if (event.key === Qt.Key_Home) { pages.showPage(0); event.accepted = true; }
    else if (event.key === Qt.Key_End) { pages.showPage(pages.pageCount - 1); event.accepted = true; }
  }

  // ---- Bar lifecycle -------------------------------------------------
  onOpenedChanged: {
    if (root.opened) {
      root.started();
    } else {
      root.editingNote = false;
      root.typeOpen = false;
      root.mode = "read";
      root.notice = "";
      root.saveState();
    }
  }

  onBookChanged: saveSoon()
  onChapterChanged: saveSoon()
  onSelectedVerseChanged: saveSoon()

  Component.onCompleted: storageSetup.running = true

  Process {
    id: storageSetup
    command: ["sh", "-c",
      'umask 077; dir="$1"; ' +
      '[ ! -L "$dir" ] || exit 1; ' +
      'mkdir -p "$dir" || exit 1; ' +
      'chmod 700 "$dir" || exit 1; ' +
      '[ ! -L "$dir/library.json" ] || exit 1; ' +
      '[ ! -f "$dir/library.json" ] || chmod 600 "$dir/library.json" || exit 1',
      "sh", root.stateDir]
    onExited: function(code) {
      if (code === 0) root.storageReady = true;
      else root.say("Library: could not make its state directory private");
    }
  }

  Timer { id: noticeTimer; interval: 2200; onTriggered: root.notice = "" }
  Process { id: copyProc }

  FontLoader { id: literata; source: Qt.resolvedUrl("fonts/Literata.ttf") }
  FontLoader { id: literataItalic; source: Qt.resolvedUrl("fonts/Literata-Italic.ttf") }

  BarIconButton {
    id: button
    anchors.fill: parent
    bar: root.bar
    foreground: root.barForeground
    tooltipText: "Library · " + (root.chapterTitle !== "" ? root.chapterTitle : "Reading")
    iconComponent: Component {
      Book {
        size: Style.bar.iconSize
        color: button.active && button.useActiveColor ? button.activeColor : button.foreground
      }
    }
    onPressed: function(mouseButton) {
      if (mouseButton === Qt.LeftButton) root.toggle();
      else if (mouseButton === Qt.MiddleButton) root.copyReference();
    }
  }

  component NavButton: Item {
    id: nav
    required property string label
    required property string keyHint
    required property string glyph
    required property bool active
    signal clicked()
    width: frame.narrow ? Style.space(29) : navText.implicitWidth + Style.space(20)
    height: parent.height

    Text {
      id: navText
      anchors.centerIn: parent
      textFormat: Text.PlainText
      text: frame.narrow ? nav.glyph : nav.label
      font.family: frame.narrow ? theme.icons : theme.ui
      font.pixelSize: theme.body
      font.weight: nav.active ? Font.Bold : Font.Medium
      color: nav.active || navMouse.containsMouse ? theme.accent : theme.muted
    }

    Rectangle {
      visible: nav.active
      anchors.bottom: parent.bottom
      anchors.horizontalCenter: parent.horizontalCenter
      width: frame.narrow ? parent.width : navText.width
      height: Style.space(3)
      color: theme.accent
    }

    PanelToolTip {
      visible: navMouse.containsMouse
      text: nav.label + " (" + nav.keyHint + ")"
      fontFamily: theme.ui
    }

    MouseArea {
      id: navMouse
      anchors.fill: parent
      hoverEnabled: true
      cursorShape: Qt.PointingHandCursor
      onClicked: nav.clicked()
    }
  }

  component ToolButton: PanelActionButton {
    property bool lit: false
    foreground: lit ? theme.accent : theme.soft
    hoverColor: theme.accent
    fontFamily: theme.icons
    size: Style.space(frame.narrow ? 28 : 32)
    hasCursor: lit
  }

  component WindowButton: PanelActionButton {
    anchors.verticalCenter: parent ? parent.verticalCenter : undefined
    size: Style.space(frame.narrow ? 28 : 32)
    foreground: theme.soft
    hoverColor: theme.accent
    fontFamily: theme.icons
  }

  component ChapterLink: Item {
    id: link
    property var target: null
    property int direction: 1
    readonly property string label: target
      ? Model.partTitle(root.translation, target.book, target.chapter) : ""
    visible: target !== null
    width: linkRow.implicitWidth + Style.space(16)
    height: Style.space(26)

    Rectangle {
      anchors.fill: parent
      radius: theme.smallRadius
      color: linkMouse.containsMouse ? theme.hover : "transparent"
    }

    Row {
      id: linkRow
      anchors.centerIn: parent
      spacing: Style.space(7)
      layoutDirection: link.direction < 0 ? Qt.LeftToRight : Qt.RightToLeft
      Text {
        anchors.verticalCenter: parent.verticalCenter
        textFormat: Text.PlainText
        text: link.direction < 0 ? "‹" : "›"
        color: linkMouse.containsMouse ? theme.strong : theme.muted
        font.family: theme.serif
        font.pixelSize: Style.font.heading
      }
      Text {
        anchors.verticalCenter: parent.verticalCenter
        width: Math.min(implicitWidth, Math.max(0, frame.width * 0.24 - Style.space(38)))
        elide: Text.ElideRight
        textFormat: Text.PlainText
        text: link.label
        color: linkMouse.containsMouse ? theme.strong : theme.soft
        font.family: theme.ui
        font.pixelSize: theme.caption + 1
      }
    }

    MouseArea {
      id: linkMouse
      anchors.fill: parent
      hoverEnabled: true
      cursorShape: Qt.PointingHandCursor
      onClicked: root.stepChapter(link.direction)
    }
  }

  component Stage: Item {
    property string name: ""
    readonly property bool current: root.mode === name
    anchors.fill: parent
    visible: opacity > 0
    opacity: current ? 1 : 0
    Behavior on opacity {
      enabled: parent.visible
      NumberAnimation { duration: Style.duration(150); easing.type: Easing.OutCubic }
    }
  }

  KeyboardPanel {
    id: panel
    anchorItem: button
    owner: root
    bar: root.bar
    open: root.opened
    focusTarget: catcher
    centerOnBar: true
    padding: 0
    margin: root.fullscreen ? 0 : Style.gapsOut
    gap: root.fullscreen ? 0 : Style.gapsOut
    contentWidth: root.fullscreen
      ? panel.availableCardWidth
      : panel.fittedContentWidth(Style.space(760))
    contentHeight: root.fullscreen
      ? panel.availableCardHeight
      : panel.fittedContentHeight(Style.space(640))
    borderSpec: {
      var spec = Border.surfaceSpec("popups", "border", Commons.Color.popups.border, Math.max(1, Style.space(2)));
      return theme.followTheme ? spec
        : { color: theme.edge, widths: spec.widths, gradient: { colors: [], angle: 0, enabled: false } };
    }

    Rectangle {
      anchors.fill: parent
      color: theme.paper
      radius: Style.cornerRadius
    }

    Item {
      id: keyRoot
      anchors.fill: parent
      Keys.onPressed: function(event) { root.handleKey(event) }

      PanelKeyCatcher {
        id: catcher
        anchors.fill: parent
        blocked: noteField.activeFocus || libraryView.editing || searchView.editing
        property bool returned: false
        onMoveRequested: function(dx, dy) { root.handleMove(dx, dy) }
        onCloseRequested: root.back()
        onReturnRequested: { returned = true; root.handleReturn(); }
        onActivateRequested: function(modifiers) {
          if (returned) { returned = false; return; }
          root.handleSpace(modifiers);
        }
        onTabRequested: function(direction) {
          if (root.mode === "library") libraryView.focusList();
          else if (root.mode === "read" && !root.typeOpen) root.stepBook(direction);
        }
        onTextKey: function(text, modifiers) { root.handleText(text, modifiers); }
      }

      Item {
        id: frame
        width: Math.min(parent.width, Style.space(1560))
        height: parent.height
        anchors.horizontalCenter: parent.horizontalCenter
        readonly property bool narrow: width < Style.space(580)
        readonly property int margin: Style.space(narrow ? 14 : root.fullscreen ? 36 : 24)

        Item {
          id: header
          height: Style.space(frame.narrow ? 58 : root.fullscreen ? 80 : 68)
          anchors { left: parent.left; right: parent.right; top: parent.top }

          Rectangle {
            anchors { left: parent.left; right: parent.right; bottom: parent.bottom }
            height: theme.hairline
            color: theme.rule
          }

          Item {
            id: placeBlock
            anchors.left: parent.left
            anchors.leftMargin: frame.margin
            anchors.right: tools.left
            anchors.rightMargin: Style.space(12)
            anchors.verticalCenter: parent.verticalCenter
            height: parent.height
            clip: true

            Book {
              id: mark
              anchors.verticalCenter: parent.verticalCenter
              size: Style.space(frame.narrow ? 22 : 28)
              color: theme.accent
            }

            Column {
              anchors.left: mark.right
              anchors.leftMargin: Style.space(10)
              anchors.right: parent.right
              anchors.verticalCenter: parent.verticalCenter
              spacing: Style.space(3)

              Text {
                width: parent.width
                textFormat: Text.PlainText
                text: root.mode === "library" ? "Bookshelf"
                  : root.mode === "keys" ? "Keyboard shortcuts"
                  : root.mode === "search" ? "Find a passage"
                  : pages.bookTitle || "Library"
                color: placeMouse.containsMouse ? theme.accent : theme.strong
                font.family: theme.ui
                font.pixelSize: frame.narrow ? theme.heading : theme.heading + 3
                font.weight: Font.Bold
                font.letterSpacing: -0.4
                elide: Text.ElideRight
              }

              Text {
                visible: text !== ""
                width: parent.width
                textFormat: Text.PlainText
                text: root.mode === "search" ? pages.bookTitle
                  : root.mode === "read" && root.chapterTitle !== pages.bookTitle ? root.chapterTitle : ""
                color: theme.muted
                font.family: theme.ui
                font.pixelSize: theme.caption + 1
                elide: Text.ElideMiddle
              }
            }

            MouseArea {
              id: placeMouse
              anchors.fill: parent
              hoverEnabled: true
              cursorShape: Qt.PointingHandCursor
              onClicked: root.mode === "library" ? root.setMode("read") : root.openLibrary(false)
            }
          }

          Row {
            id: tools
            anchors.right: parent.right
            anchors.rightMargin: frame.margin - Style.space(4)
            height: parent.height
            spacing: Style.space(frame.narrow ? 1 : frame.width >= Style.space(900) ? 10 : 4)

            NavButton {
              label: "Library"
              keyHint: "c"
              glyph: "󰂺"
              active: root.mode === "library"
              onClicked: active ? root.setMode("read") : root.openLibrary(false)
            }

            NavButton {
              label: "Search"
              keyHint: "/"
              glyph: ""
              active: root.mode === "search"
              onClicked: active ? root.setMode("read") : root.openSearch()
            }

            NavButton {
              label: "Keys"
              keyHint: "?"
              glyph: "?"
              active: root.mode === "keys"
              onClicked: root.toggleMode("keys")
            }

            ToolButton {
              anchors.verticalCenter: parent.verticalCenter
              iconText: "Aa"
              fontFamily: theme.serif
              fontSize: theme.body
              tooltipText: root.typeOpen ? "" : "Text size and colours (a)"
              lit: root.typeOpen
              onClicked: root.toggleType()
            }

            Rectangle {
              anchors.verticalCenter: parent.verticalCenter
              width: theme.hairline
              height: Style.space(20)
              color: theme.rule
            }

            WindowButton {
              iconText: ""
              tooltipText: root.fullscreen ? "Minimize: hide now, come back full screen" : "Minimize: hide now, the bar mark brings it back"
              onClicked: root.hide(false)
            }

            WindowButton {
              iconText: root.fullscreen ? "" : ""
              tooltipText: root.fullscreen ? "Restore to the card (f)" : "Full screen (f)"
              onClicked: root.toggleFullscreen()
            }

            WindowButton {
              visible: root.fullscreen
              iconText: ""
              tooltipText: "Close, and come back as the card"
              onClicked: root.hide(true)
            }
          }
        }

        Item {
          id: body
          anchors { left: parent.left; right: parent.right; top: header.bottom; bottom: footer.top }

          Stage {
            name: "read"

            Pages {
              id: pages
              anchors.fill: parent
              anchors.topMargin: Style.space(root.fullscreen ? 40 : 26)
              anchors.bottomMargin: Style.space(root.fullscreen ? 18 : 8)
              theme: theme
              wheelEnabled: !root.typeOpen
              flow: root.flow
              chapterKey: root.book + ":" + root.chapter
              opener: true
              bookTitle: root.translation ? Model.bookName(root.translation, root.book) : ""
              eyebrow: root.translation ? Model.bookContext(root.book).label : ""
              chapterHead: ""
              fontSize: Math.round(root.fontSize * theme.scale)
              columns: root.fullscreen && width >= root.fontSize * 70 + Style.space(100) ? 2 : 1
              selectedVerse: root.selectedVerse
              highlights: root.verseHighlights
              bookmarks: root.verseBookmarks
              notes: root.verseNotes
              clubMarks: ({})
              canGoBack: root.previousPlace !== null
              canGoForward: root.nextPlace !== null
              onVerseClicked: function(number) { root.selectVerse(root.selectedVerse === number ? 0 : number); root.focusKeys(); }
              onVerseDoubleClicked: function(number) { root.selectVerse(number); root.copyVerse(); }
              onTurnRequested: function(direction) { root.turnPage(direction) }
              onZoomRequested: function(steps) { root.adjustFont(steps); }
            }

            Text {
              visible: root.loading || (root.loadError === "" && !pages.ready)
              anchors.centerIn: parent
              textFormat: Text.PlainText
              text: root.loading ? "Opening book…" : "Choose a book from the library"
              color: theme.muted
              font.family: theme.serif
              font.italic: true
              font.pixelSize: Style.font.heading
            }

            Text {
              visible: root.loadError !== ""
              anchors.centerIn: parent
              width: parent.width - frame.margin * 4
              horizontalAlignment: Text.AlignHCenter
              wrapMode: Text.WordWrap
              textFormat: Text.PlainText
              text: root.loadError
              color: theme.strong
              font.family: theme.ui
              font.pixelSize: Style.font.body
            }
          }

          Stage {
            name: "library"

            Library {
              id: libraryView
              anchors.fill: parent
              theme: theme
              shelf: root.shelf
              translation: root.translation
              currentBook: root.book
              currentChapter: root.chapter
              recent: root.store.recent || []
              bookmarks: root.bookmarkList
              seen: ({})
              onOpened: function(bookId, chapterNumber, verseNumber) { root.goTo(bookId, chapterNumber, verseNumber); }
              onRecentRemoved: function(bookId) {
                root.update({ recent: root.store.recent.filter(function(place) { return place.book !== bookId; }) });
              }
              onDismissed: root.setMode("read")
              onFocusGrid: root.focusKeys()
            }
          }

          Stage {
            name: "search"

            SearchView {
              id: searchView
              anchors.fill: parent
              theme: theme
              translation: root.translation
              bookId: root.book
              options: root.htmlOptions
              indexProvider: function() { return root.searchIndexFor(root.translation) }
              onOpened: function(bookId, chapterNumber, verseNumber) { root.goTo(bookId, chapterNumber, verseNumber); }
              onDismissed: root.setMode("read")
            }
          }

          Stage {
            name: "keys"

            KeysView {
              id: keysView
              anchors.fill: parent
              theme: theme
            }
          }

          MouseArea {
            anchors.fill: parent
            visible: root.typeOpen
            onClicked: { root.typeOpen = false; root.focusKeys(); }
            onWheel: function(wheel) { wheel.accepted = true }
          }

          TypeMenu {
            id: typeMenu
            visible: opacity > 0
            opacity: root.typeOpen ? 1 : 0
            scale: root.typeOpen ? 1 : 0.97
            transformOrigin: Item.TopRight
            anchors.right: parent.right
            anchors.rightMargin: frame.margin
            anchors.top: parent.top
            anchors.topMargin: Style.space(6)
            theme: theme
            fontSize: root.fontSize
            smallest: root.smallestFont
            largest: root.largestFont
            standard: root.standardFont
            followTheme: theme.followTheme
            onStepped: function(delta) { root.adjustFont(delta); root.focusKeys(); }
            onResetRequested: { root.resetFont(); root.focusKeys(); }
            onFollowPicked: function(follow) { root.setFollowTheme(follow); root.focusKeys(); }

            Behavior on opacity { NumberAnimation { duration: Style.duration(root.typeOpen ? 140 : 90); easing.type: Easing.OutCubic } }
            Behavior on scale { NumberAnimation { duration: Style.duration(140); easing.type: Easing.Bezier; easing.bezierCurve: Style.easeOut } }
          }
        }

        Item {
          id: footer
          height: Style.space(54)
          anchors { left: parent.left; right: parent.right; bottom: parent.bottom }

          Rectangle {
            anchors { left: parent.left; right: parent.right; top: parent.top }
            anchors.leftMargin: frame.margin
            anchors.rightMargin: frame.margin
            height: theme.hairline
            color: theme.rule
          }

          ChapterLink {
            id: previousLink
            visible: root.mode === "read" && target !== null && !root.editingNote && !middle.verseTools && !root.notice
            anchors.left: parent.left
            anchors.leftMargin: frame.margin - Style.space(8)
            anchors.verticalCenter: parent.verticalCenter
            target: root.previousPlace
            direction: -1
          }

          ChapterLink {
            id: nextLink
            visible: root.mode === "read" && target !== null && !root.editingNote && !middle.verseTools && !root.notice
            anchors.right: parent.right
            anchors.rightMargin: frame.margin - Style.space(8)
            anchors.verticalCenter: parent.verticalCenter
            target: root.nextPlace
            direction: 1
          }

          Item {
            id: middle
            anchors.left: previousLink.visible ? previousLink.right : parent.left
            anchors.right: nextLink.visible ? nextLink.left : parent.right
            anchors.leftMargin: previousLink.visible ? Style.space(8) : frame.margin
            anchors.rightMargin: nextLink.visible ? Style.space(8) : frame.margin
            anchors.top: parent.top
            anchors.bottom: parent.bottom
            readonly property bool verseTools: root.mode === "read" && root.selectedVerse > 0 && !root.editingNote && root.notice === ""

            Text {
              visible: root.notice !== "" && !root.editingNote
              anchors.centerIn: parent
              width: Math.min(implicitWidth, parent.width)
              textFormat: Text.PlainText
              elide: Text.ElideRight
              text: root.notice
              color: theme.strong
              font.family: theme.ui
              font.pixelSize: theme.body
            }

            Row {
              visible: middle.verseTools
              anchors.centerIn: parent
              spacing: Style.space(frame.narrow ? 6 : 16)

              Text {
                visible: !frame.narrow
                anchors.verticalCenter: parent.verticalCenter
                textFormat: Text.PlainText
                width: Math.min(implicitWidth, middle.width - Style.space(340))
                elide: Text.ElideMiddle
                text: root.selectedReference
                color: theme.strong
                font.family: theme.ui
                font.pixelSize: theme.body
                font.features: ({ "lnum": 1 })
              }

              Row {
                anchors.verticalCenter: parent.verticalCenter
                spacing: Style.space(5)
                Repeater {
                  model: 6
                  Rectangle {
                    id: swatch
                    required property int index
                    readonly property bool on: root.verseHighlights[root.selectedVerse] === index + 1
                    width: Style.space(frame.narrow ? 20 : 26)
                    height: width
                    radius: width / 2
                    color: theme.highlighter(index + 1)
                    border.width: on || swatchMouse.containsMouse ? Math.max(2, Style.space(2)) : 0
                    border.color: theme.strong
                    Text {
                      anchors.centerIn: parent
                      textFormat: Text.PlainText
                      text: swatch.index + 1
                      color: "#1b1b1b"
                      font.family: theme.ui
                      font.pixelSize: theme.caption
                      font.bold: swatch.on
                    }
                    MouseArea {
                      id: swatchMouse
                      anchors.fill: parent
                      hoverEnabled: true
                      cursorShape: Qt.PointingHandCursor
                      onClicked: root.setHighlight(swatch.index + 1)
                    }
                  }
                }
              }

              Row {
                anchors.verticalCenter: parent.verticalCenter
                spacing: Style.space(2)
                ToolButton {
                  iconText: ""
                  tooltipText: root.verseBookmarks[root.selectedVerse] ? "Remove bookmark (b)" : "Bookmark (b)"
                  lit: root.verseBookmarks[root.selectedVerse] !== undefined
                  onClicked: root.toggleBookmark()
                }
                ToolButton {
                  iconText: ""
                  tooltipText: root.verseNotes[root.selectedVerse] ? "Note (n)" : "Write a note (n)"
                  lit: root.verseNotes[root.selectedVerse] !== undefined
                  onClicked: root.startNote()
                }
                ToolButton {
                  iconText: ""
                  tooltipText: "Copy with its reference (y)"
                  onClicked: root.copyVerse()
                }
              }
            }

            Row {
              visible: !middle.verseTools && root.notice === "" && !root.editingNote
              anchors.centerIn: parent
              spacing: Style.space(12)

              Pill {
                id: backButton
                visible: root.mode === "read" && root.backLabel !== ""
                anchors.verticalCenter: parent.verticalCenter
                theme: theme
                quiet: true
                text: "←  " + root.backLabel
                maxWidth: Math.max(0, middle.width * 0.55)
                onClicked: root.goBack()
              }

              Text {
                anchors.verticalCenter: parent.verticalCenter
                width: Math.min(implicitWidth, Math.max(0, widthAvailable))
                textFormat: Text.PlainText
                elide: Text.ElideRight
                text: {
                  if (root.mode === "library") return libraryView.pane === "chapters"
                    ? "Type a part number    ·    Enter to read    ·    Esc for books"
                    : "↑ ↓  Choose a book    ·    Enter to open    ·    Esc to go back";
                  if (root.mode === "search") return "↑ ↓  Choose a passage    ·    Enter to open    ·    Esc to go back";
                  if (root.mode === "keys") return keysView.single ? "↑ ↓  Scroll    ·    Esc to return to reading" : "Esc to return to reading";
                  return widthAvailable < Style.space(170) ? "?  Keys"
                    : widthAvailable < Style.space(360) ? "Space  Next page    ·    ?  Keys"
                    : "Space  Next page    ·    j / k  Select passage    ·    ?  Keys";
                }
                readonly property real widthAvailable: middle.width - (backButton.visible ? backButton.width + Style.space(12) : 0)
                color: theme.muted
                font.family: theme.ui
                font.pixelSize: theme.caption
              }
            }

            Item {
              visible: root.editingNote
              anchors.fill: parent
              Text {
                id: noteLabel
                anchors.left: parent.left
                anchors.verticalCenter: parent.verticalCenter
                width: frame.narrow ? 0 : Math.min(implicitWidth, middle.width * 0.28)
                elide: Text.ElideMiddle
                textFormat: Text.PlainText
                text: root.selectedReference
                color: theme.strong
                font.family: theme.ui
                font.pixelSize: theme.body
              }
              Pill {
                id: saveButton
                theme: theme
                primary: true
                anchors.right: parent.right
                anchors.verticalCenter: parent.verticalCenter
                text: "Save"
                onClicked: root.commitNote()
              }
              LibraryField {
                id: noteField
                theme: theme
                searchIcon: false
                anchors.left: noteLabel.right
                anchors.leftMargin: Style.space(12)
                anchors.right: saveButton.left
                anchors.rightMargin: Style.space(12)
                anchors.verticalCenter: parent.verticalCenter
                placeholderText: "Write a note"
                hint: "Enter saves  ·  Esc cancels"
                onAccepted: root.commitNote()
                Keys.onPressed: function(event) {
                  if (event.key === Qt.Key_Escape) { root.cancelNote(); event.accepted = true; }
                }
              }
            }
          }
        }
      }
    }
  }
}
