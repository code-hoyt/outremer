// Outremer — battle shell. Rules stay in the engine-agnostic modules. This file owns the campaign
// DOM (title, board, HUD, on-screen pad) and drives the battle scene: one input layer, one renderer.
import { CONFIG } from './config';
import * as G from './game';
import { planTurn, intents } from './ai';
import { MAPS, resolveMap, skirmishMaps } from './maps';
import { MISSIONS, missionById } from './missions';
import { loadParty, saveParty, clearParty, emptyParty, activeCompanions, joined, recruit, toggleActive, companionDef, traitDef,
  recruitWins, finaleUnlocked, startFinale, notJoined, recordWin, recordLoss, loadChronicle, addChronicle, openRecruits } from './party';
import { loadHero, saveHero, portraitSvg } from './hero';
import { openCreator, creatorOpen, creatorKey, creatorState } from './create';
import { onTap } from './tap';
import { mulberry32 } from './rng';
import { getStore } from './store';
import { partyEnv, type ChronicleEntry } from './party';
import type { AbilityId, BattleState, CompanionId, Facing, HeroDef, MapDef, Mission, Party, Pos, Side, StatusId, Unit } from './types';
import type { AttackPreview, AbilityResult, StrikeResult } from './game';
import type { Renderer } from './render/Renderer';
import type { Gfx } from './render/gfx';
import { createRenderer } from './render/createRenderer';
import { RendererInitError, showRendererError, type RendererFailure } from './render/errorScreen';
import { WebGL2Renderer } from './render/gl2';
import type { RoleDef } from './config';
import { createLoop } from './engine/loop';
import { acceptPointer, createInput, type InputHub } from './engine/input';
import { createBattleScene } from './battle/scene';

// ---------------------------------------------------------------- UI types (this module only)
type UiMode = 'busy' | 'menu' | 'actmenu' | 'free' | 'move' | 'target' | 'confirm' | 'facing';
interface UiState {
  mode: UiMode; cursor: Pos; menu: null; menuIndex: number;
  moveInfo: ReturnType<typeof G.reachable> | null; target: Unit | null; rangeOf: Unit | null;
  lastTap: string | null; ability: AbilityId | null; facingTap?: number | null;
}
type Anim = { type: 'move'; path: Pos[]; t0: number } | { type: 'lunge'; tx: number; ty: number; t0: number } | { type: 'flash'; t0: number } | { type: 'die'; t0: number };
interface FloatText { x: number; y: number; text: string; color: string; t0: number; big?: boolean | number }
interface Layout {
  w: number; h: number; tw: number; k: number; hz: number; s: number; dpr: number; bx: number; by: number;
  panX: number; panY: number; boardW: number; boardH: number; debugAnchor: boolean; ox: number; oy: number;
}
type PickerKind = 'title' | 'missions' | 'brief' | 'confirm' | 'recruit' | 'ending' | 'chronicle' | 'end';
interface PickerItem { id?: string; label: string; sub?: string; cls?: string; act: () => void }
interface ConfirmArg { title: string; line?: string; warn?: string; go: () => void; back: () => void }
type ChronicleRun = ChronicleEntry & { fromTitle?: boolean };
type PickerArg = Mission | ConfirmArg | ChronicleRun | null;
interface Picker { kind: PickerKind; items: PickerItem[]; index: number; arg: PickerArg; at: number }
interface MenuItem { id: string; label: string; on: boolean; note?: string; ability?: AbilityId }
type ScreenUnit = Pos & { id: number };

const V = CONFIG.view, P = CONFIG.palette, ART = CONFIG.art;
const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
let cv = $<HTMLCanvasElement>('cv');
let g: Gfx; // the frame's drawing surface (WebGL batch or Canvas2D)
let renderer: Renderer | undefined;
let rendererFailed = false;
let frameLoop: ReturnType<typeof createLoop> | undefined;
let input!: InputHub;
let zoomExtra = 0; // integer steps added to the fit / phone art scale

// ---------------------------------------------------------------- seeded RNG (?seed=N for tests)
const params = new URLSearchParams(location.search);
const debugFlags = new Set((params.get('debug') || '').split(',').filter(Boolean));
const debugAnchor = debugFlags.has('anchor');
const debugFps = debugFlags.has('fps');
const seedParam = params.get('seed');
const makeRng = () => (seedParam ? mulberry32(Number(seedParam)) : Math.random);
// ?map=<id|number> starts that map directly; otherwise the title screen offers a map picker
const mapParam = resolveMap(params.get('map'));
const missionParam = missionById(params.get('mission')); // ?mission=<id> starts that mission directly (tests)
const MAP_KEY = 'outremer.map';
const lastMap = (): MapDef | null => resolveMap(getStore().get(MAP_KEY));
partyEnv.artTest = /[?&]art=test\b/.test(location.search); // ?art=test: Renaud's test portrait (src/party.ts)

// ---------------------------------------------------------------- state
let S!: BattleState, ui!: UiState, anims!: Map<number, Anim>, floats!: FloatText[];
let layout!: Layout; // set by resize() before anything draws (undefined until then)
let intentCache: { key: string; list: ReturnType<typeof intents> } | null = null; // Turncoat's Eye: { key, list }
let mapId = (mapParam || lastMap() || resolveMap(CONFIG.defaultMap) || MAPS[0]).id;
let playedBefore = !!lastMap(); // first visit → the title preselects "Create your hero"
let hero: HeroDef | null = loadHero(); // the created main character (localStorage), or null = default squad
let party: Party = loadParty(); // recruited companions + mission progress (localStorage, src/party.ts)
let mission: Mission | null = null; // the mission being fought (src/missions.ts), or null = a plain map battle
let picker: Picker | null = null; // { kind: 'title'|'missions'|'brief'|'recruit'|'end', items: [{ label, sub, act }], index } while the overlay menu is up
function reset(id: string = mapId, { start = true, mission: m = null }: { start?: boolean; mission?: Mission | null } = {}): void {
  mission = m;
  if (m) id = m.map;
  mapId = id;
  if (!resolveMap(id)!.missionOnly) getStore().set(MAP_KEY, id);
  // campaign: the difficulty step counts recruit missions already won; the finale knows who you don't have
  const camp = hero && m && m.kind !== 'skirmish' ? { wins: recruitWins(party), missed: m.kind === 'finale' ? notJoined(party) : [] } : {};
  S = G.createState(makeRng(), id, hero, { companions: hero ? activeCompanions(party) : [], mission: m, ...camp });
  intentCache = null;
  ui = { mode: 'busy', cursor: { x: 0, y: 0 }, menu: null, menuIndex: 0, moveInfo: null, target: null, rangeOf: null, lastTap: null, ability: null };
  anims = new Map(); floats = [];
  $('title').querySelector('span')!.textContent = m && m.kind !== 'skirmish' ? m.title : S.mapName;
  if (layout) resize();
  if (!start) { updatePanel(); return; }
  playedBefore = true;
  closePicker();
  nextTurn();
}

