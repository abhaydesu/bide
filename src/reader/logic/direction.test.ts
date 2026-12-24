import { expect, it } from 'vitest';
import { readsRightToLeft } from './direction';

it.each([
  [{ dir: 'rtl', language: 'ja' }, true],
  [{ dir: 'ltr', language: 'ar' }, false], // the book knows best
  [{ language: 'ar' }, true],
  [{ dir: null, language: 'he-IL' }, true],
  [{ dir: 'default', language: ['fa', 'en'] }, true],
  [{ language: 'az-Arab' }, true],
  [{ language: 'ja' }, false], // only when it says so, as many are laid out like English
  [{ language: 'en' }, false],
  [{ language: 'not a language' }, false],
  [{}, false],
])('%o', (book, expected) => expect(readsRightToLeft(book)).toBe(expected));
