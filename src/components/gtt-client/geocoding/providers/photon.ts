// src/components/gtt-client/geocoding/providers/photon.ts
import SearchPhoton from 'ol-ext/control/SearchPhoton';
import { registerGeocoderProvider } from '../registry';
import { withSanitizedTitles } from '../titles';

const SafeSearch = withSanitizedTitles(SearchPhoton);

registerGeocoderProvider('photon', (providerOptions) => {
  const resolved = {
    // lang: 'en', // Force preferred language
    reverse: true, // Enable reverse geocoding
    position: true, // Priority to position
    ...providerOptions,
  };
  return { control: new SafeSearch(resolved), providerOptions: resolved };
});
