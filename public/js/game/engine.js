/* Woolly Run 2 – game engine: physics, entities, camera, level + endless modes.
 * Themed worlds (levels 11-20) add: planets + teleporters, swimming, karts + boost pads, water running,
 * thrown powers (ninja stars, qi, capture orbs, talismans, hero powers), shooters, ambushers, tornadoes,
 * seals, curses, laser gates, falling stage lights and critter companions. */
(function () {
  'use strict';
  var L = window.WoolLevels, RD = window.WoolRender, AU = window.WoolAudio;
  var T = 40, ROWS = 14, H = ROWS * T, STEP = 1 / 120, VIEW_H = 420, MIN_VIEW_W = 680;
  var P = { run: 300, accG: 2600, accA: 1700, fric: 2800, iceAcc: 900, iceFric: 380, grav: 2200, jump: 830, maxFall: 920, spring: 1260, stomp: 560 };
  var EMPTY = 0, GROUND = 1, PLAT = 2, CRUMBLE = 3, BONUS = 4, USED = 5, SPIKES = 6, LIQUID = 7;
  var CODE = { '#': GROUND, '=': PLAT, 'B': CRUMBLE, '?': BONUS, '^': SPIKES, '~': LIQUID };
  // what each shooter fires
  var SHOT_OF = { skelgunner: 'cannonball', ninjathrower: 'shuriken', demoncaster: 'fireball', demoneye: 'cursebolt', sparkmon: 'spark', alienturret: 'plasma', turret: 'laser', webbot: 'web', puffer: 'spine', spotcannon: 'beam' };
  var POWER = { // thrown by the player (X / ✴ button)
    star: { cd: 0.32, speed: 560, name: 'Ninja stars', e: '✴️' },
    qi: { cd: 0.35, speed: 480, name: 'Qi blast', e: '☯️', ammo: true },
    orb: { cd: 0.55, speed: 420, name: 'Capture orb', e: '🔮' },
    talisman: { cd: 0.4, speed: 460, name: 'Talisman', e: '📜', ammo: true },
    shield: { cd: 0.25, speed: 540, name: 'Shield throw', e: '🛡️' },
    web: { cd: 0.45, speed: 520, name: 'Web shot', e: '🕸️' },
    laser: { cd: 0.28, speed: 900, name: 'Laser eyes', e: '🔴' }
  };
  var HERO_POWERS = ['shield', 'web', 'laser'];
  function solid(c) { return c === GROUND || c === CRUMBLE || c === BONUS || c === USED; }
  function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
  function play(n) { if (AU) AU.play(n); }

  function create(canvas, opts) {
    var ctx = canvas.getContext('2d'), R = RD.create(ctx);
    var G = {
      mode: opts.mode || 'level', levelN: opts.level || 1, input: { left: false, right: false, jump: false, fire: false },
      state: 'ready', paused: false, t: 0, time: 0, coins: 0, score: 0, distance: 0, clovers: [false, false, false],
      grid: [], cols: 0, coinsList: [], cloverList: [], enemies: [], springs: [], movers: [], checkpoints: [], decor: [], particles: [], crumbles: {}, bumps: {},
      shots: [], eshots: [], items: [], traps: [], team: [], zaps: [], zone: 0, zoneSpawn: null, flash: 0,
      goal: null, cam: { x: 0, y: 0 }, view: { w: 0, h: 0 }, wall: 0, wallSpeed: 0, raf: 0, lastTs: 0, acc: 0, hudT: 0, endT: 0, revives: 0
    };
    var world, level, stream, spawn = { x: 0, y: 0 }, jumpWas = false, startX = 0;
    var pl = { x: 0, y: 0, w: 26, h: 30, vx: 0, vy: 0, onGround: false, coyote: 0, buf: 0, dir: 1, phase: 0, inv: 0, shield: false, magnet: false,
      hearts: 3, maxHearts: 3, squash: 0, mover: null, blink: 0, blinkT: 2, dead: false, spin: 0,
      ammo: 0, fireCd: 0, heroPower: 0, curse: 0, boost: 0, webbed: 0, swimCd: 0, onWater: false, msgT: 0 };

    // ---------- worlds / zones ----------
    function phys() { return (world && world.phys) || {}; }
    function worldAt(col) {
      if (!level || !level.zones) return world;
      var w = level.zones[0].world; for (var i = 0; i < level.zones.length; i++) if (col >= level.zones[i].col) w = level.zones[i].world; return w;
    }
    function zoneAt(col) { var z = 0; if (level && level.zones) for (var i = 0; i < level.zones.length; i++) if (col >= level.zones[i].col) z = i; return z; }
    function setZone(zi) { G.zone = zi; world = level.zones[zi].world; R.setWorld(world); }

    // ---------- setup ----------
    function addColumns(rows, offset) {
      var w = rows[0].length, r, c;
      for (r = 0; r < ROWS; r++) { if (!G.grid[r]) G.grid[r] = []; }
      for (c = 0; c < w; c++) {
        var gc = offset + c, wa = worldAt(gc), en = wa.enemy || {};
        for (r = 0; r < ROWS; r++) {
          var ch = rows[r][c], x = gc * T, y = r * T;
          G.grid[r][gc] = CODE[ch] || EMPTY;
          switch (ch) {
            case 'o': G.coinsList.push({ x: x + T / 2, y: y + T / 2, taken: false }); break;
            case '*': G.cloverList.push({ x: x + T / 2, y: y + T / 2, taken: false, i: G.cloverList.length }); break;
            case 'w': G.enemies.push({ type: 'walker', kind: en.walker, x: x + T / 2, y: y + T, dir: -1, speed: 55, alive: true }); break;
            case 'h': G.enemies.push({ type: 'spiky', kind: en.spiky, x: x + T / 2, y: y + T, dir: -1, speed: 32, alive: true }); break;
            case 'b': G.enemies.push({ type: 'flyer', kind: en.flyer, x0: x + T / 2, y0: y + T / 2, x: x + T / 2, y: y + T / 2, dir: -1, ph: (gc * 1.7) % 6, alive: true }); break;
            case 'f': G.enemies.push({ type: 'leaper', kind: en.leaper, x: x + T / 2, y0: y + 20, y: y + 30, vy: 0, wait: 0.6 + (gc % 3) * 0.5, alive: true }); G.grid[r][gc] = LIQUID; break;
            case 's': G.springs.push({ x: x, y: y, comp: 0 }); break;
            case 'M': G.movers.push({ type: 'h', x0: x, y0: y, x: x, y: y, w: 3 * T, h: 16, range: 4 * T, ph: 0, dx: 0, dy: 0 }); break;
            case 'V': G.movers.push({ type: 'v', x0: x, y0: y, x: x, y: y, w: 3 * T, h: 16, range: 4 * T, ph: 0, dx: 0, dy: 0 }); break;
            case 'C': G.checkpoints.push({ x: x + T / 2, y: y + T, on: false }); break;
            case 'G': G.goal = { x: x - 20, y: y + T, w: 80, h: 110 }; break;
            case 'P': spawn = { x: x + T / 2, y: y + T }; break;
            // ----- themed tiles -----
            case 'T': G.items.push({ type: 'tele', x: x + T / 2, y: y + T, zone: zoneAt(gc) + 1 }); break;
            case 'X': G.enemies.push({ type: 'tornado', kind: en.tornado || 'twister', x0: x + T / 2, x: x + T / 2, y: y + T, range: 2.5 * T, ph: (gc * 0.9) % 6, alive: true, core: 0 }); break;
            case 'k': G.enemies.push({ type: 'charger', kind: en.charger || 'shark', x0: x + T / 2, x: x + T / 2, y: y + T, dir: -1, speed: 150, range: 3 * T, alive: true }); break;
            case 'r': case 'y': var sk = ch === 'y' ? (en.shooter2 || en.shooter) : en.shooter; G.enemies.push({ type: 'shooter', kind: sk, shot: SHOT_OF[sk] || 'fireball', x: x + T / 2, y: y + T, dir: -1, cd: 1.4 + (gc % 3) * 0.5, charge: 0, alive: true }); break;
            case 'n': G.enemies.push({ type: 'ambusher', kind: en.ambusher || en.walker, x: x + T / 2, y: y + T, dir: -1, speed: 85, vy: 0, hidden: true, air: false, alive: true }); break;
            case 'K': G.enemies.push({ type: 'critter', kind: 'critter', variant: gc % 4, x: x + T / 2, y: y + T, dir: 1, speed: 28, hop: (gc % 5) * 0.3, alive: true, friendly: true }); break;
            case 'Z': G.items.push({ type: 'seal', x: x + T / 2, y: y + T, glow: 0, cd: 0 }); break;
            case 'c': G.items.push({ type: 'curse', x: x + T / 2, y: y + T / 2, taken: false }); break;
            case '>': G.items.push({ type: 'boost', x: x + T / 2, y: y + T }); break;
            case 'Q': G.items.push({ type: 'token', x: x + T / 2, y: y + T / 2, taken: false }); break;
            case 'L': G.traps.push({ type: 'laser', x: x + T / 2, y: y + T, ph: (gc % 4) * 0.35, on: false }); break;
            case 'F': G.traps.push({ type: 'dropper', x: x + T / 2, y0: y + 4, y: y + 4, vy: 0, state: 'idle', t: 0 }); break;
          }
        }
      }
      G.cols = offset + w;
      // decor on exposed ground
      for (c = offset; c < G.cols; c++) for (r = 1; r < ROWS; r++) {
        if (G.grid[r][c] === GROUND && G.grid[r - 1][c] === EMPTY && RD.hash(c, r) < 0.33) {
          var dw = worldAt(c);
          G.decor.push({ kind: dw.decor[Math.floor(RD.hash(r, c * 3) * dw.decor.length)], x: c * T + T / 2 + (RD.hash(c * 5, r) - 0.5) * 16, y: r * T, v: RD.hash(c, r * 7), w: dw });
        }
      }
    }

    function init() {
      if (G.mode === 'endless') {
        world = L.WORLDS[opts.world != null ? opts.world : Math.floor(Math.random() * L.ENDLESS_WORLDS)];
        stream = L.endlessStream(opts.seed || (Date.now() & 0xffffff));
        addColumns(stream.first(), 0);
        ensureEndless(1600);
      } else {
        level = L.buildLevel(G.levelN); world = level.zones ? level.zones[0].world : level.world;
        var rows = level.grid.map(function (r) { return r.join(''); });
        addColumns(rows, 0);
      }
      R.setWorld(world);
      var items = opts.items || {};
      pl.maxHearts = (G.mode === 'endless' ? 2 : 3) + (items.heart ? 1 : 0);
      pl.hearts = pl.maxHearts; pl.shield = !!items.shield; pl.magnet = !!items.magnet;
      pl.ammo = world.ammo || 0;
      placePlayer(spawn.x, spawn.y); startX = pl.x;
      G.wall = -T * 16; G.wallSpeed = 95;
      resize();
      G.cam.x = targetCamX(); G.cam.y = targetCamY();
    }
    function ensureEndless(ahead) {
      while (G.cols * T < G.cam.x + G.view.w + ahead) addColumns(stream.next(G.distance), G.cols);
    }
    function placePlayer(fx, fy) { pl.x = fx - pl.w / 2; pl.y = fy - pl.h; pl.vx = 0; pl.vy = 0; pl.mover = null; pl.groundY = fy; }

    // ---------- tiles ----------
    function tile(c, r) { if (r < 0 || c < 0) return c < 0 ? GROUND : EMPTY; if (r >= ROWS) return EMPTY; if (G.mode === 'level' && c >= G.cols) return GROUND; var row = G.grid[r]; return row && row[c] !== undefined ? row[c] : EMPTY; }
    function setTile(c, r, v) { if (G.grid[r]) G.grid[r][c] = v; }
    function solidAt(x, y) { return solid(tile(Math.floor(x / T), Math.floor(y / T))); }

    // ---------- sizing ----------
    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2.5), cw = canvas.clientWidth || window.innerWidth, ch = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
      var scale = ch / VIEW_H; if (cw / scale < MIN_VIEW_W) scale = cw / MIN_VIEW_W;
      G.view.w = cw / scale; G.view.h = ch / scale; G.scale = scale; G.dpr = dpr;
      R.resize(cw, ch, scale, dpr);
    }
    function targetCamX() {
      var x = pl.x + pl.w / 2 - G.view.w * 0.38 + pl.dir * 30;
      if (G.mode === 'level') x = Math.max(0, Math.min(x, G.cols * T - G.view.w));
      else x = Math.max(x, G.wall - T);
      return x;
    }
    function targetCamY() {
      if (G.view.h >= H) return H - G.view.h;
      var y;
      if (phys().swim) y = pl.y + pl.h / 2 - G.view.h * 0.5; // swimming: just follow the sheep
      else {
        // follow the height of the last surface stood on (not every jump), so the ground stays in view
        y = Math.min((pl.groundY || H) - G.view.h * 0.6, H - G.view.h);
        if (pl.y - 50 < y) y = pl.y - 50;                                         // springs / high jumps
        if (pl.y + pl.h + 30 > y + G.view.h) y = pl.y + pl.h + 30 - G.view.h;     // falling
      }
      return Math.max(0, Math.min(y, H - G.view.h));
    }

    // ---------- particles ----------
    function burst(x, y, n, color, speed, life, type, size) {
      for (var i = 0; i < n; i++) { var a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.6); G.particles.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - speed * 0.3, life: life, max: life, color: color, type: type || 'spark', size: size || 3, rot: Math.random() * 6 }); }
    }
    function text(x, y, s, color) { G.particles.push({ x: x, y: y, vx: 0, vy: -60, life: 0.9, max: 0.9, type: 'text', text: s, color: color || '#fff' }); }
    function ring(x, y, r, color) { G.particles.push({ x: x, y: y, vx: 0, vy: 0, life: 0.6, max: 0.6, type: 'ring', size: r, color: color }); }

    // ---------- player physics ----------
    function moveX(dx) {
      pl.x += dx;
      var top = Math.floor(pl.y / T), bot = Math.floor((pl.y + pl.h - 1) / T), r, c;
      if (dx > 0) { c = Math.floor((pl.x + pl.w) / T); for (r = top; r <= bot; r++) if (solid(tile(c, r))) { pl.x = c * T - pl.w; pl.vx = 0; break; } }
      else if (dx < 0) { c = Math.floor(pl.x / T); for (r = top; r <= bot; r++) if (solid(tile(c, r))) { pl.x = (c + 1) * T; pl.vx = 0; break; } }
    }
    function moveY(dy) {
      var prevBottom = pl.y + pl.h; pl.y += dy;
      var left = Math.floor(pl.x / T), right = Math.floor((pl.x + pl.w - 1) / T), c, r;
      if (dy > 0) {
        r = Math.floor((pl.y + pl.h) / T);
        for (c = left; c <= right; c++) {
          var t = tile(c, r);
          if (solid(t) || (t === PLAT && prevBottom <= r * T + 1)) { land(r * T); if (t === CRUMBLE) touchCrumble(c, r); return; }
        }
        // ninja water run: fast enough and you skim over the surface
        if (phys().waterRun && Math.abs(pl.vx) > 200) {
          for (c = left; c <= right; c++) if (tile(c, r) === LIQUID && tile(c, r - 1) !== LIQUID && prevBottom <= r * T + 12 && pl.y + pl.h >= r * T + 8) { land(r * T + 8); pl.onWater = true; return; }
        }
        for (var i = 0; i < G.movers.length; i++) { var m = G.movers[i]; if (prevBottom <= m.y + 1 && pl.y + pl.h >= m.y && pl.x + pl.w > m.x && pl.x < m.x + m.w) { land(m.y); pl.mover = m; return; } }
        for (var s = 0; s < G.springs.length; s++) { var sp = G.springs[s], top = sp.y + T - 18; if (prevBottom <= top + 6 && pl.y + pl.h >= top && pl.x + pl.w > sp.x + 4 && pl.x < sp.x + T - 4) { pl.y = top - pl.h; pl.vy = -P.spring * Math.sqrt(phys().grav || 1); sp.comp = 1; pl.squash = -0.8; play('spring'); burst(sp.x + T / 2, top, 8, '#fff', 120, 0.4, 'dust', 4); return; } }
      } else if (dy < 0) {
        r = Math.floor(pl.y / T);
        for (c = left; c <= right; c++) {
          var t2 = tile(c, r);
          if (solid(t2)) {
            pl.y = (r + 1) * T; pl.vy = 0;
            if (t2 === BONUS) hitBonus(c, r); else play('bump');
            return;
          }
        }
      }
    }
    function land(y) { if (!pl.onGround && pl.vy > 380) { pl.squash = Math.min(1, pl.vy / 900); burst(pl.x + pl.w / 2, y, 5, 'rgba(255,255,255,.8)', 70, 0.35, 'dust', 4); } pl.y = y - pl.h; pl.vy = 0; pl.onGround = true; pl.coyote = 0.1; pl.groundY = y; }
    function hitBonus(c, r) {
      setTile(c, r, USED); G.bumps[c + ',' + r] = 0.2; G.coins++; play('coin');
      G.particles.push({ x: c * T + T / 2, y: r * T - 10, vx: 0, vy: -420, life: 0.5, max: 0.5, type: 'coin' });
      text(c * T + T / 2, r * T - 20, '+1', '#ffe066');
      // knock enemies standing on the block
      G.enemies.forEach(function (e) { if (e.alive && !e.friendly && e.type !== 'flyer' && e.type !== 'tornado' && Math.abs(e.x - (c * T + T / 2)) < T * 0.8 && Math.abs(e.y - r * T) < 4) killEnemy(e); });
    }
    function touchCrumble(c, r) { var k = c + ',' + r; if (!G.crumbles[k]) { G.crumbles[k] = { c: c, r: r, t: 0.45, state: 'shake' }; } }

    function hurt(fromX) {
      if (pl.inv > 0 || G.state !== 'play') return;
      if (pl.shield) { pl.shield = false; pl.inv = 1.2; play('shield'); burst(pl.x + pl.w / 2, pl.y + pl.h / 2, 18, '#a5d8ff', 220, 0.6, 'spark', 3); pl.vy = -420; return; }
      pl.hearts--; play('hurt'); G.shake = 0.3;
      burst(pl.x + pl.w / 2, pl.y + pl.h / 2, 14, '#fff', 200, 0.6, 'wool', 5);
      if (pl.hearts <= 0) return die(true);
      pl.inv = 1.5; pl.vy = -460; pl.vx = (pl.x + pl.w / 2 < fromX ? -1 : 1) * 260;
    }
    function fallOut() { // pit or liquid
      if (G.state !== 'play') return;
      pl.hearts--; play('hurt'); G.shake = 0.3;
      if (pl.hearts <= 0) return die(false);
      respawn(); pl.inv = 1.5;
    }
    function respawn() {
      if (G.mode === 'endless') { safeSpot(); return; }
      var best = { x: spawn.x, y: spawn.y };
      G.checkpoints.forEach(function (c) { if (c.on && c.x > best.x) best = c; });
      if (G.zoneSpawn && G.zoneSpawn.x > best.x) best = G.zoneSpawn;
      placePlayer(best.x, best.y); pl.curse = 0; pl.webbed = 0; pl.boost = 0;
      G.cam.x = targetCamX();
    }
    function safeSpot() {
      var c0 = Math.max(Math.floor((G.wall + 6 * T) / T), Math.floor(pl.x / T));
      for (var c = c0; c < G.cols - 1; c++) for (var r = 2; r < ROWS; r++) {
        if (tile(c, r) === GROUND && tile(c + 1, r) === GROUND && tile(c, r - 1) === EMPTY && tile(c, r - 2) === EMPTY && tile(c + 1, r - 1) === EMPTY) { placePlayer(c * T + T, r * T); return; }
      }
      placePlayer(pl.x, 4 * T);
    }
    function die(hit) {
      G.state = 'dying'; pl.dead = true; pl.vy = -620; pl.vx = 0; G.endT = 1.1; play('lose');
      if (AU) AU.stopMusic();
    }
    function win() {
      G.state = 'won'; G.endT = 1.6; play('win'); if (AU) AU.stopMusic();
      for (var i = 0; i < 60; i++) G.particles.push({ x: G.goal.x + 40 + (Math.random() - 0.5) * 200, y: G.goal.y - 160 - Math.random() * 120, vx: (Math.random() - 0.5) * 160, vy: Math.random() * 80, life: 2.2, max: 2.2, type: 'confetti', color: ['#ff6b6b', '#ffd43b', '#51cf66', '#4dabf7', '#cc5de8'][i % 5], size: 5, rot: Math.random() * 6 });
    }
    function killEnemy(e) { if (!e.alive || e.type === 'tornado') return; e.alive = false; e.deadT = 0.5; play('stomp'); burst(e.x, e.y - 10, 10, '#fff', 160, 0.5, 'dust', 4); if (G.mode === 'endless') { G.score += 25; text(e.x, e.y - 30, '+25', '#fff'); } }
    function teleport(zi) {
      if (!level || !level.zones || zi >= level.zones.length) return;
      var z = level.zones[zi], fx = (z.col + 2) * T + T / 2, fy = 12 * T;
      burst(pl.x + pl.w / 2, pl.y + pl.h / 2, 30, '#9be7ff', 260, 0.7, 'spark', 3);
      setZone(zi); placePlayer(fx, fy); G.zoneSpawn = { x: fx, y: fy };
      pl.inv = Math.max(pl.inv, 0.8); G.flash = 0.7; play('teleport');
      G.cam.x = targetCamX(); G.cam.y = targetCamY();
      text(fx, fy - 70, 'Welcome to ' + z.world.zone + '!', '#bdf3ff');
      burst(fx, fy - 15, 30, '#bdf3ff', 260, 0.7, 'spark', 3);
    }

    // ---------- powers ----------
    function powerKind() { if (!world.power) return null; return world.power === 'hero' ? HERO_POWERS[pl.heroPower % 3] : world.power; }
    function fire() {
      var k = powerKind(), def = POWER[k]; if (!def) return;
      if (def.ammo && pl.ammo <= 0) { pl.fireCd = 0.4; if (pl.msgT <= 0) { text(pl.x + pl.w / 2, pl.y - 20, world.seal === 'qi' ? 'No Qi! Find a seal' : 'No talismans! Find a seal', '#ffd8a8'); pl.msgT = 1.2; } play('bump'); return; }
      if (k === 'shield' && G.shots.some(function (s) { return s.kind === 'shield'; })) return; // one shield at a time
      if (def.ammo) pl.ammo--;
      pl.fireCd = def.cd;
      var sx = pl.x + pl.w / 2 + pl.dir * 16, sy = pl.y + 12, s = { kind: k, x: sx, y: sy, vx: pl.dir * def.speed + pl.vx * 0.3, vy: 0, life: 1.2, dir: pl.dir, rot: 0, hit: [] };
      if (k === 'orb') { s.vy = -330; s.vx = pl.dir * def.speed + pl.vx * 0.5; s.life = 1.6; }
      if (k === 'shield') { s.life = 1.6; s.out = 0.42; }
      if (k === 'laser') { s.life = 0.45; s.y = pl.y + 8; }
      G.shots.push(s); play(k === 'laser' ? 'laser' : 'shoot');
    }
    function catchEnemy(e, s) {
      e.alive = false; e.deadT = 0.6; e.caught = true;
      ring(e.x, e.y - 14, 26, '#7ce0ff'); burst(e.x, e.y - 14, 16, '#bdf3ff', 180, 0.6, 'spark', 3); play('catch');
      if (G.team.length < 3) { G.team.push({ variant: e.type === 'critter' ? e.variant : (G.team.length + 2) % 4, x: e.x, y: e.y - 20, cd: 0.8 }); text(e.x, e.y - 40, 'Caught! It joined your team', '#bdf3ff'); }
      else text(e.x, e.y - 40, 'Caught!', '#bdf3ff');
    }
    function shotHits(s, e) {
      if (!e.alive || e.type === 'tornado' || e.hidden) return false;
      if (e.friendly && s.kind !== 'orb') return false;
      if (s.hit.indexOf(e) >= 0) return false;
      var b = ebox(e); return b && s.x > b.x - 8 && s.x < b.x + b.w + 8 && s.y > b.y - 8 && s.y < b.y + b.h + 8;
    }

    // ---------- step ----------
    function step(dt) {
      G.t += dt;
      if (G.state === 'play' || G.state === 'won' || G.state === 'dying') updateWorld(dt);
      if (G.state === 'play') updatePlayer(dt);
      else if (G.state === 'dying') { pl.vy += P.grav * dt; pl.y += pl.vy * dt; pl.spin += dt * 10; }
      else if (G.state === 'won') { pl.vx = 120; pl.dir = 1; pl.vy = Math.min(P.maxFall, pl.vy + P.grav * (phys().grav || 1) * dt); pl.onGround = false; moveX(pl.vx * dt); moveY(pl.vy * dt); if (pl.onGround) pl.phase += dt * 14; }
      if (G.state === 'dying' || G.state === 'won') { G.endT -= dt; if (G.endT <= 0) finish(); }
      updateParticles(dt);
      G.cam.x += (targetCamX() - G.cam.x) * Math.min(1, dt * 8);
      G.cam.y += (targetCamY() - G.cam.y) * Math.min(1, dt * 5);
      if (G.shake > 0) G.shake -= dt;
      if (G.flash > 0) G.flash -= dt;
    }
    function ebox(e) {
      switch (e.type) {
        case 'flyer': return { x: e.x - 13, y: e.y - 10, w: 26, h: 20 };
        case 'leaper': return { x: e.x - 11, y: e.y - 11, w: 22, h: 22 };
        case 'spiky': return { x: e.x - 14, y: e.y - 22, w: 28, h: 22 };
        case 'charger': return { x: e.x - 20, y: e.y - 24, w: 40, h: 22 };
        case 'shooter': return { x: e.x - 14, y: e.y - 30, w: 28, h: 30 };
        case 'critter': return { x: e.x - 12, y: e.y - 22, w: 24, h: 22 };
        case 'ambusher': return e.hidden ? null : { x: e.x - 13, y: e.y - 28, w: 26, h: 28 };
        case 'tornado': return null;
        default: return { x: e.x - 14, y: e.y - 26, w: 28, h: 26 };
      }
    }
    function walk(e, dt) {
      var nx = e.x + e.dir * e.speed * dt, front = nx + e.dir * 14, c = Math.floor(front / T), r = Math.floor((e.y - 4) / T);
      var below = tile(c, Math.floor((e.y + 2) / T));
      if (solid(tile(c, r)) || !(solid(below) || below === PLAT) || front < 0) e.dir *= -1; else e.x = nx;
    }
    function updateWorld(dt) {
      var t = G.t, px = pl.x + pl.w / 2, py = pl.y + pl.h / 2;
      // movers
      G.movers.forEach(function (m) {
        m.ph += dt; var off = (Math.sin(m.ph * 1.3 - Math.PI / 2) + 1) / 2 * m.range, nx = m.type === 'h' ? m.x0 + off : m.x0, ny = m.type === 'v' ? m.y0 - off : m.y0;
        m.dx = nx - m.x; m.dy = ny - m.y; m.x = nx; m.y = ny;
      });
      // springs
      G.springs.forEach(function (s) { s.comp = Math.max(0, s.comp - dt * 5); });
      // crumbles
      Object.keys(G.crumbles).forEach(function (k) {
        var cr = G.crumbles[k]; cr.t -= dt;
        if (cr.state === 'shake' && cr.t <= 0) { setTile(cr.c, cr.r, EMPTY); cr.state = 'gone'; cr.t = 5; play('crumble'); for (var i = 0; i < 6; i++) G.particles.push({ x: cr.c * T + Math.random() * T, y: cr.r * T + Math.random() * T, vx: (Math.random() - 0.5) * 60, vy: Math.random() * 100, life: 1, max: 1, type: 'debris', color: world.rock, size: 8, rot: Math.random() * 6 }); }
        else if (cr.state === 'gone' && cr.t <= 0) { var box = { x: cr.c * T, y: cr.r * T, w: T, h: T }; if (!overlap(box, pl)) { setTile(cr.c, cr.r, CRUMBLE); delete G.crumbles[k]; } }
      });
      Object.keys(G.bumps).forEach(function (k) { G.bumps[k] -= dt; if (G.bumps[k] <= 0) delete G.bumps[k]; });
      // enemies
      G.enemies.forEach(function (e) {
        if (!e.alive) { e.deadT -= dt; return; }
        if (e.trapped > 0) { e.trapped -= dt; return; }
        switch (e.type) {
          case 'walker': case 'spiky': walk(e, dt); break;
          case 'critter': e.hop += dt; walk(e, dt); break;
          case 'flyer': var ox = e.x; e.x = e.x0 + Math.sin(t * 0.8 + e.ph) * 70; e.y = e.y0 + Math.sin(t * 2.4 + e.ph) * 24; e.dir = e.x >= ox ? 1 : -1; break;
          case 'leaper':
            if (e.wait > 0) { e.wait -= dt; e.y = e.y0 + 30; if (e.wait <= 0) e.vy = -780; }
            else { e.vy += P.grav * 0.75 * dt; e.y += e.vy * dt; if (e.vy > 0 && e.y > e.y0 + 30) { e.wait = 1.4; burst(e.x, e.y0, 6, world.liquid[0], 120, 0.5, 'spark', 3); } }
            break;
          case 'charger':
            e.x += e.dir * e.speed * dt;
            if (e.x > e.x0 + e.range) { e.x = e.x0 + e.range; e.dir = -1; } else if (e.x < e.x0 - e.range) { e.x = e.x0 - e.range; e.dir = 1; }
            break;
          case 'tornado': e.x = e.x0 + Math.sin(t * 0.7 + e.ph) * e.range; break;
          case 'shooter':
            e.dir = px < e.x ? -1 : 1; e.cd -= dt; e.charge = Math.max(0, 1 - e.cd / 0.5);
            if (e.cd <= 0) {
              e.cd = 2.4;
              if (G.state === 'play' && Math.abs(px - e.x) < 9 * T && Math.abs(py - e.y) < 6 * T) {
                var sx = e.x + e.dir * 14, sy = e.y - 18, dx = px - sx, dy = py - sy, d = Math.sqrt(dx * dx + dy * dy) || 1;
                var sp = e.shot === 'laser' ? 330 : e.shot === 'cannonball' ? 230 : 190;
                var s = { kind: e.shot, x: sx, y: sy, vx: e.dir * sp, vy: 0, life: 3.2, g: 0 };
                if (e.shot === 'cannonball') { s.vx = e.dir * 230; s.vy = -260; s.g = 700; }
                else if (e.shot !== 'laser') { s.vx = dx / d * sp; s.vy = dy / d * sp; }
                G.eshots.push(s); play(e.shot === 'laser' ? 'laser' : 'enemyshot');
              }
            }
            break;
          case 'ambusher':
            if (e.hidden) {
              if (G.state === 'play' && Math.abs(px - e.x) < 4.5 * T && Math.abs(py - e.y) < 4 * T) { e.hidden = false; e.air = true; e.vy = -620; e.dir = px < e.x ? -1 : 1; play('whoosh'); burst(e.x, e.y - 30, 12, '#7fbf5f', 160, 0.5, 'leaf', 4); }
            } else if (e.air) {
              e.vy += P.grav * dt; e.y += e.vy * dt; var nx2 = e.x + e.dir * 140 * dt;
              if (!solidAt(nx2 + e.dir * 12, e.y - 10)) e.x = nx2;
              if (e.vy > 0 && solidAt(e.x, e.y)) { e.y = Math.floor(e.y / T) * T; e.vy = 0; e.air = false; }
              if (e.y > H + 80) e.alive = false;
            } else walk(e, dt);
            break;
        }
      });
      // traps
      G.traps.forEach(function (tr) {
        if (tr.type === 'laser') { var cyc = (t + tr.ph) % 2.8; tr.on = cyc < 1.4; tr.warn = !tr.on && cyc > 2.4; }
        else if (tr.type === 'dropper') {
          if (tr.state === 'idle') { if (G.state === 'play' && px > tr.x - 110 && px < tr.x + 20 && pl.y > tr.y) { tr.state = 'fall'; tr.vy = 0; play('whoosh'); } }
          else if (tr.state === 'fall') { tr.vy += 1800 * dt; tr.y += tr.vy * dt; if (solidAt(tr.x, tr.y + 22) || tr.y > H) { tr.state = 'broken'; tr.t = 2.4; play('crumble'); burst(tr.x, tr.y + 18, 14, '#ffe08a', 200, 0.5, 'spark', 3); G.shake = Math.max(G.shake || 0, 0.12); } }
          else if (tr.state === 'broken') { tr.t -= dt; if (tr.t <= 0) { tr.state = 'idle'; tr.y = tr.y0; } }
        }
      });
      // seals glow
      G.items.forEach(function (it) { if (it.glow > 0) it.glow -= dt; if (it.cd > 0) it.cd -= dt; });
      // player shots
      for (var i = G.shots.length - 1; i >= 0; i--) {
        var s = G.shots[i]; s.life -= dt; s.rot += dt * 18;
        if (s.kind === 'orb') s.vy += 1100 * dt;
        if (s.kind === 'shield') { s.out -= dt; if (s.out <= 0) { var hx = px - s.x, hy = py - s.y, hd = Math.sqrt(hx * hx + hy * hy) || 1; s.vx = hx / hd * 620; s.vy = hy / hd * 620; if (hd < 20) { G.shots.splice(i, 1); continue; } } }
        s.x += s.vx * dt; s.y += s.vy * dt;
        var dead = s.life <= 0 || (s.kind !== 'shield' && solidAt(s.x, s.y)) || s.y > H + 40;
        if (!dead) for (var j = 0; j < G.enemies.length; j++) {
          var e = G.enemies[j]; if (!shotHits(s, e)) continue;
          if (s.kind === 'orb') { catchEnemy(e, s); dead = true; break; }
          if (s.kind === 'web') { if (e.friendly) continue; e.trapped = 6; ring(e.x, e.y - 14, 22, '#ffffff'); play('web'); dead = true; break; }
          if (e.friendly) continue;
          killEnemy(e); burst(s.x, s.y, 8, s.kind === 'qi' ? '#7fffd4' : s.kind === 'talisman' ? '#ffd43b' : '#fff', 150, 0.4, 'spark', 3);
          if (s.kind === 'laser' || s.kind === 'shield') s.hit.push(e); else { dead = true; break; }
        }
        if (dead) { if (s.kind === 'orb') burst(s.x, s.y, 6, '#7ce0ff', 100, 0.3, 'spark', 2); G.shots.splice(i, 1); }
      }
      // enemy shots
      for (var k = G.eshots.length - 1; k >= 0; k--) {
        var es = G.eshots[k]; es.life -= dt; es.vy += (es.g || 0) * dt; es.x += es.vx * dt; es.y += es.vy * dt;
        if (es.life <= 0 || solidAt(es.x, es.y) || es.y > H + 40) { burst(es.x, es.y, 5, '#ffd8a8', 80, 0.3, 'spark', 2); G.eshots.splice(k, 1); continue; }
        if (G.state === 'play' && es.x > pl.x - 4 && es.x < pl.x + pl.w + 4 && es.y > pl.y - 4 && es.y < pl.y + pl.h + 4) {
          G.eshots.splice(k, 1);
          if (es.kind === 'web') { if (pl.inv <= 0) { pl.webbed = 2.2; text(pl.x + pl.w / 2, pl.y - 20, 'Webbed!', '#fff'); play('web'); } }
          else hurt(es.x);
        }
      }
      // critter team: follow and zap wild monsters
      G.team.forEach(function (m, idx) {
        var tx = pl.x + pl.w / 2 - pl.dir * (34 + idx * 26), ty = pl.y - 4 + Math.sin(t * 4 + idx) * 5;
        m.x += (tx - m.x) * Math.min(1, dt * 5); m.y += (ty - m.y) * Math.min(1, dt * 5); m.dir = pl.dir;
        m.cd -= dt;
        if (m.cd <= 0 && G.state === 'play') {
          var best = null, bd = 260 * 260;
          G.enemies.forEach(function (e) { if (!e.alive || e.friendly || e.hidden || e.type === 'tornado') return; var dx = e.x - m.x, dy = (e.y - 14) - m.y, d2 = dx * dx + dy * dy; if (d2 < bd) { bd = d2; best = e; } });
          if (best) { G.zaps.push({ x1: m.x, y1: m.y, x2: best.x, y2: best.y - 14, life: 0.25, v: m.variant }); killEnemy(best); play('zap'); m.cd = 1.6; } else m.cd = 0.3;
        }
      });
      for (var z = G.zaps.length - 1; z >= 0; z--) { G.zaps[z].life -= dt; if (G.zaps[z].life <= 0) G.zaps.splice(z, 1); }
      if (G.mode === 'endless' && G.state === 'play') {
        G.wallSpeed = Math.min(330, 95 + G.time * 2.6);
        G.wall += G.wallSpeed * dt;
        if (G.wall < pl.x - G.view.w * 0.9) G.wall = pl.x - G.view.w * 0.9; // the storm never falls too far behind
        ensureEndless(900);
      }
    }
    function updatePlayer(dt) {
      G.time += dt;
      var f = phys(), inp = G.input, ice = world.slippery && pl.onGround, swim = !!f.swim;
      var grav = P.grav * (f.grav || 1), jumpV = P.jump * (f.jump || 1);
      var run = P.run * (f.run || 1) * (pl.boost > 0 ? 1.6 : 1) * (pl.webbed > 0 ? 0.5 : 1), accMul = f.acc || 1;
      var left = inp.left, right = inp.right; if (pl.curse > 0) { left = inp.right; right = inp.left; }
      var want = (right ? 1 : 0) - (left ? 1 : 0);
      if (want) {
        pl.dir = want; var acc = swim ? P.accA : pl.onGround ? (ice ? P.iceAcc : P.accG * accMul) : P.accA * accMul;
        var lim = Math.max(run, Math.abs(pl.vx) - 1200 * dt); // over the cap (after a boost): ease back down
        pl.vx += want * acc * dt; if (Math.abs(pl.vx) > lim) pl.vx = Math.sign(pl.vx) * lim;
      } else if (swim) pl.vx *= (1 - Math.min(1, dt * 3));
      else if (pl.onGround) {
        var fr = (ice ? P.iceFric : P.fric) * dt; pl.vx = Math.abs(pl.vx) <= fr ? 0 : pl.vx - Math.sign(pl.vx) * fr;
      } else pl.vx *= (1 - dt * 1.2);
      if (swim) {
        // swimming: every tap is a stroke upwards, holding jump rises slowly, otherwise you sink
        if (inp.jump && !jumpWas && pl.swimCd <= 0) { pl.vy = Math.min(pl.vy, -380); pl.swimCd = 0.16; pl.squash = -0.4; play('swim'); burst(pl.x + pl.w / 2, pl.y + pl.h, 5, 'rgba(220,250,255,.8)', 60, 0.6, 'bubble', 3); }
        if (inp.jump) pl.vy = Math.max(-300, pl.vy - 760 * dt);
        pl.vy = Math.min(230, pl.vy + 520 * dt);
        pl.swimCd -= dt; jumpWas = inp.jump;
        if (Math.random() < dt * 3) G.particles.push({ x: pl.x + pl.w / 2 + pl.dir * 12, y: pl.y + 6, vx: 0, vy: -40, life: 1.2, max: 1.2, type: 'bubble', size: 2 + Math.random() * 2, color: '#fff' });
      } else {
        // jump (buffer + coyote time + variable height)
        if (inp.jump && !jumpWas) pl.buf = 0.13;
        if (!inp.jump && jumpWas && pl.vy < -260) pl.vy *= 0.5;
        jumpWas = inp.jump;
        pl.buf -= dt; pl.coyote -= dt;
        if (pl.buf > 0 && (pl.onGround || pl.coyote > 0)) { pl.vy = -jumpV * (pl.webbed > 0 ? 0.8 : 1); pl.onGround = false; pl.coyote = 0; pl.buf = 0; pl.mover = null; pl.squash = -0.6; play('jump'); burst(pl.x + pl.w / 2, pl.y + pl.h, 6, 'rgba(255,255,255,.8)', 80, 0.3, 'dust', 4); }
        pl.vy = Math.min(P.maxFall, pl.vy + grav * dt);
      }
      // powers
      pl.fireCd -= dt; pl.msgT -= dt;
      if (inp.fire && pl.fireCd <= 0) fire();
      if (pl.curse > 0) pl.curse -= dt; if (pl.boost > 0) pl.boost -= dt; if (pl.webbed > 0) pl.webbed -= dt;
      // ride moving platform
      if (pl.mover) {
        var m = pl.mover;
        if (pl.x + pl.w > m.x && pl.x < m.x + m.w && Math.abs(pl.y + pl.h - (m.y - m.dy)) < 3) { moveX(m.dx); pl.y = m.y - pl.h; if (pl.vy > 0) pl.vy = 0; }
        else pl.mover = null;
      }
      var wasGround = pl.onGround; pl.onGround = false; pl.onWater = false;
      moveX(pl.vx * dt);
      moveY(pl.vy * dt);
      if (!pl.onGround && pl.mover && pl.vy >= 0) { var mm = pl.mover; if (pl.x + pl.w > mm.x && pl.x < mm.x + mm.w && Math.abs(pl.y + pl.h - mm.y) < 4) { pl.onGround = true; pl.y = mm.y - pl.h; } }
      if (swim && pl.y < T) { pl.y = T; if (pl.vy < 0) pl.vy = 0; } // the sea surface
      if (wasGround && !pl.onGround && pl.vy >= 0) pl.coyote = 0.1;
      if (pl.onGround) pl.phase += Math.abs(pl.vx) * dt * 0.06; else pl.phase = swim ? pl.phase + dt * 8 : 0;
      if (pl.onWater && Math.random() < dt * 30) burst(pl.x + pl.w / 2 - pl.dir * 10, pl.y + pl.h, 1, world.liquid[0], 90, 0.4, 'spark', 3);
      if (pl.boost > 0 && Math.random() < dt * 40) G.particles.push({ x: pl.x + pl.w / 2 - pl.dir * 20, y: pl.y + pl.h - 6, vx: -pl.dir * 120, vy: -20, life: 0.4, max: 0.4, type: 'spark', size: 3, color: '#ffd43b' });
      pl.squash *= Math.pow(0.0001, dt * 0.6); if (Math.abs(pl.squash) < 0.01) pl.squash = 0;
      if (pl.inv > 0) pl.inv -= dt;
      pl.blinkT -= dt; if (pl.blinkT <= 0) { pl.blink = 0.12; pl.blinkT = 2 + Math.random() * 3; } if (pl.blink > 0) pl.blink -= dt;
      if (pl.x < 0) { pl.x = 0; pl.vx = 0; }
      if (G.mode === 'level' && pl.x + pl.w > G.cols * T) pl.x = G.cols * T - pl.w;

      // hazards
      var cx0 = Math.floor((pl.x + 3) / T), cx1 = Math.floor((pl.x + pl.w - 3) / T), ry0 = Math.floor(pl.y / T), ry1 = Math.floor((pl.y + pl.h - 1) / T);
      for (var c = cx0; c <= cx1; c++) for (var r = ry0; r <= ry1; r++) {
        var tt = tile(c, r);
        if (tt === SPIKES && pl.y + pl.h > r * T + T * 0.45) { hurt(c * T + T / 2); if (G.state === 'play') pl.vy = -560 * (swim ? 0.6 : 1); }
        if (tt === LIQUID && pl.y + pl.h > r * T + 14) { burst(pl.x + pl.w / 2, r * T + 12, 16, world.liquid[0], 220, 0.6, 'spark', 4); fallOut(); return; }
      }
      if (pl.y > H + 60) { fallOut(); return; }
      if (G.mode === 'endless' && pl.x + pl.w < G.wall) { pl.hearts = 0; die(false); return; }

      // collectibles
      var pc = { x: pl.x + pl.w / 2, y: pl.y + pl.h / 2 };
      G.coinsList.forEach(function (k) {
        if (k.taken) return;
        var dx = pc.x - k.x, dy = pc.y - k.y, d2 = dx * dx + dy * dy;
        if (pl.magnet && d2 < 160 * 160) { var d = Math.sqrt(d2) || 1; k.x += dx / d * Math.min(d, 520 * dt); k.y += dy / d * Math.min(d, 520 * dt); }
        if (d2 < 24 * 24) { k.taken = true; G.coins++; if (G.mode === 'endless') G.score += 5; play('coin'); burst(k.x, k.y, 6, '#ffe066', 120, 0.4, 'spark', 2.5); }
      });
      G.cloverList.forEach(function (k) {
        if (k.taken) return; var dx = pc.x - k.x, dy = pc.y - k.y;
        if (dx * dx + dy * dy < 28 * 28) { k.taken = true; G.clovers[k.i] = true; play('clover'); burst(k.x, k.y, 24, '#ffe066', 220, 0.8, 'spark', 3); text(k.x, k.y - 20, 'Golden clover!', '#ffe066'); }
      });
      G.checkpoints.forEach(function (cp) { if (!cp.on && pc.x > cp.x - 6) { cp.on = true; play('checkpoint'); burst(cp.x, cp.y - 60, 16, '#51cf66', 160, 0.6, 'spark', 3); text(cp.x, cp.y - 80, 'Checkpoint', '#b2f2bb'); } });
      // themed items
      for (var ii = 0; ii < G.items.length; ii++) {
        var it = G.items[ii];
        if (it.type === 'tele') { if (pc.x > it.x - 16 && pc.x < it.x + 16 && pl.y + pl.h > it.y - 30 && pl.y < it.y) { teleport(it.zone); return; } }
        else if (it.type === 'seal') {
          if (it.cd <= 0 && pl.vy >= 0 && pc.x > it.x - 22 && pc.x < it.x + 22 && pl.y + pl.h > it.y - 16 && pl.y + pl.h <= it.y + 2) useSeal(it);
        } else if (it.type === 'boost') {
          if (pl.onGround && pc.x > it.x - 20 && pc.x < it.x + 20 && Math.abs(pl.y + pl.h - it.y) < 4) { if (pl.boost < 0.9) { play('boost'); text(it.x, it.y - 50, 'BOOST!', '#ffd43b'); } pl.boost = 1.3; pl.vx = Math.max(Math.abs(pl.vx), P.run * (f.run || 1) * 1.6) * (pl.dir || 1); }
        } else if (!it.taken && (it.type === 'curse' || it.type === 'token')) {
          var ddx = pc.x - it.x, ddy = pc.y - it.y;
          if (ddx * ddx + ddy * ddy < 24 * 24) {
            it.taken = true;
            if (it.type === 'curse') { pl.curse = 4.5; play('curse'); ring(it.x, it.y, 30, '#b04cff'); text(it.x, it.y - 24, 'Cursed! Controls reversed', '#e5b3ff'); }
            else { play('power'); ring(it.x, it.y, 30, '#ffd43b');
              if (world.power === 'hero') { pl.heroPower = (pl.heroPower + 1) % 3; var pk = POWER[HERO_POWERS[pl.heroPower]]; text(it.x, it.y - 24, pk.e + ' ' + pk.name + '!', '#ffe066'); }
              else { pl.ammo = Math.min(9, pl.ammo + 3); text(it.x, it.y - 24, '+3', '#ffe066'); } }
          }
        }
      }
      // traps
      var box = { x: pl.x + 2, y: pl.y + 2, w: pl.w - 4, h: pl.h - 2 };
      G.traps.forEach(function (tr) {
        if (tr.type === 'laser' && tr.on && overlap(box, { x: tr.x - 5, y: tr.y - 3 * T + 6, w: 10, h: 3 * T - 8 })) hurt(tr.x);
        if (tr.type === 'dropper' && tr.state === 'fall' && overlap(box, { x: tr.x - 14, y: tr.y, w: 28, h: 22 })) hurt(tr.x);
      });
      if (G.goal && pl.x + pl.w > G.goal.x + 30 && pl.y + pl.h > G.goal.y - G.goal.h) win();

      // enemies
      G.enemies.forEach(function (e) {
        if (!e.alive || e.friendly) return;
        if (e.type === 'tornado') {
          var dx = pc.x - e.x;
          if (Math.abs(dx) < 62 && pl.y + pl.h > e.y - 130 && pl.y < e.y) {
            pl.vx -= Math.sign(dx) * 650 * dt; pl.vy = Math.max(-430, pl.vy - (swim ? 1100 : 2700) * dt); pl.onGround = false;
            if (Math.abs(dx) < 13) { e.core += dt; if (e.core > 0.25) { e.core = 0; hurt(e.x); } } else e.core = 0;
          }
          return;
        }
        var eb = ebox(e); if (!eb || !overlap(box, eb)) return;
        if (e.trapped > 0) { if (pl.vy > 0 && pl.y + pl.h - eb.y < 18) { killEnemy(e); pl.vy = -P.stomp; } return; }
        var stompable = e.type === 'walker' || e.type === 'flyer' || e.type === 'shooter' || e.type === 'ambusher' || (e.type === 'charger' && world.stompCharger);
        if (stompable && pl.vy > 0 && pl.y + pl.h - eb.y < 18) { killEnemy(e); pl.vy = -(G.input.jump ? 820 : P.stomp) * (swim ? 0.6 : 1); pl.squash = -0.5; }
        else hurt(e.x);
      });
      if (G.mode === 'endless') {
        var d = Math.max(0, Math.floor((pl.x - startX) / T));
        if (d > G.distance) { G.score += (d - G.distance); G.distance = d; }
      }
    }
    function useSeal(it) {
      it.cd = 0.6; it.glow = 1; pl.vy = -1150 * Math.sqrt(phys().grav || 1); pl.onGround = false; pl.mover = null; pl.squash = -0.8; play('seal');
      ring(it.x, it.y - 6, 40, world.seal === 'banish' ? '#ff6b9a' : '#ffe066');
      if (world.seal === 'qi') { pl.ammo = Math.min(9, pl.ammo + 5); text(it.x, it.y - 60, '+5 Qi', '#fff3bf'); }
      else if (world.seal === 'banish') {
        var n = 0; G.enemies.forEach(function (e) { if (e.alive && !e.friendly && e.type !== 'tornado' && Math.abs(e.x - it.x) < 7 * T && Math.abs(e.y - it.y) < 6 * T) { e.hidden = false; killEnemy(e); n++; } });
        ring(it.x, it.y - 20, 7 * T, '#ff9ec4'); pl.inv = Math.max(pl.inv, 0.8); pl.curse = 0; pl.ammo = Math.min(9, pl.ammo + 3);
        text(it.x, it.y - 60, n ? 'Sealed ' + n + ' demon' + (n > 1 ? 's' : '') + '!' : 'Seal of banishing', '#ffd6e7');
      }
    }
    function updateParticles(dt) {
      for (var i = G.particles.length - 1; i >= 0; i--) {
        var p = G.particles[i]; p.life -= dt;
        if (p.life <= 0) { G.particles.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.type === 'confetti') { p.vy = Math.min(p.vy + 200 * dt, 120); p.vx *= 0.99; p.rot += dt * 6; }
        else if (p.type === 'coin') p.vy += 1600 * dt;
        else if (p.type === 'bubble') { p.vy = Math.max(-90, p.vy - 60 * dt); p.x += Math.sin(p.life * 8) * 0.4; }
        else if (p.type === 'leaf') { p.vy = Math.min(p.vy + 200 * dt, 60); p.vx *= 0.97; p.rot += dt * 4; }
        else if (p.type !== 'text' && p.type !== 'ring') { p.vy += (p.type === 'dust' ? 100 : 600) * dt; p.vx *= 0.98; p.rot = (p.rot || 0) + dt * 5; }
      }
    }
    function finish() {
      var st = G.state; G.state = st === 'won' ? 'done' : 'over';
      var res = { result: st === 'won' ? 'win' : 'fail', coins: G.coins, clovers: G.clovers.filter(Boolean).length, cloverMask: G.clovers.slice(), timeMs: Math.round(G.time * 1000),
        distance: G.distance, score: G.score, duration: Math.max(1, Math.round(G.time)), hearts: pl.hearts };
      if (opts.onEnd) opts.onEnd(res);
    }

    // ---------- render ----------
    function draw() {
      var c = ctx, s = G.scale * G.dpr, t = G.t;
      R.drawBackground(G.cam.x, G.cam.y - (H - G.view.h), t);
      var sx = 0, sy = 0; if (G.shake > 0) { sx = (Math.random() - 0.5) * 8 * G.shake; sy = (Math.random() - 0.5) * 8 * G.shake; }
      c.setTransform(s, 0, 0, s, Math.round((-G.cam.x + sx) * s), Math.round((-G.cam.y + sy) * s));
      var c0 = Math.max(0, Math.floor(G.cam.x / T) - 1), c1 = Math.ceil((G.cam.x + G.view.w) / T) + 1;
      var x0 = G.cam.x - 100, x1 = G.cam.x + G.view.w + 100;
      G.decor.forEach(function (d) { if (d.x > x0 && d.x < x1) RD.drawDecor(c, d.kind, d.x, d.y, d.w || world, t, d.v); });
      G.checkpoints.forEach(function (cp) { if (cp.x > x0 && cp.x < x1) RD.drawCheckpoint(c, cp.x, cp.y, cp.on, t); });
      if (G.goal && G.goal.x > x0 - 200 && G.goal.x < x1) RD.drawGoal(c, G.goal.x, G.goal.y, world, t, G.state === 'won' || G.state === 'done');
      G.items.forEach(function (it) { if (it.x > x0 && it.x < x1 && (it.type === 'tele' || it.type === 'seal' || it.type === 'boost')) RD.drawItem(c, it, t, world); });
      // tiles
      for (var r = 0; r < ROWS; r++) {
        var row = G.grid[r]; if (!row) continue;
        for (var col = c0; col <= c1 && col < G.cols; col++) {
          var v = row[col]; if (!v) continue;
          var x = col * T, y = r * T, img = null;
          if (v === GROUND) {
            var above = r > 0 ? G.grid[r - 1][col] : EMPTY;
            if (above === GROUND) img = R.tileSprite('soil', (col * 7 + r * 13) % 4);
            else img = R.tileSprite('top', (col * 7 + r * 13) % 4, row[col - 1] !== GROUND, row[col + 1] !== GROUND);
          } else if (v === PLAT) img = R.tileSprite('plat');
          else if (v === CRUMBLE) { img = R.tileSprite('crumble'); var cr = G.crumbles[col + ',' + r]; if (cr && cr.state === 'shake') x += Math.sin(t * 80) * 2; }
          else if (v === BONUS || v === USED) { img = R.tileSprite(v === BONUS ? 'bonus' : 'used'); var b = G.bumps[col + ',' + r]; if (b) y -= Math.sin(b / 0.2 * Math.PI) * 8; if (v === BONUS) y += Math.sin(t * 3 + col) * 1.2; }
          else if (v === SPIKES) img = R.tileSprite('spikes');
          else if (v === LIQUID) { R.drawLiquid(x, y, r === 0 || G.grid[r - 1][col] !== LIQUID, t); continue; }
          if (img) c.drawImage(img, x, y, T + 0.3, T + 0.3);
        }
      }
      // movers + springs
      G.movers.forEach(function (m) { // dashed track showing where the platform travels
        var ax = m.x0 + m.w / 2, ay = m.y0 + 8, bx = m.type === 'h' ? ax + m.range : ax, by = m.type === 'v' ? ay - m.range : ay;
        if (Math.max(ax, bx) < x0 || Math.min(ax, bx) > x1) return;
        c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; c.setLineDash([6, 7]); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); c.setLineDash([]);
        c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(ax, ay, 4, 0, 6.3); c.arc(bx, by, 4, 0, 6.3); c.fill();
      });
      G.movers.forEach(function (m) {
        if (m.x > x1 || m.x + m.w < x0) return;
        if ((world.boats || world.logs) && RD.drawMover) { RD.drawMover(c, m, world, t); return; }
        for (var i = 0; i < 3; i++) c.drawImage(R.tileSprite('plat'), m.x + i * T, m.y, T + 0.3, T); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(m.x + m.w / 2, m.y + 8, 2.5, 0, 6.3); c.fill();
      });
      G.springs.forEach(function (sp) { if (sp.x > x0 && sp.x < x1) RD.drawSpring(c, sp.x, sp.y, sp.comp); });
      G.traps.forEach(function (tr) { if (tr.x > x0 && tr.x < x1) RD.drawTrap(c, tr, t, world); });
      // items
      G.coinsList.forEach(function (k) { if (!k.taken && k.x > x0 && k.x < x1) RD.drawCoin(c, k.x, k.y + Math.sin(t * 2.5 + k.x * 0.05) * 2, t); });
      G.cloverList.forEach(function (k) { if (!k.taken && k.x > x0 && k.x < x1) RD.drawClover(c, k.x, k.y, t); });
      G.items.forEach(function (it) { if (!it.taken && it.x > x0 && it.x < x1 && (it.type === 'curse' || it.type === 'token')) RD.drawItem(c, it, t, world); });
      // enemies
      var tornados = [];
      G.enemies.forEach(function (e) {
        if (e.x < x0 || e.x > x1) return;
        if (!e.alive && e.deadT <= 0) return;
        if (e.type === 'tornado') { tornados.push(e); return; }
        c.save(); if (!e.alive) { c.globalAlpha = Math.max(0, e.deadT / 0.5); if (e.caught) { c.translate(e.x, e.y - 12); c.scale(Math.max(0.05, e.deadT / 0.6), Math.max(0.05, e.deadT / 0.6)); c.translate(-e.x, -(e.y - 12)); } }
        if (e.type === 'walker') RD.drawWalker(c, e.kind, e.x, e.y, e.dir, t, !e.alive && !e.caught);
        else if (e.type === 'spiky') RD.drawSpiky(c, e.kind, e.x, e.y, e.dir, t);
        else if (e.type === 'flyer') RD.drawFlyer(c, e.kind, e.x, e.y, e.dir, t, !e.alive && !e.caught);
        else if (e.type === 'leaper' && e.wait <= 0) RD.drawLeaper(c, e.kind, e.x, e.y, e.vy, t);
        else if (e.type === 'charger') RD.drawCharger(c, e.kind, e.x, e.y, e.dir, t, !e.alive);
        else if (e.type === 'shooter') RD.drawShooter(c, e.kind, e.x, e.y, e.dir, t, e.charge);
        else if (e.type === 'ambusher') RD.drawAmbusher(c, e.kind, e.x, e.y, e.dir, t, e.hidden, e.air);
        else if (e.type === 'critter') RD.drawCritter(c, e.variant, e.x, e.y, e.dir, t + e.hop, false);
        if (e.trapped > 0) RD.drawWebbed(c, e.x, e.y - 14, t);
        c.restore();
      });
      // player
      var flash = pl.inv > 0 && Math.floor(pl.inv * 12) % 2 === 0, f = phys();
      c.save();
      if (pl.dead) { c.translate(pl.x + pl.w / 2, pl.y + pl.h / 2); c.rotate(pl.spin); c.translate(-(pl.x + pl.w / 2), -(pl.y + pl.h / 2)); }
      if (G.state === 'won' || G.state === 'done') c.globalAlpha = Math.max(0, Math.min(1, (G.goal.x + 62 - (pl.x + pl.w / 2)) / 26));
      if (c.globalAlpha > 0) {
        var so = { dir: pl.dir, t: t, phase: pl.phase, air: !pl.onGround && G.state === 'play', squash: pl.squash, wool: opts.wool, hat: opts.hat, blink: pl.blink > 0 || pl.dead, flash: flash, shield: pl.shield, scale: 0.95, noShadow: !pl.onGround };
        if (f.car) RD.drawKart(c, pl.x + pl.w / 2, pl.y + pl.h, so, pl.boost > 0);
        else { if (f.swim) so.swim = true; if (world.theme === 'ninja') so.mask = 'ninja'; if (world.theme === 'hero') so.cape = true; if (world.theme === 'cultivation') so.robe = true; if (world.theme === 'space') so.helmet = true; RD.drawSheep(c, pl.x + pl.w / 2, pl.y + pl.h, so); }
        if (pl.curse > 0) RD.drawAura(c, pl.x + pl.w / 2, pl.y + pl.h / 2, t, '#b04cff');
        if (pl.webbed > 0) RD.drawWebbed(c, pl.x + pl.w / 2, pl.y + pl.h / 2, t);
      }
      c.restore();
      if (pl.magnet && G.state === 'play') { c.strokeStyle = 'rgba(255,90,90,' + (0.15 + 0.1 * Math.sin(t * 6)) + ')'; c.lineWidth = 2; c.setLineDash([6, 8]); c.beginPath(); c.arc(pl.x + pl.w / 2, pl.y + pl.h / 2, 60 + Math.sin(t * 4) * 6, 0, 6.3); c.stroke(); c.setLineDash([]); }
      G.team.forEach(function (m) { RD.drawCritter(c, m.variant, m.x, m.y + 11, m.dir, t, true); });
      tornados.forEach(function (e) { RD.drawTornado(c, e.kind, e.x, e.y, t); });
      G.shots.forEach(function (sh) { RD.drawShot(c, sh, t, true); });
      G.eshots.forEach(function (sh) { RD.drawShot(c, sh, t, false); });
      G.zaps.forEach(function (z) { RD.drawZap(c, z, t); });
      // particles
      G.particles.forEach(function (p) {
        var a = Math.max(0, p.life / p.max);
        if (p.type === 'text') { c.globalAlpha = Math.min(1, a * 2); c.font = '900 15px "Baloo 2", system-ui, sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.45)'; c.strokeText(p.text, p.x, p.y); c.fillStyle = p.color; c.fillText(p.text, p.x, p.y); }
        else if (p.type === 'coin') { c.globalAlpha = a; RD.drawCoin(c, p.x, p.y, t * 3); }
        else if (p.type === 'confetti' || p.type === 'debris') { c.globalAlpha = Math.min(1, a * 2); c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.color; c.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2 + (p.type === 'debris' ? p.size / 2 : 0)); c.restore(); }
        else if (p.type === 'wool') { c.globalAlpha = a; c.fillStyle = '#fff'; c.beginPath(); c.arc(p.x, p.y, p.size * a + 1, 0, 6.3); c.fill(); }
        else if (p.type === 'ring') { c.globalAlpha = a; c.strokeStyle = p.color; c.lineWidth = 4 * a + 1; c.beginPath(); c.arc(p.x, p.y, p.size * (1.2 - a * 0.7), 0, 6.3); c.stroke(); }
        else if (p.type === 'bubble') { c.globalAlpha = Math.min(1, a * 1.5) * 0.8; c.strokeStyle = 'rgba(230,250,255,.9)'; c.lineWidth = 1.2; c.beginPath(); c.arc(p.x, p.y, p.size, 0, 6.3); c.stroke(); }
        else if (p.type === 'leaf') { c.globalAlpha = a; c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.color; c.beginPath(); c.ellipse(0, 0, p.size, p.size * 0.4, 0, 0, 6.3); c.fill(); c.restore(); }
        else { c.globalAlpha = a; c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, p.size * (p.type === 'dust' ? (1.5 - a) * 1.6 : a), 0, 6.3); c.fill(); }
      });
      c.globalAlpha = 1;
      // the storm (endless)
      if (G.mode === 'endless') {
        var wx = G.wall, g = c.createLinearGradient(wx - 200, 0, wx + 120, 0);
        g.addColorStop(0, 'rgba(25,15,45,.95)'); g.addColorStop(0.6, 'rgba(40,25,70,.85)'); g.addColorStop(1, 'rgba(40,25,70,0)');
        c.fillStyle = g; c.fillRect(wx - 2000, G.cam.y - 50, 2120, G.view.h + 100);
        c.fillStyle = 'rgba(255,255,255,.08)'; for (var i = 0; i < 8; i++) { c.beginPath(); c.arc(wx + 30 + Math.sin(t * 3 + i) * 20, G.cam.y + i * G.view.h / 8 + 20, 30 + Math.sin(t * 2 + i * 3) * 10, 0, 6.3); c.fill(); }
        if (Math.sin(t * 7) > 0.985) { c.fillStyle = 'rgba(230,220,255,.25)'; c.fillRect(G.cam.x, G.cam.y, G.view.w, G.view.h); }
      }
      R.drawWeather(1 / 60, t);
      if (G.flash > 0) { c.setTransform(G.dpr, 0, 0, G.dpr, 0, 0); c.fillStyle = 'rgba(200,245,255,' + Math.min(0.85, G.flash) + ')'; c.fillRect(0, 0, canvas.width, canvas.height); }
    }

    // ---------- loop ----------
    function frame(ts) {
      G.raf = requestAnimationFrame(frame);
      var dt = G.lastTs ? Math.min(0.05, (ts - G.lastTs) / 1000) : 0; G.lastTs = ts;
      if (!G.paused && G.state !== 'ready') { G.acc += dt; while (G.acc >= STEP) { step(STEP); G.acc -= STEP; } }
      else if (G.state === 'ready') { G.t += dt; updateParticles(dt); }
      draw();
      G.hudT -= dt; if (G.hudT <= 0 && opts.onHud) { G.hudT = 0.1; opts.onHud(hud()); }
    }
    function hud() {
      var pk = powerKind(), def = pk && POWER[pk];
      return { hearts: pl.hearts, maxHearts: pl.maxHearts, coins: G.coins, clovers: G.clovers, time: G.time, distance: G.distance, score: G.score, shield: pl.shield, magnet: pl.magnet,
        wallGap: G.mode === 'endless' ? Math.max(0, (pl.x - G.wall) / T) : 0,
        power: def ? { kind: pk, e: def.e, name: def.name, ammo: def.ammo ? pl.ammo : -1 } : null,
        cursed: pl.curse > 0, boost: pl.boost > 0, zone: level && level.zones ? level.zones[G.zone].world.zone : null, team: G.team.length };
    }

    var onResize = function () { resize(); };
    window.addEventListener('resize', onResize);
    init();
    G.raf = requestAnimationFrame(frame);

    return {
      input: G.input, world: function () { return world; }, level: function () { return level; },
      start: function () { if (G.state === 'ready') { G.state = 'play'; if (AU) AU.startMusic(); } },
      pause: function () { G.paused = true; if (AU) AU.stopMusic(); }, resume: function () { G.paused = false; G.lastTs = 0; if (G.state === 'play' && AU) AU.startMusic(); },
      isPaused: function () { return G.paused; }, state: function () { return G.state; },
      revive: function () { // continue after failing (rewarded ad / coins / item)
        G.revives++; pl.dead = false; pl.spin = 0; pl.hearts = Math.max(1, Math.min(pl.maxHearts, 2)); pl.inv = 2.2;
        if (G.mode === 'endless') { G.wall = Math.min(G.wall, pl.x) - T * 8; safeSpot(); G.wall = pl.x - T * 9; } else respawn();
        G.state = 'play'; G.paused = false; G.lastTs = 0; if (AU) AU.startMusic();
      },
      hud: hud, resize: onResize,
      /** Advance the simulation synchronously (used by tests / tooling). */
      advance: function (sec, inputFn, noDraw) { var n = Math.round(sec / STEP); for (var i = 0; i < n; i++) { if (inputFn) inputFn(G.t, G.input, pl); step(STEP); } if (!noDraw) draw(); return { x: pl.x, y: pl.y, state: G.state, coins: G.coins, hearts: pl.hearts, clovers: G.clovers.filter(Boolean).length, inv: pl.inv, zone: G.zone, team: G.team.length }; },
      /** Save / restore the whole simulation (level mode; used by the solver test bot). */
      snapshot: function () {
        var keys = ['grid', 'coinsList', 'cloverList', 'enemies', 'springs', 'movers', 'checkpoints', 'crumbles', 'bumps', 'cam', 'clovers', 'input', 'shots', 'eshots', 'items', 'traps', 'team', 'zoneSpawn'];
        var o = { scal: [G.t, G.time, G.coins, G.score, G.distance, G.state, G.wall, G.wallSpeed, G.endT, G.shake || 0, jumpWas, G.zone, G.flash] };
        keys.forEach(function (k) { o[k] = JSON.stringify(G[k], function (key, v) { return key === 'hit' ? [] : v; }); });
        var p = {}; for (var k in pl) p[k] = k === 'mover' ? G.movers.indexOf(pl.mover) : pl[k];
        o.pl = JSON.stringify(p); return o;
      },
      restore: function (o) {
        var keys = ['grid', 'coinsList', 'cloverList', 'enemies', 'springs', 'movers', 'checkpoints', 'crumbles', 'bumps', 'cam', 'clovers', 'shots', 'eshots', 'items', 'traps', 'team', 'zoneSpawn'];
        keys.forEach(function (k) { G[k] = JSON.parse(o[k]); });
        var inp = JSON.parse(o.input); for (var ik in inp) G.input[ik] = inp[ik];
        G.t = o.scal[0]; G.time = o.scal[1]; G.coins = o.scal[2]; G.score = o.scal[3]; G.distance = o.scal[4]; G.state = o.scal[5]; G.wall = o.scal[6]; G.wallSpeed = o.scal[7]; G.endT = o.scal[8]; G.shake = o.scal[9]; jumpWas = o.scal[10]; G.flash = o.scal[12];
        if (level && level.zones && world !== level.zones[o.scal[11]].world) setZone(o.scal[11]); else G.zone = o.scal[11];
        var p = JSON.parse(o.pl); for (var k in p) pl[k] = k === 'mover' ? (p[k] >= 0 ? G.movers[p[k]] : null) : p[k];
        G.particles = []; G.zaps = [];
      },
      destroy: function () { cancelAnimationFrame(G.raf); window.removeEventListener('resize', onResize); if (AU) AU.stopMusic(); }
    };
  }
  window.WoolGame = { create: create, POWER: POWER };
})();
