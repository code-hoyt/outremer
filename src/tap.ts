// v0.12: tap vs scroll. Lists on a phone scroll by dragging, and a drag must never pick anything
// (Cletus started a random mission while scrolling the board). A tap is press + release on the same element,
// without moving more than CONFIG.controls.tapSlopPx and without the scroll container moving.
import { CONFIG } from './config';
import { acceptPointer } from './engine/input';

export function onTap(root: HTMLElement, sel: string, fn: (b: HTMLElement, e: PointerEvent) => void,
  scroller: () => Element = () => root.closest('.card') || root): void {
  let t: { id: number; x: number; y: number; b: HTMLElement; top: number } | null = null;
  const closest = (e: Event): HTMLElement | null => (e.target instanceof Element ? e.target.closest<HTMLElement>(sel) : null);
  root.addEventListener('pointerdown', (e) => {
    if (!acceptPointer(e)) return;
    const b = closest(e); t = b ? { id: e.pointerId, x: e.clientX, y: e.clientY, b, top: scroller().scrollTop } : null;
  });
  root.addEventListener('pointermove', (e) => { if (t && e.pointerId === t.id && Math.hypot(e.clientX - t.x, e.clientY - t.y) > CONFIG.controls.tapSlopPx) t = null; });
  root.addEventListener('pointercancel', () => { t = null; });
  root.addEventListener('pointerup', (e) => {
    if (!acceptPointer(e)) return;
    const s0 = t; t = null;
    if (!s0 || e.pointerId !== s0.id || Math.hypot(e.clientX - s0.x, e.clientY - s0.y) > CONFIG.controls.tapSlopPx || Math.abs(scroller().scrollTop - s0.top) > 2) return;
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    if (!hit || hit.closest(sel) !== s0.b) return; // released somewhere else
    e.preventDefault(); fn(s0.b, e);
  });
}
