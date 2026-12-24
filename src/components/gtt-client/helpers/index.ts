import { Map, Feature } from 'ol';
import { Geometry, Point } from 'ol/geom';
import { GeoJSON, WKT } from 'ol/format';
import { FeatureCollection } from 'geojson';
import { FeatureLike } from 'ol/Feature';
import { transform } from 'ol/proj';

import { evaluateComparison } from './comparison';
export { evaluateComparison };

import { GttEvent } from '../events';

/**
 * Get the value of a cookie by its name.
 *
 * @param cname - The name of the cookie.
 * @returns The value of the cookie or an empty string if not found.
 */
export const getCookie = (cname: string): string => {
  const name = cname + '=';
  const cookie = document.cookie
    .split(';')
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(name));

  if (!cookie) {
    return '';
  }

  // Decode this cookie only: other cookies on the page may hold anything,
  // including text that is not valid percent-encoding.
  const value = cookie.substring(name.length);
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

/**
 * Convert radians to degrees.
 *
 * @param radians - The value in radians to convert.
 * @returns The value in degrees.
 */
export const radiansToDegrees = (radians: number): number => {
  const degrees = radians * (180 / Math.PI);
  return (degrees + 360) % 360;
};

/**
 * Convert degrees to radians.
 *
 * @param degrees - The value in degrees to convert.
 * @returns The value in radians.
 */
export const degreesToRadians = (degrees: number): number => degrees * (Math.PI / 180);

/**
 * Get the map size, taking into account the possibility of width or height being 0.
 *
 * @param map - The OpenLayers Map object.
 * @returns An array containing the width and height of the map.
 */
export const getMapSize = (map: Map): number[] => {
  const [width, height] = map.getSize() ?? [0, 0];

  if (width <= 0 || height <= 0) {
    const target = map.getTarget() as HTMLElement;
    return [target.clientWidth, target.clientHeight];
  }

  return [width, height];
};

/**
 * Find the input of the issue form attribute whose label contains the
 * given field name.
 *
 * @param fieldName - The (localized) field name to look for in the labels.
 * @returns The input element or null if no label matches.
 */
export function findFieldInput(fieldName: string): HTMLInputElement | null {
  let input: HTMLInputElement | null = null;
  document.querySelectorAll(`#issue-form #attributes label`).forEach(element => {
    if (element.innerHTML.includes(fieldName)) {
      input = element.parentNode?.querySelector('p')?.querySelector('input') ?? null;
    }
  });
  return input;
}

/**
 * Get the value of a nested property in an object using a path.
 *
 * @param obj - The object to get the value from.
 * @param path - The path to the property in the object, either as a string or an array of strings.
 * @param def - An optional default value to return if the property is not found.
 * @returns The value of the property or the default value if not found.
 */
export const getObjectPathValue = (obj: any, path: string | Array<string>, def: any = null) => {
  const pathArr = Array.isArray(path)
    ? path
    : path.split('.').flatMap((key) => key.split(/\[([^}]+)\]/g).filter(Boolean));
  return pathArr.reduce((acc, key) => acc?.[key], obj) ?? def;
};

/**
 * Update the form with the provided feature data.
 *
 * @param mapObj - The map object containing settings.
 * @param features - The features to update the form with.
 * @param updateAddressFlag - A flag to update the address field with reverse geocoding, default is false.
 */
