# M2 renderer profile

*Measured 2026-11-30, early in the WebGL2 renderer work and again on the build that shipped in v0.16.0. Reproduce with `node tools/profile-phone.mjs <game url>`.*

The phone profile is the e2e viewport: **390×844 CSS px, device pixel ratio 3, touch** (canvas backing store 1170×1569 on The Ridge). Chrome's DevTools CPU slowdowns are the phone proxy: **4×** for a mid-tier phone CPU, **6×** for a low-end one. Hardware concurrency was overridden to 4 for the whole run. This VM has no physical GPU. WebGL2 is **SwiftShader** (`ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))`). This Chrome build has no `Emulation.setGPUThrottlingRate` CDP method, so there is no separate GPU throttle on top of SwiftShader. SwiftShader is already a weak software GPU; stacking 4× CPU on it is harsher than a mid-range phone, whose GPU would draw this batch (about 1,900 triangles, one call) in well under a millisecond.

Samples are 2.5 seconds of `requestAnimationFrame` during a live Ridge battle (`?seed=7&map=ridge&debug=fps`), after the first frame. The on-screen `?debug=fps` readout is the same window.

## v0.16.0 WebGL2 (the default)

| Phase | fps | avg ms | p50 ms | p95 ms | max ms |
|---|---:|---:|---:|---:|---:|
| No extra CPU throttle | 60.4 | 16.6 | 16.7 | 16.7 | 33.4 |
| CPU 4× (mid-tier proxy) | 43.2 | 23.4 | 16.7 | 33.4 | 33.4 |
| CPU 6× (low-end proxy) | 31.2 | 32.2 | 33.3 | 33.4 | 50.0 |

On the phone-sized viewport with SwiftShader and no extra CPU throttle, the renderer holds the 60 fps vsync. The `?debug=fps` line read `60 fps  16.7 ms`. Under the 4× CPU slowdown the median frame is still 16.7 ms and the average falls to about 43 fps, because building the batch is JavaScript (iso tessellation every frame) and SwiftShader does not hide that the way a phone GPU would. The 6× slowdown sits near 30 fps.

## v0.15 Canvas2D, same machine (baseline, before the swap)

| Phase | fps | avg ms | p50 ms | p95 ms |
|---|---:|---:|---:|---:|
| No extra CPU throttle | 60.4 | 16.6 | 16.7 | 16.7 |
| CPU 4× | 58.4 | 17.1 | 16.7 | 16.8 |
| CPU 6× | 45.6 | 22.1 | 16.7 | 33.4 |

Canvas2D drops less under CPU throttle here, because this machine's 2D canvas path is lighter than SwiftShader's GL path. That is a property of the VM, not of a phone GPU. The Canvas2D backend (`?renderer=canvas`, and the automatic fallback when WebGL2 is missing or the context does not restore) is the mitigation from D-00241 for a GPU that cannot run the batch. **Superseded 2026-11-30 (D-00242 / v0.16.1):** automatic fallback was removed; Canvas2D is opt-in only, and a WebGL failure shows an error instead. The numbers in this profile are unchanged.

## What this means for the 60 fps bar

The slice bar is 60 fps on a mid-range phone. On the phone viewport this build holds 60 when the CPU is not artificially slowed. The 4× figure (about 43 fps) is the honest floor on **software GL plus a mid-tier CPU slowdown**, not a measurement from a phone. A real mid-range phone GPU is not the bottleneck for one 1,900-triangle draw. If a later profile on a device shows the JavaScript tessellation missing 60, the next cut is to cache the static tile batch and only rebuild units, the cursor, and highlights.
