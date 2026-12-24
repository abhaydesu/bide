# foliate-js

Reads EPUB, MOBI, AZW3, FB2 and CBZ, and lays them out, from <https://github.com/johnfactotum/foliate-js> (MIT, see `LICENSE`).

Copied from commit `78914aef4466eb960965702401634c2cb348e9b1`. Its author says the API may change at any time, so it's
pinned here rather than installed. Only the files bide needs are included, plus `*.d.ts` typings written for bide.

Changes made here, each marked with `bide:` in the code:

- `view.js`: no `makeBook`, search or text to speech. Books are opened through `src/lib/epub-archive.ts`, and the other two
  live in `src/reader/logic`.
- `paginator.js`: dragging a finger over selected text extends the selection instead of turning the page, and a tap no
  longer counts as a swipe.
- `paginator.js`: `scrollByPixels()`, for scrolling by itself.
- `paginator.js`: changing a setting, resizing or scrolling while a chapter is loading, or fonts settling after
  the book is closed, no longer throws.
- `paginator.js`: a jump made while a page is turning waits for it instead of being ignored.
- `paginator.js`: so does turning another page. Quick presses each turn one, instead of all but the first being lost.
- `paginator.js`: swiping across turns the page in vertical writing, where only swiping up and down did.
- `fixed-layout.js`: `atEnd`, which `paginator.js` already has.
- `mobi.js`: a book with DRM says so, and stylesheets are given their type.
- `comic-book.js`: finds pictures whose names end in capitals.

To update, copy the files again and reapply those changes. `npm run test:e2e` covers the reader in a real browser.
