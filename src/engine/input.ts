// One input layer for touch, controller (Gamepad API) and keyboard. Every device emits the
// same actions. up/right/down/left are the four pad arms; the battle scene maps them through
// CONFIG.controls.padCross so the iso cursor agrees on every device.

import { CONFIG } from '../config';

/** Abstract game actions. Directions are the on-screen pad arms, not grid steps. */
export type InputAction =
  | 'up' | 'right' | 'down' | 'left'
  | 'confirm' | 'back' | 'menu'
  | 'nextUnit' | 'prevUnit'
  | 'cameraUp' | 'cameraDown' | 'cameraLeft' | 'cameraRight'
  | 'zoomIn' | 'zoomOut';

export type InputDevice = 'touch' | 'keyboard' | 'gamepad';

export interface InputEvent {
  action: InputAction;
  /** true for auto-repeat while a direction (or camera pan) is held */
  repeat: boolean;
  device: InputDevice;
}

/** A tap or click on the play field, in CSS px relative to the canvas. */
export interface PointerTap { x: number; y: number; device: 'touch' | 'mouse' }

const REPEATS = new Set<InputAction>([
  'up', 'right', 'down', 'left',
  'cameraUp', 'cameraDown', 'cameraLeft', 'cameraRight',
  'nextUnit', 'prevUnit',
]);

// A touch is followed by a compatibility mouse event. On a phone that click can land on whatever
// was just drawn under the finger (the "Yes, begin" button) and slip past the confirm debounce.
let suppressMouseUntil = 0;
export function acceptPointer(e: { pointerType: string }): boolean {
  const now = performance.now();
  if (e.pointerType === 'touch' || e.pointerType === 'pen') suppressMouseUntil = now + 700;
  return !(e.pointerType === 'mouse' && now < suppressMouseUntil);
}

/** Dominant 4-way direction of a stick, or null inside the deadzone. Y+ is down, matching the Gamepad API. */
export function stickArm(x: number, y: number, deadzone: number): 'up' | 'right' | 'down' | 'left' | null {
  if (Math.hypot(x, y) < deadzone) return null;
  if (Math.abs(x) > Math.abs(y)) return x > 0 ? 'right' : 'left';
  return y > 0 ? 'down' : 'up';
}

export interface InputHub {
  onAction(cb: (e: InputEvent) => void): () => void;
  onTap(cb: (t: PointerTap) => void): () => void;
  /** Camera pan in CSS px. Touch drags and the right stick both come through here. */
  onPan(cb: (dx: number, dy: number) => void): () => void;
  /** Integer zoom step (+1 / -1) from a pinch or a zoom button edge. */
  onZoom(cb: (dir: number) => void): () => void;
  /** Repeat held buttons and poll gamepads. Call once per frame. */
  poll(now: number): void;
  setCanvas(canvas: HTMLCanvasElement): void;
  destroy(): void;
}

interface Hold { action: InputAction; device: InputDevice; next: number }
interface PadSnap { buttons: readonly { pressed: boolean; value: number }[]; axes: readonly number[] }

export interface InputOptions {
  canvas: HTMLCanvasElement;
  pad: HTMLElement;
  confirm: HTMLElement;
  back: HTMLElement;
  /** Return true to swallow the key (creator, text fields). */
  swallowKey?: (e: KeyboardEvent) => boolean;
}

