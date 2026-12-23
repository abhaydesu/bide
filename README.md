# bide

A quiet place to read your own books. Bide opens EPUB and PDF files in the browser, remembers your place, and keeps
everything on your device. There's no account and no server.

## What it does

**Reading**
- Pages or scrolling, one page or two, with four book typefaces, six page colors and your own
- Search the whole book, look up a word in Wiktionary, and jump back to where you were
- Listen to EPUBs with the voices on your device, or let the page scroll by itself
- Highlights and notes in EPUBs and PDFs, and quote cards painted on Monet

**Library**
- Titles, authors and covers read from the files, with search, filters, sorting and lists
- Every note from every book in one place, saved as Markdown when you want it
- Reading stats: time, words, speed, days in a row, when you read and what, a goal for the year, and a field where each
  day you read grows a poppy
- Works offline and installs as an app

**Your data**
- Everything lives in this browser's storage. The only thing bide ever sends anywhere is a word you choose to look up
- Back up to one file, or keep a folder in iCloud Drive, Dropbox or Google Drive in sync (Chrome and Edge on computers)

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

## Find your way around

```
src/
  pages/        One file per address: landing, library, reader, and /open for files from outside
  reader/       The reader. Reader.tsx is the shell, epub/ and pdf/ show the pages, both through stage.ts
    logic/      Everything that works without a page: settings, themes, search, speech, quote cards
  components/   The library and the landing page
  lib/          Books, highlights, backup and sync, all on top of storage.ts
  vendor/       foliate-js, which lays out EPUBs, with a few patches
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
