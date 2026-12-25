import { Coordinate } from 'ol/coordinate';
import { getDistance, offset } from 'ol/sphere';

/**
 * Geometry of the distance filter's search circle, in WGS84 lng/lat and
 * meters.
 *
 * The server filters with ST_DistanceSphere. The circle is computed on the
 * same sphere, so it encloses what the filter finds. A circle in map units
 * would be too small away from the equator: Web Mercator stretches distances
 * by 1 / cos(latitude), about 1.2 in Tokyo and 2 in Oslo.
 */

// PostGIS's sphere: the mean radius of WGS84, (2a + b) / 3.
const SPHERE_RADIUS = 6371008.7714150598;

// No two points on the sphere are farther apart than this.
export const MAX_DISTANCE = Math.PI * SPHERE_RADIUS;

const RING_POINTS = 128;

export function groundDistance(a: Coordinate, b: Coordinate): number {
  return getDistance(a, b, SPHERE_RADIUS);
}

/** The point `meters` away from `center`, straight to the east of it. */
export function eastOf(center: Coordinate, meters: number): Coordinate {
  return offset(center, meters, Math.PI / 2, SPHERE_RADIUS);
}

/**
 * All points `meters` away from `center`, as one closed ring. A circle that
 * contains a pole is not a closed shape on the map. It is returned as open
 * lines instead, cut where they would jump across the map.
 */
export function circleLines(center: Coordinate, meters: number): Coordinate[][] {
  const lines: Coordinate[][] = [[]];
  for (let i = 0; i <= RING_POINTS; i++) {
    const bearing = (2 * Math.PI * (i % RING_POINTS)) / RING_POINTS;
    const point = offset(center, meters, bearing, SPHERE_RADIUS);
    const line = lines[lines.length - 1];
    if (line.length > 0 && Math.abs(point[0] - line[line.length - 1][0]) > 180) {
      lines.push([point]);
    } else {
      line.push(point);
    }
  }
  return lines;
}

export type CirclePart = { type: 'center' } | { type: 'edge'; bound: number };

/**
 * The part of the search circle(s) at a pointer position, or null when none
 * is within `tolerance` pixels. The nearest part wins, so the edge of a very
 * small circle stays reachable from outside.
 *
 * @param radii - Radius in meters per filter bound, null when not in use.
 * @param metersPerPixel - Ground size of a pixel at the pointer.
 */
export function partAt(
  pointer: Coordinate,
  center: Coordinate,
  radii: (number | null)[],
  metersPerPixel: number,
  tolerance: number
): CirclePart | null {
  const distance = groundDistance(pointer, center);
  let nearest: CirclePart = { type: 'center' };
  let gap = distance;
  radii.forEach((radius, bound) => {
    if (radius !== null && Math.abs(distance - radius) < gap) {
      nearest = { type: 'edge', bound };
      gap = Math.abs(distance - radius);
    }
  });
  return gap / metersPerPixel <= tolerance ? nearest : null;
}
