import { describe, expect, it } from 'vitest';
import { isNoteLink, noteAt } from './footnotes';

const page = (body: string) => new DOMParser().parseFromString(
  `<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>x</title></head><body>${body}</body></html>`, 'application/xhtml+xml');
const link = (body: string) => page(body).querySelector('a[href]')!;
const read = (body: string, id = 'n1') => {
  const doc = page(body);
  return noteAt(doc.getElementById(id)!)?.map(p => p.map(run => (run.italic ? `_${run.text}_` : run.text)).join('')) ?? null;
};

describe('isNoteLink', () => {
  it.each([
    ['marked as one', '<p>Sea<a epub:type="noteref" href="n.xhtml#n1">see the note</a></p>'],
    ['marked with a role', '<p>Sea<a role="doc-noteref" href="#n1">1</a></p>'],
    ['raised inside', '<p>Sea<a href="#n1"><sup>1</sup></a></p>'],
    ['raised outside', '<p>Sea<sup><a href="#n1">12</a></sup></p>'],
    ['in brackets', '<p>Sea<a href="#n1">[1]</a></p>'],
    ['only by where it leads', '<p>Sea,<a href="c.xhtml#linknote-1.4" id="linknoteref-1.4">4</a> and land</p>'],
    ['a star', '<p>Sea<a href="#n1">*</a></p>'],
  ])('%s', (_, body) => expect(isNoteLink(link(body))).toBe(true));
  it('raised by a style', () => {
    document.body.innerHTML = '<p>Sea<a style="vertical-align: super" href="#n1">1</a></p>';
    expect(isNoteLink(document.querySelector('a')!)).toBe(true);
  });
  it.each([
    ['a link in words', '<p>Turn to <a href="c2.xhtml#top">the second chapter</a></p>'],
    ['a page in an index', '<p>Whales, <a href="c2.xhtml#p12">12</a></p>'],
    ['the way back from a note', '<p id="n1"><a href="c1.xhtml#r1"><sup>1</sup></a> The sea.</p>'],
    ['the way back in words', '<p>4 (<a href="c.xhtml#linknoteref-1.4">4</a>) The sea.</p>'],
    ['marked as the way back', '<p>The sea. <a role="doc-backlink" href="#r1">[1]</a></p>'],
    ['a whole chapter', '<p>Sea<sup><a href="c2.xhtml">2</a></sup></p>'],
  ])('not %s', (_, body) => expect(isNoteLink(link(body))).toBe(false));
});

describe('noteAt', () => {
  it('reads an aside, paragraph by paragraph, keeping italics', () => {
    expect(read('<aside id="n1"><p>See <i>Moby Dick</i>,\n   chapter 3.</p><p>Or not.</p></aside><p>More</p>')).toEqual(['See _Moby Dick_, chapter 3.', 'Or not.']);
  });
  it('drops the number and the way back', () => {
    expect(read('<ol><li id="n1"><p>The sea. <a role="doc-backlink" href="#r1">↩</a></p></li><li>Two</li></ol>')).toEqual(['The sea.']);
    expect(read('<p><a id="n1" href="c1.xhtml#r1">[1]</a> The sea.</p><p><a href="#r2">[2]</a> The land.</p>')).toEqual(['The sea.']);
    expect(read('<p id="n1"><a href="#r1">1</a>. The sea.</p>')).toEqual(['The sea.']);
  });
  it('drops a line that only leads back', () => {
    expect(read('<p><a id="n1"></a></p><p>4 (<a href="#linknoteref-1">return</a>)<br/> [ See Dr. Robertson.]</p>')).toEqual(['[ See Dr. Robertson.]']);
  });
  it('looks just after an empty marker, or one on a line of its own', () => {
    expect(read('<a id="n1"></a><p>The sea.</p>')).toEqual(['The sea.']);
    expect(read('<p id="n1"><a href="#r1">[1]</a></p><p>The sea.</p>')).toEqual(['The sea.']);
    expect(read('<dl><dt id="n1">1</dt><dd>The sea.</dd></dl>')).toEqual(['The sea.']);
  });
  it('gives up when it’s a whole chapter, or nothing', () => {
    expect(read(`<section id="n1">${'<p>All at sea again.</p>'.repeat(400)}</section>`)).toBeNull();
    expect(read('<p id="n1"> </p>')).toBeNull();
  });
});
