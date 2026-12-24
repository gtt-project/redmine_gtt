import { describe, expect, it } from 'vitest';
import { setLayerName, showPlainNameInTooltip } from './layer-names';

const NAME = 'Roads & <i>paths</i>';

function namedLayer() {
  const layer = new Map<string, unknown>();
  setLayerName(layer, NAME);
  return layer;
}

describe('layer names', () => {
  it('escapes the title, which the layer switcher writes as HTML', () => {
    expect(namedLayer().get('title')).toBe('Roads &amp; &lt;i&gt;paths&lt;/i&gt;');
  });

  it('shows the plain name in the tooltip', () => {
    const label = { title: 'Roads &amp; paths' };
    showPlainNameInTooltip({ layer: namedLayer(), li: { querySelector: () => label } });
    expect(label.title).toBe(NAME);
  });

  it('leaves layers without a name alone', () => {
    const label = { title: 'Other' };
    showPlainNameInTooltip({ layer: new Map(), li: { querySelector: () => label } });
    expect(label.title).toBe('Other');
  });
});
