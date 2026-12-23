// Pure helpers for the Bible panel: canon table, reference parsing, typeset
// verse HTML, search and snippets. No QML objects here, so the panel can call
// these without binding loops.
//
// Translation JSON (data/<id>.json) is a flat list of chapters plus the books
// the translation actually carries:
//   books[i] = [id, name, abbr, chapters, firstChapter, source]
//   chapters[chapterIndex] = [[number, numberEnd, text, marks, spans], ...]
//   mark = [offset, kind, level, payload]
//   span = [start, end, style]
// A book id is stable across translations, so a highlight or a bookmark is
// written as "<id>:<chapter>:<verse>" and survives a translation switch. The
// chapter list is positional, so a book whose first chapter is not 1 (the
// KJV's Rest of Esther starts at chapter 10) records that in firstChapter.
// Offsets are QML string indices (the build scripts convert USFM offsets).

// ---- Canon -------------------------------------------------------------
// Every book any bundled tradition reads, in the order a full Bible prints
// them: the Protestant Old Testament, the deuterocanon, the New Testament,
// then the pseudepigrapha. `group` drives the library's sections.
var CANON = [
  { id: "gen", name: "Genesis", abbr: "Gen", chapters: 50, group: "Law", aliases: ["gen", "ge", "gn"] },
  { id: "exo", name: "Exodus", abbr: "Exod", chapters: 40, group: "Law", aliases: ["ex", "exo", "exod", "exd"] },
  { id: "lev", name: "Leviticus", abbr: "Lev", chapters: 27, group: "Law", aliases: ["lev", "le", "lv"] },
  { id: "num", name: "Numbers", abbr: "Num", chapters: 36, group: "Law", aliases: ["num", "nu", "nm", "nb"] },
  { id: "deu", name: "Deuteronomy", abbr: "Deut", chapters: 34, group: "Law", aliases: ["deut", "deu", "de", "dt"] },
  { id: "jos", name: "Joshua", abbr: "Josh", chapters: 24, group: "History", aliases: ["josh", "jos", "jsh"] },
  { id: "jdg", name: "Judges", abbr: "Judg", chapters: 21, group: "History", aliases: ["judg", "jdg", "jg", "jdgs"] },
  { id: "rut", name: "Ruth", abbr: "Ruth", chapters: 4, group: "History", aliases: ["ruth", "rth", "ru", "rut"] },
  { id: "1sa", name: "1 Samuel", abbr: "1 Sam", chapters: 31, group: "History", aliases: ["1sam", "1sa", "1sm", "1s", "1kgdms"] },
  { id: "2sa", name: "2 Samuel", abbr: "2 Sam", chapters: 24, group: "History", aliases: ["2sam", "2sa", "2sm", "2s"] },
  { id: "1ki", name: "1 Kings", abbr: "1 Kgs", chapters: 22, group: "History", aliases: ["1kgs", "1ki", "1kin", "1k", "1kg"] },
  { id: "2ki", name: "2 Kings", abbr: "2 Kgs", chapters: 25, group: "History", aliases: ["2kgs", "2ki", "2kin", "2k", "2kg"] },
  { id: "1ch", name: "1 Chronicles", abbr: "1 Chr", chapters: 29, group: "History", aliases: ["1chr", "1ch", "1chron", "1chro"] },
  { id: "2ch", name: "2 Chronicles", abbr: "2 Chr", chapters: 36, group: "History", aliases: ["2chr", "2ch", "2chron", "2chro"] },
  { id: "ezr", name: "Ezra", abbr: "Ezra", chapters: 10, group: "History", aliases: ["ezra", "ezr", "ez"] },
  { id: "neh", name: "Nehemiah", abbr: "Neh", chapters: 13, group: "History", aliases: ["neh", "ne"] },
  { id: "est", name: "Esther", abbr: "Esth", chapters: 10, group: "History", aliases: ["esth", "est", "es"] },
  { id: "job", name: "Job", abbr: "Job", chapters: 42, group: "Wisdom", aliases: ["job", "jb"] },
  { id: "psa", name: "Psalms", abbr: "Ps", chapters: 150, group: "Wisdom", aliases: ["ps", "psa", "psalm", "pss", "psm", "pslm"] },
  { id: "pro", name: "Proverbs", abbr: "Prov", chapters: 31, group: "Wisdom", aliases: ["prov", "pro", "prv", "pr"] },
  { id: "ecc", name: "Ecclesiastes", abbr: "Eccl", chapters: 12, group: "Wisdom", aliases: ["eccl", "ecc", "ec", "eccles", "qoh", "qoheleth"] },
  { id: "sng", name: "Song of Solomon", abbr: "Song", chapters: 8, group: "Wisdom", aliases: ["song", "sng", "sos", "so", "songofsongs", "canticles", "cant"] },
  { id: "isa", name: "Isaiah", abbr: "Isa", chapters: 66, group: "Major prophets", aliases: ["isa", "is"] },
  { id: "jer", name: "Jeremiah", abbr: "Jer", chapters: 52, group: "Major prophets", aliases: ["jer", "je", "jr"] },
  { id: "lam", name: "Lamentations", abbr: "Lam", chapters: 5, group: "Major prophets", aliases: ["lam", "la"] },
  { id: "ezk", name: "Ezekiel", abbr: "Ezek", chapters: 48, group: "Major prophets", aliases: ["ezek", "eze", "ezk"] },
  { id: "dan", name: "Daniel", abbr: "Dan", chapters: 12, group: "Major prophets", aliases: ["dan", "da", "dn"] },
  { id: "hos", name: "Hosea", abbr: "Hos", chapters: 14, group: "Minor prophets", aliases: ["hos", "ho"] },
  { id: "jol", name: "Joel", abbr: "Joel", chapters: 3, group: "Minor prophets", aliases: ["joel", "jl", "jol"] },
  { id: "amo", name: "Amos", abbr: "Amos", chapters: 9, group: "Minor prophets", aliases: ["amos", "am", "amo"] },
  { id: "oba", name: "Obadiah", abbr: "Obad", chapters: 1, group: "Minor prophets", aliases: ["obad", "ob", "oba"] },
  { id: "jon", name: "Jonah", abbr: "Jonah", chapters: 4, group: "Minor prophets", aliases: ["jonah", "jnh", "jon"] },
  { id: "mic", name: "Micah", abbr: "Mic", chapters: 7, group: "Minor prophets", aliases: ["mic", "mc"] },
  { id: "nam", name: "Nahum", abbr: "Nah", chapters: 3, group: "Minor prophets", aliases: ["nah", "na", "nam"] },
  { id: "hab", name: "Habakkuk", abbr: "Hab", chapters: 3, group: "Minor prophets", aliases: ["hab", "hb"] },
  { id: "zep", name: "Zephaniah", abbr: "Zeph", chapters: 3, group: "Minor prophets", aliases: ["zeph", "zep", "zp"] },
  { id: "hag", name: "Haggai", abbr: "Hag", chapters: 2, group: "Minor prophets", aliases: ["hag", "hg"] },
  { id: "zec", name: "Zechariah", abbr: "Zech", chapters: 14, group: "Minor prophets", aliases: ["zech", "zec", "zc"] },
  { id: "mal", name: "Malachi", abbr: "Mal", chapters: 4, group: "Minor prophets", aliases: ["mal", "ml"] },

  { id: "1es", name: "1 Esdras", abbr: "1 Es", chapters: 9, group: "Deuterocanon", aliases: ["1esdras", "1es", "esdras1", "thirdesdras", "3ezra"] },
  { id: "2es", name: "2 Esdras", abbr: "2 Es", chapters: 16, group: "Deuterocanon", aliases: ["2esdras", "2es", "esdras2", "fourthezra", "4ezra"] },
  { id: "tob", name: "Tobit", abbr: "Tob", chapters: 14, group: "Deuterocanon", aliases: ["tobit", "tob", "tobias"] },
  { id: "jdt", name: "Judith", abbr: "Jdt", chapters: 16, group: "Deuterocanon", aliases: ["judith", "jdt"] },
  { id: "estg", name: "The Rest of Esther", abbr: "Rest Esth", chapters: 7, first: 10, group: "Deuterocanon", aliases: ["restofesther", "greekesther", "additionstoesther", "esthergreek", "estg"] },
  { id: "wis", name: "Wisdom of Solomon", abbr: "Wis", chapters: 19, group: "Deuterocanon", aliases: ["wisdom", "wisdomofsolomon", "wis"] },
  { id: "sir", name: "Sirach", abbr: "Sir", chapters: 51, group: "Deuterocanon", aliases: ["sirach", "ecclesiasticus", "ecclus", "ben-sira", "ben-sirach"] },
  { id: "bar", name: "Baruch", abbr: "Bar", chapters: 6, group: "Deuterocanon", aliases: ["baruch", "bar"] },
  { id: "lje", name: "Letter of Jeremiah", abbr: "Lje", chapters: 1, group: "Deuterocanon", aliases: ["letterofjeremiah", "epistleofjeremiah", "jeremiahsletter", "lje"] },
  { id: "s3y", name: "Song of the Three", abbr: "S3Y", chapters: 1, group: "Deuterocanon", aliases: ["songofthree", "songofthethree", "songofthreechildren", "prayerofazariah", "azariah", "s3y"] },
  { id: "sus", name: "Susanna", abbr: "Sus", chapters: 1, group: "Deuterocanon", aliases: ["susanna", "sus"] },
  { id: "bel", name: "Bel and the Dragon", abbr: "Bel", chapters: 1, group: "Deuterocanon", aliases: ["belandthedragon", "bel", "dragon"] },
  { id: "man", name: "Prayer of Manasseh", abbr: "Man", chapters: 1, group: "Deuterocanon", aliases: ["prayerofmanasseh", "manasseh", "man"] },
  { id: "1ma", name: "1 Maccabees", abbr: "1 Ma", chapters: 16, group: "Deuterocanon", aliases: ["1maccabees", "1ma", "1macc", "maccabees1"] },
  { id: "2ma", name: "2 Maccabees", abbr: "2 Ma", chapters: 15, group: "Deuterocanon", aliases: ["2maccabees", "2ma", "2macc", "maccabees2"] },
  { id: "3ma", name: "3 Maccabees", abbr: "3 Ma", chapters: 7, group: "Deuterocanon", aliases: ["3maccabees", "3ma", "3macc", "maccabees3"] },
  { id: "4ma", name: "4 Maccabees", abbr: "4 Ma", chapters: 18, group: "Deuterocanon", aliases: ["4maccabees", "4ma", "4macc", "maccabees4"] },
  { id: "ps151", name: "Psalm 151", abbr: "Ps 151", chapters: 1, group: "Deuterocanon", aliases: ["psalm151", "ps151", "psa151"] },

  { id: "mat", name: "Matthew", abbr: "Matt", chapters: 28, group: "Gospels", aliases: ["matt", "mat", "mt"] },
  { id: "mrk", name: "Mark", abbr: "Mark", chapters: 16, group: "Gospels", aliases: ["mark", "mrk", "mk", "mr", "mar"] },
  { id: "luk", name: "Luke", abbr: "Luke", chapters: 24, group: "Gospels", aliases: ["luke", "luk", "lk", "lu"] },
  { id: "jhn", name: "John", abbr: "John", chapters: 21, group: "Gospels", aliases: ["john", "jhn", "jn", "joh", "jo"] },
  { id: "act", name: "Acts", abbr: "Acts", chapters: 28, group: "Gospels", aliases: ["acts", "act", "ac"] },
  { id: "rom", name: "Romans", abbr: "Rom", chapters: 16, group: "Letters", aliases: ["rom", "ro", "rm"] },
  { id: "1co", name: "1 Corinthians", abbr: "1 Cor", chapters: 16, group: "Letters", aliases: ["1cor", "1co", "1corinthians"] },
  { id: "2co", name: "2 Corinthians", abbr: "2 Cor", chapters: 13, group: "Letters", aliases: ["2cor", "2co", "2corinthians"] },
  { id: "gal", name: "Galatians", abbr: "Gal", chapters: 6, group: "Letters", aliases: ["gal", "ga"] },
  { id: "eph", name: "Ephesians", abbr: "Eph", chapters: 6, group: "Letters", aliases: ["eph", "ephes"] },
  { id: "php", name: "Philippians", abbr: "Phil", chapters: 4, group: "Letters", aliases: ["phil", "php", "pp", "philip"] },
  { id: "col", name: "Colossians", abbr: "Col", chapters: 4, group: "Letters", aliases: ["col", "co"] },
  { id: "1th", name: "1 Thessalonians", abbr: "1 Thess", chapters: 5, group: "Letters", aliases: ["1thess", "1th", "1thes", "1ts"] },
  { id: "2th", name: "2 Thessalonians", abbr: "2 Thess", chapters: 3, group: "Letters", aliases: ["2thess", "2th", "2thes", "2ts"] },
  { id: "1ti", name: "1 Timothy", abbr: "1 Tim", chapters: 6, group: "Letters", aliases: ["1tim", "1ti", "1tm"] },
  { id: "2ti", name: "2 Timothy", abbr: "2 Tim", chapters: 4, group: "Letters", aliases: ["2tim", "2ti", "2tm"] },
  { id: "tit", name: "Titus", abbr: "Titus", chapters: 3, group: "Letters", aliases: ["titus", "tit", "ti"] },
  { id: "phm", name: "Philemon", abbr: "Phlm", chapters: 1, group: "Letters", aliases: ["phlm", "phm", "philem", "pm"] },
  { id: "heb", name: "Hebrews", abbr: "Heb", chapters: 13, group: "Letters", aliases: ["heb", "he"] },
  { id: "jas", name: "James", abbr: "Jas", chapters: 5, group: "Letters", aliases: ["jas", "jm", "jam", "james"] },
  { id: "1pe", name: "1 Peter", abbr: "1 Pet", chapters: 5, group: "Letters", aliases: ["1pet", "1pe", "1pt", "1p"] },
  { id: "2pe", name: "2 Peter", abbr: "2 Pet", chapters: 3, group: "Letters", aliases: ["2pet", "2pe", "2pt", "2p"] },
  { id: "1jn", name: "1 John", abbr: "1 John", chapters: 5, group: "Letters", aliases: ["1john", "1jn", "1jhn", "1j", "1jo"] },
  { id: "2jn", name: "2 John", abbr: "2 John", chapters: 1, group: "Letters", aliases: ["2john", "2jn", "2jhn", "2j", "2jo"] },
  { id: "3jn", name: "3 John", abbr: "3 John", chapters: 1, group: "Letters", aliases: ["3john", "3jn", "3jhn", "3j", "3jo"] },
  { id: "jud", name: "Jude", abbr: "Jude", chapters: 1, group: "Letters", aliases: ["jude", "jud", "jd"] },
  { id: "rev", name: "Revelation", abbr: "Rev", chapters: 22, group: "Apocalypse", aliases: ["rev", "re", "rv", "revelations", "apocalypse", "apoc"] },

  { id: "1en", name: "1 Enoch", abbr: "1 En", chapters: 108, group: "Pseudepigrapha", aliases: ["1enoch", "1en", "enoch", "ethiopicenoch"] },
  { id: "jub", name: "Jubilees", abbr: "Jub", chapters: 50, group: "Pseudepigrapha", aliases: ["jubilees", "jub", "littlegenesis", "leptogenesis"] },

  { id: "gth", name: "Gospel of Thomas", abbr: "Thom", chapters: 1, group: "Gnostic Gospels", aliases: ["gospelofthomas", "thomas", "gth", "gthomas"] },
  { id: "gmary", name: "Gospel of Mary", abbr: "Mary", chapters: 1, group: "Gnostic Gospels", aliases: ["gospelofmary", "mary", "gmary", "marymagdalene"] },
  { id: "gtruth", name: "Gospel of Truth", abbr: "Truth", chapters: 1, group: "Gnostic Gospels", aliases: ["gospeloftruth", "truth", "gtruth"] },
  { id: "apocjn", name: "Apocryphon of John", abbr: "Ap. John", chapters: 1, group: "Gnostic Gospels", aliases: ["apocryphonofjohn", "apocryphon", "secretbookofjohn", "secretwritingofjohn", "apocjn", "apjohn"] },
  { id: "gphil", name: "Gospel of Philip", abbr: "G.Phil", chapters: 1, group: "Gnostic Gospels", aliases: ["gospelofphilip", "gphilip", "gphil", "philipp"] },
  { id: "gjudas", name: "Gospel of Judas", abbr: "Judas", chapters: 1, group: "Gnostic Gospels", aliases: ["gospelofjudas", "gjudas", "judasiscariot"] },
  { id: "hyparch", name: "Hypostasis of the Archons", abbr: "Hyp. Arch.", chapters: 1, group: "Gnostic Gospels", aliases: ["hypostasisofthearchons", "hypostasis", "hyparch", "realityoftherulers", "substanceofthearchons"] },
  { id: "origin", name: "On the Origin of the World", abbr: "Origin", chapters: 1, group: "Gnostic Gospels", aliases: ["ontheoriginoftheworld", "originoftheworld", "origin"] },
  { id: "thunder", name: "The Thunder, Perfect Mind", abbr: "Thunder", chapters: 1, group: "Gnostic Gospels", aliases: ["thunderperfectmind", "thunder", "perfectmind"] },
  { id: "dialsav", name: "Dialogue of the Savior", abbr: "Dialogue", chapters: 1, group: "Gnostic Gospels", aliases: ["dialogueofthesavior", "dialogue", "dialsav"] },
  { id: "gemypt", name: "Gospel of the Egyptians", abbr: "Egyptians", chapters: 1, group: "Gnostic Gospels", aliases: ["gospeloftheegyptians", "egyptians", "gemypt", "holybook", "sacredbook", "sacredbookofthegreatunseenspirit"] }
];

// Group order for a library. A translation only shows the groups it carries.
var GROUPS = [
  { id: "ot", title: "Old Testament", match: ["Law", "History", "Wisdom", "Major prophets", "Minor prophets"] },
  { id: "deutero", title: "Deuterocanon", match: ["Deuterocanon"] },
  { id: "nt", title: "New Testament", match: ["Gospels", "Letters", "Apocalypse"] },
  { id: "pseudo", title: "Pseudepigrapha", match: ["Pseudepigrapha"] },
  { id: "gnostic", title: "Gnostic Gospels", match: ["Gnostic Gospels"] }
];

// The first 66 ids, in the order schema-1 state files numbered books. Saved
// highlights and reading history are rewritten from this order.
var LEGACY_IDS = [];
(function() {
  for (var i = 0; i < CANON.length; i++) {
    if (CANON[i].group !== "Deuterocanon" && CANON[i].group !== "Pseudepigrapha" &&
        CANON[i].group !== "Gnostic Gospels")
      LEGACY_IDS.push(CANON[i].id);
  }
})();

var TRANSLATIONS = [
  { id: "kjv", abbrev: "KJV", name: "King James Version", short: "seven public-domain translations" },
  { id: "web", abbrev: "WEB", name: "World English Bible" },
  { id: "bsb", abbrev: "BSB", name: "Berean Standard Bible" },
  { id: "asv", abbrev: "ASV", name: "American Standard Version" },
  { id: "ylt", abbrev: "YLT", name: "Young's Literal Translation" },
  { id: "dby", abbrev: "DBY", name: "Darby Translation" },
  { id: "wbs", abbrev: "WBS", name: "Webster Bible" },
  // The most-read languages after English, each in a public-domain or openly
  // licensed edition (see LICENSES.md). `language` is a BCP 47 code; `rtl`
  // marks the scripts that read right to left.
  { id: "cuvs", abbrev: "CUV", name: "和合本（简体）", english: "Chinese Union Version (Simplified)", language: "zh" },
  { id: "hiirv", abbrev: "IRV-HI", name: "इंडियन रिवाइज्ड वर्जन", english: "Indian Revised Version (Hindi)", language: "hi" },
  { id: "rv1909", abbrev: "RV1909", name: "Reina-Valera 1909", english: "Reina-Valera 1909", language: "es" },
  { id: "svd", abbrev: "SVD", name: "ترجمة فان دايك", english: "Smith & Van Dyck", language: "ar", rtl: true },
  { id: "lsg", abbrev: "LSG", name: "Louis Segond 1910", english: "Louis Segond 1910", language: "fr" },
  { id: "bnirv", abbrev: "IRV-BN", name: "ইন্ডিয়ান রিভাইজড ভার্সন", english: "Indian Revised Version (Bengali)", language: "bn" },
  { id: "blivre", abbrev: "BLIVRE", name: "Bíblia Livre", english: "Bíblia Livre", language: "pt" },
  { id: "synod", abbrev: "SYNOD", name: "Синодальный перевод", english: "Russian Synodal", language: "ru" },
  { id: "ayt", abbrev: "AYT", name: "Alkitab Yang Terbuka", english: "Alkitab Yang Terbuka", language: "id" },
  { id: "urgv", abbrev: "UGV", name: "اردو جیو ورژن", english: "Urdu Geo Version", language: "ur", rtl: true },
  { id: "lut1912", abbrev: "LUT1912", name: "Lutherbibel 1912", english: "Luther Bible 1912", language: "de" },
  { id: "ubg", abbrev: "UBG", name: "Uwspółcześniona Biblia Gdańska", english: "Updated Gdańsk Bible", language: "pl" },
  { id: "kjva", abbrev: "KJVA", name: "King James Version + Apocrypha", extended: true },
  { id: "apocrypha", abbrev: "APOC", name: "Apocrypha & Pseudepigrapha", extended: true },
  { id: "gnostic", abbrev: "GNOS", name: "Gnostic Gospels", extended: true }
];

// Languages in the order the menu offers them: English, then by number of
// speakers. `name` is in English, `native` in the language itself.
var LANGUAGES = [
  { code: "en", name: "English", native: "English" },
  { code: "zh", name: "Chinese", native: "中文" },
  { code: "hi", name: "Hindi", native: "हिन्दी" },
  { code: "es", name: "Spanish", native: "Español" },
  { code: "ar", name: "Arabic", native: "العربية", rtl: true },
  { code: "fr", name: "French", native: "Français" },
  { code: "bn", name: "Bengali", native: "বাংলা" },
  { code: "pt", name: "Portuguese", native: "Português" },
  { code: "ru", name: "Russian", native: "Русский" },
  { code: "id", name: "Indonesian", native: "Bahasa Indonesia" },
  { code: "ur", name: "Urdu", native: "اردو", rtl: true },
  { code: "de", name: "German", native: "Deutsch" },
  { code: "pl", name: "Polish", native: "Polski" }
];

function translationLanguage(id) {
  var meta = translationMeta(id);
  return meta && meta.language ? meta.language : "en";
}

function languageMeta(code) {
  for (var i = 0; i < LANGUAGES.length; i++) if (LANGUAGES[i].code === code) return LANGUAGES[i];
  return null;
}

function isRtl(id) {
  var meta = translationMeta(id);
  return !!(meta && meta.rtl);
}

// The translations in one language, in menu order.
function translationsIn(code) {
  return TRANSLATIONS.filter(function(item) { return (item.language || "en") === code; });
}

// Every language with its translations: [{ code, name, native, rtl, translations }].
function languages() {
  return LANGUAGES.map(function(language) {
    return Object.assign({}, language, { translations: translationsIn(language.code) });
  }).filter(function(language) { return language.translations.length > 0; });
}

// ---- Canon lookup ------------------------------------------------------
var CANON_BY_ID = {};
var CANON_INDEX = {};
(function() {
  for (var i = 0; i < CANON.length; i++) {
    CANON_BY_ID[CANON[i].id] = CANON[i];
    CANON_INDEX[CANON[i].id] = i;
  }
})();

function canonBook(id) { return CANON_BY_ID[id] || null; }
function canonIndex(id) { return CANON_INDEX[id] === undefined ? -1 : CANON_INDEX[id]; }
function bookIds() { return CANON.map(function(book) { return book.id; }); }
function isLegacyNumber(value) { return typeof value === "number" && value >= 0 && value < 66; }

// Lower case, and Arabic-script vowel marks and tatweel dropped with the alef
// forms made one, so a name or a word typed plainly matches the pointed text.
function foldText(text) {
  return String(text).toLowerCase()
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "")
    .replace(/[\u0622\u0623\u0625\u0671]/g, "\u0627");
}

// "jn 3:16", "1co13", "Rom 8", "tobit 6", "revalation 21" and "3:16" (current
// book) all land on the same shape. Returns null when there is no book.
function normalizeQueryBook(token) {
  return foldText(token).replace(/[.\s]/g, "").replace(/-/g, "");
}

function editDistance(a, b) {
  if (a === b) return 0;
  var prev = [], cur = [], i, j;
  for (j = 0; j <= b.length; j++) prev[j] = j;
  for (i = 1; i <= a.length; i++) {
    cur[0] = i;
    for (j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
    }
    for (j = 0; j <= b.length; j++) prev[j] = cur[j];
  }
  return prev[b.length];
}

// Returns the canonical book id, or "" when the token names nothing.
function findBook(token, translation) {
  var normalized = normalizeQueryBook(token);
  if (!normalized) return "";
  var best = "", bestDistance = 99;
  for (var i = 0; i < CANON.length; i++) {
    var book = CANON[i];
    // A book the current translation cannot open should not win a near tie
    // against one that it can when both names are almost as close.
    var penalty = translation && !hasBook(translation, book.id) ? 0.6 : 0;
    var names = [book.name, book.abbr].concat(book.aliases || [], ownNames(translation, book.id));
    for (var n = 0; n < names.length; n++) {
      var candidate = normalizeQueryBook(names[n]);
      if (candidate === normalized) return book.id;
      var distance = editDistance(normalized, candidate) + penalty;
      // A translation's own titles can be long ("إنجيل يوحنا", "Евангелие от
      // Иоанна"); the start or the heart of one is enough.
      if (n >= names.length - 2 && translation && normalized.length >= 2) {
        if (candidate.indexOf(normalized) === 0) distance = Math.min(distance, 1 + penalty);
        else if (candidate.indexOf(normalized) > 0) distance = Math.min(distance, 1.5 + penalty);
      }
      if (distance < bestDistance) { bestDistance = distance; best = book.id; }
    }
  }
  return bestDistance <= 2 ? best : "";
}

// Only an exact name, abbreviation or alias; no typo forgiveness.
function exactBook(token, translation) {
  var normalized = normalizeQueryBook(token);
  if (!normalized) return "";
  for (var i = 0; i < CANON.length; i++) {
    var names = [CANON[i].name, CANON[i].abbr, CANON[i].id].concat(CANON[i].aliases || [], ownNames(translation, CANON[i].id));
    for (var n = 0; n < names.length; n++) if (normalizeQueryBook(names[n]) === normalized) return CANON[i].id;
  }
  return "";
}

// A translation's own name and short title for a book ("Иоанна", "约翰福音").
function ownNames(translation, id) {
  if (!translation) return [];
  var own = bookEntry(translation, id);
  return own ? [own.name, own.abbr] : [];
}

function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

// ---- Per-translation book table ---------------------------------------
// A translation's JSON carries books it actually has, in its own order, with
// its own chapter counts. Everything else is derived once and cached.
var PREPARED = {};

function prepare(translation) {
  if (!translation) return null;
  if (PREPARED[translation.id] && PREPARED[translation.id].books === translation.books) return PREPARED[translation.id];
  var books = [], byId = {}, start = 0;
  var raw = translation.books || [];
  for (var i = 0; i < raw.length; i++) {
    var entry = raw[i];
    var id = entry[0];
    var meta = CANON_BY_ID[id] || { id: id, name: entry[1], abbr: entry[2], group: "Deuterocanon" };
    var book = {
      id: id,
      index: i,
      name: entry[1] || meta.name,
      abbr: entry[2] || meta.abbr,
      chapters: entry[3],
      first: entry[4] || 1,
      source: entry[5] || "",
      group: meta.group,
      start: start
    };
    books.push(book);
    byId[id] = book;
    start += book.chapters;
  }
  var prepared = { id: translation.id, books: translation.books, list: books, byId: byId, total: start };
  PREPARED[translation.id] = prepared;
  return prepared;
}

function bookEntry(translation, id) {
  var prepared = prepare(translation);
  return prepared ? prepared.byId[id] || null : null;
}

function hasBook(translation, id) { return bookEntry(translation, id) !== null; }

function bookList(translation) {
  var prepared = prepare(translation);
  return prepared ? prepared.list : [];
}

function chapterCount(translation, id) {
  var book = bookEntry(translation, id);
  if (book) return book.chapters;
  var meta = CANON_BY_ID[id];
  return meta ? meta.chapters : 0;
}

function firstChapter(translation, id) {
  var book = bookEntry(translation, id);
  if (book) return book.first;
  var meta = CANON_BY_ID[id];
  return meta && meta.first ? meta.first : 1;
}

// Translation whose book list contains `id`, preferring the current one, then
// a full Bible, then any translation that has it.
function translationFor(translationId, id) {
  if (hasBookLoaded(translationId, id)) return translationId;
  for (var i = 0; i < TRANSLATIONS.length; i++) {
    var candidate = TRANSLATIONS[i];
    if (hasBookLoaded(candidate.id, id)) return candidate.id;
  }
  return translationId;
}

// A translation file is only in memory once it has been read. This answers
// from the small static table below, so navigation can say "open this in KJVA"
// before KJVA has been loaded.
var BOOKS_IN = {
  kjva: ["1es", "2es", "tob", "jdt", "estg", "wis", "sir", "bar", "s3y", "sus", "bel", "man", "1ma", "2ma"],
  apocrypha: ["3ma", "4ma", "lje", "ps151", "1en", "jub"],
  gnostic: ["gth", "gmary", "gtruth", "apocjn", "gphil", "gjudas", "hyparch", "origin",
            "thunder", "dialsav", "gemypt"]
};


function translationMeta(id) {
  for (var i = 0; i < TRANSLATIONS.length; i++) if (TRANSLATIONS[i].id === id) return TRANSLATIONS[i];
  return null;
}

function translationAbbrev(id) {
  var meta = translationMeta(id);
  return meta ? meta.abbrev : String(id || "").toUpperCase();
}

function translationName(id) {
  var meta = translationMeta(id);
  return meta ? meta.name : id;
}

// The library a picker draws: only groups the translation carries, and only
// its own titles for the books, with a section heading per group.
function libraryGroups(translation) {
  var books = bookList(translation);
  var out = [];
  for (var g = 0; g < GROUPS.length; g++) {
    var group = GROUPS[g];
    var rows = [];
    for (var i = 0; i < books.length; i++) {
      if (group.match.indexOf(books[i].group) < 0) continue;
      rows.push({ book: books[i], section: books[i].group });
    }
    if (rows.length) out.push({ id: group.id, title: group.title, books: rows });
  }
  return out;
}

// Books the current translation lacks, grouped the same way, for the "open in
// another tradition" affordance in the library.
function missingGroups(translation) {
  var out = [];
  for (var g = 0; g < GROUPS.length; g++) {
    var group = GROUPS[g];
    var rows = [];
    for (var i = 0; i < CANON.length; i++) {
      var book = CANON[i];
      if (group.match.indexOf(book.group) < 0) continue;
      if (hasBook(translation, book.id)) continue;
      rows.push({ id: book.id, name: book.name, abbr: book.abbr, chapters: book.chapters, group: book.group });
    }
    if (rows.length) out.push({ id: group.id, title: group.title, books: rows });
  }
  return out;
}

// ---- Labels and references --------------------------------------------
function bookName(translation, id) {
  var book = bookEntry(translation, id);
  if (book) return book.name;
  var meta = CANON_BY_ID[id];
  return meta ? meta.name : "";
}

function bookAbbr(translation, id) {
  var book = bookEntry(translation, id);
  if (book) return book.abbr;
  var meta = CANON_BY_ID[id];
  return meta ? meta.abbr : "";
}





function verseKey(id, chapter, verse) { return id + ":" + chapter + ":" + verse; }

function chapterPosition(translation, id, chapter) {
  var book = bookEntry(translation, id);
  if (!book) return -1;
  var position = chapter - book.first;
  if (position < 0 || position >= book.chapters) return -1;
  return book.start + position;
}

function chapterVerses(translation, id, chapter) {
  if (!translation) return [];
  var position = chapterPosition(translation, id, chapter);
  if (position < 0) return [];
  return translation.chapters[position] || [];
}

function verseData(translation, id, chapter, number) {
  var verses = chapterVerses(translation, id, chapter);
  for (var i = 0; i < verses.length; i++) if (verses[i][0] === number) return verses[i];
  return null;
}

// Flat chapter position, used for sequential navigation across books.
function flatChapters(translation) {
  var prepared = prepare(translation);
  return prepared ? prepared.total : 0;
}

function flatPosition(translation, id, chapter) { return chapterPosition(translation, id, chapter); }

function bookAtFlat(translation, flat) {
  var books = bookList(translation);
  for (var i = 0; i < books.length; i++) {
    if (flat < books[i].start + books[i].chapters) return books[i];
  }
  return books.length ? books[books.length - 1] : null;
}

function chapterAtFlat(translation, flat) {
  var book = bookAtFlat(translation, flat);
  if (!book) return null;
  return { book: book.id, chapter: book.first + (flat - book.start) };
}

function nextChapter(translation, id, chapter, delta) {
  var flat = chapterPosition(translation, id, chapter) + delta;
  if (flat < 0) return null;
  if (flat >= flatChapters(translation)) return null;
  return chapterAtFlat(translation, flat);
}

// The next book in the same library, for "read on" at the end of a book.
function nextBook(translation, id, delta) {
  var books = bookList(translation);
  for (var i = 0; i < books.length; i++) {
    if (books[i].id !== id) continue;
    var target = i + delta;
    if (target < 0 || target >= books.length) return null;
    return books[target].id;
  }
  return "";
}

