# Open in bide

A small Chrome extension. Right-click a link to an EPUB or PDF, choose **Open in bide**, and the book lands in your
library. Websites can't fetch files from most book sites themselves, and an extension can.

It asks for access to a site the first time you open a book from it, and never to more than that. The book goes from the
site to your browser and stays there.

## Build it

```bash
npm run build:extension -- https://your-bide.example   # or http://localhost:5173
```

Then open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked** and pick `extension/dist`.
`extension/bide-extension.zip` is ready to upload to the Chrome Web Store.

## How it works

1. `background.js` adds the menu item, downloads the book and checks that it is one.
2. It opens bide at `/open?source=extension`.
3. `handoff.js` runs on that page only, and passes the file to it.