// ---------------------------------------------------------------- map picker (title + Victory/Defeat overlay)
// Same flow as the command menu: d-pad/keys up/down move the highlight, A picks, taps pick directly.
const mapLabel = (m: MapDef, i: number) => `${i + 1} · ${m.name}`;
const heroLine = (): string => `<span class="hero-line"><span class="hero-por">${portraitSvg(hero!.portrait)}</span>${esc(hero!.name)} · ${CONFIG.creation.classLabel[hero!.role]}</span>`;
const compImg = (id: CompanionId, cls = '') => `<img class="comp-img ${cls}" src="${compDef(id).portrait}" alt="">`;
// the squad strip on the mission board: hero + recruited companions (tap a companion: field / bench)
function partyStrip(): string {
  const hero = heroOrThrow();
  const act = activeCompanions(party);
  const comps = joined(party).map((id) => `<button class="comp ${act.includes(id) ? 'on' : 'off'}" data-comp="${id}" title="${esc(compDef(id).name)}">${compImg(id)}<small>${esc(compDef(id).short)}</small></button>`).join('');
  return `<span class="party"><span class="comp on hero-chip"><span class="hero-por">${portraitSvg(hero.portrait)}</span><small>${esc(hero.name)}</small></span>${comps}</span>`
    + `<span class="party-note">${joined(party).length ? `Squad: hero + ${act.length}/${CONFIG.party.maxCompanions} companions · tap to field / rest` : 'Win recruit missions to grow your company.'}</span>`;
}
/** the created hero; only called on screens that exist once a hero is made */
const compDef = (id: CompanionId | null | undefined) => companionDef(id)!; // companion ids in play are valid
const traitOf = (id: string | null | undefined) => traitDef(id)!;
const heroOrThrow = (): HeroDef => { if (!hero) throw new Error('no hero'); return hero; };
/** a mission's map (mission data is checked by the unit tests) */
const mapOf = (key: string): MapDef => resolveMap(key)!;
function missionItem(m: Mission): PickerItem {
  if (m.kind === 'skirmish') {
    const map = mapOf(m.map), wins = party.done[m.id] || 0;
    return { id: 'm-' + m.id, label: m.title, sub: `${map.blurb}${wins ? ` · ✓ won ×${wins}` : ''}`, act: () => confirmStart({ title: m.title, line: map.blurb as string, go: () => reset(m.map, { mission: m }), back: () => openPicker('missions', m) }) };
  }
  if (m.kind === 'finale') {
    if (party.finale === 'won') return { id: 'm-' + m.id, cls: 'done', label: `✓ ${m.title}`, sub: 'Done · the Red Captain fell', act: () => {} };
    const need = CONFIG.campaign.finaleAfterWins - recruitWins(party);
    if (need > 0) return { id: 'm-' + m.id, cls: 'locked', label: `🔒 ${m.title}`, sub: `Win ${need} more recruit mission${need > 1 ? 's' : ''} to unlock`, act: () => {} };
    return { id: 'm-' + m.id, cls: 'new finale', label: `★ ${m.title}`, sub: m.sub, act: () => openPicker('brief', m) };
  }
  const done = party.done[m.id];
  if (done) {
    const c = compDef(m.companion!);
    const sub = done === 'missed' ? `Closed · ${esc(c.name)} was missed` : `${done === 'recruited' ? `Done · ${esc(c.name)} joined` : `Done · ${esc(c.name)} declined`}<br>Clue: ${esc(m.clue)}`;
    return { id: 'm-' + m.id, cls: 'done', label: `${done === 'missed' ? '✗' : '✓'} ${m.title}`, sub, act: () => {} };
  }
  return { id: 'm-' + m.id, cls: 'new', label: m.title, sub: m.sub, act: () => openPicker('brief', m) };
}
function openPicker(kind: PickerKind, arg: PickerArg = null): void {
  const cur = MAPS.findIndex((m) => m.id === mapId);
  let items: PickerItem[], index = 0;
  const title = (t: string) => { $('ov-title').textContent = t; };
  $('overlay').className = 'kind-' + kind;
  if (kind === 'title') {
    title('OUTREMER');
    if (hero) {
      items = [{ id: 'mission-board', label: 'Mission board', sub: 'Take a mission · recruit companions · skirmish', act: () => openPicker('missions') },
        { id: 'new-hero', label: 'New hero', sub: `Roll a new main character (replaces ${esc(hero!.name)} and starts a new company)`, act: startCreator }];
      const chr = loadChronicle();
      if (chr.length) items.push({ id: 'chronicle', label: 'Chronicle', sub: `Last run: ${esc(chr[0].hero.name)} · ${chr.length} on this device`, act: () => openPicker('chronicle', { ...chr[0], fromTitle: true }) });
      $('ov-text').innerHTML = heroLine() + (joined(party).length ? `<br>Company: ${joined(party).map((id) => esc(compDef(id).name)).join(', ')}` : '');
    } else {
      const maps = skirmishMaps();
      items = maps.map((m, i) => ({ id: 'map-' + m.id, label: mapLabel(m, i), sub: m.blurb as string, act: () => confirmStart({ title: m.name, line: m.blurb as string, go: () => reset(m.id), back: () => { openPicker('title'); picker!.index = i + 1; syncPicker(); } }) }));
      items.unshift({ id: 'create-hero', label: 'Create your hero', sub: 'Portrait, class, stats, name — then take missions', act: startCreator });
      $('ov-text').innerHTML = 'Make your hero, or fight with the default squad';
      index = playedBefore ? Math.max(0, maps.findIndex((m) => m.id === mapId)) + 1 : 0; // first visit: "Create your hero"
    }
  } else if (kind === 'missions') {
    // FFTA2-style quest board: vague titles; the brief shows who you're going to save
    if (S.over || (mission && mission.kind !== 'skirmish')) reset(skirmishMaps().some((m) => m.id === mapId) ? mapId : CONFIG.defaultMap, { start: false }); // idle current squad behind the board
    title('MISSION BOARD');
    items = MISSIONS.map(missionItem);
    items.push({ id: 'back-title', label: '◀ Back', act: () => openPicker('title') });
    $('ov-text').innerHTML = partyStrip();
    index = Math.max(0, items.findIndex((it) => it.cls === 'new'));
    const am = arg as Mission | null;
    if (am && am.id) index = Math.max(0, MISSIONS.findIndex((m) => m.id === am.id));
  } else if (kind === 'brief' && (arg as Mission).kind === 'finale') {
    const m = arg as Mission, act = activeCompanions(party), miss = notJoined(party).concat(openRecruits(party).map((r) => r.companion!));
    title(m.title.toUpperCase());
    const won = MISSIONS.filter((r) => r.kind === 'recruit' && (party.done[r.id] === 'recruited' || party.done[r.id] === 'declined'));
    const li = (t: unknown, cls = '') => `<li class="${cls}">${esc(t)}</li>`;
    const leftover = openRecruits(party);
    $('ov-text').innerHTML = `<span class="brief finale-brief"><span>${esc(m.intro)}<ul class="clues">${won.map((r) => li(r.clue, 'clue')).join('')}`
      + `${act.map((c) => li(m.fielded![c], 'pay')).join('')}${miss.filter((c, i) => miss.indexOf(c) === i).map((c) => li(m.missed![c], 'miss')).join('')}</ul></span></span>`
      + `<span class="party-note">Defeat the Red Captain (red ring), or every raider. ${leftover.length ? `Beginning closes ${leftover.map((r) => esc(r.title)).join(', ')}: ${leftover.map((r) => esc(compDef(r.companion!).short)).join(', ')} will be missed.` : ''}</span>`;
    items = [{ id: 'begin', label: 'Begin', sub: `${mapOf(m.map).name}${leftover.length ? ' · closes the last mission' : ''}`, act: () => confirmStart({ title: m.title, line: esc(m.sub), warn: leftover.length ? `This closes ${leftover.map((r) => esc(r.title)).join(', ')}: ${leftover.map((r) => esc(compDef(r.companion!).short)).join(', ')} will be missed.` : '', go: () => { startFinale(party); saveParty(party); reset(m.map, { mission: m }); }, back: () => openPicker('brief', m) }) },
      { id: 'back-board', label: 'Back', act: () => openPicker('missions', m) }];
  } else if (kind === 'brief') {
    const m = arg as Mission;
    title(m.title.toUpperCase());
    const c = compDef(m.companion!);
    $('ov-text').innerHTML = `<span class="brief"><span class="comp-por">${compImg(m.companion!)}</span><span><b class="who">${esc(c.name)}</b> <small>${esc(CONFIG.creation.classLabel[c.role])}</small><br>${esc(m.intro)}${Object.entries(m.clueLines || {}).filter(([id]) => party.done[id] === 'recruited' || party.done[id] === 'declined').map(([, t]) => `<br><i class="clue">${esc(t)}</i>`).join('')}</span></span>`
      + `<span class="party-note">Win the battle. ${esc(c.short)} (green ring) fights on their own and must survive.</span>`;
    items = [{ id: 'begin', label: 'Begin', sub: mapOf(m.map).name, act: () => confirmStart({ title: m.title, line: `${esc(c.name)} · ${mapOf(m.map).name}`, go: () => reset(m.map, { mission: m }), back: () => openPicker('brief', m) }) },
      { id: 'back-board', label: 'Back', act: () => openPicker('missions', m) }];
  } else if (kind === 'confirm') {
    // v0.12: every battle start asks first. Input-agnostic (tap, ▲▼ + A/B, Enter/Escape, later a controller).
    // Yes is highlighted, but taking it needs a fresh press after confirmDebounceMs; No and B go back.
    title('BEGIN MISSION?');
    const o = arg as ConfirmArg;
    $('ov-text').innerHTML = `<span class="confirm"><b>${esc(o.title)}</b>${o.line ? `<br><small>${o.line}</small>` : ''}${o.warn ? `<span class="warn">⚠ ${o.warn}</span>` : ''}</span>`;
    items = [{ id: 'confirm-yes', cls: 'primary', label: 'Yes, begin', act: o.go }, { id: 'confirm-no', label: 'No', sub: 'Back', act: o.back }];
  } else if (kind === 'recruit') {
    // their join offer, then you choose. Declining is final for now (DESIGN open question).
    const m = mission!, c = compDef(m.companion!), t = traitOf(c.trait);
    title(c.name.toUpperCase());
    $('ov-text').innerHTML = `<span class="brief"><span class="comp-por">${compImg(m.companion!)}</span><span>${esc(m.outro)}</span></span>`
      + `<span class="trait"><b>${esc(CONFIG.creation.classLabel[c.role])} · ${esc(t.name)}</b><br>＋ ${esc(t.pro)}<br>－ ${esc(t.con)}</span>`;
    const decide = (yes: boolean) => () => { recruit(party, m.id, m.companion!, yes); saveParty(party); openPicker('missions', m); };
    items = [{ id: 'accept', label: `Accept`, sub: `${esc(c.name)} joins your company`, act: decide(true) },
      { id: 'decline', label: 'Decline', sub: 'Part ways. The mission stays done.', act: decide(false) }];
  } else if (kind === 'ending') {
    // the finale won: one ending card (the reliquary stays a mystery; a hint if Wren was there)
    const m = mission!, run = arg as ChronicleRun, act = run.squad;
    title('THE RELIQUARY');
    $('ov-text').innerHTML = `<span class="ending">${esc(m.ending)}${act.includes('wren') ? `<br><i>${esc(m.endingWren)}</i>` : ''}</span>`
      + `<span class="ending-lines">${act.map((c) => `<span class="brief"><span class="comp-por">${compImg(c)}</span><span>${esc(m.endLines![c])}</span></span>`).join('')}</span>`;
    items = [{ id: 'to-chronicle', label: 'Chronicle', sub: 'How this company\'s story went', act: () => openPicker('chronicle', run) }];
  } else if (kind === 'chronicle') {
    // this run (saved on the device), then: roll a new hero, or keep this one on the board (skirmishes)
    const e = arg as ChronicleRun, all = loadChronicle();
    title('CHRONICLE');
    const st: Record<string, string> = { joined: 'joined', declined: 'declined', missed: 'missed' };
    const name = (id: string): string => MISSIONS.find((x) => x.id === id)?.title || id;
    $('ov-text').innerHTML = `<span class="chronicle"><span class="hero-line"><span class="hero-por">${portraitSvg(e.hero.portrait)}</span>${esc(e.hero.name)} · ${esc(CONFIG.creation.classLabel[e.hero.role] || e.hero.role)}</span>`
      + `<span class="chr-row">${(Object.entries(e.companions) as [CompanionId, string][]).map(([c, v]) => `<span class="chr-comp ${v}">${compImg(c)}<small>${esc(compDef(c).short)} · ${st[v] || v}</small></span>`).join('')}</span>`
      + `<span class="chr-line">Order: ${e.order.map((id) => esc(name(id))).join(' → ')}</span>`
      + `<span class="chr-line">Finale squad: ${esc(e.hero.name)}${e.squad.map((c) => ', ' + esc(compDef(c).short)).join('')} · battles lost: ${e.losses}</span>`
      + `<span class="chr-line small">${all.length} run${all.length === 1 ? '' : 's'} in the chronicle on this device</span></span>`;
    items = e.fromTitle ? [{ id: 'back-title', label: '◀ Back', act: () => openPicker('title') }]
      : [{ id: 'new-run', cls: 'primary', label: 'Roll a new hero', sub: 'Starts a new company (this chronicle is kept)', act: startCreator },
        { id: 'to-board', label: 'Back to board', sub: `Keep ${esc(hero!.name)}: skirmishes stay open`, act: () => openPicker('missions') }];
  } else if (hero) {
    // Victory / Defeat with a hero: Retry (same squad, fresh battle; no penalty) or back to the board
    const lost = S.over !== 'victory';
    items = [];
    if (lost || !(mission && mission.kind === 'recruit' && party.done[mission.id])) items.push({ id: 'restart', label: lost ? 'Retry' : 'Play again', sub: mission ? mission.title : S.mapName, act: () => reset(mapId, { mission }) });
    items.push({ id: 'to-board', label: lost ? 'Back to board' : 'Mission board', act: () => openPicker('missions', mission) });
  } else {
    const maps = skirmishMaps(), ci = Math.max(0, maps.findIndex((m) => m.id === mapId));
    const next = maps[(ci + 1) % maps.length];
    items = [{ id: 'restart', label: 'Play again', sub: (MAPS[cur] || maps[0]).name, act: () => reset(mapId) }];
    if (maps.length > 1) items.push({ id: 'next-map', label: `Next map: ${next.name}`, act: () => reset(next.id) });
    items.push({ id: 'choose-map', label: 'Choose map', act: () => openPicker('title') });
  }
  picker = { kind, items, index, arg, at: performance.now() };
  $('ov-list').innerHTML = items.map((it, i) =>
    `<button class="btn pick ${it.cls || ''}" ${it.id ? `id="${it.id}"` : ''} data-pick="${i}">${it.label}${it.sub ? `<small>${it.sub}</small>` : ''}</button>`).join('');
  syncPicker();
  $('overlay').classList.remove('hidden');
  setPicking(true);
  syncPad();
}
// while a list screen is up, the unit panel steps aside so the list gets the room (the pad stays)
function setPicking(on: boolean) {
  if ($('app').classList.contains('picking') === on) return;
  $('app').classList.toggle('picking', on);
  if (layout) resize();
}
// B on a picker: one screen back (recruit offer: must choose)
function pickerBack(): void {
  if (!picker) return;
  const k = picker.kind;
  if (k === 'title' && S.over) return openPicker('end');
  if (k === 'missions') return openPicker('title');
  if (k === 'brief') return openPicker('missions', picker.arg);
  if (k === 'confirm') return (picker.arg as ConfirmArg).back();
}
// the confirm dialog swallows input for a moment after it opens (a double tap or a held key can't pass through)
const pickerBusy = (): boolean => !!picker && picker.kind === 'confirm' && performance.now() - picker.at < C.confirmDebounceMs;
function confirmStart(o: ConfirmArg) { openPicker('confirm', o); }
const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (t: unknown): string => String(t).replace(/[&<>"]/g, (c) => ESC[c]);
// "New hero": the BG-style creation wizard (src/create.ts). Done = save + rebuild the squad + back to the title.
function startCreator() {
  closePicker();
  openCreator({
    // a new hero starts a new company: recruited companions and mission progress are cleared
    onDone: (h) => { hero = h; saveHero(h); party = emptyParty(); clearParty(); reset(skirmishMaps().some((m) => m.id === mapId) ? mapId : CONFIG.defaultMap, { start: false }); openPicker('title'); },
    onCancel: () => openPicker('title'),
  });
  syncPad();
}
function closePicker() { picker = null; $('overlay').className = 'hidden'; setPicking(false); syncPad(); }
function syncPicker() {
  if (!picker) return;
  const p = picker;
  $('ov-list').querySelectorAll<HTMLElement>('[data-pick]').forEach((b) => {
    const on = Number(b.dataset.pick) === p.index;
    b.classList.toggle('sel', on);
    if (on && b.scrollIntoView) b.scrollIntoView({ block: 'nearest' }); // long lists scroll with the pad
  });
}
function pickerStep(step: number) { if (!picker || pickerBusy()) return; picker.index = (picker.index + step + picker.items.length) % picker.items.length; syncPicker(); }
function pickerChoose(i = picker ? picker.index : 0) { if (!picker || pickerBusy()) return; const it = picker.items[i]; if (it) it.act(); }

// ---------------------------------------------------------------- layout / projection
function resize() {
  if (!renderer) return;
  const vp = renderer.resize();
  const dpr = vp.dpr;
  const r = { width: vp.width, height: vp.height };
  const maxH = Math.max(...S.heights.flat());
  const pad = V.mapPaddingPx;
  const n = S.w + S.h;
  const T = ART.tile[0], STEP = ART.step, head = ART.headroom;
  // Board AABB in art px. Width n/2 * T; height is the space above and below the origin
  // (highest tile's top vertex + headroom, plus the front of the board and one height step).
  const boardW = (n / 2) * T;
  const boardH = (n / 4) * T + (maxH + 1) * STEP + head;
  const availW = Math.max(1, r.width - pad * 2);
  const availH = Math.max(1, r.height - pad * 2);
  const fitS = Math.max(1, Math.min(Math.floor((availW * dpr) / boardW), Math.floor((availH * dpr) / boardH)));
  // Phones: locked integer scale (pan if needed). Wider stages: the largest s that fits.
  // zoomExtra steps that integer (pinch, triggers, +/-). It never makes s fractional.
  const base = r.width < ART.phoneBelowWidthPx ? ART.phoneScale : fitS;
  zoomExtra = Math.max(V.zoomMinScale - base, Math.min(V.zoomMaxScale - base, zoomExtra));
  const s = base + zoomExtra;
  const tw = (T * s) / dpr;          // CSS px; tw * dpr === T * s, a whole number
  const k = tw / T;                  // CSS px per art px === s / dpr
  const hz = (STEP * s) / dpr;
  const top = maxH * hz + tw / 4 + head * k;        // above oy
  const bottom = (n - 2) * tw / 4 + tw / 4 + hz;    // below oy
  // Snap the origin so tile centers (and so sprite pixels) sit on the device-pixel grid.
  const bx = Math.round((r.width / 2 - (S.w - S.h) * tw / 4) * dpr) / dpr;
  const by = Math.round(((r.height - top - bottom) / 2 + top) * dpr) / dpr;
  layout = { w: r.width, h: r.height, tw, k, hz, s, dpr,
    bx, by,
    panX: Math.max(0, ((n / 2) * tw - r.width) / 2 + pad * 4),
    panY: Math.max(0, (top + bottom - r.height) / 2 + pad * 4),
    boardW, boardH, debugAnchor, ox: 0, oy: 0 }; // ox/oy: applyCam
  applyCam();
}
// ---------------------------------------------------------------- camera (drag to pan, follows active unit)
const cam = { x: 0, y: 0, tx: 0, ty: 0, follow: false };
const clampCam = (c: Pos) => { c.x = Math.max(-layout.panX, Math.min(layout.panX, c.x)); c.y = Math.max(-layout.panY, Math.min(layout.panY, c.y)); };
function applyCam() { clampCam(cam); layout.ox = layout.bx + cam.x; layout.oy = layout.by + cam.y; }
// ease the camera so tile (x,y) is centered horizontally (only matters when zoomed past fit)
function focusTile(x: number, y: number) {
  if (!layout) return;
  const c = { x: -(x - y) * layout.tw / 2 + (S.w - S.h) * layout.tw / 4, y: 0 };
  clampCam(c); cam.tx = c.x; cam.ty = c.y; cam.follow = true;
}
// top-center of tile (x,y) at height h, in CSS px
function proj(x: number, y: number, h: number) {
  const { tw, hz, ox, oy } = layout;
  return { x: ox + (x - y) * tw / 2, y: oy + (x + y) * tw / 4 - h * hz };
}
const tileTop = (x: number, y: number) => proj(x, y, G.heightAt(S, x, y));

// ---------------------------------------------------------------- drawing helpers
function shade(hex: string, f: number) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v * f))));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
function diamond(cx: number, cy: number, tw: number) {
  g.beginPath();
  g.moveTo(cx, cy - tw / 4); g.lineTo(cx + tw / 2, cy); g.lineTo(cx, cy + tw / 4); g.lineTo(cx - tw / 2, cy);
  g.closePath();
}
function drawTile(x: number, y: number, hl: string|undefined) {
  const h = G.heightAt(S, x, y);
  const t = P.terrain[S.terrain[y][x]];
  const { tw, hz } = layout;
  const c = tileTop(x, y);
  const depth = (h + 1) * hz; // draw sides down to below ground
  // left face
  g.beginPath();
  g.moveTo(c.x - tw / 2, c.y); g.lineTo(c.x, c.y + tw / 4); g.lineTo(c.x, c.y + tw / 4 + depth); g.lineTo(c.x - tw / 2, c.y + depth);
  g.closePath(); g.fillStyle = shade(t.side, 0.95); g.fill();
  // right face
  g.beginPath();
  g.moveTo(c.x + tw / 2, c.y); g.lineTo(c.x, c.y + tw / 4); g.lineTo(c.x, c.y + tw / 4 + depth); g.lineTo(c.x + tw / 2, c.y + depth);
  g.closePath(); g.fillStyle = shade(t.side, 0.7); g.fill();
  // strata lines per level
  g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1;
  for (let i = 1; i <= h; i++) {
    const yy = c.y + i * hz;
    g.beginPath(); g.moveTo(c.x - tw / 2, yy); g.lineTo(c.x, yy + tw / 4); g.lineTo(c.x + tw / 2, yy); g.stroke();
  }
  // top
  diamond(c.x, c.y, tw);
  const light = 0.92 + h * 0.05 + ((x + y) % 2) * 0.04;
  g.fillStyle = shade(t.top, light); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.stroke();
  if (layout.debugAnchor) {
    g.fillStyle = '#ffe14a';
    g.fillRect(c.x - 0.5, c.y - 0.5, 1, 1);
  }
  if (hl) { diamond(c.x, c.y, tw * 0.92); g.fillStyle = hl; g.fill(); }
  if (S.reliquary && S.reliquary.x === x && S.reliquary.y === y) { // Wren's amulet hums: the reliquary lies here
    const pulse = 0.55 + 0.35 * Math.sin(performance.now() * 0.004);
    diamond(c.x, c.y, tw * 0.7); g.globalAlpha = pulse; g.strokeStyle = P.reliquary; g.lineWidth = 2.5 * layout.k; g.stroke();
    g.font = `bold ${Math.round(14 * Math.max(0.8, layout.k))}px Georgia, serif`; g.textAlign = 'center'; g.fillStyle = P.reliquary;
    g.fillText('✦', c.x, c.y + tw / 8 + 5 * layout.k); g.globalAlpha = 1; g.lineWidth = 1;
  }
}

