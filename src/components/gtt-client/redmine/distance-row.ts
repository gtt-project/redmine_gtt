import { distanceUnit } from './filters';

/**
 * Reads and writes the values of the distance filter row (built in
 * filters.ts) for the search circle on the map.
 */

export interface DistanceFilter {
  operator: string;
  /** Distance bounds in meters; null when unused, empty or not a number. */
  bounds: (number | null)[];
  /** Search center in WGS84 lng/lat. */
  center: [number, number] | null;
}

// Number of distance bounds per operator. The others ("any", "none") do not
// measure a distance.
const BOUNDS_PER_OPERATOR: Record<string, number> = { '=': 1, '<=': 1, '>=': 1, '><': 2 };

/**
 * The distance in meters that the server will use for a typed value. Without
 * a unit conversion the server cuts off decimals, otherwise the value is
 * rounded on submit (see convertDistanceInputOnSubmit).
 */
export function typedMeters(value: string, factor: number): number | null {
  // the numbers Redmine accepts for float filters
  if (!/^[+-]?\d+(\.\d*)?$/.test(value.trim())) {
    return null;
  }
  const meters = parseFloat(value) * factor;
  const whole = factor === 1 ? Math.trunc(meters) : Math.round(meters);
  return whole > 0 ? whole : null;
}

/**
 * A distance chosen on the map, as a value to show in the filter row. It has
 * few digits, because a drag is not more precise than that.
 */
export function roundedUnitValue(meters: number, factor: number, digits: number = 3): string {
  const value = Number((Math.max(meters, 1) / factor).toPrecision(digits));
  return String(factor === 1 ? Math.round(value) : value);
}

function input(n: number): HTMLInputElement | null {
  return document.querySelector<HTMLInputElement>(`#tr_distance #values_distance_${n}`);
}

/** The current state of the filter row, or null when no distance is filtered. */
export function readDistanceFilter(): DistanceFilter | null {
  const checkbox = document.querySelector<HTMLInputElement>('#cb_distance');
  const operator = document.querySelector<HTMLSelectElement>('#operators_distance')?.value ?? '';
  const count = BOUNDS_PER_OPERATOR[operator];
  if (!checkbox?.checked || !count) {
    return null;
  }
  const { factor } = distanceUnit();
  const bounds = [1, 2].slice(0, count).map((n) => typedMeters(input(n)?.value ?? '', factor));
  const lng = parseFloat(input(3)?.value ?? '');
  const lat = parseFloat(input(4)?.value ?? '');
  return {
    operator,
    bounds,
    center: isFinite(lng) && Math.abs(lat) <= 90 ? [lng, lat] : null,
  };
}

export function writeDistanceBound(bound: number, meters: number, digits?: number): void {
  const field = input(bound + 1);
  if (field) {
    field.value = roundedUnitValue(meters, distanceUnit().factor, digits);
  }
}

export function writeDistanceCenter(center: number[]): void {
  const lng = input(3);
  const lat = input(4);
  if (lng) lng.value = String(center[0]);
  if (lat) lat.value = String(center[1]);
}

/**
 * Fills empty distances with a suggestion, so that a new filter has a circle
 * to drag. Values the user typed are never replaced.
 */
export function suggestDistances(meters: number): void {
  const filter = readDistanceFilter();
  filter?.bounds.forEach((_, bound) => {
    if (input(bound + 1)?.value.trim() === '') {
      const lower = bound > 0 ? readDistanceFilter()?.bounds[0] : null;
      writeDistanceBound(bound, lower ? lower * 2 : meters, lower ? undefined : 1);
    }
  });
}
