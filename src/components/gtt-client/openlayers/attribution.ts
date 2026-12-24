import DOMPurify from 'dompurify';
import Attribution from 'ol/control/Attribution';
import type { Options } from 'ol/control/Attribution';

/**
 * OpenLayers writes attributions into the page as HTML. They do not only come
 * from the layer configuration: style and TileJSON documents of other servers
 * bring their own. Keep links, logos and simple formatting, drop the rest.
 */
export function sanitizeAttribution(html: unknown): string {
  return DOMPurify.sanitize(String(html ?? ''), {
    ALLOWED_TAGS: ['a', 'b', 'br', 'em', 'i', 'img', 'small', 'span', 'strong'],
    ALLOWED_ATTR: ['href', 'title', 'target', 'rel', 'src', 'alt', 'width', 'height'],
    // a data-controller attribute would start one of our Stimulus controllers
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
}

/**
 * The attribution control with sanitized content. OpenLayers has no public
 * hook for this, so the method that collects the attributions is wrapped. A
 * test makes sure that OpenLayers still has and uses it.
 */
export class SafeAttribution extends Attribution {
  constructor(options?: Options) {
    super(options);
    const self = this as any;
    const collect = self.collectSourceAttributions_.bind(this);
    // The control collects on every frame, the texts hardly ever change.
    const cache = new Map<unknown, string>();
    const clean = (html: unknown): string => {
      let result = cache.get(html);
      if (result === undefined) {
        result = sanitizeAttribution(html);
        cache.set(html, result);
      }
      return result;
    };
    // an attribution can be a string or a promise of one
    self.collectSourceAttributions_ = (frameState: unknown) =>
      collect(frameState).map((item: unknown) => Promise.resolve(item).then(clean));
  }
}
