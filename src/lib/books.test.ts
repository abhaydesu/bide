import { describe, expect, it } from 'vitest';
import { bookType, describeBook } from './books';
import type { BookMetadata } from './storage';

describe('bookType', () => {
  it.each([
    ['a.epub', '', 'epub'], ['A.PDF', '', 'pdf'], ['a.mobi', '', 'mobi'], ['a.azw3', 'application/octet-stream', 'mobi'], ['a.fb2', '', 'fb2'], ['a.fb2.zip', 'application/zip', 'fb2'], ['a.cbz', '', 'cbz'],
    ['book', 'application/epub+zip', 'epub'], ['book', 'application/pdf', 'pdf'],
    ['notes.txt', 'text/plain', null], ['photos.zip', 'application/zip', null], ['a.cbr', '', null],
  ])('%s (%s) is %s', (name, type, expected) => expect(bookType({ name, type })).toBe(expected));
});

it('takes any ending off a file name', () => {
  const named = (name: string) => describeBook({ name } as BookMetadata);
  expect(named('Dune - Frank Herbert.azw3')).toEqual({ title: 'Dune', author: 'Frank Herbert' });
  expect(named('war_and_peace.fb2.zip').title).toBe('war and peace');
});
