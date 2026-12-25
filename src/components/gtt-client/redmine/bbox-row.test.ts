import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { formatBbox, parseBbox, prepareBboxEntries } from './bbox-row';

const VIEW = '139.6|35.6|139.8|35.8';
const BOX = `${VIEW}|box`;

describe('parseBbox', () => {
  it('reads the four numbers with and without the marker', () => {
    expect(parseBbox(VIEW)).toEqual([139.6, 35.6, 139.8, 35.8]);
    expect(parseBbox(BOX)).toEqual([139.6, 35.6, 139.8, 35.8]);
  });

  it('accepts the corners in any order', () => {
    expect(parseBbox('139.8|35.6|139.6|35.8')).toEqual([139.6, 35.6, 139.8, 35.8]);
  });

  it('has no box for incomplete or impossible values', () => {
    for (const value of ['', '1|2|3', '1|2|3|box', '1|2|3|91']) {
      expect(parseBbox(value)).toBeNull();
    }
  });
});

describe('formatBbox', () => {
  it('rounds to six decimals and adds the marker', () => {
    expect(formatBbox([139.60000004, 35.6, 139.8, 35.8])).toBe(BOX);
  });

  it('stays within the longitudes the server knows', () => {
    expect(formatBbox([170, 0, 190, 10])).toBe('170|0|180|10|box');
  });
});

describe('prepareBboxEntries', () => {
  let entries: string[][];
  beforeEach(() => {
    entries = [['On map', ''], ['Selected area', '']];
    vi.stubGlobal('window', { availableFilters: { bbox: { values: entries } } });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('restores the selected area', () => {
    expect(prepareBboxEntries([BOX])).toEqual([BOX]);
    expect(entries.map(([, value]) => value)).toEqual(['', BOX]);
  });

  it('shows values without the marker as the map view, as before', () => {
    expect(prepareBboxEntries([VIEW])).toEqual([VIEW]);
    expect(entries.map(([, value]) => value)).toEqual([VIEW, '']);
  });

  it('joins the numbers when they were submitted one by one', () => {
    expect(prepareBboxEntries(VIEW.split('|'))).toEqual([VIEW]);
  });

  it('changes nothing for a new filter', () => {
    expect(prepareBboxEntries([])).toEqual([]);
    expect(entries.map(([, value]) => value)).toEqual(['', '']);
  });
});