// ---- Typesetting ------------------------------------------------------
function esc(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function spaces(count) {
  var out = "";
  for (var i = 0; i < count; i++) out += "&nbsp;";
  return out;
}

// A span may be red letters (0), added/italic (1, 3, 4), divine name (2),
// bold (5) or small caps (6). Tags close in reverse order.
function styleOpen(active, opts) {
  var open = "";
  // <font> is the one color form Qt's rich-text engine always honors;
  // CSS color on a span is not reliable across Qt versions.
  if (active[0] && opts.redLetters) open += '<font color="' + opts.red + '">';
  if (active[5]) open += "<b>";
  // A script with no italic of its own is not slanted (opts.plain).
  if ((active[1] || active[3] || active[4]) && !opts.plain) open += "<i>";
  if (active[2] || active[6]) open += '<span style="font-variant:small-caps">';
  return open;
}
function styleClose(active, opts) {
  var close = "";
  if (active[2] || active[6]) close += "</span>";
  if ((active[1] || active[3] || active[4]) && !opts.plain) close += "</i>";
  if (active[5]) close += "</b>";
  if (active[0] && opts.redLetters) close += "</font>";
  return close;
}

function markBreak(kind, level) {
  // Paragraph (0), flush paragraph (1), poetry (2), right poetry (3),
  // centered (4), list (5), stanza blank (6). Headings are chapter items.
  if (kind === 2 || kind === 3 || kind === 5)
    return "<br/>" + spaces(Math.max(0, level) * 3);
  if (kind === 4)
    return "<br/>" + spaces(8);
  if (kind === 6)
    return "<br/><br/>";
  if (kind === 0 || kind === 1)
    return "<br/><br/>";
  return "";
}

function verseHtml(verse, opts) {
  var text = String(verse[2] || "");
  var marks = verse[3] || [];
  var spans = verse[4] || [];
  var events = {};
  function event(pos) {
    if (!events[pos]) events[pos] = { marks: [], add: [], del: [] };
    return events[pos];
  }
  for (var m = 0; m < marks.length; m++) {
    var mark = marks[m];
    if (mark[1] >= 7) continue; // heading, psalm title, speaker: chapter items
    if (mark[0] === 0) continue;
    event(mark[0]).marks.push(mark);
  }
  for (var s = 0; s < spans.length; s++) {
    var span = spans[s];
    event(span[0]).add.push(span);
    event(span[1]).del.push(span);
  }

  var positions = [];
  for (var key in events) positions.push(parseInt(key, 10));
  positions.sort(function(a, b) { return a - b; });

  var active = [0, 0, 0, 0, 0, 0, 0];
  var html = "";
  var at = 0;
  for (var p = 0; p < positions.length; p++) {
    var pos = positions[p];
    if (pos > text.length) pos = text.length;
    if (pos < at) continue;
    if (pos > at) {
      html += styleOpen(active, opts);
      html += esc(text.slice(at, pos));
      html += styleClose(active, opts);
    }
    var ev = events[positions[p]] || events[pos];
    if (ev) {
      for (var d = 0; d < ev.del.length; d++) active[ev.del[d][2]] = Math.max(0, active[ev.del[d][2]] - 1);
      for (var mk = 0; mk < ev.marks.length; mk++) html += markBreak(ev.marks[mk][1], ev.marks[mk][2]);
      for (var a = 0; a < ev.add.length; a++) active[ev.add[a][2]]++;
    }
    at = pos;
  }
  if (at < text.length) {
    html += styleOpen(active, opts);
    html += esc(text.slice(at));
    html += styleClose(active, opts);
  }
  return html || "&nbsp;";
}

function plainText(verse) {
  var text = String(verse[2] || "");
  var marks = verse[3] || [];
  var out = "", at = 0;
  var ordered = marks.slice().sort(function(a, b) { return a[0] - b[0]; });
  for (var i = 0; i < ordered.length; i++) {
    var m = ordered[i];
    if (m[0] < 0 || m[0] > text.length) continue;
    if (m[0] > at) out += text.slice(at, m[0]);
    if (m[0] > 0 || out.length > 0) out += " ";
    at = m[0];
  }
  out += text.slice(at);
  return out.replace(/\s+/g, " ").trim();
}

// Chapter rows for the reader. Headings and psalm titles become their own
// items so the renderer can set them apart; a verse keeps its own paragraph
// or poetry marks for line-by-line typesetting.
function chapterItems(translation, id, chapter, opts) {
  var verses = chapterVerses(translation, id, chapter);
  var items = [];
  var seen = {};
  for (var i = 0; i < verses.length; i++) {
    var verse = verses[i];
    var marks = verse[3] || [];
    var image = marks.find(function(mark) { return mark[1] === 10 && mark[3]; });
    if (image) {
      items.push({ type: "image", src: image[3], alt: verse[2] || "", number: verse[0] });
      continue;
    }
    for (var m = 0; m < marks.length; m++) {
      var mark = marks[m];
      if (mark[1] !== 7 && mark[1] !== 8 && mark[1] !== 9) continue;
      var payload = String(mark[3] || "").trim();
      if (!payload) continue;
      var key = mark[1] + "|" + payload;
      if (seen[key]) continue;
      seen[key] = true;
      items.push({ type: "heading", text: payload, level: mark[1] === 7 ? (mark[2] || 1) : (mark[1] === 8 ? 3 : 2) });
    }
    var poetry = 0, quote = 0;
    for (var p = 0; p < marks.length; p++) {
      if (marks[p][0] === 0 && marks[p][1] === 2 && marks[p][2] > poetry) poetry = marks[p][2];
      if (marks[p][0] === 0 && marks[p][1] === 11 && marks[p][2] > quote) quote = marks[p][2];
    }
    items.push({
      type: "verse",
      index: i,
      number: verse[0],
      end: verse[1],
      html: verseHtml(verse, opts),
      text: plainText(verse),
      poetry: poetry,
      quote: quote
    });
  }
  return items;
}

// ---- Search -----------------------------------------------------------
function normalizeSearch(text) {
  var tokens = [], exclude = [];
  var re = /"([^"]+)"|(\S+)/g, match;
  while ((match = re.exec(text)) !== null) {
    var token = foldText((match[1] || match[2] || "").trim());
    if (!token) continue;
    if (token.charAt(0) === "-" && token.length > 1) exclude.push(token.slice(1));
    else tokens.push(token);
  }
  return { tokens: tokens, exclude: exclude };
}

function buildSearchIndex(translation) {
  var index = [];
  var books = bookList(translation);
  for (var b = 0; b < books.length; b++) {
    var book = books[b];
    for (var c = 0; c < book.chapters; c++) {
      var verses = translation.chapters[book.start + c] || [];
      for (var i = 0; i < verses.length; i++) {
        var text = plainText(verses[i]);
        index.push({
          book: book.id, chapter: book.first + c, index: i,
          number: verses[i][0], end: verses[i][1],
          text: text, low: foldText(text)
        });
      }
    }
  }
  return index;
}



function snippet(text, token, opts) {
  var low = text.toLowerCase();
  var at = low.indexOf(token);
  if (at < 0) at = 0;
  var start = Math.max(0, at - 52);
  var end = Math.min(text.length, at + token.length + 72);
  // Do not open or close the snippet in the middle of a word.
  if (start > 0) { var space = text.indexOf(" ", start); if (space > 0 && space < at) start = space + 1; }
  if (end < text.length) { var lastSpace = text.lastIndexOf(" ", end); if (lastSpace > at + token.length) end = lastSpace; }
  var lead = start > 0 ? "… " : "";
  var tail = end < text.length ? " …" : "";
  var body = text.slice(start, end);
  var hit = body.toLowerCase().indexOf(token);
  if (hit < 0) return esc(lead + body + tail);
  return esc(lead + body.slice(0, hit)) +
    '<font color="' + opts.accent + '"><b>' + esc(body.slice(hit, hit + token.length)) + "</b></font>" +
    esc(body.slice(hit + token.length) + tail);
}

// ---- Reference parsing ------------------------------------------------
function parseReference(input, currentBook, translation) {
  // Direction marks come along when a reference is pasted; they are not part of it.
  var text = String(input || "").replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "").toLowerCase().replace(/\./g, " ").replace(/\s+/g, " ").trim();
  if (!text) return null;

  var verseOnly = text.match(/^(\d+)(?::(\d+)(?:-(\d+))?)?$/);
  if (verseOnly && currentBook) {
    var vc = parseInt(verseOnly[1], 10);
    var vv = verseOnly[2] ? parseInt(verseOnly[2], 10) : 0;
    if (!verseOnly[2] && chapterCount(translation, currentBook) === 1)
      return { book: currentBook, chapter: firstChapter(translation, currentBook), verse: vc, end: vc };
    return {
      book: currentBook,
      chapter: clamp(vc, firstChapter(translation, currentBook), firstChapter(translation, currentBook) + chapterCount(translation, currentBook) - 1),
      verse: vv,
      end: verseOnly[3] ? parseInt(verseOnly[3], 10) : vv
    };
  }

  var named = exactBook(text, translation);
  if (named && /\d$/.test(text)) return { book: named, chapter: firstChapter(translation, named), verse: 0, end: 0 };

  // A book name in any script: everything up to the chapter number.
  var match = text.match(/^((?:[1-4]\s*)?[^\d\s:][^\d:]*?)\s*(\d+)?(?::\s*(\d+)(?:\s*-\s*(\d+))?)?$/);
  if (!match) return null;
  var book = findBook(match[1], translation);
  if (!book) return null;
  var first = firstChapter(translation, book);
  var single = chapterCount(translation, book) === 1;
  // "Thomas 34" and "Jude 5" are a verse in a one-chapter book, not chapter 34.
  if (single && !match[3])
    return { book: book, chapter: first, verse: match[2] ? parseInt(match[2], 10) : 0, end: match[2] ? parseInt(match[2], 10) : 0 };
  var chapter = match[2] ? parseInt(match[2], 10) : first;
  chapter = clamp(chapter, first, first + chapterCount(translation, book) - 1);
  var verse = match[3] ? parseInt(match[3], 10) : 0;
  var end = match[4] ? parseInt(match[4], 10) : verse;
  return { book: book, chapter: chapter, verse: verse, end: end };
}

// ---- State migration ---------------------------------------------------
// Schema-1 files numbered books 0..65 and keyed highlights as "42:3:16".
// Rewrite them to ids so they survive the deuterocanon being inserted.
function legacyId(index) { return LEGACY_IDS[index] || ""; }

function migrateKey(key) {
  var parts = String(key).split(":");
  if (parts.length < 2) return key;
  var id = parts[0];
  if (isLegacyNumber(parseInt(id, 10)) && String(parseInt(id, 10)) === id) id = legacyId(parseInt(id, 10));
  return [id].concat(parts.slice(1)).join(":");
}

function migrateBookField(value) {
  if (typeof value === "number") return legacyId(value);
  return String(value);
}

function migrateState(saved) {
  if (!saved || typeof saved !== "object") return saved;
  if (saved.version >= 2) return saved;
  var next = Object.assign({}, saved);
  next.version = 2;
  next.last = Object.assign({ book: "gen", chapter: 1, verse: 0 }, saved.last || {});
  next.last.book = migrateBookField(next.last.book);
  var fields = ["highlights", "bookmarks", "notes"];
  for (var f = 0; f < fields.length; f++) {
    var source = saved[fields[f]] || {};
    var out = {};
    for (var key in source) out[migrateKey(key)] = source[key];
    next[fields[f]] = out;
  }
  return next;
}

// The daily file from before the canon grew stored a numeric book. Rewrite it
// so today's passage is not a dangling index.
function migrateDaily(saved) {
  var out = { date: "", book: "", chapter: 0, verse: 0 };
  if (!saved || typeof saved !== "object") return out;
  out.date = typeof saved.date === "string" ? saved.date : "";
  out.book = typeof saved.book === "number" ? legacyId(saved.book) : String(saved.book || "");
  out.chapter = parseInt(saved.chapter, 10) || 0;
  out.verse = parseInt(saved.verse, 10) || 0;
  return out;
}

function migrateActivity(saved) {
  if (!saved || typeof saved !== "object") return saved;
  if (saved.version >= 2) return saved;
  var next = Object.assign({}, saved, { version: 2 });
  var seen = [], books = [], days = {};
  var list = Array.isArray(saved.seen) ? saved.seen : [];
  for (var i = 0; i < list.length; i++) {
    var key = migrateKey(list[i]);
    if (seen.indexOf(key) < 0) seen.push(key);
  }
  var bookListSaved = Array.isArray(saved.books) ? saved.books : [];
  for (var b = 0; b < bookListSaved.length; b++) {
    var id = migrateBookField(bookListSaved[b]);
    if (books.indexOf(id) < 0) books.push(id);
  }
  var sourceDays = saved.days || {};
  for (var day in sourceDays) {
    var entry = Object.assign({}, sourceDays[day] || {});
    var keys = Array.isArray(entry.k) ? entry.k : [];
    entry.k = keys.map(migrateKey);
    days[day] = entry;
  }
  next.seen = seen;
  next.books = books;
  next.days = days;
  return next;
}

// ---- Private reading activity -------------------------------------------
// The activity file is local and contains only dates, chapter references
// and counts. No verse text, notes, book names or machine identifiers.
var SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
var SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function dateKey(date) {
  function pad(value) { return value < 10 ? "0" + value : String(value); }
  return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
}

function dayStart(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date, count) {
  var next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + count);
  return next;
}

function shortDate(date) {
  return SHORT_MONTHS[date.getMonth()] + " " + date.getDate();
}

// Twenty weeks of reading, a column a week and a row a weekday, ending today.
// `days` is { "YYYY-MM-DD": { c: chapters, k: [chapter refs] } }. Future days
// are not drawn. Streak counts today, or yesterday while today is still empty.
function activityView(activity, now) {
  activity = activity || {};
  var counts = activity.days || {};
  var seen = activity.seen || [];
  var books = activity.books || [];
  var today = dayStart(now || new Date());
  var monday = addDays(today, -((today.getDay() + 6) % 7));
  var start = addDays(monday, -133);
  var length = 134 + ((today.getDay() + 6) % 7);

  var raw = [], labels = [], top = 1, week = 0;
  for (var i = 0; i < length; i++) {
    var day = addDays(start, i);
    var value = (counts[dateKey(day)] || {}).c || 0;
    raw.push(value);
    if (value > top) top = value;
    if (i >= length - 7) week += value;
    labels.push(SHORT_DAYS[day.getDay()] + " " + shortDate(day) + "  " +
      (value > 0 ? value + (value === 1 ? " chapter" : " chapters") : "no reading"));
  }

  var cells = raw.map(function(value) { return value > 0 ? Math.ceil(value / top * 4) : 0; });
  var months = [], lastMonth = -1;
  for (var col = 0; col * 7 < length; col++) {
    var weekStart = addDays(start, col * 7);
    var month = weekStart.getMonth();
    if (month !== lastMonth) {
      months.push({ col: col, label: SHORT_MONTHS[month] });
      lastMonth = month;
    }
  }
  if (months.length > 1 && months[1].col < 3) months.shift();

  var streak = 0;
  var cursor = today;
  if (!((counts[dateKey(cursor)] || {}).c > 0)) cursor = addDays(cursor, -1);
  while (streak < 4000 && ((counts[dateKey(cursor)] || {}).c > 0)) {
    streak++;
    cursor = addDays(cursor, -1);
  }

  var activeDays = 0, earliest = "";
  for (var key in counts) {
    if ((counts[key] || {}).c > 0) {
      activeDays++;
      if (!earliest || key < earliest) earliest = key;
    }
  }
  var since = "";
  if (earliest) {
    var parts = earliest.split("-");
    since = "since " + SHORT_MONTHS[parseInt(parts[1], 10) - 1] + " " + parseInt(parts[2], 10);
  }

  return {
    type: "activity",
    chapters: seen.length,
    books: books.length,
    activeDays: activeDays,
    streak: streak,
    week: week,
    today: raw[length - 1] || 0,
    since: since,
    empty: seen.length === 0,
    cells: cells,
    labels: labels,
    months: months,
    days: raw
  };
}

// ---- Passage of the day -------------------------------------------------
// One passage a day, drawn from every chapter the current translation carries
// and seeded by the local calendar date. The same day always gives the same
// passage, midnight gives a new one, and nothing has to be fetched or stored
// beforehand: the pick is a pure function of the date, and the panel only
// remembers which date it last opened on.
function dailyHash(text, salt) {
  var value = String(text) + (salt === undefined ? "" : "#" + salt);
  var hash = 2166136261;
  for (var i = 0; i < value.length; i++) hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  return hash >>> 0;
}

function randomReference(translation, seed) {
  var total = flatChapters(translation);
  if (!total) return null;
  var flat = dailyHash(String(seed), "chapter") % total;
  var pick = chapterAtFlat(translation, flat);
  if (!pick) return null;
  var verses = chapterVerses(translation, pick.book, pick.chapter);
  if (!verses.length) return null;
  var verse = verses[dailyHash(String(seed), "verse") % verses.length];
  return { book: pick.book, chapter: pick.chapter, verse: verse[0], end: verse[1] };
}

function dailyReference(translation, date) {
  return randomReference(translation, dateKey(date || new Date()));
}

// The verse itself, so the reader can show the passage of the day instead of
// silently jumping to it.
function dailyPassage(translation, date) {
  var pick = dailyReference(translation, date);
  if (!pick) return null;
  var verse = verseData(translation, pick.book, pick.chapter, pick.verse);
  return {
    date: dateKey(date || new Date()),
    book: pick.book,
    chapter: pick.chapter,
    verse: pick.verse,
    end: pick.end,
    text: verse ? plainText(verse) : "",
    reference: referenceLabel(translation, pick.book, pick.chapter, pick.verse, pick.end),
    translation: translationAbbrev(translation.id)
  };
}

// A short reading for the daily card: the verse, plus the two after it when
// the passage is very short, so the card never shows a fragment.
function dailyReading(translation, date) {
  return readingAt(translation, dailyReference(translation, date), dateKey(date || new Date()));
}

// Today's pick as a card: the verse plus the one after it, so the reader
// never shows half a sentence. Works for any pick, not only the date's own.
function readingAt(translation, pick, day) {
  if (!translation || !pick) return null;
  var verses = chapterVerses(translation, pick.book, pick.chapter);
  if (!verses.length) return null;
  var start = 0;
  for (var i = 0; i < verses.length; i++) if (verses[i][0] === pick.verse) { start = i; break; }
  var chosen = verses.slice(start, Math.min(verses.length, start + 2));
  var first = chosen[0][0];
  var end = chosen[chosen.length - 1][1];
  return {
    date: day || "",
    book: pick.book,
    chapter: pick.chapter,
    verse: first,
    end: end,
    text: chosen.map(function(verse) { return plainText(verse); }).join(" "),
    reference: referenceLabel(translation, pick.book, pick.chapter, first, end),
    translation: translationAbbrev(translation.id)
  };
}

// "Another verse": the next roll for the same day that lands somewhere else.
// The roll number is what gets saved, so every bar instance draws the same
// verse from it.
function rolledReference(translation, day, roll) {
  return randomReference(translation, roll > 0 ? day + "#" + roll : day);
}

function anotherReference(translation, day, roll, avoid) {
  for (var next = (roll || 0) + 1; next < (roll || 0) + 40; next++) {
    var pick = rolledReference(translation, day, next);
    if (!pick) return null;
    if (avoid && pick.book === avoid.book && pick.chapter === avoid.chapter && pick.verse === avoid.verse) continue;
    return { book: pick.book, chapter: pick.chapter, verse: pick.verse, end: pick.end, roll: next };
  }
  return null;
}

// ---- Where a book sits ---------------------------------------------------
var SECTION_LABELS = { "Gospels": "Gospels & Acts", "Apocalypse": "Revelation" };

function groupOf(id) {
  var meta = CANON_BY_ID[id];
  if (!meta) return null;
  for (var g = 0; g < GROUPS.length; g++) if (GROUPS[g].match.indexOf(meta.group) >= 0) return GROUPS[g];
  return null;
}

// "Old Testament · Law", "Deuterocanon", "New Testament · Letters".


// A reference by its canonical name, for places that outlive a translation
// (recent chapters, bookmarks).


// The next translation, in menu order, that prints this book.
function nextTranslationFor(translationId, id, delta) {
  var at = 0;
  for (var i = 0; i < TRANSLATIONS.length; i++) if (TRANSLATIONS[i].id === translationId) at = i;
  var step = delta < 0 ? -1 : 1;
  for (var n = 1; n < TRANSLATIONS.length; n++) {
    var candidate = TRANSLATIONS[(at + step * n + TRANSLATIONS.length * 2) % TRANSLATIONS.length];
    if (hasBookLoaded(candidate.id, id)) return candidate.id;
  }
  return translationId;
}

function translationCarries(translationId, id) { return hasBookLoaded(translationId, id); }

// ---- Library -------------------------------------------------------------
// The book part of what was typed: "jn 3:16" and "1co13" filter on "jn" and
// "1co"; "psalm 151" stays whole because it names a book.
function filterToken(query, translation) {
  var text = String(query || "").toLowerCase().replace(/\./g, " ").replace(/\s+/g, " ").trim();
  if (!text) return "";
  if (exactBook(text, translation)) return normalizeQueryBook(text);
  var match = text.match(/^((?:[1-4]\s*)?[^\d\s:][^\d:]*?)\s*(?:\d+(?::\s*\d*(?:\s*-\s*\d*)?)?)?$/);
  return normalizeQueryBook(match ? match[1] : text);
}

function bookMatches(meta, token, translation) {
  if (!token) return 2;
  var names = [meta.name, meta.abbr, meta.id].concat(meta.aliases || [], ownNames(translation, meta.id));
  var best = 0;
  for (var n = 0; n < names.length; n++) {
    var candidate = normalizeQueryBook(names[n]);
    if (candidate === token) return 3;
    if (candidate.indexOf(token) === 0) best = Math.max(best, 2);
    else if (token.length >= 3 && candidate.indexOf(token) > 0) best = Math.max(best, 1);
  }
  return best;
}

// Rows for the library list: the whole canon in printed order, a heading per
// testament, a label per section, and every book marked with whether this
// translation prints it or which one does. `query` narrows it as it is typed;
// a typo that matches nothing falls back to the closest book. `rank` is how
// well a book answers the query (3 exact, 2 starts with it, 1 contains it).
function libraryRows(translation, query) {
  var token = filterToken(query, translation);
  var currentId = translation ? translation.id : "";
  var fuzzy = "";
  if (token) {
    var any = false;
    for (var c = 0; c < CANON.length && !any; c++) any = bookMatches(CANON[c], token, translation) > 0;
    if (!any) fuzzy = findBook(token, translation);
  }
  var rows = [];
  for (var g = 0; g < GROUPS.length; g++) {
    var group = GROUPS[g];
    var groupRows = [], carried = 0, section = "";
    for (var i = 0; i < CANON.length; i++) {
      var meta = CANON[i];
      if (group.match.indexOf(meta.group) < 0) continue;
      var own = bookEntry(translation, meta.id);
      if (own) carried++;
      var rank = token ? (fuzzy ? (meta.id === fuzzy ? 1 : 0) : bookMatches(meta, token, translation)) : 2;
      if (rank === 0) continue;
      if (!token && group.match.length > 1 && meta.group !== section) {
        section = meta.group;
        groupRows.push({ type: "section", title: SECTION_LABELS[section] || section });
      }
      var via = own ? currentId : translationFor(currentId, meta.id);
      groupRows.push({
        type: "book",
        id: meta.id,
        name: own ? own.name : meta.name,
        chapters: own ? own.chapters : meta.chapters,
        first: own ? own.first : (meta.first || 1),
        available: !!own,
        rank: rank,
        via: via,
        viaAbbrev: translationAbbrev(via),
        group: group.title,
        section: group.match.length > 1 ? (SECTION_LABELS[meta.group] || meta.group) : ""
      });
    }
    if (!groupRows.length) continue;
    var books = 0;
    for (var r = 0; r < groupRows.length; r++) if (groupRows[r].type === "book") books++;
    rows.push({ type: "group", id: group.id, title: group.title, count: token ? books : carried, total: books });
    rows = rows.concat(groupRows);
  }
  return rows;
}

// ---- Page flow -----------------------------------------------------------
// A chapter as the reader sets it on pages: one verse to a row, poetry line by
// line under it, headings on their own.
//
//   block = { type: "heading", level, text }
//         | { type: "p" | "q" | "r" | "c", level, gap, runs }
//   run   = { verse, end, index, lead, last, html, length }
//
// "p" is prose, "q" a poetry or list line at `level`, "r" a right-set line
// (Selah) and "c" a centred one. `gap` is a stanza break before the block.
// A run is the part of one verse inside one block; `lead` marks the run that
// opens its verse and `last` the one that closes it. Text and verse numbers
// are never changed.
var MARK_BLOCK = "⁣";

function styledSlice(text, spans, from, to, opts) {
  if (to <= from) return "";
  var cuts = [from, to];
  for (var s = 0; s < spans.length; s++) {
    var a = clamp(spans[s][0], from, to), b = clamp(spans[s][1], from, to);
    if (b <= a) continue;
    if (cuts.indexOf(a) < 0) cuts.push(a);
    if (cuts.indexOf(b) < 0) cuts.push(b);
  }
  cuts.sort(function(x, y) { return x - y; });
  var html = "";
  for (var c = 0; c + 1 < cuts.length; c++) {
    var start = cuts[c], stop = cuts[c + 1];
    var active = [0, 0, 0, 0, 0, 0, 0];
    for (var n = 0; n < spans.length; n++) {
      if (spans[n][0] <= start && spans[n][1] >= stop && spans[n][2] >= 0 && spans[n][2] < 7) active[spans[n][2]]++;
    }
    html += styleOpen(active, opts) + esc(text.slice(start, stop)) + styleClose(active, opts);
  }
  return html;
}

function chapterFlow(translation, id, chapter, opts) {
  var verses = chapterVerses(translation, id, chapter);
  var blocks = [], cur = null, gap = false, seen = {};
  function open(type, level) {
    cur = { type: type, level: level || 0, gap: gap, runs: [], length: 0 };
    gap = false;
    blocks.push(cur);
    return cur;
  }
  for (var i = 0; i < verses.length; i++) {
    var verse = verses[i];
    var text = String(verse[2] || "");
    var marks = verse[3] || [];
    var spans = verse[4] || [];
    var quote = 0;
    var at = { 0: [] }, offsets = [0];
    for (var m = 0; m < marks.length; m++) {
      if (marks[m][0] === 0 && marks[m][1] === 11) quote = Math.max(quote, marks[m][2] || 1);
      var offset = clamp(marks[m][0], 0, text.length);
      if (!at[offset]) { at[offset] = []; offsets.push(offset); }
      at[offset].push(marks[m]);
    }
    offsets.sort(function(x, y) { return x - y; });
    var lastRun = null, led = false;
    for (var o = 0; o < offsets.length; o++) {
      var from = offsets[o], to = o + 1 < offsets.length ? offsets[o + 1] : text.length;
      var here = at[from], kind = -1, level = 0;
      for (var h = 0; h < here.length; h++) {
        var mark = here[h];
        if (mark[1] === 6) gap = true;
        else if (mark[1] >= 7 && mark[1] <= 9) {
          var payload = String(mark[3] || "").trim();
          if (!payload) continue;
          var key = mark[1] + "|" + payload;
          if (seen[key]) continue;
          seen[key] = true;
          blocks.push({ type: "heading", level: mark[1] === 7 ? (mark[2] || 1) : (mark[1] === 8 ? 3 : 2), text: payload });
          cur = null;
          gap = false;
        } else if (mark[1] >= 0 && mark[1] <= 5) { kind = mark[1]; level = mark[2] || 0; }
      }
      while (from < to && /\s/.test(text.charAt(from))) from++;
      while (to > from && /\s/.test(text.charAt(to - 1))) to--;
      // A break that sits at the very end of a verse belongs to the next one.
      if (from >= to && (led || o + 1 < offsets.length)) {
        if (kind >= 0) cur = null;
        continue;
      }
      if (kind === 0 || kind === 1) open(quote ? "bq" : "p", quote);
      else if (kind === 2 || kind === 5) open("q", Math.max(1, level));
      else if (kind === 3) open("r", 0);
      else if (kind === 4) open("c", 0);
      else if (quote) {
        if (!cur || cur.type !== "bq" || cur.level !== quote) open("bq", quote);
        else if (gap) open("bq", quote);
      }
      else if (!cur || cur.type === "bq") open("p", 0);
      else if (gap) open(cur.type, cur.level);
      var run = {
        verse: verse[0], end: verse[1], index: i,
        lead: !led, last: false,
        html: styledSlice(text, spans, from, to, opts),
        length: to - from
      };
      led = true;
      cur.runs.push(run);
      cur.length += run.length + 1;
      lastRun = run;
    }
    if (lastRun) lastRun.last = true;
  }
  return { blocks: blocks, verses: verses.length, first: verses.length ? verses[0][0] : 0 };
}

// The flow as one rich-text document, a verse to a row. Every verse starts a
// block of its own with its number hung in a gutter to the left of the text,
// so the words of every row begin on one edge; a poetry line is a block under
// it, indented by its level, with its turnover lines indented further. Every
// block is a <p> of `style.line` pixels a line, and all the space between
// blocks is top margin, so the panel can work out where each block sits from
// how many lines it took (see `paginate`). MARK_BLOCK opens every block so
// the panel can find them after layout.
//
// style = {
//   line, gap,                    pixels a line, and between two verses
//   gutter, indent,               the number column, and one poetry level
//   numberSize, labelSize,
//   digit, dash, pixel,           a figure's and a dash's width at numberSize,
//                                 and a transparent image to pad the gutter with
//   number, soft, strong, accent, "#rrggbb"
//   iconFont, bookmarkGlyph, noteGlyph,
//   highlights: { verse: "#rrggbb" }, bookmarks: { verse: true }, notes: { verse: true },
//   chapterHead                   the line that opens the chapter, if any
//   rtl                           a script read right to left: every block is
//                                 set that way, so the gutter and the hung
//                                 number are on the right
//   plain                         a script with no italic or capitals: nothing
//                                 is slanted or letterspaced
// }
// Returns { html, verses, blocks }: the verse numbers in order, and for each
// block printed { margin, heading, verse, lead }.
function flowHtml(flow, style) {
  var line = style.line, gap = style.gap || 0, gutter = style.gutter || 0, indent = style.indent || 0;
  var highlights = style.highlights || {}, bookmarks = style.bookmarks || {}, notes = style.notes || {}, clubMarks = style.clubMarks || {};
  var out = [], printed = [], verseOrder = [];
  var fixed = "line-height:" + line + "px;-qt-line-height-type:fixed;";
  var numberGap = Math.max(4, Math.round(style.numberSize * 0.62));
  var hang = Math.round(indent * 1.5);
  var stanza = Math.round(line * 0.6);

  var rtl = style.rtl === true, plain = style.plain === true;
  // The side a block starts from: its indent is measured from there.
  var lead = rtl ? "margin-right:" : "margin-left:";

  function tracked(pixels) {
    return plain ? "" : "letter-spacing:" + pixels + "px;";
  }

  function para(margin, css, body, align) {
    var top = out.length ? margin : 0;
    out.push("<p" + (rtl ? ' dir="rtl"' : "") + (align ? ' align="' + align + '"' : "") + ' style="margin:0;' + (top > 0 ? "margin-top:" + top + "px;" : "") +
      css + fixed + '">' + MARK_BLOCK + body + "</p>");
    return top;
  }

  function spacer(width) {
    return width > 0 ? '<img src="' + style.pixel + '" width="' + Math.round(width) + '" height="1"/>' : "";
  }

  function numberLabel(run) {
    return run.verse + (run.end && run.end !== run.verse ? "–" + run.end : "");
  }

  // The number, set right against the text edge of the gutter, and the room
  // that brings the first word to `textAt`.
  function hung(run, textAt) {
    var label = numberLabel(run);
    var digits = label.replace(/\D/g, "").length;
    var width = digits * (style.digit || 0) + (label.length - digits) * (style.dash || 0);
    var pad = Math.max(0, gutter - numberGap - width);
    var marked = bookmarks[run.verse] || notes[run.verse];
    return spacer(pad) + '<span style="font-size:' + style.numberSize + 'px;color:' + (marked ? style.accent : style.number) + ';">' + label + "</span>" +
      spacer(Math.max(2, textAt - pad - width));
  }

  function body(run) {
    var fill = highlights[run.verse];
    var html = (fill ? '<span style="background-color:' + fill + ';">' : "") + run.html + (fill ? "</span>" : "");
    if (run.last) {
      var marks = (bookmarks[run.verse] ? style.bookmarkGlyph || "" : "") + (notes[run.verse] ? style.noteGlyph || "" : "");
      if (marks) html += '<span style="font-family:\'' + style.iconFont + '\';font-size:' + style.labelSize + 'px;color:' + style.accent + ';">&nbsp;&nbsp;' + marks + "</span>";
      if (clubMarks[run.verse]) html += '<span style="font-size:' + style.labelSize + 'px;color:' + style.number + ';">&nbsp;○</span>';
    }
    return html;
  }

  var blocks = flow.blocks.slice();
  if (style.chapterHead) blocks.unshift({ type: "heading", level: 0, text: style.chapterHead });

  var prev = null;
  for (var b = 0; b < blocks.length; b++) {
    var block = blocks[b];
    if (block.type === "heading") {
      var label = esc(block.text);
      var left = lead + gutter + "px;";
      var top = prev && prev.type === "heading" ? Math.round(gap * 0.4) : Math.round(line * 0.9);
      var text;
      if (block.level === 0)
        text = '<span style="font-size:' + style.labelSize + 'px;' + tracked(Math.max(1, Math.round(style.labelSize * 0.18))) + 'color:' + style.soft + ';">' + label.toUpperCase() + "</span>";
      else if (block.level === 3)
        text = (plain ? "" : "<i>") + '<span style="color:' + style.soft + ';">' + label + "</span>" + (plain ? "" : "</i>");
      else if (block.level === 2)
        text = '<span style="font-size:' + style.labelSize + 'px;' + tracked(Math.max(1, Math.round(style.labelSize * 0.1))) + 'color:' + style.soft + ';">' + label.toUpperCase() + "</span>";
      else
        text = '<span style="font-weight:600;color:' + style.strong + ';">' + label + "</span>";
      printed.push({ margin: para(top, left, text), heading: true, verse: 0, lead: false });
      prev = block;
      continue;
    }

    var quoted = block.type === "bq";
    var prose = block.type === "p" || quoted;
    for (var r = 0; r < block.runs.length; r++) {
      var run = block.runs[r];
      var margin;
      if (prev && prev.type === "heading") margin = Math.round(gap * (prev.level === 0 ? 1.2 : 0.6));
      else if (run.lead) margin = gap + (r === 0 && block.gap ? stanza : (r === 0 && prev && ((prev.type === "p" || prev.type === "bq") !== prose) ? Math.round(gap * 0.5) : 0));
      else margin = block.gap ? stanza : (prose ? Math.round(gap * 0.6) : 0);

      var css, align = "", open = "";
      if (block.type === "r" || block.type === "c") {
        // A line set right or centred has no edge to hang a number from.
        // "Right" is the far edge: the left one, read right to left.
        align = block.type === "r" ? (rtl ? "left" : "right") : "center";
        css = lead + gutter + "px;";
        if (run.lead) open = '<span style="font-size:' + style.numberSize + 'px;color:' + style.number + ';">' + numberLabel(run) + "</span>&nbsp;";
      } else {
        var x = prose ? (quoted ? Math.max(1, block.level || 1) * indent : 0) : (Math.max(1, block.level) - 1) * indent;
        var turn = prose ? 0 : hang;
        if (run.lead) {
          css = lead + (gutter + x + turn) + "px;text-indent:-" + (gutter + x + turn) + "px;";
          open = hung(run, gutter + x);
        } else {
          css = lead + (gutter + x + turn) + "px;" + (turn ? "text-indent:-" + turn + "px;" : "");
        }
      }
      var content = body(run);
      if (quoted) {
        var rule = run.lead && !rtl ? '<font color="' + style.accent + '">▎</font>&nbsp;&nbsp;' : "";
        content = '<span style="color:' + style.soft + ';">' + rule + content + "</span>";
      }
      if (run.lead) verseOrder.push(run.verse);
      printed.push({ margin: para(margin, css, open + content, align), heading: false, verse: run.verse, lead: run.lead });
      prev = block;
    }
  }
  return { html: out.join(""), verses: verseOrder, blocks: printed };
}

