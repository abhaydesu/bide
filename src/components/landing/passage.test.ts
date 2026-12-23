import { beforeEach, describe, expect, it } from 'vitest';
import { mark, paragraphs, piecesOf, selectedIn, TEXT, wordsOf, type DemoHighlight } from './passage';

const at = (words: string) => ({ start: TEXT.indexOf(words), end: TEXT.indexOf(words) + words.length });
const blue = (words: string, id = words): DemoHighlight => ({ id, color: 'blue', ...at(words) });

describe('mark', () => {
  it('marks exactly the words that were selected, without the spaces around them', () => {
    const { start, end } = at(' frittered away ');
    const [made] = mark([], { start, end }, 'red');
    expect(wordsOf(made)).toBe('frittered away');
    expect(made.color).toBe('red');
  });

  it('puts the newest last', () => {
    const list = mark([blue('Simplicity')], at('ten fingers'), 'red');
    expect(list.map(wordsOf)).toEqual(['Simplicity', 'ten fingers']);
  });

  it('joins up with highlights it overlaps, and keeps their notes', () => {
    const list = mark([{ ...blue('frittered away'), note: 'So true' }, blue('ten fingers')], at('away by detail'), 'red');
    expect(list.map(wordsOf)).toEqual(['ten fingers', 'frittered away by detail']);
    expect(list[1]).toMatchObject({ note: 'So true', color: 'red' });
  });

  it('ignores a selection of nothing but spaces', () => {
    const { start } = at(' frittered');
    expect(mark([], { start, end: start + 1 }, 'red')).toEqual([]);
  });
});

describe('piecesOf', () => {
  it('splits a paragraph around its highlights and loses nothing', () => {
    const p = paragraphs[1];
    const pieces = piecesOf(p, [blue('ten fingers'), blue('frittered')]);
    expect(pieces.map(x => x.text).join('')).toBe(p.text);
    expect(pieces.filter(x => x.highlight).map(x => x.text)).toEqual(['frittered', 'ten fingers']);
  });

  it('shares a highlight between the paragraphs it runs across', () => {
    const [h] = mark([], { start: paragraphs[0].from + paragraphs[0].text.length - 5, end: paragraphs[1].from + 5 }, 'red');
    expect(piecesOf(paragraphs[0], [h]).at(-1)).toMatchObject({ text: paragraphs[0].text.slice(-5), highlight: h });
    expect(piecesOf(paragraphs[1], [h])[0]).toMatchObject({ text: 'Still', highlight: h });
    expect(wordsOf(h)).not.toContain('\n');
  });
});

describe('selectedIn', () => {
  let root: HTMLElement;
  beforeEach(() => {
    root = document.createElement('div');
    root.innerHTML = '<h3>Title</h3>' + paragraphs.map(p => `<p data-from="${p.from}">${p.text.slice(0, 10)}<mark>${p.text.slice(10, 20)}</mark>${p.text.slice(20)}</p>`).join('');
    document.body.replaceChildren(root, document.createElement('footer'));
  });
  const select = (from: Node, a: number, to: Node, b: number) => {
    const range = document.createRange();
    range.setStart(from, a);
    range.setEnd(to, b);
    return selectedIn(root, range);
  };

  it('finds the place in the passage, across marks', () => {
    const p = root.querySelectorAll('p')[1];
    const got = select(p.firstChild!, 6, p.lastChild!, 4)!;
    expect(TEXT.slice(got.start, got.end)).toBe(paragraphs[1].text.slice(6, 24));
  });

  it('keeps to the passage when the drag started or ended outside it', () => {
    const got = select(root.querySelector('h3')!.firstChild!, 1, document.querySelector('footer')!, 0)!;
    expect(got).toEqual({ start: 0, end: TEXT.length });
  });

  it('finds nothing in the heading', () => {
    const h3 = root.querySelector('h3')!.firstChild!;
    expect(select(h3, 0, h3, 4)).toBeNull();
  });
});
