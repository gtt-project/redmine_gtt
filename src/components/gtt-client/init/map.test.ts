import { describe, expect, it, vi } from 'vitest';

// Only the choice of controls matters here, so OpenLayers' map is a stand-in
// that keeps its options, and the document has just enough for the controls.
const maps = vi.hoisted(() => [] as any[]);
vi.mock('ol', async (original) => ({
  ...(await original<typeof import('ol')>()),
  Map: class { constructor(options: any) { maps.push(options); } },
}));
vi.mock('dompurify', () => ({ default: { sanitize: (html: string) => html } }));

const element = (): any => new Proxy(function () {} as any, {
  get: (target, key) => (key in target ? target[key] : key === Symbol.toPrimitive ? () => '' : element()),
  set: () => true,
  apply: () => element(),
});
vi.stubGlobal('document', { createElement: element, createTextNode: element });

const { default: Attribution } = await import('ol/control/Attribution');
const { SafeAttribution } = await import('../openlayers/attribution');
const { initMap } = await import('./map');

describe('initMap', () => {
  it('shows attributions through the sanitizing control only', () => {
    initMap({} as HTMLElement, { control: { zoom_in: '+', zoom_out: '-' } });
    const attributions = maps[0].controls.getArray().filter((control: any) => control instanceof Attribution);
    expect(attributions).toHaveLength(1);
    expect(attributions[0]).toBeInstanceOf(SafeAttribution);
  });
});