// Screen direction of a facing: N(-y)=up-right, E(+x)=down-right, S(+y)=down-left, W(-x)=up-left
const FACE_VEC = [[1, -0.5], [1, 0.5], [-1, 0.5], [-1, -0.5]];
const FACE_ARROW = ['↗', '↘', '↙', '↖'];

function unitScreenPos(u: Unit, now: number) {
  const a = anims.get(u.id);
  let fx = u.x, fy = u.y, h = G.heightAt(S, u.x, u.y), ox = 0, oy = 0;
  if (a && a.type === 'move') {
    const t = Math.min(1, (now - a.t0) / (V.moveStepMs * (a.path.length - 1 || 1)));
    const f = t * (a.path.length - 1);
    const i = Math.min(a.path.length - 2, Math.floor(f));
    const p0 = a.path[Math.max(0, i)], p1 = a.path[Math.max(0, i) + 1] || p0;
    const lt = f - i;
    fx = p0.x + (p1.x - p0.x) * lt; fy = p0.y + (p1.y - p0.y) * lt;
    const h0 = G.heightAt(S, p0.x, p0.y), h1 = G.heightAt(S, p1.x, p1.y);
    h = h0 + (h1 - h0) * lt + Math.sin(lt * Math.PI) * (Math.abs(h1 - h0) * 0.6 + 0.3);
  }
  if (a && a.type === 'lunge') {
    const t = Math.min(1, (now - a.t0) / V.attackLungeMs);
    const amt = Math.sin(t * Math.PI) * 0.35;
    const p0 = proj(u.x, u.y, 0), p1 = proj(a.tx, a.ty, 0);
    ox = (p1.x - p0.x) * amt; oy = (p1.y - p0.y) * amt;
  }
  const p = proj(fx, fy, h);
  return { x: p.x + ox, y: p.y + oy, depth: fx + fy };
}

