import { afterEach, describe, expect, it, vi } from 'vitest';
import { Feature } from 'ol';
import { Point } from 'ol/geom';

import { getCookie, parseHistory, updateForm } from './index';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('getCookie', () => {
  it('returns the decoded value', () => {
    vi.stubGlobal('document', { cookie: 'a=1; _redmine_gtt_permalink=15%2F135%2F34%2F0' });
    expect(getCookie('_redmine_gtt_permalink')).toBe('15/135/34/0');
    expect(getCookie('missing')).toBe('');
  });

  it('is not affected by other cookies that are not percent-encoded', () => {
    vi.stubGlobal('document', { cookie: 'other=100%; wanted=1/2/3/0' });
    expect(getCookie('wanted')).toBe('1/2/3/0');
    expect(getCookie('other')).toBe('100%');
  });
});

describe('updateForm', () => {
  it('writes the feature into the form field', () => {
    const input = { value: '' };
    vi.stubGlobal('document', { querySelector: () => input });
    updateForm({ defaults: { geocoder: '{}' } }, [new Feature(new Point([0, 0]))]);
    expect(JSON.parse(input.value).geometry).toEqual({ type: 'Point', coordinates: [0, 0] });
  });

  it('clears the form field when there are no features', () => {
    const input = { value: 'old' };
    vi.stubGlobal('document', { querySelector: () => input });
    updateForm({ defaults: { geocoder: '{}' } }, []);
    expect(input.value).toBe('');
  });
});

describe('parseHistory', () => {
  function stubHistory(...texts: string[]) {
    const items = texts.map((innerHTML) => ({ innerHTML, replaceWith: vi.fn() }));
    vi.stubGlobal('document', {
      querySelectorAll: () => items,
      createElement: () => ({ classList: { add: vi.fn() }, dataset: {} }),
    });
    return items;
  }

  it('replaces geometries and leaves text that only looks like one', () => {
    const [text, geometry] = stubHistory('see POINT(1)', 'POINT (135.5 34.25)');
    parseHistory();
    expect(text.replaceWith).not.toHaveBeenCalled();
    expect(geometry.replaceWith).toHaveBeenCalledOnce();
    expect(geometry.replaceWith.mock.calls[0][0].textContent).toBe('POINT(135.5 34.25)');
  });
});
