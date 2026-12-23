import { describe, expect, it } from 'vitest';
import { titleFromFirstPage, usableTitle } from './pdf-title';

describe('usableTitle', () => {
  it.each(['Attention Is All You Need', 'Catch-22', '1984'])('keeps %s', t => expect(usableTitle(t)).toBe(t));
  it.each(['', '  ', 'untitled', 'Untitled-1', 'Microsoft Word - final_v3.docx', 'report.pdf', 'Document1', 'PowerPoint Presentation', 'thesis.dvi', null, undefined])('turns down %s', t =>
    expect(usableTitle(t)).toBeUndefined());
  it('tidies spaces', () => expect(usableTitle('  Two \n words ')).toBe('Two words'));
});

describe('titleFromFirstPage', () => {
  const line = (str: string, size: number, x = 0, y = 0, tilt = 0) => ({ str, transform: [size, tilt, 0, size, x, y] });
  it('joins the lines set in the largest type', () => {
    expect(titleFromFirstPage([line('Annual report', 10), line('On the Shape', 24, 0, 700), line('of Water', 24, 0, 670), line('Body text', 11)])).toBe('On the Shape of Water');
  });
  it('skips sideways stamps in the margin', () => {
    expect(titleFromFirstPage([line('arXiv:1706', 20, 0, 0, 20), line('A Real Title', 17), line('body', 10)])).toBe('A Real Title');
  });
  it('gives up when everything is one size or the biggest text is long', () => {
    expect(titleFromFirstPage([line('one', 10), line('two', 10)])).toBeUndefined();
    expect(titleFromFirstPage([line('x '.repeat(120), 20), line('two', 10)])).toBeUndefined();
  });
});
