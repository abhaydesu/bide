import { describe, expect, it } from 'vitest';
import { displayColor, fileNameFor, inReadingOrder, libraryToMarkdown, mergeHighlights, toMarkdown } from './highlights';
import type { Highlight } from './storage';

const h = (over: Partial<Highlight>): Highlight => ({ id: 'x', book_id: 'b', cfi_range: '', text: 't', color: '#f6cf57', created_at: '2026-01-01T00:00:00Z', ...over });
const at = (n: number, id: string) => h({ id, cfi_range: `epubcfi(/6/${n}!/4/2,/1:0,/1:5)` });

describe('inReadingOrder', () => {
  it('follows the book, not the clock', () => {
    expect(inReadingOrder([at(10, 'c'), at(2, 'a'), at(4, 'b')]).map(x => x.id)).toEqual(['a', 'b', 'c']);
  });
  it('follows pages, then height, in a PDF', () => {
    const p = (id: string, page: number, y: number) => h({ id, pdf: [{ page, rects: [[0, y, 1, 0.1]] }] });
    expect(inReadingOrder([p('c', 3, 0), p('b', 2, 0.5), p('a', 2, 0.1)]).map(x => x.id)).toEqual(['a', 'b', 'c']);
  });
  it('doesn’t fall over on a place it can’t read', () => {
    expect(inReadingOrder([h({ id: 'odd', cfi_range: 'nonsense' }), at(2, 'a')])).toHaveLength(2);
  });
});

describe('mergeHighlights', () => {
  it('keeps the newer edit of the same highlight and everything else', () => {
    const mine = [h({ id: '1', note: 'old', updated_at: '2026-01-02T00:00:00Z' }), h({ id: '2' })];
    const theirs = [h({ id: '1', note: 'new', updated_at: '2026-01-03T00:00:00Z' }), h({ id: '3' })];
    const merged = mergeHighlights(mine, theirs);
    expect(merged.map(x => x.id).sort()).toEqual(['1', '2', '3']);
    expect(merged.find(x => x.id === '1')?.note).toBe('new');
    expect(mergeHighlights(theirs, mine).find(x => x.id === '1')?.note).toBe('new');
  });
  it('leaves out highlights deleted after their last edit, but not ones edited since', () => {
    const marks = [h({ id: 'gone', updated_at: '2026-01-02T00:00:00Z' }), h({ id: 'back', updated_at: '2026-01-05T00:00:00Z' })];
    const day3 = Date.parse('2026-01-03T00:00:00Z');
    expect(mergeHighlights(marks, [], { 'highlight:gone': day3, 'highlight:back': day3 }).map(x => x.id)).toEqual(['back']);
  });
});

describe('Markdown', () => {
  it('groups quotes under chapters with notes beneath', () => {
    const md = toMarkdown({ title: 'Walden', author: 'H. D. Thoreau' }, [
      h({ id: 'a', text: 'Time is but the stream', chapter: 'Where I Lived', note: 'Read again', cfi_range: at(2, 'a').cfi_range }),
      h({ id: 'b', text: 'Line one\nLine two', chapter: 'Where I Lived', cfi_range: at(4, 'b').cfi_range }),
    ]);
    expect(md).toBe('# Walden\n\nH. D. Thoreau\n\n## Where I Lived\n\n> Time is but the stream\n\nRead again\n\n> Line one\n> Line two\n');
  });
  it('gives page numbers for a PDF', () => {
    expect(toMarkdown({ title: 'Paper' }, [h({ text: 'Quote', pdf: [{ page: 4, rects: [[0, 0, 1, 1]] }] })])).toContain('> Quote\n\nPage 4\n');
  });
  it('doesn’t let the text turn into formatting', () => {
    expect(toMarkdown({ title: 'A' }, [h({ text: '*hi* [x](y) `c`' })])).toContain('> \\*hi\\* \\[x\\](y) \\`c\\`');
  });
  it('puts books one after another', () => {
    const md = libraryToMarkdown([{ book: { title: 'One' }, highlights: [h({})] }, { book: { title: 'Two' }, highlights: [h({})] }]);
    expect(md.match(/^# /gm)).toHaveLength(2);
  });
  it('makes safe file names', () => {
    expect(fileNameFor('Who? What: A/B "Test"')).toBe('Who What A B Test');
    expect(fileNameFor('???')).toBe('Notes');
  });
});

describe('displayColor', () => {
  it('maps the old marker colors to the new ones and leaves unknown colors alone', () => {
    expect(displayColor('#FFD54F')).toBe('#f6cf57');
    expect(displayColor('#123456')).toBe('#123456');
  });
});