export function createInput(opts: InputOptions): InputHub {
  const C = CONFIG.controls;
  const delay = C.repeatDelayMs;
  const rate = C.repeatRateMs;
  const actions = new Set<(e: InputEvent) => void>();
  const taps = new Set<(t: PointerTap) => void>();
  const pans = new Set<(dx: number, dy: number) => void>();
  const zooms = new Set<(dir: number) => void>();
  const holds: Hold[] = [];
  const seenDown = new Set<number>();

  const emit = (e: InputEvent) => { for (const cb of actions) cb(e); };
  const hold = (action: InputAction, device: InputDevice, now: number) => {
    emit({ action, device, repeat: false });
    if (REPEATS.has(action)) holds.push({ action, device, next: now + delay });
  };
  const release = (action: InputAction, device: InputDevice) => {
    for (let i = holds.length - 1; i >= 0; i--) if (holds[i].action === action && holds[i].device === device) holds.splice(i, 1);
  };
  const releaseDevice = (device: InputDevice) => {
    for (let i = holds.length - 1; i >= 0; i--) if (holds[i].device === device) holds.splice(i, 1);
  };

  let canvas: HTMLCanvasElement = opts.canvas;
  let unbindCanvas = attachCanvas(canvas, taps, pans, zooms);
  const unbindPad = attachPad(opts.pad, opts.confirm, opts.back, hold, release);
  const unbindKeys = attachKeys(hold, release, releaseDevice, opts.swallowKey);

  let padArm: InputAction | null = null;
  let lastPoll = -1;

  return {
    onAction(cb) { actions.add(cb); return () => actions.delete(cb); },
    onTap(cb) { taps.add(cb); return () => taps.delete(cb); },
    onPan(cb) { pans.add(cb); return () => pans.delete(cb); },
    onZoom(cb) { zooms.add(cb); return () => zooms.delete(cb); },
    poll(now: number) {
      for (const h of holds) {
        if (now >= h.next) {
          emit({ action: h.action, device: h.device, repeat: true });
          h.next += rate;
        }
      }
      const dt = lastPoll < 0 ? 16 : Math.min(100, now - lastPoll);
      lastPoll = now;
      const pad = readGamepad();
      if (!pad) {
        if (padArm) { release(padArm, 'gamepad'); padArm = null; }
        seenDown.clear();
        return;
      }
      const arm = gamepadArm(pad);
      if (arm !== padArm) {
        if (padArm) release(padArm, 'gamepad');
        padArm = arm;
        if (arm) hold(arm, 'gamepad', now);
      }
      for (const [name, index] of Object.entries(C.gamepad.buttons) as [InputAction, number][]) {
        const pressed = !!pad.buttons[index]?.pressed;
        const was = seenDown.has(index);
        if (pressed && !was) { seenDown.add(index); hold(name, 'gamepad', now); }
        else if (!pressed && was) seenDown.delete(index);
      }
      const rx = pad.axes[2] || 0, ry = pad.axes[3] || 0;
      if (Math.hypot(rx, ry) >= C.gamepad.deadzone) {
        const px = CONFIG.view.cameraStickPxPerSec * dt / 1000;
        for (const cb of pans) cb(rx * px, ry * px);
      }
    },
    setCanvas(next: HTMLCanvasElement) {
      unbindCanvas();
      canvas = next;
      opts.canvas = next;
      unbindCanvas = attachCanvas(canvas, taps, pans, zooms);
    },
    destroy() {
      unbindCanvas();
      unbindPad();
      unbindKeys();
      holds.length = 0;
      seenDown.clear();
    },
  };
}

