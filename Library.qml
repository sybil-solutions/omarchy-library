pragma ComponentBehavior: Bound

import QtQuick
import qs.Commons
import qs.Ui
import "Model.js" as Model

// The library shelf: every complete public-domain edition, grouped by
// collection, filtered by title or author as you type. The pane beside it
// holds the reading parts of the book under the cursor, with its cover.
//
// Two places take the keyboard: the field (the list moves with Up and Down)
// and the chapter grid (arrows move the cursor, Enter opens). The panel hands
// the grid's keys over through move(), activate() and typed().
Item {
  id: library

  required property Theme theme
  property var shelf: ({ groups: [], books: [] })
  property var translation: null
  property string currentBook: ""
  property int currentChapter: 0
  // Where the reader has been: [{ book, chapter, verse }], newest first.
  property var recent: []
  // [{ book, chapter, verse }], newest first.
  property var bookmarks: []
  // "book:chapter" keys of parts already read.
  property var seen: ({})

  readonly property bool editing: field.activeFocus
  property string query: ""
  property var rows: []
  property int cursor: -1
  property string pane: "list"
  property int chapterCursor: 0
  property string digits: ""

  signal opened(string book, int chapter, int verse)
  signal recentRemoved(string book)
  signal dismissed()
  signal focusGrid()

  readonly property var row: cursor >= 0 && cursor < rows.length ? rows[cursor] : null
  readonly property string abbrev: translation ? Model.translationAbbrev(translation.id) : ""
  function shelfBook(id) {
    var list = library.shelf.books || [];
    for (var i = 0; i < list.length; i++) if (list[i].book === id) return list[i];
    return null;
  }
  function fold(value) {
    return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  }
  function placeLabel(id, chapter) {
    var book = library.shelfBook(id);
    var title = book ? book.title : (Model.canonBook(id) || {}).name || id;
    var titles = book && book.chapterTitles;
    var part = titles && titles[chapter - 1];
    return part && part !== title ? title + " · " + part : title;
  }
  // What Enter would open when the field holds a title followed by a part.
  readonly property var typedReference: {
    var match = library.query.trim().match(/^(.*\D)\s*(\d+)\s*$/);
    if (!match) return null;
    var wanted = library.fold(match[1].trim());
    var number = parseInt(match[2], 10);
    var list = library.shelf.books || [];
    for (var i = 0; i < list.length; i++) {
      var book = list[i];
      if (library.fold(book.title) !== wanted && library.fold(book.book) !== wanted
          && library.fold(book.author) !== wanted) continue;
      if (number >= 1 && number <= book.parts) return { book: book.book, chapter: number, verse: 0 };
    }
    return null;
  }

  function selectable(index) {
    return index >= 0 && index < rows.length && (rows[index].type === "book" || rows[index].type === "place");
  }

  function catalogRows(query) {
    var tokens = library.fold(query).split(/\s+/).filter(function(word) { return word.length > 0; });
    var out = [];
    var groups = library.shelf.groups || [];
    var books = library.shelf.books || [];
    for (var g = 0; g < groups.length; g++) {
      var group = groups[g];
      var matched = [];
      for (var i = 0; i < books.length; i++) {
        var book = books[i];
        if (book.groupId !== group.id) continue;
        var haystack = library.fold([book.title, book.author, book.book, book.translator].join(" "));
        var ok = true;
        for (var t = 0; t < tokens.length; t++) if (haystack.indexOf(tokens[t]) < 0) { ok = false; break; }
        if (!ok) continue;
        matched.push({
          type: "book", id: book.book,
          name: book.title, author: book.author, written: book.written,
          chapters: book.parts, first: 1, available: true, rank: 3,
          via: book.book, viaAbbrev: "", group: group.title, section: "",
          cover: book.cover, description: book.description || "",
          translator: book.translator || "", source: book.sourceUrl || ""
        });
      }
      if (!matched.length) continue;
      out.push({ type: "group", id: group.id, title: group.title, count: matched.length, total: matched.length });
      out = out.concat(matched);
    }
    return out;
  }

  function rebuild() {
    var out = [];
    if (library.query.trim() === "") {
      if (library.recent.length) {
        out.push({ type: "group", title: "Continue reading", count: -1, total: 0 });
        for (var r = 0; r < Math.min(4, library.recent.length); r++) out.push(library.placeRow(library.recent[r], r === 0 ? "where you left off" : "", true));
      }
      if (library.bookmarks.length) {
        out.push({ type: "group", title: "Bookmarks", count: -1, total: 0 });
        for (var b = 0; b < Math.min(5, library.bookmarks.length); b++) out.push(library.placeRow(library.bookmarks[b], ""));
      }
    }
    library.rows = out.concat(library.catalogRows(library.typedReference ? library.typedReference.book : library.query));
  }

  function placeRow(place, note, recent) {
    var book = library.shelfBook(place.book);
    var meta = Model.canonBook(place.book);
    return {
      type: "place",
      id: place.book,
      name: library.placeLabel(place.book, place.chapter),
      note: note,
      recent: recent === true,
      author: book ? book.author : "",
      written: book ? book.written : "",
      chapter: place.chapter,
      verse: place.verse || 0,
      chapters: book ? book.parts : (meta ? meta.chapters : 0),
      first: 1,
      available: true,
      via: place.book,
      viaAbbrev: "",
      group: book ? book.group : (meta ? meta.group : ""),
      section: "",
      cover: book ? book.cover : "",
      description: book ? book.description || "" : ""
    };
  }

  // Opens on the book being read. `jump` starts in the field, ready for a
  // reference; otherwise the cursor starts on the chapters of that book.
  function show(jump) {
    field.text = "";
    library.digits = "";
    library.rebuild();
    library.cursor = library.indexOfBook(library.currentBook);
    library.syncChapterCursor();
    if (jump || library.cursor < 0 || !library.row || library.row.chapters < 2) library.focusList();
    else { library.pane = "chapters"; library.focusGrid(); }
    Qt.callLater(function() {
      library.positionBooks();
      grid.positionViewAtIndex(library.chapterCursor, GridView.Contain);
    });
  }

  // Start on a whole row while keeping the open book near the middle.
  function positionBooks() {
    var before = Math.floor((list.visibleRows - 1) / 2);
    list.positionViewAtIndex(Math.max(0, library.cursor - before), ListView.Beginning);
  }

  function indexOfBook(id) {
    for (var i = 0; i < library.rows.length; i++) if (library.rows[i].type === "book" && library.rows[i].id === id) return i;
    return -1;
  }

  function focusList() {
    library.pane = "list";
    field.forceActiveFocus();
  }

  function syncChapterCursor() {
    var current = library.row;
    if (!current) { library.chapterCursor = 0; return; }
    var chapter = current.type === "place" ? current.chapter
      : (library.typedReference && library.typedReference.book === current.id ? library.typedReference.chapter
        : (current.id === library.currentBook ? library.currentChapter : current.first));
    library.chapterCursor = Math.max(0, Math.min(current.chapters - 1, chapter - current.first));
  }

  function moveCursor(delta) {
    var next = library.cursor;
    for (var guard = 0; guard < library.rows.length; guard++) {
      next += delta;
      if (next < 0 || next >= library.rows.length) return;
      if (library.selectable(next)) break;
    }
    library.cursor = next;
    library.syncChapterCursor();
    list.positionViewAtIndex(next, ListView.Contain);
  }

  function setQuery(text) {
    field.text = text;
  }

  function filterBooks(text) {
    // Resolve the typed part before rebuilding the visible rows for this keystroke.
    library.query = text;
    library.rebuild();
    // The best answer to what was typed, or the book being read.
    var best = -1, rank = 0;
    if (library.query.trim() !== "") {
      var wanted = library.typedReference ? library.typedReference.book : "";
      for (var i = 0; i < library.rows.length; i++) {
        if (library.rows[i].type !== "book") continue;
        var score = library.rows[i].rank + (library.rows[i].id === wanted ? 10 : 0);
        if (score > rank) { rank = score; best = i; }
      }
    } else best = library.indexOfBook(library.currentBook);
    library.cursor = best;
    library.syncChapterCursor();
    Qt.callLater(function() {
      library.positionBooks();
      grid.positionViewAtIndex(library.chapterCursor, GridView.Contain);
    });
  }

  function openChapter(index) {
    var current = library.row;
    if (!current) return;
    var position = Math.max(0, Math.min(current.chapters - 1, index));
    library.opened(current.id, current.first + position, 0);
  }

  // A click on a shelf row opens what it names. Places return where they
  // point; books open their selected reading part without a second click.
  function openRow(index) {
    if (!selectable(index)) return;
    library.cursor = index;
    library.syncChapterCursor();
    var current = library.row;
    if (current.type === "place") library.opened(current.id, current.chapter, current.verse || 0);
    else {
      library.pane = "chapters";
      library.openChapter(library.chapterCursor);
    }
  }

  function removeRecent(index) {
    if (!library.selectable(index) || !library.rows[index].recent) return;
    var selected = library.row;
    library.recentRemoved(library.rows[index].id);
    if (!selected) return;

    var next = library.rows.findIndex(function(row) {
      return row.type === selected.type && row.id === selected.id && row.recent === selected.recent
        && row.chapter === selected.chapter && row.verse === selected.verse;
    });
    if (next >= 0) { library.cursor = next; return; }

    next = Math.min(library.cursor, library.rows.length - 1);
    while (next < library.rows.length && !library.selectable(next)) next++;
    if (next === library.rows.length) {
      do { next--; } while (next >= 0 && !library.selectable(next));
    }
    library.cursor = next;
    library.syncChapterCursor();
  }

  // Enter in the field.
  function accept() {
    var typed = library.typedReference;
    if (typed) { library.opened(typed.book, typed.chapter, typed.verse); return; }
    var current = library.row;
    if (!current) return;
    if (current.type === "place") { library.opened(current.id, current.chapter, current.verse); return; }
    if (current.chapters < 2) { library.opened(current.id, current.first, 0); return; }
    library.pane = "chapters";
    library.focusGrid();
  }

  // ---- Keys the panel hands over while the grid has the keyboard --------
  function move(dx, dy) {
    var current = library.row;
    if (!current) return;
    if (library.pane !== "chapters") { if (dy) library.moveCursor(dy); return; }
    var columns = grid.columns;
    var next = library.chapterCursor + dx + dy * columns;
    if (dy < 0 && next < 0) return;
    if (dx < 0 && library.chapterCursor === 0) { library.focusList(); return; }
    library.chapterCursor = Math.max(0, Math.min(current.chapters - 1, next));
    grid.positionViewAtIndex(library.chapterCursor, GridView.Contain);
  }

  function activate() {
    if (library.pane === "chapters") library.openChapter(library.chapterCursor);
    else library.accept();
  }

  // Digits walk to a chapter number; a letter goes back to the field.
  function typed(text) {
    if (library.pane !== "chapters") return;
    var current = library.row;
    if (text >= "0" && text <= "9" && current) {
      var candidate = library.digits + text;
      var number = parseInt(candidate, 10);
      if (number < current.first || number > current.first + current.chapters - 1) { candidate = text; number = parseInt(text, 10); }
      library.digits = candidate;
      digitTimer.restart();
      if (number >= current.first && number <= current.first + current.chapters - 1) {
        library.chapterCursor = number - current.first;
        grid.positionViewAtIndex(library.chapterCursor, GridView.Contain);
      }
      return;
    }
    if (/^[a-zA-ZА-Яа-яЁё]$/.test(text)) {
      library.focusList();
      field.text = text;
    }
  }

  // Esc, one step at a time: the grid, then what was typed, then the library.
  function back() {
    if (library.pane === "chapters") { library.focusList(); return; }
    if (library.query !== "") { field.text = ""; return; }
    library.dismissed();
  }

  Timer { id: digitTimer; interval: 900; onTriggered: library.digits = "" }

  onTranslationChanged: if (visible) rebuild()
  onRecentChanged: if (visible) rebuild()

  // ---- Layout ----------------------------------------------------------
  readonly property int inset: theme.inset(width, 1080)
  readonly property bool narrow: width < Style.space(570)
  readonly property bool compact: narrow || height < Style.space(390)
  readonly property int gap: Style.space(narrow ? 12 : width > Style.space(900) ? 36 : 22)
  readonly property int listWidth: Math.round((width - inset * 2 - gap * 2) * 0.41)
  readonly property var edition: row ? shelfBook(row.id) : null
  readonly property int part: row ? row.first + chapterCursor : 0
  readonly property bool resume: row !== null && (row.type === "place" ? part === row.chapter
    : row.id === currentBook && part === currentChapter)

  LibraryField {
    id: field
    theme: library.theme
    anchors { left: parent.left; right: recentButton.visible ? recentButton.left : parent.right; top: parent.top }
    anchors.leftMargin: library.inset
    anchors.rightMargin: recentButton.visible ? Style.space(12) : library.inset
    anchors.topMargin: Style.space(library.compact ? 12 : 22)
    placeholderText: library.narrow ? "Title or author" : "Find a book by title or author"
    hint: library.typedReference ? "Enter  ·  " + library.placeLabel(library.typedReference.book, library.typedReference.chapter)
      : text === "" ? "Try “dracula 12”" : ""
    onActiveFocusChanged: if (activeFocus) library.pane = "list"
    onTextChanged: library.filterBooks(text)
    Keys.onPressed: function(event) {
      if (event.key === Qt.Key_Escape) { library.back(); event.accepted = true; }
      else if (event.key === Qt.Key_Down) { library.moveCursor(1); event.accepted = true; }
      else if (event.key === Qt.Key_Up) { library.moveCursor(-1); event.accepted = true; }
      else if (event.key === Qt.Key_Delete && library.row && library.row.recent) {
        if (!event.isAutoRepeat) library.removeRecent(library.cursor);
        event.accepted = true;
      }
      else if (event.key === Qt.Key_Return || event.key === Qt.Key_Enter) { library.accept(); event.accepted = true; }
      else if (event.key === Qt.Key_Tab || (event.key === Qt.Key_Right && field.cursorPosition === field.text.length && library.row && library.row.chapters > 1)) {
        if (library.row && library.row.chapters > 1) { library.pane = "chapters"; library.focusGrid(); }
        event.accepted = true;
      }
    }
  }

  Pill {
    id: recentButton
    visible: library.recent.length > 0 && !library.query && library.width >= Style.space(360)
    anchors.right: parent.right
    anchors.rightMargin: library.inset
    anchors.verticalCenter: field.verticalCenter
    theme: library.theme
    text: "Recent"
    onClicked: {
      library.focusList();
      list.positionViewAtBeginning();
      library.cursor = 1;
      library.syncChapterCursor();
    }
  }

  // ---- Books -----------------------------------------------------------
  ListView {
    id: list
    objectName: "libraryBooks"
    anchors { left: parent.left; top: field.bottom; bottom: parent.bottom }
    anchors.leftMargin: library.inset
    anchors.topMargin: Style.space(library.compact ? 12 : 22)
    anchors.bottomMargin: Style.space(14)
    width: library.listWidth
    clip: true
    readonly property int visibleRows: Math.max(1, Math.round(height / Style.space(library.narrow ? 50 : 56)))
    readonly property int rowHeight: Math.max(Style.space(46), Math.floor(height / visibleRows))
    model: library.rows
    boundsBehavior: Flickable.StopAtBounds

    delegate: Item {
      id: entry

      required property var modelData
      required property int index
      readonly property bool pick: modelData.type === "book" || modelData.type === "place"
      readonly property bool atCursor: index === library.cursor
      readonly property bool reading: modelData.type === "book" && modelData.id === library.currentBook

      width: list.width
      height: index === 0 && !pick ? Style.space(34) : list.rowHeight

      Text {
        visible: !entry.pick
        anchors.left: parent.left
        anchors.leftMargin: Style.space(8)
        anchors.right: parent.right
        anchors.bottom: parent.bottom
        anchors.bottomMargin: Style.space(8)
        textFormat: Text.PlainText
        text: entry.modelData.title || ""
        color: library.theme.strong
        font.family: library.theme.ui
        font.pixelSize: library.theme.body
        font.weight: Font.DemiBold
        elide: Text.ElideRight
      }

      Rectangle {
        visible: entry.pick
        anchors.fill: parent
        anchors.margins: 1
        radius: library.theme.radius
        color: entry.atCursor ? library.theme.selection : rowMouse.containsMouse ? library.theme.hover : "transparent"
        border.width: entry.atCursor && library.pane === "list" ? library.theme.hairline : 0
        border.color: library.theme.accent

        Rectangle {
          visible: entry.reading
          anchors.left: parent.left
          anchors.leftMargin: Style.space(3)
          anchors.verticalCenter: parent.verticalCenter
          width: Style.space(3)
          height: Style.space(21)
          radius: width / 2
          color: library.theme.accent
        }

        Column {
          x: Style.space(13)
          width: (removeButton.visible ? removeButton.x : parent.width) - x - Style.space(8)
          anchors.verticalCenter: parent.verticalCenter
          spacing: Style.space(3)

          Text {
            width: parent.width
            textFormat: Text.PlainText
            text: entry.pick ? entry.modelData.name : ""
            color: entry.atCursor ? library.theme.accent : library.theme.strong
            font.family: library.theme.ui
            font.pixelSize: library.theme.body
            font.weight: entry.atCursor || entry.reading ? Font.Bold : Font.Medium
            elide: Text.ElideRight
          }

          Text {
            width: parent.width
            textFormat: Text.PlainText
            text: entry.modelData.type === "place"
              ? "Part " + entry.modelData.chapter + (entry.modelData.verse ? "  ·  ¶" + entry.modelData.verse : "")
              : entry.modelData.author || ""
            color: library.theme.muted
            font.family: library.theme.ui
            font.pixelSize: library.theme.caption
            elide: Text.ElideRight
          }
        }

        MouseArea {
          id: rowMouse
          anchors.fill: parent
          hoverEnabled: true
          cursorShape: Qt.PointingHandCursor
          onClicked: library.openRow(entry.index)
        }

        PanelActionButton {
          id: removeButton
          objectName: "removeRecentButton"
          visible: entry.modelData.recent === true
          anchors.right: parent.right
          anchors.rightMargin: Style.space(4)
          anchors.verticalCenter: parent.verticalCenter
          size: Style.space(32)
          iconText: "×"
          fontFamily: library.theme.ui
          fontSize: library.theme.heading
          foreground: library.theme.soft
          hoverColor: library.theme.accent
          tooltipText: "Remove from Continue reading (Delete)"
          Accessible.role: Accessible.Button
          Accessible.name: "Remove from Continue reading"
          Accessible.onPressAction: library.removeRecent(entry.index)
          onClicked: library.removeRecent(entry.index)
        }
      }
    }
  }

  Text {
    visible: library.rows.length === 0
    anchors.centerIn: parent
    width: parent.width - library.inset * 2
    horizontalAlignment: Text.AlignHCenter
    textFormat: Text.PlainText
    text: "No books found. Try another title or author."
    color: library.theme.muted
    font.family: library.theme.ui
    font.pixelSize: library.theme.heading
    wrapMode: Text.WordWrap
  }

  Rectangle {
    visible: library.row !== null
    anchors.left: list.right
    anchors.leftMargin: library.gap
    anchors.top: list.top
    anchors.bottom: list.bottom
    width: library.theme.hairline
    color: library.theme.rule
  }

  Item {
    id: detail
    anchors { left: list.right; right: parent.right; top: list.top; bottom: list.bottom }
    anchors.leftMargin: library.gap * 2
    anchors.rightMargin: library.inset
    visible: library.row !== null
    clip: true

    // The title, cover and empty space open the selected part too. Real
    // controls (Read part button and numbered grid) sit above this layer.
    MouseArea {
      anchors.fill: parent
      z: -1
      cursorShape: Qt.PointingHandCursor
      onClicked: {
        if (library.resume && library.row.type === "place") library.accept();
        else if (library.resume) library.dismissed();
        else library.openChapter(library.chapterCursor);
      }
    }

    Column {
      id: summary
      width: parent.width - (detailCover.visible ? detailCover.width + Style.space(16) : 0)
      spacing: Style.space(library.compact ? 4 : 8)

      Text {
        width: parent.width
        textFormat: Text.PlainText
        text: library.edition ? library.edition.title : ""
        color: library.theme.strong
        font.family: library.theme.label
        font.pixelSize: library.compact ? library.theme.heading + 2 : library.theme.title
        font.letterSpacing: -0.5
        wrapMode: Text.Wrap
        maximumLineCount: library.compact ? 2 : 3
        elide: Text.ElideRight
      }

      Text {
        width: parent.width
        textFormat: Text.PlainText
        text: library.row ? [library.row.author, library.row.written].filter(Boolean).join("  ·  ") : ""
        color: library.theme.muted
        font.family: library.theme.ui
        font.pixelSize: library.theme.body
        wrapMode: Text.Wrap
        maximumLineCount: library.compact ? 1 : 2
        elide: Text.ElideRight
      }

      Text {
        visible: text !== "" && !library.compact
        width: parent.width
        textFormat: Text.PlainText
        text: library.edition && library.edition.translator ? "Translated by " + library.edition.translator : ""
        color: library.theme.muted
        font.family: library.theme.ui
        font.pixelSize: library.theme.caption
        elide: Text.ElideRight
      }

      Pill {
        theme: library.theme
        primary: true
        maxWidth: parent.width
        text: library.resume ? "Continue reading" : library.row && library.row.chapters === 1 ? "Read book" : "Read part " + library.part
        onClicked: {
          if (library.resume && library.row.type === "place") library.accept();
          else if (library.resume) library.dismissed();
          else library.openChapter(library.chapterCursor);
        }
      }
    }

    Image {
      id: detailCover
      visible: !!(library.row && library.row.cover) && !library.compact && detail.width >= Style.space(330)
      anchors.right: parent.right
      width: Style.space(detail.width > Style.space(500) ? 100 : 76)
      height: Math.round(width * 1.45)
      fillMode: Image.PreserveAspectFit
      verticalAlignment: Image.AlignTop
      source: visible ? Qt.resolvedUrl(library.row.cover) : ""
      asynchronous: true
    }

    Text {
      id: parts
      y: Math.max(summary.height, detailCover.visible ? detailCover.height : 0) + Style.space(library.compact ? 10 : 24)
      width: parent.width
      textFormat: Text.PlainText
      text: {
        if (!library.row) return "";
        var titles = library.edition && library.edition.chapterTitles;
        var title = titles && titles[library.part - 1];
        if (library.row.chapters === 1) return "1 part";
        return library.row.chapters + " parts" + (title ? "   ·   " + title : "");
      }
      elide: Text.ElideRight
      color: library.theme.strong
      font.family: library.theme.ui
      font.pixelSize: library.theme.body
      font.weight: Font.DemiBold
    }

    GridView {
      id: grid
      anchors { left: parent.left; right: parent.right; top: parts.bottom; bottom: parent.bottom }
      anchors.topMargin: Style.space(8)
      anchors.bottomMargin: Style.space(8)
      readonly property int columns: Math.max(1, Math.floor(width / Style.space(48)))
      cellWidth: Math.floor(width / columns)
      cellHeight: Style.space(library.compact ? 35 : 40)
      currentIndex: library.chapterCursor
      clip: true
      boundsBehavior: Flickable.StopAtBounds
      model: library.row ? library.row.chapters : 0

      delegate: Item {
        id: cell

        required property int index
        readonly property int number: (library.row ? library.row.first : 1) + index
        readonly property bool reading: library.row !== null && library.row.id === library.currentBook && number === library.currentChapter
        readonly property bool atCursor: (library.pane === "chapters" || library.typedReference !== null) && index === library.chapterCursor
        readonly property bool read: library.row !== null && library.seen[library.row.id + ":" + number] === true

        width: grid.cellWidth
        height: grid.cellHeight

        Rectangle {
          anchors.fill: parent
          anchors.margins: Style.space(2)
          radius: library.theme.smallRadius
          color: cell.atCursor || cell.reading ? library.theme.selection : cellMouse.containsMouse ? library.theme.hover : library.theme.raised
          border.width: cell.atCursor ? library.theme.hairline : 0
          border.color: library.theme.accent

          Text {
            anchors.centerIn: parent
            textFormat: Text.PlainText
            text: cell.number
            color: cell.reading ? library.theme.accent : (cell.read || cell.atCursor ? library.theme.strong : library.theme.soft)
            font.family: library.theme.ui
            font.pixelSize: library.theme.body
            font.bold: cell.reading || cell.atCursor
          }

          Rectangle {
            visible: cell.read && !cell.reading
            anchors.horizontalCenter: parent.horizontalCenter
            anchors.bottom: parent.bottom
            anchors.bottomMargin: Style.space(4)
            width: Style.space(8)
            height: library.theme.hairline
            color: library.theme.muted
          }
        }

        MouseArea {
          id: cellMouse
          anchors.fill: parent
          hoverEnabled: true
          cursorShape: Qt.PointingHandCursor
          onClicked: library.openChapter(cell.index)
        }
      }
    }
  }
}
