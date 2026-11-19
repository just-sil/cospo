/* Woolly Run 2 – game engine: physics, entities, camera, level + endless modes. */
(function () {
  'use strict';
  var L = window.WoolLevels, RD = window.WoolRender, AU = window.WoolAudio;
  var T = 40, ROWS = 14, H = ROWS * T, STEP = 1 / 120, VIEW_H = 420, MIN_VIEW_W = 680;
  var P = { run: 300, accG: 2600, accA: 1700, fric: 2800, iceAcc: 900, iceFric: 380, grav: 2200, jump: 830, maxFall: 920, spring: 1260, stomp: 560 };
  var EMPTY = 0, GROUND = 1, PLAT = 2, CRUMBLE = 3, BONUS = 4, USED = 5, SPIKES = 6, LIQUID = 7;
  var CODE = { '#': GROUND, '=': PLAT, 'B': CRUMBLE, '?': BONUS, '^': SPIKES, '~': LIQUID };
  function solid(c) { return c === GROUND || c === CRUMBLE || c === BONUS || c === USED; }
  function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
  function play(n) { if (AU) AU.play(n); }

  function create(canvas, opts) {
    var ctx = canvas.getContext('2d'), R = RD.create(ctx);
    var G = {
      mode: opts.mode || 'level', levelN: opts.level || 1, input: { left: false, right: false, jump: false },
      state: 'ready', paused: false, t: 0, time: 0, coins: 0, score: 0, distance: 0, clovers: [false, false, false],
      grid: [], cols: 0, coinsList: [], cloverList: [], enemies: [], springs: [], movers: [], checkpoints: [], decor: [], particles: [], crumbles: {}, bumps: {},
      goal: null, cam: { x: 0, y: 0 }, view: { w: 0, h: 0 }, wall: 0, wallSpeed: 0, raf: 0, lastTs: 0, acc: 0, hudT: 0, endT: 0, revives: 0
    };
    var world, level, stream, spawn = { x: 0, y: 0 }, jumpWas = false, startX = 0;
    var pl = { x: 0, y: 0, w: 26, h: 30, vx: 0, vy: 0, onGround: false, coyote: 0, buf: 0, dir: 1, phase: 0, inv: 0, shield: false, magnet: false,
      hearts: 3, maxHearts: 3, squash: 0, mover: null, blink: 0, blinkT: 2, dead: false, spin: 0 };

    // ---------- setup ----------
    function addColumns(rows, offset) {
      var w = rows[0].length, r, c;
      for (r = 0; r < ROWS; r++) { if (!G.grid[r]) G.grid[r] = []; }
      for (c = 0; c < w; c++) {
        var gc = offset + c;
        for (r = 0; r < ROWS; r++) {
          var ch = rows[r][c], x = gc * T, y = r * T;
          G.grid[r][gc] = CODE[ch] || EMPTY;
          switch (ch) {
            case 'o': G.coinsList.push({ x: x + T / 2, y: y + T / 2, taken: false }); break;
            case '*': G.cloverList.push({ x: x + T / 2, y: y + T / 2, taken: false, i: G.cloverList.length }); break;
            case 'w': G.enemies.push({ type: 'walker', kind: world.enemy.walker, x: x + T / 2, y: y + T, dir: -1, speed: 55, alive: true }); break;
            case 'h': G.enemies.push({ type: 'spiky', kind: world.enemy.spiky, x: x + T / 2, y: y + T, dir: -1, speed: 32, alive: true }); break;
            case 'b': G.enemies.push({ type: 'flyer', kind: world.enemy.flyer, x0: x + T / 2, y0: y + T / 2, x: x + T / 2, y: y + T / 2, dir: -1, ph: (gc * 1.7) % 6, alive: true }); break;
            case 'f': G.enemies.push({ type: 'leaper', kind: world.enemy.leaper, x: x + T / 2, y0: y + 20, y: y + 30, vy: 0, wait: 0.6 + (gc % 3) * 0.5, alive: true }); G.grid[r][gc] = LIQUID; break;
            case 's': G.springs.push({ x: x, y: y, comp: 0 }); break;
            case 'M': G.movers.push({ type: 'h', x0: x, y0: y, x: x, y: y, w: 3 * T, h: 16, range: 4 * T, ph: 0, dx: 0, dy: 0 }); break;
            case 'V': G.movers.push({ type: 'v', x0: x, y0: y, x: x, y: y, w: 3 * T, h: 16, range: 4 * T, ph: 0, dx: 0, dy: 0 }); break;
            case 'C': G.checkpoints.push({ x: x + T / 2, y: y + T, on: false }); break;
            case 'G': G.goal = { x: x - 20, y: y + T, w: 80, h: 110 }; break;
            case 'P': spawn = { x: x + T / 2, y: y + T }; break;
          }
        }
      }
      G.cols = offset + w;
      // decor on exposed ground
      for (c = offset; c < G.cols; c++) for (r = 1; r < ROWS; r++) {
        if (G.grid[r][c] === GROUND && G.grid[r - 1][c] === EMPTY && RD.hash(c, r) < 0.33) {
          G.decor.push({ kind: world.decor[Math.floor(RD.hash(r, c * 3) * world.decor.length)], x: c * T + T / 2 + (RD.hash(c * 5, r) - 0.5) * 16, y: r * T, v: RD.hash(c, r * 7) });
        }
      }
    }

    function init() {
      if (G.mode === 'endless') {
        world = L.WORLDS[opts.world != null ? opts.world : Math.floor(Math.random() * L.WORLDS.length)];
        stream = L.endlessStream(opts.seed || (Date.now() & 0xffffff));
        addColumns(stream.first(), 0);
        ensureEndless(1600);
      } else {
        level = L.buildLevel(G.levelN); world = level.world;
        var rows = level.grid.map(function (r) { return r.join(''); });
        addColumns(rows, 0);
      }
      R.setWorld(world);
      var items = opts.items || {};
      pl.maxHearts = (G.mode === 'endless' ? 2 : 3) + (items.heart ? 1 : 0);
      pl.hearts = pl.maxHearts; pl.shield = !!items.shield; pl.magnet = !!items.magnet;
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
      // follow the height of the last surface stood on (not every jump), so the ground stays in view
      var y = Math.min((pl.groundY || H) - G.view.h * 0.6, H - G.view.h);
      if (pl.y - 50 < y) y = pl.y - 50;                                         // springs / high jumps
      if (pl.y + pl.h + 30 > y + G.view.h) y = pl.y + pl.h + 30 - G.view.h;     // falling
      return Math.max(0, Math.min(y, H - G.view.h));
    }

    // ---------- particles ----------
    function burst(x, y, n, color, speed, life, type, size) {
      for (var i = 0; i < n; i++) { var a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.6); G.particles.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - speed * 0.3, life: life, max: life, color: color, type: type || 'spark', size: size || 3, rot: Math.random() * 6 }); }
    }
    function text(x, y, s, color) { G.particles.push({ x: x, y: y, vx: 0, vy: -60, life: 0.9, max: 0.9, type: 'text', text: s, color: color || '#fff' }); }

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
        for (var i = 0; i < G.movers.length; i++) { var m = G.movers[i]; if (prevBottom <= m.y + 1 && pl.y + pl.h >= m.y && pl.x + pl.w > m.x && pl.x < m.x + m.w) { land(m.y); pl.mover = m; return; } }
        for (var s = 0; s < G.springs.length; s++) { var sp = G.springs[s], top = sp.y + T - 18; if (prevBottom <= top + 6 && pl.y + pl.h >= top && pl.x + pl.w > sp.x + 4 && pl.x < sp.x + T - 4) { pl.y = top - pl.h; pl.vy = -P.spring; sp.comp = 1; pl.squash = -0.8; play('spring'); burst(sp.x + T / 2, top, 8, '#fff', 120, 0.4, 'dust', 4); return; } }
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
      G.enemies.forEach(function (e) { if (e.alive && e.type !== 'flyer' && Math.abs(e.x - (c * T + T / 2)) < T * 0.8 && Math.abs(e.y - r * T) < 4) killEnemy(e); });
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
      var cp = null; G.checkpoints.forEach(function (c) { if (c.on) cp = c; });
      placePlayer(cp ? cp.x : spawn.x, cp ? cp.y : spawn.y);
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
    function killEnemy(e) { e.alive = false; e.deadT = 0.5; play('stomp'); burst(e.x, e.y - 10, 10, '#fff', 160, 0.5, 'dust', 4); if (G.mode === 'endless') { G.score += 25; text(e.x, e.y - 30, '+25', '#fff'); } }

    // ---------- step ----------
    function step(dt) {
      G.t += dt;
      if (G.state === 'play' || G.state === 'won' || G.state === 'dying') updateWorld(dt);
      if (G.state === 'play') updatePlayer(dt);
      else if (G.state === 'dying') { pl.vy += P.grav * dt; pl.y += pl.vy * dt; pl.spin += dt * 10; }
      else if (G.state === 'won') { pl.vx = 120; pl.dir = 1; pl.vy = Math.min(P.maxFall, pl.vy + P.grav * dt); pl.onGround = false; moveX(pl.vx * dt); moveY(pl.vy * dt); if (pl.onGround) pl.phase += dt * 14; }
      if (G.state === 'dying' || G.state === 'won') { G.endT -= dt; if (G.endT <= 0) finish(); }
      updateParticles(dt);
      G.cam.x += (targetCamX() - G.cam.x) * Math.min(1, dt * 8);
      G.cam.y += (targetCamY() - G.cam.y) * Math.min(1, dt * 5);
      if (G.shake > 0) G.shake -= dt;
    }
    function updateWorld(dt) {
      var t = G.t;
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
        if (e.type === 'walker' || e.type === 'spiky') {
          var nx = e.x + e.dir * e.speed * dt, front = nx + e.dir * 14, c = Math.floor(front / T), r = Math.floor((e.y - 4) / T);
          var below = tile(c, Math.floor((e.y + 2) / T));
          if (solid(tile(c, r)) || !(solid(below) || below === PLAT) || front < 0) e.dir *= -1; else e.x = nx;
        } else if (e.type === 'flyer') {
          var px = e.x; e.x = e.x0 + Math.sin(t * 0.8 + e.ph) * 70; e.y = e.y0 + Math.sin(t * 2.4 + e.ph) * 24; e.dir = e.x >= px ? 1 : -1;
        } else if (e.type === 'leaper') {
          if (e.wait > 0) { e.wait -= dt; e.y = e.y0 + 30; if (e.wait <= 0) e.vy = -780; }
          else { e.vy += P.grav * 0.75 * dt; e.y += e.vy * dt; if (e.vy > 0 && e.y > e.y0 + 30) { e.wait = 1.4; burst(e.x, e.y0, 6, world.liquid[0], 120, 0.5, 'spark', 3); } }
        }
      });
      if (G.mode === 'endless' && G.state === 'play') {
        G.wallSpeed = Math.min(330, 95 + G.time * 2.6);
        G.wall += G.wallSpeed * dt;
        if (G.wall < pl.x - G.view.w * 0.9) G.wall = pl.x - G.view.w * 0.9; // the storm never falls too far behind
        ensureEndless(900);
      }
    }
    function updatePlayer(dt) {
      G.time += dt;
      var inp = G.input, ice = world.slippery && pl.onGround;
      var want = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      if (want) {
        pl.dir = want; var acc = pl.onGround ? (ice ? P.iceAcc : P.accG) : P.accA;
        pl.vx += want * acc * dt; if (Math.abs(pl.vx) > P.run) pl.vx = Math.sign(pl.vx) * P.run;
      } else if (pl.onGround) {
        var f = (ice ? P.iceFric : P.fric) * dt; pl.vx = Math.abs(pl.vx) <= f ? 0 : pl.vx - Math.sign(pl.vx) * f;
      } else pl.vx *= (1 - dt * 1.2);
      // jump (buffer + coyote time + variable height)
      if (inp.jump && !jumpWas) pl.buf = 0.13;
      if (!inp.jump && jumpWas && pl.vy < -260) pl.vy *= 0.5;
      jumpWas = inp.jump;
      pl.buf -= dt; pl.coyote -= dt;
      if (pl.buf > 0 && (pl.onGround || pl.coyote > 0)) { pl.vy = -P.jump; pl.onGround = false; pl.coyote = 0; pl.buf = 0; pl.mover = null; pl.squash = -0.6; play('jump'); burst(pl.x + pl.w / 2, pl.y + pl.h, 6, 'rgba(255,255,255,.8)', 80, 0.3, 'dust', 4); }
      pl.vy = Math.min(P.maxFall, pl.vy + P.grav * dt);
      // ride moving platform
      if (pl.mover) {
        var m = pl.mover;
        if (pl.x + pl.w > m.x && pl.x < m.x + m.w && Math.abs(pl.y + pl.h - (m.y - m.dy)) < 3) { moveX(m.dx); pl.y = m.y - pl.h; if (pl.vy > 0) pl.vy = 0; }
        else pl.mover = null;
      }
      var wasGround = pl.onGround; pl.onGround = false;
      moveX(pl.vx * dt);
      moveY(pl.vy * dt);
      if (!pl.onGround && pl.mover && pl.vy >= 0) { var mm = pl.mover; if (pl.x + pl.w > mm.x && pl.x < mm.x + mm.w && Math.abs(pl.y + pl.h - mm.y) < 4) { pl.onGround = true; pl.y = mm.y - pl.h; } }
      if (wasGround && !pl.onGround && pl.vy >= 0) pl.coyote = 0.1;
      if (pl.onGround) pl.phase += Math.abs(pl.vx) * dt * 0.06; else pl.phase = 0;
      pl.squash *= Math.pow(0.0001, dt * 0.6); if (Math.abs(pl.squash) < 0.01) pl.squash = 0;
      if (pl.inv > 0) pl.inv -= dt;
      pl.blinkT -= dt; if (pl.blinkT <= 0) { pl.blink = 0.12; pl.blinkT = 2 + Math.random() * 3; } if (pl.blink > 0) pl.blink -= dt;
      if (pl.x < 0) { pl.x = 0; pl.vx = 0; }
      if (G.mode === 'level' && pl.x + pl.w > G.cols * T) pl.x = G.cols * T - pl.w;

      // hazards
      var cx0 = Math.floor((pl.x + 3) / T), cx1 = Math.floor((pl.x + pl.w - 3) / T), ry0 = Math.floor(pl.y / T), ry1 = Math.floor((pl.y + pl.h - 1) / T);
      for (var c = cx0; c <= cx1; c++) for (var r = ry0; r <= ry1; r++) {
        var tt = tile(c, r);
        if (tt === SPIKES && pl.y + pl.h > r * T + T * 0.45) { hurt(c * T + T / 2); if (G.state === 'play') pl.vy = -560; }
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
      if (G.goal && pl.x + pl.w > G.goal.x + 30 && pl.y + pl.h > G.goal.y - G.goal.h) win();

      // enemies
      var box = { x: pl.x + 2, y: pl.y + 2, w: pl.w - 4, h: pl.h - 2 };
      G.enemies.forEach(function (e) {
        if (!e.alive) return;
        var eb = e.type === 'flyer' ? { x: e.x - 13, y: e.y - 10, w: 26, h: 20 } : e.type === 'leaper' ? { x: e.x - 11, y: e.y - 11, w: 22, h: 22 } : { x: e.x - 14, y: e.y - (e.type === 'spiky' ? 22 : 26), w: 28, h: e.type === 'spiky' ? 22 : 26 };
        if (!overlap(box, eb)) return;
        var stompable = e.type === 'walker' || e.type === 'flyer';
        if (stompable && pl.vy > 0 && pl.y + pl.h - eb.y < 18) { killEnemy(e); pl.vy = -(G.input.jump ? 820 : P.stomp); pl.squash = -0.5; }
        else hurt(e.x);
      });
      if (G.mode === 'endless') {
        var d = Math.max(0, Math.floor((pl.x - startX) / T));
        if (d > G.distance) { G.score += (d - G.distance); G.distance = d; }
      }
    }
    function updateParticles(dt) {
      for (var i = G.particles.length - 1; i >= 0; i--) {
        var p = G.particles[i]; p.life -= dt;
        if (p.life <= 0) { G.particles.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.type === 'confetti') { p.vy = Math.min(p.vy + 200 * dt, 120); p.vx *= 0.99; p.rot += dt * 6; }
        else if (p.type === 'coin') p.vy += 1600 * dt;
        else if (p.type !== 'text') { p.vy += (p.type === 'dust' ? 100 : 600) * dt; p.vx *= 0.98; p.rot = (p.rot || 0) + dt * 5; }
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
      G.decor.forEach(function (d) { if (d.x > x0 && d.x < x1) RD.drawDecor(c, d.kind, d.x, d.y, world, t, d.v); });
      G.checkpoints.forEach(function (cp) { if (cp.x > x0 && cp.x < x1) RD.drawCheckpoint(c, cp.x, cp.y, cp.on, t); });
      if (G.goal && G.goal.x > x0 - 200 && G.goal.x < x1) RD.drawGoal(c, G.goal.x, G.goal.y, world, t, G.state === 'won' || G.state === 'done');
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
      G.movers.forEach(function (m) { if (m.x > x1 || m.x + m.w < x0) return; for (var i = 0; i < 3; i++) c.drawImage(R.tileSprite('plat'), m.x + i * T, m.y, T + 0.3, T); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(m.x + m.w / 2, m.y + 8, 2.5, 0, 6.3); c.fill(); });
      G.springs.forEach(function (sp) { if (sp.x > x0 && sp.x < x1) RD.drawSpring(c, sp.x, sp.y, sp.comp); });
      // items
      G.coinsList.forEach(function (k) { if (!k.taken && k.x > x0 && k.x < x1) RD.drawCoin(c, k.x, k.y + Math.sin(t * 2.5 + k.x * 0.05) * 2, t); });
      G.cloverList.forEach(function (k) { if (!k.taken && k.x > x0 && k.x < x1) RD.drawClover(c, k.x, k.y, t); });
      // enemies
      G.enemies.forEach(function (e) {
        if (e.x < x0 || e.x > x1) return;
        if (!e.alive && e.deadT <= 0) return;
        c.save(); if (!e.alive) c.globalAlpha = Math.max(0, e.deadT / 0.5);
        if (e.type === 'walker') RD.drawWalker(c, e.kind, e.x, e.y, e.dir, t, !e.alive);
        else if (e.type === 'spiky') RD.drawSpiky(c, e.kind, e.x, e.y, e.dir, t);
        else if (e.type === 'flyer') RD.drawFlyer(c, e.kind, e.x, e.y, e.dir, t, !e.alive);
        else if (e.type === 'leaper' && e.wait <= 0) RD.drawLeaper(c, e.kind, e.x, e.y, e.vy, t);
        c.restore();
      });
      // player
      var flash = pl.inv > 0 && Math.floor(pl.inv * 12) % 2 === 0;
      c.save();
      if (pl.dead) { c.translate(pl.x + pl.w / 2, pl.y + pl.h / 2); c.rotate(pl.spin); c.translate(-(pl.x + pl.w / 2), -(pl.y + pl.h / 2)); }
      if (G.state === 'won' || G.state === 'done') c.globalAlpha = Math.max(0, Math.min(1, (G.goal.x + 62 - (pl.x + pl.w / 2)) / 26));
      if (c.globalAlpha > 0) RD.drawSheep(c, pl.x + pl.w / 2, pl.y + pl.h, { dir: pl.dir, t: t, phase: pl.phase, air: !pl.onGround && G.state === 'play', squash: pl.squash, wool: opts.wool, hat: opts.hat, blink: pl.blink > 0 || pl.dead, flash: flash, shield: pl.shield, scale: 0.95, noShadow: !pl.onGround });
      c.restore();
      if (pl.magnet && G.state === 'play') { c.strokeStyle = 'rgba(255,90,90,' + (0.15 + 0.1 * Math.sin(t * 6)) + ')'; c.lineWidth = 2; c.setLineDash([6, 8]); c.beginPath(); c.arc(pl.x + pl.w / 2, pl.y + pl.h / 2, 60 + Math.sin(t * 4) * 6, 0, 6.3); c.stroke(); c.setLineDash([]); }
      // particles
      G.particles.forEach(function (p) {
        var a = Math.max(0, p.life / p.max);
        if (p.type === 'text') { c.globalAlpha = Math.min(1, a * 2); c.font = '900 15px "Baloo 2", system-ui, sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.45)'; c.strokeText(p.text, p.x, p.y); c.fillStyle = p.color; c.fillText(p.text, p.x, p.y); }
        else if (p.type === 'coin') { c.globalAlpha = a; RD.drawCoin(c, p.x, p.y, t * 3); }
        else if (p.type === 'confetti' || p.type === 'debris') { c.globalAlpha = Math.min(1, a * 2); c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.color; c.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2 + (p.type === 'debris' ? p.size / 2 : 0)); c.restore(); }
        else if (p.type === 'wool') { c.globalAlpha = a; c.fillStyle = '#fff'; c.beginPath(); c.arc(p.x, p.y, p.size * a + 1, 0, 6.3); c.fill(); }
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
    function hud() { return { hearts: pl.hearts, maxHearts: pl.maxHearts, coins: G.coins, clovers: G.clovers, time: G.time, distance: G.distance, score: G.score, shield: pl.shield, magnet: pl.magnet, wallGap: G.mode === 'endless' ? Math.max(0, (pl.x - G.wall) / T) : 0 }; }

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
      advance: function (sec, inputFn, noDraw) { var n = Math.round(sec / STEP); for (var i = 0; i < n; i++) { if (inputFn) inputFn(G.t, G.input, pl); step(STEP); } if (!noDraw) draw(); return { x: pl.x, y: pl.y, state: G.state, coins: G.coins, hearts: pl.hearts, clovers: G.clovers.filter(Boolean).length, inv: pl.inv }; },
      /** Save / restore the whole simulation (level mode; used by the solver test bot). */
      snapshot: function () {
        var keys = ['grid', 'coinsList', 'cloverList', 'enemies', 'springs', 'movers', 'checkpoints', 'crumbles', 'bumps', 'cam', 'clovers', 'input'];
        var o = { scal: [G.t, G.time, G.coins, G.score, G.distance, G.state, G.wall, G.wallSpeed, G.endT, G.shake || 0, jumpWas] };
        keys.forEach(function (k) { o[k] = JSON.stringify(G[k]); });
        var p = {}; for (var k in pl) p[k] = k === 'mover' ? G.movers.indexOf(pl.mover) : pl[k];
        o.pl = JSON.stringify(p); return o;
      },
      restore: function (o) {
        var keys = ['grid', 'coinsList', 'cloverList', 'enemies', 'springs', 'movers', 'checkpoints', 'crumbles', 'bumps', 'cam', 'clovers'];
        keys.forEach(function (k) { G[k] = JSON.parse(o[k]); });
        var inp = JSON.parse(o.input); for (var ik in inp) G.input[ik] = inp[ik];
        G.t = o.scal[0]; G.time = o.scal[1]; G.coins = o.scal[2]; G.score = o.scal[3]; G.distance = o.scal[4]; G.state = o.scal[5]; G.wall = o.scal[6]; G.wallSpeed = o.scal[7]; G.endT = o.scal[8]; G.shake = o.scal[9]; jumpWas = o.scal[10];
        var p = JSON.parse(o.pl); for (var k in p) pl[k] = k === 'mover' ? (p[k] >= 0 ? G.movers[p[k]] : null) : p[k];
        G.particles = [];
      },
      destroy: function () { cancelAnimationFrame(G.raf); window.removeEventListener('resize', onResize); if (AU) AU.stopMusic(); }
    };
  }
  window.WoolGame = { create: create };
})();
