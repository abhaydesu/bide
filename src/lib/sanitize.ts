const REMOVE = 'script, iframe, frame, frameset, object, embed, applet, base, portal, meta[http-equiv="refresh" i]';
const LINKS = new Set(['href', 'xlink:href', 'src', 'action', 'formaction', 'data', 'poster', 'to', 'from', 'values']);
// Browsers ignore spaces and control characters in front of and inside a scheme, so take them out before looking.
// oxlint-disable-next-line no-control-regex
const IGNORED = /[\u0000-\u0020\u007f-\u00a0]/g;
const CAN_RUN = /^(javascript|vbscript|data:(text|application)|data:image\/svg)/i;

/**
 * Takes everything out of a book's page that could run code or send someone elsewhere.
 * A book is a web page from a stranger, and it would otherwise run with bide's own permissions.
 */
export function cleanMarkup(source: string, type: string): string {
  const parser = new DOMParser();
  const xml = type !== 'text/html';
  let doc = parser.parseFromString(source, type as DOMParserSupportedType);
  if (xml && (doc.querySelector('parsererror') || !doc.documentElement?.namespaceURI)) doc = parser.parseFromString(source, 'text/html');

  for (const el of doc.querySelectorAll('*')) {
    if (el.matches(REMOVE) || el.localName.toLowerCase() === 'script') {
      // Highlights are stored as "the 3rd element, then the 2nd…", so leave something empty in its place.
      if (el.parentElement?.closest('body, svg')) el.replaceWith(doc.createElementNS('http://www.w3.org/1999/xhtml', 'span'));
      else el.remove();
      continue;
    }
    for (const { name, value } of [...el.attributes]) {
      const attribute = name.toLowerCase();
      if (attribute.startsWith('on') || attribute === 'srcdoc') el.removeAttribute(name);
      else if (LINKS.has(attribute) && CAN_RUN.test(value.replace(IGNORED, ''))) el.removeAttribute(name);
      else if (attribute === 'action' || attribute === 'formaction' || attribute === 'ping') el.removeAttribute(name);
    }
  }
  return new XMLSerializer().serializeToString(doc);
}
