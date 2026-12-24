import { describe, expect, it, vi } from 'vitest';

vi.mock('dompurify', () => ({ default: { sanitize: (html: string) => `clean:${html}` } }));

// Stand-ins for the ol-ext controls, which need a DOM.
const { Search } = vi.hoisted(() => ({
  Search: class {
    set() {}
    getTitle(feature: any) {
      return feature.name;
    }
  },
}));
vi.mock('ol-ext/control/Search', () => ({ default: Search }));
vi.mock('ol-ext/control/SearchJSON.js', () => ({ default: Search }));
vi.mock('ol-ext/control/SearchNominatim', () => ({ default: Search }));
vi.mock('ol-ext/control/SearchPhoton', () => ({ default: Search }));

import { getGeocoderProvider, listGeocoderProviders } from './registry';
import './providers';

describe('built-in geocoder providers', () => {
  it('sanitize the titles they return', () => {
    expect(listGeocoderProviders().sort()).toEqual(['custom', 'google', 'nominatim', 'photon']);
    for (const name of listGeocoderProviders()) {
      const { control } = getGeocoderProvider(name)!({ apiKey: 'x' });
      expect(control.getTitle({ name: 'x', formatted_address: 'x' }), name).toBe('clean:x');
    }
  });
});
