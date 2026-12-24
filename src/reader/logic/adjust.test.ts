import { describe, expect, it } from 'vitest';
import { moveEdge, passage, stepEdge, trim } from './adjust';
import { readableText } from './sentences';

const TEXT = 'The tide went out, and left the boats.\nNobody said a word.';
/** Where a piece of text is, as the ends of a highlight. */
const at = (words: string, text = TEXT): [number, number] => [text.indexOf(words), text.indexOf(words) + words.length];
const words = (ends: [number, number] | null, text = TEXT) => ends && text.slice(...ends);
const drag = (from: string, which: 'start' | 'end', to: number) => words(moveEdge(TEXT, at(from), which, to, 'en'));

describe('dragging one end of a highlight', () => {
  it('takes in whole words', () => {
    expect(drag('went', 'end', TEXT.indexOf('ut,'))).toBe('went out');
    expect(drag('went', 'start', TEXT.indexOf('ide'))).toBe('tide went');
    expect(drag('went out', 'end', TEXT.indexOf('nt out'))).toBe('went');
  });
  it('can end with a comma or a full stop', () => {
    expect(drag('went', 'end', TEXT.indexOf(',') + 1)).toBe('went out,');
    expect(drag('boats', 'end', TEXT.indexOf('\n'))).toBe('boats.');
  });
  it('doesn’t take in the space after a word', () => {
    expect(drag('went', 'end', TEXT.indexOf(' and'))).toBe('went out,');
    expect(drag('went', 'start', TEXT.indexOf(' tide'))).toBe('tide went');
  });
  it('goes on into the next paragraph', () => expect(drag('boats.', 'end', TEXT.indexOf('body'))).toBe('boats.\nNobody'));
  it('always leaves something', () => {
    expect(moveEdge(TEXT, at('went'), 'start', TEXT.indexOf('boats'), 'en')).toBeNull();
    expect(moveEdge(TEXT, at('went'), 'end', 0, 'en')).toBeNull();
  });
  it('knows words that have no spaces between them', () => {
    const text = '吾輩は猫である';
    expect(words(moveEdge(text, at('吾輩', text), 'end', text.indexOf('猫') + 1, 'ja'), text)).toBe('吾輩は猫');
  });
});

describe('moving one end by a word', () => {
  const step = (from: string, which: 'start' | 'end', by: 1 | -1) => words(stepEdge(TEXT, at(from), which, by, 'en'));
  it('adds and takes away', () => {
    expect(step('went', 'end', 1)).toBe('went out');
    expect(step('went out', 'end', -1)).toBe('went');
    expect(step('went', 'start', -1)).toBe('tide went');
    expect(step('tide went', 'start', 1)).toBe('went');
  });
  it('crosses into another paragraph', () => {
    expect(step('boats.', 'end', 1)).toBe('boats.\nNobody');
    expect(step('Nobody', 'start', -1)).toBe('.\nNobody');
  });
  it('stops at the last word there is', () => {
    expect(step('went', 'end', -1)).toBeNull();
    expect(step('went', 'start', 1)).toBeNull();
    expect(step('The', 'start', -1)).toBeNull();
    expect(step('word.', 'end', 1)).toBeNull();
  });
});

it('leaves out spaces at the ends', () => expect(trim(' a b\n', 0, 5)).toEqual([1, 4]));

describe('from a place on the page and back', () => {
  document.body.innerHTML = '<p>One <b>two</b><sup><a href="#n">1</a></sup> three</p><p>four<br>five &amp; si\u00adx</p>';
  const readable = readableText(document);
  const [one, two] = document.querySelectorAll('p');

  it('knows how far into the text any place is', () => {
    expect(readable.text.slice(0, readable.toOffset(document.querySelector('b')!.firstChild!, 1))).toBe('One t');
    expect(readable.text.slice(readable.toOffset(two, 0))).toMatch(/^four/);
    expect(readable.text.slice(readable.toOffset(document.querySelector('sup a')!.firstChild!, 0))).toMatch(/^ three/); // not read, so what comes next
    expect(readable.toOffset(document.body, document.body.childNodes.length)).toBe(readable.text.length);
  });
  it('writes down what’s in between, without note numbers', () => {
    const range = document.createRange();
    range.setStart(one.firstChild!, 0);
    range.setEnd(two.lastChild!, two.lastChild!.textContent!.length);
    expect(passage(range)).toBe('One two three\n\nfour\nfive & six');
  });
});
