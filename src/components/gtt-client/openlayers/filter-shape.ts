import type { Map, MapBrowserEvent } from 'ol';
import type { Coordinate } from 'ol/coordinate';
import { noModifierKeys, primaryAction } from 'ol/events/condition';
import { Pointer as PointerInteraction } from 'ol/interaction';
import { Vector as VectorLayer } from 'ol/layer';
import { Vector as VectorSource } from 'ol/source';
import { Circle, Fill, Stroke, Style } from 'ol/style';

/**
 * What the shapes of the spatial filters on the issue list have in common:
 * the look, the layer, and dragging a part of the shape.
 */

const COLOR = '#1a5fb4';
const TOLERANCE = { mouse: 8, touch: 20 };

export const shapeStyles = {
  area: new Style({ fill: new Fill({ color: 'rgba(26, 95, 180, 0.08)' }) }),
  // a white line below the colored one keeps the shape visible on any map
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

/** The form of the filter rows, or null when the map is not on an issue list. */
export function filterForm(map: Map): HTMLFormElement | null {
  return map.getTargetElement()?.closest('fieldset#location')
    ? document.querySelector<HTMLFormElement>('#query_form')
    : null;
}

/** Adds a layer for a filter's shape. zoomToExtent includes the shape. */
export function addShapeLayer(client: any): VectorSource {
  const source = new VectorSource();
  const layer = new VectorLayer({ source });
  layer.set('displayInLayerSwitcher', false);
  client.map.addLayer(layer);
  (client.filterShapes ??= []).push(source);
  return source;
}

/** Moves the grabbed part to a new pointer position. */
export type DragTo = (pointer: Coordinate) => void;

/**
 * Pointer interaction to drag parts of a shape. OpenLayers sends mouse, pen
 * and touch input through the same events; fingers only get a larger area to
 * hit.
 *
 * @param grab - Returns how to drag the part at a position (within the given
 *   number of pixels), or null when there is none.
 */
export function addShapeDragging(
  map: Map,
  grab: (pointer: Coordinate, tolerance: number) => DragTo | null
): void {
  let dragTo: DragTo | null = null;
  let cursor = '';

  const find = (evt: MapBrowserEvent) => {
    const isTouch = (evt.originalEvent as PointerEvent).pointerType === 'touch';
    return grab(evt.coordinate, isTouch ? TOLERANCE.touch : TOLERANCE.mouse);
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
      dragTo = primaryAction(evt) && noModifierKeys(evt) ? find(evt) : null;
      if (dragTo) {
        setCursor('grabbing');
      }
      return dragTo !== null;
    },
    handleDragEvent: (evt) => {
      // a second finger pinches the map, it does not drag the shape
      if ((evt.activePointers?.length ?? 1) === 1) {
        dragTo?.(evt.coordinate);
      }
    },
    handleUpEvent: () => {
      dragTo = null;
      setCursor('');
      return false;
    },
    handleMoveEvent: (evt) => {
      setCursor(find(evt) ? 'grab' : '');
    },
  }));
}
