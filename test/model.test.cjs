const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const read = (name) => JSON.parse(fs.readFileSync(path.join(root, name), "utf8"));

function loadModel() {
  const sandbox = { window: {}, console };
  vm.createContext(sandbox);
  const names = ["CANON", "TRANSLATIONS", "hasBook", "bookName", "bookContext", "chapterItems",
    "chapterCount", "chapterLabel", "referenceLabel", "canonBook", "canonReference",
    "nextChapter", "verseData", "chapterFlow", "flowHtml", "paginate", "plainText",
    "buildSearchIndex", "search", "touchMark", "touchPlace", "translationAbbrev",
    "translationLanguage", "clamp", "partTitle", "verseKey"];
  vm.runInContext(fs.readFileSync(path.join(root, "Model.js"), "utf8") +
    `\nglobalThis.Model = { ${names.join(", ")} };`, sandbox);
  return sandbox.Model;
}

test("all 94 editions are complete plugin data", () => {
  const M = loadModel();
  const shelf = read("data/library.json");
  assert.equal(M.CANON.length, 94);
  assert.equal(shelf.books.length, 94);
  assert.equal(M.TRANSLATIONS.length, 94);
  assert.equal(new Set(shelf.books.map((book) => book.id)).size, 94);
  for (const row of shelf.books) {
    const book = read(`data/${row.id}/all.json`);
    assert.equal(M.hasBook(book, row.book), true, row.book);
    assert.equal(M.bookName(book, row.book), row.title, row.book);
    assert.ok(row.author.length > 0, row.book);
    assert.equal(M.chapterCount(book, row.book), row.parts, row.book);
    assert.ok(M.chapterLabel(book, row.book, 1).length > 0, row.book);
    if (row.cover) assert.ok(fs.statSync(path.join(root, "assets", "covers", path.basename(row.cover))).size > 100, `${row.book} cover`);
  }
});

test("Christian classics keep their printed divisions and searchable passages", () => {
  const M = loadModel();
  for (const [id, part, label, phrase] of [
    ["confessions", 8, "Book VIII", "take up and read"],
    ["summa-prima-pars", 2, "Question 2. The Existence of God", "can be proved in five ways"],
    ["kierkegaard", 2, "Diapsalmata", "what is a poet"],
    ["wesley-sermons", 16, "Sermon XVI. The Means of Grace", "usual channels of his grace"]
  ]) {
    const book = read(`data/${id}/all.json`);
    const hits = M.search(M.buildSearchIndex(book), `"${phrase}"`, {}, 20, book);
    const hit = hits.find(row => row.chapter === part);
    assert.ok(hit, id);
    assert.equal(hit.reference, `${M.canonBook(id).name} · ${label} · ¶${hit.number}`);
    for (const [i, paragraphs] of book.chapters.entries()) {
      assert.ok(paragraphs.length, `${id} part ${i + 1}`);
      const key = M.verseKey(id, i + 1, paragraphs.at(-1)[0]);
      assert.equal(M.touchMark({}, "bookmarks", key, 1, 1000).bookmarks?.[key], 1, key);
    }
  }
});

test("reading flow, citations and whole-library search work", () => {
  const M = loadModel();
  const shelf = read("data/library.json");
  const notesRow = shelf.books.find((book) => book.id === "notes-underground");
  assert.ok(notesRow);
  const notes = read("data/notes-underground/all.json");
  assert.equal(M.chapterCount(notes, notes.id), 22);
  assert.equal(M.chapterLabel(notes, notes.id, 16), "Part II: À Propos of the Wet Snow · IV");
  assert.equal(M.referenceLabel(notes, notes.id, 16, 5), "Notes from Underground · Part II: À Propos of the Wet Snow · IV · ¶5");
  const flow = M.chapterFlow(notes, notes.id, 1, { pixel: "", pageWidth: 600 });
  assert.ok(flow && flow.blocks && flow.blocks.length > 0);
  const html = M.flowHtml(flow, { accent: "#eb4034" });
  assert.ok(!/undefined|null/.test(html));
  assert.ok(M.nextChapter(notes, notes.id, 1, 1).chapter === 2);
  assert.equal(M.nextChapter(notes, notes.id, 22, 1), null);

  const index = M.buildSearchIndex(notes);
  const town = read("data/dracula/all.json");
  const hits = M.search(index.concat(M.buildSearchIndex(town)), "\"underground\"", { accent: "#eb4034" }, 100, notes);
  assert.ok(hits.length > 0);
  assert.ok(hits.every((hit) => hit.text.toLowerCase().includes("underground")));
});

test("block quotes and inline emphasis render in the rich flow", () => {
  const M = loadModel();
  const meta = read("data/jekyll-hyde/all.json");
  const items = M.chapterItems(meta, "jekyll-hyde", 8, { redLetters: false, plain: false, rtl: false });
  assert.ok(items.some((item) => item.type === "verse" && item.quote === 1));
  assert.ok(items.some((item) => item.html.includes("<i>")));
  const flow = M.chapterFlow(meta, meta.id, 8, { pixel: "", pageWidth: 600 });
  assert.ok(flow.blocks.some((block) => block.type === "bq" && block.level === 1));
  const html = M.flowHtml(flow, {
    line: 24, gap: 12, gutter: 30, indent: 14, numberSize: 14, labelSize: 11,
    pixel: "", number: "#888888", soft: "#bbbbbb", strong: "#ffffff", accent: "#eb4034",
    digit: 8, dash: 4
  }).html;
  assert.ok(html.includes("▎"));
  assert.ok(!html.includes("undefined"));
});

test("reader marks are namespaced, clipped and do not mutate old state", () => {
  const M = loadModel();
  const before = {};
  const highlighted = M.touchMark(before, "highlights", "notes-underground:1:2", 2, 1000);
  assert.deepEqual(before, {});
  assert.equal(highlighted.highlights["notes-underground:1:2"], 2);
  assert.equal(M.touchMark(before, "highlights", "bad", 2, 1000).highlights, undefined);
  const noted = M.touchMark(highlighted, "notes", "notes-underground:1:2", "A note about spite", 2000);
  assert.equal(noted.notes["notes-underground:1:2"], "A note about spite");
  assert.equal(M.touchMark(noted, "notes", "notes-underground:1:2", "   ", 3000).notes["notes-underground:1:2"], undefined);
  const marked = M.touchMark(before, "bookmarks", "dracula:1:2", 1, 4000);
  assert.equal(marked.bookmarks["dracula:1:2"], 1);
  const placed = M.touchPlace(before, "dracula", 7, 12, 5000);
  assert.deepEqual({ book: placed.last.book, chapter: placed.last.chapter, verse: placed.last.verse }, { book: "dracula", chapter: 7, verse: 12 });
  assert.equal(M.touchPlace(before, "not-a-book", 1, 1, 5000).last, undefined);
});
