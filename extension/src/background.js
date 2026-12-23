import { bookType, fileNameFor, toBase64Chunks } from './book-file.js';
import { BIDE_URL } from './config.js';

const MENU = 'open-in-bide';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: MENU, title: 'Open in bide', contexts: ['link'], targetUrlPatterns: ['https://*/*', 'http://*/*'] });
});

chrome.contextMenus.onClicked.addListener(async ({ menuItemId, linkUrl }) => {
  if (menuItemId !== MENU || !linkUrl) return;
  // Asked for one site at a time, and only when someone wants a book from it.
  const granted = await chrome.permissions.request({ origins: [`${new URL(linkUrl).origin}/*`] });
  if (granted) await openInBide(linkUrl);
});

/** Downloads a book and hands it to bide in a new tab. Nothing else sees it. */
export async function openInBide(url) {
  let book;
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`The site answered ${response.status}`);
    const bytes = new Uint8Array(await response.arrayBuffer());
    const disposition = response.headers.get('content-disposition') ?? '';
    const type = bookType(bytes, disposition + response.url);
    if (!type) throw new Error('That link isn’t an EPUB or a PDF');
    book = { name: fileNameFor({ url: response.url, disposition, type }), type, bytes };
  } catch (error) {
    console.warn('Couldn’t fetch the book:', error);
    await chrome.tabs.create({ url: `${BIDE_URL}/open?source=extension&failed=1` });
    return;
  }

  const tab = await chrome.tabs.create({ url: `${BIDE_URL}/open?source=extension` });
  // The page asks for the book once it's ready to take it.
  const hand = port => {
    if (port.name !== 'book' || port.sender?.tab?.id !== tab.id) return;
    chrome.runtime.onConnect.removeListener(hand);
    for (const chunk of toBase64Chunks(book.bytes)) port.postMessage({ chunk });
    port.postMessage({ done: true, name: book.name, type: book.type });
  };
  chrome.runtime.onConnect.addListener(hand);
}

// For the browser tests, which can't click a menu.
globalThis.openInBide = openInBide;
