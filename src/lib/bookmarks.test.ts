import { describe, expect, it } from 'vitest';
import { bookmarkOn, bookmarksInOrder } from './bookmarks';
import type { Bookmark } from './storage';

const at = (position: string | number, id = String(position)): Bookmark => ({ id, book_id: 'b', position, created_at: '2026-12-24T00:00:00.000Z' });
const page = 'epubcfi(/6/4!/4,/6/1:20,/10/1:35)';

describe('bookmarkOn', () => {
  it('finds one that was made on this page', () => expect(bookmarkOn([at(page)], page)?.id).toBe(page));
  it('and one from when the type was another size', () => {
    expect(bookmarkOn([at('epubcfi(/6/4!/4,/8/1:4,/14/1:9)')], page)).toBeDefined();
  });
  it('but not from the page before or after', () => {
    expect(bookmarkOn([at('epubcfi(/6/4!/4,/2/1:0,/6/1:20)'), at('epubcfi(/6/4!/4,/10/1:35,/12/1:2)'), at('epubcfi(/6/6!/4,/8/1:4,/9/1:9)')], page)).toBeUndefined();
  });
  it('compares pages of a PDF', () => {
    expect(bookmarkOn([at(3), at(4)], 4)?.position).toBe(4);
    expect(bookmarkOn([at(3)], 4)).toBeUndefined();
  });
  it('puts up with one it can’t read', () => expect(bookmarkOn([at('epubcfi(nonsense'), at('')], page)).toBeUndefined());
});

it('lists them in the order of the book', () => {
  expect(bookmarksInOrder([at(12), at(3)]).map(b => b.position)).toEqual([3, 12]);
  const [late, early] = ['epubcfi(/6/8!/4/2)', page];
  expect(bookmarksInOrder([at(late), at(early)]).map(b => b.position)).toEqual([early, late]);
});
