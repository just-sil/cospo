/* Woolly Run 2 – all graphics are drawn procedurally on canvas (no image files).
 * Parallax backgrounds, cached tile sprites, the sheep (with skins and hats), enemies, items and particles. */
(function () {
  'use strict';
  var T = 40, TAU = Math.PI * 2;
  function TA() { return window.WoolThemeArt; } // themed-world art (themes.js), optional

  // ---------- colour helpers ----------
  function hex(h) { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); var n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function shade(h, amt) { var c = hex(h); var f = function (v) { return Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt))); }; return 'rgb(' + f(c[0]) + ',' + f(c[1]) + ',' + f(c[2]) + ')'; }
  function rgba(h, a) { var c = hex(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function hash(x, y) { var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); }
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }

  // ---------- skins ----------
  var WOOL = {
    classic: { fill: '#ffffff', shade: '#dfe3f0', face: '#2d2838' },
    cloud: { fill: '#dff1ff', shade: '#b5d6f2', face: '#2a3550' },
    candy: { fill: '#ffd1e8', shade: '#f5a8cf', face: '#4a2340' },
    mint: { fill: '#d4fbe6', shade: '#a6e8c4', face: '#1f3d33' },
    midnight: { fill: '#3a3550', shade: '#26223a', face: '#12101c' },
    golden: { fill: '#ffe066', shade: '#f2b632', face: '#5a3a10', shine: true },
    rainbow: { fill: '#fff', shade: '#ddd', face: '#2d2838', rainbow: true }
  };

  /** Draw the sheep with its feet at (x, y). o: {dir, t, phase, air, squash, wool, hat, blink, flash, shield, scale} */
  function drawSheep(ctx, x, y, o) {
    o = o || {}; var s = (o.scale || 1), dir = o.dir || 1, t = o.t || 0, w = WOOL[o.wool] || WOOL.classic;
    var sq = o.squash || 0; // >0 squashed (wide), <0 stretched (tall)
    ctx.save(); ctx.translate(x, y); ctx.scale(s * dir * (1 + sq * 0.25), s * (1 - sq * 0.25));
    if (o.flash) ctx.globalAlpha = 0.45;
    var fill = w.fill, sh = w.shade;
    if (w.rainbow) { var hue = (t * 90) % 360; fill = 'hsl(' + hue + ',90%,82%)'; sh = 'hsl(' + ((hue + 40) % 360) + ',80%,68%)'; }
    var ph = o.phase || 0, run = o.air ? 0.6 : Math.sin(ph), bob = o.air ? 0 : Math.abs(Math.sin(ph)) * 1.6;
    // shadow
    if (!o.noShadow) { ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(0, 0, 15, 3.5, 0, 0, TAU); ctx.fill(); }
    // legs
    ctx.fillStyle = w.face; ctx.strokeStyle = w.face; ctx.lineWidth = 4; ctx.lineCap = 'round';
    var legs = [[-9, run], [-3, -run], [5, -run], [10, run]];
    legs.forEach(function (l) { ctx.beginPath(); ctx.moveTo(l[0], -10 - bob); ctx.lineTo(l[0] + (o.air ? -2 : l[1] * 3.5), -2 - (o.air ? 3 : Math.max(0, l[1]) * 2)); ctx.stroke(); });
    ctx.translate(0, -bob);
    // tail
    ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(-17, -20, 4.5, 0, TAU); ctx.fill();
    // wool body: a cluster of puffs with a darker under-layer
    var puffs = [[-11, -17, 8], [-3, -21, 9.5], [6, -19, 8.5], [-7, -27, 7.5], [3, -28, 8], [10, -24, 7], [-13, -24, 6.5], [0, -14, 9]];
    ctx.fillStyle = 'rgba(30,24,60,.32)'; puffs.forEach(function (p) { ctx.beginPath(); ctx.arc(p[0], p[1] + 1, p[2] + 1.8, 0, TAU); ctx.fill(); }); // soft outline for contrast
    ctx.fillStyle = sh; puffs.forEach(function (p) { ctx.beginPath(); ctx.arc(p[0], p[1] + 1.8, p[2], 0, TAU); ctx.fill(); });
    ctx.fillStyle = fill; puffs.forEach(function (p) { ctx.beginPath(); ctx.arc(p[0], p[1], p[2], 0, TAU); ctx.fill(); });
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(-4, -29, 3.4, 0, TAU); ctx.arc(-11, -22, 2.2, 0, TAU); ctx.fill();
    if (w.shine) { ctx.fillStyle = 'rgba(255,255,255,' + (0.4 + 0.4 * Math.sin(t * 6)) + ')'; star(ctx, 8 + Math.sin(t * 2) * 6, -30, 3.5); }
    // head
    ctx.save(); ctx.translate(15, -22 + (o.air ? -1 : 0));
    ctx.fillStyle = w.face; ctx.beginPath(); ctx.ellipse(0, 0, 8, 9.5, 0.25, 0, TAU); ctx.fill();
    // ears
    ctx.beginPath(); ctx.ellipse(-6, -6, 5, 2.4, -0.6 + Math.sin(t * 3) * 0.1, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ff9bb0'; ctx.beginPath(); ctx.ellipse(-6.4, -6.2, 3, 1.1, -0.6, 0, TAU); ctx.fill();
    // wool tuft on the head
    ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(-2, -8, 4, 0, TAU); ctx.arc(2.5, -8.5, 3.6, 0, TAU); ctx.fill();
    // eye
    var blink = o.blink;
    if (blink) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(1, -1); ctx.lineTo(6, -1); ctx.stroke(); }
    else { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(3.6, -1.5, 3.2, 3.6, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(4.6, -1.2, 1.8, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(5.2, -2, 0.7, 0, TAU); ctx.fill(); }
    // cheek + mouth
    ctx.fillStyle = 'rgba(255,130,160,.6)'; ctx.beginPath(); ctx.arc(1, 4, 2, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(5, 4, 1.8, 0.2, Math.PI - 0.6); ctx.stroke();
    if (o.hat && o.hat !== 'none') drawHat(ctx, o.hat, t);
    ctx.restore();
    if (o.shield) { ctx.globalAlpha = 1; var g = ctx.createRadialGradient(0, -18, 8, 0, -18, 30); g.addColorStop(0, 'rgba(120,200,255,0)'); g.addColorStop(0.8, 'rgba(120,200,255,.25)'); g.addColorStop(1, 'rgba(180,230,255,.75)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -18, 29 + Math.sin(t * 8), 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  function star(ctx, x, y, r) { ctx.beginPath(); for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4, rad = i % 2 ? r * 0.35 : r; ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); } ctx.closePath(); ctx.fill(); }
  function drawHat(ctx, hat, t) {
    ctx.save(); ctx.translate(0, -9); ctx.rotate(-0.15);
    switch (hat) {
      case 'cap': ctx.fillStyle = '#e03131'; ctx.beginPath(); ctx.arc(0, 0, 7, Math.PI, 0); ctx.fill(); ctx.fillRect(2, -1.5, 10, 3); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -7, 1.5, 0, TAU); ctx.fill(); break;
      case 'flower': ['#ff6b9a', '#ffd43b', '#ff6b9a', '#ffd43b', '#ff6b9a'].forEach(function (c, i) { ctx.fillStyle = c; var a = i / 5 * TAU; ctx.beginPath(); ctx.arc(Math.cos(a) * 4, -3 + Math.sin(a) * 4, 3, 0, TAU); ctx.fill(); }); ctx.fillStyle = '#fff3a0'; ctx.beginPath(); ctx.arc(0, -3, 2.4, 0, TAU); ctx.fill(); break;
      case 'party': ctx.fillStyle = '#7048e8'; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.lineTo(0, -17); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ffd43b'; ctx.fillRect(-4, -6, 8, 2); ctx.fillRect(-2, -11, 4, 2); ctx.fillStyle = '#ff6b6b'; ctx.beginPath(); ctx.arc(0, -17, 2.6, 0, TAU); ctx.fill(); break;
      case 'beanie': ctx.fillStyle = '#1c7ed6'; ctx.beginPath(); ctx.arc(0, 0, 7.5, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#74c0fc'; ctx.fillRect(-8, -2, 16, 3.5); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -8.5, 2.8, 0, TAU); ctx.fill(); break;
      case 'tophat': ctx.fillStyle = '#212529'; ctx.fillRect(-9, -1.5, 18, 3); ctx.fillRect(-5.5, -14, 11, 13); ctx.fillStyle = '#c92a2a'; ctx.fillRect(-5.5, -4.5, 11, 2.5); break;
      case 'viking': ctx.fillStyle = '#adb5bd'; ctx.beginPath(); ctx.arc(0, 0, 7, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#868e96'; ctx.fillRect(-7.5, -1.5, 15, 2.5); ctx.fillStyle = '#fff4e0'; ctx.beginPath(); ctx.moveTo(-6, -3); ctx.quadraticCurveTo(-13, -6, -11, -14); ctx.quadraticCurveTo(-9, -7, -4, -6); ctx.fill(); ctx.beginPath(); ctx.moveTo(6, -3); ctx.quadraticCurveTo(13, -6, 11, -14); ctx.quadraticCurveTo(9, -7, 4, -6); ctx.fill(); break;
      case 'crown': ctx.fillStyle = '#fcc419'; ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(-7, -8); ctx.lineTo(-3.5, -4); ctx.lineTo(0, -10); ctx.lineTo(3.5, -4); ctx.lineTo(7, -8); ctx.lineTo(7, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#e03131'; ctx.beginPath(); ctx.arc(0, -3, 1.6, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,' + (0.5 + 0.5 * Math.sin(t * 5)) + ')'; star(ctx, 4, -8, 2.4); break;
    }
    ctx.restore();
  }

  // ---------- enemies ----------
  var ENEMY_COLORS = {
    wolf: ['#7d8597', '#5c6475'], boar: ['#8a5a3c', '#6b4229'], scorpion: ['#c2410c', '#9a3412'], penguin: ['#2b2d42', '#14151f'], imp: ['#d6336c', '#a61e4d'],
    bee: ['#ffd43b', '#212529'], bat: ['#5f3dc4', '#3b2a80'], vulture: ['#6d4c41', '#3e2723'], owl: ['#b197fc', '#7950f2'], firebat: ['#ff6b35', '#c92a2a'],
    hedgehog: ['#8d6e63', '#5d4037'], cactus: ['#40c057', '#2b8a3e'], urchin: ['#4dabf7', '#1864ab'], magmaurchin: ['#495057', '#ff6b35'],
    fish: ['#ff922b', '#e8590c'], worm: ['#e9a96b', '#b9773c'], fireball: ['#ffd43b', '#ff6b35']
  };
  function drawWalker(ctx, kind, x, y, dir, t, squish) {
    var c = ENEMY_COLORS[kind] || ENEMY_COLORS.wolf;
    ctx.save(); ctx.translate(x, y); ctx.scale(dir, squish ? 0.35 : 1);
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(0, 0, 15, 3, 0, 0, TAU); ctx.fill();
    var step = Math.sin(t * 12) * 3;
    ctx.strokeStyle = c[1]; ctx.lineWidth = 4; ctx.lineCap = 'round';
    [-8, -2, 5, 10].forEach(function (lx, i) { ctx.beginPath(); ctx.moveTo(lx, -9); ctx.lineTo(lx + (i % 2 ? step : -step), -1); ctx.stroke(); });
    if (kind === 'penguin') {
      ctx.fillStyle = c[0]; ctx.beginPath(); ctx.ellipse(0, -15, 12, 15, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(3, -13, 8, 11, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ff922b'; ctx.beginPath(); ctx.moveTo(10, -20); ctx.lineTo(17, -18); ctx.lineTo(10, -16); ctx.fill();
      eye(ctx, 6, -22, 2.6);
    } else if (kind === 'scorpion') {
      ctx.fillStyle = c[0]; ctx.beginPath(); ctx.ellipse(0, -10, 14, 7, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = c[0]; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-10, -12); ctx.quadraticCurveTo(-20, -30, -4, -32 + Math.sin(t * 5) * 2); ctx.stroke();
      ctx.fillStyle = c[1]; ctx.beginPath(); ctx.moveTo(-4, -36); ctx.lineTo(1, -31); ctx.lineTo(-5, -28); ctx.fill();
      ctx.beginPath(); ctx.arc(15, -12, 4, 0, TAU); ctx.fill();
      eye(ctx, 7, -13, 2.4);
    } else {
      ctx.fillStyle = c[1]; ctx.beginPath(); ctx.ellipse(-1, -13, 15, 10, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = c[0]; ctx.beginPath(); ctx.ellipse(-1, -15, 14, 9, 0, 0, TAU); ctx.fill();
      // head
      ctx.beginPath(); ctx.ellipse(12, -18, 8, 7, 0, 0, TAU); ctx.fill();
      if (kind === 'wolf') { ctx.beginPath(); ctx.moveTo(8, -23); ctx.lineTo(10, -32); ctx.lineTo(14, -24); ctx.fill(); ctx.fillStyle = '#e9ecef'; ctx.beginPath(); ctx.ellipse(17, -15, 5, 3, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#212529'; ctx.beginPath(); ctx.arc(21, -16, 1.8, 0, TAU); ctx.fill(); ctx.fillStyle = c[0]; ctx.beginPath(); ctx.moveTo(-14, -18); ctx.quadraticCurveTo(-24, -24 + Math.sin(t * 8) * 3, -22, -12); ctx.fill(); }
      if (kind === 'boar') { ctx.fillStyle = '#e599a6'; ctx.beginPath(); ctx.ellipse(19, -16, 3.5, 4, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(16, -12); ctx.lineTo(19, -6); ctx.lineTo(14, -11); ctx.fill(); ctx.fillStyle = c[1]; ctx.beginPath(); ctx.moveTo(6, -22); ctx.lineTo(8, -28); ctx.lineTo(11, -23); ctx.fill(); }
      if (kind === 'imp') { ctx.fillStyle = '#ffd8a8'; ctx.beginPath(); ctx.moveTo(8, -24); ctx.lineTo(7, -32); ctx.lineTo(12, -25); ctx.fill(); ctx.beginPath(); ctx.moveTo(14, -24); ctx.lineTo(17, -31); ctx.lineTo(17, -23); ctx.fill(); ctx.fillStyle = 'rgba(255,200,80,.35)'; ctx.beginPath(); ctx.arc(0, -15, 20 + Math.sin(t * 10) * 2, 0, TAU); ctx.fill(); }
      eye(ctx, 13, -20, 2.4);
    }
    ctx.restore();
  }
  function eye(ctx, x, y, r) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x + r * 0.35, y, r * 0.55, 0, TAU); ctx.fill(); ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - r, y - r - 1); ctx.lineTo(x + r, y - r + 1); ctx.stroke(); }
  function drawFlyer(ctx, kind, x, y, dir, t, squish) {
    var c = ENEMY_COLORS[kind] || ENEMY_COLORS.bee, flap = Math.sin(t * 22);
    ctx.save(); ctx.translate(x, y); ctx.scale(dir, squish ? 0.4 : 1);
    ctx.fillStyle = kind === 'bee' ? 'rgba(255,255,255,.75)' : c[1];
    ctx.beginPath(); ctx.ellipse(-3, -8 - flap * 4, 8, 4 + flap * 2, -0.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(4, -8 - flap * 4, 8, 4 + flap * 2, 0.5, 0, TAU); ctx.fill();
    ctx.fillStyle = c[0]; ctx.beginPath(); ctx.ellipse(0, 0, 11, 9, 0, 0, TAU); ctx.fill();
    if (kind === 'bee') { ctx.fillStyle = c[1]; ctx.fillRect(-4, -8, 3, 16); ctx.fillRect(2, -8, 3, 16); ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(-16, 2); ctx.lineTo(-11, 3); ctx.fill(); }
    if (kind === 'firebat') { ctx.fillStyle = 'rgba(255,180,60,.35)'; ctx.beginPath(); ctx.arc(0, 0, 16 + flap * 2, 0, TAU); ctx.fill(); }
    if (kind === 'vulture') { ctx.fillStyle = '#ffc9c9'; ctx.beginPath(); ctx.arc(9, -4, 5, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffa94d'; ctx.beginPath(); ctx.moveTo(13, -4); ctx.lineTo(18, -1); ctx.lineTo(12, 0); ctx.fill(); }
    if (kind === 'owl') { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(3, -2, 4.5, 0, TAU); ctx.arc(-4, -2, 4.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffa94d'; ctx.beginPath(); ctx.moveTo(-1, 2); ctx.lineTo(1, 5); ctx.lineTo(2, 2); ctx.fill(); }
    eye(ctx, 5, -2, 2.6);
    ctx.restore();
  }
  function drawSpiky(ctx, kind, x, y, dir, t) {
    var c = ENEMY_COLORS[kind] || ENEMY_COLORS.hedgehog;
    ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(0, 0, 14, 3, 0, 0, TAU); ctx.fill();
    if (kind === 'cactus') {
      ctx.fillStyle = c[0]; rr(ctx, -8, -30, 16, 30, 8); ctx.fill(); rr(ctx, -16, -22, 7, 12, 3.5); ctx.fill(); rr(ctx, 9, -26, 7, 12, 3.5); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; for (var i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-8, -26 + i * 4); ctx.lineTo(-11, -27 + i * 4); ctx.moveTo(8, -24 + i * 4); ctx.lineTo(11, -25 + i * 4); ctx.stroke(); }
      eye(ctx, 3, -20, 2.2);
    } else {
      ctx.fillStyle = c[1];
      for (var k = 0; k < 11; k++) { var a = Math.PI + k / 10 * Math.PI, wob = Math.sin(t * 6 + k) * 1.2; ctx.beginPath(); ctx.moveTo(Math.cos(a - 0.2) * 12, -11 + Math.sin(a - 0.2) * 10); ctx.lineTo(Math.cos(a) * (21 + wob), -11 + Math.sin(a) * (19 + wob)); ctx.lineTo(Math.cos(a + 0.2) * 12, -11 + Math.sin(a + 0.2) * 10); ctx.fill(); }
      ctx.fillStyle = c[0]; ctx.beginPath(); ctx.ellipse(0, -10, 14, 10, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = shade(c[0].indexOf('#') === 0 ? c[0] : '#888888', 0.35); ctx.beginPath(); ctx.ellipse(10, -8, 6, 5, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(15, -8, 1.8, 0, TAU); ctx.fill();
      eye(ctx, 8, -13, 2.2);
    }
    ctx.restore();
  }
  function drawLeaper(ctx, kind, x, y, vy, t) {
    var c = ENEMY_COLORS[kind] || ENEMY_COLORS.fish;
    ctx.save(); ctx.translate(x, y);
    if (kind === 'fireball') {
      var g = ctx.createRadialGradient(0, 0, 2, 0, 0, 18); g.addColorStop(0, '#fff7c2'); g.addColorStop(0.4, c[0]); g.addColorStop(1, 'rgba(255,80,30,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 18, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,120,40,.5)'; for (var i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(Math.sin(t * 20 + i) * 4, 10 + i * 6 * (vy < 0 ? 1 : -1), 5 - i, 0, TAU); ctx.fill(); }
    } else {
      ctx.rotate(vy < 0 ? -Math.PI / 2 : Math.PI / 2);
      ctx.fillStyle = c[0]; ctx.beginPath(); ctx.ellipse(0, 0, 14, 8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = c[1]; ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-20, -7); ctx.lineTo(-20, 7); ctx.fill();
      eye(ctx, 7, -2, 2.4);
    }
    ctx.restore();
  }

  // ---------- items ----------
  function drawCoin(ctx, x, y, t, scale) {
    var s = scale || 1, w = Math.abs(Math.cos(t * 3)) * 10 * s + 1.5;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#c77d0a'; ctx.beginPath(); ctx.ellipse(0, 1.2, w, 11 * s, 0, 0, TAU); ctx.fill();
    var g = ctx.createLinearGradient(-w, -11 * s, w, 11 * s); g.addColorStop(0, '#fff3a3'); g.addColorStop(0.5, '#ffc43d'); g.addColorStop(1, '#f59f00');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, w, 11 * s, 0, 0, TAU); ctx.fill();
    if (w > 5) { ctx.strokeStyle = 'rgba(199,125,10,.7)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(0, 0, w * 0.62, 7 * s, 0, 0, TAU); ctx.stroke(); }
    var sp = (t * 0.7 + x * 0.013) % 1; if (sp < 0.15) { ctx.fillStyle = 'rgba(255,255,255,' + (1 - sp / 0.15) + ')'; star(ctx, w * 0.4, -6 * s, 5 * s); }
    ctx.restore();
  }
  function drawClover(ctx, x, y, t) {
    ctx.save(); ctx.translate(x, y + Math.sin(t * 3) * 3); ctx.rotate(Math.sin(t * 2) * 0.15);
    var g = ctx.createRadialGradient(0, 0, 2, 0, 0, 26); g.addColorStop(0, 'rgba(255,240,120,.7)'); g.addColorStop(1, 'rgba(255,240,120,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 26, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#2b8a3e'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, 2); ctx.quadraticCurveTo(3, 10, 1, 16); ctx.stroke();
    for (var i = 0; i < 4; i++) {
      ctx.save(); ctx.rotate(i * Math.PI / 2 + Math.PI / 4);
      var lg = ctx.createLinearGradient(0, 0, 0, -13); lg.addColorStop(0, '#f08c00'); lg.addColorStop(1, '#ffe066');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-9, -6, -7, -15, 0, -10); ctx.bezierCurveTo(7, -15, 9, -6, 0, 0); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(255,255,255,.9)'; star(ctx, -5, -6, 3 + Math.sin(t * 7) * 1.2);
    ctx.restore();
  }
  function drawSpring(ctx, x, y, comp) { // x,y = top-left of tile
    var h = 14 - comp * 8;
    ctx.save(); ctx.translate(x, y + T);
    ctx.fillStyle = '#495057'; rr(ctx, 6, -6, 28, 6, 2); ctx.fill();
    ctx.strokeStyle = '#adb5bd'; ctx.lineWidth = 3; ctx.beginPath();
    for (var i = 0; i <= 4; i++) { ctx.lineTo(i % 2 ? 28 : 12, -6 - i * h / 4); } ctx.stroke();
    ctx.fillStyle = '#e03131'; rr(ctx, 4, -12 - h, 32, 8, 4); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(8, -11 - h, 24, 2);
    ctx.restore();
  }
  function drawCheckpoint(ctx, x, y, on, t) { // x,y = feet position
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#868e96'; ctx.fillRect(-2, -64, 4, 64); ctx.fillStyle = '#495057'; rr(ctx, -7, -4, 14, 4, 2); ctx.fill();
    ctx.fillStyle = on ? '#40c057' : '#ced4da'; var fy = on ? -62 : -22, wave = Math.sin(t * 6) * 3;
    ctx.beginPath(); ctx.moveTo(2, fy); ctx.quadraticCurveTo(14, fy + 4 + wave, 26, fy + 2); ctx.lineTo(26, fy + 16); ctx.quadraticCurveTo(14, fy + 18 - wave, 2, fy + 14); ctx.fill();
    if (on) { ctx.fillStyle = '#fff'; ctx.font = 'bold 10px system-ui'; ctx.fillText('✓', 10, fy + 12); }
    ctx.fillStyle = '#fcc419'; ctx.beginPath(); ctx.arc(0, -66, 4, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function drawGoal(ctx, x, y, world, t, reached) { // big barn gate; x = left edge, y = ground
    ctx.save(); ctx.translate(x, y);
    var wall = world.id === 'volcano' ? '#6b3a4a' : world.id === 'frost' ? '#5c7cfa' : '#c92a2a';
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(40, 0, 60, 6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = wall; ctx.fillRect(-10, -110, 100, 110);
    ctx.fillStyle = '#5c2b0e'; ctx.beginPath(); ctx.moveTo(-22, -106); ctx.lineTo(40, -150); ctx.lineTo(102, -106); ctx.closePath(); ctx.fill();
    ctx.fillStyle = world.id === 'frost' ? '#fff' : '#8f3f12'; ctx.beginPath(); ctx.moveTo(-14, -108); ctx.lineTo(40, -146); ctx.lineTo(94, -108); ctx.lineTo(86, -108); ctx.lineTo(40, -138); ctx.lineTo(-6, -108); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.strokeRect(-10, -110, 100, 110);
    // doors
    var open = reached ? 1 : 0;
    ctx.fillStyle = '#2b1a10'; ctx.fillRect(10, -70, 60, 70);
    ctx.save(); ctx.fillStyle = '#a61e1e';
    ctx.fillRect(10, -70, 30 * (1 - open * 0.8), 70); ctx.fillRect(70 - 30 * (1 - open * 0.8), -70, 30 * (1 - open * 0.8), 70); ctx.restore();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.strokeRect(10, -70, 60, 70);
    if (!open) { ctx.beginPath(); ctx.moveTo(10, -70); ctx.lineTo(40, 0); ctx.moveTo(40, -70); ctx.lineTo(10, 0); ctx.moveTo(40, -70); ctx.lineTo(70, 0); ctx.moveTo(70, -70); ctx.lineTo(40, 0); ctx.stroke(); }
    // window + flag
    ctx.fillStyle = '#ffe8a3'; ctx.beginPath(); ctx.arc(40, -92, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = '#495057'; ctx.fillRect(38, -190, 3, 44);
    ctx.fillStyle = '#ffd43b'; var w = Math.sin(t * 5) * 3; ctx.beginPath(); ctx.moveTo(41, -190); ctx.quadraticCurveTo(54, -186 + w, 66, -188); ctx.lineTo(66, -174); ctx.quadraticCurveTo(54, -172 - w, 41, -176); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '900 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('FINISH', 40, -118);
    ctx.restore();
  }

  // ---------- decor ----------
  function drawDecor(ctx, kind, x, y, world, t, v) {
    ctx.save(); ctx.translate(x, y);
    switch (kind) {
      case 'flower': ctx.strokeStyle = '#2f9e44'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(2 + Math.sin(t * 2 + x) * 2, -8, 0, -14); ctx.stroke(); var fc = ['#ff6b9a', '#ffd43b', '#ffffff', '#b197fc'][Math.floor(v * 4)]; ctx.fillStyle = fc; for (var i = 0; i < 5; i++) { var a = i / 5 * TAU; ctx.beginPath(); ctx.arc(Math.cos(a) * 3.5, -14 + Math.sin(a) * 3.5, 2.8, 0, TAU); ctx.fill(); } ctx.fillStyle = '#f59f00'; ctx.beginPath(); ctx.arc(0, -14, 2, 0, TAU); ctx.fill(); break;
      case 'tuft': ctx.fillStyle = world.topDark; for (var k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(k * 3 - 2, 0); ctx.quadraticCurveTo(k * 4 + Math.sin(t * 2 + x + k) * 1.5, -9 - (2 - Math.abs(k)) * 2, k * 3 + 2, 0); ctx.fill(); } break;
      case 'bush': ctx.fillStyle = world.topDark; ctx.beginPath(); ctx.arc(-8, -7, 9, 0, TAU); ctx.arc(4, -10, 11, 0, TAU); ctx.arc(14, -6, 8, 0, TAU); ctx.fill(); ctx.fillStyle = world.top; ctx.beginPath(); ctx.arc(-6, -10, 6, 0, TAU); ctx.arc(5, -14, 7, 0, TAU); ctx.fill(); ctx.fillStyle = '#e03131'; ctx.beginPath(); ctx.arc(-2, -6, 1.8, 0, TAU); ctx.arc(9, -10, 1.8, 0, TAU); ctx.fill(); break;
      case 'mushroom': ctx.fillStyle = '#f8f0e3'; rr(ctx, -3, -10, 6, 10, 2); ctx.fill(); ctx.fillStyle = v > 0.5 ? '#e03131' : '#f08c00'; ctx.beginPath(); ctx.ellipse(0, -10, 10, 7, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-4, -13, 1.8, 0, TAU); ctx.arc(3, -15, 1.5, 0, TAU); ctx.arc(5, -11, 1.2, 0, TAU); ctx.fill(); break;
      case 'fern': ctx.strokeStyle = '#2f9e44'; ctx.lineWidth = 2; for (var f = -1; f <= 1; f++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(f * 10, -10, f * 14, -6 - Math.abs(f) * 2 + Math.sin(t + x) * 1); ctx.stroke(); } break;
      case 'stump': ctx.fillStyle = '#6b4226'; rr(ctx, -9, -12, 18, 12, 3); ctx.fill(); ctx.fillStyle = '#c69c6d'; ctx.beginPath(); ctx.ellipse(0, -12, 9, 3, 0, 0, TAU); ctx.fill(); break;
      case 'cactus': ctx.fillStyle = '#2f9e44'; rr(ctx, -4, -26, 8, 26, 4); ctx.fill(); rr(ctx, -11, -18, 5, 9, 2.5); ctx.fill(); rr(ctx, 6, -21, 5, 10, 2.5); ctx.fill(); ctx.fillStyle = '#ff8fab'; ctx.beginPath(); ctx.arc(0, -27, 2.5, 0, TAU); ctx.fill(); break;
      case 'rock': ctx.fillStyle = world.rock; ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(-8, -8); ctx.lineTo(1, -11); ctx.lineTo(10, -6); ctx.lineTo(12, 0); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(1, -11); ctx.lineTo(-2, -5); ctx.fill(); break;
      case 'skull': ctx.fillStyle = '#f1e7d0'; ctx.beginPath(); ctx.arc(0, -6, 6, 0, TAU); ctx.fill(); ctx.fillRect(-3.5, -2, 7, 3); ctx.fillStyle = '#5c4a30'; ctx.beginPath(); ctx.arc(-2.3, -6.5, 1.5, 0, TAU); ctx.arc(2.3, -6.5, 1.5, 0, TAU); ctx.fill(); break;
      case 'pine': ctx.fillStyle = '#6b4226'; ctx.fillRect(-2.5, -8, 5, 8); for (var p = 0; p < 3; p++) { ctx.fillStyle = '#2b8a3e'; ctx.beginPath(); ctx.moveTo(-13 + p * 3, -6 - p * 9); ctx.lineTo(0, -22 - p * 9); ctx.lineTo(13 - p * 3, -6 - p * 9); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-6 + p * 1.5, -15 - p * 9); ctx.lineTo(0, -22 - p * 9); ctx.lineTo(6 - p * 1.5, -15 - p * 9); ctx.fill(); } break;
      case 'snowman': ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -8, 8, 0, TAU); ctx.arc(0, -20, 6, 0, TAU); ctx.fill(); ctx.fillStyle = '#212529'; ctx.beginPath(); ctx.arc(-2, -21, 1, 0, TAU); ctx.arc(2, -21, 1, 0, TAU); ctx.fill(); ctx.fillStyle = '#ff922b'; ctx.beginPath(); ctx.moveTo(0, -19); ctx.lineTo(7, -18); ctx.lineTo(0, -17); ctx.fill(); ctx.fillStyle = '#e03131'; ctx.fillRect(-6, -15, 12, 2.5); break;
      case 'crystal': var cc = world.id === 'volcano' ? ['#ff6b35', '#ffd43b'] : ['#74c0fc', '#e7f5ff']; ctx.fillStyle = cc[0]; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-4, -14); ctx.lineTo(-1, -18); ctx.lineTo(2, -12); ctx.lineTo(3, 0); ctx.fill(); ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(6, -10); ctx.lineTo(9, -6); ctx.lineTo(8, 0); ctx.fill(); ctx.fillStyle = cc[1]; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 3 + x); ctx.beginPath(); ctx.moveTo(-4, -14); ctx.lineTo(-1, -18); ctx.lineTo(-2, -6); ctx.fill(); break;
      case 'vent': ctx.fillStyle = world.rock; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-5, -9); ctx.lineTo(5, -9); ctx.lineTo(10, 0); ctx.fill(); ctx.fillStyle = 'rgba(255,140,60,' + (0.4 + 0.3 * Math.sin(t * 4 + x)) + ')'; ctx.beginPath(); ctx.ellipse(0, -9, 5, 2, 0, 0, TAU); ctx.fill(); for (var sm = 0; sm < 3; sm++) { var ph = ((t * 0.6 + sm / 3 + v) % 1); ctx.fillStyle = 'rgba(120,100,110,' + (0.4 * (1 - ph)) + ')'; ctx.beginPath(); ctx.arc(Math.sin(ph * 6 + sm) * 4, -12 - ph * 30, 3 + ph * 6, 0, TAU); ctx.fill(); } break;
    }
    ctx.restore();
  }

  // ---------- renderer instance ----------
  function create(ctx) {
    var R = { ctx: ctx, world: null, vw: 0, vh: 0, scale: 1, dpr: 1, sprites: {}, layers: [], weather: [], clouds: [] };

    R.resize = function (vw, vh, scale, dpr) { R.vw = vw; R.vh = vh; R.scale = scale; R.dpr = dpr; R.sprites = {}; if (R.world) buildLayers(); };
    R.setWorld = function (world) { R.world = world; R.sprites = {}; buildLayers(); initWeather(); };

    function px() { return T * R.scale * R.dpr; }
    function sprite(key, draw) {
      var s = R.sprites[key]; if (s) return s;
      var p = px(), c = canvas(p, p), g = c.getContext('2d'); g.scale(p / T, p / T); draw(g); R.sprites[key] = c; return c;
    }
    function soil(g, v) {
      var W = R.world, gr = g.createLinearGradient(0, 0, 0, T); gr.addColorStop(0, W.soil); gr.addColorStop(1, W.soilDark);
      g.fillStyle = gr; g.fillRect(0, 0, T, T);
      for (var i = 0; i < 5; i++) { var hx = hash(v * 7 + i, i * 3), hy = hash(i * 5, v * 11 + i); g.fillStyle = rgba(W.id === 'frost' ? '#ffffff' : '#000000', 0.08 + hash(i, v) * 0.08); g.beginPath(); g.ellipse(4 + hx * 32, 4 + hy * 32, 3 + hash(v, i) * 3, 2 + hash(i, i + v) * 2, 0, 0, TAU); g.fill(); }
      g.fillStyle = rgba('#ffffff', 0.06); g.fillRect(0, 0, T, 1.5);
    }
    function cap(g, left, right) {
      var W = R.world;
      g.fillStyle = W.topDark; g.beginPath(); g.moveTo(0, 0); g.lineTo(T, 0); g.lineTo(T, 12);
      for (var i = 8; i >= 0; i--) g.lineTo(i * T / 8, 11 + (i % 2 ? 4 : 0)); g.closePath(); g.fill();
      var gr = g.createLinearGradient(0, 0, 0, 10); gr.addColorStop(0, shade(W.top, 0.25)); gr.addColorStop(1, W.top);
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.lineTo(T, 0); g.lineTo(T, 8);
      for (var j = 8; j >= 0; j--) g.lineTo(j * T / 8, 8 + (j % 2 ? 3 : 0)); g.closePath(); g.fill();
      if (W.id === 'meadow' || W.id === 'forest') { g.fillStyle = W.top; for (var b = 0; b < 6; b++) { var bx = 3 + b * 6.5; g.beginPath(); g.moveTo(bx - 1.5, 1); g.lineTo(bx, -4 - (b % 3)); g.lineTo(bx + 1.5, 1); g.fill(); } }
      if (W.id === 'frost') { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(T / 2, 1, T / 2 + 2, 4, 0, Math.PI, 0); g.fill(); }
      if (W.theme && TA()) TA().cap(g, W);
      g.fillStyle = rgba('#ffffff', 0.35); g.fillRect(0, 0, T, 1.5);
      if (left) { g.clearRect(0, 0, 3, 3); }
      if (right) { g.clearRect(T - 3, 0, 3, 3); }
    }
    R.tileSprite = function (kind, v, left, right) {
      var W = R.world;
      switch (kind) {
        case 'soil': return sprite('soil' + v, function (g) { soil(g, v); });
        case 'top': return sprite('top' + v + (left ? 'L' : '') + (right ? 'R' : ''), function (g) { soil(g, v); cap(g, left, right); });
        case 'plat': return sprite('plat', function (g) {
          g.fillStyle = shade(W.plat, -0.3); rr(g, 0, 2, T, 14, 4); g.fill();
          g.fillStyle = W.plat; rr(g, 0, 0, T, 13, 4); g.fill();
          g.fillStyle = W.platTop; rr(g, 0, 0, T, 5, 3); g.fill();
          g.strokeStyle = rgba('#000000', 0.2); g.lineWidth = 1; g.beginPath(); g.moveTo(T / 2, 5); g.lineTo(T / 2, 13); g.stroke();
          g.fillStyle = rgba('#000000', 0.25); g.beginPath(); g.arc(6, 9, 1.4, 0, TAU); g.arc(T - 6, 9, 1.4, 0, TAU); g.fill();
        });
        case 'crumble': return sprite('crumble', function (g) {
          g.fillStyle = shade(W.rock, -0.25); rr(g, 1, 1, T - 2, T - 2, 6); g.fill();
          g.fillStyle = W.rock; rr(g, 1, 1, T - 2, T - 6, 6); g.fill();
          g.strokeStyle = rgba('#000000', 0.35); g.lineWidth = 1.6; g.beginPath(); g.moveTo(8, 4); g.lineTo(16, 16); g.lineTo(12, 26); g.moveTo(16, 16); g.lineTo(28, 20); g.lineTo(34, 30); g.moveTo(26, 4); g.lineTo(24, 12); g.stroke();
          g.fillStyle = rgba('#ffffff', 0.25); g.fillRect(4, 3, T - 8, 2);
        });
        case 'bonus': return sprite('bonus', function (g) {
          var gr = g.createLinearGradient(0, 0, 0, T); gr.addColorStop(0, '#ffd43b'); gr.addColorStop(1, '#f08c00');
          g.fillStyle = '#b35c00'; rr(g, 1, 1, T - 2, T - 2, 6); g.fill(); g.fillStyle = gr; rr(g, 2, 2, T - 4, T - 7, 6); g.fill();
          g.fillStyle = '#b35c00'; g.beginPath(); g.arc(6, 6, 1.6, 0, TAU); g.arc(T - 6, 6, 1.6, 0, TAU); g.arc(6, T - 9, 1.6, 0, TAU); g.arc(T - 6, T - 9, 1.6, 0, TAU); g.fill();
          g.fillStyle = '#fff'; g.font = '900 22px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', T / 2, T / 2 - 2);
          g.fillStyle = '#b35c00'; g.globalAlpha = 0.35; g.fillText('?', T / 2 + 1, T / 2);
        });
        case 'used': return sprite('used', function (g) { g.fillStyle = '#6b4f3a'; rr(g, 1, 1, T - 2, T - 2, 6); g.fill(); g.fillStyle = '#8a6a50'; rr(g, 2, 2, T - 4, T - 7, 6); g.fill(); g.fillStyle = '#6b4f3a'; g.beginPath(); g.arc(6, 6, 1.6, 0, TAU); g.arc(T - 6, 6, 1.6, 0, TAU); g.fill(); });
        case 'spikes': return sprite('spikes', function (g) {
          if (TA() && TA().spikes(g, W)) return;
          g.fillStyle = '#495057'; g.fillRect(0, T - 6, T, 6);
          for (var i = 0; i < 4; i++) { var x0 = i * 10; var gr = g.createLinearGradient(x0, 0, x0 + 10, 0); gr.addColorStop(0, '#dee2e6'); gr.addColorStop(1, '#868e96'); g.fillStyle = gr; g.beginPath(); g.moveTo(x0, T - 5); g.lineTo(x0 + 5, T - 24); g.lineTo(x0 + 10, T - 5); g.fill(); }
        });
      }
    };

    // ---------- parallax layers ----------
    function ridge(w, h, base, amp, seed, harmonics) {
      var pts = [];
      for (var x = 0; x <= w; x += 4) { var y = base; for (var k = 0; k < harmonics.length; k++) y += Math.sin((x / w) * TAU * harmonics[k] + seed * (k + 1)) * amp / (k + 1); pts.push([x, y]); }
      return pts;
    }
    function buildLayers() {
      var W = R.world; if (!W || !R.vw) return;
      var d = R.dpr, w = Math.max(900, Math.ceil(R.vw)), h = Math.ceil(R.vh);
      R.layers = [];
      function layer(factor, yRatio, draw) { var c = canvas(w * d, h * d), g = c.getContext('2d'); g.scale(d, d); draw(g, w, h); R.layers.push({ c: c, w: w, factor: factor, yr: yRatio }); }
      // far mountains
      layer(0.12, 0.25, function (g, w, h) {
        var pts = ridge(w, h, h * 0.55, h * 0.12, 1.3, [2, 5, 9]);
        var gr = g.createLinearGradient(0, h * 0.35, 0, h); gr.addColorStop(0, W.far); gr.addColorStop(1, shade(W.far, -0.15));
        g.fillStyle = gr; g.beginPath(); g.moveTo(0, h); pts.forEach(function (p) { g.lineTo(p[0], p[1]); }); g.lineTo(w, h); g.fill();
        if (W.theme && TA()) TA().far(g, W, w, h, pts);
        if (W.id === 'frost') { // snow caps on the high parts of the ridge
          g.save(); g.beginPath(); g.moveTo(0, h); pts.forEach(function (p) { g.lineTo(p[0], p[1]); }); g.lineTo(w, h); g.clip();
          g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.moveTo(0, 0); pts.forEach(function (p) { g.lineTo(p[0], Math.min(p[1] + 26, h * 0.5)); }); g.lineTo(w, 0); g.fill(); g.restore();
        }
        if (W.id === 'volcano') { var vx = w * 0.62; g.fillStyle = shade(W.far, -0.2); g.beginPath(); g.moveTo(vx - 200, h); g.lineTo(vx - 40, h * 0.3); g.lineTo(vx + 40, h * 0.3); g.lineTo(vx + 200, h); g.fill(); var lg = g.createRadialGradient(vx, h * 0.3, 5, vx, h * 0.3, 90); lg.addColorStop(0, 'rgba(255,170,60,.9)'); lg.addColorStop(1, 'rgba(255,90,40,0)'); g.fillStyle = lg; g.beginPath(); g.arc(vx, h * 0.3, 90, 0, TAU); g.fill(); }
      });
      // mid hills
      layer(0.3, 0.45, function (g, w, h) {
        var pts = ridge(w, h, h * 0.7, h * 0.07, 4.1, [3, 7]);
        g.fillStyle = W.mid; g.beginPath(); g.moveTo(0, h); pts.forEach(function (p) { g.lineTo(p[0], p[1]); }); g.lineTo(w, h); g.fill();
        // silhouettes on the hills
        var n = Math.round(w / 70);
        for (var i = 0; i < n; i++) {
          var x = (i + hash(i, 3)) * (w / n), y = pts[Math.min(pts.length - 1, Math.round(x / 4))][1] + 4, s = 0.7 + hash(i, 9) * 0.6;
          if (W.theme && TA()) { TA().sil(g, W, 1, x, y, s, i); continue; }
          g.fillStyle = shade(W.mid, -0.12);
          if (W.id === 'meadow') { if (i % 5 === 2) windmill(g, x, y, s); else { g.beginPath(); g.arc(x, y - 18 * s, 16 * s, 0, TAU); g.fill(); g.fillRect(x - 2, y - 8 * s, 4, 10 * s); } }
          else if (W.id === 'forest') { g.beginPath(); g.moveTo(x - 16 * s, y); g.lineTo(x, y - 60 * s); g.lineTo(x + 16 * s, y); g.fill(); }
          else if (W.id === 'desert') { if (i % 4 === 0) { g.beginPath(); g.moveTo(x - 30, y); g.lineTo(x, y - 46); g.lineTo(x + 30, y); g.fill(); } else { rr(g, x - 4, y - 34 * s, 8, 34 * s, 4); g.fill(); rr(g, x - 13, y - 26 * s, 6, 12 * s, 3); g.fill(); } }
          else if (W.id === 'frost') { g.beginPath(); g.moveTo(x - 14 * s, y); g.lineTo(x, y - 50 * s); g.lineTo(x + 14 * s, y); g.fill(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.moveTo(x - 6 * s, y - 30 * s); g.lineTo(x, y - 50 * s); g.lineTo(x + 6 * s, y - 30 * s); g.fill(); }
          else { g.beginPath(); g.moveTo(x - 10 * s, y); g.lineTo(x - 3 * s, y - 40 * s); g.lineTo(x + 3 * s, y - 34 * s); g.lineTo(x + 10 * s, y); g.fill(); }
        }
      });
      // near layer
      layer(0.55, 0.62, function (g, w, h) {
        var pts = ridge(w, h, h * 0.86, h * 0.05, 7.7, [4, 9]);
        var gr = g.createLinearGradient(0, h * 0.75, 0, h); gr.addColorStop(0, W.near); gr.addColorStop(1, shade(W.near, -0.2));
        g.fillStyle = gr; g.beginPath(); g.moveTo(0, h); pts.forEach(function (p) { g.lineTo(p[0], p[1]); }); g.lineTo(w, h); g.fill();
        var n = Math.round(w / 110);
        for (var i = 0; i < n; i++) {
          var x = (i + hash(i, 13)) * (w / n), y = pts[Math.min(pts.length - 1, Math.round(x / 4))][1] + 6, s = 0.9 + hash(i, 21) * 0.6;
          if (W.theme && TA()) { TA().sil(g, W, 2, x, y, s, i); continue; }
          g.fillStyle = shade(W.near, -0.18);
          if (W.id === 'meadow' || W.id === 'forest') { g.fillRect(x - 3, y - 26 * s, 6, 26 * s); g.beginPath(); g.arc(x, y - 34 * s, 18 * s, 0, TAU); g.arc(x - 12 * s, y - 24 * s, 12 * s, 0, TAU); g.arc(x + 12 * s, y - 26 * s, 13 * s, 0, TAU); g.fill(); }
          else if (W.id === 'frost') { for (var p = 0; p < 3; p++) { g.beginPath(); g.moveTo(x - (20 - p * 4) * s, y - p * 16 * s); g.lineTo(x, y - (30 + p * 16) * s); g.lineTo(x + (20 - p * 4) * s, y - p * 16 * s); g.fill(); } }
          else if (W.id === 'desert') { g.beginPath(); g.ellipse(x, y, 40 * s, 14 * s, 0, Math.PI, 0); g.fill(); }
          else { g.beginPath(); g.moveTo(x - 18 * s, y); g.lineTo(x - 6, y - 50 * s); g.lineTo(x + 4, y - 44 * s); g.lineTo(x + 18 * s, y); g.fill(); }
        }
      });
      // clouds
      R.clouds = [];
      for (var i = 0; i < 7; i++) R.clouds.push({ x: hash(i, 1) * w, y: 20 + hash(i, 2) * h * 0.3, s: 0.6 + hash(i, 3) * 0.9, sp: 4 + hash(i, 4) * 10 });
      // sky gradient
      var sky = canvas(2, h * d), sg = sky.getContext('2d'), gr = sg.createLinearGradient(0, 0, 0, h * d);
      gr.addColorStop(0, W.sky[0]); gr.addColorStop(0.6, W.sky[1]); gr.addColorStop(1, W.sky[2]); sg.fillStyle = gr; sg.fillRect(0, 0, 2, h * d); R.sky = sky;
    }
    function windmill(g, x, y, s) {
      g.fillRect(x - 5 * s, y - 40 * s, 10 * s, 40 * s);
      g.save(); g.translate(x, y - 40 * s); g.rotate(Date.now() / 3000);
      for (var i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.fillRect(-2 * s, 0, 4 * s, 26 * s); }
      g.restore();
    }
    function initWeather() {
      R.weather = []; var W = R.world; if (!W) return;
      var n = { petals: 22, fireflies: 26, sand: 40, snow: 70, embers: 45 }[W.weather] || (TA() && TA().weatherCount[W.weather]) || 0;
      for (var i = 0; i < n; i++) R.weather.push({ x: Math.random(), y: Math.random(), s: 0.5 + Math.random(), p: Math.random() * TAU });
    }

    R.drawBackground = function (camX, camY, t) {
      var c = R.ctx, W = R.world, d = R.dpr, vw = R.vw, vh = R.vh;
      c.setTransform(d, 0, 0, d, 0, 0);
      c.drawImage(R.sky, 0, 0, vw, vh);
      // stars for dark worlds
      var starA = W.id === 'volcano' ? 1 : W.id === 'forest' ? 0.35 : (W.theme && TA() ? TA().stars(W) : 0);
      if (starA) { c.fillStyle = '#fff'; for (var i = 0; i < 40; i++) { var a = 0.2 + 0.5 * Math.abs(Math.sin(t * 0.8 + i)); c.globalAlpha = a * starA; c.fillRect(hash(i, 7) * vw, hash(i, 8) * vh * 0.45, 2, 2); } c.globalAlpha = 1; }
      // sun / moon
      var sx = vw * 0.78 - camX * 0.02 * R.scale, sy = vh * 0.2, sr = Math.min(vw, vh) * 0.07;
      if (!(W.theme && TA() && TA().sky(c, W, vw, vh, t, camX * R.scale))) {
        var sg = c.createRadialGradient(sx, sy, sr * 0.4, sx, sy, sr * 3.2); sg.addColorStop(0, rgba(W.sun, 0.8)); sg.addColorStop(1, rgba(W.sun, 0));
        c.fillStyle = sg; c.beginPath(); c.arc(sx, sy, sr * 3.2, 0, TAU); c.fill();
        c.fillStyle = W.sun; c.beginPath(); c.arc(sx, sy, sr, 0, TAU); c.fill();
      }
      if (W.id === 'frost') { // aurora
        for (var b = 0; b < 3; b++) { c.strokeStyle = 'rgba(' + (b === 1 ? '150,255,200' : '120,200,255') + ',.18)'; c.lineWidth = 30 - b * 6; c.beginPath(); for (var x = 0; x <= vw; x += 20) c.lineTo(x, vh * (0.14 + b * 0.05) + Math.sin(x / 140 + t * 0.4 + b) * 22); c.stroke(); }
      }
      // clouds
      var cloudA = W.theme && TA() ? TA().clouds(W) : W.id === 'forest' ? 0.35 : 0.85;
      if (W.id !== 'volcano' && cloudA) R.clouds.forEach(function (cl) {
        var w = R.layers[0] ? R.layers[0].w : vw, x = ((cl.x + t * cl.sp - camX * 0.05 * R.scale) % (w + 200) + w + 200) % (w + 200) - 100;
        c.fillStyle = 'rgba(255,255,255,' + cloudA + ')'; c.beginPath();
        c.arc(x, cl.y, 18 * cl.s, 0, TAU); c.arc(x + 18 * cl.s, cl.y - 8 * cl.s, 22 * cl.s, 0, TAU); c.arc(x + 40 * cl.s, cl.y, 16 * cl.s, 0, TAU); c.rect(x, cl.y, 40 * cl.s, 14 * cl.s); c.fill();
      });
      // parallax layers (tiled horizontally)
      R.layers.forEach(function (L) {
        var off = -((camX * R.scale * L.factor) % L.w); if (off > 0) off -= L.w;
        var yoff = -camY * R.scale * L.factor * 0.5;
        for (var x = off; x < vw; x += L.w) c.drawImage(L.c, x, yoff, L.w, vh);
      });
    };

    R.drawWeather = function (dt, t) {
      var c = R.ctx, W = R.world, vw = R.vw, vh = R.vh; c.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
      R.weather.forEach(function (p) {
        var x, y;
        switch (W.weather) {
          case 'snow': p.y += dt * 0.08 * p.s; p.x += Math.sin(t + p.p) * dt * 0.02; c.fillStyle = 'rgba(255,255,255,.9)'; x = p.x * vw; y = p.y * vh; c.beginPath(); c.arc(x, y, 1.5 + p.s * 1.5, 0, TAU); c.fill(); break;
          case 'sand': p.x -= dt * 0.25 * p.s; p.y += Math.sin(t * 2 + p.p) * dt * 0.01; c.fillStyle = 'rgba(255,230,180,.55)'; c.fillRect(p.x * vw, p.y * vh, 2 + p.s * 6, 1.4); break;
          case 'embers': p.y -= dt * 0.06 * p.s; p.x += Math.sin(t * 2 + p.p) * dt * 0.02; c.fillStyle = 'rgba(255,' + (120 + Math.floor(p.s * 80)) + ',60,' + (0.5 + 0.5 * Math.sin(t * 5 + p.p)) + ')'; c.beginPath(); c.arc(p.x * vw, p.y * vh, 1 + p.s * 1.5, 0, TAU); c.fill(); break;
          case 'fireflies': p.x += Math.sin(t * 0.7 + p.p) * dt * 0.02; p.y += Math.cos(t * 0.9 + p.p) * dt * 0.015; var a = 0.3 + 0.7 * Math.max(0, Math.sin(t * 2 + p.p * 3)); var g = c.createRadialGradient(p.x * vw, p.y * vh, 0, p.x * vw, p.y * vh, 8); g.addColorStop(0, 'rgba(230,255,140,' + a + ')'); g.addColorStop(1, 'rgba(230,255,140,0)'); c.fillStyle = g; c.beginPath(); c.arc(p.x * vw, p.y * vh, 8, 0, TAU); c.fill(); break;
          case 'petals': p.y += dt * 0.04 * p.s; p.x -= dt * 0.05 * p.s; c.save(); c.translate(p.x * vw, p.y * vh); c.rotate(t * 2 + p.p); c.fillStyle = p.s > 1 ? 'rgba(255,170,200,.85)' : 'rgba(255,255,255,.85)'; c.beginPath(); c.ellipse(0, 0, 4, 2, 0, 0, TAU); c.fill(); c.restore(); break;
          default: if (TA()) TA().weather(c, W, p, dt, t, vw, vh);
        }
        if (p.y > 1.05) { p.y = -0.05; p.x = Math.random(); } if (p.y < -0.05) { p.y = 1.05; p.x = Math.random(); }
        if (p.x < -0.05) { p.x = 1.05; p.y = Math.random(); } if (p.x > 1.05) p.x = -0.05;
      });
      // soft vignette
      var vg = c.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.45, vw / 2, vh / 2, Math.max(vw, vh) * 0.75);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, (W.theme && TA() && TA().vignette(W)) || (W.id === 'volcano' ? 'rgba(40,0,10,.45)' : 'rgba(0,0,30,.22)'));
      c.fillStyle = vg; c.fillRect(0, 0, vw, vh);
    };

    R.drawLiquid = function (x, y, top, t) {
      var c = R.ctx, W = R.world;
      var gr = c.createLinearGradient(0, y, 0, y + T); gr.addColorStop(0, W.liquid[0]); gr.addColorStop(1, W.liquid[1]);
      c.fillStyle = gr;
      if (top) {
        c.beginPath(); c.moveTo(x, y + T);
        for (var i = 0; i <= 8; i++) c.lineTo(x + i * 5, y + 10 + Math.sin(t * 3 + (x + i * 5) * 0.08) * 3);
        c.lineTo(x + T, y + T); c.closePath(); c.fill();
        c.fillStyle = W.id === 'volcano' ? 'rgba(255,240,150,.6)' : 'rgba(255,255,255,.45)'; c.fillRect(x + ((t * 20 + x) % 30), y + 12 + Math.sin(t * 3 + x) * 2, 8, 2);
        if (W.theme && TA()) TA().liquidTop(c, W, x, y, t);
        if (W.id === 'volcano' && hash(x, Math.floor(t * 2)) > 0.92) { c.fillStyle = 'rgba(255,200,80,.8)'; c.beginPath(); c.arc(x + 20, y + 8, 3, 0, TAU); c.fill(); }
      } else c.fillRect(x, y, T + 0.5, T + 0.5);
    };

    return R;
  }

  window.WoolRender = { T: T, create: create, drawSheep: drawSheep, drawHat: drawHat, drawWalker: drawWalker, drawFlyer: drawFlyer, drawSpiky: drawSpiky, drawLeaper: drawLeaper,
    drawCoin: drawCoin, drawClover: drawClover, drawSpring: drawSpring, drawCheckpoint: drawCheckpoint, drawGoal: drawGoal, drawDecor: drawDecor, WOOL: WOOL, rr: rr, shade: shade, hash: hash, star: star };
})();
