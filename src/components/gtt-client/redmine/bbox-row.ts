/**
 * Values of the location (bbox) filter row. It is a list filter with two
 * entries, built by core Redmine:
 *
 * - "On map": what the map shows, updated whenever the map moves
 * - "Selected area": a box the user draws on the map (#19)
 *
 * Both submit `lng1|lat1|lng2|lat2`. The box has a marker behind it, so that
 * it can be told apart when the filter is shown again. The server only reads
 * the four numbers.
 */

const ON_MAP = 0;
const SELECTED_AREA = 1;
const MARKER = 'box';

/** West, south, east, north in WGS84. */
export type Bbox = [number, number, number, number];

export function parseBbox(value: string): Bbox | null {
  const numbers = value.split('|').slice(0, 4).map(parseFloat);
  if (numbers.length < 4 || !numbers.every(isFinite) || Math.max(Math.abs(numbers[1]), Math.abs(numbers[3])) > 90) {
    return null;
  }
  const [lng1, lat1, lng2, lat2] = numbers;
  return [Math.min(lng1, lng2), Math.min(lat1, lat2), Math.max(lng1, lng2), Math.max(lat1, lat2)];
}

export function formatBbox([west, south, east, north]: number[]): string {
  const lng = (value: number) => Math.min(Math.max(value, -180), 180);
  // six decimals are about 0.1 m
  return [lng(west), south, lng(east), north]
    .map((value) => String(Number(value.toFixed(6))))
    .concat(MARKER)
    .join('|');
}

/**
 * Puts the submitted value into the entry it was selected with, before core
 * builds the row and selects the entry by its value.
 *
 * @param values - Submitted values: one string, or the four numbers.
 * @returns The values to select.
 */
export function prepareBboxEntries(values: string[]): string[] {
  const entries = window.availableFilters?.bbox?.values;
  const value = values.join('|');
  if (!value || !entries?.[SELECTED_AREA]) {
    return values;
  }
  entries[value.endsWith(`|${MARKER}`) ? SELECTED_AREA : ON_MAP][1] = value;
  return [value];
}

function select(): HTMLSelectElement | null {
  return document.querySelector<HTMLSelectElement>('#tr_bbox select[name="v[bbox][]"]');
}

/** Only one of the entries can apply, so the row needs no multiple selection. */
export function removeMultipleSelection(): void {
  document.querySelector('#tr_bbox .toggle-multiselect')?.remove();
}

/** Updates "On map", in the row and for a row that is added later. */
export function writeMapView(value: string): void {
  const option = select()?.options[ON_MAP];
  if (option) {
    option.value = value;
  }
  const entry = window.availableFilters?.bbox?.values?.[ON_MAP];
  if (entry) {
    entry[1] = value;
  }
}

/**
 * The selected area; box is null as long as there is none. Returns null when
 * the filter is off or uses the map view.
 */
export function readSelectedArea(): { operator: string; box: Bbox | null } | null {
  const checkbox = document.querySelector<HTMLInputElement>('#cb_bbox');
  const list = select();
  if (!checkbox?.checked || list?.selectedIndex !== SELECTED_AREA) {
    return null;
  }
  return {
    operator: document.querySelector<HTMLSelectElement>('#operators_bbox')?.value ?? '',
    box: parseBbox(list.value),
  };
}

export function writeSelectedArea(box: number[]): void {
  const option = select()?.options[SELECTED_AREA];
  if (option) {
    option.value = formatBbox(box);
  }
}
