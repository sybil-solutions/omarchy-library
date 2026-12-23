import QtQuick
import Quickshell
import Quickshell.Io
import qs.Commons as Commons

ShellRoot {
  id: test
  property var reader

  PanelWindow {
    anchors { left: true; right: true; top: true }
    implicitHeight: 32
    color: "#161616"
    Item { id: host; anchors.fill: parent }
  }

  Component.onCompleted: {
    const component = Qt.createComponent(Quickshell.env("LIBRARY_ENTRY"))
    reader = component.createObject(host, {height: 32, manageIpc: false})
    if (!reader) {
      console.error(component.errorString())
      Qt.quit()
      return
    }
    reader.open()
  }

  IpcHandler {
    target: "libraryTest"
    function queueBooks(): string {
      const r = test.reader
      const book = r.book
      r.goTo("war-peace", 2, 0)
      r.goTo("vita-nuova", 2, 0)
      return r.loading && !r.pageView.visible && r.book === book ? "ok" : "reader changed before the new book was ready"
    }
    function verifyBook(book: string, chapter: int, edition: string): string {
      const r = test.reader
      return r.opened && !r.loading && !r.loadError && r.book === book && r.translation.id === edition
        && r.chapter === chapter && r.pageView.ready && r.pageView.visible ? "ok" : JSON.stringify({
          book: r.book, chapter: r.chapter, edition: r.translation.id, target: r.translationId,
          loading: r.loadingId, error: r.loadError, ready: r.pageView.ready, visible: r.pageView.visible
        })
    }
    function returnToLoadedBook(): string {
      const r = test.reader
      r.goTo("dracula", 1, 0)
      r.goTo("vita-nuova", 3, 0)
      return !r.loading && r.book === "vita-nuova" && r.chapter === 3 ? "ok" : "return to loaded book was ignored"
    }
    function closeReader(): void { test.reader.close() }
    function openReader(): void { test.reader.open() }
    function openDracula(): void { test.reader.goTo("dracula", 7, 0) }
    function ready(): string {
      const r = test.reader
      return r && r.opened && r.stateLoaded && r.translation ? "yes" : "no"
    }
    function renderView(view: string): string {
      const r = test.reader
      if (view === "reader") r.setMode("read")
      else if (view === "library") r.openLibrary(false)
      else if (view === "search") r.openSearch()
      else if (view === "keys" || view === "card-keys") r.setMode("keys")
      else if (view === "card-results") {
        r.setMode("search"); r.searchView.show()
        r.searchView.query = '"I am" -liver'; r.searchView.run()
        const hits = r.searchView.results
        return hits.length && hits.every(hit => /i am/i.test(hit.text) && !/liver/i.test(hit.text)
          && hit.snippet.includes("<b>")) ? "ok" : "failed"
      }
      else if (view === "type") {
        r.setMode("read"); r.handleText("a", 0)
        return r.typeOpen ? "ok" : "failed"
      }
      else if (view === "library-goto") {
        r.openLibrary(true); r.libraryView.setQuery("dracula 12")
        const shelf = r.libraryView
        return shelf.row && shelf.row.id === "dracula" && shelf.part === 12 ? "ok" : "failed"
      }
      else if (view === "goto-open") {
        r.libraryView.accept()
        return r.mode === "read" && r.translationId === "dracula" ? "ok" : "failed"
      }
      else if (view === "highlight") {
        r.handleMove(0, 1); r.handleText("3", 0)
        return r.verseHighlights[r.selectedVerse] === 3 ? "ok" : "failed"
      }
      else if (view === "note") { r.handleText("b", 0); r.handleText("n", 0) }
      else if (view === "light-shelf") {
        if (!r.editingNote || !r.verseBookmarks[r.selectedVerse]) return "failed"
        r.back(); r.notice = ""
        Commons.Color.popups.background = "#ffffff"
        Commons.Color.popups.text = "#191919"
        Commons.Color.accent = "#333333"
        r.openLibrary(false)
      }
      else if (view === "theme") {
        r.setMode("read"); r.handleText("o", 0); r.notice = ""; r.openLibrary(false)
        return r.libraryView.theme.followTheme ? "ok" : "failed"
      }
      else if (view === "fullscreen") { r.toggleFullscreen(true); r.setMode("read"); return r.fullscreen ? "ok" : "failed" }
      else if (view === "dracula") { r.goTo("dracula", 1, 0); return r.translationId === "dracula" ? "ok" : "failed" }
      else if (view === "divine-rect") {
        r.setMode("read"); r.openLibrary(false)
        const lv = r.libraryView
        lv.setQuery("divine comedy")
        const list = lv.children.find(child => child.objectName === "libraryBooks")
        const at = lv.indexOfBook("divine-comedy")
        const item = list && list.itemAtIndex(at)
        if (!item) return "missing"
        const point = item.mapToItem(null, item.width / 2, item.height / 2)
        return Math.round(point.x) + "," + Math.round(point.y)
      }
      else if (view === "divine-opened") {
        return r.translation && r.translation.id === "divine-comedy" && r.loadError === ""
          && r.pageView.pageCount > 0 && r.mode === "read" && r.book === "divine-comedy"
          ? "ok" : JSON.stringify({mode:r.mode, book:r.book, loading:r.loading, error:r.loadError, pages:r.pageView.pageCount})
      }
      else if (view === "divine-click") {
        r.setMode("read")
        r.openLibrary(false)
        const shelf = r.libraryView
        shelf.setQuery("divine comedy")
        const indexOfDivine = shelf.rows.findIndex(row => row.type === "book" && row.id === "divine-comedy")
        shelf.openRow(indexOfDivine)
        return indexOfDivine >= 0 && r.mode === "read" && r.translationId === "divine-comedy"
          && r.book === "divine-comedy" && r.chapter >= 1 ? "ok" : "failed"
      }

      else if (view === "divine") { r.goTo("divine-comedy", 2, 0); return r.translationId === "divine-comedy" ? "ok" : "failed" }
      else if (view === "quote") { r.goTo("jekyll-hyde", 8, 0); return r.translationId === "jekyll-hyde" ? "ok" : "failed" }
      else if (view === "quote-show") { r.pageView.showVerse(93); return r.pageView.page > 0 ? "ok" : "failed" }
      else if (view === "library-filter") {
        r.openLibrary(true); r.libraryView.setQuery("dostoevsky")
        const books = r.libraryView.rows.filter(row => row.type === "book")
        return books.length && books.every(row => /dostoevsky/i.test(row.author)) ? "ok" : "failed"
      }
      else if (view === "search-results") {
        r.setMode("search"); r.searchView.show(); r.searchView.query = "Utterson"; r.searchView.run()
        return r.searchView.results.length > 0 ? "ok" : "failed"
      }
      else if (view === "search-open") {
        r.setMode("search"); r.searchView.show(); r.searchView.query = "Utterson"; r.searchView.run()
        if (!r.searchView.results.length) return "failed"
        r.searchView.open(0)
        return r.mode === "read" && r.selectedVerse > 0 ? "ok" : "failed"
      }
      else return "unknown"
      return "ok"
    }
  }
}
