import { beforeEach, describe, expect, it, vi } from 'vitest';

// The real sanitizer needs a DOM; what matters here is that every attribution
// goes through it with the restricted lists.
const sanitize = vi.hoisted(() => vi.fn((html: string, _options?: any) => `clean:${html}`));
vi.mock('dompurify', () => ({ default: { sanitize } }));

// Just enough DOM for the control.
class FakeElement {
  children: FakeElement[] = [];
  style: Record<string, string> = {};
  innerHTML = '';
  textContent = '';
  className = '';
  classList = { add() {}, remove() {}, toggle() {} };
  get lastChild() { return this.children[this.children.length - 1] ?? null; }
  appendChild(child: FakeElement) { this.children.push(child); return child; }
  removeChild(child: FakeElement) { this.children = this.children.filter((c) => c !== child); }
  remove() {}
  setAttribute() {}
  addEventListener() {}
}
vi.stubGlobal('document', { createElement: () => new FakeElement() });

const { SafeAttribution, sanitizeAttribution } = await import('./attribution');

beforeEach(() => sanitize.mockClear());

describe('sanitizeAttribution', () => {
  it('keeps links but no scripts, handlers or data attributes', () => {
    sanitizeAttribution('x');
    const options = sanitize.mock.calls[0][1];
    expect(options.ALLOWED_TAGS).toContain('a');
    expect(options.ALLOWED_TAGS).not.toContain('script');
    expect(options.ALLOWED_ATTR).toContain('href');
    expect(options.ALLOWED_ATTR.filter((name: string) => /^(on|style|class|id)/.test(name))).toEqual([]);
    expect(options.ALLOW_DATA_ATTR).toBe(false);
    expect(options.ALLOW_ARIA_ATTR).toBe(false);
  });
});

describe('SafeAttribution', () => {
  it('writes sanitized attributions only', async () => {
    const control = new SafeAttribution({ collapsible: false }) as any;
    const layer = { getAttributions: () => ['one', Promise.resolve('two')] };
    control.getMap = () => ({ getAllLayers: () => [layer] });

    // the method OpenLayers itself calls when it renders
    await control.updateElement_({});
    expect(control.ulElement_.children.map((li: FakeElement) => li.innerHTML)).toEqual(['clean:one', 'clean:two']);

    await control.updateElement_({});
    expect(sanitize).toHaveBeenCalledTimes(2);
  });
});