function attachPad(
  pad: HTMLElement,
  confirm: HTMLElement,
  back: HTMLElement,
  hold: (a: InputAction, d: InputDevice, now: number) => void,
  release: (a: InputAction, d: InputDevice) => void,
): () => void {
  const offs: (() => void)[] = [];
  const press = (el: HTMLElement, action: InputAction) => {
    // pointerup/cancel must use the same filter as down: a leftover mouse click
    // after a touch must not release a hold that is still under the finger.
    const stop = (e: Event) => {
      if (e instanceof PointerEvent && !acceptPointer(e)) return;
      el.classList.remove('held');
      release(action, 'touch');
    };
    const down = (e: PointerEvent) => {
      if (!acceptPointer(e)) return;
      if ((el.closest('#dpad') as HTMLElement | null)?.classList.contains('off') && el.closest('#dpad')) return;
      if ((el.closest('#ab') as HTMLElement | null)?.classList.contains('off')) return;
      e.preventDefault();
      el.classList.add('held');
      try { el.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
      hold(action, 'touch', performance.now());
    };
    el.addEventListener('pointerdown', down);
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(ev, stop);
    offs.push(() => {
      el.removeEventListener('pointerdown', down);
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.removeEventListener(ev, stop);
    });
  };
  pad.querySelectorAll<HTMLElement>('[data-arm]').forEach((el) => {
    const arm = el.dataset.arm;
    if (arm === 'up' || arm === 'right' || arm === 'down' || arm === 'left') press(el, arm);
  });
  pad.querySelectorAll<HTMLElement>('[data-step]').forEach((el) => press(el, Number(el.dataset.step) < 0 ? 'up' : 'down'));
  press(confirm, 'confirm');
  press(back, 'back');
  return () => { for (const u of offs) u(); };
}

function attachCanvas(
  canvas: HTMLCanvasElement,
  taps: Set<(t: PointerTap) => void>,
  pans: Set<(dx: number, dy: number) => void>,
  zooms: Set<(dir: number) => void>,
): () => void {
  const threshold = CONFIG.view.dragThresholdPx;
  const pinchStep = CONFIG.view.pinchStep;
  const ptrs = new Map<number, { x: number; y: number }>();
  let drag: { id: number; x: number; y: number; lx: number; ly: number; moved: boolean } | null = null;
  let pinch0 = 0;
  const dist = () => {
    const p = [...ptrs.values()];
    return p.length < 2 ? 0 : Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
  };
  const down = (e: PointerEvent) => {
    if (!acceptPointer(e)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.preventDefault();
    if (ptrs.size >= 2) { drag = null; pinch0 = dist(); return; }
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false };
  };
  const move = (e: PointerEvent) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size >= 2) {
      const d = dist();
      if (pinch0 > 0 && d > 0) {
        const ratio = d / pinch0;
        if (ratio >= 1 + pinchStep) { for (const cb of zooms) cb(1); pinch0 = d; }
        else if (ratio <= 1 - pinchStep) { for (const cb of zooms) cb(-1); pinch0 = d; }
      }
      return;
    }
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > threshold) {
      drag.moved = true;
      for (const cb of pans) cb(dx, dy);
      drag.lx = e.clientX; drag.ly = e.clientY;
    } else if (drag.moved) {
      for (const cb of pans) cb(e.clientX - drag.lx, e.clientY - drag.ly);
      drag.lx = e.clientX; drag.ly = e.clientY;
    }
  };
  const up = (e: PointerEvent) => {
    const wasPinch = ptrs.size >= 2;
    ptrs.delete(e.pointerId);
    if (wasPinch) { drag = null; pinch0 = ptrs.size >= 2 ? dist() : 0; return; }
    if (!drag || drag.id !== e.pointerId) return;
    const moved = drag.moved;
    drag = null;
    if (moved) return;
    const r = canvas.getBoundingClientRect();
    const t: PointerTap = { x: e.clientX - r.left, y: e.clientY - r.top, device: e.pointerType === 'touch' ? 'touch' : 'mouse' };
    for (const cb of taps) cb(t);
  };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  return () => {
    canvas.removeEventListener('pointerdown', down);
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerup', up);
    canvas.removeEventListener('pointercancel', up);
  };
}

function attachKeys(
  hold: (a: InputAction, d: InputDevice, now: number) => void,
  release: (a: InputAction, d: InputDevice) => void,
  releaseDevice: (d: InputDevice) => void,
  swallow?: (e: KeyboardEvent) => boolean,
): () => void {
  const map = new Map<string, InputAction>();
  const keys = CONFIG.controls.keys;
  for (const action of Object.keys(keys) as (keyof typeof keys)[]) {
    for (const code of keys[action]) map.set(code, action);
  }
  const down = (e: KeyboardEvent) => {
    if (swallow?.(e)) return;
    const action = map.get(e.code);
    if (!action) return;
    e.preventDefault();
    if (e.repeat) return;
    hold(action, 'keyboard', performance.now());
  };
  const up = (e: KeyboardEvent) => {
    const action = map.get(e.code);
    if (action) release(action, 'keyboard');
  };
  const blur = () => releaseDevice('keyboard');
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', blur);
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    window.removeEventListener('blur', blur);
  };
}

function readGamepad(): PadSnap | null {
  const list = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
  for (const g of list) if (g && g.connected && g.buttons.length) return g;
  return null;
}

function gamepadArm(pad: PadSnap): InputAction | null {
  const stick = stickArm(pad.axes[0] || 0, pad.axes[1] || 0, CONFIG.controls.gamepad.deadzone);
  if (stick) return stick;
  const b = pad.buttons;
  if (b[12]?.pressed) return 'up';
  if (b[15]?.pressed) return 'right';
  if (b[13]?.pressed) return 'down';
  if (b[14]?.pressed) return 'left';
  return null;
}