// ?art=test — style-test sprite sheet for Renaud only; default build unchanged.
// Sheet + timings + hand anchors: CONFIG.artTest (cols: stand, stepL, pass, stepR, windup, swing; row 0 front, row 1 back).
// Body frames are always empty-handed; during an attack the weapon sprite is drawn at the frame's hand anchor.
const AT = CONFIG.artTest;
const ART_TEST = typeof location !== 'undefined' && /[?&]art=test\b/.test(location.search) ? (() => {
  const img = new Image(); img.src = AT.sheet;
  const nat = AT.native ? Object.assign(new Image(), { src: AT.native.sheet }) : null; // native-res pixel sheet
  const weapons: Record<string, { img: HTMLImageElement; grip: [number, number] }> = {};
  for (const [id, w] of Object.entries(AT.weapons)) { const wi = new Image(); wi.src = w.src; weapons[id] = { img: wi, grip: w.grip }; }
  return { img, nat, weapons, atk: new Map<number, number>(), force: new Map<number, number>() };
})() : null;
/** the ?art=test runtime; only read on code paths that check ART_TEST first */
const artT = () => ART_TEST!;
function artFrame(u: Unit, a: Anim | undefined, now: number, isActive: boolean): number {
  const F = AT.frames;
  if (artT().force.has(u.id)) return artT().force.get(u.id)!; // test hook: hold one frame
  if (a && a.type === 'lunge' && artT().atk.get(u.id) !== a.t0) artT().atk.set(u.id, a.t0);
  const at = artT().atk.get(u.id);
  if (at != null && now - at < AT.attackMs) return now - at < AT.windupMs ? F.windup : F.swing; // wind-up, then swing (held)
  if (a && a.type === 'move') return AT.walk[Math.floor(now / AT.moveFrameMs) % AT.walk.length]; // walking along a path
  if (isActive) return F.stand;                                                                   // standing frame on his turn
  return AT.walk[Math.floor(now / AT.idleFrameMs) % AT.walk.length];                             // idle walk-in-place
}
// Weapon layer: draw weapon `id` gripped at the hand anchor of frame f (cell px, unmirrored art space).
function drawArtWeapon(f: number, back: boolean, id: string, sc: number, ox: number, oy: number) {
  const name = AT.cols[f], hand = AT.hand[back ? 'back' : 'front'][name], w = artT().weapons[id];
  if (!hand || !w || !w.img.complete || !w.img.naturalWidth) return;
  g.save();
  g.translate(ox + hand[0] * sc, oy + hand[1] * sc); g.rotate(hand[2] * Math.PI / 180); g.scale(sc, sc);
  g.drawImage(w.img, -w.grip[0], -w.grip[1]);
  g.restore();
}
// ---------------------------------------------------------------- Tristan (the player hero, 60 px art scale)
// Standing 8-dir strip + 4-diagonal walk. Left diagonals are already flipped in the files; never mirror.
const TRI = (() => {
  const v = '?v=' + CONFIG.version;
  const stand = new Image(); stand.src = ART.tristan.stand + v;
  const walk = new Image(); walk.src = ART.tristan.walk + v;
  return { stand, walk, force: new Map() };
})();
const tristanReady = () => !!(TRI.stand.complete && TRI.stand.naturalWidth && TRI.walk.complete && TRI.walk.naturalWidth);
function isTristanUnit(u: Unit) {
  if (!u || u.team !== 'player') return false;
  if (u.hero) return true;
  if (S.units.some((x) => x.hero)) return false;
  const lead = S.units.find((x) => x.team === 'player' && !x.companion);
  return !!(lead && u.id === lead.id);
}
function tristanPose(u: Unit, a: Anim|undefined, now: number) {
  if (TRI.force.has(u.id)) return TRI.force.get(u.id);
  const walkRow = ART.facingWalk[u.facing];
  const standCol = ART.facingStand[u.facing];
  if (a && a.type === 'lunge') return { sheet: 'stand', col: standCol, row: 0 };
  if (a && a.type === 'move') return { sheet: 'walk', row: walkRow, col: Math.floor(now / ART.moveFrameMs) % 2 };
  return { sheet: 'walk', row: walkRow, col: Math.floor(now / ART.idleFrameMs) % 2 };
}
// Body-centered planting (locked, Cletus 2026-11-11): the torso center sits on the tile center.
function tristanAnchorX(facingName: string) {
  const bx = ART.bodyCenterX && (ART.bodyCenterX as Record<string, number>)[facingName];
  return bx != null ? bx : ART.anchor[0];
}
function drawTristan(u: Unit, now: number, x: number, y: number, a: Anim|undefined) {
  const [cw, ch] = ART.cell;
  const pose = tristanPose(u, a, now);
  const img = pose.sheet === 'walk' ? TRI.walk : TRI.stand;
  const facingName = ART.walkFacings[ART.facingWalk[u.facing]];
  const ax = tristanAnchorX(facingName);
  const ay = ART.anchor[1];
  const m0 = g.getTransform();
  const s = layout.s;
  const X = Math.round(m0.a * x + m0.e);
  const Y = Math.round(m0.d * y + m0.f);
  g.save();
  g.setTransform(1, 0, 0, 1, X, Y);
  g.imageSmoothingEnabled = false;
  g.drawImage(img, pose.col * cw, pose.row * ch, cw, ch, -ax * s, -ay * s, cw * s, ch * s);
  if (layout.debugAnchor) {
    // Device-pixel space: (0,0) is the snapped plant point, 1 unit = 1 device px.
    g.strokeStyle = '#ff2a7a'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(-10 * s, 0); g.lineTo(10 * s, 0); g.moveTo(0, -10 * s); g.lineTo(0, 10 * s); g.stroke();
    g.strokeStyle = '#ffe14a'; g.strokeRect(-s / 2, -s / 2, s, s);
  }
  g.restore();
}
function drawUnit(u: Unit, now: number) {
  const { k } = layout;
  const pos = unitScreenPos(u, now);
  const pal = P[u.team];
  const a = anims.get(u.id);
  const dying = a && a.type === 'die';
  const alpha = dying ? Math.max(0, 1 - (now - a.t0) / 600) : 1;
  if (u.hp <= 0 && !dying) return;
  const isActive = S.active === u && !S.over;
  const bob = isActive && !isTristanUnit(u) ? Math.sin(now * V.bobSpeed) * V.bobAmplitudePx * k : 0;
  const dir = FACE_VEC[u.facing];
  const flip = dir[0] < 0 ? -1 : 1;
  const back = dir[1] < 0; // facing away from camera
  g.save();
  g.globalAlpha = alpha;
  const x = pos.x, y = pos.y;
  // ground: shadow, active ring, facing wedge
  g.beginPath(); g.ellipse(x, y, 15 * k, 7 * k, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(0,0,0,.32)'; g.fill();
  if (u.captain) { g.beginPath(); g.ellipse(x, y, 18 * k, 9 * k, 0, 0, Math.PI * 2); g.strokeStyle = P.captainRing; g.lineWidth = 2.5 * k; g.stroke(); }
  if (u.npc) { g.beginPath(); g.ellipse(x, y, 17 * k, 8.5 * k, 0, 0, Math.PI * 2); g.strokeStyle = P.npcRing; g.lineWidth = 2 * k; g.setLineDash([4 * k, 3 * k]); g.stroke(); g.setLineDash([]); }
  if (isActive) { g.beginPath(); g.ellipse(x, y, 19 * k, 9.5 * k, 0, 0, Math.PI * 2); g.strokeStyle = '#ffd85a'; g.lineWidth = 2.5 * k; g.stroke(); }
  g.beginPath();
  g.moveTo(x + dir[0] * 25 * k, y + dir[1] * 25 * k);
  g.lineTo(x + dir[0] * 14 * k - dir[1] * 9 * k, y + dir[1] * 14 * k + dir[0] * 4.5 * k);
  g.lineTo(x + dir[0] * 14 * k + dir[1] * 9 * k, y + dir[1] * 14 * k - dir[0] * 4.5 * k);
  g.closePath(); g.fillStyle = u.team === 'player' ? '#ffffff' : '#f0cf72'; g.globalAlpha = alpha * 0.85; g.fill();
  g.globalAlpha = alpha;

  const m0 = g.getTransform(); // CSS px -> device px (dpr), before the unit's own transform
  const useTristan = isTristanUnit(u) && tristanReady();
  if (useTristan) {
    // Art carries its own 1 px head bob; do not add the engine bob, and never mirror.
    drawTristan(u, now, x, y, a);
    if (a && a.type === 'flash' && now - a.t0 < V.hitFlashMs) {
      g.fillStyle = 'rgba(255,255,255,.45)';
      g.beginPath(); g.ellipse(x, y - 28 * k, 16 * k, 34 * k, 0, 0, Math.PI * 2); g.fill();
    }
  } else {
  g.translate(x, y - 2 * k + bob);
  const pk = layout.tw / 64; // placeholder / ?art=test sheet coords were authored for a 64-wide tile
  g.scale(pk * flip, pk);
  const artOn = ART_TEST && u.companion === 'renaud' && ART_TEST.img.complete && ART_TEST.img.naturalWidth;
  const artF = artOn ? artFrame(u, a, now, isActive) : -1;
  const N = AT.native, natCol = artOn && N && ART_TEST.nat && ART_TEST.nat.complete && ART_TEST.nat.naturalWidth ? N.cols.indexOf(AT.cols[artF]) : -1;
  if (natCol >= 0) { // ?art=test native pixel sprite: whole device px per art px, snapped to the device grid, no smoothing
    const s = Math.max(1, Math.round(AT.pixelScale * (layout.tw / 64) * m0.a));
    const [cw, ch] = N.cell, [ax, ay] = N.anchor;
    const fy = y + N.footOffsetPx * (layout.tw / 64);
    const X = Math.round(m0.a * x + m0.c * fy + m0.e);
    const Y = Math.round(m0.b * x + m0.d * fy + m0.f) + Math.round(bob * m0.d / s) * s; // bob in whole art px
    g.save(); g.setTransform(1, 0, 0, 1, X, Y); g.imageSmoothingEnabled = false;
    if (flip > 0) g.scale(-1, 1); // art faces left (same mirroring as the old sheet)
    g.drawImage(artT().nat!, natCol * cw, back ? ch : 0, cw, ch, -ax * s, -ay * s, cw * s, ch * s);
    g.restore();
  } else if (artOn) { // ?art=test: old sheet sprite (attack frames; art faces left, so mirror)
    const f = artF, sc = AT.drawHeightPx / 120, [cw, ch] = AT.cell;
    const ox = -cw / 2 * sc, oy = -126 * sc + 3;
    g.save(); g.scale(-1, 1);
    g.drawImage(artT().img, f * cw, back ? ch : 0, cw, ch, ox, oy, cw * sc, ch * sc);
    if (f === AT.frames.windup || f === AT.frames.swing) drawArtWeapon(f, back, AT.placeholderWeapon, sc, ox, oy);
    g.restore();
  } else {
  // legs
  g.fillStyle = '#2b2420';
  g.fillRect(-7, -12, 5, 12); g.fillRect(2, -12, 5, 12);
  // weapon behind body when facing away
  const drawWeapon = () => {
    g.lineCap = 'round';
    if (u.role === 'knight') {
      g.strokeStyle = '#d9dde3'; g.lineWidth = 3; g.beginPath(); g.moveTo(12, -22); g.lineTo(20, -46); g.stroke();
      g.strokeStyle = '#8a6a3e'; g.lineWidth = 4; g.beginPath(); g.moveTo(8, -20); g.lineTo(16, -23); g.stroke();
    } else if (u.role === 'sergeant') {
      g.strokeStyle = '#7a5a36'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(12, -6); g.lineTo(16, -62); g.stroke();
      g.fillStyle = '#d9dde3'; g.beginPath(); g.moveTo(16, -70); g.lineTo(19, -60); g.lineTo(13, -60); g.closePath(); g.fill();
    } else if (u.role === 'archer') {
      g.strokeStyle = '#7a5a36'; g.lineWidth = 2.5; g.beginPath(); g.arc(10, -28, 16, -1.2, 1.2); g.stroke();
      g.strokeStyle = '#ddd'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(10 + 16 * Math.cos(-1.2), -28 + 16 * Math.sin(-1.2)); g.lineTo(10 + 16 * Math.cos(1.2), -28 + 16 * Math.sin(1.2)); g.stroke();
    } else if (u.role === 'skirmisher') {
      g.strokeStyle = '#d9dde3'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(11, -18); g.lineTo(19, -32); g.stroke();
      g.beginPath(); g.moveTo(-11, -18); g.lineTo(-19, -30); g.stroke();
    }
  };
  if (back) drawWeapon();
  // body / tunic
  g.fillStyle = pal.body; g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(-11, -38); g.lineTo(11, -38); g.lineTo(13, -10); g.lineTo(-13, -10); g.closePath(); g.fill(); g.stroke();
  if (u.team === 'player' && !u.templar) { // companions outside the Order: no cross, a plain sash
    g.strokeStyle = P.companionSash; g.lineWidth = 3; g.beginPath(); g.moveTo(-10, -36); g.lineTo(11, -13); g.stroke();
  } else if (!back) {
    if (u.team === 'player') { // Templar red cross
      g.fillStyle = pal.trim; g.fillRect(-2.5, -35, 5, 20); g.fillRect(-8, -29, 16, 5);
    } else { // raider sash + trim
      g.strokeStyle = pal.trim; g.lineWidth = 3; g.beginPath(); g.moveTo(-10, -36); g.lineTo(11, -13); g.stroke();
    }
  } else if (u.team === 'player') {
    g.fillStyle = pal.trim; g.fillRect(-2.5, -35, 5, 20); g.fillRect(-8, -29, 16, 5);
  }
  g.fillStyle = pal.trim; g.fillRect(-13, -12, 26, 2.5);
  // head
  g.fillStyle = '#d7a77f'; g.beginPath(); g.arc(0, -44, 6.5, 0, Math.PI * 2); g.fill();
  if (u.role === 'knight') { // great helm
    g.fillStyle = '#b8bec6'; g.fillRect(-7.5, -53, 15, 15); g.strokeStyle = '#555'; g.lineWidth = 1; g.strokeRect(-7.5, -53, 15, 15);
    if (!back) { g.fillStyle = '#222'; g.fillRect(-5, -47, 10, 2); g.fillRect(-0.8, -47, 1.6, 6); }
  } else if (u.role === 'sergeant') { // kettle hat
    g.fillStyle = '#9aa1a8'; g.beginPath(); g.ellipse(0, -48, 11, 3, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(0, -49, 6.5, Math.PI, 0); g.fill();
  } else if (u.role === 'archer') { // hood / turban
    g.fillStyle = u.team === 'player' ? '#efe2c0' : '#3f7a74'; g.beginPath(); g.arc(0, -47, 7.5, Math.PI * 0.95, Math.PI * 2.05); g.fill();
  } else if (u.role === 'skirmisher') { // wrapped head
    g.fillStyle = pal.trim; g.beginPath(); g.arc(0, -47, 7, Math.PI, 0); g.fill(); g.fillRect(-7, -47, 14, 3);
  }
  // shield
  if (u.role === 'knight' || u.role === 'sergeant') {
    g.save(); g.translate(back ? 9 : -10, -24);
    if (u.team === 'player') {
      g.fillStyle = '#f4efe2'; g.beginPath(); g.moveTo(-6, -9); g.lineTo(6, -9); g.lineTo(6, 2); g.lineTo(0, 10); g.lineTo(-6, 2); g.closePath(); g.fill();
      g.strokeStyle = '#555'; g.lineWidth = 1; g.stroke();
      g.fillStyle = P.player.trim; g.fillRect(-1.3, -8, 2.6, 15); g.fillRect(-5, -4, 10, 2.6);
    } else {
      g.fillStyle = P.enemy.accent; g.beginPath(); g.arc(0, 0, 8, 0, Math.PI * 2); g.fill();
      g.strokeStyle = P.enemy.trim; g.lineWidth = 1.6; g.stroke();
      g.fillStyle = P.enemy.trim; g.beginPath(); g.arc(0, 0, 2.5, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }
  if (!back) drawWeapon();
  } // end legacy unit drawing
  // hit flash
  if (a && a.type === 'flash' && now - a.t0 < V.hitFlashMs) {
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(-25, -75, 50, 80);
  }
  } // end placeholder / ?art=test branch
  g.restore();
  // hp bar (unflipped). Tristan: just above the cell. Placeholders: the old 64-base height, scaled to the tile.
  const barTop = useTristan ? (ART.anchor[1] + 5) * k : 64 * (layout.tw / 64);
  const bw = 30 * k, bh = 4 * k, bx = x - bw / 2, by = y - barTop + (useTristan ? 0 : bob);
  g.globalAlpha = alpha;
  g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
  const f = u.hp / u.maxHp;
  g.fillStyle = f > 0.5 ? P.hpGood : f > 0.25 ? P.hpMid : P.hpLow; g.fillRect(bx, by, bw * f, bh);
  // status pips (one letter each) above the bar
  const st = Object.keys(u.status || {});
  if (st.length) {
    g.font = `bold ${Math.round(10 * Math.max(0.8, k))}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const pw = 13 * Math.max(0.8, k), y0 = by - pw * 0.75;
    st.forEach((key, i) => {
      const cx = x + (i - (st.length - 1) / 2) * (pw + 2);
      g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(cx - pw / 2, y0 - pw / 2, pw, pw);
      g.fillStyle = P.status[key] || '#fff'; g.fillText(STATUS[key] ? STATUS[key].pip : '?', cx, y0 + 0.5);
    });
    g.textBaseline = 'alphabetic';
  }
  g.globalAlpha = 1;
}
// Turncoat's Eye (Yusuf): dashed line from each raider near him to whoever it means to strike.
// Recomputed only when the board changes (positions / HP / statuses / whose turn).
function currentIntents() {
  if (!S || S.over || !S.units.some((u) => u.hp > 0 && u.trait === 'turncoatsEye' && u.team === 'player')) return [];
  const key = S.turnCount + '|' + S.units.map((u) => `${u.x},${u.y},${u.hp},${u.facing},${Object.keys(u.status).join('')}`).join(';');
  if (!intentCache || intentCache.key !== key) intentCache = { key, list: intents(S, 'player') };
  return intentCache.list;
}
function drawIntents(now: number) {
  const list = currentIntents();
  if (!list.length) return;
  const { k } = layout;
  g.save();
  g.strokeStyle = P.intent; g.fillStyle = P.intent; g.lineWidth = 2 * k; g.setLineDash([5 * k, 4 * k]);
  g.lineDashOffset = -now / 40;
  for (const { from, to } of list) {
    const a = unitScreenPos(from, now), b = unitScreenPos(to, now);
    const ay = a.y - 30 * k, by = b.y - 30 * k;
    g.globalAlpha = 0.85;
    g.beginPath(); g.moveTo(a.x, ay); g.lineTo(b.x, by); g.stroke();
    const ang = Math.atan2(by - ay, b.x - a.x), L = 9 * k;
    g.setLineDash([]);
    g.beginPath(); g.moveTo(b.x, by); g.lineTo(b.x - L * Math.cos(ang - 0.45), by - L * Math.sin(ang - 0.45)); g.lineTo(b.x - L * Math.cos(ang + 0.45), by - L * Math.sin(ang + 0.45)); g.closePath(); g.fill();
    g.setLineDash([5 * k, 4 * k]);
  }
  g.restore();
}
const STATUS: Record<string, { pip: string; name: string; text: string }> = {
  wall: { pip: 'W', name: 'Shield Wall', text: 'front dmg ×½, covers adjacent allies' },
  brace: { pip: 'B', name: 'Braced', text: 'strikes the first foe entering its front zone' },
  pinned: { pip: 'P', name: 'Pinned', text: 'MOV −2, JUMP ≤1 this turn' },
  exposed: { pip: 'E', name: 'Exposed', text: 'DEF −3 until its next turn' },
  slowed: { pip: 'S', name: 'Slowed', text: 'MOV −1 this turn (after Shield Wall)' },
};

function render(now: number) {
  const { w, h } = layout;
  g.clearRect(0, 0, w, h);
  // highlights
  const hl = new Map();
  const key = (x: number, y: number) => y * S.w + x;
  if (ui.mode === 'move' && ui.moveInfo) for (const t of ui.moveInfo.tiles) hl.set(key(t.x, t.y), P.moveHighlight);
  // brace zones are always visible: a stance the other side can read and route around
  for (const b of S.units) if (b.hp > 0 && b.status.brace) for (const z of G.braceZone(S, b)) hl.set(key(z.x, z.y), P.zoneHighlight);
  if (ui.mode === 'facing' && S.active && S.active.status.brace) for (const z of G.braceZone(S, S.active)) hl.set(key(z.x, z.y), P.effectHighlight);
  if ((ui.mode === 'target' || ui.mode === 'confirm') && S.active) {
    const u = S.active;
    const tiles = ui.ability ? G.abilityRangeTiles(S, u, ui.ability) : G.attackTiles(S, u);
    for (const t of tiles) hl.set(key(t.x, t.y), P.attackHighlight);
    const tgt = ui.mode === 'confirm' ? ui.target : validTargetAt(ui.cursor.x, ui.cursor.y);
    if (ui.ability && tgt) for (const t of G.abilityPreview(S, u, ui.ability, tgt).tiles) hl.set(key(t.x, t.y), P.effectHighlight);
    if (ui.target) hl.set(key(ui.target.x, ui.target.y), P.targetHighlight);
  }
  if (ui.mode === 'free' && ui.rangeOf && ui.rangeOf.hp > 0) for (const t of G.reachable(S, ui.rangeOf).tiles) hl.set(key(t.x, t.y), P.rangeHighlight);
  // painter's order: back (low x+y) to front
  const order = [];
  for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) order.push([x, y]);
  order.sort((a, b) => a[0] + a[1] - (b[0] + b[1]) || a[0] - b[0]);
  const units = S.units.map((u) => ({ u, d: unitScreenPos(u, now).depth }));
  let ui2 = 0;
  units.sort((a, b) => a.d - b.d || a.u.id - b.u.id);
  for (const [x, y] of order) {
    // draw units whose depth is strictly behind this tile's row first
    while (ui2 < units.length && units[ui2].d < x + y - 0.01) drawUnit(units[ui2++].u, now);
    drawTile(x, y, hl.get(key(x, y)));
  }
  while (ui2 < units.length) drawUnit(units[ui2++].u, now);
  if (isPlayerTurn()) drawIntents(now);
  if (ui.mode === 'facing' && S.active) drawFacingArrows(S.active, now);
  if (showCursor()) drawCursor(now);
  // floating numbers
  floats = floats.filter((f) => now - f.t0 < V.damageFloatMs);
  for (const f of floats) {
    const t = (now - f.t0) / V.damageFloatMs;
    const p = tileTop(f.x, f.y);
    g.globalAlpha = 1 - Math.max(0, t - 0.6) / 0.4;
    g.font = `bold ${Math.round((f.big ? 24 : 18) * Math.max(0.8, layout.k))}px Georgia, serif`;
    g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#000'; g.fillStyle = f.color;
    const yy = p.y - 70 * layout.k - t * V.damageFloatRisePx;
    g.strokeText(f.text, p.x, yy); g.fillText(f.text, p.x, yy);
    g.globalAlpha = 1;
  }
}

const showCursor = () => S.active && S.active.team === 'player' && !S.over && ['menu', 'actmenu', 'free', 'move', 'target', 'confirm'].includes(ui.mode);
function drawCursor(now: number) {
  const { x, y } = ui.cursor;
  const c = tileTop(x, y), tw = layout.tw, k = layout.k;
  const pulse = 0.75 + 0.25 * Math.sin(now * CONFIG.view.cursorPulseSpeed);
  diamond(c.x, c.y, tw * 0.98);
  g.lineWidth = 3 * Math.max(0.8, k); g.strokeStyle = `rgba(255,216,90,${pulse})`; g.stroke();
  // bouncing pointer above the tile (FFTA-style)
  const u = G.unitAt(S, x, y);
  const top = c.y - (u ? (isTristanUnit(u) ? (ART.anchor[1] + 8) * k : 70 * (layout.tw / 64)) : 18 * k) - Math.abs(Math.sin(now * 0.006)) * 6 * k;
  g.beginPath(); g.moveTo(c.x, top + 10 * k); g.lineTo(c.x - 7 * k, top); g.lineTo(c.x + 7 * k, top); g.closePath();
  g.fillStyle = '#ffd85a'; g.fill(); g.strokeStyle = '#3a2a00'; g.lineWidth = 1.5; g.stroke();
}
// FFTA2-style facing picker: four arrows on the ground around the unit
function facingArrowPos(u: Unit, d: number) {
  const c = tileTop(u.x, u.y), k = layout.k, v = FACE_VEC[d];
  return { x: c.x + v[0] * 34 * k, y: c.y + v[1] * 34 * k };
}
function drawFacingArrows(u: Unit, now: number) {
  const k = layout.k;
  for (let d = 0; d < 4; d++) {
    const p = facingArrowPos(u, d), v = FACE_VEC[d];
    const len = Math.hypot(v[0], v[1]), ux = v[0] / len, uy = v[1] / len;
    const sel = u.facing === d;
    const sz = (sel ? 15 + 2 * Math.sin(now * 0.008) : 12) * k;
    g.beginPath();
    g.moveTo(p.x + ux * sz, p.y + uy * sz);
    g.lineTo(p.x - ux * sz * 0.6 - uy * sz, p.y - uy * sz * 0.6 + ux * sz);
    g.lineTo(p.x - ux * sz * 0.6 + uy * sz, p.y - uy * sz * 0.6 - ux * sz);
    g.closePath();
    g.fillStyle = sel ? '#ffd85a' : 'rgba(255,255,255,.55)'; g.fill();
    g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1.5; g.stroke();
    if (C.facingArrowLabels && DIR_ARM[d]) { // which pad button gives this facing
      const lx = p.x + ux * 25 * k, ly = p.y + uy * 25 * k, r = 8 * k;
      g.beginPath(); g.arc(lx, ly, r, 0, Math.PI * 2); g.fillStyle = sel ? '#8a6a2a' : 'rgba(13,12,18,.8)'; g.fill();
      g.strokeStyle = sel ? '#ffd85a' : 'rgba(216,196,143,.7)'; g.lineWidth = 1; g.stroke();
      g.fillStyle = sel ? '#fff' : '#ffd85a'; g.font = `${Math.round(9 * k)}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(ARM_GLYPH[DIR_ARM[d]], lx, ly + 0.5 * k); g.textBaseline = 'alphabetic';
    }
  }
}

function paintBattle(r: Renderer, now: number) {
  g = r.beginFrame();
  try { render(now); }
  finally { r.endFrame(); }
}

// ---------------------------------------------------------------- picking
function pointInDiamond(px: number, py: number, cx: number, cy: number, tw: number) {
  return Math.abs(px - cx) / (tw / 2) + Math.abs(py - cy) / (tw / 4) <= 1;
}
function pick(px: number, py: number) {
  // units: among sprites under the finger, prefer valid targets while targeting, then the closest body center
  const now = performance.now();
  const k = layout.k;
  const hits = G.alive(S).map((u) => ({ u, p: unitScreenPos(u, now) }))
    .filter(({ p, u }) => {
      const tall = (isTristanUnit(u) ? ART.anchor[1] : 58) * k, half = (isTristanUnit(u) ? 18 : 16) * k;
      return px > p.x - half && px < p.x + half && py > p.y - tall && py < p.y + 6 * k;
    })
    .map((h) => ({ ...h, d: Math.hypot(px - h.p.x, py - (h.p.y - 25 * k)) }));
  const targeting = (ui.mode === 'target' || ui.mode === 'confirm') && S.active;
  hits.sort((a, b) => (targeting ? (validTargetAt(b.u.x, b.u.y) ? 1 : 0) - (validTargetAt(a.u.x, a.u.y) ? 1 : 0) : 0) || a.d - b.d);
  const unitHit = hits.length ? hits[0].u : null;
  const tileHit = pickTile(px, py);
  // In move mode an exact hit on a highlighted empty tile wins over a sprite overlapping it.
  if (tileHit && ui.mode === 'move' && ui.moveInfo && !tileHit.unit &&
      ui.moveInfo.tiles.some((t) => t.x === tileHit.x && t.y === tileHit.y)) return tileHit;
  if (unitHit) return { x: unitHit.x, y: unitHit.y, unit: unitHit };
  return tileHit;
}
function pickTile(px: number, py: number) {
  const order = [];
  for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) order.push([x, y]);
  order.sort((a, b) => b[0] + b[1] - (a[0] + a[1]));
  for (const [x, y] of order) {
    const c = tileTop(x, y);
    if (pointInDiamond(px, py, c.x, c.y, layout.tw)) return { x, y, unit: G.unitAt(S, x, y) };
  }
  return null;
}

// ---------------------------------------------------------------- player input (FFTA2-style state machine)
// modes: busy | menu | actmenu | free | move | target | confirm | facing
const C = CONFIG.controls;
// allied NPCs (recruit missions) are on your side but act on their own (AI)
/** the unit whose turn it is (player-input paths only run while there is one) */
const actor = (): Unit => S.active!;
const isPlayerTurn = () => S.active && S.active.team === 'player' && !S.active.npc && !S.over && ui.mode !== 'busy';

function setCursor(x: number, y: number) {
  ui.cursor = { x: Math.max(0, Math.min(S.w - 1, x)), y: Math.max(0, Math.min(S.h - 1, y)) };
  focusTile(ui.cursor.x, ui.cursor.y);
  updatePanel();
}
const cursorUnit = () => G.unitAt(S, ui.cursor.x, ui.cursor.y);

function menuItems() {
  if (ui.mode === 'actmenu') {
    const u = actor();
    return [{ id: 'attack', label: 'Attack', on: true }].concat(G.abilitiesOf(u).map((a) => {
      const ready = G.abilityReady(S, u, a.id); // v0.13: no cooldowns; Pin can't follow a move (planted)
      const any = ready && G.abilityTargets(S, u, a.id).length > 0;
      return { id: 'ab:' + a.id, ability: a.id, label: a.name, on: any, note: !ready ? 'moved' : any ? '' : 'no target' };
    }));
  }
  return [
    { id: 'move', label: 'Move', on: G.canMove(S), note: S.rooted && !S.moved ? 'rooted' : '' },
    { id: 'action', label: 'Action', on: !S.acted && G.canAct(S), note: G.canAct(S) ? '' : 'skittish' },
    { id: 'wait', label: 'Wait', on: true },
  ];
}
function openMenu(focusId?: string | null) {
  const u = actor();
  ui.mode = 'menu'; ui.target = null; ui.rangeOf = null; ui.lastTap = null; ui.ability = null;
  const items = menuItems();
  let i = focusId ? items.findIndex((it) => it.id === focusId && it.on) : -1;
  if (i < 0) i = items.findIndex((it) => it.on); // FFTA2: highlight the first available command
  ui.menuIndex = Math.max(0, i);
  setCursor(u.x, u.y);
}
function openActMenu(focusId?: string | null) {
  ui.mode = 'actmenu'; ui.ability = null;
  const i = focusId ? menuItems().findIndex((it) => it.id === focusId) : 0;
  ui.menuIndex = Math.max(0, i); updatePanel();
}
function enterMove() {
  const u = actor();
  ui.mode = 'move'; ui.moveInfo = G.reachable(S, u); ui.lastTap = null;
  setCursor(u.x, u.y);
}
function enterTarget(ability: AbilityId | null = null) {
  const u = actor();
  ui.mode = 'target'; ui.target = null; ui.lastTap = null; ui.ability = ability;
  setCursor(u.x, u.y); // FFTA2: cursor starts on the acting unit (which is the target for stances)
}
function enterFacing() { ui.mode = 'facing'; ui.facingTap = null; updatePanel(); }
const validTargetAt = (x: number, y: number) => {
  const t = G.unitAt(S, x, y), u = actor();
  if (ui.ability) return t && G.abilityCanTarget(S, u, ui.ability, t) ? t : null;
  return t && t.team !== u.team && G.canAttackFrom(S, u, u.x, u.y, x, y) ? t : null;
};

function selectMenuItem(it: MenuItem|undefined) {
  if (!it || !it.on) return;
  if (it.id === 'move') enterMove();
  else if (it.id === 'action') openActMenu();
  else if (it.id === 'wait') enterFacing();
  else if (it.id === 'attack') enterTarget();
  else if (it.ability) enterTarget(it.ability);
}

function pressDir(d: number) {
  if (picker) { if (d === 0) pickerStep(-1); else if (d === 2) pickerStep(1); return; }
  if (!isPlayerTurn()) return;
  if (ui.mode === 'menu' || ui.mode === 'actmenu') { // menus only go up/down (keyboard ↑/↓); left/right do nothing
    if (d === 0) pressStep(-1); else if (d === 2) pressStep(1);
    return;
  }
  if (ui.mode === 'facing') { actor().facing = d; ui.facingTap = null; updatePanel(); return; }
  if (ui.mode === 'confirm') return;
  const [dx, dy] = G.DIRS[d];
  setCursor(ui.cursor.x + dx, ui.cursor.y + dy);
}

function pressStep(step: number) { // vertical pad: move the menu highlight, skipping grayed items
  if (picker) return pickerStep(step);
  if (!isPlayerTurn() || !(ui.mode === 'menu' || ui.mode === 'actmenu')) return;
  const items = menuItems();
  let i = ui.menuIndex;
  for (let n = 0; n < items.length; n++) { i = (i + step + items.length) % items.length; if (items[i].on) break; }
  ui.menuIndex = i; updatePanel();
}

// which pad layout fits the current state
function padMode() {
  if (creatorOpen()) return 'off';
  if (picker) return 'menu';
  if (!isPlayerTurn()) return 'off';
  if (ui.mode === 'menu' || ui.mode === 'actmenu') return 'menu';
  if (ui.mode === 'facing') return 'facing';
  if (ui.mode === 'free' || ui.mode === 'move' || ui.mode === 'target') return 'map';
  return 'off'; // confirm: only A/B mean anything
}
let padShown: string | null = null, padFacing: Facing | null = null;
function syncPad() {
  const m = padMode(), el = $('dpad');
  if (m !== padShown) {
    padShown = m; el.dataset.mode = m; el.classList.toggle('off', m === 'off');
    if (m !== 'off') { const lay = m === 'menu' ? 'lay-menu' : m === 'facing' ? 'lay-face' : 'lay-map';
      el.querySelectorAll('.lay').forEach((l) => l.classList.toggle('on', l.classList.contains(lay))); }
    // 'off' keeps the last layout on screen, just dimmed and inert, so nothing jumps
  }
  $('ab').classList.toggle('off', !(picker || isPlayerTurn()));
  const f = m === 'facing' ? actor().facing : null;
  if (f !== padFacing) { padFacing = f; el.querySelectorAll<HTMLElement>('.lay-face [data-face]').forEach((b) => b.classList.toggle('cur', Number(b.dataset.face) === f)); }
}

function pressA() {
  if (picker) return pickerChoose();
  if (!isPlayerTurn()) return;
  const u = actor(), { x, y } = ui.cursor;
  switch (ui.mode) {
    case 'menu': case 'actmenu': return selectMenuItem(menuItems()[ui.menuIndex]);
    case 'free': return openMenu(); // A: cursor back to the active unit, show commands
    case 'move':
      if (ui.moveInfo!.tiles.some((t) => t.x === x && t.y === y) && !(x === u.x && y === u.y)) return doPlayerMove(x, y);
      return;
    case 'target': { const t = validTargetAt(x, y); if (t) { ui.target = t; ui.mode = 'confirm'; updatePanel(); } return; }
    case 'confirm': return ui.ability ? doPlayerAbility(ui.ability, ui.target!) : doPlayerAttack(ui.target!);
    case 'facing': return playerEnd();
  }
}

function pressMenu() {
  if (creatorOpen() || picker) return;
  if (!isPlayerTurn()) return;
  if (ui.mode === 'free') openMenu();
}
function cycleUnit(step: number) {
  if (picker || creatorOpen() || !isPlayerTurn() || ui.mode === 'confirm' || ui.mode === 'facing') return;
  const list = G.previewOrder(S);
  if (!list.length) return;
  let cur = list.findIndex((u) => u.x === ui.cursor.x && u.y === ui.cursor.y);
  if (cur < 0) cur = 0;
  else cur = (cur + step + list.length) % list.length;
  const u = list[cur];
  if (ui.mode === 'menu' || ui.mode === 'actmenu') ui.mode = 'free';
  setCursor(u.x, u.y);
}
function panCamera(dx: number, dy: number) {
  if (!layout) return;
  cam.follow = false;
  cam.x += dx; cam.y += dy;
  applyCam();
}
function stepZoom(dir: number) { zoomExtra += dir; if (layout) resize(); }

function pressB() {
  if (picker) { if (pickerBusy()) return; return pickerBack(); } // one screen back
  if (!isPlayerTurn()) return;
  const u = actor();
  switch (ui.mode) {
    case 'menu':
      if (S.moved && !S.acted && !S.intercepted) { G.undoMove(S, u); return openMenu('move'); } // FFTA2: B undoes the move
      ui.mode = 'free'; ui.rangeOf = null; updatePanel(); return;              // look around the field
    case 'actmenu': return openMenu('action');
    case 'free': {
      const cu = cursorUnit();
      if (cu && cu !== u && ui.rangeOf !== cu) { ui.rangeOf = cu; updatePanel(); return; } // show its move range
      return openMenu();
    }
    case 'move': return openMenu('move');
    case 'target': { const ab = ui.ability; ui.ability = null; openActMenu(ab ? 'ab:' + ab : null); return; }
    case 'confirm': ui.mode = 'target'; ui.target = null; updatePanel(); return;
    case 'facing': return openMenu('wait');
  }
}

function onCanvasTap(px: number, py: number) {
  if (!isPlayerTurn()) return;
  const u = actor();
  if (ui.mode === 'facing') {
    // pick the arrow closest to the tap direction; tapping the same arrow again confirms
    const c = tileTop(u.x, u.y);
    const vx = px - c.x, vy = (py - c.y) * 2;
    let best = 0, bd = -Infinity;
    for (let d = 0; d < 4; d++) { const v = FACE_VEC[d]; const dot = v[0] * vx + v[1] * 2 * vy; if (dot > bd) { bd = dot; best = d; } }
    if (ui.facingTap === best && C.tapConfirmsSecondTap) return playerEnd();
    u.facing = best; ui.facingTap = best; updatePanel(); return;
  }
  const hit = pick(px, py);
  if (!hit) return;
  const same = ui.cursor.x === hit.x && ui.cursor.y === hit.y && ui.lastTap === `${hit.x},${hit.y}`;
  ui.lastTap = `${hit.x},${hit.y}`;
  if (ui.mode === 'target' && validTargetAt(hit.x, hit.y)) { // stylus: touching a target selects it
    setCursor(hit.x, hit.y); ui.target = validTargetAt(hit.x, hit.y); ui.mode = 'confirm'; updatePanel(); return;
  }
  if (ui.mode === 'confirm') {
    if (ui.target && hit.x === ui.target.x && hit.y === ui.target.y) return pressA();
    ui.mode = 'target'; ui.target = null; setCursor(hit.x, hit.y); return;
  }
  if (same && C.tapConfirmsSecondTap) { if (ui.mode === 'menu' || ui.mode === 'actmenu') { ui.mode = 'free'; } return pressA(); }
  if (ui.mode === 'menu' || ui.mode === 'actmenu') ui.mode = 'free';
  setCursor(hit.x, hit.y);
}

async function doPlayerMove(x: number, y: number) {
  const u = actor();
  ui.mode = 'busy'; updatePanel();
  await moveWithBrace(u, ui.moveInfo!.pathTo(x, y)!);
  if (S.over) return finish();
  if (u.hp <= 0) { G.endTurn(S); updatePanel(); setTimeout(nextTurn, 300); return; }
  openMenu(); // menu returns; Move is grayed, B undoes the move (unless a brace stopped it)
}
// walk a path; a braced foe's zone stops the walk and its thrust lands automatically (no prompt)
async function moveWithBrace(u: Unit, path: Pos[]) {
  const ic = G.braceIntercept(S, u, path);
  const walk = ic ? path.slice(0, ic.index + 1) : path;
  await animateMove(u, walk);
  const end = walk[walk.length - 1];
  G.moveUnit(S, u, end.x, end.y, walk);
  setCursor(u.x, u.y);
  if (!ic) return null;
  const b = ic.by;
  b.facing = G.facingTo(b.x, b.y, u.x, u.y, b.facing);
  floats.push({ x: b.x, y: b.y, text: 'BRACE!', color: P.status.brace, t0: performance.now() });
  anims.set(b.id, { type: 'lunge', tx: u.x, ty: u.y, t0: performance.now() });
  await wait(V.attackLungeMs * 0.5);
  const r = G.braceStrike(S, b, u);
  lastResult = { ...r, brace: true, by: b.id, target: u.id };
  showHit(u, r);
  await wait(V.attackLungeMs * 0.5);
  anims.delete(b.id);
  await afterHit(u, r.killed || u.hp <= 0);
  return r;
}

async function doPlayerAbility(id: AbilityId, t: Unit) {
  const u = actor();
  ui.mode = 'busy'; ui.target = null; ui.ability = null; updatePanel();
  await abilitySequence(u, id, t);
  if (S.over) return finish();
  if (S.moved || S.rooted || id === 'brace') return enterFacing(); // brace: the zone follows the facing you pick now; rooted (Pin, Vault): no move left
  openMenu();
}

async function doPlayerAttack(t: Unit) {
  const u = actor();
  ui.mode = 'busy'; ui.target = null; ui.ability = null; updatePanel();
  await attackSequence(u, t);
  if (S.over) return finish();
  if (S.moved) return enterFacing(); // moved + acted: straight to facing (FFTA2)
  openMenu();
}

function playerEnd() { ui.mode = 'busy'; G.endTurn(S); updatePanel(); setTimeout(nextTurn, 150); }

// ---------------------------------------------------------------- on-screen pad glyphs (the input layer owns the buttons)
const ARM_GLYPH: Record<string, string> = { up: '▲', right: '▶', down: '▼', left: '◀' };
const DIR_ARM: Record<number, string> = {}; for (const [arm, d] of Object.entries(C.padCross)) DIR_ARM[d] = arm;
const PAD_CROSS = C.padCross as Record<string, number>;
document.querySelectorAll<HTMLElement>('#dpad .lay-map [data-arm]').forEach((b) => { b.dataset.dir = String(PAD_CROSS[b.dataset.arm!]); });
document.querySelectorAll<HTMLElement>('#dpad .lay-face [data-arm]').forEach((b) => { b.dataset.face = String(PAD_CROSS[b.dataset.arm!]); });
document.documentElement.style.setProperty('--pad-ms', C.padMorphMs + 'ms');
document.documentElement.style.setProperty('--pad-dim', String(C.padDimOpacity));
document.documentElement.style.setProperty('--dpad', C.dpadSizePx + 'px');
document.documentElement.style.setProperty('--ab', C.abSizePx + 'px');
document.documentElement.style.setProperty('--menu-h', C.menuItemHeightPx + 'px');
// ---------------------------------------------------------------- shared sequences
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
function animateMove(u: Unit, path: Pos[]) {
  if (!path || path.length < 2) return Promise.resolve();
  anims.set(u.id, { type: 'move', path, t0: performance.now() });
  return wait(V.moveStepMs * (path.length - 1)).then(() => anims.delete(u.id));
}
async function attackSequence(u: Unit, t: Unit) {
  u.facing = G.facingTo(u.x, u.y, t.x, t.y, u.facing);
  anims.set(u.id, { type: 'lunge', tx: t.x, ty: t.y, t0: performance.now() });
  await wait(V.attackLungeMs * 0.5);
  const res = G.resolveAttack(S, u, t);
  lastResult = res;
  if (res.miss) floats.push({ x: t.x, y: t.y, text: 'MISS', color: '#cfd6df', t0: performance.now() });
  else {
    floats.push({ x: t.x, y: t.y, text: String(res.amount) + (res.crit ? '!' : ''), color: res.crit ? '#ffd85a' : '#ffffff', big: res.crit, t0: performance.now() });
    if (res.side !== 'front') floats.push({ x: t.x, y: t.y, text: res.side === 'back' ? 'BACK' : 'SIDE', color: '#ff9a5a', t0: performance.now() - V.damageFloatMs * 0.35 });
    anims.set(t.id, { type: 'flash', t0: performance.now() });
  }
  await wait(V.attackLungeMs * 0.5);
  anims.delete(u.id);
  if (res.killed) { anims.set(t.id, { type: 'die', t0: performance.now() }); await wait(600); }
  else await wait(V.hitFlashMs);
  if (anims.get(t.id)) anims.delete(t.id);
  updateOrder();
  return res;
}
let lastResult: object | null = null; // last strike / brace result (test hook)
type HitShown = { miss: boolean; amount: number; side?: Side; crit?: number | boolean };
function showHit(t: ScreenUnit, r: HitShown) {
  if (r.miss) { floats.push({ x: t.x, y: t.y, text: 'MISS', color: '#cfd6df', t0: performance.now() }); return; }
  floats.push({ x: t.x, y: t.y, text: String(r.amount) + (r.crit ? '!' : ''), color: r.crit ? '#ffd85a' : '#ffffff', big: r.crit as boolean | number | undefined, t0: performance.now() });
  if (r.side && r.side !== 'front') floats.push({ x: t.x, y: t.y, text: r.side === 'back' ? 'BACK' : 'SIDE', color: '#ff9a5a', t0: performance.now() - V.damageFloatMs * 0.35 });
  anims.set(t.id, { type: 'flash', t0: performance.now() });
}
async function afterHit(t: Unit, killed: boolean) {
  if (killed) { anims.set(t.id, { type: 'die', t0: performance.now() }); await wait(600); }
  else await wait(V.hitFlashMs);
  if (anims.get(t.id)) anims.delete(t.id);
  updateOrder(); updatePanel();
}
async function abilitySequence(u: Unit, id: AbilityId, t: Unit) {
  const self = CONFIG.abilities[id].kind === 'self';
  floats.push({ x: u.x, y: u.y, text: CONFIG.abilities[id].name, color: '#ffe9a8', t0: performance.now() - V.damageFloatMs * 0.2 });
  if (!self && id !== 'vaultStrike') {
    u.facing = G.facingTo(u.x, u.y, t.x, t.y, u.facing);
    anims.set(u.id, { type: 'lunge', tx: t.x, ty: t.y, t0: performance.now() });
    await wait(V.attackLungeMs * 0.5);
  }
  const res = G.useAbility(S, u, id, t);
  lastResult = res;
  if (self) { await wait(V.hitFlashMs); updatePanel(); return res; }
  const hop = res.moves.find((m) => m.hop);
  if (hop) { await animateMove(u, [hop.from, hop.to]); anims.set(u.id, { type: 'lunge', tx: t.x, ty: t.y, t0: performance.now() }); await wait(V.attackLungeMs * 0.5); }
  const tx = res.moves.find((m) => !m.hop);
  showHit(tx ? { id: t.id, x: tx.from.x, y: tx.from.y } : t, res);
  if (tx) await animateMove(t, [tx.from, tx.to]);
  for (const g of res.tags) floats.push({ x: g.x, y: g.y, text: g.text, color: '#ffb36b', t0: performance.now() - V.damageFloatMs * 0.15 });
  await wait(V.attackLungeMs * 0.5);
  anims.delete(u.id);
  if (res.collided != null) { const o = S.units[res.collided]; if (o.hp <= 0) anims.set(o.id, { type: 'die', t0: performance.now() }); }
  await afterHit(t, t.hp <= 0);
  setCursor(u.x, u.y);
  return res;
}

function banner(text: string, team: string) {
  const b = $('banner'); b.textContent = text; b.className = team;
  return wait(V.turnBannerMs).then(() => { b.className = team + ' hidden'; });
}

async function nextTurn() {
  if (S.over) return finish();
  const u = G.startNextTurn(S)!; // not over → someone acts
  ui.mode = 'busy'; ui.rangeOf = null; updatePanel();
  if (S.spawned) { // finale, Wren missed: a raider urchin opens the chapel's side door
    const r = S.spawned; S.spawned = null;
    setCursor(r.x, r.y); floats.push({ x: r.x, y: r.y, text: 'Side door!', color: '#ff8a4a', t0: performance.now() });
    await banner(`${r.name} slips in by the side door`, 'enemy');
    setCursor(u.x, u.y);
  }
  setCursor(u.x, u.y);
  if (u.team === 'player' && !u.npc) {
    banner(u.name, 'player');
    if (S.skittish) floats.push({ x: u.x, y: u.y, text: 'Skittish!', color: '#ffb36b', t0: performance.now() });
    openMenu();
  } else {
    await banner(u.name, u.npc ? 'player npc' : 'enemy');
    await wait(CONFIG.ai.thinkDelayMs);
    let plan = planTurn(S, u);
    if (plan.path && plan.path.length > 1) {
      const ic = await moveWithBrace(u, plan.path);
      if (S.over) return finish();
      if (u.hp <= 0) { G.endTurn(S); await wait(200); return nextTurn(); }
      if (ic) plan = planTurn(S, u, { fixed: true }); // stopped short: act from where it stands
    }
    const a = plan.action;
    if (a && a.type === 'attack' && G.canAttackFrom(S, u, u.x, u.y, a.target.x, a.target.y)) {
      await wait(150);
      await attackSequence(u, a.target);
    } else if (a && a.type === 'ability' && G.abilityReady(S, u, a.id) && G.abilityCanTarget(S, u, a.id, a.target)) {
      await wait(150);
      await abilitySequence(u, a.id, a.target);
    }
    if (S.over) return finish();
    G.faceNearestFoe(S, u);
    G.endTurn(S);
    await wait(200);
    nextTurn();
  }
}

const finishShown = new WeakSet<BattleState>(); // battles whose end screen is already up
function finish(): void {
  if (finishShown.has(S)) return; // forceWin (tests) can race an AI turn that also ends the battle
  finishShown.add(S);
  updatePanel();
  const win = S.over === 'victory';
  if (win && mission && mission.kind === 'skirmish') { party.done[mission.id] = (Number(party.done[mission.id]) || 0) + 1; saveParty(party); }
  if (hero && mission && mission.kind !== 'skirmish') { if (win) recordWin(party, mission.id); else recordLoss(party); saveParty(party); }
  let run: ChronicleEntry | null = null;
  if (win && hero && mission && mission.kind === 'finale' && party.finale !== 'won') {
    party.finale = 'won'; saveParty(party);
    const squad = S.units.filter((u) => u.companion && !u.npc).map((u) => u.companion!);
    run = { at: new Date().toISOString(), version: CONFIG.version, hero: { name: hero.name, role: hero.role, portrait: hero.portrait },
      companions: Object.fromEntries(Object.entries(party.companions).map(([c, v]) => [c, v!.status])), order: party.order.slice(), losses: party.losses, squad };
    addChronicle(run);
  }
  setTimeout(() => {
    if (run) return openPicker('ending', run);
    if (win && mission && mission.kind === 'recruit' && !party.done[mission.id]) return openPicker('recruit'); // who was it? Accept / Decline
    openPicker('end');
    $('ov-title').textContent = win ? 'VICTORY' : 'DEFEAT';
    const fell = S.units.find((u) => u.mustSurvive && u.hp <= 0);
    $('ov-text').textContent = win ? (S.captainFell ? 'The Red Captain falls. His band breaks and flees.' : 'The field is held. Deus vult.') : fell ? `${fell.name} has fallen. The mission is lost.` : 'Your company has fallen.';
  }, 500);
}

// ---------------------------------------------------------------- HUD
function updateOrder() {
  const list = G.previewOrder(S);
  $('order').innerHTML = list.map((u, i) =>
    `<button class="chip ${u.team} ${u.hero ? 'hero' : ''} ${u.companion ? 'comp' : ''} ${u.npc ? 'npc' : ''} ${i === 0 && S.active ? 'now' : ''}" data-uid="${u.id}" title="${esc(u.name)}">${chipFace(u)}<small>${i === 0 ? '' : i}</small></button>`).join('');
}
// hero / companions (and the recruit-mission ally) show their face in the turn strip
const chipFace = (u: Unit) => u.hero ? `<span class="chip-por">${portraitSvg(u.hero.portrait)}</span>`
  : u.companion ? `<span class="chip-por"><img src="${u.portraitImg}" alt=""></span>` : roleGlyph(u.role);
const ROLE_GLYPH: Record<string, string> = { knight: '⚔', sergeant: '↟', archer: '➶', skirmisher: '»' };
const roleGlyph = (r: string) => ROLE_GLYPH[r] || '?';
// tapping a chip = FFTA2's L/R unit cycling: look at that unit
$('order').addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-uid]'); if (!b || !isPlayerTurn() || ui.mode === 'confirm' || ui.mode === 'facing') return;
  const u = S.units[Number(b.dataset.uid)];
  if (['menu', 'actmenu'].includes(ui.mode)) ui.mode = 'free';
  setCursor(u.x, u.y);
});

