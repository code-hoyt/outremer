// The battle is the one scene the engine runs today. Title lists, the mission board and the
// creator stay DOM chrome; they share this scene's input actions (confirm, back, up, down).
// Camera easing lives here so the frame loop does not know about the iso camera.

import { CONFIG } from '../config';
import type { InputEvent, PointerTap } from '../engine/input';
import type { Renderer } from '../render/Renderer';
import type { Scene } from '../engine/scene';

export interface BattleCam { x: number; y: number; tx: number; ty: number; follow: boolean }

/** What the battle scene asks the rules/UI shell to do. The shell owns battle state. */
export interface BattleController {
  cam: BattleCam;
  applyCam(): void;
  pressDir(gridDir: number): void;
  pressA(): void;
  pressB(): void;
  pressMenu(): void;
  cycleUnit(step: number): void;
  pan(dx: number, dy: number): void;
  zoom(dir: number): void;
  tap(x: number, y: number): void;
  paint(renderer: Renderer, now: number): void;
}

export function createBattleScene(c: BattleController): Scene {
  const follow = CONFIG.view.camFollow;
  const panPx = CONFIG.view.cameraKeyPanPx;
  return {
    id: 'battle',
    update(_dt: number, _now: number) {
      const cam = c.cam;
      if (cam.follow) {
        cam.x += (cam.tx - cam.x) * follow;
        cam.y += (cam.ty - cam.y) * follow;
        if (Math.abs(cam.tx - cam.x) < 0.5) cam.follow = false;
      }
      c.applyCam();
    },
    draw(renderer: Renderer, now: number) { c.paint(renderer, now); },
    input(e: InputEvent) {
      if (e.action === 'up' || e.action === 'right' || e.action === 'down' || e.action === 'left') {
        c.pressDir(CONFIG.controls.padCross[e.action]);
        return;
      }
      switch (e.action) {
        case 'confirm': c.pressA(); return;
        case 'back': c.pressB(); return;
        case 'menu': c.pressMenu(); return;
        case 'nextUnit': c.cycleUnit(1); return;
        case 'prevUnit': c.cycleUnit(-1); return;
        case 'cameraUp': c.pan(0, -panPx); return;
        case 'cameraDown': c.pan(0, panPx); return;
        case 'cameraLeft': c.pan(-panPx, 0); return;
        case 'cameraRight': c.pan(panPx, 0); return;
        case 'zoomIn': c.zoom(1); return;
        case 'zoomOut': c.zoom(-1); return;
        default: return;
      }
    },
    tap(t: PointerTap) { c.tap(t.x, t.y); },
  };
}
