import { describe, expect, it } from 'vitest';
import { fromLonLat } from 'ol/proj';

import { circleLines, eastOf, groundDistance, partAt } from './search-circle';

const TOKYO = [139.7, 35.69];
const OSLO = [10.75, 59.91];

describe('groundDistance', () => {
  it('matches ST_DistanceSphere', () => {
    // SELECT ST_DistanceSphere(ST_MakePoint(139.7, 35.69), ST_MakePoint(139.8, 35.7))
    expect(groundDistance(TOKYO, [139.8, 35.7])).toBeCloseTo(9098.73605241, 3);
  });
});

describe('circleLines', () => {
  it('keeps every point at the same distance on the ground', () => {
    for (const center of [TOKYO, OSLO, [0, 0]]) {
      const lines = circleLines(center, 5000);
      expect(lines).toHaveLength(1);
      lines[0].forEach((point) => expect(groundDistance(center, point)).toBeCloseTo(5000, 3));
    }
  });

  it('is a closed ring', () => {
    const [ring] = circleLines(TOKYO, 5000);
    expect(ring[0]).toEqual(ring[ring.length - 1]);
  });

  it('grows on the map with the latitude', () => {
    const width = (center: number[]) =>
      fromLonLat(eastOf(center, 1000))[0] - fromLonLat(center)[0];
    expect(width([0, 0])).toBeCloseTo(1001, 0);
    expect(width(OSLO) / width([0, 0])).toBeCloseTo(1 / Math.cos((OSLO[1] * Math.PI) / 180), 3);
  });

  it('stays in one piece across the date line', () => {
    const lines = circleLines([179.99, 0], 50000);
    expect(lines).toHaveLength(1);
    expect(Math.max(...lines[0].map(([lng]) => lng))).toBeGreaterThan(180);
  });

  it('cuts a circle around a pole where it would jump across the map', () => {
    const lines = circleLines(OSLO, 5000000);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) {
      for (let i = 1; i < line.length; i++) {
        expect(Math.abs(line[i][0] - line[i - 1][0])).toBeLessThan(180);
      }
    }
  });
});

describe('partAt', () => {
  // 10 meters per pixel, 8 pixels tolerance: parts can be hit within 80 m
  const at = (meters: number, radii: (number | null)[]) => partAt(eastOf(TOKYO, meters), TOKYO, radii, 10, 8);

  it('finds the center and the edge', () => {
    expect(at(0, [1000])).toEqual({ type: 'center' });
    expect(at(70, [1000])).toEqual({ type: 'center' });
    expect(at(950, [1000])).toEqual({ type: 'edge', bound: 0 });
    expect(at(1070, [1000])).toEqual({ type: 'edge', bound: 0 });
  });

  it('leaves the rest of the map alone', () => {
    expect(at(500, [1000])).toBeNull();
    expect(at(1100, [1000])).toBeNull();
  });

  it('tells the two circles of a range apart', () => {
    expect(at(1010, [1000, 2000])).toEqual({ type: 'edge', bound: 0 });
    expect(at(1990, [1000, 2000])).toEqual({ type: 'edge', bound: 1 });
  });

  it('prefers the edge of a tiny circle when the pointer is outside of it', () => {
    expect(at(50, [20])).toEqual({ type: 'edge', bound: 0 });
  });

  it('finds the center when no distance is set', () => {
    expect(at(10, [null])).toEqual({ type: 'center' });
  });
});
