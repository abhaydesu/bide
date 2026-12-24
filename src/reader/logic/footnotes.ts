/** A piece of a note in one style. */
export interface Run {
  text: string;
  italic?: boolean;
}
export type Note = Run[][];

const EPUB = 'http://www.idpf.org/2007/ops';
/** Longer than this is a chapter, not a note. */
const LONGEST = 5000;
const BLOCKS = 'address, article, aside, blockquote, body, dd, div, dl, dt, figure, h1, h2, h3, h4, h5, h6, li, ol, p, pre, section, table, td, th, tr, ul';
const MARKER = /^\W?(\d{1,4}|[a-z]|[ivxlc]{1,6}|[*†‡§¶‖#]{1,4})\W{0,2}$/iu;
const BRACKETED = /^([[(].+[\])]|[*†‡§¶‖]+)$/u;

/** What makers of books call their notes, as in "#fn12", "#Footnote_1" and "#linknote-4". Never the way back, as in "#fnref12". */
const NAMED_NOTE = /#(?!.*(ref|anchor|back))[^#]*?(note|fn|ftn|edn)[^a-z]*\d/i;

const textOf = (node: Node) => (node.textContent ?? '').replace(/\s+/g, ' ').trim();
const kinds = (el: Element) => `${el.getAttributeNS(EPUB, 'type') ?? el.getAttribute('epub:type') ?? ''} ${el.getAttribute('role') ?? ''}`;
const isBackLink = (a: Element) => /\b(doc-)?(backlink|referrer)\b/.test(kinds(a)) || /^([↩↑←⏎^\s]+|return|back)$/iu.test(textOf(a).replace(/\uFE0E/g, ''));

const isRaised = (el: Element) => el.localName === 'sup' || /^(super|top|text-top|[1-9.])/.test(el.ownerDocument.defaultView?.getComputedStyle(el).verticalAlign ?? '');

/** Whether there's nothing before it in its paragraph. */
function isFirst(el: Element): boolean {
  const range = el.ownerDocument.createRange();
  range.setStart(el.closest(BLOCKS) ?? el.ownerDocument.documentElement, 0);
  range.setEndBefore(el);
  return !range.toString().trim();
}

/** Whether a link leads to a note. Few books say so, so mostly it's a matter of how it looks. */
export function isNoteLink(a: Element): boolean {
  const kind = kinds(a);
  if (/\b(doc-)?(noteref|biblioref|glossref)\b/.test(kind)) return true;
  const text = textOf(a);
  const href = a.getAttribute('href') ?? '';
  if (isBackLink(a) || !/#.|^(filepos|kindle:pos):/.test(href) || !MARKER.test(text)) return false;
  // A number at the start of a line is the note itself, leading back to the text.
  if (isFirst(a)) return false;
  return BRACKETED.test(text) || NAMED_NOTE.test(href) || [a, a.parentElement, a.firstElementChild].some(el => !!el && !el.matches(BLOCKS) && isRaised(el));
}

function paragraphs(root: Element): Note {
  const note: Note = [[]];
  const visit = (node: Node, italic: boolean) => {
    if (node.nodeType === 3 || node.nodeType === 4) {
      const line = note.at(-1)!;
      const last = line.at(-1);
      let text = (node as Text).data.replace(/\s+/g, ' ');
      if (!line.length || last?.text.endsWith(' ')) text = text.trimStart();
      if (!text) return;
      if (last && !!last.italic === italic) last.text += text;
      else line.push(italic ? { text, italic } : { text });
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node as Element;
    if (el.matches('script, style, [hidden]:not(aside)')) return;
    if (el.localName === 'a' && (isBackLink(el) || (MARKER.test(textOf(el)) && isFirst(el)))) return;
    const block = el !== root && el.matches(`${BLOCKS}, br`);
    if (block && note.at(-1)!.length) note.push([]);
    el.childNodes.forEach(child => visit(child, italic || el.matches('i, em, cite')));
    if (block && note.at(-1)!.length) note.push([]);
  };
  visit(root, false);
  // A line with nothing but a number and the way back.
  while (note.length > 1 && !/\p{L}/u.test(note[0].map(run => run.text).join(''))) note.shift();
  const first = note[0][0];
  // What's left of "1. " or "[1] " once the link is gone.
  if (first) first.text = first.text.replace(/^[.,:)\]\s]+/, '');
  for (const line of note) if (line.length) line.at(-1)!.text = line.at(-1)!.text.trimEnd();
  return note.map(line => line.filter(run => run.text)).filter(line => line.length);
}

/** The words of the note a link leads to. Null when that turns out to be something else, like a chapter. */
export function noteAt(target: Element): Note | null {
  const marked = target.closest('aside, li, dd') ?? [target, target.parentElement].find(el => el && /\b(doc-)?(footnote|endnote|rearnote|note)\b/.test(kinds(el)));
  let el: Element | null | undefined = marked ?? target.closest(BLOCKS);
  // An empty marker between two paragraphs belongs to the one after it.
  if (!marked && el !== target && !textOf(target) && el?.matches('body, section, article, div')) el = target.nextElementSibling;
  if (el && !el.matches('body') && (!textOf(el) || MARKER.test(textOf(el)))) el = el.nextElementSibling;
  if (!el || el.matches('body') || textOf(el).length > LONGEST) return null;
  const note = paragraphs(el);
  return note.length ? note : null;
}
