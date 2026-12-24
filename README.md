# bide

A quiet place to read your own books. Bide opens EPUB, PDF, Kindle files (MOBI, AZW3), FB2 and CBZ in the browser,
remembers your place, and keeps everything on your device. There's no account and no server.

## What it does

**Reading**
- Pages or scrolling, one page or two, with four book typefaces, six page colors and your own
- Search the whole book, bookmark a page, and jump back to where you were
- Footnotes open where you are, and pictures open large
- Look up a word in Wiktionary, in the book's own language first, and save it for later or for Anki
- Listen to EPUBs with the voices on your device, or let the page scroll by itself
- Highlights with ends you can drag, notes, and quote cards painted on Monet
- Arabic, Hebrew and vertical Japanese books turn the way they're read

**Library**
- Titles, authors and covers read from the files, with search, filters, sorting and lists
- Every note from every book in one place, saved as Markdown when you want it, or kept in a folder for Obsidian
- Highlights come in from a Kindle's `My Clippings.txt`, and go out to Readwise
- Search Project Gutenberg for free books
- Reading stats: time, words, speed, days in a row, when you read and what, a goal for the year, and a field where each
  day you read grows a poppy
- Works offline and installs as an app

**Your data**
- Everything lives in this browser's storage. By itself, bide only sends out a word you look up or a search for a free
  book. Books and notes go elsewhere only if you connect Dropbox, a folder or Readwise
- Back up to one file, or keep a folder in iCloud Drive, Dropbox or Google Drive in sync (Chrome and Edge on computers)
- Sync through your own Dropbox from any browser, phones too, if whoever hosts bide has [set that up](#syncing-through-dropbox)

Books with DRM, such as Kindle purchases, won't open.

## Run it

You'll need [Node.js](https://nodejs.org) 22 or later.

```bash
git clone https://github.com/abhaydesu/bide.git
cd bide
npm install
npm run dev          # http://localhost:5173
```

| Command | What it does |
| --- | --- |
| `npm test` | Unit tests |
| `npm run test:e2e` | Tests in a real browser, against the production build. Run `npx playwright install chromium webkit` once and `npm run build` first |
| `npm run lint` | Lint |
| `npm run build` | Type-check and build into `dist` |
| `npm run build:extension -- <address>` | Build the [browser extension](extension/README.md) |

### Syncing through Dropbox

Bide talks to Dropbox straight from the browser, so there's no server and no secret, but Dropbox wants to know which app
is asking. Without a key, the option isn't shown.

1. Make an app at [dropbox.com/developers/apps](https://www.dropbox.com/developers/apps) with **Scoped access** and **App folder**.
2. Under Permissions, turn on `files.metadata.read`, `files.metadata.write`, `files.content.read` and `files.content.write`.
3. Under Settings, add `<your address>/sync/dropbox` to the redirect URIs, and `http://localhost:5173/sync/dropbox` for development.
4. Build with `VITE_DROPBOX_APP_KEY` set to the app key, or put it in `.env.local`.

## Find your way around

```
src/
  pages/        One file per address: landing, library, reader, /open for files from outside, and /sync/dropbox
  reader/       The reader. Reader.tsx is the shell, epub/ and pdf/ show the pages, both through stage.ts
    logic/      Everything that works without a page: settings, themes, search, speech, quote cards
  components/   The library and the landing page
  lib/          Books, highlights, backup and sync, all on top of storage.ts
  vendor/       foliate-js, which reads and lays out everything but PDFs, with a few patches
e2e/            Browser tests
extension/      "Open in bide" for Chrome
```

How it holds together:
- **Storage** is IndexedDB. Changes go through one queue, so two at once can't undo each other.
- **Sync** never edits another device's file. Each device writes its own and merges everyone else's: the latest edit wins,
  and deletions are remembered.
- **Books are untrusted.** Scripts are stripped from every page, and the content security policy stops the rest.

## Thanks

- [foliate-js](https://github.com/johnfactotum/foliate-js) for EPUB layout and [PDF.js](https://mozilla.github.io/pdf.js/) for PDFs
- [Literata](https://github.com/googlefonts/literata), [EB Garamond](https://github.com/octaviopardo/EBGaramond12),
  [Newsreader](https://github.com/productiontype/Newsreader) and [Atkinson Hyperlegible Next](https://github.com/googlefonts/atkinson-hyperlegible-next),
  all under the Open Font License
- Claude Monet, for the paintings

## License

[MIT](LICENSE)
