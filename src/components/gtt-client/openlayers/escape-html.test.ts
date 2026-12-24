import { describe, expect, it } from 'vitest';
import { escapeHtml } from './escape-html';

describe('escapeHtml', () => {
  it('escapes everything that has a meaning in HTML', () => {
    expect(escapeHtml(`<img src=x onerror="a('b')"> & c`)).toBe(
      '&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt; &amp; c'
    );
    expect(escapeHtml('地図 1')).toBe('地図 1');
    expect(escapeHtml(undefined)).toBe('');
  });
});
