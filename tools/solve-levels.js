'use strict';
// Level solver: plays every level headless with the real engine (beam search over inputs)
// and reports any level that cannot be finished. Usage: npm run levels:check [-- 1,2,3] [beam]
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..', 'public', 'js', 'game') + path.sep;
function sandbox() {
  const noop = () => {}, grad = { addColorStop: noop };
  const ctx2d = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (k === 'createLinearGradient' || k === 'createRadialGradient') ? () => grad : noop), set: (t, k, v) => { t[k] = v; return true; } });
  const mkCanvas = () => ({ width: 0, height: 0, clientWidth: 1280, clientHeight: 720, getContext: () => ctx2d });
  const win = { devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720, addEventListener: noop, removeEventListener: noop };
  const ctx = { window: win, document: { createElement: mkCanvas }, requestAnimationFrame: () => 0, cancelAnimationFrame: noop, console, Math, Date, JSON };
  ctx.self = win; vm.createContext(ctx);
  for (const f of ['levels.js', 'render.js', 'themes.js', 'engine.js']) { let src = fs.readFileSync(ROOT + f, 'utf8'); if (f === 'levels.js') src = src.replace("typeof module !== 'undefined' && module.exports", 'false'); vm.runInContext(src, ctx); }
  return { win, mkCanvas };
}
const DT = 0.15;
const ACTS = { R: [1, 0, 'hold'], J: [1, 1, 'hold'], T: [1, 1, 'tap'], N: [0, 0, 'none'], L: [-1, 0, 'none'], K: [-1, 1, 'hold'], U: [0, 1, 'hold'], F: [1, 0, 'hold', 1], H: [1, 1, 'hold', 1] };
function input(a) { const [dir, j, mode, fire] = ACTS[a]; let t0 = null; return (t, inp) => { if (t0 === null) t0 = t; inp.right = dir > 0; inp.left = dir < 0; inp.jump = j ? (mode === 'tap' ? t - t0 < 0.05 : true) : false; inp.fire = !!fire; }; }
function solve(n, opts = {}) {
  const { win, mkCanvas } = sandbox();
  const g = win.WoolGame.create(mkCanvas(), { mode: 'level', level: n, items: opts.items || {} });
  const L = g.level(); g.start(); g.advance(0.2, null, true);
  const goalX = L.grid[11].indexOf('G') * 40;
  const B = opts.beam || 40, maxDepth = Math.ceil(L.cols * 40 / 300 / DT * 4);
  const acts = Object.keys(ACTS).filter(a => ACTS[a][3] ? !!g.world().power : true);
  let beam = [{ snap: g.snapshot(), hist: '', x: 0, hearts: 3, score: 0 }], best = null, maxX = 0;
  for (let d = 0; d < maxDepth; d++) {
    const next = new Map();
    for (const node of beam) {
      for (const a of acts) {
        if (node.hist.endsWith('U') && a === 'U') continue;
        g.restore(node.snap);
        const r = g.advance(DT, input(a), true);
        if (r.state === 'won' || r.state === 'done') return { ok: true, hist: node.hist + a, hearts: r.hearts, coins: r.coins, clovers: r.clovers, time: (d + 1) * DT };
        if (r.state !== 'play') continue;
        const lost = 3 - r.hearts;
        const score = r.x - r.y * 0.35 - lost * 600 + r.coins * 2 + (process.env.CLOVERS ? r.clovers * 2500 : 0);
        const key = [Math.round(r.x / 10), Math.round(r.y / 10), r.hearts, r.clovers].join(',');
        const prev = next.get(key);
        if (!prev || prev.score < score) next.set(key, { snap: g.snapshot(), hist: node.hist + a, x: r.x, y: r.y, hearts: r.hearts, score });
        if (r.x > maxX) { maxX = r.x; best = node.hist + a; }
      }
    }
    beam = [...next.values()].sort((a, b) => b.score - a.score).slice(0, B);
    if (!beam.length) break;
  }
  return { ok: false, maxX, col: Math.floor(maxX / 40), goalCol: goalX / 40, hist: best };
}
module.exports = { solve, sandbox, input, DT, ACTS };
if (require.main === module) {
  const lv = (process.argv[2] || Array.from({ length: 20 }, (_, i) => i + 1).join(',')).split(',').map(Number), beam = +process.argv[3] || 40; let failed = 0;
  for (const n of lv) { const t0 = Date.now(); let r = solve(n, { beam }); if (!r.ok) r = solve(n, { beam: beam * 4 }); /* wider search before giving up */ console.log('level', n, r.ok ? `SOLVED hearts=${r.hearts} coins=${r.coins} clovers=${r.clovers} t=${r.time.toFixed(1)}s` : `STUCK at col ${r.col}/${r.goalCol}`, (failed += r.ok ? 0 : 1, ''), ((Date.now() - t0) / 1000).toFixed(0) + 's'); if (process.env.HIST) console.log(r.hist); }
  if (failed) { console.error(failed + ' level(s) could not be finished'); process.exitCode = 1; }
}