function unitInfo(u: Unit) {
  const f = u.hp / u.maxHp;
  const col = f > 0.5 ? P.hpGood : f > 0.25 ? P.hpMid : P.hpLow;
  const r = CONFIG.roles[u.role];
  const terr = Object.entries(r.terrainCost || {}).map(([k, v]) => `${CONFIG.terrain[k].short || CONFIG.terrain[k].name[0]}${v}`).join(' ');
  const row1 = `<div class="row1"><span class="name ${u.team}">${esc(u.name)}</span><span class="hpt">HP <b>${u.hp}</b>/${u.maxHp}</span></div>`;
  if (u.companion) {
    const t = traitOf(u.trait);
    const por = `<span class="hero-por comp-por" title="${esc(u.name)}"><img src="${u.portraitImg}" alt=""></span>`;
    const tline = `<div class="traitline"><b>${esc(t.name)}</b> ＋${esc(t.pro)} · －${esc(t.con)}${u.npc ? ` · ${esc(CONFIG.party.npcLabel)}, must survive` : ''}</div>`;
    return `<div class="herorow">${por}<div>${row1}${unitInfoRest(u, f, col, r, terr)}${tline}</div></div>`;
  }
  if (u.hero) return `<div class="herorow"><span class="hero-por" title="${esc(u.name)} (your hero)">${portraitSvg(u.hero.portrait)}</span><div>${row1}${unitInfoRest(u, f, col, r, terr)}</div></div>`;
  return row1 + unitInfoRest(u, f, col, r, terr);
}
function unitInfoRest(u: Unit, f: number, col: string, r: RoleDef, terr: string) {
  return `
    <div class="hpbar"><div style="width:${f * 100}%;background:${col}"></div></div>
    <div class="stats"><span>ATK <b>${u.atk}</b></span><span>DEF <b>${u.def}</b></span><span>SPD <b>${u.spd}</b></span>
    <span>MOV <b>${u.move}</b></span><span>JMP <b>${u.jump}</b></span><span>RNG <b>${r.minRange}-${r.maxRange}${r.straightLine ? 'L' : ''}</b></span>
    <span>Face <b>${FACE_ARROW[u.facing]}</b></span>${terr ? `<span>Terr <b>${terr}</b></span>` : ''}${u.hero ? heroExtras(u) : ''}</div>
    ${statusLine(u)}`;
}

