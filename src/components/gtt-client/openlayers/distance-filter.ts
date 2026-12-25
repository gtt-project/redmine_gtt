import Feature from 'ol/Feature';
import type { Map } from 'ol';
import type { Coordinate } from 'ol/coordinate';
import { MultiLineString, Point, Polygon } from 'ol/geom';
import { fromLonLat, toLonLat } from 'ol/proj';
import type { Style } from 'ol/style';

import {
  DistanceFilter,
  readDistanceFilter,
  suggestDistances,
  writeDistanceBound,
  writeDistanceCenter,
} from '../redmine/distance-row';
import { addShapeDragging, addShapeLayer, filterForm, shapeStyles as styles } from './filter-shape';
import { circleLines, eastOf, groundDistance, MAX_DISTANCE, partAt } from './search-circle';

/**
 * Shows the distance filter of the issue list on the map: the search center
 * (#9) and the search circle, whose edge and center can be dragged (#8).
 *
 * The filter row stays the only place that holds the values. Dragging writes
 * into it, and every change of the row redraws the circle. The issue list
 * changes when the user applies the filter.
 */

export function setDistanceFilter(this: any): void {
  const map = this.map as Map;
  const form = filterForm(map);
  if (!form) {
    return;
  }
  const source = addShapeLayer(this);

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

  addShapeDragging(map, (coordinate, tolerance) => {
    const filter = readDistanceFilter();
    if (!filter?.center) {
      return null;
    }
    const center = filter.center;
    const pointer = toLonLat(coordinate);
    const part = partAt(pointer, center, filter.bounds, metersPerPixel(map, pointer), tolerance);
    if (!part) {
      return null;
    }

    // Keep the distance between the pointer and the grabbed part, so that
    // nothing jumps when the drag starts
    let move: (to: Coordinate) => void;
    if (part.type === 'edge') {
      const gap = groundDistance(pointer, center) - filter.bounds[part.bound]!;
      move = (to) => writeDistanceBound(part.bound, groundDistance(toLonLat(to), center) - gap);
    } else {
      const [x, y] = fromLonLat(center);
      const gap = [coordinate[0] - x, coordinate[1] - y];
      move = (to) => writeDistanceCenter(toLonLat([to[0] - gap[0], to[1] - gap[1]]));
    }
    return (to) => {
      move(to);
      this.distanceCenterPlaced = true;
      refresh();
    };
  });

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
