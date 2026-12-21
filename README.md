# Library for Omarchy

![Dracula open in the two-page reader](preview.png)

A quiet, typeset library in the Omarchy bar: full books set as pages instead of a scrolling wall, with a shelf, search, highlights, notes and bookmarks. Local and offline, no account.

## Content

94 public-domain and openly licensed editions, including 90 from the [Library web collection](https://library.sybilsolutions.ai/).

- Fyodor Dostoevsky — *Notes from Underground*, *Crime and Punishment*, *The Brothers Karamazov*, *Demons*, *The Idiot*, *Poor Folk*, *White Nights*, *The Gambler*, *The Grand Inquisitor* and *The Dream of a Ridiculous Man*
- Leo Tolstoy — *War and Peace*, *Anna Karenina*, *The Death of Ivan Ilyich*, *The Heavenly Christmas Tree*, *Where Love Is, God Is*, *The Young Tsar*, *A Confession*
- Franz Kafka — *The Metamorphosis*
- Dante Alighieri — *La Vita Nuova* (Rossetti) and *The Divine Comedy* (Longfellow)
- Anton Chekhov — *The Duel*
- Alexander Pushkin — *The Queen of Spades*
- Nikolai Gogol — *Dead Souls*
- Ivan Turgenev — *Fathers and Sons*
- Bram Stoker — *Dracula*; Mary Shelley — *Frankenstein*; Arthur Conan Doyle — *The Adventures of Sherlock Holmes*
- H. G. Wells, H. P. Lovecraft, Edgar Allan Poe, Charles Dickens, Jules Verne, John Milton, William Blake, Swami Vivekananda, Thomas à Kempis, Marcus Aurelius and more.

The library also includes four Christian classics. Press `c`, type one of these shortcuts and press Enter.

| Book | Jump to |
| --- | --- |
| Augustine of Hippo, *Confessions* | `confessions 8` opens Book VIII, including the garden in Milan |
| Thomas Aquinas, *Summa Theologica*, First Part | `summa-prima-pars 2` opens the question on the existence of God |
| Søren Kierkegaard, *Selections from the Writings of Kierkegaard* | `kierkegaard 2` opens *Diapsalmata* |
| John Wesley, *Sermons on Several Occasions*, Vol. I | `wesley-sermons 16` opens *The Means of Grace* |

Complete list, source URLs, licenses and edition notes are in [data/library.json](data/library.json), [LICENSES.md](LICENSES.md) and [SOURCE-STATUS.md](SOURCE-STATUS.md). Public-domain status was checked for each work; no modern protected translations are included.

Illustrated plate works such as Blake's *The Book of Job* appear as their plate captions in this page reader; the plate images remain on the website. Public-domain status is recorded primarily for the United States. One title, *The Life of Moses*, uses CC BY-NC 4.0 noncommercial terms rather than a public-domain dedication.

## Install

```bash
omarchy plugin add https://github.com/sybil-solutions/omarchy-library.git
omarchy plugin enable sero.library --section right
```

The plugin registers the IPC target `sero.library`. Optional desktop hotkey (`~/.config/hypr/bindings.lua`):

```lua
o.bind("SUPER + CTRL + ALT + L", nil, "omarchy-shell shell toggle sero.library")
```

## Use

Click the book mark in the bar to open the card; `f` turns it into a two-page full-screen spread. The first open starts at *Notes from Underground*.

- **Pages** — each book is split into its original chapters or reading parts. Page turns carry into the next part, and each page has a hanging passage number and running folio. Source block quotes are set apart with an indented quote rule; italics, bold weights and small caps are preserved where the edition marks them.
- **Library** — `c` lists all 94 books with covers, reading parts and *Continue reading*. Type to filter by title or author (`dostoevsky`, `dracula`); type a title with a part number (`dracula 12`) and Enter jumps there.
- **Search** — `/` searches the open book as you type. Every word must appear; use `"a phrase"` or `-excluded`. Results show a highlighted snippet; Enter jumps to the passage.
- **Study** — select passages with `j`/`k` or a click, then `1`–`6` highlight, `0` clear, `b` bookmark, `n` note, `y` copy with its citation. A temporary landing highlight marks a search jump.
- **Text and colours** — `+`/`-` (or `Ctrl` with wheel/pinch) change type size from 14 to 30 px, `Ctrl+0` returns to 18 px, `a` opens type controls, `o` switches between the library palette and the live Omarchy theme.
- **Keys** — `?` shows all shortcuts: Space/→ next page, Shift+Space/← previous, Home/End first/last, `[`/`]` previous/next part, `{`/`}` previous/next book, `g` find a book, Backspace back to where you were, Esc back one step then close.

With the mouse, click the page edges or scroll to turn pages, click a passage to select it, double-click to copy, click the header title to open the library, and click the book mark to toggle the card.

### Remembered

Reading place, current and recent books, highlights, notes, bookmarks, type size, palette choice and full-screen state live in `~/.local/state/omarchy/sero.library/library.json`. Nothing is written until a book is opened. No network requests are made at runtime.

## Remove

```bash
omarchy plugin remove sero.library
```

To forget reading state and marks too, remove `~/.local/state/omarchy/sero.library/`.

## Dependencies

Omarchy Quattro only. No runtime packages are installed and all book data, covers and Literata font files ship in this repository. Copying a passage (`y`) uses `wl-copy` from the desktop clipboard tooling already present on Omarchy.

Books are JSON under `data/<edition>/all.json`; images are under `assets/`. `Model.js` contains the display model generated from that local data, with no network loader.

## Tests

```bash
npm test
omarchy plugin validate .
tools/test_desktop.sh   # private headless Wayland desktop; writes no live state
omarchy agent look plugin .
```

Tests cover all 94 editions, reading flow, search, marks, state mutation and real QML rendering/search interactions.

## License

MIT for the plugin code (`LICENSE`). Bundled texts are public domain under their original notices; see `LICENSES.md`. Literata is under the SIL Open Font License 1.1, included in `LICENSES.md`.