const heroExtras = (u: Unit) => (u.hitBonus ? `<span>Hit <b>${u.hitBonus > 0 ? '+' : ''}${u.hitBonus}%</b></span>` : '') + (u.resist ? `<span>Res <b>${u.resist}%</b></span>` : '');
function statusLine(u: Unit) {
  const st = Object.keys(u.status || {}).filter((k) => STATUS[k]);
  const SH = CONFIG.campaign.finale.shaken;
  const shaken = G.isShaken(S, u) ? `<span style="color:#ffb36b" title="Renaud is next to him: −${SH.hitPenalty}% hit">● Shaken</span>` : '';
  const boss = u.captain ? `<span style="color:${P.captainRing}" title="When he falls, his band flees">● Captain</span>` : '';
  if (!st.length && !shaken && !boss) return '';
  return `<div class="status">${boss}${shaken}${st.map((k) => `<span style="color:${P.status[k]}" title="${STATUS[k].text}">● ${STATUS[k].name}</span>`).join('')}</div>`;
}
function abilityPredictionHtml(u: Unit, id: AbilityId, t: Unit, confirming: boolean) {
  const pv = G.abilityPreview(S, u, id, t);
  const tags = [];
  if (pv.p) {
    const p = pv.p;
    tags.push(p.side === 'front' ? (p.cover ? 'Front (covered)' : 'Front') : `${p.side === 'back' ? 'Back' : 'Side'} +${Math.round((p.facingMod - 1) * 100)}%`);
    if (p.nFlank) tags.push(`Flank ×${p.nFlank}`);
    if (p.hAdv) tags.push(`Height ${p.hAdv > 0 ? '+' : ''}${Math.round((p.heightMod - 1) * 100)}%`);
    if (p.wallMod && p.wallMod < 1) tags.push('Shield Wall ×½');
    if (p.exposed) tags.push('Exposed');
  }
  const main = pv.p
    ? `<span>Hit <b>${pv.hit}%</b></span><span>Dmg <b>~${pv.dmg}${pv.extra ? '+' + pv.extra : ''}</b></span><span>HP ${t.hp}→${Math.max(0, t.hp - pv.dmg! - (pv.extra || 0))}</span>`
    : '<span>Stance · until your next turn</span>';
  return `<div class="pv-title">${pv.name} → ${pv.p ? t.name : 'self'}</div>
    <div class="pv-main">${main}</div>
    ${tags.length ? `<div class="pv-tags">${tags.join(' · ')}</div>` : ''}
    <div class="pv-fx">${pv.effects.map((e) => `<div>${e}</div>`).join('')}</div>
    ${confirming ? '<div class="pv-confirm"><b>A</b> Execute &nbsp; <b>B</b> Back</div>' : ''}`;
}
function predictionHtml(u: Unit, t: Unit, confirming: boolean) {
  if (ui.ability) return abilityPredictionHtml(u, ui.ability, t, confirming);
  const p = G.preview(S, u, t);
  const tags = [];
  tags.push(p.side === 'front' ? 'Front' : `${p.side === 'back' ? 'Back' : 'Side'} +${Math.round((p.facingMod - 1) * 100)}%`);
  if (p.nFlank) tags.push(`Flank ×${p.nFlank} +${Math.round((p.flankMod - 1) * 100)}%`);
  if (p.hAdv) tags.push(`Height ${p.hAdv > 0 ? '+' : ''}${Math.round((p.heightMod - 1) * 100)}%`);
  if (p.shaken) tags.push(`Shaken −${CONFIG.campaign.finale.shaken.hitPenalty}% hit`);
  return `<div class="pv-title">Attack → ${t.name}</div>
    <div class="pv-main"><span>Hit <b>${p.hit}%</b></span><span>Dmg <b>~${p.dmg}</b></span><span>HP ${t.hp}→${Math.max(0, t.hp - p.dmg)}</span></div>
    <div class="pv-tags">${tags.join(' · ')}</div>
    ${confirming ? '<div class="pv-confirm"><b>A</b> Execute &nbsp; <b>B</b> Back</div>' : ''}`;
}

