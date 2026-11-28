import { describe, it, expect } from 'vitest';
import { convertArea, convertAreaAll, toSqft, sqftToLdaMarla } from './units';
import { rectangleArea, heronArea, shoelaceArea, quadAreaFromSidesAndDiagonal, polygonPerimeter } from './plot';

describe('land units', () => {
  it('1 kanal = 4,500 sq ft at 225 sq ft per marla', () => {
    expect(toSqft(1, 'kanal', 225)).toBe(4500);
  });
  it('1 kanal = 5,445 sq ft at 272.25 sq ft per marla', () => {
    expect(toSqft(1, 'kanal', 272.25)).toBeCloseTo(5445, 6);
  });
  it('1 acre = 43,560 sq ft = 193.6 marla (225)', () => {
    expect(convertArea(1, 'acre', 'marla', 225)).toBeCloseTo(193.6, 6);
  });
  it('1 hectare = 2.4710538 acre', () => {
    expect(convertArea(1, 'hectare', 'acre')).toBeCloseTo(2.4710538, 6);
  });
  it('1 sq yd = 9 sq ft and 1 sq m = 10.7639 sq ft', () => {
    const all = convertAreaAll(1, 'sqm');
    expect(all.sqft).toBeCloseTo(10.7639104, 6);
    expect(convertArea(1, 'sqyd', 'sqft')).toBe(9);
  });
  it('round trip is stable', () => {
    expect(convertArea(convertArea(7.5, 'kanal', 'sqm', 250), 'sqm', 'kanal', 250)).toBeCloseTo(7.5, 9);
  });
  it('LDA marla uses 225 sq ft', () => {
    expect(sqftToLdaMarla(2250)).toBe(10);
  });
});

describe('plot geometry', () => {
  it('rectangle 30 x 60 ft = 1,800 sq ft', () => {
    expect(rectangleArea(30, 60)).toBe(1800);
  });
  it('Heron 3-4-5 triangle = 6', () => {
    expect(heronArea(3, 4, 5)).toBeCloseTo(6, 9);
  });
  it('rejects impossible triangle', () => {
    expect(() => heronArea(1, 2, 10)).toThrow();
  });
  it('quadrilateral 30x60 rectangle via diagonal = 1800', () => {
    const d = Math.hypot(30, 60);
    expect(quadAreaFromSidesAndDiagonal(30, 60, 30, 60, d)).toBeCloseTo(1800, 6);
  });
  it('shoelace for a 30 x 60 rectangle = 1800 and perimeter 180', () => {
    const pts = [{ x: 0, y: 0 }, { x: 30, y: 0 }, { x: 30, y: 60 }, { x: 0, y: 60 }];
    expect(shoelaceArea(pts)).toBe(1800);
    expect(polygonPerimeter(pts)).toBe(180);
  });
  it('shoelace for an L-shape = 3 unit squares', () => {
    const pts = [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 2 }, { x: 0, y: 2 }];
    expect(shoelaceArea(pts)).toBe(3);
  });
});
