// src/components/gtt-client/geocoding/providers/google.ts
import SearchGoogle from '../SearchGoogle';
import { registerGeocoderProvider } from '../registry';
import { withSanitizedTitles } from '../titles';

const SafeSearch = withSanitizedTitles(SearchGoogle);

registerGeocoderProvider('google', (providerOptions) => {
  const resolved = {
    reverse: true, // Enable reverse geocoding
    ...providerOptions,
  };
  return { control: new SafeSearch(resolved), providerOptions: resolved };
});