const HINTS = {
  menu: () => (S.moved && !S.acted && !S.intercepted ? '▲▼ choose · A select · B undo move' : '▲▼ choose · A select · B look around'),
  actmenu: () => '▲▼ choose · A select · B back',
  free: () => '✚ look around · B show range / return · A back to unit',
  move: () => '✚ move cursor to a blue tile · A move · B back',
  target: () => (ui.ability && CONFIG.abilities[ui.ability].kind === 'self' ? 'A select (yourself) · B back' : '✚ pick a target in red · A select · B back'),
  confirm: () => 'A execute · B back',
  facing: () => '✚ choose facing · A confirm · B back',
};

function updatePanel() {
  const u = S.active;
  const cu = S.units ? G.unitAt(S, ui.cursor.x, ui.cursor.y) : null;
  const shown = ui.mode === 'facing' ? u : (showCursor() && cu) || u;
  $('info').innerHTML = shown ? unitInfo(shown) : '';
  let hint = '';
  if (S.over) hint = S.over === 'victory' ? 'Victory!' : 'Defeat.';
  else if (!u || ui.mode === 'busy') hint = u && (u.team === 'enemy' || u.npc) ? `${u.name} is acting…` : '';
  else if (u.team === 'player') hint = (S.skittish && ui.mode === 'menu' ? 'Skittish: too many foes close — move away, no action this turn · ' : '') + (HINTS[ui.mode] || (() => ''))();
  $('hint').textContent = hint;
  // command menu (right side of the field, like FFTA2)
  const cmd = $('cmd');
  if (isPlayerTurn() && (ui.mode === 'menu' || ui.mode === 'actmenu')) {
    const items = menuItems();
    cmd.innerHTML = `<div class="cmd-title">${ui.mode === 'actmenu' ? 'Action' : u!.name}</div>` + items.map((it, i) =>
      `<button class="cmd-item ${i === ui.menuIndex ? 'sel' : ''}" data-cmd="${i}" data-id="${it.id}" ${it.on ? '' : 'disabled'}>${it.label}${it.note ? `<small>${it.note}</small>` : ''}</button>`).join('');
    cmd.classList.remove('hidden');
  } else cmd.classList.add('hidden');
  // prediction (middle of the field, like FFTA2)
  const pv = $('pv');
  const tgt = ui.mode === 'confirm' ? ui.target : ui.mode === 'target' ? validTargetAt(ui.cursor.x, ui.cursor.y) : null;
  if (isPlayerTurn() && tgt) { pv.innerHTML = predictionHtml(u!, tgt, ui.mode === 'confirm'); pv.className = ui.mode === 'confirm' ? 'confirm' : ''; }
  else pv.className = 'hidden';
  $('facing-tip').className = isPlayerTurn() && ui.mode === 'facing' ? '' : 'hidden';
  updateOrder();
  syncPad();
}

