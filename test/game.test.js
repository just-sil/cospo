'use strict';
/* Level data + economy consistency: the browser game, the client economy and the SQL must agree. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const L = require('../public/js/game/levels.js');
const MIG = path.join(__dirname, '..', 'supabase', 'migrations');
const MIGRATIONS = fs.readdirSync(MIG).filter(f => f.endsWith('.sql')).sort().map(f => fs.readFileSync(path.join(MIG, f), 'utf8'));
const SQL = MIGRATIONS[0];
// level limits: the newest migration that (re)writes level_meta wins
const LEVEL_SQL = MIGRATIONS.filter(m => m.includes('insert into public.level_meta')).pop();

function loadCore() {
  const store = {};
  const ctx = { window: {}, localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } }, console, Date, JSON, Math, Promise, setTimeout };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'core.js'), 'utf8'), ctx);
  return ctx.window.Wool;
}

test('there are 20 levels: 3 classic worlds, then a themed world for each of levels 11-20', () => {
  assert.equal(L.LEVEL_COUNT, 20); assert.equal(L.LEVEL_NAMES.length, 20); assert.equal(L.LEVEL_WORLD.length, 20);
  assert.equal(L.WORLDS.length, 15); assert.equal(L.THEMES.length, 10);
  const themes = []; for (let n = 11; n <= 20; n++) { const w = L.worldOf(n); assert.ok(w.theme, 'level ' + n + ' is themed'); themes.push(w.theme); }
  assert.deepEqual(themes, ['space', 'ocean', 'pirate', 'ninja', 'cultivation', 'racing', 'critter', 'demon', 'studio', 'hero']);
  for (let n = 1; n <= 10; n++) assert.ok(!L.worldOf(n).theme, 'level ' + n + ' is a classic world');
});
test('every chunk is rectangular and fits in 14 rows', () => {
  const all = L.CHUNKS.concat(...Object.values(L.THEME_CHUNKS));
  for (const c of all) { assert.ok(c.rows.length <= L.ROWS, c.id); assert.equal(new Set(c.rows.map(r => r.length)).size, 1, c.id + ' has ragged rows'); assert.ok(/^[.#=B?o*^~whbfsMVCGPTXkrynZcLK>QF]+$/.test(c.rows.join('')), c.id + ' has an unknown tile'); assert.equal((c.rows.join('').match(/\*/g) || []).length, 1, c.id + ' needs one clover slot'); }
  for (const t of Object.keys(L.THEME_CHUNKS)) assert.ok(L.THEME_CHUNKS[t].length >= 6, t + ' has enough chunks');
});
test('themed levels use their own chunks and mechanics', () => {
  const has = (n, re) => re.test(L.buildLevel(n).grid.map(r => r.join('')).join(''));
  const space = L.buildLevel(11);
  assert.equal(space.zones.length, 5); assert.deepEqual(space.zones.map(z => z.world.zone), ['Moon', 'Mars', 'Saturn', 'Neptune', 'Jupiter']);
  assert.equal((space.grid[11].join('').match(/T/g) || []).length, 4, 'a teleporter at the end of each planet');
  space.zones.forEach((z, i) => { if (i) assert.equal(space.grid[11][z.col - 5], 'T'); });
  assert.ok(space.zones[0].world.phys.grav < 1, 'low gravity on the moon');
  assert.ok(L.worldOf(12).phys.swim); assert.ok(has(12, /k/) && has(12, /X/), 'sharks and whirlpools');
  assert.ok(has(13, /M/) && has(13, /X/) && has(13, /r/), 'sand ships, twisters and skeleton gunners');
  assert.ok(has(14, /n/) && L.worldOf(14).power === 'star', 'hidden ninjas + ninja stars');
  assert.ok(has(15, /Z/) && L.worldOf(15).power === 'qi', 'divine seals + qi');
  assert.ok(has(16, />/) && L.worldOf(16).phys.car, 'kart + boost pads');
  assert.ok(has(17, /K/) && L.worldOf(17).power === 'orb', 'critters + capture orbs');
  assert.ok(has(18, /c/) && has(18, /Z/), 'curses + seals');
  assert.ok(has(19, /F/), 'falling stage lights');
  assert.ok(has(20, /L/) && has(20, /Q/) && L.worldOf(20).power === 'hero', 'laser gates + hero powers');
});
test('every level: deterministic, one start, one goal, 3 clovers, ground under the start and goal', () => {
  for (let n = 1; n <= 20; n++) {
    const a = L.buildLevel(n), b = L.buildLevel(n), flat = a.grid.map(r => r.join('')).join('\n');
    assert.equal(flat, b.grid.map(r => r.join('')).join('\n'), 'level ' + n + ' must be deterministic');
    assert.equal((flat.match(/P/g) || []).length, 1, 'start in ' + n); assert.equal((flat.match(/G/g) || []).length, 1, 'goal in ' + n);
    assert.equal(a.clovers, 3, 'clovers in ' + n); assert.equal(a.grid.length, 14);
    const row = r => a.grid[r]; const pc = row(11).indexOf('P'), gc = row(11).indexOf('G');
    assert.equal(row(12)[pc], '#'); assert.equal(row(12)[gc], '#');
    assert.ok(a.cols >= 165, 'level ' + n + ' long enough');
  }
});
test('levels get longer and harder', () => {
  const m = L.levelMeta(); assert.ok(m[19].cols > m[0].cols * 2);
  const hard = n => { const f = L.buildLevel(n).grid.map(r => r.join('')).join(''); return (f.match(/[\^~whbfXkrynLF]/g) || []).length; };
  assert.ok(hard(20) > hard(1) * 3);
});
test('no ground gap is wider than a jump (5 tiles) unless something bridges it', () => {
  for (let n = 1; n <= 20; n++) {
    if (L.worldOf(n).phys && L.worldOf(n).phys.swim) continue; // underwater you can swim over pits
    const g = L.buildLevel(n).grid; let gap = 0;
    for (let c = 0; c < g[0].length; c++) {
      const col = g.map(r => r[c]).join('');
      const support = /[#=B?MVs]/.test(col.slice(0, 13)) || /[MV]/.test(g.map(r => r.slice(Math.max(0, c - 6), c + 1).join('')).join(''));
      gap = support ? 0 : gap + 1; assert.ok(gap <= 5, 'level ' + n + ' has an unbridged gap ending at column ' + c);
    }
  }
});
test('level_meta in the SQL migration matches the generator', () => {
  for (const m of L.levelMeta()) assert.ok(LEVEL_SQL.includes(`(${m.level}, ${m.maxCoins}, ${m.minTimeMs})`), 'level_meta row for level ' + m.level + ' is out of date');
});
test('shop prices in the SQL migration match the client catalog', () => {
  const W = loadCore();
  for (const it of W.CATALOG) assert.ok(SQL.includes(`('${it.id}','${it.kind}','${it.key}',${it.price})`), 'shop_items row for ' + it.id + ' is out of date');
  assert.equal((SQL.match(/\('(wool|hat|pw)_[a-z]+','(wool|hat|power)'/g) || []).length, W.CATALOG.length);
});
test('economy rules (shared by client and SQL)', () => {
  const W = loadCore();
  assert.deepEqual(JSON.parse(JSON.stringify(W.levelReward(null, 20, 2))), { newBest: 20, replay: 0, firstClear: 25, clover: 20, total: 65 });
  assert.equal(W.levelReward({ coins: 20, clovers: 2, cleared: true }, 20, 2).total, 5, 'replays pay a quarter');
  assert.equal(W.levelReward({ coins: 10, clovers: 1, cleared: true }, 18, 3).total, 8 + 2 + 20);
  assert.equal(W.endlessReward(500, 3000), 300); assert.equal(W.endlessReward(40, 60), 20); assert.equal(W.endlessReward(10, 900), 10);
  assert.equal(W.dailyAmount(1), 20); assert.equal(W.dailyAmount(7), 100); assert.equal(W.dailyAmount(30), 100);
  assert.match(SQL, /\(p_coins - v_best\) \/ 4/); assert.match(SQL, /array\[20,30,40,50,60,70,100\]/); assert.match(SQL, /least\(p_coins, p_distance \/ 3, 300\)/);
});
test('guest wallet: earn, daily, ads, buy, equip, consume, locked levels', async () => {
  const W = loadCore();
  await assert.rejects(W.claimLevel(2, 5, 0, 30000), /previous level/);
  assert.equal((await W.claimLevel(1, 30, 3, 40000)).total, 85); assert.equal(W.state.coins, 85);
  await assert.rejects(W.buy('hat_cap'), /Not enough/);
  await W.claimDaily(); assert.equal(W.state.coins, 105); await assert.rejects(W.claimDaily(), /Already claimed/);
  await W.adReward('double'); assert.equal(W.state.coins, 190, 'double repeats the last level reward');
  await assert.rejects(W.adReward('double'), /Nothing to double/);
  await W.adReward('coins'); assert.equal(W.state.coins, 220);
  await W.buy('hat_cap'); assert.equal(W.state.coins, 100); await assert.rejects(W.buy('hat_cap'), /already own/);
  await W.equip('hat_cap'); assert.equal(W.state.equipped.hat, 'cap');
  await assert.rejects(W.equip('hat_crown'), /do not own/);
  await W.buy('pw_magnet'); assert.equal(W.qty('magnet'), 1);
  assert.deepEqual([...(await W.useItems(['pw_magnet', 'pw_shield']))], ['pw_magnet']); assert.equal(W.qty('magnet'), 0);
  assert.ok(W.unlocked(2)); assert.ok(!W.unlocked(3)); assert.equal(W.nextLevel(), 2); assert.equal(W.totalStars(), 3);
});
