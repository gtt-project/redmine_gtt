import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  readDistanceFilter,
  roundedUnitValue,
  suggestDistances,
  typedMeters,
  writeDistanceBound,
  writeDistanceCenter,
} from './distance-row';
import { METERS_PER_UNIT } from './filters';

/** The elements of the filter row that the module looks up. */
function stubRow(operator: string, values: string[], { checked = true, unit = 'm' } = {}) {
  const fields = values.map((value) => ({ value }));
  vi.stubGlobal('document', {
    getElementById: () => ({ dataset: { pluginSettings: JSON.stringify({ distance_unit: unit }) } }),
    querySelector: (selector: string) => {
      if (selector === '#cb_distance') return { checked };
      if (selector === '#operators_distance') return { value: operator };
      return fields[Number(selector.slice(-1)) - 1] ?? null;
    },
  });
  return () => fields.map(({ value }) => value);
}

afterEach(() => vi.unstubAllGlobals());

describe('typedMeters', () => {
  it('gives the distance that the server filters with', () => {
    expect(typedMeters('1500', 1)).toBe(1500);
    // meters are sent as typed, and the server cuts off the decimals
    expect(typedMeters('10.9', 1)).toBe(10);
    // other units are rounded to whole meters on submit
    expect(typedMeters('0.5', METERS_PER_UNIT.mi)).toBe(805);
  });

  it('has no distance for values that make no circle', () => {
    for (const value of ['', 'abc', '10 km', '1e3', '0', '-5']) {
      expect(typedMeters(value, 1)).toBeNull();
    }
  });
});

describe('roundedUnitValue', () => {
  it('keeps three digits', () => {
    expect(roundedUnitValue(12345, METERS_PER_UNIT.km)).toBe('12.3');
    expect(roundedUnitValue(812.3, METERS_PER_UNIT.mi)).toBe('0.505');
  });

  it('uses whole numbers for meters', () => {
    expect(roundedUnitValue(2.6, METERS_PER_UNIT.m)).toBe('3');
  });

  it('never goes below one meter', () => {
    for (const factor of Object.values(METERS_PER_UNIT)) {
      expect(typedMeters(roundedUnitValue(-3, factor), factor)).toBe(1);
    }
  });
});

describe('readDistanceFilter', () => {
  it('reads one or two distances, depending on the operator', () => {
    stubRow('<=', ['1.5', '3', '139.7', '35.69'], { unit: 'km' });
    expect(readDistanceFilter()).toEqual({ operator: '<=', bounds: [1500], center: [139.7, 35.69] });
    stubRow('><', ['1.5', '3', '139.7', '35.69'], { unit: 'km' });
    expect(readDistanceFilter()?.bounds).toEqual([1500, 3000]);
  });

  it('has no center before one is set', () => {
    stubRow('<=', ['10', '', '', '']);
    expect(readDistanceFilter()?.center).toBeNull();
    stubRow('<=', ['10', '', '139.7', '1000']);
    expect(readDistanceFilter()?.center).toBeNull();
  });

  it('ignores a filter that is switched off or measures no distance', () => {
    stubRow('<=', ['10', '', '139.7', '35.69'], { checked: false });
    expect(readDistanceFilter()).toBeNull();
    stubRow('*', ['', '', '139.7', '35.69']);
    expect(readDistanceFilter()).toBeNull();
  });
});

describe('writing the row', () => {
  it('writes distances in the display unit and the center in degrees', () => {
    const values = stubRow('><', ['1', '2', '', ''], { unit: 'km' });
    writeDistanceBound(1, 4321);
    writeDistanceCenter([139.7, 35.69]);
    expect(values()).toEqual(['1', '4.32', '139.7', '35.69']);
  });
});

describe('suggestDistances', () => {
  it('fills a new filter with a round number', () => {
    const values = stubRow('<=', ['', '', '', '']);
    suggestDistances(1234);
    expect(values()).toEqual(['1000', '', '', '']);
  });

  it('derives the upper distance from the lower one', () => {
    const values = stubRow('><', ['300', '', '', '']);
    suggestDistances(1234);
    expect(values()).toEqual(['300', '600', '', '']);
  });

  it('never replaces what the user typed', () => {
    const values = stubRow('<=', ['abc', '', '', '']);
    suggestDistances(1234);
    expect(values()).toEqual(['abc', '', '', '']);
  });
});
