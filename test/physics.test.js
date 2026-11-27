'use strict';
/* Runs the real engine headless (canvas stubbed) to check that the jump can clear what the level chunks ask for. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');

function sandbox() {
  const noop = () => {}, grad = { addColorStop: noop };
  const ctx2d = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (k === 'createLinearGradient' || k === 'createRadialGradient') ? () => grad : k === 'measureText' ? () => ({ width: 10 }) : noop), set: (t, k, v) => { t[k] = v; return true; } });
  const mkCanvas = () => ({ width: 0, height: 0, clientWidth: 1280, clientHeight: 720, getContext: () => ctx2d });
  const win = { devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720, addEventListener: noop, removeEventListener: noop };
  const ctx = { window: win, document: { createElement: mkCanvas }, requestAnimationFrame: () => 0, cancelAnimationFrame: noop, console, Math, Date, JSON };
  ctx.self = win; vm.createContext(ctx);
  for (const f of ['levels.js', 'render.js', 'themes.js', 'engine.js']) {
    let src = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'game', f), 'utf8');
    if (f === 'levels.js') src = src.replace("typeof module !== 'undefined' && module.exports", 'false');
    vm.runInContext(src, ctx);
  }
  return { win, mkCanvas };
}

test('jump arc covers the level design (3-tile ledges, 5-tile gaps)', () => {
  const { win, mkCanvas } = sandbox();
  const g = win.WoolGame.create(mkCanvas(), { mode: 'level', level: 1 });
  g.start();
  let r = g.advance(0.5, (t, inp) => { inp.right = false; inp.jump = false; }); // settle on the ground
  const groundY = r.y, x0 = r.x;
  let minY = groundY, maxX = x0, jumped = false, landedX = null;
  g.advance(1.5, (t, inp, pl) => {
    inp.right = true; inp.jump = !jumped || pl.vy < 0; if (!jumped && pl.vy < 0) jumped = true;
    minY = Math.min(minY, pl.y);
    if (jumped && landedX === null && pl.onGround && pl.y >= groundY - 1 && pl.vy === 0 && pl.x > x0 + 40) landedX = pl.x;
  });
  const height = (groundY - minY) / 40;
  assert.ok(height >= 3.6 && height <= 4.5, 'full jump should be about 3.8 tiles, got ' + height.toFixed(2));
});

test('a running jump clears a 5-tile gap', () => {
  const { win, mkCanvas } = sandbox();
  const g = win.WoolGame.create(mkCanvas(), { mode: 'level', level: 1 });
  g.start(); g.advance(0.4);
  // run up to full speed, then jump and measure horizontal distance until back at take-off height
  let takeoff = null, land = null, startY = null;
  g.advance(3, (t, inp, pl) => {
    inp.right = true;
    if (t > 0.9 && takeoff === null) { inp.jump = true; if (pl.vy < 0) { takeoff = pl.x; startY = pl.y; } }
    else if (takeoff !== null) { inp.jump = pl.vy < 0; if (land === null && pl.vy > 0 && pl.y >= startY) land = pl.x; }
  });
  assert.ok(takeoff !== null && land !== null, 'jump happened');
  const tiles = (land - takeoff) / 40;
  assert.ok(tiles >= 5.2, 'running jump should clear more than 5 tiles, got ' + tiles.toFixed(2));
});
