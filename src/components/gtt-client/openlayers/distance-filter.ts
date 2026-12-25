import Feature from 'ol/Feature';
import type { Map, MapBrowserEvent } from 'ol';
import type { Coordinate } from 'ol/coordinate';
import { noModifierKeys, primaryAction } from 'ol/events/condition';
import { MultiLineString, Point, Polygon } from 'ol/geom';
import { Pointer as PointerInteraction } from 'ol/interaction';
import { Vector as VectorLayer } from 'ol/layer';
import { fromLonLat, toLonLat } from 'ol/proj';
import { Vector as VectorSource } from 'ol/source';
import { Circle, Fill, Stroke, Style } from 'ol/style';

import {
  DistanceFilter,
  readDistanceFilter,
  suggestDistances,
  writeDistanceBound,
  writeDistanceCenter,
} from '../redmine/distance-row';
import { circleLines, CirclePart, eastOf, groundDistance, MAX_DISTANCE, partAt } from './search-circle';

/**
 * Shows the distance filter of the issue list on the map: the search center
 * (#9) and the search circle, whose edge and center can be dragged (#8).
 *
 * The filter row stays the only place that holds the values. Dragging writes
 * into it, and every change of the row redraws the circle. The issue list
 * changes when the user applies the filter.
 */

const COLOR = '#1a5fb4';
const TOLERANCE = { mouse: 8, touch: 20 };

const styles = {
  area: new Style({ fill: new Fill({ color: 'rgba(26, 95, 180, 0.08)' }) }),
  // a white line below the colored one keeps the circle visible on any map
  edge: [
    new Style({ stroke: new Stroke({ color: 'rgba(255, 255, 255, 0.8)', width: 5 }) }),
    new Style({ stroke: new Stroke({ color: COLOR, width: 2 }) }),
  ],
  handle: new Style({
    image: new Circle({
      radius: 7,
      fill: new Fill({ color: '#fff' }),
      stroke: new Stroke({ color: COLOR, width: 2 }),
    }),
  }),
  center: new Style({
    image: new Circle({
      radius: 7,
      fill: new Fill({ color: COLOR }),
      stroke: new Stroke({ color: '#fff', width: 2 }),
    }),
  }),
};

export function setDistanceFilter(this: any): void {
  const map = this.map as Map;
  const form = document.querySelector('#query_form');
  if (!form || !map.getTargetElement()?.closest('fieldset#location')) {
    return;
  }

  const source = new VectorSource();
  const layer = new VectorLayer({ source });
  layer.set('displayInLayerSwitcher', false);
  map.addLayer(layer);
  this.searchCircle = source;

  const refresh = () => {
    source.clear();
    const filter = readDistanceFilter();
    if (filter && !filter.center) {
      filter.center = viewCenter(map);
      writeDistanceCenter(filter.center);
    }
    if (filter) {
      source.addFeatures(filterFeatures(filter));
    }
  };

  // The center of an applied filter stays when the map moves, so that the
  // circle keeps matching the list. Only a new filter follows the map.
  this.distanceCenterPlaced = !!readDistanceFilter()?.center;

  addDragInteraction(map, refresh, () => { this.distanceCenterPlaced = true; });

  form.addEventListener('input', refresh);
  // Adding the filter or changing the operator: core has updated the row by
  // the time the event reaches the form.
  form.addEventListener('change', (evt) => {
    const target = evt.target as HTMLElement;
    if (target.matches('#add_filter_select, #cb_distance, #operators_distance')) {
      const meters = suggestedRadius(map);
      if (meters) {
        suggestDistances(meters);
      }
    }
    refresh();
  });
  // runs after syncSpatialFilters, which may have moved the center
  map.on('moveend', refresh);
  refresh();
}

function viewCenter(map: Map): [number, number] {
  return toLonLat(map.getView().getCenter()!) as [number, number];
}

/** Ground size of a map pixel at a position, in meters. */
function metersPerPixel(map: Map, position: Coordinate): number {
  return map.getView().getResolution()! * Math.cos((position[1] * Math.PI) / 180);
}

