import DOMPurify from 'dompurify';

/**
 * ol-ext writes result titles into the page as HTML, and they are made of what
 * the geocoding service returns. Keep the simple formatting that the built-in
 * providers use and drop everything else.
 */
export function sanitizeTitle(title: unknown): string {
  return DOMPurify.sanitize(String(title ?? ''), {
    ALLOWED_TAGS: ['b', 'br', 'i'],
    // DOMPurify permits data and aria attributes separately from this list.
    // A data-controller attribute would start one of our Stimulus controllers
    // with attributes chosen by the service.
    ALLOWED_ATTR: [],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
}

/**
 * Derives a search control class with sanitized titles.
 *
 * This has to happen on the class: ol-ext draws the stored search history in
 * the constructor, before the instance could be changed from outside.
 */
export function withSanitizedTitles<T extends new (...args: any[]) => any>(Base: T): T {
  return class extends Base {
    getTitle(feature: any): string {
      return sanitizeTitle(super.getTitle(feature));
    }
  };
}
