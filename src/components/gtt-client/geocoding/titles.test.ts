import { describe, expect, it, vi } from 'vitest';

// The real sanitizer needs a DOM; what matters here is that every title goes
// through it with the restricted set of tags.
const sanitize = vi.hoisted(() => vi.fn((html: string, _options?: object) => `clean:${html}`));
vi.mock('dompurify', () => ({ default: { sanitize } }));

import { sanitizeTitle, withSanitizedTitles } from './titles';

describe('sanitizeTitle', () => {
  it('allows simple formatting only', () => {
    expect(sanitizeTitle('<i>x</i>')).toBe('clean:<i>x</i>');
    expect(sanitize).toHaveBeenLastCalledWith('<i>x</i>', {
      ALLOWED_TAGS: ['b', 'br', 'i'],
      ALLOWED_ATTR: [],
      ALLOW_DATA_ATTR: false,
      ALLOW_ARIA_ATTR: false,
    });
    expect(sanitizeTitle(undefined)).toBe('clean:');
  });
});

describe('withSanitizedTitles', () => {
  it('applies while the constructor draws the search history', () => {
    class Search {
      drawn: string;
      constructor(history: any) {
        this.drawn = this.getTitle(history);
      }
      getTitle(feature: any) {
        return feature.name;
      }
    }
    const SafeSearch = withSanitizedTitles(Search);
    expect(new SafeSearch({ name: 'x' }).drawn).toBe('clean:x');
  });
});
