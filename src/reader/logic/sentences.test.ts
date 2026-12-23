import { describe, expect, it } from 'vitest';
import { readableText, splitSentences } from './sentences';

const texts = (text: string, lang = 'en') => splitSentences(text, lang).map(s => text.slice(s.start, s.end));

describe('splitSentences', () => {
  it('splits where a reader would pause', () => {
    expect(texts('Call me Ishmael. Some years ago, I went to sea! Why? ')).toEqual(['Call me Ishmael.', 'Some years ago, I went to sea!', 'Why?']);
  });
  it('keeps titles and initials with the name', () => {
    expect(texts('Mr. Bennet was odd. Dr. J. Watson agreed.')).toEqual(['Mr. Bennet was odd.', 'Dr. J. Watson agreed.']);
  });
  it('treats separate blocks as separate sentences', () => {
    expect(texts('Chapter One\nIt began.')).toEqual(['Chapter One', 'It began.']);
  });
  it('breaks up very long sentences, which some voices cut off', () => {
    const long = `${'and then he walked on, '.repeat(40)}home.`;
    const parts = texts(long);
    expect(parts.length).toBeGreaterThan(2);
    expect(Math.max(...parts.map(p => p.length))).toBeLessThanOrEqual(260);
    expect(parts.join(' ').replace(/\s+/g, ' ')).toBe(long);
  });
  it('finds nothing in nothing', () => expect(texts('  \n ')).toEqual([]));
});

describe('readableText', () => {
  it('collects what’s worth hearing and can point back at it', () => {
    const doc = new DOMParser().parseFromString('<body><h1>One</h1><script>x</script><p>Two <b>bold</b> words<sup><a href="#n">3</a></sup>.</p></body>', 'text/html');
    const { text, toRange } = readableText(doc);
    expect(text.replace(/\n+/g, '|')).toBe('One|Two bold words.|');
    const at = text.indexOf('bold');
    expect(toRange(at, at + 10).toString()).toBe('bold words');
  });
});
