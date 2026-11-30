import { describe, expect, it } from 'vitest';
import { parseColor } from '../../src/render/color';
import { applyMat, multiplyMat } from '../../src/render/matrix';
import { isConvex, triangulate } from '../../src/render/path';
import { stickArm } from '../../src/engine/input';

describe('render math', () => {
  it('parses the hex and rgba colors the battle paint uses', () => {
    expect(parseColor('#fff')).toEqual([1, 1, 1, 1]);
    expect(parseColor('#ffd85a')).toEqual([0xff / 255, 0xd8 / 255, 0x5a / 255, 1]);
    expect(parseColor('rgba(80,170,255,0.45)')).toEqual([80 / 255, 170 / 255, 255 / 255, 0.45]);
    expect(parseColor('rgba(0,0,0,.18)')[3]).toBeCloseTo(0.18, 5);
    expect(parseColor('rgb(10,20,30)')).toEqual([10 / 255, 20 / 255, 30 / 255, 1]);
  });

  it('matches canvas matrix multiply (translate then scale)', () => {
    const translated = multiplyMat({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }, { a: 1, b: 0, c: 0, d: 1, e: 10, f: 4 });
    const scaled = multiplyMat(translated, { a: 2, b: 0, c: 0, d: 3, e: 0, f: 0 });
    expect(applyMat(scaled, 1, 1)).toEqual([12, 7]);
  });

  it('fans a convex diamond into two triangles', () => {
    const diamond = [{ x: 0, y: -1 }, { x: 2, y: 0 }, { x: 0, y: 1 }, { x: -2, y: 0 }];
    expect(isConvex(diamond)).toBe(true);
    expect(triangulate(diamond)).toEqual([0, 1, 2, 0, 2, 3]);
  });
});

describe('input arms', () => {
  it('maps a stick to the same four arms as the d-pad', () => {
    expect(stickArm(0, 0, 0.38)).toBeNull();
    expect(stickArm(0.2, -0.2, 0.38)).toBeNull();
    expect(stickArm(0, -1, 0.38)).toBe('up');
    expect(stickArm(0.9, 0.2, 0.38)).toBe('right');
    expect(stickArm(-0.1, 0.8, 0.38)).toBe('down');
    expect(stickArm(-0.7, 0.1, 0.38)).toBe('left');
  });
});
