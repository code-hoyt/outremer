// Shared Playwright setup for the e2e scripts: a phone at 390x844 CSS px, DPR 3, touch (iPhone 13 class).
// BASE: the game URL (argv[2] or E2E_BASE, default the local preview server). SHOTS: screenshot folder.
import { devices } from 'playwright';
import { mkdirSync } from 'fs';

export const PHONE = { ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true };
export const BASE = (process.argv[2] || process.env.E2E_BASE || 'http://localhost:8765/').replace(/\?.*$/, '').replace(/\/?$/, '/');
export const SHOTS = process.env.E2E_SHOTS || 'test-results/e2e';
mkdirSync(SHOTS, { recursive: true });
