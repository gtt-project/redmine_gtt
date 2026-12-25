import { describe, expect, it } from 'vitest';

import { boxPartAt, dragBox } from './selection-box';

const BOX = [0, 0, 100, 60];

describe('boxPartAt', () => {
  it('finds corners, sides and the center', () => {
    expect(boxPartAt([-3, 63], BOX, 5)).toEqual([-1, 1]);
    expect(boxPartAt([97, 2], BOX, 5)).toEqual([1, -1]);
    expect(boxPartAt([102, 30], BOX, 5)).toEqual([1, 0]);
    expect(boxPartAt([30, -4], BOX, 5)).toEqual([0, -1]);
    expect(boxPartAt([52, 28], BOX, 5)).toEqual([0, 0]);
  });

  it('leaves the rest of the map alone', () => {
    expect(boxPartAt([25, 30], BOX, 5)).toBeNull();
    expect(boxPartAt([110, 30], BOX, 5)).toBeNull();
    // in line with a side, but beyond the corner
    expect(boxPartAt([100, 90], BOX, 5)).toBeNull();
  });

  it('takes the nearest side of a very small box', () => {
    expect(boxPartAt([5, 1], [0, 0, 4, 4], 5)).toEqual([1, -1]);
  });
});

describe('dragBox', () => {
  it('moves only the grabbed sides', () => {
    expect(dragBox(BOX, [1, 0], [10, 99])).toEqual([0, 0, 110, 60]);
    expect(dragBox(BOX, [-1, 1], [10, 20])).toEqual([10, 0, 100, 80]);
  });

  it('moves the whole box at its center', () => {
    expect(dragBox(BOX, [0, 0], [10, -20])).toEqual([10, -20, 110, 40]);
  });

  it('turns over when a side crosses the opposite one', () => {
    expect(dragBox(BOX, [-1, 0], [130, 0])).toEqual([100, 0, 130, 60]);
  });
});
