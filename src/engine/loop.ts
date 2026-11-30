// Frame loop. The game's own engine layer owns timing; the renderer only draws what it is handed.
// Battle animations are timestamped (performance.now / setTimeout), so the frame callback stays
// once per paint. `fixedSteps` is there for anything that wants a fixed tick. pause() skips the
// callback but keeps the scheduler armed so resume() does not miss a frame.
export interface FrameLoop {
  start(): void;
  stop(): void;
  pause(): void;
  resume(): void;
  readonly running: boolean;
  readonly paused: boolean;
}

/** Calls `frame(now)` once per animation frame (now = high-resolution ms, like performance.now()). */
export function createLoop(frame: (now: number) => void,
  raf: (cb: (now: number) => void) => number = (cb) => requestAnimationFrame(cb),
  caf: (id: number) => void = (id) => cancelAnimationFrame(id)): FrameLoop {
  let id: number | null = null;
  let paused = false;
  const tick = (now: number): void => { id = raf(tick); if (!paused) frame(now); };
  return {
    start() { if (id == null) id = raf(tick); },
    stop() { if (id != null) caf(id); id = null; },
    pause() { paused = true; },
    resume() { paused = false; },
    get running() { return id != null; },
    get paused() { return paused; },
  };
}

/** How many `stepMs` ticks fit in the time since the previous call, capped at `maxSteps`. The first call returns 1. */
export function fixedSteps(stepMs: number, maxSteps = 5): (now: number) => number {
  let acc = 0;
  let last = -1;
  return (now: number) => {
    if (last < 0) { last = now; return 1; }
    const dt = Math.min(Math.max(0, now - last), stepMs * maxSteps);
    last = now;
    acc += dt;
    let n = 0;
    while (acc >= stepMs && n < maxSteps) { acc -= stepMs; n++; }
    return n;
  };
}
