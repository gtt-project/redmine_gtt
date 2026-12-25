import type { Coordinate } from 'ol/coordinate';
import type { Extent } from 'ol/extent';

/**
 * Geometry of the location filter's box, in map coordinates. The box follows
 * the lines of longitude and latitude, so its sides are straight on the map.
 */

/**
 * The grabbed part of the box: -1 is the left / lower side, 1 the right /
 * upper side. Corners have both, and [0, 0] is the center.
 */
export type BoxPart = [-1 | 0 | 1, -1 | 0 | 1];

function side(value: number, min: number, max: number, tolerance: number): -1 | 0 | 1 {
  const toMin = Math.abs(value - min);
  const toMax = Math.abs(value - max);
  if (Math.min(toMin, toMax) > tolerance) {
    return 0;
  }
  return toMin < toMax ? -1 : 1;
}

/** The part of the box at a position, or null. Tolerance is in map units. */
export function boxPartAt([x, y]: Coordinate, box: Extent, tolerance: number): BoxPart | null {
  const [minX, minY, maxX, maxY] = box;
  if (x < minX - tolerance || x > maxX + tolerance || y < minY - tolerance || y > maxY + tolerance) {
    return null;
  }
  const part: BoxPart = [side(x, minX, maxX, tolerance), side(y, minY, maxY, tolerance)];
  if (part[0] !== 0 || part[1] !== 0) {
    return part;
  }
  const toCenter = Math.hypot(x - (minX + maxX) / 2, y - (minY + maxY) / 2);
  return toCenter <= tolerance ? part : null;
}

/**
 * The box after dragging a part of it by an offset. A side that is dragged
 * across the opposite one turns the box over.
 */
export function dragBox(box: Extent, part: BoxPart, [dx, dy]: Coordinate): Extent {
  const [minX, minY, maxX, maxY] = box;
  const isCenter = part[0] === 0 && part[1] === 0;
  const xs = [minX, maxX].map((x, i) => (isCenter || part[0] === [-1, 1][i] ? x + dx : x));
  const ys = [minY, maxY].map((y, i) => (isCenter || part[1] === [-1, 1][i] ? y + dy : y));
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
