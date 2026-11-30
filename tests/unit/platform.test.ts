import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { mulberry32 } from '../../src/rng';
import { memoryStore, getStore, readJson, writeJson, setStore } from '../../src/store';
import { createLoop, fixedSteps } from '../../src/engine/loop';
import { createState } from '../../src/game';

describe('rng', () => {
  it('mulberry32 is deterministic per seed and in [0, 1)', () => {
    const a = mulberry32(7), b = mulberry32(7), c = mulberry32(8);
    const xs = Array.from({ length: 100 }, a), ys = Array.from({ length: 100 }, b);
    expect(xs).toEqual(ys);
    expect(Array.from({ length: 100 }, c)).not.toEqual(xs);
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
    expect(mulberry32(1)()).toBeCloseTo(0.6270739405881613, 15); // pinned: changing this breaks every golden log
  });
});

describe('store', () => {
  it('memory store round-trips JSON and tolerates junk', () => {
    setStore(memoryStore());
    writeJson('k', { a: 1 });
    expect(readJson('k')).toEqual({ a: 1 });
    getStore().set('bad', '{nope');
    expect(readJson('bad')).toBeNull();
    getStore().remove('k');
    expect(readJson('k')).toBeNull();
  });
});

describe('engine loop', () => {
  it('drives frames through the injected scheduler and stops cleanly', () => {
    const queue: ((t: number) => void)[] = [];
    const frames: number[] = [];
    const loop = createLoop((now) => frames.push(now), (cb) => queue.push(cb), () => { queue.length = 0; });
    loop.start(); expect(loop.running).toBe(true);
    for (let t = 1; t <= 3; t++) queue.shift()!(t * 16);
    expect(frames).toEqual([16, 32, 48]);
    loop.stop(); expect(loop.running).toBe(false); expect(queue.length).toBe(0);
  });
  it('pause skips frames and fixedSteps counts ticks', () => {
    const queue: ((t: number) => void)[] = [];
    const frames: number[] = [];
    const loop = createLoop((now) => frames.push(now), (cb) => queue.push(cb), () => { queue.length = 0; });
    loop.start();
    queue.shift()!(16);
    loop.pause();
    expect(loop.paused).toBe(true);
    queue.shift()!(32);
    expect(frames).toEqual([16]);
    loop.resume();
    queue.shift()!(48);
    expect(frames).toEqual([16, 48]);
    loop.stop();
    const steps = fixedSteps(10, 3);
    expect(steps(0)).toBe(1);
    expect(steps(25)).toBe(2);
    expect(steps(26)).toBe(0);
  });
});

describe('rules stay engine-agnostic', () => {
  const RULES = ['config', 'types', 'rng', 'store', 'maps', 'missions', 'game', 'ai', 'hero', 'party', 'quests'];
  it('rules modules never touch the DOM or the renderer', () => {
    for (const f of RULES) {
      const src = readFileSync(new URL(`../../src/${f}.ts`, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
      expect(src, f).not.toMatch(/\b(document|window|requestAnimationFrame|CanvasRenderingContext2D|getContext)\b|from '\.\/(main|create|tap|render|engine)/);
    }
  });
  it('only src/main.ts and src/create.ts are UI', () => {
    const files = readdirSync(new URL('../../src/', import.meta.url)).filter((f) => f.endsWith('.ts')).map((f) => f.replace(/\.ts$/, ''));
    expect(files.filter((f) => !RULES.includes(f)).sort()).toEqual(['create', 'main', 'tap']);
  });
  it('a battle runs in Node with no browser globals', () => {
    const s = createState(mulberry32(1), 'ridge', null);
    expect(s.units.length).toBeGreaterThan(0);
  });
});