export function updateForm(mapObj: any, features: FeatureLike[] | null, updateAddressFlag: boolean = false, emitEvent: boolean = true):void {

  const geom = document.querySelector('#geom') as HTMLInputElement;
  if (!geom) {
    return;
  }

  if (features == null || features.length === 0) {
    // Clear the geom input field
    geom.value = '';
    if (emitEvent) {
      mapObj.events?.emit(GttEvent.GeometryChange, {
        client: mapObj,
        map: mapObj.map,
        feature: null,
        features: [],
      });
    }
    return;
  }

  const writer = new GeoJSON()
  // Convert to Feature<Geometry> type for GeoJSON writer
  const new_features: Feature<Geometry>[] = features.map((feature => {
    return new Feature<Geometry>({geometry: feature.getGeometry() as Geometry})
  }))
  const geojson_str = writer.writeFeatures(new_features, {
    featureProjection: 'EPSG:3857',
    dataProjection: 'EPSG:4326'
  })
  const geojson = JSON.parse(geojson_str) as FeatureCollection
  geom.value = JSON.stringify(geojson.features[0])

  if (emitEvent) {
    mapObj.events?.emit(GttEvent.GeometryChange, {
      client: mapObj,
      map: mapObj.map,
      feature: geojson.features[0] ?? null,
      features: features as Feature[],
    });
  }

  const geocoder = JSON.parse(mapObj.defaults.geocoder)
  if (updateAddressFlag && geocoder.address_field_name && features && features.length > 0) {
    const addressInput = findFieldInput(geocoder.address_field_name)
    if (addressInput) {
      // Todo: only works with point geometries for now for the last geometry
      const geom = features[features.length - 1].getGeometry() as Point
      if (geom?.getType() !== 'Point') {
        return
      }
      let coords = geom.getCoordinates()
      coords = transform(coords, 'EPSG:3857', 'EPSG:4326')
      const reverse_geocode_url = geocoder.reverse_geocode_url.replace("{lon}", coords[0].toString()).replace("{lat}", coords[1].toString())
      fetch(reverse_geocode_url)
        .then(response => response.json())
        .then(data => {
          const check = evaluateComparison(getObjectPathValue(data, geocoder.reverse_geocode_result_check_path),
            geocoder.reverse_geocode_result_check_operator,
            geocoder.reverse_geocode_result_check_value)
          const districtInput = findFieldInput(geocoder.district_field_name)
          const address = getObjectPathValue(data, geocoder.reverse_geocode_result_address_path)
          let foundDistrict = false
          if (check && address) {
            addressInput.value = address
            if (districtInput) {
              const district = getObjectPathValue(data, geocoder.reverse_geocode_result_district_path)
              if (district) {
                const regexp = new RegExp(geocoder.reverse_geocode_result_district_regexp)
                const match = regexp.exec(district)
                if (match && match.length === 2) {
                  districtInput.value = match[1]
                  foundDistrict = true
                }
              }
            }
          } else {
            addressInput.value = geocoder.empty_field_value
          }
          if (!foundDistrict) {
            if (districtInput) {
              districtInput.value = ''
            }
          }
        })
    }
  }

}

/**
 * Store the current map view (zoom/center/rotation) as permalink cookie so
 * the view can be restored on the next page load (see zoomToExtent).
 *
 * The spatial filter synchronisation that used to live here moved to
 * redmine/filters.ts (syncSpatialFilters).
 */
export function updatePermalinkCookie(this: any): void {
  const view = this.map.getView()
  const center = transform(view.getCenter(), 'EPSG:3857', 'EPSG:4326')
  const hash = view.getZoom() + '/' +
    Math.round(center[0] * 1000000) / 1000000 + '/' +
    Math.round(center[1] * 1000000) / 1000000 + '/' +
    view.getRotation()
  document.cookie = [
    '_redmine_gtt_permalink=' + hash,
    'path=' + window.location.pathname
  ].join(';')
}

/**
 * Parse the history of the page for WKT strings and replace them with formatted links.
 */
export function parseHistory() {
  const historyItems = document.querySelectorAll('div#history ul.details i');

  const regex = /\b(?:POINT|LINESTRING|POLYGON)\b\s?\({1,}[-]?\d+([,. ]\s?[-]?\d+)*\){1,}/gi;
  const dataProjection = 'EPSG:4326';
  const featureProjection = 'EPSG:3857';

  const parseAndFormatWKT = (wkt: string) => {
    const feature = new WKT().readFeature(wkt, { dataProjection, featureProjection });
    if (!feature) {
      return wkt;
    }
    let formattedWKT = new WKT().writeFeature(feature, { dataProjection, featureProjection, decimals: 5 });

    if (formattedWKT.length > 30) {
      const parts = formattedWKT.split(' ');
      formattedWKT = `${parts[0]}...${parts[parts.length - 1]}`;
    }

    return formattedWKT;
  };

  historyItems.forEach((item: Element) => {
    const match = item.innerHTML.match(regex);

    if (match !== null) {
      let wkt: string;
      try {
        wkt = parseAndFormatWKT(match.join(''));
      } catch {
        // Not a geometry after all, e.g. a subject that mentions "POINT(1)"
        return;
      }

      const link = document.createElement('a');
      link.href = '#';
      link.classList.add('wkt');
      link.dataset.feature = match.join('');
      link.textContent = wkt;

      // Replace current node with new link.
      item.replaceWith(link);
    }
  });
}

/**
 * Format length in meters or kilometers.
 * @param length
 * @returns
 */
export function formatLength(length: number): string {
  if (length < 1000) {
    return length.toFixed(0) + ' m';
  } else {
    return (length / 1000).toFixed(2) + ' km';
  }
}

/**
 * Format area in square meters or square kilometers.
 * @param area
 * @returns
 */
export function formatArea(area: number): string {
  if (area < 10000) {
    return area.toFixed(1) + ' m<sup>2</sup>';
  } else {
    return (area / 1000000).toFixed(2) + ' km<sup>2</sup>';
  }
}


