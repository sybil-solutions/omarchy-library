pragma ComponentBehavior: Bound

import QtQuick
import Quickshell.Io
import qs.Commons
import "Model.js" as Model

// Search as you type through the open book. Every word must appear; "a phrase"
// in quotes is matched whole and -word leaves passages out.
Item {
  id: search

  required property Theme theme
  property var translation: null
  property string bookId: ""
  // Returns the search index for the open translation, built once.
  property var indexProvider: null
  property var options: ({})

  readonly property bool editing: field.activeFocus
  readonly property string bookName: translation ? Model.bookName(translation, bookId) : ""
  readonly property int limit: 120
  property alias query: field.text
  property bool bookOnly: false
  property var results: []
  property var remoteResults: []
  property string remoteQuery: ""
  property string remotePending: ""
  property var shownResults: []
  property int cursor: 0
  property var bookIndex: null
  property string bookIndexKey: ""

  signal opened(string book, int chapter, int verse)
  signal dismissed()

  readonly property int inset: theme.inset(width, 820)

  function focusField() { field.forceActiveFocus(); }

  function rebuildShown() {
    var out = [];
    for (var i = 0; i < search.results.length; i++) out.push({ kind: "passage", hit: search.results[i] });
    for (var j = 0; j < search.remoteResults.length; j++) out.push({ kind: "book", hit: search.remoteResults[j] });
    search.shownResults = out;
  }

  function show() {
    search.query = "";
    search.results = [];
    search.remoteResults = [];
    search.shownResults = [];
    search.remotePending = "";
    search.cursor = 0;
    search.focusField();
  }

  function launchRemote() {
    if (!search.remotePending || remoteProc.running) return;
    var next = search.remotePending;
    search.remotePending = "";
    search.remoteQuery = next;
    search.remoteResults = [];
    remoteProc.command = ["curl", "-fsS", "--max-time", "6", "--get", "--data-urlencode", "q=" + next,
      "--data-urlencode", "limit=8", "https://library.sybilsolutions.ai/api/gutenberg/search"];
    remoteProc.running = true;
  }

  function requestRemote(text) {
    search.remotePending = text.length >= 2 ? text : "";
    if (text.length < 2) search.remoteResults = [];
    remoteTimer.restart();
  }

  function run() {
    debounce.stop();
    var text = search.query.trim();
    requestRemote(text);
    if (!search.translation || text === "" || !search.indexProvider) {
      search.results = [];
      search.cursor = 0;
      rebuildShown();
      return;
    }
    var index = search.indexProvider();
    if (search.bookOnly) {
      var key = search.translation.id + ":" + search.bookId;
      if (search.bookIndexKey !== key) {
        var only = [];
        for (var i = 0; i < index.length; i++) if (index[i].book === search.bookId) only.push(index[i]);
        search.bookIndex = only;
        search.bookIndexKey = key;
      }
      index = search.bookIndex;
    }
    search.results = Model.search(index, text, search.options, search.limit, search.translation);
    search.shownResults = search.results.map(function(hit) { return { kind: "passage", hit: hit }; });
    search.cursor = 0;
    list.positionViewAtBeginning();
  }

  function move(delta) {
    if (!search.shownResults.length) return;
    search.cursor = Math.max(0, Math.min(search.shownResults.length - 1, search.cursor + delta));
    list.positionViewAtIndex(search.cursor, ListView.Contain);
  }

  function open(index) {
    if (index < 0 || index >= search.shownResults.length) return;
    var row = search.shownResults[index];
    if (row.kind === "book") Qt.openUrlExternally(row.hit.url);
    else search.opened(row.hit.book, row.hit.chapter, row.hit.number);
  }

  function toggleScope() {
    search.bookOnly = !search.bookOnly;
    search.run();
  }

  onTranslationChanged: { bookIndexKey = ""; if (visible) run(); }

  Timer { id: debounce; interval: 120; onTriggered: search.run() }
  Timer { id: remoteTimer; interval: 320; onTriggered: search.launchRemote() }

  Process {
    id: remoteProc
    stdout: StdioCollector {
      waitForEnd: true
      onStreamFinished: {
        var rows = Model.parseGutenberg(String(text || ""))
        if (search.query.trim() === search.remoteQuery) {
          search.remoteResults = rows
          search.results = search.results
          search.shownResults = search.results.map(function(hit) { return { kind: "passage", hit: hit }; })
            .concat(search.remoteResults.map(function(row) { return { kind: "book", hit: row }; }))
          if (search.cursor >= search.shownResults.length) search.cursor = Math.max(0, search.shownResults.length - 1)
        }
      }
    }
    onExited: function(code) {
      if (search.remotePending) search.launchRemote()
      else if (code !== 0 && search.query.trim() === search.remoteQuery) {
        search.remoteResults = []
      }
    }
  }

  LibraryField {
    id: field
    theme: search.theme
    anchors { left: parent.left; right: parent.right; top: parent.top }
    anchors.leftMargin: search.inset
    anchors.rightMargin: search.inset
    anchors.topMargin: Style.space(search.height < Style.space(390) ? 16 : 22)
    placeholderText: "Search this book"
    hint: text.length ? "" : "Results appear as you type"
    onTextChanged: debounce.restart()
    Keys.onPressed: function(event) {
      if (event.key === Qt.Key_Escape) {
        if (field.text !== "") field.text = "";
        else search.dismissed();
        event.accepted = true;
      } else if (event.key === Qt.Key_Down) { search.move(1); event.accepted = true; }
      else if (event.key === Qt.Key_Up) { search.move(-1); event.accepted = true; }
      else if (event.key === Qt.Key_PageDown) { search.move(6); event.accepted = true; }
      else if (event.key === Qt.Key_PageUp) { search.move(-6); event.accepted = true; }
      else if (event.key === Qt.Key_Return || event.key === Qt.Key_Enter) {
        if (debounce.running || !search.results.length) search.run();
        search.open(search.cursor);
        event.accepted = true;
      }
    }
  }

  Text {
    id: status
    anchors.left: field.left
    anchors.right: field.right
    anchors.top: field.bottom
    anchors.topMargin: Style.space(18)
    textFormat: Text.PlainText
    text: {
      var count = search.results.length, books = search.remoteResults.length, parts = [];
      if (count) parts.push(count >= search.limit ? "First " + count + " passages" : (count === 1 ? "1 passage" : count + " passages"));
      if (books) parts.push(books === 1 ? "1 Gutenberg book" : books + " Gutenberg books");
      if (!parts.length && search.query.trim().length >= 2 && remoteProc.running) return "Searching Project Gutenberg…";
      return parts.join(" · ");
    }
    color: search.theme.muted
    font.family: search.theme.ui
    font.pixelSize: search.theme.body
    font.weight: Font.DemiBold
  }

  ListView {
    id: list
    anchors { left: parent.left; right: parent.right; top: status.bottom; bottom: parent.bottom }
    anchors.leftMargin: search.inset
    anchors.rightMargin: search.inset
    anchors.topMargin: Style.space(8)
    anchors.bottomMargin: Style.space(8)
    clip: true
    model: search.shownResults
    boundsBehavior: Flickable.StopAtBounds

    delegate: Item {
      id: hit

      required property var modelData
      required property int index
      readonly property bool atCursor: index === search.cursor

      width: list.width
      height: snippet.y + snippet.height + Style.space(16)

      Rectangle {
        anchors.fill: parent
        anchors.topMargin: 1
        anchors.bottomMargin: 1
        radius: search.theme.radius
        color: hit.atCursor ? search.theme.selection : (hitMouse.containsMouse ? search.theme.hover : "transparent")
        border.width: hit.atCursor ? search.theme.hairline : 0
        border.color: search.theme.accent
      }

      Text {
        id: reference
        x: Style.space(16)
        y: Style.space(14)
        width: parent.width - x * 2
        textFormat: Text.PlainText
        text: hit.modelData.kind === "book"
          ? hit.modelData.hit.title
          : (function() {
              var prefix = search.bookName + " · ";
              var reference = hit.modelData.hit.reference;
              return reference.indexOf(prefix) === 0 ? reference.slice(prefix.length) : reference;
            })()
        color: hit.atCursor ? search.theme.accent : search.theme.muted
        font.family: search.theme.ui
        font.pixelSize: search.theme.caption + 1
        font.weight: Font.DemiBold
        elide: Text.ElideMiddle
      }

      Text {
        id: snippet
        x: reference.x
        width: reference.width
        y: reference.y + reference.height + Style.space(6)
        textFormat: hit.modelData.kind === "book" ? Text.PlainText : Text.RichText
        text: hit.modelData.kind === "book"
          ? hit.modelData.hit.author + (hit.modelData.hit.language && hit.modelData.hit.language !== "en" ? " · " + hit.modelData.hit.language.toUpperCase() : "") + " · Project Gutenberg"
          : hit.modelData.hit.snippet
        color: hit.modelData.kind === "book" ? search.theme.muted : search.theme.ink
        font.family: hit.modelData.kind === "book" ? search.theme.ui : search.theme.text
        font.pixelSize: hit.modelData.kind === "book" ? search.theme.body : Math.round(search.theme.heading * search.theme.scale)
        lineHeight: 1.16 * search.theme.spread
        // The words run from their own side, whatever the snippet opens with.
        horizontalAlignment: search.theme.rtl ? Text.AlignRight : Text.AlignLeft
        wrapMode: Text.Wrap
      }

      MouseArea {
        id: hitMouse
        anchors.fill: parent
        hoverEnabled: true
        cursorShape: Qt.PointingHandCursor
        onClicked: { search.cursor = hit.index; search.open(hit.index); }
      }
    }
  }

  Column {
    visible: !search.shownResults.length && !debounce.running && !remoteProc.running && !remoteTimer.running
    anchors.horizontalCenter: parent.horizontalCenter
    anchors.verticalCenter: list.verticalCenter
    width: Math.min(Style.space(520), field.width)
    spacing: Style.space(14)

    Text {
      width: parent.width
      horizontalAlignment: Text.AlignHCenter
      wrapMode: Text.WordWrap
      textFormat: Text.PlainText
      text: search.query.trim() ? "No matching passages" : "Find the words you remember"
      color: search.theme.strong
      font.family: search.theme.serif
      font.pixelSize: search.width < Style.space(540) ? search.theme.heading + 3 : search.theme.title
      font.letterSpacing: -0.5
    }

    Text {
      width: parent.width
      horizontalAlignment: Text.AlignHCenter
      wrapMode: Text.WordWrap
      textFormat: Text.PlainText
      lineHeight: 1.45
      text: search.query.trim()
        ? "Try fewer words, another book, or search Project Gutenberg."
        : 'Each word must appear in the passage.\nUse "a phrase" for an exact match or -word to exclude a word.'
      color: search.theme.muted
      font.family: search.theme.ui
      font.pixelSize: search.theme.body
    }
  }
}
