// Runs on bide's own /open page, and passes it the book the extension fetched.
(async () => {
  if (new URLSearchParams(location.search).get('source') !== 'extension') return;
  const { fromBase64 } = await import(chrome.runtime.getURL('book-file.js'));

  const give = () => {
    const chunks = [];
    const port = chrome.runtime.connect({ name: 'book' });
    port.onMessage.addListener(message => {
      if (message.chunk) return chunks.push(message.chunk);
      const { buffer } = fromBase64(chunks);
      window.postMessage({ type: 'bide:book', name: message.name, mime: message.type, buffer }, location.origin, [buffer]);
      port.disconnect();
    });
  };
  // Whichever of the two is ready first waits for the other.
  addEventListener('message', event => {
    if (event.source === window && event.data?.type === 'bide:ready') give();
  });
  window.postMessage({ type: 'bide:hello' }, location.origin);
})();
