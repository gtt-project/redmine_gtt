import Feature from 'ol/Feature';
import type { Map } from 'ol';
import { Extent, getCenter, getWidth } from 'ol/extent';
import { LineString, Point, Polygon } from 'ol/geom';
import { fromExtent } from 'ol/geom/Polygon';
import { get as getProjection, transformExtent } from 'ol/proj';

import { Bbox, readSelectedArea, writeSelectedArea } from '../redmine/bbox-row';
import { addShapeDragging, addShapeLayer, filterForm, shapeStyles } from './filter-shape';
import { boxPartAt, dragBox } from './selection-box';

/**
 * Shows the "Selected area" of the location filter on the map (#19). Its
 * sides and corners change the size, its center moves the box.
 *
 * Like for the distance filter, the filter row holds the value, and the
 * issue list changes when the user applies the filter.
 */
export function setBoxFilter(this: any): void {
  const map = this.map as Map;
  const form = filterForm(map);
  if (!form) {
    return;
  }
  const source = addShapeLayer(this);

  const refresh = () => {
    source.clear();
    let area = readSelectedArea();
    if (area && !area.box) {
      suggestBox(map);
      area = readSelectedArea();
    }
    if (area?.box) {
      source.addFeatures(boxFeatures(toMap(area.box), area.operator));
    }
  };

  addShapeDragging(map, (pointer, tolerance) => {
    const area = readSelectedArea();
    if (!area?.box) {
      return null;
    }
    const box = toMap(area.box);
    // The map repeats to the left and right: use the box next to the pointer
    const world = getWidth(getProjection('EPSG:3857')!.getExtent());
    const shift = Math.round((pointer[0] - getCenter(box)[0]) / world) * world;
    const position = [pointer[0] - shift, pointer[1]];
    const part = boxPartAt(position, box, tolerance * map.getView().getResolution()!);
    return part && ((to) => {
      writeSelectedArea(toLonLat(dragBox(box, part, [to[0] - pointer[0], to[1] - pointer[1]])));
      refresh();
    });
  });

  form.addEventListener('change', refresh);
  // The map can be hidden at first, then the box is suggested later
  map.on('moveend', refresh);
  refresh();
}

function toMap(box: Bbox): Extent {
  return transformExtent(box, 'EPSG:4326', 'EPSG:3857');
}

function toLonLat(extent: Extent): Extent {
  return transformExtent(extent, 'EPSG:3857', 'EPSG:4326');
}

/** Starts with the middle of the map, so that all sides can be reached. */
function suggestBox(map: Map): void {
  const size = map.getSize();
  if (size && Math.min(...size) > 0) {
    writeSelectedArea(toLonLat(map.getView().calculateExtent([size[0] / 2, size[1] / 2])));
  }
}

function boxFeatures(box: Extent, operator: string): Feature[] {
  const area = fromExtent(box) as Polygon;
  const ring = area.getCoordinates()[0];
  const shapes = [
    // "is not" searches outside of the box
    ...(operator === '=' ? [{ geometry: area, style: shapeStyles.area }] : []),
    { geometry: new LineString(ring), style: shapeStyles.edge },
    ...ring.slice(0, 4).map((corner) => ({ geometry: new Point(corner), style: shapeStyles.handle })),
    { geometry: new Point(getCenter(box)), style: shapeStyles.center },
  ];
  return shapes.map(({ geometry, style }) => {
    const feature = new Feature(geometry);
    feature.setStyle(style);
    return feature;
  });
}