/** A circle that fits well into the visible map; null when the map is hidden. */
function suggestedRadius(map: Map): number | null {
  const size = Math.min(...(map.getSize() ?? [0]));
  return size > 0 ? (size / 4) * metersPerPixel(map, viewCenter(map)) : null;
}

function filterFeatures({ operator, bounds, center }: DistanceFilter): Feature[] {
  if (!center) {
    return [];
  }
  const features: Feature[] = [];
  const add = (geometry: Point | Polygon | MultiLineString, style: Style | Style[]) => {
    const feature = new Feature(geometry);
    feature.setStyle(style);
    features.push(feature);
  };

  const radii = bounds.filter((radius) => radius !== null && radius < MAX_DISTANCE) as number[];
  const circles = radii.map((radius) =>
    circleLines(center, radius).map((line) => line.map((point) => fromLonLat(point))));

  // Shade the searched area where it is a closed shape
  const closed = circles.every((lines) => lines.length === 1);
  if (closed && operator === '<=' && radii.length === 1) {
    add(new Polygon([circles[0][0]]), styles.area);
  } else if (closed && operator === '><' && radii.length === 2 && radii[0] < radii[1]) {
    add(new Polygon([circles[1][0], circles[0][0]]), styles.area);
  }

  circles.forEach((lines) => add(new MultiLineString(lines), styles.edge));
  radii.forEach((radius) => add(new Point(fromLonLat(eastOf(center, radius))), styles.handle));
  add(new Point(fromLonLat(center)), styles.center);
  return features;
}

/**
 * Pointer interaction to drag the circle's edge or center. OpenLayers sends
 * mouse, pen and touch input through the same events; fingers only get a
 * larger area to hit.
 */
function addDragInteraction(map: Map, refresh: () => void, onPlaced: () => void): void {
  let part: CirclePart | null = null;
  // Distance between the pointer and the dragged part, so that nothing jumps
  // when the drag starts
  let grabX = 0;
  let grabY = 0;
  let grabRadius = 0;
  let cursor = '';

  const find = (evt: MapBrowserEvent) => {
    const filter = readDistanceFilter();
    if (!filter?.center) {
      return null;
    }
    const pointer = toLonLat(evt.coordinate);
    const isTouch = (evt.originalEvent as PointerEvent).pointerType === 'touch';
    const tolerance = isTouch ? TOLERANCE.touch : TOLERANCE.mouse;
    const hit = partAt(pointer, filter.center, filter.bounds, metersPerPixel(map, pointer), tolerance);
    return hit && { hit, pointer, center: filter.center, bounds: filter.bounds };
  };

  // Other handlers set the cursor as well, so only take back our own
  const setCursor = (value: string) => {
    const style = map.getTargetElement()?.style;
    if (!style) {
      return;
    }
    if (value || style.cursor === cursor) {
      style.cursor = value;
    }
    cursor = value;
  };

  map.addInteraction(new PointerInteraction({
    handleDownEvent: (evt) => {
      const found = primaryAction(evt) && noModifierKeys(evt) ? find(evt) : null;
      if (!found) {
        return false;
      }
      part = found.hit;
      if (part.type === 'edge') {
        grabRadius = groundDistance(found.pointer, found.center) - found.bounds[part.bound]!;
      } else {
        const position = fromLonLat(found.center);
        grabX = evt.coordinate[0] - position[0];
        grabY = evt.coordinate[1] - position[1];
      }
      setCursor('grabbing');
      return true;
    },
    handleDragEvent: (evt) => {
      const center = readDistanceFilter()?.center;
      // a second finger pinches the map, it does not drag the circle
      if (!part || !center || (evt.activePointers?.length ?? 1) > 1) {
        return;
      }
      if (part.type === 'edge') {
        writeDistanceBound(part.bound, groundDistance(toLonLat(evt.coordinate), center) - grabRadius);
      } else {
        writeDistanceCenter(toLonLat([evt.coordinate[0] - grabX, evt.coordinate[1] - grabY]));
      }
      onPlaced();
      refresh();
    },
    handleUpEvent: () => {
      part = null;
      setCursor('');
      return false;
    },
    handleMoveEvent: (evt) => {
      setCursor(find(evt) ? 'grab' : '');
    },
  }));
}
