import { describe, expect, it } from 'vitest';
import { cleanMarkup } from './sanitize';

const page = (body: string, head = '') => `<html xmlns="http://www.w3.org/1999/xhtml"><head>${head}</head><body>${body}</body></html>`;
const clean = (body: string, head?: string) => cleanMarkup(page(body, head), 'application/xhtml+xml');

describe('cleanMarkup', () => {
  it('removes anything that can run code', () => {
    const out = clean('<script>steal()</script><p onclick="steal()" ONMOUSEOVER="x()">Hello</p><iframe src="x.html"></iframe><object data="x"></object><embed src="x"/>');
    expect(out).toContain('Hello');
    expect(out).not.toMatch(/script|onclick|onmouseover|iframe|object|embed/i);
  });
  it('removes javascript: links however they’re written, and keeps real ones', () => {
    const out = clean('<a href=" java\nscript:steal()">a</a><a href="JAVASCRIPT:x">b</a><a href="data:text/html,x">c</a><a href="c2.xhtml#n1">d</a><a href="https://example.org">e</a>');
    expect(out).not.toMatch(/steal|javascript|data:text/i);
    expect(out).toContain('c2.xhtml#n1');
    expect(out).toContain('https://example.org');
  });
  it('removes redirects, base addresses and forms that post away', () => {
    const out = clean('<form action="https://evil.example"><input name="a"/></form>', '<meta http-equiv="refresh" content="0;url=https://evil.example"/><base href="https://evil.example/"/><meta charset="utf-8"/>');
    expect(out).not.toContain('evil.example');
    expect(out).toContain('charset');
  });
  it('cleans drawings too', () => {
    const out = cleanMarkup('<svg xmlns="http://www.w3.org/2000/svg" onload="x()"><script>x()</script><circle r="4"/></svg>', 'image/svg+xml');
    expect(out).not.toMatch(/onload|script/);
    expect(out).toContain('circle');
  });
  it('doesn’t shift the elements after something it removed, which would move highlights', () => {
    const doc = new DOMParser().parseFromString(clean('<script>x()</script><p>First</p>'), 'application/xhtml+xml');
    expect(doc.body.children[1].textContent).toBe('First');
  });
  it('keeps images, styles and structure', () => {
    const out = clean('<section epub:type="chapter" xmlns:epub="http://www.idpf.org/2007/ops"><img src="a.jpg" alt="A boat"/></section>', '<link rel="stylesheet" href="book.css"/>');
    expect(out).toContain('a.jpg');
    expect(out).toContain('book.css');
    expect(out).toContain('epub:type="chapter"');
  });
  it('reads broken XHTML as HTML rather than showing an error', () => {
    const out = cleanMarkup('<html><body><p>One<br>Two & three<script>x()</script></body></html>', 'application/xhtml+xml');
    expect(out).toContain('Two');
    expect(out).not.toContain('x()');
  });
});
