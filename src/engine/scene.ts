// Scenes: the title, the world map, a battle, a story scene. The engine runs exactly one at a time.
// M1 defines the contract; the v0.14 UI is still one big module (src/main.ts). M2 moves battle into a Scene.
import type { InputEvent, PointerTap } from './input';
import type { Renderer } from '../render/Renderer';

export interface Scene {
  readonly id: string;
  enter?(): void;
  exit?(): void;
  /** advance animations / AI timers; dt in ms */
  update(dt: number, now: number): void;
  /** hand this frame's drawing to the renderer */
  draw(renderer: Renderer, now: number): void;
  input?(e: InputEvent): void;
  tap?(t: PointerTap): void;
}
