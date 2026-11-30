// Frame loop. The game's own engine layer owns timing; the renderer only draws what it is handed.
// M1: a thin requestAnimationFrame loop the v0.14 UI runs on. M2 adds fixed-step updates and pause/resume.
export interface FrameLoop {
  start(): void;
  stop(): void;
  readonly running: boolean;
}

/** Calls `frame(now)` once per animation frame (now = high-resolution ms, like performance.now()). */
export function createLoop(frame: (now: number) => void,
  raf: (cb: (now: number) => void) => number = (cb) => requestAnimationFrame(cb),
  caf: (id: number) => void = (id) => cancelAnimationFrame(id)): FrameLoop {
  let id: number | null = null;
  const tick = (now: number): void => { id = raf(tick); frame(now); };
  return {
    start() { if (id == null) id = raf(tick); },
    stop() { if (id != null) caf(id); id = null; },
    get running() { return id != null; },
  };
}
