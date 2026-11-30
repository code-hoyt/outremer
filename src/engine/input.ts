// One input layer for touch, controller (Gamepad API) and keyboard: every device maps to the same actions.
// M1 defines the contract only; the v0.14 UI (src/main.ts) still binds its pad, taps and keys itself.
// M2 implements KeyboardSource, TouchSource and GamepadSource against this interface.

/** Abstract game actions. Directions are grid directions (CONFIG.controls.padCross maps the on-screen arms). */
export type InputAction = 'up' | 'right' | 'down' | 'left' | 'confirm' | 'back' | 'menu' | 'nextUnit' | 'prevUnit';

export interface InputEvent {
  action: InputAction;
  /** true for auto-repeat while a direction is held */
  repeat: boolean;
  device: 'touch' | 'keyboard' | 'gamepad';
}

/** A tap or click on the play field, in CSS px relative to the canvas. */
export interface PointerTap { x: number; y: number; device: 'touch' | 'mouse' }

export interface InputSource {
  readonly device: InputEvent['device'];
  /** Subscribe to actions; returns an unsubscribe function. */
  onAction(cb: (e: InputEvent) => void): () => void;
  /** Stop listening and release any DOM / Gamepad handles. */
  destroy(): void;
}
