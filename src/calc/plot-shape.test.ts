import { describe, expect, it } from 'vitest';
import { polygonPerimeter, quadAreaFromSidesAndDiagonal, quadCorners, shoelaceArea } from './plot';

describe('quadCorners', () => {
  it('draws a quad with the same area and perimeter as the entered sides', () => {
    const pts = quadCorners(30, 60, 32, 58, 67);
    expect(shoelaceArea(pts)).toBeCloseTo(quadAreaFromSidesAndDiagonal(30, 60, 32, 58, 67), 6);
    expect(polygonPerimeter(pts)).toBeCloseTo(30 + 60 + 32 + 58, 6);
  });
  it('rejects sides that cannot close', () => {
    expect(() => quadCorners(1, 1, 1, 1, 10)).toThrow();
  });
});