// Where every block sits, and where the pages break. `blocks` is what
// flowHtml printed and `counts[i]` the lines block i took once laid out;
// `line` is the line height, `capacity` the height of a page and
// `firstCapacity` of the first one, which may give room to a book's title.
//
// Keep headings with the following block. Standalone prose may flow across
// a page break. Keep other units together unless taller than a full page.
//
// Returns { tops, bottoms, pages: [{ top, bottom, first, last }], spans }
// with `first`/`last` the blocks a page shows and spans[verse] = [first, last].
function paginate(blocks, counts, line, capacity, firstCapacity) {
  var tops = [], bottoms = [], spans = {}, y = 0, i;
  for (i = 0; i < blocks.length; i++) {
    if (i > 0) y += blocks[i].margin || 0;
    tops.push(y);
    y += Math.max(1, counts[i] || 1) * line;
    bottoms.push(y);
    if (blocks[i].verse) {
      if (!spans[blocks[i].verse]) spans[blocks[i].verse] = [i, i];
      else spans[blocks[i].verse][1] = i;
    }
  }

  var units = [];
  for (i = 0; i < blocks.length; i++) {
    var afterHeading = i > 0 && blocks[i - 1].heading;
    if (i === 0 || (!afterHeading && (blocks[i].heading || blocks[i].lead))) units.push([i, i]);
    else units[units.length - 1][1] = i;
  }

  var pages = [], page = null;
  var room = Math.max(line, firstCapacity === undefined ? capacity : firstCapacity);
  function close() {
    pages.push(page);
    page = null;
    room = Math.max(line, capacity);
  }
  for (var u = 0; u < units.length; u++) {
    var first = units[u][0], last = units[u][1];
    // Fill the current page with whole lines, keeping at least two on
    // either side of each break. One paragraph keeps one passage ID.
    if (first === last && blocks[first].flow && counts[first] >= 4 &&
        counts[first] % 1 === 0 && capacity >= 3 * line) {
      var cursor = tops[first], remaining = counts[first];
      while (remaining > 0) {
        if (!page) page = { top: cursor, bottom: cursor, first: first, last: first };
        var fit = Math.floor((page.top + room - cursor) / line);
        if (fit === remaining - 1) fit--;
        if (fit < 2 && page.bottom > page.top) { close(); continue; }
        var take = Math.min(remaining, Math.max(1, fit));
        cursor += take * line;
        remaining -= take;
        page.last = first;
        page.bottom = cursor;
        if (remaining) close();
      }
      continue;
    }
    if (page && bottoms[last] - page.top > room) close();
    if (!page) page = { top: tops[first], bottom: tops[first], first: first, last: first };
    if (bottoms[last] - page.top <= room) {
      page.bottom = bottoms[last];
      page.last = last;
      continue;
    }
    for (var k = first; k <= last; k++) {
      for (var n = 0; n < Math.max(1, counts[k] || 1); n++) {
        var lineTop = tops[k] + n * line;
        if (lineTop + line - page.top > room && page.bottom > page.top) {
          close();
          page = { top: lineTop, bottom: lineTop, first: k, last: k };
        }
        page.bottom = lineTop + line;
        page.last = k;
      }
    }
  }
  if (page) pages.push(page);
  if (!pages.length) pages.push({ top: 0, bottom: 0, first: 0, last: 0 });
  return { tops: tops, bottoms: bottoms, pages: pages, spans: spans };
}

// ---- Sync merge & social summary -----------------------------------------
// Deterministic, commutative, conflict-free merges shared by the Omarchy
// plugin, the web reader, and the private Tailscale sync server.

var MAX_CLOCK_SKEW_MS = 300000; // 5 minutes
var MAX_NOTE_CHARS = 16384;
var MAX_DAILY_CHAPTERS = 150;
var FORBIDDEN_KEYS = { "__proto__": 1, "constructor": 1, "prototype": 1 };

function safeKey(k) {
  return typeof k === "string" && k.length > 0 && k.length <= 64 && !FORBIDDEN_KEYS[k];
}

function validChapterKey(key) {
  if (!safeKey(key)) return false;
  var parts = key.split(":");
  if (parts.length !== 2) return false;
  var meta = canonBook(parts[0]);
  if (!meta) return false;
  var ch = parseInt(parts[1], 10);
  if (String(ch) !== parts[1]) return false;
  var first = meta.first || 1;
  return ch >= first && ch < first + meta.chapters;
}

function validVerseKey(key) {
  if (!safeKey(key)) return false;
  var parts = key.split(":");
  if (parts.length !== 3) return false;
  if (!validChapterKey(parts[0] + ":" + parts[1])) return false;
  var v = parseInt(parts[2], 10);
  return String(v) === parts[2] && v >= 1 && v <= 200;
}

function clampTs(ts, now) {
  var n = Number(ts);
  if (!isFinite(n) || n <= 0) return 0;
  var cap = (Number(now) || Date.now()) + MAX_CLOCK_SKEW_MS;
  return Math.floor(Math.min(n, cap));
}

function canonChapterTotal() {
  var sum = 0;
  for (var i = 0; i < CANON.length; i++) sum += CANON[i].chapters;
  return sum;
}

function canonProgress(activity) {
  activity = activity && typeof activity === "object" ? activity : {};
  var seenArr = Array.isArray(activity.seen) ? activity.seen : [];
  var validSeen = {};
  var readBooks = {};
  for (var i = 0; i < seenArr.length; i++) {
    if (validChapterKey(seenArr[i])) {
      validSeen[seenArr[i]] = 1;
      readBooks[seenArr[i].split(":")[0]] = 1;
    }
  }
  var groups = [];
  var totalChapters = 0, readChapters = 0;
  for (var g = 0; g < GROUPS.length; g++) {
    var grp = GROUPS[g], gTotal = 0, gRead = 0;
    for (var b = 0; b < CANON.length; b++) {
      var book = CANON[b];
      if (grp.match.indexOf(book.group) < 0) continue;
      var first = book.first || 1;
      gTotal += book.chapters;
      for (var c = first; c < first + book.chapters; c++) {
        if (validSeen[book.id + ":" + c]) gRead++;
      }
    }
    totalChapters += gTotal;
    readChapters += gRead;
    groups.push({ id: grp.id, title: grp.title, readChapters: gRead, totalChapters: gTotal });
  }
  return {
    readChapters: readChapters,
    totalChapters: totalChapters,
    readBooks: Object.keys(readBooks).length,
    totalBooks: CANON.length,
    groups: groups
  };
}

function ensureSyncMeta(state) {
  var meta = state && state.syncMeta && typeof state.syncMeta === "object" ? state.syncMeta : {};
  return {
    lastAt: Number(meta.lastAt) || 0,
    prefsAt: Number(meta.prefsAt) || 0,
    highlights: meta.highlights && typeof meta.highlights === "object" ? Object.assign({}, meta.highlights) : {},
    bookmarks: meta.bookmarks && typeof meta.bookmarks === "object" ? Object.assign({}, meta.bookmarks) : {},
    notes: meta.notes && typeof meta.notes === "object" ? Object.assign({}, meta.notes) : {}
  };
}

function sanitizeMarkValue(bucket, value) {
  if (value === null || value === undefined || value === "" || value === 0 || value === false) return undefined;
  if (bucket === "highlights") {
    var h = parseInt(value, 10);
    return (h >= 1 && h <= 6) ? h : undefined;
  }
  if (bucket === "bookmarks") {
    var b = Number(value);
    return (isFinite(b) && b > 0) ? Math.floor(b) : undefined;
  }
  if (bucket === "notes") {
    var s = String(value).replace(/\r\n?/g, "\n").slice(0, MAX_NOTE_CHARS);
    return s.trim() ? s : undefined;
  }
  return undefined;
}

function touchMark(state, bucket, key, value, now) {
  if (!validVerseKey(key)) return Object.assign({}, state || {});
  var ts = clampTs(Number(now) || Date.now(), now);
  var next = Object.assign({}, state || {});
  var map = Object.assign({}, next[bucket] || {});
  var meta = ensureSyncMeta(next);
  var clean = sanitizeMarkValue(bucket, value);
  if (clean === undefined) delete map[key];
  else map[key] = clean;
  meta[bucket][key] = ts;
  next[bucket] = map;
  next.syncMeta = meta;
  return next;
}

function touchPlace(state, book, chapter, verse, now) {
  if (!canonBook(book)) return Object.assign({}, state || {});
  var ts = clampTs(Number(now) || Date.now(), now);
  var next = Object.assign({}, state || {});
  var meta = ensureSyncMeta(next);
  var ch = parseInt(chapter, 10) || 1;
  var v = Math.max(0, parseInt(verse, 10) || 0);
  next.last = { book: book, chapter: ch, verse: v };
  var prevRecent = Array.isArray(next.recent) ? next.recent : [];
  next.recent = [{ book: book, chapter: ch, verse: v, at: ts }].concat(
    prevRecent.filter(function(item) { return item && item.book !== book; })
  ).slice(0, 12);
  meta.lastAt = Math.max(meta.lastAt, ts);
  next.syncMeta = meta;
  return next;
}

function touchPrefs(state, changes, now) {
  var ts = clampTs(Number(now) || Date.now(), now);
  var next = Object.assign({}, state || {}, changes || {});
  var meta = ensureSyncMeta(next);
  meta.prefsAt = Math.max(meta.prefsAt, ts);
  next.syncMeta = meta;
  return next;
}

function mergeMarkMap(bucket, localMap, remoteMap, localTs, remoteTs, now) {
  var out = {}, outTs = {}, keys = {}, k;
  for (k in localMap || {}) if (validVerseKey(k)) keys[k] = 1;
  for (k in remoteMap || {}) if (validVerseKey(k)) keys[k] = 1;
  for (k in localTs || {}) if (validVerseKey(k)) keys[k] = 1;
  for (k in remoteTs || {}) if (validVerseKey(k)) keys[k] = 1;

  for (k in keys) {
    var lt = clampTs((localTs || {})[k], now);
    var rt = clampTs((remoteTs || {})[k], now);
    var lv = localMap && Object.prototype.hasOwnProperty.call(localMap, k) ? sanitizeMarkValue(bucket, localMap[k]) : undefined;
    var rv = remoteMap && Object.prototype.hasOwnProperty.call(remoteMap, k) ? sanitizeMarkValue(bucket, remoteMap[k]) : undefined;
    var chosen;
    var ts = Math.max(lt, rt);

    if (lt > rt) {
      chosen = lv;
    } else if (rt > lt) {
      chosen = rv;
    } else {
      // Equal timestamps: strictly commutative tie-breaker.
      if (lt > 0) {
        // Both explicitly touched at the same millisecond: deletion wins over
        // insertion to prevent tombstone resurrection; otherwise lexical order.
        if (lv === undefined || rv === undefined) chosen = undefined;
        else chosen = String(lv) <= String(rv) ? lv : rv;
      } else {
        // Legacy untimestamped entries: keep whichever exists, lexical if both.
        if (lv !== undefined && rv !== undefined) chosen = String(lv) <= String(rv) ? lv : rv;
        else chosen = lv !== undefined ? lv : rv;
      }
    }

    if (chosen !== undefined) out[k] = chosen;
    if (ts > 0) outTs[k] = ts;
  }
  return { map: out, ts: outTs };
}

function mergeActivity(local, remote, now) {
  local = local && typeof local === "object" ? local : {};
  remote = remote && typeof remote === "object" ? remote : {};
  var todayKey = dateKey(new Date(Number(now) || Date.now()));
  var days = {}, seenSet = {}, booksSet = {}, seen = [], books = [], k, i;
  var lDays = local.days && typeof local.days === "object" ? local.days : {};
  var rDays = remote.days && typeof remote.days === "object" ? remote.days : {};
  var dayKeys = {};
  for (k in lDays) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && k <= todayKey) dayKeys[k] = 1;
  for (k in rDays) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && k <= todayKey) dayKeys[k] = 1;
  var sortedDays = Object.keys(dayKeys).sort();
  for (var d = 0; d < sortedDays.length; d++) {
    k = sortedDays[d];
    var a = lDays[k] || {}, b = rDays[k] || {};
    var ks = [], seenDay = {};
    var ak = Array.isArray(a.k) ? a.k : [], bk = Array.isArray(b.k) ? b.k : [];
    for (i = 0; i < ak.length; i++) if (validChapterKey(ak[i]) && !seenDay[ak[i]]) { seenDay[ak[i]] = 1; ks.push(ak[i]); }
    for (i = 0; i < bk.length; i++) if (validChapterKey(bk[i]) && !seenDay[bk[i]]) { seenDay[bk[i]] = 1; ks.push(bk[i]); }
    ks.sort();
    // Derive count from unique canonical chapter keys when present; preserve
    // bounded legacy count-only entries only when neither side has keys.
    var count = ks.length > 0 ? ks.length : Math.min(MAX_DAILY_CHAPTERS, Math.max(0, Math.floor(Number(a.c) || 0), Math.floor(Number(b.c) || 0)));
    if (count > 0 || ks.length > 0) days[k] = { c: count, k: ks };
    for (i = 0; i < ks.length; i++) {
      if (!seenSet[ks[i]]) { seenSet[ks[i]] = 1; seen.push(ks[i]); }
      var bookId = ks[i].split(":")[0];
      if (bookId && !booksSet[bookId]) { booksSet[bookId] = 1; books.push(bookId); }
    }
  }
  var seenLists = [local.seen, remote.seen];
  for (var s = 0; s < seenLists.length; s++) {
    var arr = Array.isArray(seenLists[s]) ? seenLists[s] : [];
    for (i = 0; i < arr.length; i++) {
      if (validChapterKey(arr[i]) && !seenSet[arr[i]]) {
        seenSet[arr[i]] = 1; seen.push(arr[i]);
        var bId = arr[i].split(":")[0];
        if (bId && !booksSet[bId]) { booksSet[bId] = 1; books.push(bId); }
      }
    }
  }
  var bookLists = [local.books, remote.books];
  for (var bl = 0; bl < bookLists.length; bl++) {
    var barr = Array.isArray(bookLists[bl]) ? bookLists[bl] : [];
    for (i = 0; i < barr.length; i++) {
      if (canonBook(barr[i]) && !booksSet[barr[i]]) { booksSet[barr[i]] = 1; books.push(barr[i]); }
    }
  }
  seen.sort();
  books.sort();
  return { version: 2, days: days, seen: seen, books: books };
}

function comparePlace(a, b) {
  var sa = (a && a.book ? a.book : "") + ":" + (a && a.chapter || 0) + ":" + (a && a.verse || 0);
  var sb = (b && b.book ? b.book : "") + ":" + (b && b.chapter || 0) + ":" + (b && b.verse || 0);
  return sa <= sb ? a : b;
}

function mergeState(local, remote, now) {
  local = local && typeof local === "object" ? local : {};
  remote = remote && typeof remote === "object" ? remote : {};
  var lMeta = ensureSyncMeta(local), rMeta = ensureSyncMeta(remote);
  var lLastAt = clampTs(lMeta.lastAt, now), rLastAt = clampTs(rMeta.lastAt, now);
  var lPrefsAt = clampTs(lMeta.prefsAt, now), rPrefsAt = clampTs(rMeta.prefsAt, now);

  var hl = mergeMarkMap("highlights", local.highlights, remote.highlights, lMeta.highlights, rMeta.highlights, now);
  var bm = mergeMarkMap("bookmarks", local.bookmarks, remote.bookmarks, lMeta.bookmarks, rMeta.bookmarks, now);
  var nt = mergeMarkMap("notes", local.notes, remote.notes, lMeta.notes, rMeta.notes, now);

  var lLast = local.last && canonBook(local.last.book) ? { book: local.last.book, chapter: parseInt(local.last.chapter, 10) || 1, verse: Math.max(0, parseInt(local.last.verse, 10) || 0) } : null;
  var rLast = remote.last && canonBook(remote.last.book) ? { book: remote.last.book, chapter: parseInt(remote.last.chapter, 10) || 1, verse: Math.max(0, parseInt(remote.last.verse, 10) || 0) } : null;
  var last;
  if (rLastAt > lLastAt && rLast) last = rLast;
  else if (lLastAt > rLastAt && lLast) last = lLast;
  else if (lLast && rLast) last = comparePlace(lLast, rLast);
  else last = lLast || rLast || { book: "jhn", chapter: 3, verse: 0 };
  var lastAt = Math.max(lLastAt, rLastAt);

  var lTr = translationMeta(local.translation) ? local.translation : "";
  var rTr = translationMeta(remote.translation) ? remote.translation : "";
  var lHome = translationMeta(local.home) ? local.home : "";
  var rHome = translationMeta(remote.home) ? remote.home : "";
  var translation, home, redLetters;
  if (rPrefsAt > lPrefsAt) {
    translation = rTr || lTr || "kjv";
    home = rHome || lHome || translation;
    redLetters = remote.redLetters === true;
  } else if (lPrefsAt > rPrefsAt) {
    translation = lTr || rTr || "kjv";
    home = lHome || rHome || translation;
    redLetters = local.redLetters === true;
  } else {
    translation = (lTr && rTr) ? (lTr <= rTr ? lTr : rTr) : (lTr || rTr || "kjv");
    home = (lHome && rHome) ? (lHome <= rHome ? lHome : rHome) : (lHome || rHome || translation);
    redLetters = (local.redLetters === true) || (remote.redLetters === true);
  }
  var prefsAt = Math.max(lPrefsAt, rPrefsAt);

  // Merge recents by book, keeping the newest clamped timestamp per book.
  var byBook = {}, combined = (Array.isArray(local.recent) ? local.recent : []).concat(Array.isArray(remote.recent) ? remote.recent : []);
  for (var i = 0; i < combined.length; i++) {
    var item = combined[i];
    if (!item || !canonBook(item.book)) continue;
    var at = clampTs(item.at, now);
    var ch = parseInt(item.chapter, 10) || 1;
    var v = Math.max(0, parseInt(item.verse, 10) || 0);
    var prev = byBook[item.book];
    if (!prev || at > prev.at || (at === prev.at && (ch > prev.chapter || (ch === prev.chapter && v > prev.verse)))) {
      byBook[item.book] = { book: item.book, chapter: ch, verse: v, at: at };
    }
  }
  var recent = [];
  for (var bk in byBook) recent.push(byBook[bk]);
  recent.sort(function(a, b) { return (b.at - a.at) || (a.book < b.book ? -1 : 1); });
  recent = recent.slice(0, 12);

  // Preserve device-local settings (fontSize, followTheme, fullscreen, tracking, searches)
  var next = Object.assign({}, local, {
    version: 2,
    translation: translation,
    home: home,
    last: last,
    highlights: hl.map,
    bookmarks: bm.map,
    notes: nt.map,
    redLetters: redLetters,
    recent: recent,
    syncMeta: {
      lastAt: lastAt,
      prefsAt: prefsAt,
      highlights: hl.ts,
      bookmarks: bm.ts,
      notes: nt.ts
    }
  });
  return next;
}

// Strict minimized payload for Fellowship: ONLY last 7 days' aggregate counts.
// Never includes notes, highlights, bookmarks, or chapter keys.
function fellowshipDailyPayload(activity, now) {
  activity = activity && typeof activity === "object" ? activity : {};
  var counts = activity.days || {};
  var today = dayStart(now || new Date());
  var days = [];
  for (var i = 0; i < 7; i++) {
    var dk = dateKey(addDays(today, -i));
    var entry = counts[dk];
    var c = entry ? Math.min(MAX_DAILY_CHAPTERS, Math.max(0, Math.floor(Number(entry.c) || (Array.isArray(entry.k) ? entry.k.length : 0)))) : 0;
    if (c > 0) days.push({ date: dk, chapters: c });
  }
  return days;
}

// Parse the Project Gutenberg catalogue search response for SearchView.
function parseGutenberg(raw) {
  try {
    var parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!parsed || !Array.isArray(parsed.results)) return [];
    var out = [];
    for (var i = 0; i < parsed.results.length && i < 12; i++) {
      var row = parsed.results[i];
      if (!row || typeof row.url !== "string") continue;
      out.push({
        title: String(row.title || ""),
        author: String(row.author || "Project Gutenberg"),
        language: String(row.language || ""),
        url: row.url,
        epubUrl: typeof row.epubUrl === "string" ? row.epubUrl : "",
        textUrl: typeof row.textUrl === "string" ? row.textUrl : ""
      });
    }
    return out;
  } catch (e) { return []; }
}

// ---- Shelf discovery -----------------------------------------------------
// Adult silent-reading baseline (~250 words per minute).
var READING_WPM = 250;

function foldShelfText(value) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function readingMinutes(words) {
  var count = Number(words);
  if (!isFinite(count) || count <= 0) return 0;
  return Math.max(1, Math.round(count / READING_WPM));
}

function lengthBucket(words) {
  var count = Number(words);
  if (!isFinite(count) || count <= 0) return "";
  if (count < 15000) return "short";
  if (count < 60000) return "medium";
  if (count < 120000) return "long";
  return "epic";
}

function readingTimeLabel(words) {
  var minutes = readingMinutes(words);
  if (minutes <= 0) return "";
  if (minutes < 60) return "~" + minutes + "m";
  var hours = Math.floor(minutes / 60);
  var rem = minutes % 60;
  return rem > 0 ? "~" + hours + "h " + rem + "m" : "~" + hours + "h";
}

function isShelfWordChar(ch) {
  return /[a-z0-9\u00c0-\u024f\u0400-\u04ff]/.test(ch);
}

// Pure indexOf scan so arbitrary query punctuation never throws in RegExp.
function hasWholeWord(foldedText, foldedToken) {
  if (!foldedText || !foldedToken) return false;
  var from = 0;
  while (from <= foldedText.length - foldedToken.length) {
    var pos = foldedText.indexOf(foldedToken, from);
    if (pos < 0) return false;
    var end = pos + foldedToken.length;
    var beforeOk = pos === 0 || !isShelfWordChar(foldedText.charAt(pos - 1));
    var afterOk = end === foldedText.length || !isShelfWordChar(foldedText.charAt(end));
    if (beforeOk && afterOk) return true;
    from = pos + 1;
  }
  return false;
}

// Returns 3 (title/author/id), 2 (translator), 1 (whole-word collection/length
// bucket), or 0 (no match).
function shelfMatchRank(book, query, groupTitle) {
  if (!book) return 0;
  var tokens = Array.isArray(query)
    ? query
    : foldShelfText(query).split(/\s+/).filter(function(word) { return word.length > 0; });
  if (!tokens.length) return 3;
  var core = foldShelfText([book.title, book.author, book.book].join(" "));
  var primary = foldShelfText([book.title, book.author, book.book, book.translator].join(" "));
  var secondary = foldShelfText([book.group, groupTitle, lengthBucket(book.words)].join(" "));
  var tier = 3;
  for (var t = 0; t < tokens.length; t++) {
    var token = tokens[t];
    if (!token) continue;
    if (core.indexOf(token) >= 0) continue;
    if (primary.indexOf(token) >= 0) {
      if (tier > 2) tier = 2;
      continue;
    }
    if (hasWholeWord(secondary, token)) {
      tier = 1;
      continue;
    }
    return 0;
  }
  return tier;
}

function resolveShelfReference(books, query) {
  var match = String(query || "").trim().match(/^(.*\D)\s*(\d+)\s*$/);
  if (!match) return null;
  var wanted = foldShelfText(match[1].trim());
  var number = parseInt(match[2], 10);
  if (!wanted || !isFinite(number) || number < 1) return null;
  var list = books || [];
  for (var i = 0; i < list.length; i++) {
    var book = list[i];
    if (foldShelfText(book.title) !== wanted && foldShelfText(book.book) !== wanted
        && foldShelfText(book.author) !== wanted) continue;
    if (number <= book.parts) return { book: book.book, chapter: number, verse: 0 };
  }
  if (wanted.length < 2) return null;
  var tokens = wanted.split(/[\s-]+/).filter(function(word) { return word.length > 0; });
  if (!tokens.length) return null;
  var candidate = null;
  for (var j = 0; j < list.length; j++) {
    var item = list[j];
    var idText = String(item.book || "");
    var hay = foldShelfText([item.title, idText, idText.replace(/-/g, " ")].join(" "));
    var ok = true;
    for (var t = 0; t < tokens.length; t++) {
      if (hay.indexOf(tokens[t]) < 0) { ok = false; break; }
    }
    if (!ok) continue;
    // Reject ambiguous partial titles across the whole catalog before range checks.
    if (candidate !== null) return null;
    candidate = item;
  }
  if (candidate !== null && number <= candidate.parts) {
    return { book: candidate.book, chapter: number, verse: 0 };
  }
  return null;
}

// ---- Library edition -------------------------------------------------------