// tap a menu item = highlight + A (stylus behavior)
$('cmd').addEventListener('pointerdown', (e) => {
  if (!acceptPointer(e)) return;
  const b = (e.target as Element).closest<HTMLButtonElement>('[data-cmd]'); if (!b || b.disabled || !isPlayerTurn()) return;
  e.preventDefault();
  ui.menuIndex = Number(b.dataset.cmd);
  selectMenuItem(menuItems()[ui.menuIndex]);
});
// v0.12: a tap is press + release on the same button without moving more than tapSlopPx and without the
// card scrolling, so dragging a list to scroll never picks anything (pointercancel = the browser took it as a scroll)
onTap($('ov-text'), '[data-comp]', (b) => {
  if (!picker || picker.kind !== 'missions') return;
  toggleActive(party, b.dataset.comp as CompanionId); saveParty(party);
  const i = picker.index; openPicker('missions'); picker.index = i; syncPicker();
  reset(mapId, { start: false }); // rebuild the idle squad behind the board
});
onTap($('ov-list'), '[data-pick]', (b) => {
  if (!picker || pickerBusy()) return;
  picker.index = Number(b.dataset.pick); syncPicker();
  pickerChoose();
});

// prevent double-tap zoom / pinch on iOS
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

function failRenderer(fail: RendererFailure) {
  rendererFailed = true;
  showRendererError(fail);
  frameLoop?.stop();
}

try {
  renderer = createRenderer(cv, {
    prefer: params.get('renderer'),
    onUnrecoverable: failRenderer,
  });
  cv = renderer.canvas;
} catch (err) {
  const fail = err instanceof RendererInitError
    ? err
    : { reason: 'WebGL2 failed to start', details: err instanceof Error ? err.message : String(err) };
  failRenderer(fail);
}

const battle = createBattleScene({
  cam, applyCam, pressDir, pressA, pressB, pressMenu, cycleUnit,
  pan: panCamera, zoom: stepZoom, tap: onCanvasTap, paint: paintBattle,
});
input = createInput({
  canvas: cv, pad: $('dpad'), confirm: $('btnA'), back: $('btnB'),
  swallowKey(e) {
    if (creatorOpen()) { creatorKey(e); return true; }
    const t = e.target as HTMLElement | null;
    return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA');
  },
});
input.onAction((e) => battle.input?.(e));
input.onTap((t) => battle.tap?.(t));
input.onPan(panCamera);
input.onZoom(stepZoom);

const fpsEl = debugFps ? Object.assign(document.createElement('div'), { id: 'fps' }) : null;
if (fpsEl) $('stage').appendChild(fpsEl);
let fpsPrev = 0, fpsN = 0, fpsAcc = 0, fpsT = 0;
function sampleFps(now: number) {
  if (!fpsEl) return;
  if (fpsPrev) { fpsN++; fpsAcc += now - fpsPrev; }
  fpsPrev = now;
  if (!fpsT) fpsT = now;
  if (now - fpsT >= CONFIG.render.fpsSampleMs && fpsN) {
    const avg = fpsAcc / fpsN;
    fpsEl.textContent = `${(1000 / avg).toFixed(0)} fps  ${avg.toFixed(1)} ms`;
    fpsN = 0; fpsAcc = 0; fpsT = now;
  }
}

window.addEventListener('resize', () => { if (layout && renderer) resize(); });

if (renderer) {
  if (missionParam && hero) reset(missionParam.map, { mission: missionParam }); // ?mission= (tests) skips the board
  else if (mapParam) reset(mapParam.id);      // ?map= skips the title screen
  else { reset(mapId, { start: false }); openPicker('title'); }
  resize();
  frameLoop = createLoop((now) => {
    if (!renderer) return;
    input.poll(now);
    battle.update(0, now);
    battle.draw(renderer, now);
    syncPad();
    sampleFps(now);
  });
  frameLoop.start();
}

// ---------------------------------------------------------------- test/debug hook
(window as unknown as { __outremer: unknown }).__outremer = {
  get renderer() { return rendererFailed || !renderer ? 'failed' : renderer.backend; },
  get frameStats() { return renderer ? renderer.stats : { triangles: 0, atlasUploads: 0 }; },
  get scene() { return battle.id; },
  loseContext() { if (renderer instanceof WebGL2Renderer) renderer.loseContextForTest(); },
  restoreContext() { if (renderer instanceof WebGL2Renderer) renderer.restoreContextForTest(); },
  get state() { return S; }, get hero() { return hero; }, get creator() { return creatorState(); }, get mode() { return ui.mode; }, get mapId() { return mapId; },
  get picker() { return picker ? { kind: picker.kind, index: picker.index, age: performance.now() - picker.at, items: picker.items.map((it) => it.label) } : null; }, get cursor() { return { ...ui.cursor }; },
  get menuIndex() { return ui.menuIndex; }, get lastResult() { return lastResult; },
  get camSettled() { return !cam.follow; }, get padMode() { return padMode(); },
  get ability() { return ui.ability; }, get target() { return ui.target ? ui.target.id : null; },
  get menu() { return isPlayerTurn() && ['menu', 'actmenu'].includes(ui.mode) ? menuItems().map((it) => ({ id: it.id, label: it.label, on: it.on })) : []; },
  abilityPreview(uid: number, id: AbilityId, tid: number) { return G.abilityPreview(S, S.units[uid], id, S.units[tid]); },
  tileClient(x: number, y: number) { const r = cv.getBoundingClientRect(); const c = tileTop(x, y); return { x: r.left + c.x, y: r.top + c.y }; },
  groundClient(x: number, y: number) { const r = cv.getBoundingClientRect(); const c = proj(x, y, 0); return { x: r.left + c.x, y: r.top + c.y }; }, // ignores tile height (screen direction checks)
  unitClient(id: number) { const u = S.units[id]; const r = cv.getBoundingClientRect(); const p = unitScreenPos(u, performance.now()); return { x: r.left + p.x, y: r.top + p.y - 25 * layout.k }; },
  facingClient(d: Facing) { const r = cv.getBoundingClientRect(); const p = facingArrowPos(actor(), d); return { x: r.left + p.x, y: r.top + p.y }; },
  get party() { return JSON.parse(JSON.stringify(party)); }, get mission() { return mission ? mission.id : null; },
  infoHtml(id: number) { return unitInfo(S.units[id]); }, // the unit info panel's markup for any unit (tests)
  get intents() { return currentIntents().map((i) => ({ from: i.from.id, to: i.to.id })); },
  // auto-resolve for tests: every enemy falls, the battle ends as a victory (normal finish flow)
  forceWin() { if (S.over) return false; for (const u of S.units) if (u.team === 'enemy') u.hp = 0; G.checkOver(S); finish(); return S.over; },
  // ... and a defeat: your whole squad falls (Retry / Back to board)
  forceLose() { if (S.over) return false; for (const u of S.units) if (u.team === 'player' && !u.npc) u.hp = 0; G.checkOver(S); finish(); return S.over; },
  artForce(id: number, f: number | null) { if (ART_TEST) { if (f == null) ART_TEST.force.delete(id); else ART_TEST.force.set(id, f); } }, // ?art=test: hold a sheet frame (tests)
  // Play a move animation along `path` ([{x,y},...]) without changing game state (tests / shots).
  animateMove(id: number, path: Pos[]) { const u = S.units[id]; if (u && path && path.length) anims.set(u.id, { type: 'move', t0: performance.now(), path }); },
  // Tristan: hold a pose { sheet: 'stand'|'walk', col, row } or null to release. Optional facing 0-3.
  tristanForce(id: number, pose: { sheet?: 'stand' | 'walk'; col?: number; row?: number; facing?: Facing } | null) {
    if (pose == null) { TRI.force.delete(id); return; }
    const u = S.units[id];
    if (u && pose.facing != null) u.facing = pose.facing;
    TRI.force.set(id, { sheet: pose.sheet || 'stand', col: pose.col || 0, row: pose.row || 0 });
  },
  get layout() { return layout ? { ...layout } : null; },
  set debugAnchor(v: boolean) { if (layout) layout.debugAnchor = !!v; },
  G, CONFIG,
};
