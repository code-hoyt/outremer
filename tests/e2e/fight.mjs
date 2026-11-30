// Drive one whole battle to victory or defeat with a single device.
// `act` implements confirm / menuDown / grid(dir) for that device.

export async function fight(page, act, { turns = 80 } = {}) {
  const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); };
  const st = () => page.evaluate(() => {
    const o = window.__outremer, s = o.state, a = s.active;
    return {
      mode: o.mode, over: s.over, menuIndex: o.menuIndex,
      cursor: o.cursor,
      active: a && { team: a.team, x: a.x, y: a.y, id: a.id },
      menu: o.menu,
    };
  });
  const waitPlayer = async () => {
    for (let i = 0; i < 400; i++) {
      const s = await st();
      if (s.over) return s;
      if (s.active && s.active.team === 'player' && s.mode === 'menu') return s;
      await page.waitForTimeout(40);
    }
    throw new Error('timeout waiting for the player ' + JSON.stringify(await st()));
  };
  const waitNotBusy = async () => {
    for (let i = 0; i < 80; i++) {
      const s = await st();
      if (s.over || s.mode !== 'busy') return s;
      await page.waitForTimeout(40);
    }
    throw new Error('stuck busy');
  };
  const plan = () => page.evaluate(() => {
    const o = window.__outremer, G = o.G, s = o.state, u = s.active;
    const foes = s.units.filter((f) => f.hp > 0 && f.team !== u.team);
    if (!foes.length) return { kind: 'wait' };
    if (s.acted || !G.canAct(s)) {
      if (!s.moved && G.canMove(s)) {
        const d = (t) => Math.min(...foes.map((f) => Math.abs(f.x - t.x) + Math.abs(f.y - t.y)));
        const tile = G.reachable(s, u).tiles.filter((t) => t.x !== u.x || t.y !== u.y).sort((a, b) => d(a) - d(b))[0];
        if (tile) return { kind: 'move', tile: { x: tile.x, y: tile.y } };
      }
      return { kind: 'wait' };
    }
    const attackFrom = (tiles) => {
      let best = null;
      for (const t of tiles) {
        const tg = G.targetsFrom(s, u, t.x, t.y);
        if (!tg.length) continue;
        const target = tg.slice().sort((a, b) => a.hp - b.hp)[0];
        const stay = t.x === u.x && t.y === u.y;
        if (!best || stay || target.hp < best.target.hp) best = { tile: { x: t.x, y: t.y }, target: { x: target.x, y: target.y }, stay };
      }
      return best;
    };
    if (!s.moved && G.canMove(s)) {
      const hit = attackFrom(G.reachable(s, u).tiles);
      if (hit) return { kind: 'attack', ...hit };
      const d = (t) => Math.min(...foes.map((f) => Math.abs(f.x - t.x) + Math.abs(f.y - t.y)));
      const tile = G.reachable(s, u).tiles.filter((t) => t.x !== u.x || t.y !== u.y).sort((a, b) => d(a) - d(b))[0];
      if (tile) return { kind: 'move', tile: { x: tile.x, y: tile.y } };
    } else {
      const hit = attackFrom([{ x: u.x, y: u.y }]);
      if (hit) return { kind: 'attack', ...hit, stay: true };
    }
    return { kind: 'wait' };
  });
  const menuTo = async (label) => {
    for (let i = 0; i < 8; i++) {
      const s = await st();
      if (s.over) return;
      const item = s.menu[s.menuIndex];
      if (item && item.label === label && item.on) return;
      await act.menuDown();
    }
    throw new Error('could not highlight ' + label + ' ' + JSON.stringify((await st()).menu));
  };
  const cursorTo = async (x, y) => {
    for (let n = 0; n < 48; n++) {
      const c = (await st()).cursor;
      if (c.x === x && c.y === y) return;
      if (c.x < x) await act.grid(1);
      else if (c.x > x) await act.grid(3);
      else if (c.y < y) await act.grid(2);
      else await act.grid(0);
    }
    throw new Error('cursor missed ' + x + ',' + y);
  };
  const endFacing = async () => {
    const s = await waitNotBusy();
    if (s.over) return s;
    if (s.mode === 'facing') { await act.confirm(); await page.waitForTimeout(80); }
    return st();
  };

  let playerTurns = 0;
  for (let n = 0; n < turns; n++) {
    const s0 = await waitPlayer();
    if (s0.over) return { over: s0.over, playerTurns };
    const p = await plan();
    if (p.kind === 'attack' && !p.stay) {
      await menuTo('Move'); await act.confirm();
      await cursorTo(p.tile.x, p.tile.y); await act.confirm();
      const moved = await waitNotBusy();
      if (moved.over) return { over: moved.over, playerTurns };
      if (moved.mode !== 'menu') throw new Error('expected menu after move, got ' + moved.mode);
    } else if (p.kind === 'move') {
      await menuTo('Move'); await act.confirm();
      await cursorTo(p.tile.x, p.tile.y); await act.confirm();
      await waitNotBusy();
    }
    const now = await st();
    if (now.over) return { over: now.over, playerTurns };
    if (p.kind === 'attack') {
      await menuTo('Action'); await act.confirm();
      await menuTo('Attack'); await act.confirm();
      await cursorTo(p.target.x, p.target.y); await act.confirm();
      const conf = await st();
      assert(conf.mode === 'confirm' || conf.over, 'attack confirm, got ' + conf.mode);
      if (!conf.over) { await act.confirm(); await endFacing(); }
    } else {
      await menuTo('Wait'); await act.confirm();
      await endFacing();
    }
    // Acting without moving returns to the command menu (Move is still open). Finish the turn.
    let left = await st();
    if (!left.over && left.mode === 'menu') {
      await menuTo('Wait'); await act.confirm();
      await endFacing();
      left = await st();
    }
    if (left.over) return { over: left.over, playerTurns: playerTurns + 1 };
    playerTurns++;
  }
  const end = await st();
  throw new Error('battle did not finish in ' + turns + ' player turns; over=' + end.over);
}