// Generated by tools/generate_catalog_model.py from verified local editions.
var CANON = [{"id":"notes-underground","name":"Notes from Underground","abbr":"Notes from Underground","chapters":22,"group":"Existential literature","author":"Fyodor Dostoevsky","written":"1864","chapterTitles":["Part I: Underground · I","Part I: Underground · II","Part I: Underground · III","Part I: Underground · IV","Part I: Underground · V","Part I: Underground · VI","Part I: Underground · VII","Part I: Underground · VIII","Part I: Underground · IX","Part I: Underground · X","Part I: Underground · XI","Part II: À Propos of the Wet Snow · Epigraph","Part II: À Propos of the Wet Snow · I","Part II: À Propos of the Wet Snow · II","Part II: À Propos of the Wet Snow · III","Part II: À Propos of the Wet Snow · IV","Part II: À Propos of the Wet Snow · V","Part II: À Propos of the Wet Snow · VI","Part II: À Propos of the Wet Snow · VII","Part II: À Propos of the Wet Snow · VIII","Part II: À Propos of the Wet Snow · IX","Part II: À Propos of the Wet Snow · X"],"aliases":["notes from underground","notes underground","fyodor dostoevsky"],"edition":"notes-underground","editionAbbrev":"GARNETT","rank":1,"groupOrder":1},{"id":"ivan-ilyich","name":"The Death of Ivan Ilyich","abbr":"The Death of Ivan Ilyich","chapters":12,"group":"Existential literature","author":"Leo Tolstoy","written":"1886","chapterTitles":["The Death of Ivan Ilyitch · I","The Death of Ivan Ilyitch · II","The Death of Ivan Ilyitch · III","The Death of Ivan Ilyitch · IV","The Death of Ivan Ilyitch · V","The Death of Ivan Ilyitch · VI","The Death of Ivan Ilyitch · VII","The Death of Ivan Ilyitch · VIII","The Death of Ivan Ilyitch · IX","The Death of Ivan Ilyitch · X","The Death of Ivan Ilyitch · XI","The Death of Ivan Ilyitch · XII"],"aliases":["the death of ivan ilyich","ivan ilyich","leo tolstoy"],"edition":"ivan-ilyich","editionAbbrev":"MAUDE","rank":3,"groupOrder":1},{"id":"marriage-heaven-hell","name":"The Marriage of Heaven and Hell","abbr":"The Marriage of Heaven and Hell","chapters":37,"group":"Existential literature","author":"William Blake","written":"1790–1793","chapterTitles":["Part 1","Part 2","Part 3","Part 4","Part 5","Part 6","Part 7","Part 8","Part 9","Part 10","Part 11","Part 12","Part 13","Part 14","Part 15","Part 16","Part 17","Part 18","Part 19","Part 20","Part 21","Part 22","Part 23","Part 24","Part 25","Part 26","Part 27","Part 28","Part 29","Part 30","Part 31","Part 32","Part 33","Part 34","Part 35","Part 36","Part 37"],"aliases":["the marriage of heaven and hell","marriage heaven hell","william blake"],"edition":"marriage-heaven-hell","editionAbbrev":"BLAKE","rank":4,"groupOrder":1},{"id":"dream-ridiculous-man","name":"The Dream of a Ridiculous Man","abbr":"The Dream of a Ridiculous Man","chapters":5,"group":"Existential literature","author":"Fyodor Dostoevsky","written":"1877","chapterTitles":["I","II","III","IV","V"],"aliases":["the dream of a ridiculous man","dream ridiculous man","fyodor dostoevsky"],"edition":"dream-ridiculous-man","editionAbbrev":"GARNETT","rank":8,"groupOrder":1},{"id":"enchiridion","name":"The Enchiridion","abbr":"The Enchiridion","chapters":53,"group":"Existential literature","author":"Epictetus","written":"c. 125","chapterTitles":["I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII","XIII","XIV","XV","XVI","XVII","XVIII","XIX","XX","XXI","XXII","XXIII","XXIV","XXV","XXVI","XXVII","XXVIII","XXIX","XXX","XXXI","XXXII","XXXIII","XXXIV","XXXV","XXXVI","XXXVII","XXXVIII","XXXIX","XL","XLI","XLII","XLIII","XLIV","XLV","XLVI","XLVII","XLVIII","XLIX","L","LI","LII","LIII"],"aliases":["the enchiridion","enchiridion","epictetus"],"edition":"enchiridion","editionAbbrev":"LONG","rank":9,"groupOrder":1},{"id":"dark-night-soul","name":"The Dark Night of the Soul","abbr":"The Dark Night of the Soul","chapters":3,"group":"Existential literature","author":"St. John of the Cross","written":"16th century","chapterTitles":["I. Of the Night of Sense","II. Of the Night of the Spirit","After the last chapter"],"aliases":["the dark night of the soul","dark night soul","st. john of the cross"],"edition":"dark-night-soul","editionAbbrev":"LEWIS","rank":10,"groupOrder":1},{"id":"metamorphosis","name":"The Metamorphosis","abbr":"The Metamorphosis","chapters":3,"group":"Existential literature","author":"Franz Kafka","written":"1915","chapterTitles":["I","II","III"],"aliases":["the metamorphosis","metamorphosis","franz kafka"],"edition":"metamorphosis","editionAbbrev":"JOHNSTON","rank":12,"groupOrder":1},{"id":"a-confession","name":"A Confession","abbr":"A Confession","chapters":17,"group":"Existential literature","author":"Leo Tolstoy","written":"1879–1882","chapterTitles":["I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII","XIII","XIV","XV","XVI","Afterword"],"aliases":["a confession","a confession","leo tolstoy"],"edition":"a-confession","editionAbbrev":"MAUDE","rank":13,"groupOrder":1},{"id":"dorian-gray","name":"The Picture of Dorian Gray","abbr":"The Picture of Dorian Gray","chapters":20,"group":"Existential literature","author":"Oscar Wilde","written":"1890","chapterTitles":["I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII","XIII","XIV","XV","XVI","XVII","XVIII","XIX","XX"],"aliases":["the picture of dorian gray","dorian gray","oscar wilde"],"edition":"dorian-gray","editionAbbrev":"EN","rank":15,"groupOrder":1},{"id":"the-prophet","name":"The Prophet","abbr":"The Prophet","chapters":28,"group":"Existential literature","author":"Kahlil Gibran","written":"1923","chapterTitles":["The Coming of the Ship","On Love","On Marriage","On Children","On Giving","On Eating and Drinking","On Work","On Joy and Sorrow","On Houses","On Clothes","On Buying and Selling","On Crime and Punishment","On Laws","On Freedom","On Reason and Passion","On Pain","On Self-Knowledge","On Teaching","On Friendship","On Talking","On Time","On Good and Evil","On Prayer","On Pleasure","On Beauty","On Religion","On Death","The Farewell"],"aliases":["the prophet","the prophet","kahlil gibran"],"edition":"the-prophet","editionAbbrev":"EN","rank":16,"groupOrder":1},{"id":"siddhartha","name":"Siddhartha","abbr":"Siddhartha","chapters":14,"group":"Existential literature","author":"Hermann Hesse","written":"1922","chapterTitles":["Part I · Dedication","Part I · The Son of the Brahmin","Part I · With the Samanas","Part I · Gotama","Part I · Awakening","Part II · Dedication","Part II · Kamala","Part II · With the Childlike People","Part II · Sansara","Part II · By the River","Part II · The Ferryman","Part II · The Son","Part II · Om","Part II · Govinda"],"aliases":["siddhartha","siddhartha","hermann hesse"],"edition":"siddhartha","editionAbbrev":"CHAICHENETS","rank":17,"groupOrder":1},{"id":"consolation-philosophy","name":"The Consolation of Philosophy","abbr":"The Consolation of Philosophy","chapters":45,"group":"Existential literature","author":"Boethius","written":"c. 524","chapterTitles":["Book I: The Sorrows of Boethius","Book I: The Sorrows of Boethius · I","Book I: The Sorrows of Boethius · II","Book I: The Sorrows of Boethius · III","Book I: The Sorrows of Boethius · IV","Book I: The Sorrows of Boethius · V","Book I: The Sorrows of Boethius · VI","Book II: The Vanity of Fortune’s Gifts","Book II: The Vanity of Fortune’s Gifts · I","Book II: The Vanity of Fortune’s Gifts · II","Book II: The Vanity of Fortune’s Gifts · III","Book II: The Vanity of Fortune’s Gifts · IV","Book II: The Vanity of Fortune’s Gifts · V","Book II: The Vanity of Fortune’s Gifts · VI","Book II: The Vanity of Fortune’s Gifts · VII","Book II: The Vanity of Fortune’s Gifts · VIII","Book III: True Happiness and False","Book III: True Happiness and False · I","Book III: True Happiness and False · II","Book III: True Happiness and False · III","Book III: True Happiness and False · IV","Book III: True Happiness and False · V","Book III: True Happiness and False · VI","Book III: True Happiness and False · VII","Book III: True Happiness and False · VIII","Book III: True Happiness and False · IX","Book III: True Happiness and False · X","Book III: True Happiness and False · XI","Book III: True Happiness and False · XII","Book IV: Good and Ill Fortune","Book IV: Good and Ill Fortune · I","Book IV: Good and Ill Fortune · II","Book IV: Good and Ill Fortune · III","Book IV: Good and Ill Fortune · IV","Book IV: Good and Ill Fortune · V","Book IV: Good and Ill Fortune · VI","Book IV: Good and Ill Fortune · VII","Book V: Free Will and God’s Foreknowledge","Book V: Free Will and God’s Foreknowledge · I","Book V: Free Will and God’s Foreknowledge · II","Book V: Free Will and God’s Foreknowledge · III","Book V: Free Will and God’s Foreknowledge · IV","Book V: Free Will and God’s Foreknowledge · V","Book V: Free Will and God’s Foreknowledge · VI","Epilogue"],"aliases":["the consolation of philosophy","consolation philosophy","boethius"],"edition":"consolation-philosophy","editionAbbrev":"JAMES","rank":18,"groupOrder":1},{"id":"king-in-yellow","name":"The King in Yellow","abbr":"The King in Yellow","chapters":38,"group":"Existential literature","author":"Robert W. Chambers","written":"1895","chapterTitles":["The Repairer of Reputations · I","The Repairer of Reputations · II","The Repairer of Reputations · III","The Mask · I","The Mask · II","The Mask · III","The Mask · IV","In the Court of the Dragon","The Yellow Sign · I","The Yellow Sign · II","The Yellow Sign · III","The Demoiselle d’Ys · I","The Demoiselle d’Ys · II","The Prophets’ Paradise · The Studio","The Prophets’ Paradise · The Phantom","The Prophets’ Paradise · The Sacrifice","The Prophets’ Paradise · Destiny","The Prophets’ Paradise · The Throng","The Prophets’ Paradise · The Jester","The Prophets’ Paradise · The Green Room","The Prophets’ Paradise · The Love Test","The Street of the Four Winds · I","The Street of the Four Winds · II","The Street of the First Shell · I","The Street of the First Shell · II","The Street of the First Shell · III","The Street of the First Shell · IV","The Street of Our Lady of the Fields · I","The Street of Our Lady of the Fields · II","The Street of Our Lady of the Fields · III","The Street of Our Lady of the Fields · IV","The Street of Our Lady of the Fields · V","The Street of Our Lady of the Fields · VI","Rue Barrée · I","Rue Barrée · II","Rue Barrée · III","Rue Barrée · IV","Rue Barrée · V"],"aliases":["the king in yellow","king in yellow","robert w. chambers"],"edition":"king-in-yellow","editionAbbrev":"EN","rank":19,"groupOrder":1},{"id":"grand-inquisitor","name":"The Grand Inquisitor","abbr":"The Grand Inquisitor","chapters":1,"group":"Existential literature","author":"Fyodor Dostoevsky","written":"1879","chapterTitles":["Part II · Book V: Pro and Contra · V: The Grand Inquisitor"],"aliases":["the grand inquisitor","grand inquisitor","fyodor dostoevsky"],"edition":"grand-inquisitor","editionAbbrev":"GARNETT","rank":20,"groupOrder":1},{"id":"meditations","name":"Meditations","abbr":"Meditations","chapters":12,"group":"Existential literature","author":"Marcus Aurelius","written":"c. 170–180","chapterTitles":["Book I","Book II","Book III","Book IV","Book V","Book VI","Book VII","Book VIII","Book IX","Book X","Book XI","Book XII"],"aliases":["meditations","meditations","marcus aurelius"],"edition":"meditations","editionAbbrev":"LONG","rank":21,"groupOrder":1},{"id":"where-love-is-god-is","name":"Where Love Is, God Is","abbr":"Where Love Is, God Is","chapters":1,"group":"Existential literature","author":"Leo Tolstoy","written":"1885","chapterTitles":["Where Love Is, God Is"],"aliases":["where love is, god is","where love is god is","leo tolstoy"],"edition":"where-love-is-god-is","editionAbbrev":"MAUDE","rank":22,"groupOrder":1},{"id":"spark-neglected","name":"A Spark Neglected Burns the House","abbr":"A Spark Neglected Burns the House","chapters":1,"group":"Existential literature","author":"Leo Tolstoy","written":"1885","chapterTitles":["A Spark Neglected Burns the House"],"aliases":["a spark neglected burns the house","spark neglected","leo tolstoy"],"edition":"spark-neglected","editionAbbrev":"MAUDE","rank":23,"groupOrder":1},{"id":"young-tsar","name":"The Young Tsar","abbr":"The Young Tsar","chapters":1,"group":"Existential literature","author":"Leo Tolstoy","written":"1894","chapterTitles":["The Young Tsar"],"aliases":["the young tsar","young tsar","leo tolstoy"],"edition":"young-tsar","editionAbbrev":"MAUDE","rank":24,"groupOrder":1},{"id":"too-dear","name":"Too Dear!","abbr":"Too Dear!","chapters":1,"group":"Existential literature","author":"Leo Tolstoy","written":"1897","chapterTitles":["Too Dear!"],"aliases":["too dear!","too dear","leo tolstoy"],"edition":"too-dear","editionAbbrev":"MAUDE","rank":25,"groupOrder":1},{"id":"peasant-marey","name":"The Peasant Marey","abbr":"The Peasant Marey","chapters":1,"group":"Existential literature","author":"Fyodor Dostoevsky","written":"1876","chapterTitles":["The Peasant Marey"],"aliases":["the peasant marey","peasant marey","fyodor dostoevsky"],"edition":"peasant-marey","editionAbbrev":"GARNETT","rank":26,"groupOrder":1},{"id":"heavenly-christmas-tree","name":"The Heavenly Christmas Tree","abbr":"The Heavenly Christmas Tree","chapters":1,"group":"Existential literature","author":"Fyodor Dostoevsky","written":"1876","chapterTitles":["The Heavenly Christmas Tree"],"aliases":["the heavenly christmas tree","heavenly christmas tree","fyodor dostoevsky"],"edition":"heavenly-christmas-tree","editionAbbrev":"GARNETT","rank":27,"groupOrder":1},{"id":"walden","name":"Walden","abbr":"Walden","chapters":18,"group":"Existential literature","author":"Henry David Thoreau","written":"1854","chapterTitles":["Economy","Where I Lived, and What I Lived For","Reading","Sounds","Solitude","Visitors","The Bean-Field","The Village","The Ponds","Baker Farm","Higher Laws","Brute Neighbors","House-Warming","Former Inhabitants and Winter Visitors","Winter Animals","The Pond in Winter","Spring","Conclusion"],"aliases":["walden","walden","henry david thoreau"],"edition":"walden","editionAbbrev":"EN","rank":28,"groupOrder":1},{"id":"thus-spake-zarathustra","name":"Thus Spake Zarathustra","abbr":"Thus Spake Zarathustra","chapters":84,"group":"Existential literature","author":"Friedrich Nietzsche","written":"1883–1885","chapterTitles":["Part I: Zarathustra’s Discourses · Zarathustra’s Prologue","Part I: Zarathustra’s Discourses · I: The Three Metamorphoses","Part I: Zarathustra’s Discourses · II: The Academic Chairs of Virtue","Part I: Zarathustra’s Discourses · III: Backworldsmen","Part I: Zarathustra’s Discourses · IV: The Despisers of the Body","Part I: Zarathustra’s Discourses · V: Joys and Passions","Part I: Zarathustra’s Discourses · VI: The Pale Criminal","Part I: Zarathustra’s Discourses · VII: Reading and Writing","Part I: Zarathustra’s Discourses · VIII: The Tree on the Hill","Part I: Zarathustra’s Discourses · IX: The Preachers of Death","Part I: Zarathustra’s Discourses · X: War and Warriors","Part I: Zarathustra’s Discourses · XI: The New Idol","Part I: Zarathustra’s Discourses · XII: The Flies in the Marketplace","Part I: Zarathustra’s Discourses · XIII: Chastity","Part I: Zarathustra’s Discourses · XIV: The Friend","Part I: Zarathustra’s Discourses · XV: The Thousand and One Goals","Part I: Zarathustra’s Discourses · XVI: Neighbour-Love","Part I: Zarathustra’s Discourses · XVII: The Way of the Creating One","Part I: Zarathustra’s Discourses · XVIII: Old and Young Women","Part I: Zarathustra’s Discourses · XIX: The Bite of the Adder","Part I: Zarathustra’s Discourses · XX: Child and Marriage","Part I: Zarathustra’s Discourses · XXI: Voluntary Death","Part I: Zarathustra’s Discourses · XXII: The Bestowing Virtue","Part II","Part II · XXIII: The Child with the Mirror","Part II · XXIV: In the Happy Isles","Part II · XXV: The Pitiful","Part II · XXVI: The Priests","Part II · XXVII: The Virtuous","Part II · XXVIII: The Rabble","Part II · XXIX: The Tarantulas","Part II · XXX: The Famous Wise Ones","Part II · XXXI: The Night-Song","Part II · XXXII: The Dance-Song","Part II · XXXIII: The Grave-Song","Part II · XXXIV: Self-Surpassing","Part II · XXXV: The Sublime Ones","Part II · XXXVI: The Land of Culture","Part II · XXXVII: Immaculate Perception","Part II · XXXVIII: Scholars","Part II · XXXIX: Poets","Part II · XL: Great Events","Part II · XLI: The Soothsayer","Part II · XLII: Redemption","Part II · XLIII: Manly Prudence","Part II · XLIV: The Stillest Hour","Part III","Part III · XLV: The Wanderer","Part III · XLVI: The Vision and the Enigma","Part III · XLVII: Involuntary Bliss","Part III · XLVIII: Before Sunrise","Part III · XLIX: The Bedwarfing Virtue","Part III · L: On the Olive-Mount","Part III · LI: On Passing-By","Part III · LII: The Apostates","Part III · LIII: The Return Home","Part III · LIV: The Three Evil Things","Part III · LV: The Spirit of Gravity","Part III · LVI: Old and New Tables","Part III · LVII: The Convalescent","Part III · LVIII: The Great Longing","Part III · LIX: The Second Dance-Song","Part III · LX: The Seven Seals","Part IV","Part IV · LXI: The Honey Sacrifice","Part IV · LXII: The Cry of Distress","Part IV · LXIII: Talk with the Kings","Part IV · LXIV: The Leech","Part IV · LXV: The Magician","Part IV · LXVI: Out of Service","Part IV · LXVII: The Ugliest Man","Part IV · LXVIII: The Voluntary Beggar","Part IV · LXIX: The Shadow","Part IV · LXX: Noontide","Part IV · LXXI: The Greeting","Part IV · LXXII: The Supper","Part IV · LXXIII: The Higher Man","Part IV · LXXIV: The Song of Melancholy","Part IV · LXXV: Science","Part IV · LXXVI: Among Daughters of the Desert","Part IV · LXXVII: The Awakening","Part IV · LXXVIII: The Ass-Festival","Part IV · LXXIX: The Drunken Song","Part IV · LXXX: The Sign"],"aliases":["thus spake zarathustra","thus spake zarathustra","friedrich nietzsche"],"edition":"thus-spake-zarathustra","editionAbbrev":"COMMON","rank":29,"groupOrder":1},{"id":"petrarch-secret","name":"Petrarch’s Secret","abbr":"Petrarch’s Secret","chapters":5,"group":"Existential literature","author":"Francesco Petrarca","written":"1342–1353","chapterTitles":["Introduction","Author’s Preface","Dialogue the First","Dialogue the Second","Dialogue the Third"],"aliases":["petrarch’s secret","petrarch secret","francesco petrarca"],"edition":"petrarch-secret","editionAbbrev":"DRAPER","rank":30,"groupOrder":1},{"id":"studies-in-pessimism","name":"Studies in Pessimism","abbr":"Studies in Pessimism","chapters":10,"group":"Existential literature","author":"Arthur Schopenhauer","written":"1851","chapterTitles":["NOTE","ON THE SUFFERINGS OF THE WORLD","THE VANITY OF EXISTENCE","ON SUICIDE","IMMORTALITY: A DIALOGUE","FURTHER PSYCHOLOGICAL OBSERVATIONS","ON EDUCATION","OF WOMEN","ON NOISE","A FEW PARABLES"],"aliases":["studies in pessimism","studies in pessimism","arthur schopenhauer"],"edition":"studies-in-pessimism","editionAbbrev":"SAUNDERS","rank":31,"groupOrder":1},{"id":"leopardi-essays-dialogues","name":"Essays and Dialogues","abbr":"Essays and Dialogues","chapters":25,"group":"Existential literature","author":"Giacomo Leopardi","written":"1824–1834","chapterTitles":["Biographical Sketch","History Of The Human Race","Dialogue Between Hercules And Atlas","Dialogue Between Fashion And Death","Prize Competition Announced By The Academy Of Sillographs","Dialogue Between A Goblin And A Gnome","Dialogue Between Malambruno And Farfarello","Dialogue Between Nature And A Soul","Dialogue Between The Earth And The Moon","The Wager Of Prometheus","Dialogue Between A Natural Philosopher And A Metaphysician","Dialogue Between Tasso And His Familiar Spirit","Dialogue Between Nature And An Icelander","Parini On Glory","Dialogue Between Frederic Ruysch And His Mummies","Remarkable Sayings Of Philip Ottonieri","Dialogue Between Christopher Columbus And Pietro Gutierrez","Panegyric Of Birds","The Song Of The Wild Cock","Dialogue Between Timandro And Eleandro","Copernicus","Dialogue Between An Almanac Seller And A Passer-By","Dialogue Between Plotinus And Porphyrius","Comparison Of The Last Words Of Marcus Brutus And Theophrastus","Dialogue Between Tristano And A Friend"],"aliases":["essays and dialogues","leopardi essays dialogues","giacomo leopardi"],"edition":"leopardi-essays-dialogues","editionAbbrev":"EDWARDES","rank":32,"groupOrder":1},{"id":"sorrows-young-werther","name":"The Sorrows of Young Werther","abbr":"The Sorrows of Young Werther","chapters":3,"group":"Existential literature","author":"Johann Wolfgang von Goethe","written":"1774","chapterTitles":["PREFACE","BOOK I","BOOK II"],"aliases":["the sorrows of young werther","sorrows young werther","johann wolfgang von goethe"],"edition":"sorrows-young-werther","editionAbbrev":"BOYLAN","rank":33,"groupOrder":1},{"id":"beyond-good-and-evil","name":"Beyond Good and Evil","abbr":"Beyond Good and Evil","chapters":11,"group":"Existential literature","author":"Friedrich Nietzsche","written":"1886","chapterTitles":["PREFACE","CHAPTER I. PREJUDICES OF PHILOSOPHERS","CHAPTER II. THE FREE SPIRIT","CHAPTER III. THE RELIGIOUS MOOD","CHAPTER IV. APOPHTHEGMS AND INTERLUDES","CHAPTER V. THE NATURAL HISTORY OF MORALS","CHAPTER VI. WE SCHOLARS","CHAPTER VII. OUR VIRTUES","CHAPTER VIII. PEOPLES AND COUNTRIES","CHAPTER IX. WHAT IS NOBLE?","FROM THE HEIGHTS"],"aliases":["beyond good and evil","beyond good and evil","friedrich nietzsche"],"edition":"beyond-good-and-evil","editionAbbrev":"ZIMMERN","rank":34,"groupOrder":1},{"id":"witch-and-other-stories","name":"The Witch and Other Stories","abbr":"The Witch and Other Stories","chapters":15,"group":"Existential literature","author":"Anton Chekhov","written":"1885–1900","chapterTitles":["THE WITCH","PEASANT WIVES","THE POST","THE NEW VILLA","DREAMS","THE PIPE","AGAFYA","AT CHRISTMAS TIME","GUSEV","THE STUDENT","IN THE RAVINE","THE HUNTSMAN","HAPPINESS","A MALEFACTOR","PEASANTS"],"aliases":["the witch and other stories","witch and other stories","anton chekhov"],"edition":"witch-and-other-stories","editionAbbrev":"GARNETT","rank":35,"groupOrder":1},{"id":"resurrection","name":"Resurrection","abbr":"Resurrection","chapters":130,"group":"Existential literature","author":"Leo Tolstoy","written":"1899","chapterTitles":["Translator’s Preface","Book I · Chapter I. Maslova in Prison","Book I · Chapter II. Maslova’s Early Life","Book I · Chapter III. Nekhludoff","Book I · Chapter IV. Missy","Book I · Chapter V. The Jurymen","Book I · Chapter VI. The Judges","Book I · Chapter VII. The Officials of the Court","Book I · Chapter VIII. Swearing in the Jury","Book I · Chapter IX. The Trial—the Prisoners Questioned","Book I · Chapter X. The Trial—the Indictment","Book I · Chapter XI. The Trial—Maslova Cross-Examined","Book I · Chapter XII. Twelve Years Before","Book I · Chapter XIII. Life in the Army","Book I · Chapter XIV. The Second Meeting with Maslova","Book I · Chapter XV. The Early Mass","Book I · Chapter XVI. The First Step","Book I · Chapter XVII. Nekhludoff and Katusha","Book I · Chapter XVIII. Afterwards","Book I · Chapter XIX. The Trial—Resumption","Book I · Chapter XX. The Trial—the Medical Report","Book I · Chapter XXI. The Trial—the Prosecutor and the Advocates","Book I · Chapter XXII. The Trial—the Summing Up","Book I · Chapter XXIII. The Trial—the Verdict","Book I · Chapter XXIV. The Trial—the Sentence","Book I · Chapter XXV. Nekhludoff Consults an Advocate","Book I · Chapter XXVI. The House of Korchagin","Book I · Chapter XXVII. Missy’s Mother","Book I · Chapter XXVIII. The Awakening","Book I · Chapter XXIX. Maslova in Prison","Book I · Chapter XXX. The Cell","Book I · Chapter XXXI. The Prisoners","Book I · Chapter XXXII. A Prison Quarrel","Book I · Chapter XXXIII. The Leaven at Work—Nekhludoff’s Domestic Changes","Book I · Chapter XXXIV. The Absurdity of Law—Reflections of a Juryman","Book I · Chapter XXXV. The Procureur—Nekhludoff Refuses to Serve","Book I · Chapter XXXVI. Nekhludoff Endeavours to Visit Maslova","Book I · Chapter XXXVII. Maslova Recalls the Past","Book I · Chapter XXXVIII. Sunday in Prison—Preparing for Mass","Book I · Chapter XXXIX. The Prison Church—Blind Leaders of the Blind","Book I · Chapter XL. The Husks of Religion","Book I · Chapter XLI. Visiting Day—the Men’s Ward","Book I · Chapter XLII. Visiting Day—the Women’s Ward","Book I · Chapter XLIII. Nekhludoff Visits Maslova","Book I · Chapter XLIV. Maslova’s View of Life","Book I · Chapter XLV. Fanarin, the Advocate—the Petition","Book I · Chapter XLVI. A Prison Flogging","Book I · Chapter XLVII. Nekhludoff Again Visits Maslova","Book I · Chapter XLVIII. Maslova Refuses to Marry","Book I · Chapter XLIX. Vera Doukhova","Book I · Chapter L. The Vice-Governor of the Prison","Book I · Chapter LI. The Cells","Book I · Chapter LII. No. 21","Book I · Chapter LIII. Victims of Government","Book I · Chapter LIV. Prisoners and Friends","Book I · Chapter LV. Vera Doukhova Explains","Book I · Chapter LVI. Nekhludoff and the Prisoners","Book I · Chapter LVII. The Vice-Governor’s “at-Home”","Book I · Chapter LVIII. The Vice-Governor Suspicious","Book I · Chapter LIX. Nekhludoff’s Third Interview with Maslova in Prison","Book II · Chapter I. Property in Land","Book II · Chapter II. Efforts at Land Restoration","Book II · Chapter III. Old Associations","Book II · Chapter IV. The Peasants’ Lot","Book II · Chapter V. Maslova’s Aunt","Book II · Chapter VI. Reflections of a Landlord","Book II · Chapter VII. The Disinherited","Book II · Chapter VIII. God’s Peace in the Heart","Book II · Chapter IX. The Land Settlement","Book II · Chapter X. Nekhludoff Returns to Town","Book II · Chapter XI. An Advocate’s Views on Judges and Prosecutors","Book II · Chapter XII. Why the Peasants Flock to Town","Book II · Chapter XIII. Nurse Maslova","Book II · Chapter XIV. An Aristocratic Circle","Book II · Chapter XV. An Average Statesman","Book II · Chapter XVI. An Up-to-Date Senator","Book II · Chapter XVII. Countess Katerina Ivanovna’s Dinner Party","Book II · Chapter XVIII. Officialdom","Book II · Chapter XIX. An Old General of Repute","Book II · Chapter XX. Maslova’s Appeal","Book II · Chapter XXI. The Appeal Dismissed","Book II · Chapter XXII. An Old Friend","Book II · Chapter XXIII. The Public Prosecutor","Book II · Chapter XXIV. Mariette Tempts Nekhludoff","Book II · Chapter XXV. Lydia Shoustova’s Home","Book II · Chapter XXVI. Lydia’s Aunt","Book II · Chapter XXVII. The State Church and the People","Book II · Chapter XXVIII. The Meaning of Mariette’s Attraction","Book II · Chapter XXIX. For Her Sake and for God’s","Book II · Chapter XXX. The Astonishing Institution Called Criminal Law","Book II · Chapter XXXI. Nekhludoff’s Sister and Her Husband","Book II · Chapter XXXII. Nekhludoff’s Anarchism","Book II · Chapter XXXIII. The Aim of the Law","Book II · Chapter XXXIV. The Prisoners Start for Siberia","Book II · Chapter XXXV. Not Men but Strange and Terrible Creatures?","Book II · Chapter XXXVI. The Tender Mercies of the Lord","Book II · Chapter XXXVII. Spilled Like Water on the Ground","Book II · Chapter XXXVIII. The Convict Train","Book II · Chapter XXXIX. Brother and Sister","Book II · Chapter XL. The Fundamental Law of Human Life","Book II · Chapter XLI. Taras’s Story","Book II · Chapter XLII. Le Vrai Grand Monde","Book III · Chapter I. Maslova Makes New Friends","Book III · Chapter II. An Incident of the March","Book III · Chapter III. Mary Pavlovna","Book III · Chapter IV. Simonson","Book III · Chapter V. The Political Prisoners","Book III · Chapter VI. Kryltzoff’s Story","Book III · Chapter VII. Nekhludoff Seeks an Interview with Maslova","Book III · Chapter VIII. Nekhludoff and the Officer","Book III · Chapter IX. The Political Prisoners","Book III · Chapter X. Makar Devkin","Book III · Chapter XI. Maslova and Her Companions","Book III · Chapter XII. Nabatoff and Markel","Book III · Chapter XIII. Love Affairs of the Exiles","Book III · Chapter XIV. Conversations in Prison","Book III · Chapter XV. Novodvoroff","Book III · Chapter XVI. Simonson Speaks to Nekhludoff","Book III · Chapter XVII. “i Have Nothing More to Say.”","Book III · Chapter XVIII. Neveroff’s Fate","Book III · Chapter XIX. Why Is It Done?","Book III · Chapter XX. The Journey Resumed","Book III · Chapter XXI. “just a Worthless Tramp.”","Book III · Chapter XXII. Nekhludoff Sees the General","Book III · Chapter XXIII. The Sentence Commuted","Book III · Chapter XXIV. The General’s Household","Book III · Chapter XXV. Maslova’s Decision","Book III · Chapter XXVI. The English Visitor","Book III · Chapter XXVII. Kryltzoff at Rest","Book III · Chapter XXVIII. A New Life Dawns for Nekhludoff"],"aliases":["resurrection","resurrection","leo tolstoy"],"edition":"resurrection","editionAbbrev":"MAUDE","rank":36,"groupOrder":1},{"id":"vita-nuova","name":"La Vita Nuova","abbr":"Vita Nuova","chapters":4,"group":"Existential literature","author":"Dante Alighieri","written":"1899","chapterTitles":["Prefatory Note","Introduction","La Vita Nuova","Notes"],"aliases":["la vita nuova","vita nuova","dante alighieri"],"edition":"rossetti","editionAbbrev":"1899","rank":999,"groupOrder":1},{"id":"mystical-theology","name":"The Mystical Theology","abbr":"The Mystical Theology","chapters":6,"group":"Ancient & religious","author":"Pseudo-Dionysius","written":"5th–6th century","chapterTitles":["Preface to the “Mystic Theology”","I","II","III","IV","V"],"aliases":["the mystical theology","mystical theology","pseudo-dionysius"],"edition":"mystical-theology","editionAbbrev":"PARKER","rank":1,"groupOrder":2},{"id":"life-moses","name":"The Life of Moses","abbr":"The Life of Moses","chapters":37,"group":"Ancient & religious","author":"Gregory of Nyssa","written":"4th century","chapterTitles":["Part I · §§1.1.1–1.1.10","Part I · §§1.11","Part I · §§1.16","Part I · §§1.23","Part I · §§1.33","Part I · §§1.42","Part I · §§1.49","Part I · §§1.62","Part I · §§1.72","Part II · §§2.1","Part II · §§2.11","Part II · §§2.19","Part II · §§2.31","Part II · §§2.42","Part II · §§2.55","Part II · §§2.65","Part II · §§2.80","Part II · §§2.89","Part II · §§2.102","Part II · §§2.112","Part II · §§2.121","Part II · §§2.131","Part II · §§2.141","Part II · §§2.152","Part II · §§2.167","Part II · §§2.181","Part II · §§2.189","Part II · §§2.202","Part II · §§2.219","Part II · §§2.231","Part II · §§2.240","Part II · §§2.256","Part II · §§2.271","Part II · §§2.284","Part II · §§2.291","Part II · §§2.305","Part II · §§2.319"],"aliases":["the life of moses","life moses","gregory of nyssa"],"edition":"life-moses","editionAbbrev":"FATHERS","rank":2,"groupOrder":2},{"id":"on-incarnation","name":"On the Incarnation","abbr":"On the Incarnation","chapters":57,"group":"Ancient & religious","author":"Athanasius","written":"c. 318","chapterTitles":["Part 1","Part 2","Part 3","Part 4","Part 5","Part 6","Part 7","Part 8","Part 9","Part 10","Part 11","Part 12","Part 13","Part 14","Part 15","Part 16","Part 17","Part 18","Part 19","Part 20","Part 21","Part 22","Part 23","Part 24","Part 25","Part 26","Part 27","Part 28","Part 29","Part 30","Part 31","Part 32","Part 33","Part 34","Part 35","Part 36","Part 37","Part 38","Part 39","Part 40","Part 41","Part 42","Part 43","Part 44","Part 45","Part 46","Part 47","Part 48","Part 49","Part 50","Part 51","Part 52","Part 53","Part 54","Part 55","Part 56","Part 57"],"aliases":["on the incarnation","on incarnation","athanasius"],"edition":"on-incarnation","editionAbbrev":"ROBERTSON","rank":3,"groupOrder":2},{"id":"imitation-christ","name":"The Imitation of Christ","abbr":"The Imitation of Christ","chapters":115,"group":"Ancient & religious","author":"Thomas à Kempis","written":"c. 1418–1427","chapterTitles":["Book I: Admonitions Profitable for the Spiritual Life · I","Book I: Admonitions Profitable for the Spiritual Life · II","Book I: Admonitions Profitable for the Spiritual Life · III","Book I: Admonitions Profitable for the Spiritual Life · IV","Book I: Admonitions Profitable for the Spiritual Life · V","Book I: Admonitions Profitable for the Spiritual Life · VI","Book I: Admonitions Profitable for the Spiritual Life · VII","Book I: Admonitions Profitable for the Spiritual Life · VIII","Book I: Admonitions Profitable for the Spiritual Life · IX","Book I: Admonitions Profitable for the Spiritual Life · X","Book I: Admonitions Profitable for the Spiritual Life · XI","Book I: Admonitions Profitable for the Spiritual Life · XII","Book I: Admonitions Profitable for the Spiritual Life · XIII","Book I: Admonitions Profitable for the Spiritual Life · XIV","Book I: Admonitions Profitable for the Spiritual Life · XV","Book I: Admonitions Profitable for the Spiritual Life · XVI","Book I: Admonitions Profitable for the Spiritual Life · XVII","Book I: Admonitions Profitable for the Spiritual Life · XVIII","Book I: Admonitions Profitable for the Spiritual Life · XIX","Book I: Admonitions Profitable for the Spiritual Life · XX","Book I: Admonitions Profitable for the Spiritual Life · XXI","Book I: Admonitions Profitable for the Spiritual Life · XXII","Book I: Admonitions Profitable for the Spiritual Life · XXIII","Book I: Admonitions Profitable for the Spiritual Life · XXIV","Book I: Admonitions Profitable for the Spiritual Life · XXV","Book II: Admonitions Concerning the Inner Life · I","Book II: Admonitions Concerning the Inner Life · II","Book II: Admonitions Concerning the Inner Life · III","Book II: Admonitions Concerning the Inner Life · IV","Book II: Admonitions Concerning the Inner Life · V","Book II: Admonitions Concerning the Inner Life · VI","Book II: Admonitions Concerning the Inner Life · VII","Book II: Admonitions Concerning the Inner Life · VIII","Book II: Admonitions Concerning the Inner Life · IX","Book II: Admonitions Concerning the Inner Life · X","Book II: Admonitions Concerning the Inner Life · XI","Book II: Admonitions Concerning the Inner Life · XII","Book III: On Inward Consolation · I","Book III: On Inward Consolation · II","Book III: On Inward Consolation · III","Book III: On Inward Consolation · IV","Book III: On Inward Consolation · V","Book III: On Inward Consolation · VI","Book III: On Inward Consolation · VII","Book III: On Inward Consolation · VIII","Book III: On Inward Consolation · IX","Book III: On Inward Consolation · X","Book III: On Inward Consolation · XI","Book III: On Inward Consolation · XII","Book III: On Inward Consolation · XIII","Book III: On Inward Consolation · XIV","Book III: On Inward Consolation · XV","Book III: On Inward Consolation · XVI","Book III: On Inward Consolation · XVII","Book III: On Inward Consolation · XVIII","Book III: On Inward Consolation · XIX","Book III: On Inward Consolation · XX","Book III: On Inward Consolation · XXI","Book III: On Inward Consolation · XXII","Book III: On Inward Consolation · XXIII","Book III: On Inward Consolation · XXIV","Book III: On Inward Consolation · XXV","Book III: On Inward Consolation · XXVI","Book III: On Inward Consolation · XXVII","Book III: On Inward Consolation · XXVIII","Book III: On Inward Consolation · XXIX","Book III: On Inward Consolation · XXX","Book III: On Inward Consolation · XXXI","Book III: On Inward Consolation · XXXII","Book III: On Inward Consolation · XXXIII","Book III: On Inward Consolation · XXXIV","Book III: On Inward Consolation · XXXV","Book III: On Inward Consolation · XXXVI","Book III: On Inward Consolation · XXXVII","Book III: On Inward Consolation · XXXVIII","Book III: On Inward Consolation · XXXIX","Book III: On Inward Consolation · XL","Book III: On Inward Consolation · XLI","Book III: On Inward Consolation · XLII","Book III: On Inward Consolation · XLIII","Book III: On Inward Consolation · XLIV","Book III: On Inward Consolation · XLV","Book III: On Inward Consolation · XLVI","Book III: On Inward Consolation · XLVII","Book III: On Inward Consolation · XLVIII","Book III: On Inward Consolation · XLIX","Book III: On Inward Consolation · L","Book III: On Inward Consolation · LI","Book III: On Inward Consolation · LII","Book III: On Inward Consolation · LIII","Book III: On Inward Consolation · LIV","Book III: On Inward Consolation · LV","Book III: On Inward Consolation · LVI","Book III: On Inward Consolation · LVII","Book III: On Inward Consolation · LVIII","Book III: On Inward Consolation · LIX","Book IV: Of the Sacrament of the Altar","Book IV: Of the Sacrament of the Altar · I","Book IV: Of the Sacrament of the Altar · II","Book IV: Of the Sacrament of the Altar · III","Book IV: Of the Sacrament of the Altar · IV","Book IV: Of the Sacrament of the Altar · V","Book IV: Of the Sacrament of the Altar · VI","Book IV: Of the Sacrament of the Altar · VII","Book IV: Of the Sacrament of the Altar · VIII","Book IV: Of the Sacrament of the Altar · IX","Book IV: Of the Sacrament of the Altar · X","Book IV: Of the Sacrament of the Altar · XI","Book IV: Of the Sacrament of the Altar · XII","Book IV: Of the Sacrament of the Altar · XIII","Book IV: Of the Sacrament of the Altar · XIV","Book IV: Of the Sacrament of the Altar · XV","Book IV: Of the Sacrament of the Altar · XVI","Book IV: Of the Sacrament of the Altar · XVII","Book IV: Of the Sacrament of the Altar · XVIII"],"aliases":["the imitation of christ","imitation christ","thomas à kempis"],"edition":"imitation-christ","editionAbbrev":"BENHAM","rank":4,"groupOrder":2},{"id":"cloud-unknowing","name":"The Cloud of Unknowing","abbr":"The Cloud of Unknowing","chapters":77,"group":"Ancient & religious","author":"Anonymous","written":"14th century","chapterTitles":["The Prayer On The Prologue","The Prologue","Chapter 1","Chapter 2","Chapter 3","Chapter 4","Chapter 5","Chapter 6","Chapter 7","Chapter 8","Chapter 9","Chapter 10","Chapter 11","Chapter 12","Chapter 13","Chapter 14","Chapter 15","Chapter 16","Chapter 17","Chapter 18","Chapter 19","Chapter 20","Chapter 21","Chapter 22","Chapter 23","Chapter 24","Chapter 25","Chapter 26","Chapter 27","Chapter 28","Chapter 29","Chapter 30","Chapter 31","Chapter 32","Chapter 33","Chapter 34","Chapter 35","Chapter 36","Chapter 37","Chapter 38","Chapter 39","Chapter 40","Chapter 41","Chapter 42","Chapter 43","Chapter 44","Chapter 45","Chapter 46","Chapter 47","Chapter 48","Chapter 49","Chapter 50","Chapter 51","Chapter 52","Chapter 53","Chapter 54","Chapter 55","Chapter 56","Chapter 57","Chapter 58","Chapter 59","Chapter 60","Chapter 61","Chapter 62","Chapter 63","Chapter 64","Chapter 65","Chapter 66","Chapter 67","Chapter 68","Chapter 69","Chapter 70","Chapter 71","Chapter 72","Chapter 73","Chapter 74","Chapter 75"],"aliases":["the cloud of unknowing","cloud unknowing","anonymous"],"edition":"cloud-unknowing","editionAbbrev":"1922","rank":5,"groupOrder":2},{"id":"interior-castle","name":"The Interior Castle","abbr":"The Interior Castle","chapters":9,"group":"Ancient & religious","author":"Teresa of Ávila","written":"1577","chapterTitles":["The Interior Castle; or, The Mansions","I. The First Mansions","II. The Second Mansions","III. The Third Mansions","IV. The Fourth Mansions","V. The Fifth Mansions","VI. The Sixth Mansions","VII. The Seventh Mansions","After the last chapter"],"aliases":["the interior castle","interior castle","teresa of ávila"],"edition":"interior-castle","editionAbbrev":"ZIMMERMAN","rank":6,"groupOrder":2},{"id":"divine-names","name":"The Divine Names","abbr":"The Divine Names","chapters":15,"group":"Ancient & religious","author":"Pseudo-Dionysius","written":"5th–6th century","chapterTitles":["Preface to the “Divine Names”","What is the Purpose of the Discourse, and What the Tradition Concerning Divine Names","Concerning Common and Distinctive Theology, and What is the Divine Union and Distinction","What is the Power of Prayer, and Concerning the Blessed Hierotheus, and Concerning…","Concerning Good, Light, Beauty, Love, Ecstasy, Jealousy, and that the Evil is Neither…","5. Concerning Being—in Which Also Concerning Exemplars","6. Concerning Life","7. Concerning Wisdom, Mind, Reason, Truth, Faith","Concerning Power, Justice, Preservation, Redemption, in Which Also Concerning Inequality","Concerning Great, Small, Same, Different, Similar, Dissimilar, Standing, Movement,…","Concerning Sovereign Lord, “Ancient of days” in Which Also, Concerning Age and Time","Concerning Peace, and What is Meant by the Self-existent Being; What is the Self-existent…","Concerning Holy of Holies, King of Kings, Lord of Lords, God of Gods","13. Concerning Perfect and One","Note: Ignatius"],"aliases":["the divine names","divine names","pseudo-dionysius"],"edition":"divine-names","editionAbbrev":"PARKER","rank":7,"groupOrder":2},{"id":"on-beauty","name":"The Enneads, I.6 — On Beauty","abbr":"The Enneads, I.6 — On Beauty","chapters":1,"group":"Ancient & religious","author":"Plotinus","written":"c. 270","chapterTitles":["The Enneads, I.6 — On Beauty"],"aliases":["the enneads, i.6 — on beauty","on beauty","plotinus"],"edition":"on-beauty","editionAbbrev":"MACKENNA","rank":8,"groupOrder":2},{"id":"symposium","name":"The Symposium","abbr":"The Symposium","chapters":2,"group":"Ancient & religious","author":"Plato","written":"c. 385–370 BC","chapterTitles":["Symposium · Introduction","Symposium · Symposium"],"aliases":["the symposium","symposium","plato"],"edition":"symposium","editionAbbrev":"JOWETT","rank":9,"groupOrder":2},{"id":"phaedo","name":"Phaedo","abbr":"Phaedo","chapters":2,"group":"Ancient & religious","author":"Plato","written":"c. 360 BC","chapterTitles":["Introduction","Phaedo"],"aliases":["phaedo","phaedo","plato"],"edition":"phaedo","editionAbbrev":"JOWETT","rank":10,"groupOrder":2},{"id":"epic-gilgamesh","name":"The Epic of Gilgamesh","abbr":"The Epic of Gilgamesh","chapters":13,"group":"Ancient & religious","author":"Anonymous","written":"c. 2100–1200 BC","chapterTitles":["Preface","The First Tablet: Of The Tyranny Of Gilgamish, And The Creation Of Enkidu","The Second Tablet: Of The Meeting Of Gilgamish And Enkidu","The Third Tablet: The Expedition To The Forest Of Cedars Against Humbaba","The Fourth Tablet: The Arrival At The Gate Of The Forest","The Fifth Tablet: Of The Fight With Humbaba","The Sixth Tablet: Of The Goddess Ishtar, Who Fell In Love With The Hero After His Exploit Against Humbaba","The Seventh Tablet: The Death Of Enkidu","The Eighth Tablet: Of The Mourning Of Gilgamish, And What Came Of It","The Ninth Tablet: Gilgamish In Terror Of Death Seeks Eternal Life","The Tenth Tablet: How Gilgamish Reached Uta-Napishtim","The Eleventh Tablet: The Flood","The Twelfth Tablet: Gilgamish, In Despair, Enquires Of The Dead"],"aliases":["the epic of gilgamesh","epic gilgamesh","anonymous"],"edition":"epic-gilgamesh","editionAbbrev":"THOMPSON","rank":11,"groupOrder":2},{"id":"1-enoch","name":"1 Enoch","abbr":"1 Enoch","chapters":108,"group":"Ancient & religious","author":"Multiple authors","written":"c. 300–100 BC","chapterTitles":["Part 1","Part 2","Part 3","Part 4","Part 5","Part 6","Part 7","Part 8","Part 9","Part 10","Part 11","Part 12","Part 13","Part 14","Part 15","Part 16","Part 17","Part 18","Part 19","Part 20","Part 21","Part 22","Part 23","Part 24","Part 25","Part 26","Part 27","Part 28","Part 29","Part 30","Part 31","Part 32","Part 33","Part 34","Part 35","Part 36","Part 37","Part 38","Part 39","Part 40","Part 41","Part 42","Part 43","Part 44","Part 45","Part 46","Part 47","Part 48","Part 49","Part 50","Part 51","Part 52","Part 53","Part 54","Part 55","Part 56","Part 57","Part 58","Part 59","Part 60","Part 61","Part 62","Part 63","Part 64","Part 65","Part 66","Part 67","Part 68","Part 69","Part 70","Part 71","Part 72","Part 73","Part 74","Part 75","Part 76","Part 77","Part 78","Part 79","Part 80","Part 81","Part 82","Part 83","Part 84","Part 85","Part 86","Part 87","Part 88","Part 89","Part 90","Part 91","Part 92","Part 93","Part 94","Part 95","Part 96","Part 97","Part 98","Part 99","Part 100","Part 101","Part 102","Part 103","Part 104","Part 105","Part 106","Part 107","Part 108"],"aliases":["1 enoch","1 enoch","multiple authors"],"edition":"1-enoch","editionAbbrev":"CHARLES","rank":12,"groupOrder":2},{"id":"hymn-pearl","name":"The Hymn of the Pearl","abbr":"The Hymn of the Pearl","chapters":3,"group":"Ancient & religious","author":"Anonymous","written":"c. 3rd century","chapterTitles":["Part 1","Part 2","Part 3"],"aliases":["the hymn of the pearl","hymn pearl","anonymous"],"edition":"hymn-pearl","editionAbbrev":"MEAD","rank":13,"groupOrder":2},{"id":"martyrdom-perpetua","name":"The Martyrdom of Perpetua and Felicity","abbr":"The Martyrdom of Perpetua and Felicity","chapters":7,"group":"Ancient & religious","author":"Multiple authors","written":"c. 203","chapterTitles":["Part 1","Part 2","Part 3","Part 4","Part 5","Part 6","Part 7"],"aliases":["the martyrdom of perpetua and felicity","martyrdom perpetua","multiple authors"],"edition":"martyrdom-perpetua","editionAbbrev":"WALLIS","rank":14,"groupOrder":2},{"id":"desert-fathers","name":"The Sayings of the Desert Fathers","abbr":"The Sayings of the Desert Fathers","chapters":19,"group":"Ancient & religious","author":"Multiple authors","written":"4th–5th century","chapterTitles":["Preface","Book I · section 1","Book I · section 2","Book I · section 3","Book I · section 4","Book I · section 5","Book I · section 6","Book I · section 7","Book I · section 8","Book I · section 9","Book I · section 10","Book I · section 11","Book I · section 12","Book I · section 13","Book I · section 14","Book II · section 1","Book II · section 2","Book II · section 3","Book II · section 4"],"aliases":["the sayings of the desert fathers","desert fathers","multiple authors"],"edition":"desert-fathers","editionAbbrev":"BUDGE","rank":15,"groupOrder":2},{"id":"golden-key","name":"The Golden Key","abbr":"The Golden Key","chapters":1,"group":"Ancient & religious","author":"George MacDonald","written":"1867","chapterTitles":["The Golden Key"],"aliases":["the golden key","golden key","george macdonald"],"edition":"golden-key","editionAbbrev":"EN","rank":16,"groupOrder":2},{"id":"revelations-divine-love","name":"Revelations of Divine Love — Comfortable Words for Christ’s Lovers","abbr":"Revelations of Divine Love — Comfortable Words for Christ’s Lovers","chapters":25,"group":"Ancient & religious","author":"Julian of Norwich","written":"c. 1373","chapterTitles":["Chapter I","Chapter II","Chapter III","Chapter IV","Chapter V","Chapter VI","Chapter VII","Chapter VIII","Chapter IX","Chapter X","Chapter XI","Chapter XII","Chapter XIII","Chapter XIV","Chapter XV","Chapter XVI","Chapter XVII","Chapter XVIII","Chapter XIX","Chapter XX","Chapter XXI","Chapter XXII","Chapter XXIII","Chapter XXIV","Chapter XXV"],"aliases":["revelations of divine love — comfortable words for christ’s lovers","revelations divine love","julian of norwich"],"edition":"revelations-divine-love","editionAbbrev":"HARFORD","rank":17,"groupOrder":2},{"id":"presence-god","name":"The Practice of the Presence of God","abbr":"The Practice of the Presence of God","chapters":20,"group":"Ancient & religious","author":"Brother Lawrence","written":"1692","chapterTitles":["Preface","FIRST CONVERSATION.","SECOND CONVERSATION.","THIRD CONVERSATION.","FOURTH CONVERSATION.","FIRST LETTER.","SECOND LETTER.","THIRD LETTER.","FOURTH LETTER.","FIFTH LETTER.","SIXTH LETTER.","SEVENTH LETTER.","EIGHTH LETTER.","NINTH LETTER.","TENTH LETTER.","ELEVENTH LETTER.","TWELFTH LETTER.","THIRTEENTH LETTER.","FOURTEENTH LETTER.","FIFTEENTH LETTER."],"aliases":["the practice of the presence of god","presence god","brother lawrence"],"edition":"presence-god","editionAbbrev":"COMPILER","rank":18,"groupOrder":2},{"id":"on-loving-god","name":"On Loving God","abbr":"On Loving God","chapters":16,"group":"Ancient & religious","author":"Bernard of Clairvaux","written":"c. 1128","chapterTitles":["Dedication","Chapter I. Why we should love God and the measure of that love","Chapter II. On loving God. How much God deserves love from man in recognition of His gifts, both material and spiritual: and how these gifts should be cherished without neglect of the Giver","Chapter III. What greater incentives Christians have, more than the heathen, to love God","Chapter IV. Of those who find comfort in the recollection of God, or are fittest for His love","Chapter V. Of the Christian’s debt of love, how great it is","Chapter VI. A brief summary","Chapter VII. Of love toward God not without reward: and how the hunger of man’s heart cannot be satisfied with earthly things","Chapter VIII. Of the first degree of love: wherein man loves God for self’s sake","Chapter IX. Of the second and third degrees of love","Chapter X. Of the fourth degree of love: wherein man does not even love self save for God’s sake","Chapter XI. Of the attainment of this perfection of love only at the resurrection","Chapter XII. Of love: out of a letter to the Carthusians","Chapter XIII. Of the law of self-will and desire, of slaves and hirelings","Chapter XIV. Of the law of the love of sons","Chapter XV. Of the four degrees of love, and of the blessed state of the heavenly fatherland"],"aliases":["on loving god","on loving god","bernard of clairvaux"],"edition":"on-loving-god","editionAbbrev":"ALLEN","rank":19,"groupOrder":2},{"id":"christian-liberty","name":"Concerning Christian Liberty","abbr":"Concerning Christian Liberty","chapters":2,"group":"Ancient & religious","author":"Martin Luther","written":"1520","chapterTitles":["Letter of Martin Luther to Pope Leo X.","Concerning Christian Liberty"],"aliases":["concerning christian liberty","christian liberty","martin luther"],"edition":"christian-liberty","editionAbbrev":"GRIGNON","rank":20,"groupOrder":2},{"id":"didache","name":"The Didache","abbr":"The Didache","chapters":16,"group":"Ancient & religious","author":"Charles H. Hoole","written":"c. 50–100","chapterTitles":["Chapter 1","Chapter 2","Chapter 3","Chapter 4","Chapter 5","Chapter 6","Chapter 7","Chapter 8","Chapter 9","Chapter 10","Chapter 11","Chapter 12","Chapter 13","Chapter 14","Chapter 15","Chapter 16"],"aliases":["the didache","didache","charles h. hoole"],"edition":"didache","editionAbbrev":"HOOLE","rank":21,"groupOrder":2},{"id":"diognetus","name":"The Epistle to Diognetus","abbr":"The Epistle to Diognetus","chapters":12,"group":"Ancient & religious","author":"Anonymous","written":"c. 130–230","chapterTitles":["Chap. i.—Occasion of the Epistle","Chap. ii.—The vanity of idols","Chap. iii.—Superstitions of the Jews","Chap. iv.—The other observances of the Jews","Chap. v.—The manners of the Christians","Chap. vi.—The relation of Christians to the world","Chap. vii.—The manifestation of Christ","Chap. viii.—The miserable state of men before the coming of the Word","Chap. ix.—Why the Son was sent so late","Chap. x.—The blessings that will flow from faith","Chap. xi.—These things are worthy to be known and believed","Chap. xii.—The importance of knowledge to true spiritual life"],"aliases":["the epistle to diognetus","diognetus","anonymous"],"edition":"diognetus","editionAbbrev":"DONALDSON","rank":22,"groupOrder":2},{"id":"dhammapada","name":"The Dhammapada","abbr":"The Dhammapada","chapters":26,"group":"Ancient & religious","author":"Gautama Buddha","written":"c. 3rd century BCE","chapterTitles":["Chapter I. The Twin-Verses","Chapter II. On Earnestness","Chapter III. Thought","Chapter IV. Flowers","Chapter V. The Fool","Chapter VI. The Wise Man (Pandita)","Chapter VII. The Venerable (Arhat)","Chapter VIII. The Thousands","Chapter IX. Evil","Chapter X. Punishment","Chapter XI. Old Age","Chapter XII. Self","Chapter XIII. The World","Chapter XIV. The Buddha (The Awakened)","Chapter XV. Happiness","Chapter XVI. Pleasure","Chapter XVII. Anger","Chapter XVIII. Impurity","Chapter XIX. The Just","Chapter XX. The Way","Chapter XXI. Miscellaneous","Chapter XXII. The Downward Course","Chapter XXIII. The Elephant","Chapter XXIV. Thirst","Chapter XXV. The Bhikshu (Mendicant)","Chapter XXVI. The Brahmana (Arhat)"],"aliases":["the dhammapada","dhammapada","gautama buddha"],"edition":"dhammapada","editionAbbrev":"MÜLLER","rank":23,"groupOrder":2},{"id":"confessions-augustine","name":"The Confessions of Saint Augustine","abbr":"The Confessions of Saint Augustine","chapters":13,"group":"Ancient & religious","author":"Saint Augustine","written":"c. 397–400","chapterTitles":["Book I","Book II","Book III","Book IV","Book V","Book VI","Book VII","Book VIII","Book IX","Book X","Book XI","Book XII","Book XIII"],"aliases":["the confessions of saint augustine","confessions augustine","saint augustine"],"edition":"confessions-augustine","editionAbbrev":"PUSEY","rank":24,"groupOrder":2},{"id":"tao-te-ching","name":"The Tao Teh King","abbr":"The Tao Teh King","chapters":81,"group":"Ancient & religious","author":"Laozi","written":"c. 4th century BCE","chapterTitles":["Chapter 1","Chapter 2","Chapter 3","Chapter 4","Chapter 5","Chapter 6","Chapter 7","Chapter 8","Chapter 9","Chapter 10","Chapter 11","Chapter 12","Chapter 13","Chapter 14","Chapter 15","Chapter 16","Chapter 17","Chapter 18","Chapter 19","Chapter 20","Chapter 21","Chapter 22","Chapter 23","Chapter 24","Chapter 25","Chapter 26","Chapter 27","Chapter 28","Chapter 29","Chapter 30","Chapter 31","Chapter 32","Chapter 33","Chapter 34","Chapter 35","Chapter 36","Chapter 37","Chapter 38","Chapter 39","Chapter 40","Chapter 41","Chapter 42","Chapter 43","Chapter 44","Chapter 45","Chapter 46","Chapter 47","Chapter 48","Chapter 49","Chapter 50","Chapter 51","Chapter 52","Chapter 53","Chapter 54","Chapter 55","Chapter 56","Chapter 57","Chapter 58","Chapter 59","Chapter 60","Chapter 61","Chapter 62","Chapter 63","Chapter 64","Chapter 65","Chapter 66","Chapter 67","Chapter 68","Chapter 69","Chapter 70","Chapter 71","Chapter 72","Chapter 73","Chapter 74","Chapter 75","Chapter 76","Chapter 77","Chapter 78","Chapter 79","Chapter 80","Chapter 81"],"aliases":["the tao teh king","tao te ching","laozi"],"edition":"tao-te-ching","editionAbbrev":"LEGGE","rank":25,"groupOrder":2},{"id":"analects","name":"The Analects of Confucius","abbr":"The Analects of Confucius","chapters":20,"group":"Ancient & religious","author":"Confucius","written":"c. 4th century BCE","chapterTitles":["Book I · Hsio R","Book II · Wei Chang","Book III · Pa Yih","Book IV · Le Jin","Book V · Kung-Ye Ch'ang","Book VI · Yung Yey","Book VII · Shu R","Book VIII · T'ai-Po","Book IX · Tsze Han","Book X · Heang Tang","Book XI · Hsien Tsin","Book XII · Yen Yuan","Book XIII · Tsze-Lu","Book XIV · Hsien Wan","Book XV · Wei Ling Kung","Book XVI · Ke She","Book XVII · Yang Ho","Book XVIII · Wei Tsze","Book XIX · Tsze-Chang","Book XX · Yao Yueh"],"aliases":["the analects of confucius","analects","confucius"],"edition":"analects","editionAbbrev":"LEGGE","rank":26,"groupOrder":2},{"id":"oedipus-trilogy","name":"The Oedipus Trilogy","abbr":"The Oedipus Trilogy","chapters":3,"group":"Ancient & religious","author":"Sophocles","written":"c. 441–401 BCE","chapterTitles":["Oedipus the King","Oedipus at Colonus","Antigone"],"aliases":["the oedipus trilogy","oedipus trilogy","sophocles"],"edition":"oedipus-trilogy","editionAbbrev":"STORR","rank":27,"groupOrder":2},{"id":"horla","name":"The Horla","abbr":"The Horla","chapters":1,"group":"Dark literature","author":"Guy de Maupassant","written":"1887","chapterTitles":["The Horla"],"aliases":["the horla","horla","guy de maupassant"],"edition":"horla","editionAbbrev":"TRANSLATIONS","rank":1,"groupOrder":3},{"id":"man-thursday","name":"The Man Who Was Thursday","abbr":"The Man Who Was Thursday","chapters":15,"group":"Dark literature","author":"G. K. Chesterton","written":"1908","chapterTitles":["I: The Two Poets of Saffron Park","II: The Secret of Gabriel Syme","III: The Man Who Was Thursday","IV: The Tale of a Detective","V: The Feast of Fear","VI: The Exposure","VII: The Unaccountable Conduct of Professor de Worms","VIII: The Professor Explains","IX: The Man in Spectacles","X: The Duel","XI: The Criminals Chase the Police","XII: The Earth in Anarchy","XIII: The Pursuit of the President","XIV: The Six Philosophers","XV: The Accuser"],"aliases":["the man who was thursday","man thursday","g. k. chesterton"],"edition":"man-thursday","editionAbbrev":"EN","rank":2,"groupOrder":3},{"id":"great-god-pan","name":"The Great God Pan","abbr":"The Great God Pan","chapters":8,"group":"Dark literature","author":"Arthur Machen","written":"1894","chapterTitles":["I: The Experiment","II: Mr. Clarke’s Memoirs","III: The City of Resurrections","IV: The Discovery in Paul Street","V: The Letter of Advice","VI: The Suicides","VII: The Encounter in Soho","VIII: The Fragments"],"aliases":["the great god pan","great god pan","arthur machen"],"edition":"great-god-pan","editionAbbrev":"EN","rank":3,"groupOrder":3},{"id":"white-people","name":"The White People","abbr":"The White People","chapters":3,"group":"Dark literature","author":"Arthur Machen","written":"1904","chapterTitles":["Prologue","The Green Book","Epilogue"],"aliases":["the white people","white people","arthur machen"],"edition":"white-people","editionAbbrev":"EN","rank":4,"groupOrder":3},{"id":"willows","name":"The Willows","abbr":"The Willows","chapters":5,"group":"Dark literature","author":"Algernon Blackwood","written":"1907","chapterTitles":["I","II","III","IV","V"],"aliases":["the willows","willows","algernon blackwood"],"edition":"willows","editionAbbrev":"BLACKWOOD","rank":5,"groupOrder":3},{"id":"sandman","name":"The Sandman","abbr":"The Sandman","chapters":1,"group":"Dark literature","author":"E. T. A. Hoffmann","written":"1816","chapterTitles":["The Sandman"],"aliases":["the sandman","sandman","e. t. a. hoffmann"],"edition":"sandman","editionAbbrev":"BEALBY","rank":6,"groupOrder":3},{"id":"black-monk","name":"The Black Monk","abbr":"The Black Monk","chapters":9,"group":"Dark literature","author":"Anton Chekhov","written":"1894","chapterTitles":["I","II","III","IV","V","VI","VII","VIII","IX"],"aliases":["the black monk","black monk","anton chekhov"],"edition":"black-monk","editionAbbrev":"GARNETT","rank":7,"groupOrder":3},{"id":"book-of-job-blake","name":"The Book of Job — Blake’s Illustrations","abbr":"The Book of Job — Blake’s Illustrations","chapters":23,"group":"Dark literature","author":"William Blake","written":"1825","chapterTitles":["Source and front matter","Engraved title page","Job · engraving 1 of 21","Job · engraving 2 of 21","Job · engraving 3 of 21","Job · engraving 4 of 21","Job · engraving 5 of 21","Job · engraving 6 of 21","Job · engraving 7 of 21","Job · engraving 8 of 21","Job · engraving 9 of 21","Job · engraving 10 of 21","Job · engraving 11 of 21","Job · engraving 12 of 21","Job · engraving 13 of 21","Job · engraving 14 of 21","Job · engraving 15 of 21","Job · engraving 16 of 21","Job · engraving 17 of 21","Job · engraving 18 of 21","Job · engraving 19 of 21","Job · engraving 20 of 21","Job · engraving 21 of 21"],"aliases":["the book of job — blake’s illustrations","book of job blake","william blake"],"edition":"book-of-job-blake","editionAbbrev":"BLAKE","rank":13,"groupOrder":3},{"id":"jekyll-hyde","name":"The Strange Case of Dr. Jekyll and Mr. Hyde","abbr":"The Strange Case of Dr. Jekyll and Mr. Hyde","chapters":10,"group":"Dark literature","author":"Robert Louis Stevenson","written":"1886","chapterTitles":["Story of the Door","Search for Mr. Hyde","Dr. Jekyll Was Quite at Ease","The Carew Murder Case","Incident of the Letter","Remarkable Incident of Dr. Lanyon","Incident at the Window","The Last Night","Dr. Lanyon’s Narrative","Henry Jekyll’s Full Statement of the Case"],"aliases":["the strange case of dr. jekyll and mr. hyde","jekyll hyde","robert louis stevenson"],"edition":"jekyll-hyde","editionAbbrev":"EN","rank":17,"groupOrder":3},{"id":"bobok","name":"Bobok","abbr":"Bobok","chapters":1,"group":"Dark literature","author":"Fyodor Dostoevsky","written":"1873","chapterTitles":["Bobok"],"aliases":["bobok","bobok","fyodor dostoevsky"],"edition":"bobok","editionAbbrev":"GARNETT","rank":18,"groupOrder":3},{"id":"country-doctor","name":"A Country Doctor","abbr":"A Country Doctor","chapters":1,"group":"Dark literature","author":"Franz Kafka","written":"1919","chapterTitles":["A Country Doctor"],"aliases":["a country doctor","country doctor","franz kafka"],"edition":"country-doctor","editionAbbrev":"JOHNSTON","rank":19,"groupOrder":3},{"id":"hunger-artist","name":"A Hunger Artist","abbr":"A Hunger Artist","chapters":1,"group":"Dark literature","author":"Franz Kafka","written":"1922","chapterTitles":["A Hunger Artist"],"aliases":["a hunger artist","hunger artist","franz kafka"],"edition":"hunger-artist","editionAbbrev":"JOHNSTON","rank":20,"groupOrder":3},{"id":"yellow-wallpaper","name":"The Yellow Wallpaper","abbr":"The Yellow Wallpaper","chapters":1,"group":"Dark literature","author":"Charlotte Perkins Gilman","written":"1892","chapterTitles":["The Yellow Wallpaper"],"aliases":["the yellow wallpaper","yellow wallpaper","charlotte perkins gilman"],"edition":"yellow-wallpaper","editionAbbrev":"GILMAN","rank":21,"groupOrder":3},{"id":"machine-stops","name":"The Machine Stops","abbr":"The Machine Stops","chapters":1,"group":"Dark literature","author":"E. M. Forster","written":"1909","chapterTitles":["The Machine Stops"],"aliases":["the machine stops","machine stops","e. m. forster"],"edition":"machine-stops","editionAbbrev":"FORSTER","rank":22,"groupOrder":3},{"id":"owl-creek","name":"An Occurrence at Owl Creek Bridge","abbr":"An Occurrence at Owl Creek Bridge","chapters":1,"group":"Dark literature","author":"Ambrose Bierce","written":"1890","chapterTitles":["An Occurrence at Owl Creek Bridge"],"aliases":["an occurrence at owl creek bridge","owl creek","ambrose bierce"],"edition":"owl-creek","editionAbbrev":"BIERCE","rank":23,"groupOrder":3},{"id":"call-cthulhu","name":"The Call of Cthulhu","abbr":"The Call of Cthulhu","chapters":1,"group":"Dark literature","author":"H. P. Lovecraft","written":"1928","chapterTitles":["The Call of Cthulhu"],"aliases":["the call of cthulhu","call cthulhu","h. p. lovecraft"],"edition":"call-cthulhu","editionAbbrev":"EN","rank":24,"groupOrder":3},{"id":"dunwich-horror","name":"The Dunwich Horror","abbr":"The Dunwich Horror","chapters":1,"group":"Dark literature","author":"H. P. Lovecraft","written":"1929","chapterTitles":["The Dunwich Horror"],"aliases":["the dunwich horror","dunwich horror","h. p. lovecraft"],"edition":"dunwich-horror","editionAbbrev":"EN","rank":25,"groupOrder":3},{"id":"shadow-over-innsmouth","name":"The Shadow Over Innsmouth","abbr":"The Shadow Over Innsmouth","chapters":1,"group":"Dark literature","author":"H. P. Lovecraft","written":"1936","chapterTitles":["The Shadow Over Innsmouth"],"aliases":["the shadow over innsmouth","shadow over innsmouth","h. p. lovecraft"],"edition":"shadow-over-innsmouth","editionAbbrev":"EN","rank":26,"groupOrder":3},{"id":"mountains-madness","name":"At the Mountains of Madness","abbr":"At the Mountains of Madness","chapters":1,"group":"Dark literature","author":"H. P. Lovecraft","written":"1936","chapterTitles":["At the Mountains of Madness"],"aliases":["at the mountains of madness","mountains madness","h. p. lovecraft"],"edition":"mountains-madness","editionAbbrev":"EN","rank":27,"groupOrder":3},{"id":"colour-out-of-space","name":"The Colour Out of Space","abbr":"The Colour Out of Space","chapters":1,"group":"Dark literature","author":"H. P. Lovecraft","written":"1927","chapterTitles":["The Colour Out of Space"],"aliases":["the colour out of space","colour out of space","h. p. lovecraft"],"edition":"colour-out-of-space","editionAbbrev":"EN","rank":28,"groupOrder":3},{"id":"fall-usher","name":"The Fall of the House of Usher","abbr":"The Fall of the House of Usher","chapters":1,"group":"Dark literature","author":"Edgar Allan Poe","written":"1839","chapterTitles":["The Fall of the House of Usher"],"aliases":["the fall of the house of usher","fall usher","edgar allan poe"],"edition":"fall-usher","editionAbbrev":"EN","rank":29,"groupOrder":3},{"id":"dracula","name":"Dracula","abbr":"Dracula","chapters":27,"group":"Dark literature","author":"Bram Stoker","written":"1897","chapterTitles":["Chapter I Jonathan Harker’s Journal","Chapter II Jonathan Harker’s Journal—Continued","Chapter III Jonathan Harker’s Journal—Continued","Chapter IV Jonathan Harker’s Journal—Continued","Chapter V","Chapter VI Mina Murray’s Journal","Chapter VII Cutting From “The Dailygraph,” 8 August","Chapter VIII Mina Murray’s Journal","Chapter IX","Chapter X","Chapter XI","Chapter XII Dr. Seward’s Diary","Chapter XIII Dr. Seward’s Diary—Continued.","Chapter XIV Mina Harker’s Journal","Chapter XV Dr. Seward’s Diary—Continued.","Chapter XVI Dr. Seward’s Diary—Continued","Chapter XVII Dr. Seward’s Diary—Continued","Chapter XVIII Dr. Seward’s Diary","Chapter XIX Jonathan Harker’s Journal","Chapter XX Jonathan Harker’s Journal","Chapter XXI Dr. Seward’s Diary","Chapter XXII Jonathan Harker’s Journal","Chapter XXIII Dr. Seward’s Diary","Chapter XXIV Dr. Seward’s Phonograph Diary, Spoken By Van Helsing","Chapter XXV Dr. Seward’s Diary","Chapter XXVI Dr. Seward’s Diary","Chapter XXVII Mina Harker’s Journal"],"aliases":["dracula","dracula","bram stoker"],"edition":"dracula","editionAbbrev":"EN","rank":30,"groupOrder":3},{"id":"frankenstein","name":"Frankenstein","abbr":"Frankenstein","chapters":28,"group":"Dark literature","author":"Mary Shelley","written":"1818","chapterTitles":["Letter 1","Letter 2","Letter 3","Letter 4","Chapter 1","Chapter 2","Chapter 3","Chapter 4","Chapter 5","Chapter 6","Chapter 7","Chapter 8","Chapter 9","Chapter 10","Chapter 11","Chapter 12","Chapter 13","Chapter 14","Chapter 15","Chapter 16","Chapter 17","Chapter 18","Chapter 19","Chapter 20","Chapter 21","Chapter 22","Chapter 23","Chapter 24"],"aliases":["frankenstein","frankenstein","mary shelley"],"edition":"frankenstein","editionAbbrev":"EN","rank":31,"groupOrder":3},{"id":"heart-of-darkness","name":"Heart of Darkness","abbr":"Heart of Darkness","chapters":3,"group":"Dark literature","author":"Joseph Conrad","written":"1899","chapterTitles":["I","II","III"],"aliases":["heart of darkness","heart of darkness","joseph conrad"],"edition":"heart-of-darkness","editionAbbrev":"EN","rank":32,"groupOrder":3},{"id":"dubliners","name":"Dubliners","abbr":"Dubliners","chapters":15,"group":"Dark literature","author":"James Joyce","written":"1914","chapterTitles":["The Sisters","An Encounter","Araby","Eveline","After the Race","Two Gallants","The Boarding House","A Little Cloud","Counterparts","Clay","A Painful Case","Ivy Day in the Committee Room","A Mother","Grace","The Dead"],"aliases":["dubliners","dubliners","james joyce"],"edition":"dubliners","editionAbbrev":"EN","rank":33,"groupOrder":3},{"id":"the-turn-of-the-screw","name":"The Turn of the Screw","abbr":"The Turn of the Screw","chapters":25,"group":"Dark literature","author":"Henry James","written":"1898","chapterTitles":["Prologue","I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII","XIII","XIV","XV","XVI","XVII","XVIII","XIX","XX","XXI","XXII","XXIII","XXIV"],"aliases":["the turn of the screw","the turn of the screw","henry james"],"edition":"the-turn-of-the-screw","editionAbbrev":"EN","rank":34,"groupOrder":3},{"id":"house-on-the-borderland","name":"The House on the Borderland","abbr":"The House on the Borderland","chapters":27,"group":"Dark literature","author":"William Hope Hodgson","written":"1908","chapterTitles":["I · The Finding Of The Manuscript","II · The Plain Of Silence","III · The House In The Arena","IV · The Earth","V · The Thing In The Pit","VI · The Swine-Things","VII · The Attack","VIII · After The Attack","IX · In The Cellars","X · The Time Of Waiting","XI · The Searching Of The Gardens","XII · The Subterranean Pit","XIII · The Trap In The Great Cellar","XIV · The Sea Of Sleep","XV · The Noise In The Night","XVI · The Awakening","XVII · The Slowing Rotation","XVIII · The Green Star","XIX · The End Of The Solar System","XX · The Celestial Globes","XXI · The Dark Sun","XXII · The Dark Nebula","XXIII · Pepper","XXIV · The Footsteps In The Garden","XXV · The Thing From The Arena","XXVI · The Luminous Speck","XXVII · Conclusion"],"aliases":["the house on the borderland","house on the borderland","william hope hodgson"],"edition":"house-on-the-borderland","editionAbbrev":"EN","rank":35,"groupOrder":3},{"id":"carmilla","name":"Carmilla","abbr":"Carmilla","chapters":17,"group":"Dark literature","author":"Joseph Sheridan Le Fanu","written":"1872","chapterTitles":["Prologue","I · An Early Fright","II · A Guest","III · We Compare Notes","IV · Her Habits—A Saunter","V · A Wonderful Likeness","VI · A Very Strange Agony","VII · Descending","VIII · Search","IX · The Doctor","X · Bereaved","XI · The Story","XII · A Petition","XIII · The Woodman","XIV · The Meeting","XV · Ordeal And Execution","XVI · Conclusion"],"aliases":["carmilla","carmilla","joseph sheridan le fanu"],"edition":"carmilla","editionAbbrev":"EN","rank":36,"groupOrder":3},{"id":"ghost-stories-antiquary","name":"Ghost Stories of an Antiquary","abbr":"Ghost Stories of an Antiquary","chapters":8,"group":"Dark literature","author":"M. R. James","written":"1904","chapterTitles":["CANON ALBERIC’S SCRAP-BOOK","LOST HEARTS","THE MEZZOTINT","THE ASH-TREE","NUMBER 13","COUNT MAGNUS","“OH, WHISTLE, AND I’LL COME TO YOU, MY LAD”","THE TREASURE OF ABBOT THOMAS"],"aliases":["ghost stories of an antiquary","ghost stories antiquary","m. r. james"],"edition":"ghost-stories-antiquary","editionAbbrev":"EN","rank":37,"groupOrder":3},{"id":"the-monk","name":"The Monk: A Romance","abbr":"The Monk: A Romance","chapters":13,"group":"Dark literature","author":"Matthew Gregory Lewis","written":"1796","chapterTitles":["Preface","Chapter I","Chapter II","Chapter III","Chapter IV","Chapter V","Chapter VI","Chapter VII","Chapter VIII","Chapter IX","Chapter X","Chapter XI","Chapter XII"],"aliases":["the monk: a romance","the monk","matthew gregory lewis"],"edition":"the-monk","editionAbbrev":"EN","rank":38,"groupOrder":3},{"id":"castle-of-otranto","name":"The Castle of Otranto","abbr":"The Castle of Otranto","chapters":8,"group":"Dark literature","author":"Horace Walpole","written":"1764","chapterTitles":["Introduction","Preface to the First Edition","Sonnet to the Right Honourable Lady Mary Coke","Chapter I","Chapter II","Chapter III","Chapter IV","Chapter V"],"aliases":["the castle of otranto","castle of otranto","horace walpole"],"edition":"castle-of-otranto","editionAbbrev":"EN","rank":39,"groupOrder":3},{"id":"scarlet-letter","name":"The Scarlet Letter","abbr":"The Scarlet Letter","chapters":25,"group":"Dark literature","author":"Nathaniel Hawthorne","written":"1850","chapterTitles":["The Custom-House","I. The Prison Door","II. The Market-Place","III. The Recognition","IV. The Interview","V. Hester at Her Needle","VI. Pearl","VII. The Governor’s Hall","VIII. The Elf-Child and the Minister","IX. The Leech","X. The Leech and His Patient","XI. The Interior of a Heart","XII. The Minister’s Vigil","XIII. Another View of Hester","XIV. Hester and the Physician","XV. Hester and Pearl","XVI. A Forest Walk","XVII. The Pastor and His Parishioner","XVIII. A Flood of Sunshine","XIX. The Child at the Brookside","XX. The Minister in a Maze","XXI. The New England Holiday","XXII. The Procession","XXIII. The Revelation of the Scarlet Letter","XXIV. Conclusion"],"aliases":["the scarlet letter","scarlet letter","nathaniel hawthorne"],"edition":"scarlet-letter","editionAbbrev":"EN","rank":40,"groupOrder":3},{"id":"hound-baskervilles","name":"The Hound of the Baskervilles","abbr":"The Hound of the Baskervilles","chapters":15,"group":"Dark literature","author":"Arthur Conan Doyle","written":"1902","chapterTitles":["Chapter 1 · Mr. Sherlock Holmes","Chapter 2 · The Curse of the Baskervilles","Chapter 3 · The Problem","Chapter 4 · Sir Henry Baskerville","Chapter 5 · Three Broken Threads","Chapter 6 · Baskerville Hall","Chapter 7 · The Stapletons of Merripit House","Chapter 8 · First Report of Dr. Watson","Chapter 9 · The Light upon the Moor [Second Report of Dr. Watson]","Chapter 10 · Extract from the Diary of Dr. Watson","Chapter 11 · The Man on the Tor","Chapter 12 · Death on the Moor","Chapter 13 · Fixing the Nets","Chapter 14 · The Hound of the Baskervilles","Chapter 15 · A Retrospection"],"aliases":["the hound of the baskervilles","hound baskervilles","arthur conan doyle"],"edition":"hound-baskervilles","editionAbbrev":"EN","rank":41,"groupOrder":3},{"id":"crime-punishment","name":"Crime and Punishment","abbr":"Crime and Punishment","chapters":42,"group":"Public-domain classics","author":"Fyodor Dostoevsky","written":"1866","chapterTitles":["Translator’s Preface","Part I · Chapter I","Part I · Chapter II","Part I · Chapter III","Part I · Chapter IV","Part I · Chapter V","Part I · Chapter VI","Part I · Chapter VII","Part II · Chapter I","Part II · Chapter II","Part II · Chapter III","Part II · Chapter IV","Part II · Chapter V","Part II · Chapter VI","Part II · Chapter VII","Part III · Chapter I","Part III · Chapter II","Part III · Chapter III","Part III · Chapter IV","Part III · Chapter V","Part III · Chapter VI","Part IV · Chapter I","Part IV · Chapter II","Part IV · Chapter III","Part IV · Chapter IV","Part IV · Chapter V","Part IV · Chapter VI","Part V · Chapter I","Part V · Chapter II","Part V · Chapter III","Part V · Chapter IV","Part V · Chapter V","Part VI · Chapter I","Part VI · Chapter II","Part VI · Chapter III","Part VI · Chapter IV","Part VI · Chapter V","Part VI · Chapter VI","Part VI · Chapter VII","Part VI · Chapter VIII","Epilogue · I","Epilogue · II"],"aliases":["crime and punishment","crime punishment","fyodor dostoevsky"],"edition":"crime-punishment","editionAbbrev":"GARNETT","rank":1,"groupOrder":4},{"id":"brothers-karamazov","name":"The Brothers Karamazov","abbr":"The Brothers Karamazov","chapters":96,"group":"Public-domain classics","author":"Fyodor Dostoevsky","written":"1880","chapterTitles":["Part I · Book I · Chapter I. Fyodor Pavlovitch Karamazov","Part I · Book I · Chapter II. He Gets Rid Of His Eldest Son","Part I · Book I · Chapter III. The Second Marriage And The Second Family","Part I · Book I · Chapter IV. The Third Son, Alyosha","Part I · Book I · Chapter V. Elders","Part I · Book II · Chapter I. They Arrive At The Monastery","Part I · Book II · Chapter II. The Old Buffoon","Part I · Book II · Chapter III. Peasant Women Who Have Faith","Part I · Book II · Chapter IV. A Lady Of Little Faith","Part I · Book II · Chapter V. So Be It! So Be It!","Part I · Book II · Chapter VI. Why Is Such A Man Alive?","Part I · Book II · Chapter VII. A Young Man Bent On A Career","Part I · Book II · Chapter VIII. The Scandalous Scene","Part I · Book III · Chapter I. In The Servants’ Quarters","Part I · Book III · Chapter II. Lizaveta","Part I · Book III · Chapter III. The Confession Of A Passionate Heart—In Verse","Part I · Book III · Chapter IV. The Confession Of A Passionate Heart—In Anecdote","Part I · Book III · Chapter V. The Confession Of A Passionate Heart—“Heels Up”","Part I · Book III · Chapter VI. Smerdyakov","Part I · Book III · Chapter VII. The Controversy","Part I · Book III · Chapter VIII. Over The Brandy","Part I · Book III · Chapter IX. The Sensualists","Part I · Book III · Chapter X. Both Together","Part I · Book III · Chapter XI. Another Reputation Ruined","Part II · Book IV · Chapter I. Father Ferapont","Part II · Book IV · Chapter II. At His Father’s","Part II · Book IV · Chapter III. A Meeting With The Schoolboys","Part II · Book IV · Chapter IV. At The Hohlakovs’","Part II · Book IV · Chapter V. A Laceration In The Drawing-Room","Part II · Book IV · Chapter VI. A Laceration In The Cottage","Part II · Book IV · Chapter VII. And In The Open Air","Part II · Book V · Chapter I. The Engagement","Part II · Book V · Chapter II. Smerdyakov With A Guitar","Part II · Book V · Chapter III. The Brothers Make Friends","Part II · Book V · Chapter IV. Rebellion","Part II · Book V · Chapter V. The Grand Inquisitor","Part II · Book V · Chapter VI. For Awhile A Very Obscure One","Part II · Book V · Chapter VII. “It’s Always Worth While Speaking To A Clever Man”","Part II · Book VI · Chapter I. Father Zossima And His Visitors","Part II · Book VI · Chapter II. The Duel","Part II · Book VI · Chapter III. Conversations And Exhortations Of Father Zossima","Part III · Book VII · Chapter I. The Breath Of Corruption","Part III · Book VII · Chapter II. A Critical Moment","Part III · Book VII · Chapter III. An Onion","Part III · Book VII · Chapter IV. Cana Of Galilee","Part III · Book VIII · Chapter I. Kuzma Samsonov","Part III · Book VIII · Chapter II. Lyagavy","Part III · Book VIII · Chapter III. Gold-Mines","Part III · Book VIII · Chapter IV. In The Dark","Part III · Book VIII · Chapter V. A Sudden Resolution","Part III · Book VIII · Chapter VI. “I Am Coming, Too!”","Part III · Book VIII · Chapter VII. The First And Rightful Lover","Part III · Book VIII · Chapter VIII. Delirium","Part III · Book IX · Chapter I. The Beginning Of Perhotin’s Official Career","Part III · Book IX · Chapter II. The Alarm","Part III · Book IX · Chapter III. The Sufferings Of A Soul, The First Ordeal","Part III · Book IX · Chapter IV. The Second Ordeal","Part III · Book IX · Chapter V. The Third Ordeal","Part III · Book IX · Chapter VI. The Prosecutor Catches Mitya","Part III · Book IX · Chapter VII. Mitya’s Great Secret. Received With Hisses","Part III · Book IX · Chapter VIII. The Evidence Of The Witnesses. The Babe","Part III · Book IX · Chapter IX. They Carry Mitya Away","Part IV · Book X · Chapter I. Kolya Krassotkin","Part IV · Book X · Chapter II. Children","Part IV · Book X · Chapter III. The Schoolboy","Part IV · Book X · Chapter IV. The Lost Dog","Part IV · Book X · Chapter V. By Ilusha’s Bedside","Part IV · Book X · Chapter VI. Precocity","Part IV · Book X · Chapter VII. Ilusha","Part IV · Book XI · Chapter I. At Grushenka’s","Part IV · Book XI · Chapter II. The Injured Foot","Part IV · Book XI · Chapter III. A Little Demon","Part IV · Book XI · Chapter IV. A Hymn And A Secret","Part IV · Book XI · Chapter V. Not You, Not You!","Part IV · Book XI · Chapter VI. The First Interview With Smerdyakov","Part IV · Book XI · Chapter VII. The Second Visit To Smerdyakov","Part IV · Book XI · Chapter VIII. The Third And Last Interview With Smerdyakov","Part IV · Book XI · Chapter IX. The Devil. Ivan’s Nightmare","Part IV · Book XI · Chapter X. “It Was He Who Said That”","Part IV · Book XII · Chapter I. The Fatal Day","Part IV · Book XII · Chapter II. Dangerous Witnesses","Part IV · Book XII · Chapter III. The Medical Experts And A Pound Of Nuts","Part IV · Book XII · Chapter IV. Fortune Smiles On Mitya","Part IV · Book XII · Chapter V. A Sudden Catastrophe","Part IV · Book XII · Chapter VI. The Prosecutor’s Speech. Sketches Of Character","Part IV · Book XII · Chapter VII. An Historical Survey","Part IV · Book XII · Chapter VIII. A Treatise On Smerdyakov","Part IV · Book XII · Chapter IX. The Galloping Troika. The End Of The Prosecutor’s Speech.","Part IV · Book XII · Chapter X. The Speech For The Defense. An Argument That Cuts Both Ways","Part IV · Book XII · Chapter XI. There Was No Money. There Was No Robbery","Part IV · Book XII · Chapter XII. And There Was No Murder Either","Part IV · Book XII · Chapter XIII. A Corrupter Of Thought","Part IV · Book XII · Chapter XIV. The Peasants Stand Firm","Epilogue · Chapter I. Plans For Mitya’s Escape","Epilogue · Chapter II. For A Moment The Lie Becomes Truth","Epilogue · Chapter III. Ilusha’s Funeral. The Speech At The Stone"],"aliases":["the brothers karamazov","brothers karamazov","fyodor dostoevsky"],"edition":"brothers-karamazov","editionAbbrev":"GARNETT","rank":2,"groupOrder":4},{"id":"demons","name":"Demons","abbr":"Demons","chapters":23,"group":"Public-domain classics","author":"Fyodor Dostoevsky","written":"1872","chapterTitles":["Part I · Chapter I. Introductory","Part I · Chapter II. Prince Harry. Matchmaking.","Part I · Chapter III. The Sins Of Others","Part I · Chapter IV. The Cripple","Part I · Chapter V. The Subtle Serpent","Part II · Chapter I. Night","Part II · Chapter II. Night (Continued)","Part II · Chapter III. The Duel","Part II · Chapter IV. All In Expectation","Part II · Chapter V. On The Eve Of The Fete","Part II · Chapter VI. Pyotr Stepanovitch Is Busy","Part II · Chapter VII. A Meeting","Part II · Chapter VIII. Ivan The Tsarevitch","Part II · Chapter IX. A Raid At Stepan Trofimovitch’s","Part II · Chapter X. Filibusters. A Fatal Morning","Part III · Chapter I. The Fete—First Part","Part III · Chapter II. The End Of The Fete","Part III · Chapter III. A Romance Ended","Part III · Chapter IV. The Last Resolution","Part III · Chapter V. A Wanderer","Part III · Chapter VI. A Busy Night","Part III · Chapter VII. Stepan Trofimovitch’s Last Wandering","Part III · Chapter VIII. Conclusion"],"aliases":["demons","demons","fyodor dostoevsky"],"edition":"demons","editionAbbrev":"GARNETT","rank":3,"groupOrder":4},{"id":"idiot","name":"The Idiot","abbr":"The Idiot","chapters":50,"group":"Public-domain classics","author":"Fyodor Dostoevsky","written":"1869","chapterTitles":["Part I · I","Part I · II","Part I · III","Part I · IV","Part I · V","Part I · VI","Part I · VII","Part I · VIII","Part I · IX","Part I · X","Part I · XI","Part I · XII","Part I · XIII","Part I · XIV","Part I · XV","Part I · XVI","Part II · I","Part II · II","Part II · III","Part II · IV","Part II · V","Part II · VI","Part II · VII","Part II · VIII","Part II · IX","Part II · X","Part II · XI","Part II · XII","Part III · I","Part III · II","Part III · III","Part III · IV","Part III · V","Part III · VI","Part III · VII","Part III · VIII","Part III · IX","Part III · X","Part IV · I","Part IV · II","Part IV · III","Part IV · IV","Part IV · V","Part IV · VI","Part IV · VII","Part IV · VIII","Part IV · IX","Part IV · X","Part IV · XI","Part IV · XII"],"aliases":["the idiot","idiot","fyodor dostoevsky"],"edition":"idiot","editionAbbrev":"MARTIN","rank":4,"groupOrder":4},{"id":"poor-folk","name":"Poor Folk","abbr":"Poor Folk","chapters":52,"group":"Public-domain classics","author":"Fyodor Dostoevsky","written":"1846","chapterTitles":["April 8th","April 8th","April 8th","April 9th","April 12th","April 25th","May 20th","June 1st","June 11th","June 12th","June 20th","June 21st","June 22nd","June 25th","June 26th","June 27th","June 28th","July 1st","July 7th","July 8th","July 27th","July 28th","July 28th","July 29th","August 1st","August 2nd","August 3rd","August 4th","August 4th","August 5th","August 5th","August 11th","August 13th","August 14th","August 19th","August 21st","September 3rd","September 5th","September 9th","September 10th","September 11th","September 15th","September 18th","September 19th","September 23rd","September 23rd","September 27th","September 27th","September 28th","September 28th","September 29th","September 30th"],"aliases":["poor folk","poor folk","fyodor dostoevsky"],"edition":"poor-folk","editionAbbrev":"HOGARTH","rank":5,"groupOrder":4},{"id":"white-nights","name":"White Nights","abbr":"White Nights","chapters":6,"group":"Public-domain classics","author":"Fyodor Dostoevsky","written":"1848","chapterTitles":["First Night","Second Night","Nastenka’s History","Third Night","Fourth Night","Morning"],"aliases":["white nights","white nights","fyodor dostoevsky"],"edition":"white-nights","editionAbbrev":"GARNETT","rank":6,"groupOrder":4},{"id":"gambler","name":"The Gambler","abbr":"The Gambler","chapters":17,"group":"Public-domain classics","author":"Fyodor Dostoevsky","written":"1866","chapterTitles":["I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII","XIII","XIV","XV","XVI","XVII"],"aliases":["the gambler","gambler","fyodor dostoevsky"],"edition":"gambler","editionAbbrev":"HOGARTH","rank":7,"groupOrder":4},{"id":"duel-chekhov","name":"The Duel","abbr":"The Duel","chapters":21,"group":"Public-domain classics","author":"Anton Chekhov","written":"1891","chapterTitles":["I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII","XIII","XIV","XV","XVI","XVII","XVIII","XIX","XX","XXI"],"aliases":["the duel","duel chekhov","anton chekhov"],"edition":"duel-chekhov","editionAbbrev":"GARNETT","rank":8,"groupOrder":4},{"id":"anna-karenina","name":"Anna Karenina","abbr":"Anna Karenina","chapters":239,"group":"Public-domain classics","author":"Leo Tolstoy","written":"1878","chapterTitles":["Part One · Chapter 1","Part One · Chapter 2","Part One · Chapter 3","Part One · Chapter 4","Part One · Chapter 5","Part One · Chapter 6","Part One · Chapter 7","Part One · Chapter 8","Part One · Chapter 9","Part One · Chapter 10","Part One · Chapter 11","Part One · Chapter 12","Part One · Chapter 13","Part One · Chapter 14","Part One · Chapter 15","Part One · Chapter 16","Part One · Chapter 17","Part One · Chapter 18","Part One · Chapter 19","Part One · Chapter 20","Part One · Chapter 21","Part One · Chapter 22","Part One · Chapter 23","Part One · Chapter 24","Part One · Chapter 25","Part One · Chapter 26","Part One · Chapter 27","Part One · Chapter 28","Part One · Chapter 29","Part One · Chapter 30","Part One · Chapter 31","Part One · Chapter 32","Part One · Chapter 33","Part One · Chapter 34","Part Two · Chapter 1","Part Two · Chapter 2","Part Two · Chapter 3","Part Two · Chapter 4","Part Two · Chapter 5","Part Two · Chapter 6","Part Two · Chapter 7","Part Two · Chapter 8","Part Two · Chapter 9","Part Two · Chapter 10","Part Two · Chapter 11","Part Two · Chapter 12","Part Two · Chapter 13","Part Two · Chapter 14","Part Two · Chapter 15","Part Two · Chapter 16","Part Two · Chapter 17","Part Two · Chapter 18","Part Two · Chapter 19","Part Two · Chapter 20","Part Two · Chapter 21","Part Two · Chapter 22","Part Two · Chapter 23","Part Two · Chapter 24","Part Two · Chapter 25","Part Two · Chapter 26","Part Two · Chapter 27","Part Two · Chapter 28","Part Two · Chapter 29","Part Two · Chapter 30","Part Two · Chapter 31","Part Two · Chapter 32","Part Two · Chapter 33","Part Two · Chapter 34","Part Two · Chapter 35","Part Three · Chapter 1","Part Three · Chapter 2","Part Three · Chapter 3","Part Three · Chapter 4","Part Three · Chapter 5","Part Three · Chapter 6","Part Three · Chapter 7","Part Three · Chapter 8","Part Three · Chapter 9","Part Three · Chapter 10","Part Three · Chapter 11","Part Three · Chapter 12","Part Three · Chapter 13","Part Three · Chapter 14","Part Three · Chapter 15","Part Three · Chapter 16","Part Three · Chapter 17","Part Three · Chapter 18","Part Three · Chapter 19","Part Three · Chapter 20","Part Three · Chapter 21","Part Three · Chapter 22","Part Three · Chapter 23","Part Three · Chapter 24","Part Three · Chapter 25","Part Three · Chapter 26","Part Three · Chapter 27","Part Three · Chapter 28","Part Three · Chapter 29","Part Three · Chapter 30","Part Three · Chapter 31","Part Three · Chapter 32","Part Four · Chapter 1","Part Four · Chapter 2","Part Four · Chapter 3","Part Four · Chapter 4","Part Four · Chapter 5","Part Four · Chapter 6","Part Four · Chapter 7","Part Four · Chapter 8","Part Four · Chapter 9","Part Four · Chapter 10","Part Four · Chapter 11","Part Four · Chapter 12","Part Four · Chapter 13","Part Four · Chapter 14","Part Four · Chapter 15","Part Four · Chapter 16","Part Four · Chapter 17","Part Four · Chapter 18","Part Four · Chapter 19","Part Four · Chapter 20","Part Four · Chapter 21","Part Four · Chapter 22","Part Four · Chapter 23","Part Five · Chapter 1","Part Five · Chapter 2","Part Five · Chapter 3","Part Five · Chapter 4","Part Five · Chapter 5","Part Five · Chapter 6","Part Five · Chapter 7","Part Five · Chapter 8","Part Five · Chapter 9","Part Five · Chapter 10","Part Five · Chapter 11","Part Five · Chapter 12","Part Five · Chapter 13","Part Five · Chapter 14","Part Five · Chapter 15","Part Five · Chapter 16","Part Five · Chapter 17","Part Five · Chapter 18","Part Five · Chapter 19","Part Five · Chapter 20","Part Five · Chapter 21","Part Five · Chapter 22","Part Five · Chapter 23","Part Five · Chapter 24","Part Five · Chapter 25","Part Five · Chapter 26","Part Five · Chapter 27","Part Five · Chapter 28","Part Five · Chapter 29","Part Five · Chapter 30","Part Five · Chapter 31","Part Five · Chapter 32","Part Five · Chapter 33","Part Six · Chapter 1","Part Six · Chapter 2","Part Six · Chapter 3","Part Six · Chapter 4","Part Six · Chapter 5","Part Six · Chapter 6","Part Six · Chapter 7","Part Six · Chapter 8","Part Six · Chapter 9","Part Six · Chapter 10","Part Six · Chapter 11","Part Six · Chapter 12","Part Six · Chapter 13","Part Six · Chapter 14","Part Six · Chapter 15","Part Six · Chapter 16","Part Six · Chapter 17","Part Six · Chapter 18","Part Six · Chapter 19","Part Six · Chapter 20","Part Six · Chapter 21","Part Six · Chapter 22","Part Six · Chapter 23","Part Six · Chapter 24","Part Six · Chapter 25","Part Six · Chapter 26","Part Six · Chapter 27","Part Six · Chapter 28","Part Six · Chapter 29","Part Six · Chapter 30","Part Six · Chapter 31","Part Six · Chapter 32","Part Seven · Chapter 1","Part Seven · Chapter 2","Part Seven · Chapter 3","Part Seven · Chapter 4","Part Seven · Chapter 5","Part Seven · Chapter 6","Part Seven · Chapter 7","Part Seven · Chapter 8","Part Seven · Chapter 9","Part Seven · Chapter 10","Part Seven · Chapter 11","Part Seven · Chapter 12","Part Seven · Chapter 13","Part Seven · Chapter 14","Part Seven · Chapter 15","Part Seven · Chapter 16","Part Seven · Chapter 17","Part Seven · Chapter 18","Part Seven · Chapter 19","Part Seven · Chapter 20","Part Seven · Chapter 21","Part Seven · Chapter 22","Part Seven · Chapter 23","Part Seven · Chapter 24","Part Seven · Chapter 25","Part Seven · Chapter 26","Part Seven · Chapter 27","Part Seven · Chapter 28","Part Seven · Chapter 29","Part Seven · Chapter 30","Part Seven · Chapter 31","Part Eight · Chapter 1","Part Eight · Chapter 2","Part Eight · Chapter 3","Part Eight · Chapter 4","Part Eight · Chapter 5","Part Eight · Chapter 6","Part Eight · Chapter 7","Part Eight · Chapter 8","Part Eight · Chapter 9","Part Eight · Chapter 10","Part Eight · Chapter 11","Part Eight · Chapter 12","Part Eight · Chapter 13","Part Eight · Chapter 14","Part Eight · Chapter 15","Part Eight · Chapter 16","Part Eight · Chapter 17","Part Eight · Chapter 18","Part Eight · Chapter 19"],"aliases":["anna karenina","anna karenina","leo tolstoy"],"edition":"anna-karenina","editionAbbrev":"GARNETT","rank":9,"groupOrder":4},{"id":"war-peace","name":"War and Peace","abbr":"War and Peace","chapters":365,"group":"Public-domain classics","author":"Leo Tolstoy","written":"1869","chapterTitles":["Book One: 1805 · Chapter I","Book One: 1805 · Chapter II","Book One: 1805 · Chapter III","Book One: 1805 · Chapter IV","Book One: 1805 · Chapter V","Book One: 1805 · Chapter VI","Book One: 1805 · Chapter VII","Book One: 1805 · Chapter VIII","Book One: 1805 · Chapter IX","Book One: 1805 · Chapter X","Book One: 1805 · Chapter XI","Book One: 1805 · Chapter XII","Book One: 1805 · Chapter XIII","Book One: 1805 · Chapter XIV","Book One: 1805 · Chapter XV","Book One: 1805 · Chapter XVI","Book One: 1805 · Chapter XVII","Book One: 1805 · Chapter XVIII","Book One: 1805 · Chapter XIX","Book One: 1805 · Chapter XX","Book One: 1805 · Chapter XXI","Book One: 1805 · Chapter XXII","Book One: 1805 · Chapter XXIII","Book One: 1805 · Chapter XXIV","Book One: 1805 · Chapter XXV","Book One: 1805 · Chapter XXVI","Book One: 1805 · Chapter XXVII","Book One: 1805 · Chapter XXVIII","Book Two: 1805 · Chapter I","Book Two: 1805 · Chapter II","Book Two: 1805 · Chapter III","Book Two: 1805 · Chapter IV","Book Two: 1805 · Chapter V","Book Two: 1805 · Chapter VI","Book Two: 1805 · Chapter VII","Book Two: 1805 · Chapter VIII","Book Two: 1805 · Chapter IX","Book Two: 1805 · Chapter X","Book Two: 1805 · Chapter XI","Book Two: 1805 · Chapter XII","Book Two: 1805 · Chapter XIII","Book Two: 1805 · Chapter XIV","Book Two: 1805 · Chapter XV","Book Two: 1805 · Chapter XVI","Book Two: 1805 · Chapter XVII","Book Two: 1805 · Chapter XVIII","Book Two: 1805 · Chapter XIX","Book Two: 1805 · Chapter XX","Book Two: 1805 · Chapter XXI","Book Three: 1805 · Chapter I","Book Three: 1805 · Chapter II","Book Three: 1805 · Chapter III","Book Three: 1805 · Chapter IV","Book Three: 1805 · Chapter V","Book Three: 1805 · Chapter VI","Book Three: 1805 · Chapter VII","Book Three: 1805 · Chapter VIII","Book Three: 1805 · Chapter IX","Book Three: 1805 · Chapter X","Book Three: 1805 · Chapter XI","Book Three: 1805 · Chapter XII","Book Three: 1805 · Chapter XIII","Book Three: 1805 · Chapter XIV","Book Three: 1805 · Chapter XV","Book Three: 1805 · Chapter XVI","Book Three: 1805 · Chapter XVII","Book Three: 1805 · Chapter XVIII","Book Three: 1805 · Chapter XIX","Book Four: 1806 · Chapter I","Book Four: 1806 · Chapter II","Book Four: 1806 · Chapter III","Book Four: 1806 · Chapter IV","Book Four: 1806 · Chapter V","Book Four: 1806 · Chapter VI","Book Four: 1806 · Chapter VII","Book Four: 1806 · Chapter VIII","Book Four: 1806 · Chapter IX","Book Four: 1806 · Chapter X","Book Four: 1806 · Chapter XI","Book Four: 1806 · Chapter XII","Book Four: 1806 · Chapter XIII","Book Four: 1806 · Chapter XIV","Book Four: 1806 · Chapter XV","Book Four: 1806 · Chapter XVI","Book Five: 1806 - 07 · Chapter I","Book Five: 1806 - 07 · Chapter II","Book Five: 1806 - 07 · Chapter III","Book Five: 1806 - 07 · Chapter IV","Book Five: 1806 - 07 · Chapter V","Book Five: 1806 - 07 · Chapter VI","Book Five: 1806 - 07 · Chapter VII","Book Five: 1806 - 07 · Chapter VIII","Book Five: 1806 - 07 · Chapter IX","Book Five: 1806 - 07 · Chapter X","Book Five: 1806 - 07 · Chapter XI","Book Five: 1806 - 07 · Chapter XII","Book Five: 1806 - 07 · Chapter XIII","Book Five: 1806 - 07 · Chapter XIV","Book Five: 1806 - 07 · Chapter XV","Book Five: 1806 - 07 · Chapter XVI","Book Five: 1806 - 07 · Chapter XVII","Book Five: 1806 - 07 · Chapter XVIII","Book Five: 1806 - 07 · Chapter XIX","Book Five: 1806 - 07 · Chapter XX","Book Five: 1806 - 07 · Chapter XXI","Book Five: 1806 - 07 · Chapter XXII","Book Six: 1808 - 10 · Chapter I","Book Six: 1808 - 10 · Chapter II","Book Six: 1808 - 10 · Chapter III","Book Six: 1808 - 10 · Chapter IV","Book Six: 1808 - 10 · Chapter V","Book Six: 1808 - 10 · Chapter VI","Book Six: 1808 - 10 · Chapter VII","Book Six: 1808 - 10 · Chapter VIII","Book Six: 1808 - 10 · Chapter IX","Book Six: 1808 - 10 · Chapter X","Book Six: 1808 - 10 · Chapter XI","Book Six: 1808 - 10 · Chapter XII","Book Six: 1808 - 10 · Chapter XIII","Book Six: 1808 - 10 · Chapter XIV","Book Six: 1808 - 10 · Chapter XV","Book Six: 1808 - 10 · Chapter XVI","Book Six: 1808 - 10 · Chapter XVII","Book Six: 1808 - 10 · Chapter XVIII","Book Six: 1808 - 10 · Chapter XIX","Book Six: 1808 - 10 · Chapter XX","Book Six: 1808 - 10 · Chapter XXI","Book Six: 1808 - 10 · Chapter XXII","Book Six: 1808 - 10 · Chapter XXIII","Book Six: 1808 - 10 · Chapter XXIV","Book Six: 1808 - 10 · Chapter XXV","Book Six: 1808 - 10 · Chapter XXVI","Book Seven: 1810 - 11 · Chapter I","Book Seven: 1810 - 11 · Chapter II","Book Seven: 1810 - 11 · Chapter III","Book Seven: 1810 - 11 · Chapter IV","Book Seven: 1810 - 11 · Chapter V","Book Seven: 1810 - 11 · Chapter VI","Book Seven: 1810 - 11 · Chapter VII","Book Seven: 1810 - 11 · Chapter VIII","Book Seven: 1810 - 11 · Chapter IX","Book Seven: 1810 - 11 · Chapter X","Book Seven: 1810 - 11 · Chapter XI","Book Seven: 1810 - 11 · Chapter XII","Book Seven: 1810 - 11 · Chapter XIII","Book Eight: 1811 - 12 · Chapter I","Book Eight: 1811 - 12 · Chapter II","Book Eight: 1811 - 12 · Chapter III","Book Eight: 1811 - 12 · Chapter IV","Book Eight: 1811 - 12 · Chapter V","Book Eight: 1811 - 12 · Chapter VI","Book Eight: 1811 - 12 · Chapter VII","Book Eight: 1811 - 12 · Chapter VIII","Book Eight: 1811 - 12 · Chapter IX","Book Eight: 1811 - 12 · Chapter X","Book Eight: 1811 - 12 · Chapter XI","Book Eight: 1811 - 12 · Chapter XII","Book Eight: 1811 - 12 · Chapter XIII","Book Eight: 1811 - 12 · Chapter XIV","Book Eight: 1811 - 12 · Chapter XV","Book Eight: 1811 - 12 · Chapter XVI","Book Eight: 1811 - 12 · Chapter XVII","Book Eight: 1811 - 12 · Chapter XVIII","Book Eight: 1811 - 12 · Chapter XIX","Book Eight: 1811 - 12 · Chapter XX","Book Eight: 1811 - 12 · Chapter XXI","Book Eight: 1811 - 12 · Chapter XXII","Book Nine: 1812 · Chapter I","Book Nine: 1812 · Chapter II","Book Nine: 1812 · Chapter III","Book Nine: 1812 · Chapter IV","Book Nine: 1812 · Chapter V","Book Nine: 1812 · Chapter VI","Book Nine: 1812 · Chapter VII","Book Nine: 1812 · Chapter VIII","Book Nine: 1812 · Chapter IX","Book Nine: 1812 · Chapter X","Book Nine: 1812 · Chapter XI","Book Nine: 1812 · Chapter XII","Book Nine: 1812 · Chapter XIII","Book Nine: 1812 · Chapter XIV","Book Nine: 1812 · Chapter XV","Book Nine: 1812 · Chapter XVI","Book Nine: 1812 · Chapter XVII","Book Nine: 1812 · Chapter XVIII","Book Nine: 1812 · Chapter XIX","Book Nine: 1812 · Chapter XX","Book Nine: 1812 · Chapter XXI","Book Nine: 1812 · Chapter XXII","Book Nine: 1812 · Chapter XXIII","Book Ten: 1812 · Chapter I","Book Ten: 1812 · Chapter II","Book Ten: 1812 · Chapter III","Book Ten: 1812 · Chapter IV","Book Ten: 1812 · Chapter V","Book Ten: 1812 · Chapter VI","Book Ten: 1812 · Chapter VII","Book Ten: 1812 · Chapter VIII","Book Ten: 1812 · Chapter IX","Book Ten: 1812 · Chapter X","Book Ten: 1812 · Chapter XI","Book Ten: 1812 · Chapter XII","Book Ten: 1812 · Chapter XIII","Book Ten: 1812 · Chapter XIV","Book Ten: 1812 · Chapter XV","Book Ten: 1812 · Chapter XVI","Book Ten: 1812 · Chapter XVII","Book Ten: 1812 · Chapter XVIII","Book Ten: 1812 · Chapter XIX","Book Ten: 1812 · Chapter XX","Book Ten: 1812 · Chapter XXI","Book Ten: 1812 · Chapter XXII","Book Ten: 1812 · Chapter XXIII","Book Ten: 1812 · Chapter XXIV","Book Ten: 1812 · Chapter XXV","Book Ten: 1812 · Chapter XXVI","Book Ten: 1812 · Chapter XXVII","Book Ten: 1812 · Chapter XXVIII","Book Ten: 1812 · Chapter XXIX","Book Ten: 1812 · Chapter XXX","Book Ten: 1812 · Chapter XXXI","Book Ten: 1812 · Chapter XXXII","Book Ten: 1812 · Chapter XXXIII","Book Ten: 1812 · Chapter XXXIV","Book Ten: 1812 · Chapter XXXV","Book Ten: 1812 · Chapter XXXVI","Book Ten: 1812 · Chapter XXXVII","Book Ten: 1812 · Chapter XXXVIII","Book Ten: 1812 · Chapter XXXIX","Book Eleven: 1812 · Chapter I","Book Eleven: 1812 · Chapter II","Book Eleven: 1812 · Chapter III","Book Eleven: 1812 · Chapter IV","Book Eleven: 1812 · Chapter V","Book Eleven: 1812 · Chapter VI","Book Eleven: 1812 · Chapter VII","Book Eleven: 1812 · Chapter VIII","Book Eleven: 1812 · Chapter IX","Book Eleven: 1812 · Chapter X","Book Eleven: 1812 · Chapter XI","Book Eleven: 1812 · Chapter XII","Book Eleven: 1812 · Chapter XIII","Book Eleven: 1812 · Chapter XIV","Book Eleven: 1812 · Chapter XV","Book Eleven: 1812 · Chapter XVI","Book Eleven: 1812 · Chapter XVII","Book Eleven: 1812 · Chapter XVIII","Book Eleven: 1812 · Chapter XIX","Book Eleven: 1812 · Chapter XX","Book Eleven: 1812 · Chapter XXI","Book Eleven: 1812 · Chapter XXII","Book Eleven: 1812 · Chapter XXIII","Book Eleven: 1812 · Chapter XXIV","Book Eleven: 1812 · Chapter XXV","Book Eleven: 1812 · Chapter XXVI","Book Eleven: 1812 · Chapter XXVII","Book Eleven: 1812 · Chapter XXVIII","Book Eleven: 1812 · Chapter XXIX","Book Eleven: 1812 · Chapter XXX","Book Eleven: 1812 · Chapter XXXI","Book Eleven: 1812 · Chapter XXXII","Book Eleven: 1812 · Chapter XXXIII","Book Eleven: 1812 · Chapter XXXIV","Book Twelve: 1812 · Chapter I","Book Twelve: 1812 · Chapter II","Book Twelve: 1812 · Chapter III","Book Twelve: 1812 · Chapter IV","Book Twelve: 1812 · Chapter V","Book Twelve: 1812 · Chapter VI","Book Twelve: 1812 · Chapter VII","Book Twelve: 1812 · Chapter VIII","Book Twelve: 1812 · Chapter IX","Book Twelve: 1812 · Chapter X","Book Twelve: 1812 · Chapter XI","Book Twelve: 1812 · Chapter XII","Book Twelve: 1812 · Chapter XIII","Book Twelve: 1812 · Chapter XIV","Book Twelve: 1812 · Chapter XV","Book Twelve: 1812 · Chapter XVI","Book Thirteen: 1812 · Chapter I","Book Thirteen: 1812 · Chapter II","Book Thirteen: 1812 · Chapter III","Book Thirteen: 1812 · Chapter IV","Book Thirteen: 1812 · Chapter V","Book Thirteen: 1812 · Chapter VI","Book Thirteen: 1812 · Chapter VII","Book Thirteen: 1812 · Chapter VIII","Book Thirteen: 1812 · Chapter IX","Book Thirteen: 1812 · Chapter X","Book Thirteen: 1812 · Chapter XI","Book Thirteen: 1812 · Chapter XII","Book Thirteen: 1812 · Chapter XIII","Book Thirteen: 1812 · Chapter XIV","Book Thirteen: 1812 · Chapter XV","Book Thirteen: 1812 · Chapter XVI","Book Thirteen: 1812 · Chapter XVII","Book Thirteen: 1812 · Chapter XVIII","Book Thirteen: 1812 · Chapter XIX","Book Fourteen: 1812 · Chapter I","Book Fourteen: 1812 · Chapter II","Book Fourteen: 1812 · Chapter III","Book Fourteen: 1812 · Chapter IV","Book Fourteen: 1812 · Chapter V","Book Fourteen: 1812 · Chapter VI","Book Fourteen: 1812 · Chapter VII","Book Fourteen: 1812 · Chapter VIII","Book Fourteen: 1812 · Chapter IX","Book Fourteen: 1812 · Chapter X","Book Fourteen: 1812 · Chapter XI","Book Fourteen: 1812 · Chapter XII","Book Fourteen: 1812 · Chapter XIII","Book Fourteen: 1812 · Chapter XIV","Book Fourteen: 1812 · Chapter XV","Book Fourteen: 1812 · Chapter XVI","Book Fourteen: 1812 · Chapter XVII","Book Fourteen: 1812 · Chapter XVIII","Book Fourteen: 1812 · Chapter XIX","Book Fifteen: 1812 - 13 · Chapter I","Book Fifteen: 1812 - 13 · Chapter II","Book Fifteen: 1812 - 13 · Chapter III","Book Fifteen: 1812 - 13 · Chapter IV","Book Fifteen: 1812 - 13 · Chapter V","Book Fifteen: 1812 - 13 · Chapter VI","Book Fifteen: 1812 - 13 · Chapter VII","Book Fifteen: 1812 - 13 · Chapter VIII","Book Fifteen: 1812 - 13 · Chapter IX","Book Fifteen: 1812 - 13 · Chapter X","Book Fifteen: 1812 - 13 · Chapter XI","Book Fifteen: 1812 - 13 · Chapter XII","Book Fifteen: 1812 - 13 · Chapter XIII","Book Fifteen: 1812 - 13 · Chapter XIV","Book Fifteen: 1812 - 13 · Chapter XV","Book Fifteen: 1812 - 13 · Chapter XVI","Book Fifteen: 1812 - 13 · Chapter XVII","Book Fifteen: 1812 - 13 · Chapter XVIII","Book Fifteen: 1812 - 13 · Chapter XIX","Book Fifteen: 1812 - 13 · Chapter XX","First Epilogue: 1813 - 20 · Chapter I","First Epilogue: 1813 - 20 · Chapter II","First Epilogue: 1813 - 20 · Chapter III","First Epilogue: 1813 - 20 · Chapter IV","First Epilogue: 1813 - 20 · Chapter V","First Epilogue: 1813 - 20 · Chapter VI","First Epilogue: 1813 - 20 · Chapter VII","First Epilogue: 1813 - 20 · Chapter VIII","First Epilogue: 1813 - 20 · Chapter IX","First Epilogue: 1813 - 20 · Chapter X","First Epilogue: 1813 - 20 · Chapter XI","First Epilogue: 1813 - 20 · Chapter XII","First Epilogue: 1813 - 20 · Chapter XIII","First Epilogue: 1813 - 20 · Chapter XIV","First Epilogue: 1813 - 20 · Chapter XV","First Epilogue: 1813 - 20 · Chapter XVI","Second Epilogue · Chapter I","Second Epilogue · Chapter II","Second Epilogue · Chapter III","Second Epilogue · Chapter IV","Second Epilogue · Chapter V","Second Epilogue · Chapter VI","Second Epilogue · Chapter VII","Second Epilogue · Chapter VIII","Second Epilogue · Chapter IX","Second Epilogue · Chapter X","Second Epilogue · Chapter XI","Second Epilogue · Chapter XII"],"aliases":["war and peace","war peace","leo tolstoy"],"edition":"war-peace","editionAbbrev":"MAUDE","rank":10,"groupOrder":4},{"id":"dead-souls","name":"Dead Souls","abbr":"Dead Souls","chapters":17,"group":"Public-domain classics","author":"Nikolai Gogol","written":"1842","chapterTitles":["Introduction","Author’s Preface To The First Portion Of This Work","Part I · Chapter I","Part I · Chapter II","Part I · Chapter III","Part I · Chapter IV","Part I · Chapter V","Part I · Chapter VI","Part I · Chapter VII","Part I · Chapter VIII","Part I · Chapter IX","Part I · Chapter X","Part I · Chapter XI","Part II · Chapter I","Part II · Chapter II","Part II · Chapter III","Part II · Chapter IV"],"aliases":["dead souls","dead souls","nikolai gogol"],"edition":"dead-souls","editionAbbrev":"HOGARTH","rank":11,"groupOrder":4},{"id":"fathers-sons","name":"Fathers and Sons","abbr":"Fathers and Sons","chapters":28,"group":"Public-domain classics","author":"Ivan Turgenev","written":"1862","chapterTitles":["I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII","XIII","XIV","XV","XVI","XVII","XVIII","XIX","XX","XXI","XXII","XXIII","XXIV","XXV","XXVI","XXVII","XXVIII"],"aliases":["fathers and sons","fathers sons","ivan turgenev"],"edition":"fathers-sons","editionAbbrev":"HOGARTH","rank":12,"groupOrder":4},{"id":"queen-spades","name":"The Queen of Spades","abbr":"The Queen of Spades","chapters":1,"group":"Public-domain classics","author":"Alexander Pushkin","written":"1834","chapterTitles":["The Queen of Spades"],"aliases":["the queen of spades","queen spades","alexander pushkin"],"edition":"queen-spades","editionAbbrev":"TWITCHELL","rank":13,"groupOrder":4},{"id":"around-world","name":"Around the World in Eighty Days","abbr":"Around the World in Eighty Days","chapters":37,"group":"Public-domain classics","author":"Jules Verne","written":"1872","chapterTitles":["Chapter I. In Which Phileas Fogg And Passepartout Accept Each Other, The One As Master, The Other As Man","Chapter II. In Which Passepartout Is Convinced That He Has At Last Found His Ideal","Chapter III. In Which A Conversation Takes Place Which Seems Likely To Cost Phileas Fogg Dear","Chapter IV. In Which Phileas Fogg Astounds Passepartout, His Servant","Chapter V. In Which A New Species Of Funds, Unknown To The Moneyed Men, Appears On ’Change","Chapter VI. In Which Fix, The Detective, Betrays A Very Natural Impatience","Chapter VII. Which Once More Demonstrates The Uselessness Of Passports As Aids To Detectives","Chapter VIII. In Which Passepartout Talks Rather More, Perhaps, Than Is Prudent","Chapter IX. In Which The Red Sea And The Indian Ocean Prove Propitious To The Designs Of Phileas Fogg","Chapter X. In Which Passepartout Is Only Too Glad To Get Off With The Loss Of His Shoes","Chapter XI. In Which Phileas Fogg Secures A Curious Means Of Conveyance At A Fabulous Price","Chapter XII. In Which Phileas Fogg And His Companions Venture Across The Indian Forests, And What Ensued","Chapter XIII. In Which Passepartout Receives A New Proof That Fortune Favors The Brave","Chapter XIV. In Which Phileas Fogg Descends The Whole Length Of The Beautiful Valley Of The Ganges Without Ever Thinking Of Seeing It","Chapter XV. In Which The Bag Of Banknotes Disgorges Some Thousands Of Pounds More","Chapter XVI. In Which Fix Does Not Seem To Understand In The Least What Is Said To Him","Chapter XVII. Showing What Happened On The Voyage From Singapore To Hong Kong","Chapter XVIII. In Which Phileas Fogg, Passepartout, And Fix Go Each About His Business","Chapter XIX. In Which Passepartout Takes A Too Great Interest In His Master, And What Comes Of It","Chapter XX. In Which Fix Comes Face To Face With Phileas Fogg","Chapter XXI. In Which The Master Of The “Tankadere” Runs Great Risk Of Losing A Reward Of Two Hundred Pounds","Chapter XXII. In Which Passepartout Finds Out That, Even At The Antipodes, It Is Convenient To Have Some Money In One’s Pocket","Chapter XXIII. In Which Passepartout’s Nose Becomes Outrageously Long","Chapter XXIV. During Which Mr. Fogg And Party Cross The Pacific Ocean","Chapter XXV. In Which A Slight Glimpse Is Had Of San Francisco","Chapter XXVI. In Which Phileas Fogg And Party Travel By The Pacific Railroad","Chapter XXVII. In Which Passepartout Undergoes, At A Speed Of Twenty Miles An Hour, A Course Of Mormon History","Chapter XXVIII. In Which Passepartout Does Not Succeed In Making Anybody Listen To Reason","Chapter XXIX. In Which Certain Incidents Are Narrated Which Are Only To Be Met With On American Railroads","Chapter XXX. In Which Phileas Fogg Simply Does His Duty","Chapter XXXI. In Which Fix, The Detective, Considerably Furthers The Interests Of Phileas Fogg","Chapter XXXII. In Which Phileas Fogg Engages In A Direct Struggle With Bad Fortune","Chapter XXXIII. In Which Phileas Fogg Shows Himself Equal To The Occasion","Chapter XXXIV. In Which Phileas Fogg At Last Reaches London","Chapter XXXV. In Which Phileas Fogg Does Not Have To Repeat His Orders To Passepartout Twice","Chapter XXXVI. In Which Phileas Fogg’s Name Is Once More At A Premium On ’Change","Chapter XXXVII. In Which It Is Shown That Phileas Fogg Gained Nothing By His Tour Around The World, Unless It Were Happiness"],"aliases":["around the world in eighty days","around world","jules verne"],"edition":"around-world","editionAbbrev":"TOWLE","rank":14,"groupOrder":4},{"id":"great-expectations","name":"Great Expectations","abbr":"Great Expectations","chapters":59,"group":"Public-domain classics","author":"Charles Dickens","written":"1861","chapterTitles":["Chapter I","Chapter II","Chapter III","Chapter IV","Chapter V","Chapter VI","Chapter VII","Chapter VIII","Chapter IX","Chapter X","Chapter XI","Chapter XII","Chapter XIII","Chapter XIV","Chapter XV","Chapter XVI","Chapter XVII","Chapter XVIII","Chapter XIX","Chapter XX","Chapter XXI","Chapter XXII","Chapter XXIII","Chapter XXIV","Chapter XXV","Chapter XXVI","Chapter XXVII","Chapter XXVIII","Chapter XXIX","Chapter XXX","Chapter XXXI","Chapter XXXII","Chapter XXXIII","Chapter XXXIV","Chapter XXXV","Chapter XXXVI","Chapter XXXVII","Chapter XXXVIII","Chapter XXXIX","Chapter XL","Chapter XLI","Chapter XLII","Chapter XLIII","Chapter XLIV","Chapter XLV","Chapter XLVI","Chapter XLVII","Chapter XLVIII","Chapter XLIX","Chapter L","Chapter LI","Chapter LII","Chapter LIII","Chapter LIV","Chapter LV","Chapter LVI","Chapter LVII","Chapter LVIII","Chapter LIX"],"aliases":["great expectations","great expectations","charles dickens"],"edition":"great-expectations","editionAbbrev":"EN","rank":15,"groupOrder":4},{"id":"christmas-carol","name":"A Christmas Carol","abbr":"A Christmas Carol","chapters":6,"group":"Public-domain classics","author":"Charles Dickens","written":"1843","chapterTitles":["Preface","Stave One","Stave Two","Stave Three","Stave Four","Stave Five"],"aliases":["a christmas carol","christmas carol","charles dickens"],"edition":"christmas-carol","editionAbbrev":"EN","rank":16,"groupOrder":4},{"id":"sherlock-holmes","name":"The Adventures of Sherlock Holmes","abbr":"The Adventures of Sherlock Holmes","chapters":12,"group":"Public-domain classics","author":"Arthur Conan Doyle","written":"1892","chapterTitles":["I. A Scandal in Bohemia","II. The Red-Headed League","III. A Case of Identity","IV. The Boscombe Valley Mystery","V. The Five Orange Pips","VI. The Man with the Twisted Lip","VII. The Adventure of the Blue Carbuncle","VIII. The Adventure of the Speckled Band","IX. The Adventure of the Engineer’S Thumb","X. The Adventure of the Noble Bachelor","XI. The Adventure of the Beryl Coronet","XII. The Adventure of the Copper Beeches"],"aliases":["the adventures of sherlock holmes","sherlock holmes","arthur conan doyle"],"edition":"sherlock-holmes","editionAbbrev":"EN","rank":17,"groupOrder":4},{"id":"time-machine","name":"The Time Machine","abbr":"The Time Machine","chapters":17,"group":"Public-domain classics","author":"H. G. Wells","written":"1895","chapterTitles":["I. Introduction","II. The Machine","III. The Time Traveller Returns","IV. Time Travelling","V. In the Golden Age","VI. The Sunset of Mankind","VII. A Sudden Shock","VIII. Explanation","IX. The Morlocks","X. When Night Came","XI. The Palace of Green Porcelain","XII. In the Darkness","XIII. The Trap of the White Sphinx","XIV. The Further Vision","XV. The Time Traveller’s Return","XVI. After the Story","Epilogue"],"aliases":["the time machine","time machine","h. g. wells"],"edition":"time-machine","editionAbbrev":"EN","rank":18,"groupOrder":4},{"id":"war-worlds","name":"The War of the Worlds","abbr":"The War of the Worlds","chapters":27,"group":"Public-domain classics","author":"H. G. Wells","written":"1898","chapterTitles":["Book One The Coming Of The Martians · I. The Eve Of The War.","Book One The Coming Of The Martians · II. The Falling Star.","Book One The Coming Of The Martians · III. On Horsell Common.","Book One The Coming Of The Martians · IV. The Cylinder Opens.","Book One The Coming Of The Martians · V. The Heat-Ray.","Book One The Coming Of The Martians · VI. The Heat-Ray In The Chobham Road.","Book One The Coming Of The Martians · VII. How I Reached Home.","Book One The Coming Of The Martians · VIII. Friday Night.","Book One The Coming Of The Martians · IX. The Fighting Begins.","Book One The Coming Of The Martians · X. In The Storm.","Book One The Coming Of The Martians · XI. At The Window.","Book One The Coming Of The Martians · XII. What I Saw Of The Destruction Of Weybridge And Shepperton.","Book One The Coming Of The Martians · XIII. How I Fell In With The Curate.","Book One The Coming Of The Martians · XIV. In London.","Book One The Coming Of The Martians · XV. What Had Happened In Surrey.","Book One The Coming Of The Martians · XVI. The Exodus From London.","Book One The Coming Of The Martians · XVII. The “Thunder Child”.","Book Two The Earth Under The Martians. · I. Under Foot.","Book Two The Earth Under The Martians. · II. What We Saw From The Ruined House.","Book Two The Earth Under The Martians. · III. The Days Of Imprisonment.","Book Two The Earth Under The Martians. · IV. The Death Of The Curate.","Book Two The Earth Under The Martians. · V. The Stillness.","Book Two The Earth Under The Martians. · VI. The Work Of Fifteen Days.","Book Two The Earth Under The Martians. · VII. The Man On Putney Hill.","Book Two The Earth Under The Martians. · VIII. Dead London.","Book Two The Earth Under The Martians. · IX. Wreckage.","Book Two The Earth Under The Martians. · X. The Epilogue."],"aliases":["the war of the worlds","war worlds","h. g. wells"],"edition":"war-worlds","editionAbbrev":"EN","rank":19,"groupOrder":4},{"id":"paradise-regained","name":"Paradise Regained","abbr":"Paradise Regained","chapters":4,"group":"Public-domain classics","author":"John Milton","written":"1671","chapterTitles":["The First Book","The Second Book","The Third Book","The Fourth Book"],"aliases":["paradise regained","paradise regained","john milton"],"edition":"paradise-regained","editionAbbrev":"EN","rank":20,"groupOrder":4},{"id":"bhagavad-gita","name":"The Song Celestial — Bhagavad-Gita","abbr":"The Song Celestial — Bhagavad-Gita","chapters":19,"group":"Public-domain classics","author":"Vyasa","written":"c. 2nd century BCE","chapterTitles":["Preface","Chapter I","Chapter II","Chapter III","Chapter IV","Chapter V","Chapter VI","Chapter VII","Chapter VIII","Chapter IX","Chapter X","Chapter XI","Chapter XII","Chapter XIII","Chapter XIV","Chapter XV","Chapter XVI","Chapter XVII","Chapter XVIII"],"aliases":["the song celestial — bhagavad-gita","bhagavad gita","vyasa"],"edition":"bhagavad-gita","editionAbbrev":"ARNOLD","rank":21,"groupOrder":4},{"id":"bushido","name":"Bushido: The Soul of Japan","abbr":"Bushido: The Soul of Japan","chapters":19,"group":"Public-domain classics","author":"Inazo Nitobe","written":"1900","chapterTitles":["Preface","Preface To The Tenth And Revised Edition","Bushido As An Ethical System","Sources Of Bushido","Rectitude Or Justice","Courage, The Spirit Of Daring And Bearing","Benevolence, The Feeling Of Distress","Politeness","Veracity Or Truthfulness","Honor","The Duty Of Loyalty","Education And Training Of A Samurai","Self-Control","The Institutions Of Suicide And Redress","The Sword The Soul Of The Samurai","The Training And Position Of Woman","The Influence Of Bushido","Is Bushido Still Alive?","The Future Of Bushido"],"aliases":["bushido: the soul of japan","bushido","inazo nitobe"],"edition":"bushido","editionAbbrev":"EN","rank":22,"groupOrder":4},{"id":"divine-comedy","name":"The Divine Comedy","abbr":"The Divine Comedy","chapters":103,"group":"Public-domain classics","author":"Dante Alighieri","written":"1308–1320","chapterTitles":["Inferno · Preface","Inferno · Canto I","Inferno · Canto II","Inferno · Canto III","Inferno · Canto IV","Inferno · Canto V","Inferno · Canto VI","Inferno · Canto VII","Inferno · Canto VIII","Inferno · Canto IX","Inferno · Canto X","Inferno · Canto XI","Inferno · Canto XII","Inferno · Canto XIII","Inferno · Canto XIV","Inferno · Canto XV","Inferno · Canto XVI","Inferno · Canto XVII","Inferno · Canto XVIII","Inferno · Canto XIX","Inferno · Canto XX","Inferno · Canto XXI","Inferno · Canto XXII","Inferno · Canto XXIII","Inferno · Canto XXIV","Inferno · Canto XXV","Inferno · Canto XXVI","Inferno · Canto XXVII","Inferno · Canto XXVIII","Inferno · Canto XXIX","Inferno · Canto XXX","Inferno · Canto XXXI","Inferno · Canto XXXII","Inferno · Canto XXXIII","Inferno · Canto XXXIV","Purgatorio · Preface","Purgatorio · Canto I","Purgatorio · Canto II","Purgatorio · Canto III","Purgatorio · Canto IV","Purgatorio · Canto V","Purgatorio · Canto VI","Purgatorio · Canto VII","Purgatorio · Canto VIII","Purgatorio · Canto IX","Purgatorio · Canto X","Purgatorio · Canto XI","Purgatorio · Canto XII","Purgatorio · Canto XIII","Purgatorio · Canto XIV","Purgatorio · Canto XV","Purgatorio · Canto XVI","Purgatorio · Canto XVII","Purgatorio · Canto XVIII","Purgatorio · Canto XIX","Purgatorio · Canto XX","Purgatorio · Canto XXI","Purgatorio · Canto XXII","Purgatorio · Canto XXIII","Purgatorio · Canto XXIV","Purgatorio · Canto XXV","Purgatorio · Canto XXVI","Purgatorio · Canto XXVII","Purgatorio · Canto XXVIII","Purgatorio · Canto XXIX","Purgatorio · Canto XXX","Purgatorio · Canto XXXI","Purgatorio · Canto XXXII","Purgatorio · Canto XXXIII","Paradiso · Preface","Paradiso · Canto I","Paradiso · Canto II","Paradiso · Canto III","Paradiso · Canto IV","Paradiso · Canto V","Paradiso · Canto VI","Paradiso · Canto VII","Paradiso · Canto VIII","Paradiso · Canto IX","Paradiso · Canto X","Paradiso · Canto XI","Paradiso · Canto XII","Paradiso · Canto XIII","Paradiso · Canto XIV","Paradiso · Canto XV","Paradiso · Canto XVI","Paradiso · Canto XVII","Paradiso · Canto XVIII","Paradiso · Canto XIX","Paradiso · Canto XX","Paradiso · Canto XXI","Paradiso · Canto XXII","Paradiso · Canto XXIII","Paradiso · Canto XXIV","Paradiso · Canto XXV","Paradiso · Canto XXVI","Paradiso · Canto XXVII","Paradiso · Canto XXVIII","Paradiso · Canto XXIX","Paradiso · Canto XXX","Paradiso · Canto XXXI","Paradiso · Canto XXXII","Paradiso · Canto XXXIII"],"aliases":["the divine comedy","divine comedy","dante alighieri"],"edition":"divine-comedy","editionAbbrev":"LONGFELLOW","rank":23,"groupOrder":4},{"id":"moby-dick","name":"Moby-Dick","abbr":"Moby-Dick","chapters":139,"group":"Public-domain classics","author":"Herman Melville","written":"1851","chapterTitles":["Dedication","Etymology","Extracts","I: Loomings","II: The Carpetbag","III: The Spouter-Inn","IV: The Counterpane","V: Breakfast","VI: The Street","VII: The Chapel","VIII: The Pulpit","IX: The Sermon","X: A Bosom Friend","XI: Nightgown","XII: Biographical","XIII: Wheelbarrow","XIV: Nantucket","XV: Chowder","XVI: The Ship","XVII: The Ramadan","XVIII: His Mark","XIX: The Prophet","XX: All Astir","XXI: Going Aboard","XXII: Merry Christmas","XXIII: The Lee Shore","XXIV: The Advocate","XXV: Postscript","XXVI: Knights and Squires","XXVII: Knights and Squires","XXVIII: Ahab","XXIX: Enter Ahab; To Him, Stubb","XXX: The Pipe","XXXI: Queen Mab","XXXII: Cetology","XXXIII: The Specksnyder","XXXIV: The Cabin-Table","XXXV: The Masthead","XXXVI: The Quarterdeck","XXXVII: Sunset","XXXVIII: Dusk","XXXIX: First Night-Watch","XL: Midnight, Forecastle","XLI: Moby Dick","XLII: The Whiteness of the Whale","XLIII: Hark!","XLIV: The Chart","XLV: The Affidavit","XLVI: Surmises","XLVII: The Mat-Maker","XLVIII: The First Lowering","XLIX: The Hyena","L: Ahab’s Boat and Crew. Fedallah","LI: The Spirit-Spout","LII: The Albatross","LIII: The Gam","LIV: The Town-Ho’s Story","LV: Of the Monstrous Pictures of Whales","LVI: Of the Less Erroneous Pictures of Whales, and the True Pictures of Whaling Scenes","LVII: Of Whales in Paint; in Teeth; in Wood; in Sheet-Iron; in Stone; in Mountains; in Stars","LVIII: Brit","LIX: Squid","LX: The Line","LXI: Stubb Kills a Whale","LXII: The Dart","LXIII: The Crotch","LXIV: Stubb’s Supper","LXV: The Whale as a Dish","LXVI: The Shark Massacre","LXVII: Cutting In","LXVIII: The Blanket","LXIX: The Funeral","LXX: The Sphynx","LXXI: The Jeroboam’s Story","LXXII: The Monkey-Rope","LXXIII: Stubb and Flask Kill a Right Whale; and Then Have a Talk Over Him","LXXIV: The Sperm Whale’s Head—Contrasted View","LXXV: The Right Whale’s Head—Contrasted View","LXXVI: The Battering-Ram","LXXVII: The Great Heidelburgh Tun","LXXVIII: Cistern and Buckets","LXXIX: The Prairie","LXXX: The Nut","LXXXI: The Pequod Meets the Virgin","LXXXII: The Honor and Glory of Whaling","LXXXIII: Jonah Historically Regarded","LXXXIV: Pitchpoling","LXXXV: The Fountain","LXXXVI: The Tail","LXXXVII: The Grand Armada","LXXXVIII: Schools and Schoolmasters","LXXXIX: Fast-Fish and Loose-Fish","XC: Heads or Tails","XCI: The Pequod Meets the Rose-Bud","XCII: Ambergris","XCIII: The Castaway","XCIV: A Squeeze of the Hand","XCV: The Cassock","XCVI: The Try-Works","XCVII: The Lamp","XCVIII: Stowing Down and Clearing Up","XCIX: The Doubloon","C: Leg and Arm","CI: The Decanter","CII: A Bower in the Arsacides","CIII: Measurement of the Whale’s Skeleton","CIV: The Fossil Whale","CV: Does the Whale’s Magnitude Diminish?—Will He Perish?","CVI: Ahab’s Leg","CVII: The Carpenter","CVIII: Ahab and the Carpenter","CIX: Ahab and Starbuck in the Cabin","CX: Queequeg in His Coffin","CXI: The Pacific","CXII: The Blacksmith","CXIII: The Forge","CXIV: The Gilder","CXV: The Pequod Meets the Bachelor","CXVI: The Dying Whale","CXVII: The Whale Watch","CXVIII: The Quadrant","CXIX: The Candles","CXX: The Deck Towards the End of the First Night Watch","CXXI: Midnight.—The Forecastle Bulwarks","CXXII: Midnight Aloft.—Thunder and Lightning","CXXIII: The Musket","CXXIV: The Needle","CXXV: The Log and Line","CXXVI: The Life-Buoy","CXXVII: The Deck","CXXVIII: The Pequod Meets the Rachel","CXXIX: The Cabin","CXXX: The Hat","CXXXI: The Pequod Meets the Delight","CXXXII: The Symphony","CXXXIII: The Chase—First Day","CXXXIV: The Chase—Second Day","CXXXV: The Chase—Third Day","Epilogue"],"aliases":["moby-dick","moby dick","herman melville"],"edition":"moby-dick","editionAbbrev":"EN","rank":24,"groupOrder":4},{"id":"pride-prejudice","name":"Pride and Prejudice","abbr":"Pride and Prejudice","chapters":61,"group":"Public-domain classics","author":"Jane Austen","written":"1813","chapterTitles":["I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII","XIII","XIV","XV","XVI","XVII","XVIII","XIX","XX","XXI","XXII","XXIII","XXIV","XXV","XXVI","XXVII","XXVIII","XXIX","XXX","XXXI","XXXII","XXXIII","XXXIV","XXXV","XXXVI","XXXVII","XXXVIII","XXXIX","XL","XLI","XLII","XLIII","XLIV","XLV","XLVI","XLVII","XLVIII","XLIX","L","LI","LII","LIII","LIV","LV","LVI","LVII","LVIII","LIX","LX","LXI"],"aliases":["pride and prejudice","pride prejudice","jane austen"],"edition":"pride-prejudice","editionAbbrev":"EN","rank":25,"groupOrder":4},{"id":"jane-eyre","name":"Jane Eyre","abbr":"Jane Eyre","chapters":40,"group":"Public-domain classics","author":"Charlotte Brontë","written":"1847","chapterTitles":["Preface","Note to the Third Edition","I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII","XIII","XIV","XV","XVI","XVII","XVIII","XIX","XX","XXI","XXII","XXIII","XXIV","XXV","XXVI","XXVII","XXVIII","XXIX","XXX","XXXI","XXXII","XXXIII","XXXIV","XXXV","XXXVI","XXXVII","XXXVIII: Conclusion"],"aliases":["jane eyre","jane eyre","charlotte brontë"],"edition":"jane-eyre","editionAbbrev":"EN","rank":26,"groupOrder":4},{"id":"wuthering-heights","name":"Wuthering Heights","abbr":"Wuthering Heights","chapters":34,"group":"Public-domain classics","author":"Emily Brontë","written":"1847","chapterTitles":["I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII","XIII","XIV","XV","XVI","XVII","XVIII","XIX","XX","XXI","XXII","XXIII","XXIV","XXV","XXVI","XXVII","XXVIII","XXIX","XXX","XXXI","XXXII","XXXIII","XXXIV"],"aliases":["wuthering heights","wuthering heights","emily brontë"],"edition":"wuthering-heights","editionAbbrev":"EN","rank":27,"groupOrder":4},{"id":"the-iliad","name":"The Iliad","abbr":"The Iliad","chapters":25,"group":"Public-domain classics","author":"Homer","written":"c. 8th century BCE","chapterTitles":["Preface","Book I: The Contention of Achilles and Agamemnon","Book II: The Trial of the Army, and Catalogue of the Forces","Book III: Single Combat of Menelaus and Paris","Book IV: The Breaking of the Truce, and the First Battle","Book V: The Exploits of Diomed","Book VI: Interviews Between Glaucus and Diomed, and Hector and Andromache","Book VII: The Combat of Hector and Ajax","Book VIII: The Second Battle","Book IX: The Embassy to Achilles","Book X: The Night-Adventure of Diomed and Ulysses","Book XI: The Third Battle, and Exploits of Agamemnon","Book XII: The Battle at the Grecian Wall","Book XIII: The Continuation of the Fourth Battle","Book XIV: The Fraud Practised on Jupiter by Juno","Book XV: The Fifth Battle at the Ships","Book XVI: The Sixth Battle—Death of Patroclus","Book XVII: The Seventh Battle","Book XVIII: The Grief of Achilles for the Death of Patroclus","Book XIX: The Reconciliation of Achilles and Agamemnon","Book XX: The Battle of the Gods","Book XXI: The Battle in the River Scamander","Book XXII: The Death of Hector","Book XXIII: The Funeral of Patroclus","Book XXIV: The Body of Hector Recovered"],"aliases":["the iliad","the iliad","homer"],"edition":"the-iliad","editionAbbrev":"BRYANT","rank":28,"groupOrder":4},{"id":"decameron","name":"The Decameron","abbr":"The Decameron","chapters":102,"group":"Public-domain classics","author":"Giovanni Boccaccio","written":"1348–1353","chapterTitles":["Proem","Day the First · The First Story","Day the First · The Second Story","Day the First · The Third Story","Day the First · The Fourth Story","Day the First · The Fifth Story","Day the First · The Sixth Story","Day the First · The Seventh Story","Day the First · The Eighth Story","Day the First · The Ninth Story","Day the First · The Tenth Story","Day the Second · The First Story","Day the Second · The Second Story","Day the Second · The Third Story","Day the Second · The Fourth Story","Day the Second · The Fifth Story","Day the Second · The Sixth Story","Day the Second · The Seventh Story","Day the Second · The Eighth Story","Day the Second · The Ninth Story","Day the Second · The Tenth Story","Day the Third · The First Story","Day the Third · The Second Story","Day the Third · The Third Story","Day the Third · The Fourth Story","Day the Third · The Fifth Story","Day the Third · The Sixth Story","Day the Third · The Seventh Story","Day the Third · The Eighth Story","Day the Third · The Ninth Story","Day the Third · The Tenth Story","Day the Fourth · The First Story","Day the Fourth · The Second Story","Day the Fourth · The Third Story","Day the Fourth · The Fourth Story","Day the Fourth · The Fifth Story","Day the Fourth · The Sixth Story","Day the Fourth · The Seventh Story","Day the Fourth · The Eighth Story","Day the Fourth · The Ninth Story","Day the Fourth · The Tenth Story","Day the Fifth · The First Story","Day the Fifth · The Second Story","Day the Fifth · The Third Story","Day the Fifth · The Fourth Story","Day the Fifth · The Fifth Story","Day the Fifth · The Sixth Story","Day the Fifth · The Seventh Story","Day the Fifth · The Eighth Story","Day the Fifth · The Ninth Story","Day the Fifth · The Tenth Story","Day the Sixth · The First Story","Day the Sixth · The Second Story","Day the Sixth · The Third Story","Day the Sixth · The Fourth Story","Day the Sixth · The Fifth Story","Day the Sixth · The Sixth Story","Day the Sixth · The Seventh Story","Day the Sixth · The Eighth Story","Day the Sixth · The Ninth Story","Day the Sixth · The Tenth Story","Day the Seventh · The First Story","Day the Seventh · The Second Story","Day the Seventh · The Third Story","Day the Seventh · The Fourth Story","Day the Seventh · The Fifth Story","Day the Seventh · The Sixth Story","Day the Seventh · The Seventh Story","Day the Seventh · The Eighth Story","Day the Seventh · The Ninth Story","Day the Seventh · The Tenth Story","Day the Eighth · The First Story","Day the Eighth · The Second Story","Day the Eighth · The Third Story","Day the Eighth · The Fourth Story","Day the Eighth · The Fifth Story","Day the Eighth · The Sixth Story","Day the Eighth · The Seventh Story","Day the Eighth · The Eighth Story","Day the Eighth · The Ninth Story","Day the Eighth · The Tenth Story","Day the Ninth · The First Story","Day the Ninth · The Second Story","Day the Ninth · The Third Story","Day the Ninth · The Fourth Story","Day the Ninth · The Fifth Story","Day the Ninth · The Sixth Story","Day the Ninth · The Seventh Story","Day the Ninth · The Eighth Story","Day the Ninth · The Ninth Story","Day the Ninth · The Tenth Story","Day the Tenth · The First Story","Day the Tenth · The Second Story","Day the Tenth · The Third Story","Day the Tenth · The Fourth Story","Day the Tenth · The Fifth Story","Day the Tenth · The Sixth Story","Day the Tenth · The Seventh Story","Day the Tenth · The Eighth Story","Day the Tenth · The Ninth Story","Day the Tenth · The Tenth Story","Conclusion of the Author"],"aliases":["the decameron","decameron","giovanni boccaccio"],"edition":"decameron","editionAbbrev":"PAYNE","rank":29,"groupOrder":4},{"id":"paradise-lost","name":"Paradise Lost","abbr":"Paradise Lost","chapters":10,"group":"Public-domain classics","author":"John Milton","written":"1667–1674","chapterTitles":["Book I","Book II","Book III","Book IV","Book V","Book VI","Book VII","Book VIII","Book IX","Book X"],"aliases":["paradise lost","paradise lost","john milton"],"edition":"paradise-lost","editionAbbrev":"EN","rank":30,"groupOrder":4},{"id":"aeneid","name":"The Aeneid","abbr":"The Aeneid","chapters":12,"group":"Public-domain classics","author":"Virgil","written":"29–19 BCE","chapterTitles":["BOOK I","BOOK II","BOOK III","BOOK IV","BOOK V","BOOK VI","BOOK VII","BOOK VIII","BOOK IX","BOOK X","BOOK XI","BOOK XII"],"aliases":["the aeneid","aeneid","virgil"],"edition":"aeneid","editionAbbrev":"DRYDEN","rank":31,"groupOrder":4},{"id":"odyssey","name":"The Odyssey","abbr":"The Odyssey","chapters":26,"group":"Public-domain classics","author":"Homer","written":"c. 8th century BCE","chapterTitles":["Preface To First Edition","Preface To Second Edition","Book I","Book II","Book III","Book IV","Book V","Book VI","Book VII","Book VIII","Book IX","Book X","Book XI","Book XII","Book XIII","Book XIV","Book XV","Book XVI","Book XVII","Book XVIII","Book XIX","Book XX","Book XXI","Book XXII","Book XXIII","Book XXIV"],"aliases":["the odyssey","odyssey","homer"],"edition":"odyssey","editionAbbrev":"BUTLER","rank":32,"groupOrder":4},{"id":"emma","name":"Emma","abbr":"Emma","chapters":55,"group":"Public-domain classics","author":"Jane Austen","written":"1815","chapterTitles":["Chapter I","Chapter II","Chapter III","Chapter IV","Chapter V","Chapter VI","Chapter VII","Chapter VIII","Chapter IX","Chapter X","Chapter XI","Chapter XII","Chapter XIII","Chapter XIV","Chapter XV","Chapter XVI","Chapter XVII","Chapter XVIII","Chapter I","Chapter II","Chapter III","Chapter IV","Chapter V","Chapter VI","Chapter VII","Chapter VIII","Chapter IX","Chapter X","Chapter XI","Chapter XII","Chapter XIII","Chapter XIV","Chapter XV","Chapter XVI","Chapter XVII","Chapter XVIII","Chapter I","Chapter II","Chapter III","Chapter IV","Chapter V","Chapter VI","Chapter VII","Chapter VIII","Chapter IX","Chapter X","Chapter XI","Chapter XII","Chapter XIII","Chapter XIV","Chapter XV","Chapter XVI","Chapter XVII","Chapter XVIII","Chapter XIX"],"aliases":["emma","emma","jane austen"],"edition":"emma","editionAbbrev":"EN","rank":33,"groupOrder":4},{"id":"little-women","name":"Little Women","abbr":"Little Women","chapters":47,"group":"Public-domain classics","author":"Louisa May Alcott","written":"1868","chapterTitles":["Chapter One · Playing Pilgrims","Chapter Two · A Merry Christmas","Chapter Three · The Laurence Boy","Chapter Four · Burdens","Chapter Five · Being Neighborly","Chapter Six · Beth Finds The Palace Beautiful","Chapter Seven · Amy’s Valley Of Humiliation","Chapter Eight · Jo Meets Apollyon","Chapter Nine · Meg Goes To Vanity Fair","Chapter Ten · The P.C. And P.O.","Chapter Eleven · Experiments","Chapter Twelve · Camp Laurence","Chapter Thirteen · Castles In The Air","Chapter Fourteen · Secrets","Chapter Fifteen · A Telegram","Chapter Sixteen · Letters","Chapter Seventeen · Little Faithful","Chapter Eighteen · Dark Days","Chapter Nineteen · Amy’s Will","Chapter Twenty · Confidential","Chapter Twenty-One · Laurie Makes Mischief, And Jo Makes Peace","Chapter Twenty-Two · Pleasant Meadows","Chapter Twenty-Three · Aunt March Settles The Question","Chapter Twenty-Four · Gossip","Chapter Twenty-Five · The First Wedding","Chapter Twenty-Six · Artistic Attempts","Chapter Twenty-Seven · Literary Lessons","Chapter Twenty-Eight · Domestic Experiences","Chapter Twenty-Nine · Calls","Chapter Thirty · Consequences","Chapter Thirty-One · Our Foreign Correspondent","Chapter Thirty-Two · Tender Troubles","Chapter Thirty-Three · Jo’s Journal","Chapter Thirty-Four · Friend","Chapter Thirty-Five · Heartache","Chapter Thirty-Six · Beth’s Secret","Chapter Thirty-Seven · New Impressions","Chapter Thirty-Eight · On The Shelf","Chapter Thirty-Nine · Lazy Laurence","Chapter Forty · The Valley Of The Shadow","Chapter Forty-One · Learning To Forget","Chapter Forty-Two · All Alone","Chapter Forty-Three · Surprises","Chapter Forty-Four · My Lord And Lady","Chapter Forty-Five · Daisy And Demi","Chapter Forty-Six · Under The Umbrella","Chapter Forty-Seven · Harvest Time"],"aliases":["little women","little women","louisa may alcott"],"edition":"little-women","editionAbbrev":"EN","rank":34,"groupOrder":4},{"id":"treasure-island","name":"Treasure Island","abbr":"Treasure Island","chapters":34,"group":"Public-domain classics","author":"Robert Louis Stevenson","written":"1883","chapterTitles":["I · The Old Sea-dog at the “Admiral Benbow”","II · Black Dog Appears and Disappears","III · The Black Spot","IV · The Sea-chest","V · The Last of the Blind Man","VI · The Captain’s Papers","VII · I Go to Bristol","VIII · At the Sign of the Spy-glass","IX · Powder and Arms","X · The Voyage","XI · What I Heard in the Apple-Barrel","XII · Council of War","XIII · How I Began My Shore Adventure","XIV · The First Blow","XV · The Man of the Island","XVI · Narrative Continued by the Doctor: How the Ship Was Abandoned","XVII · Narrative Continued by the Doctor: The Jolly-boat’s Last Trip","XVIII · Narrative Continued by the Doctor: End of the First Day’s Fighting","XIX · Narrative Resumed by Jim Hawkins: The Garrison in the Stockade","XX · Silver’s Embassy","XXI · The Attack","XXII · How I Began My Sea Adventure","XXIII · The Ebb-tide Runs","XXIV · The Cruise of the Coracle","XXV · I Strike the Jolly Roger","XXVI · Israel Hands","XXVII · “Pieces of Eight”","XXVIII · In the Enemy’s Camp","XXIX · The Black Spot Again","XXX · On Parole","XXXI · The Treasure-hunt—Flint’s Pointer","XXXII · The Treasure-hunt—The Voice Among the Trees","XXXIII · The Fall of a Chieftain","XXXIV · And Last"],"aliases":["treasure island","treasure island","robert louis stevenson"],"edition":"treasure-island","editionAbbrev":"EN","rank":35,"groupOrder":4}];
var GROUPS = [{"id":"existential","title":"Existential & modern classics","match":["Existential literature"]},{"id":"ancient","title":"Ancient & religious masterpieces","match":["Ancient & religious"]},{"id":"dark","title":"Dark & psychologically disturbing","match":["Dark literature"]},{"id":"classics","title":"Public-domain classics","match":["Public-domain classics"]}];
var TRANSLATIONS = [{"id":"notes-underground","abbrev":"GARNETT","name":"Notes from Underground","language":"en"},{"id":"ivan-ilyich","abbrev":"MAUDE","name":"The Death of Ivan Ilyich","language":"en"},{"id":"marriage-heaven-hell","abbrev":"BLAKE","name":"The Marriage of Heaven and Hell","language":"en"},{"id":"dream-ridiculous-man","abbrev":"GARNETT","name":"The Dream of a Ridiculous Man","language":"en"},{"id":"enchiridion","abbrev":"LONG","name":"The Enchiridion","language":"en"},{"id":"dark-night-soul","abbrev":"LEWIS","name":"The Dark Night of the Soul","language":"en"},{"id":"metamorphosis","abbrev":"JOHNSTON","name":"The Metamorphosis","language":"en"},{"id":"a-confession","abbrev":"MAUDE","name":"A Confession","language":"en"},{"id":"dorian-gray","abbrev":"EN","name":"The Picture of Dorian Gray","language":"en"},{"id":"the-prophet","abbrev":"EN","name":"The Prophet","language":"en"},{"id":"siddhartha","abbrev":"CHAICHENETS","name":"Siddhartha","language":"en"},{"id":"consolation-philosophy","abbrev":"JAMES","name":"The Consolation of Philosophy","language":"en"},{"id":"king-in-yellow","abbrev":"EN","name":"The King in Yellow","language":"en"},{"id":"grand-inquisitor","abbrev":"GARNETT","name":"The Grand Inquisitor","language":"en"},{"id":"meditations","abbrev":"LONG","name":"Meditations","language":"en"},{"id":"where-love-is-god-is","abbrev":"MAUDE","name":"Where Love Is, God Is","language":"en"},{"id":"spark-neglected","abbrev":"MAUDE","name":"A Spark Neglected Burns the House","language":"en"},{"id":"young-tsar","abbrev":"MAUDE","name":"The Young Tsar","language":"en"},{"id":"too-dear","abbrev":"MAUDE","name":"Too Dear!","language":"en"},{"id":"peasant-marey","abbrev":"GARNETT","name":"The Peasant Marey","language":"en"},{"id":"heavenly-christmas-tree","abbrev":"GARNETT","name":"The Heavenly Christmas Tree","language":"en"},{"id":"walden","abbrev":"EN","name":"Walden","language":"en"},{"id":"thus-spake-zarathustra","abbrev":"COMMON","name":"Thus Spake Zarathustra","language":"en"},{"id":"petrarch-secret","abbrev":"DRAPER","name":"Petrarch’s Secret","language":"en"},{"id":"studies-in-pessimism","abbrev":"SAUNDERS","name":"Studies in Pessimism","language":"en"},{"id":"leopardi-essays-dialogues","abbrev":"EDWARDES","name":"Essays and Dialogues","language":"en"},{"id":"sorrows-young-werther","abbrev":"BOYLAN","name":"The Sorrows of Young Werther","language":"en"},{"id":"beyond-good-and-evil","abbrev":"ZIMMERN","name":"Beyond Good and Evil","language":"en"},{"id":"witch-and-other-stories","abbrev":"GARNETT","name":"The Witch and Other Stories","language":"en"},{"id":"resurrection","abbrev":"MAUDE","name":"Resurrection","language":"en"},{"id":"rossetti","abbrev":"1899","name":"La Vita Nuova","language":"en"},{"id":"mystical-theology","abbrev":"PARKER","name":"The Mystical Theology","language":"en"},{"id":"life-moses","abbrev":"FATHERS","name":"The Life of Moses","language":"en"},{"id":"on-incarnation","abbrev":"ROBERTSON","name":"On the Incarnation","language":"en"},{"id":"imitation-christ","abbrev":"BENHAM","name":"The Imitation of Christ","language":"en"},{"id":"cloud-unknowing","abbrev":"1922","name":"The Cloud of Unknowing","language":"en"},{"id":"interior-castle","abbrev":"ZIMMERMAN","name":"The Interior Castle","language":"en"},{"id":"divine-names","abbrev":"PARKER","name":"The Divine Names","language":"en"},{"id":"on-beauty","abbrev":"MACKENNA","name":"The Enneads, I.6 — On Beauty","language":"en"},{"id":"symposium","abbrev":"JOWETT","name":"The Symposium","language":"en"},{"id":"phaedo","abbrev":"JOWETT","name":"Phaedo","language":"en"},{"id":"epic-gilgamesh","abbrev":"THOMPSON","name":"The Epic of Gilgamesh","language":"en"},{"id":"1-enoch","abbrev":"CHARLES","name":"1 Enoch","language":"en"},{"id":"hymn-pearl","abbrev":"MEAD","name":"The Hymn of the Pearl","language":"en"},{"id":"martyrdom-perpetua","abbrev":"WALLIS","name":"The Martyrdom of Perpetua and Felicity","language":"en"},{"id":"desert-fathers","abbrev":"BUDGE","name":"The Sayings of the Desert Fathers","language":"en"},{"id":"golden-key","abbrev":"EN","name":"The Golden Key","language":"en"},{"id":"revelations-divine-love","abbrev":"HARFORD","name":"Revelations of Divine Love — Comfortable Words for Christ’s Lovers","language":"en"},{"id":"presence-god","abbrev":"COMPILER","name":"The Practice of the Presence of God","language":"en"},{"id":"on-loving-god","abbrev":"ALLEN","name":"On Loving God","language":"en"},{"id":"christian-liberty","abbrev":"GRIGNON","name":"Concerning Christian Liberty","language":"en"},{"id":"didache","abbrev":"HOOLE","name":"The Didache","language":"en"},{"id":"diognetus","abbrev":"DONALDSON","name":"The Epistle to Diognetus","language":"en"},{"id":"dhammapada","abbrev":"MÜLLER","name":"The Dhammapada","language":"en"},{"id":"confessions-augustine","abbrev":"PUSEY","name":"The Confessions of Saint Augustine","language":"en"},{"id":"tao-te-ching","abbrev":"LEGGE","name":"The Tao Teh King","language":"en"},{"id":"analects","abbrev":"LEGGE","name":"The Analects of Confucius","language":"en"},{"id":"oedipus-trilogy","abbrev":"STORR","name":"The Oedipus Trilogy","language":"en"},{"id":"horla","abbrev":"TRANSLATIONS","name":"The Horla","language":"en"},{"id":"man-thursday","abbrev":"EN","name":"The Man Who Was Thursday","language":"en"},{"id":"great-god-pan","abbrev":"EN","name":"The Great God Pan","language":"en"},{"id":"white-people","abbrev":"EN","name":"The White People","language":"en"},{"id":"willows","abbrev":"BLACKWOOD","name":"The Willows","language":"en"},{"id":"sandman","abbrev":"BEALBY","name":"The Sandman","language":"en"},{"id":"black-monk","abbrev":"GARNETT","name":"The Black Monk","language":"en"},{"id":"book-of-job-blake","abbrev":"BLAKE","name":"The Book of Job — Blake’s Illustrations","language":"en"},{"id":"jekyll-hyde","abbrev":"EN","name":"The Strange Case of Dr. Jekyll and Mr. Hyde","language":"en"},{"id":"bobok","abbrev":"GARNETT","name":"Bobok","language":"en"},{"id":"country-doctor","abbrev":"JOHNSTON","name":"A Country Doctor","language":"en"},{"id":"hunger-artist","abbrev":"JOHNSTON","name":"A Hunger Artist","language":"en"},{"id":"yellow-wallpaper","abbrev":"GILMAN","name":"The Yellow Wallpaper","language":"en"},{"id":"machine-stops","abbrev":"FORSTER","name":"The Machine Stops","language":"en"},{"id":"owl-creek","abbrev":"BIERCE","name":"An Occurrence at Owl Creek Bridge","language":"en"},{"id":"call-cthulhu","abbrev":"EN","name":"The Call of Cthulhu","language":"en"},{"id":"dunwich-horror","abbrev":"EN","name":"The Dunwich Horror","language":"en"},{"id":"shadow-over-innsmouth","abbrev":"EN","name":"The Shadow Over Innsmouth","language":"en"},{"id":"mountains-madness","abbrev":"EN","name":"At the Mountains of Madness","language":"en"},{"id":"colour-out-of-space","abbrev":"EN","name":"The Colour Out of Space","language":"en"},{"id":"fall-usher","abbrev":"EN","name":"The Fall of the House of Usher","language":"en"},{"id":"dracula","abbrev":"EN","name":"Dracula","language":"en"},{"id":"frankenstein","abbrev":"EN","name":"Frankenstein","language":"en"},{"id":"heart-of-darkness","abbrev":"EN","name":"Heart of Darkness","language":"en"},{"id":"dubliners","abbrev":"EN","name":"Dubliners","language":"en"},{"id":"the-turn-of-the-screw","abbrev":"EN","name":"The Turn of the Screw","language":"en"},{"id":"house-on-the-borderland","abbrev":"EN","name":"The House on the Borderland","language":"en"},{"id":"carmilla","abbrev":"EN","name":"Carmilla","language":"en"},{"id":"ghost-stories-antiquary","abbrev":"EN","name":"Ghost Stories of an Antiquary","language":"en"},{"id":"the-monk","abbrev":"EN","name":"The Monk: A Romance","language":"en"},{"id":"castle-of-otranto","abbrev":"EN","name":"The Castle of Otranto","language":"en"},{"id":"scarlet-letter","abbrev":"EN","name":"The Scarlet Letter","language":"en"},{"id":"hound-baskervilles","abbrev":"EN","name":"The Hound of the Baskervilles","language":"en"},{"id":"crime-punishment","abbrev":"GARNETT","name":"Crime and Punishment","language":"en"},{"id":"brothers-karamazov","abbrev":"GARNETT","name":"The Brothers Karamazov","language":"en"},{"id":"demons","abbrev":"GARNETT","name":"Demons","language":"en"},{"id":"idiot","abbrev":"MARTIN","name":"The Idiot","language":"en"},{"id":"poor-folk","abbrev":"HOGARTH","name":"Poor Folk","language":"en"},{"id":"white-nights","abbrev":"GARNETT","name":"White Nights","language":"en"},{"id":"gambler","abbrev":"HOGARTH","name":"The Gambler","language":"en"},{"id":"duel-chekhov","abbrev":"GARNETT","name":"The Duel","language":"en"},{"id":"anna-karenina","abbrev":"GARNETT","name":"Anna Karenina","language":"en"},{"id":"war-peace","abbrev":"MAUDE","name":"War and Peace","language":"en"},{"id":"dead-souls","abbrev":"HOGARTH","name":"Dead Souls","language":"en"},{"id":"fathers-sons","abbrev":"HOGARTH","name":"Fathers and Sons","language":"en"},{"id":"queen-spades","abbrev":"TWITCHELL","name":"The Queen of Spades","language":"en"},{"id":"around-world","abbrev":"TOWLE","name":"Around the World in Eighty Days","language":"en"},{"id":"great-expectations","abbrev":"EN","name":"Great Expectations","language":"en"},{"id":"christmas-carol","abbrev":"EN","name":"A Christmas Carol","language":"en"},{"id":"sherlock-holmes","abbrev":"EN","name":"The Adventures of Sherlock Holmes","language":"en"},{"id":"time-machine","abbrev":"EN","name":"The Time Machine","language":"en"},{"id":"war-worlds","abbrev":"EN","name":"The War of the Worlds","language":"en"},{"id":"paradise-regained","abbrev":"EN","name":"Paradise Regained","language":"en"},{"id":"bhagavad-gita","abbrev":"ARNOLD","name":"The Song Celestial — Bhagavad-Gita","language":"en"},{"id":"bushido","abbrev":"EN","name":"Bushido: The Soul of Japan","language":"en"},{"id":"divine-comedy","abbrev":"LONGFELLOW","name":"The Divine Comedy","language":"en"},{"id":"moby-dick","abbrev":"EN","name":"Moby-Dick","language":"en"},{"id":"pride-prejudice","abbrev":"EN","name":"Pride and Prejudice","language":"en"},{"id":"jane-eyre","abbrev":"EN","name":"Jane Eyre","language":"en"},{"id":"wuthering-heights","abbrev":"EN","name":"Wuthering Heights","language":"en"},{"id":"the-iliad","abbrev":"BRYANT","name":"The Iliad","language":"en"},{"id":"decameron","abbrev":"PAYNE","name":"The Decameron","language":"en"},{"id":"paradise-lost","abbrev":"EN","name":"Paradise Lost","language":"en"},{"id":"aeneid","abbrev":"DRYDEN","name":"The Aeneid","language":"en"},{"id":"odyssey","abbrev":"BUTLER","name":"The Odyssey","language":"en"},{"id":"emma","abbrev":"EN","name":"Emma","language":"en"},{"id":"little-women","abbrev":"EN","name":"Little Women","language":"en"},{"id":"treasure-island","abbrev":"EN","name":"Treasure Island","language":"en"}];
var LANGUAGES = [{ code: "en", name: "English", native: "English" }];
var LEGACY_IDS = CANON.map(function(book) { return book.id; });
var CANON_BY_ID = {}, CANON_INDEX = {};
for (var libraryAt = 0; libraryAt < CANON.length; libraryAt++) {
  CANON_BY_ID[CANON[libraryAt].id] = CANON[libraryAt];
  CANON_INDEX[CANON[libraryAt].id] = libraryAt;
}
PREPARED = {};

