// src/components/gtt-client/geocoding/providers/custom.ts
import SearchGTT from '../SearchGTT';
import { registerGeocoderProvider } from '../registry';
import { withSanitizedTitles } from '../titles';

const SafeSearch = withSanitizedTitles(SearchGTT);

registerGeocoderProvider('custom', (providerOptions) => {
  const resolved = { ...providerOptions };
  return { control: new SafeSearch(resolved), providerOptions: resolved };
});