function hasBookLoaded(translationId, id) {
  var meta = CANON_BY_ID[id];
  return !!meta && meta.edition === translationId;
}
function partTitle(translation, id, chapter) {
  var titles = translation && translation.chapterTitles && translation.chapterTitles[id];
  var first = firstChapter(translation, id), meta = CANON_BY_ID[id] || {};
  var list = titles || meta.chapterTitles || [];
  return list[chapter - first] || (chapterCount(translation, id) === 1 ? bookName(translation, id) : bookName(translation, id) + " " + chapter);
}
function chapterLabel(translation, id, chapter) { return partTitle(translation, id, chapter); }
function libraryReference(translation, id, chapter, verse) {
  var name = bookName(translation, id), title = partTitle(translation, id, chapter);
  var prefix = name + (title && title !== name ? " · " + title : "");
  if (!verse) return prefix;
  return prefix + (title === "Notes" ? " · Note " : " · ¶") + verse;
}
function referenceLabel(translation, id, chapter, verse, end) {
  var label = libraryReference(translation, id, chapter, verse);
  if (end && end !== verse) label += "–" + end;
  return label;
}
function canonReference(id, chapter, verse) { return libraryReference(null, id, chapter, verse); }
function bookContext(id) {
  var meta = CANON_BY_ID[id], group = groupOf(id);
  if (!meta || !group) return { groupId: "", group: "", section: "", label: "" };
  return { groupId: group.id, group: group.title, section: meta.group,
    label: meta.author + (meta.written ? " · " + meta.written : "") };
}

// Preserve an edition's own citation when a search spans the whole library.
function search(index, query, opts, limit, translation) {
  var parsed = normalizeSearch(query), out = [];
  if (!parsed.tokens.length) return out;
  var cap = limit || 80;
  for (var i = 0; i < index.length && out.length < cap; i++) {
    var row = index[i], ok = true;
    for (var e = 0; e < parsed.exclude.length; e++) {
      if (row.low.indexOf(parsed.exclude[e]) >= 0) { ok = false; break; }
    }
    if (!ok) continue;
    for (var t = 0; t < parsed.tokens.length; t++) {
      if (row.low.indexOf(parsed.tokens[t]) < 0) { ok = false; break; }
    }
    if (!ok) continue;
    out.push({
      book: row.book, chapter: row.chapter, index: row.index, number: row.number, end: row.end,
      tid: row.tid || "", reference: row.reference || referenceLabel(translation, row.book, row.chapter, row.number, row.end),
      snippet: snippet(row.text, parsed.tokens[0], opts), text: row.text
    });
  }
  return out;
}
