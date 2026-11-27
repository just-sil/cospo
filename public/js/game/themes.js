/* Woolly Run 2 – art for the themed worlds (levels 11-20), drawn procedurally like the rest of the game.
 * Adds enemy kinds, decor, backgrounds, goals, items, traps, projectiles, the kart and critter companions,
 * and plugs into WoolRender (render.js calls the hooks in WoolThemeArt). */
(function () {
  'use strict';
  var RD = window.WoolRender, TAU = Math.PI * 2, rr = RD.rr, shade = RD.shade, hash = RD.hash, star = RD.star, T = 40;
  function hex(h) { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); var n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function rgba(h, a) { var c = hex(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function eye(c, x, y, r, col) { c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.fillStyle = col || '#111'; c.beginPath(); c.arc(x + r * 0.35, y, r * 0.55, 0, TAU); c.fill(); }
  function glowEye(c, x, y, r, col) { c.fillStyle = rgba(col, 0.35); c.beginPath(); c.arc(x, y, r * 2.2, 0, TAU); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  function circ(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  function shadow(c, w) { c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(0, 0, w || 14, 3, 0, 0, TAU); c.fill(); }
  /** A small two-legged figure facing right, feet at (0,0). */
  function biped(c, t, o) {
    var st = Math.sin(t * 12) * 3;
    shadow(c, 12);
    c.strokeStyle = o.legs || o.dark; c.lineWidth = o.thin ? 3 : 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-4, -10); c.lineTo(-4 + st, -1); c.moveTo(4, -10); c.lineTo(4 - st, -1); c.stroke();
    c.fillStyle = o.body; rr(c, -8, -23, 16, 15, 5); c.fill();
    c.strokeStyle = o.arms || o.body; c.lineWidth = o.thin ? 3 : 4; c.beginPath(); c.moveTo(-5, -19); c.lineTo(-10, -12 - st * 0.4); c.moveTo(5, -19); c.lineTo(11, -14 + st * 0.4); c.stroke();
    circ(c, 2, -29, o.headR || 7.5, o.head);
  }

  // ---------- walkers ----------
  var WALKERS = {
    alien: function (c, t) { biped(c, t, { body: '#6ee7b7', dark: '#059669', head: '#86efac', headR: 9 }); c.strokeStyle = '#059669'; c.lineWidth = 2; c.beginPath(); c.moveTo(-1, -37); c.lineTo(-4, -44); c.moveTo(5, -37); c.lineTo(8, -44); c.stroke(); circ(c, -4, -45, 2, '#fde047'); circ(c, 8, -45, 2, '#fde047'); c.fillStyle = '#111'; c.beginPath(); c.ellipse(5, -30, 3, 4.5, 0.3, 0, TAU); c.fill(); c.beginPath(); c.ellipse(-1, -30, 2.4, 4, -0.3, 0, TAU); c.fill(); },
    skeleton: function (c, t) {
      biped(c, t, { body: '#efe6d2', dark: '#cfc3a6', head: '#f5efe0', thin: true });
      c.strokeStyle = '#9c8f74'; c.lineWidth = 1.2; for (var i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-6, -20 + i * 4); c.lineTo(6, -20 + i * 4); c.stroke(); }
      c.fillStyle = '#2b2024'; c.beginPath(); c.arc(0, -30, 2, 0, TAU); c.arc(5, -30, 2, 0, TAU); c.fill(); c.fillRect(1, -25, 5, 1.5);
      c.fillStyle = '#c92a2a'; c.beginPath(); c.moveTo(-6, -33); c.quadraticCurveTo(2, -42, 10, -33); c.closePath(); c.fill(); c.fillStyle = '#212529'; c.beginPath(); c.moveTo(-8, -33); c.lineTo(12, -33); c.lineTo(2, -39); c.fill();
      c.fillStyle = '#fff'; c.font = 'bold 5px system-ui'; c.fillText('☠', 0, -34);
      c.strokeStyle = '#ced4da'; c.lineWidth = 2; c.beginPath(); c.moveTo(11, -14); c.lineTo(20, -24); c.stroke();
    },
    ninja: function (c, t) {
      biped(c, t, { body: '#c92a2a', dark: '#5c0f0f', head: '#2b2b33' });
      c.fillStyle = '#ffd8a8'; c.fillRect(-1, -31, 10, 4); c.fillStyle = '#111'; c.fillRect(4, -30.5, 2.2, 2.2);
      c.strokeStyle = '#c92a2a'; c.lineWidth = 2; c.beginPath(); c.moveTo(-5, -32); c.quadraticCurveTo(-12, -34 + Math.sin(t * 9) * 3, -16, -30); c.stroke();
      c.strokeStyle = '#adb5bd'; c.lineWidth = 2; c.beginPath(); c.moveTo(-8, -26); c.lineTo(-14, -12); c.stroke();
    },
    goblin: function (c, t) {
      biped(c, t, { body: '#8d6e63', dark: '#4e342e', head: '#7cb342', headR: 8 });
      c.fillStyle = '#7cb342'; c.beginPath(); c.moveTo(-4, -31); c.lineTo(-13, -36); c.lineTo(-3, -27); c.fill(); c.beginPath(); c.moveTo(8, -31); c.lineTo(15, -37); c.lineTo(9, -27); c.fill();
      eye(c, 5, -30, 2.4, '#b71c1c'); c.fillStyle = '#fff'; c.fillRect(4, -25, 1.5, 2); c.fillRect(7, -25, 1.5, 2);
      c.strokeStyle = '#795548'; c.lineWidth = 3; c.beginPath(); c.moveTo(11, -14); c.lineTo(16, -30); c.stroke(); circ(c, 16, -31, 3.5, '#5d4037');
    },
    kart: function (c, t) { kartBody(c, t, '#1c7ed6', '#fff'); circ(c, -2, -20, 6, '#ffd43b'); c.fillStyle = '#111'; c.fillRect(-4, -22, 7, 2.5); },
    wildpup: function (c, t) {
      shadow(c, 13); var st = Math.sin(t * 14) * 3; c.strokeStyle = '#8a4f2a'; c.lineWidth = 4; c.lineCap = 'round';
      [-7, 6].forEach(function (lx, i) { c.beginPath(); c.moveTo(lx, -8); c.lineTo(lx + (i ? st : -st), -1); c.stroke(); });
      circ(c, -1, -13, 11, '#e8590c'); circ(c, 8, -20, 8, '#fd7e14'); c.fillStyle = '#fd7e14'; c.beginPath(); c.moveTo(3, -25); c.lineTo(2, -36); c.lineTo(9, -27); c.fill(); c.beginPath(); c.moveTo(9, -27); c.lineTo(14, -35); c.lineTo(14, -24); c.fill();
      c.fillStyle = '#fff4e6'; c.beginPath(); c.ellipse(12, -17, 4, 3, 0, 0, TAU); c.fill(); circ(c, 15, -18, 1.5, '#111'); eye(c, 9, -22, 2.3);
      c.fillStyle = '#e8590c'; c.beginPath(); c.moveTo(-10, -16); c.quadraticCurveTo(-24, -26 + Math.sin(t * 8) * 3, -20, -10); c.fill(); c.fillStyle = '#fff4e6'; c.beginPath(); c.arc(-21, -12, 3, 0, TAU); c.fill();
    },
    demon: function (c, t) {
      biped(c, t, { body: '#7f1d1d', dark: '#3f0a0a', head: '#b91c1c', headR: 8.5 });
      c.fillStyle = '#f5e6c8'; c.beginPath(); c.moveTo(-3, -34); c.quadraticCurveTo(-8, -42, -4, -46); c.quadraticCurveTo(-3, -40, 1, -36); c.fill(); c.beginPath(); c.moveTo(6, -35); c.quadraticCurveTo(12, -42, 9, -46); c.quadraticCurveTo(8, -40, 3, -36); c.fill();
      glowEye(c, 6, -29, 2, '#ffd43b'); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(3, -24); c.lineTo(5, -21); c.lineTo(7, -24); c.fill();
      c.strokeStyle = '#7f1d1d'; c.lineWidth = 2; c.beginPath(); c.moveTo(-8, -14); c.quadraticCurveTo(-18, -12, -16, -22); c.stroke(); c.fillStyle = '#7f1d1d'; c.beginPath(); c.moveTo(-16, -22); c.lineTo(-19, -27); c.lineTo(-13, -24); c.fill();
    },
    paparazzo: function (c, t) {
      biped(c, t, { body: '#343a40', dark: '#212529', head: '#ffd8a8' });
      c.fillStyle = '#212529'; c.fillRect(-6, -37, 16, 3); c.fillRect(-3, -42, 10, 6);
      c.fillStyle = '#495057'; rr(c, 6, -24, 12, 9, 2); c.fill(); circ(c, 14, -19.5, 3.5, '#74c0fc'); circ(c, 14, -19.5, 1.6, '#1864ab');
      if (Math.sin(t * 5) > 0.92) { c.fillStyle = 'rgba(255,255,255,.9)'; star(c, 18, -25, 10); }
      eye(c, 5, -30, 1.8);
    },
    robot: function (c, t) {
      shadow(c, 13); var st = Math.sin(t * 10) * 2;
      c.fillStyle = '#495057'; c.fillRect(-7, -9, 5, 9 + st); c.fillRect(2, -9, 5, 9 - st);
      c.fillStyle = '#adb5bd'; rr(c, -11, -26, 22, 18, 4); c.fill(); c.fillStyle = '#868e96'; c.fillRect(-11, -14, 22, 3);
      c.fillStyle = '#ced4da'; rr(c, -7, -38, 16, 12, 3); c.fill(); c.fillStyle = '#212529'; c.fillRect(-4, -34, 12, 5); c.fillStyle = '#ff2d55'; c.fillRect(-2 + (Math.sin(t * 4) + 1) * 3, -33, 3, 3);
      c.strokeStyle = '#868e96'; c.lineWidth = 2; c.beginPath(); c.moveTo(1, -38); c.lineTo(1, -44); c.stroke(); circ(c, 1, -45, 2, Math.sin(t * 8) > 0 ? '#ff6b6b' : '#ffd43b');
      circ(c, 0, -19, 3, '#4dabf7');
    },
    crab: function (c, t) {
      shadow(c, 15); var st = Math.sin(t * 14) * 2; c.strokeStyle = '#c92a2a'; c.lineWidth = 2.5;
      for (var i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-6, -7); c.lineTo(-14 - i * 2, -1 + (i % 2 ? st : -st)); c.moveTo(6, -7); c.lineTo(14 + i * 2, -1 + (i % 2 ? -st : st)); c.stroke(); }
      c.fillStyle = '#fa5252'; c.beginPath(); c.ellipse(0, -10, 14, 8, 0, 0, TAU); c.fill();
      c.beginPath(); c.arc(-16, -18 + st, 5, 0, TAU); c.arc(16, -18 - st, 5, 0, TAU); c.fill();
      c.strokeStyle = '#c92a2a'; c.lineWidth = 2; c.beginPath(); c.moveTo(-3, -16); c.lineTo(-4, -22); c.moveTo(4, -16); c.lineTo(5, -22); c.stroke(); eye(c, -4, -23, 2.2); eye(c, 5, -23, 2.2);
    }
  };
  function kartBody(c, t, col, stripe) {
    c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(0, 0, 24, 3.5, 0, 0, TAU); c.fill();
    c.fillStyle = col; rr(c, -22, -15, 44, 10, 5); c.fill(); c.beginPath(); c.moveTo(10, -15); c.lineTo(24, -10); c.lineTo(22, -5); c.lineTo(10, -5); c.fill();
    c.fillStyle = stripe; c.fillRect(-18, -12, 30, 2.5);
    c.fillStyle = shade(col, -0.35); c.fillRect(-24, -22, 4, 10); c.fillRect(-27, -23, 9, 3);
    var spin = t * 30; [-13, 14].forEach(function (wx) { circ(c, wx, -5, 6, '#212529'); c.strokeStyle = '#868e96'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(wx + Math.cos(spin) * 4, -5 + Math.sin(spin) * 4); c.lineTo(wx - Math.cos(spin) * 4, -5 - Math.sin(spin) * 4); c.stroke(); });
  }

  // ---------- flyers ----------
  var FLYERS = {
    ufo: function (c, t) { c.fillStyle = 'rgba(160,255,200,.18)'; c.beginPath(); c.moveTo(-8, 4); c.lineTo(8, 4); c.lineTo(16, 34); c.lineTo(-16, 34); c.fill(); c.fillStyle = 'rgba(180,240,255,.75)'; c.beginPath(); c.arc(0, -4, 8, Math.PI, 0); c.fill(); c.fillStyle = '#adb5bd'; c.beginPath(); c.ellipse(0, 0, 17, 6, 0, 0, TAU); c.fill(); for (var i = 0; i < 4; i++) circ(c, -10 + i * 6.6, 1, 1.6, Math.sin(t * 8 + i) > 0 ? '#ffd43b' : '#ff6b6b'); circ(c, 0, -6, 2.5, '#69db7c'); },
    jelly: function (c, t) { var p = Math.sin(t * 4); c.fillStyle = 'rgba(255,170,220,.75)'; c.beginPath(); c.ellipse(0, -2, 12 + p, 9 - p, 0, Math.PI, 0); c.fill(); c.strokeStyle = 'rgba(255,170,220,.7)'; c.lineWidth = 2; for (var i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-7 + i * 4.6, -1); c.quadraticCurveTo(-9 + i * 4.6 + Math.sin(t * 5 + i) * 3, 8, -7 + i * 4.6, 16); c.stroke(); } circ(c, -3, -5, 1.4, '#7b2cbf'); circ(c, 3, -5, 1.4, '#7b2cbf'); },
    skullparrot: function (c, t) { var f = Math.sin(t * 20); c.fillStyle = '#e9ecef'; c.beginPath(); c.ellipse(-3, -6 - f * 4, 9, 3.5, -0.5, 0, TAU); c.fill(); c.fillStyle = '#2b8a3e'; c.beginPath(); c.ellipse(0, 0, 10, 8, 0, 0, TAU); c.fill(); circ(c, 8, -5, 6, '#f1e7d0'); c.fillStyle = '#222'; c.beginPath(); c.arc(9, -6, 1.8, 0, TAU); c.fill(); c.fillStyle = '#f59f00'; c.beginPath(); c.moveTo(13, -5); c.quadraticCurveTo(19, -3, 13, 1); c.fill(); c.fillStyle = '#e03131'; c.beginPath(); c.moveTo(-9, 2); c.lineTo(-17, 8); c.lineTo(-8, 5); c.fill(); },
    crow: function (c, t) { var f = Math.sin(t * 18); c.fillStyle = '#212529'; c.beginPath(); c.moveTo(-2, -2); c.lineTo(-16, -10 - f * 8); c.lineTo(-4, 2); c.fill(); c.beginPath(); c.ellipse(0, 0, 11, 6, 0, 0, TAU); c.fill(); circ(c, 9, -3, 5, '#212529'); c.fillStyle = '#f59f00'; c.beginPath(); c.moveTo(13, -3); c.lineTo(19, -1); c.lineTo(13, 0); c.fill(); circ(c, 10, -4, 1.3, '#ff6b6b'); },
    wisp: function (c, t) { var g = c.createRadialGradient(0, 0, 2, 0, 0, 16); g.addColorStop(0, '#fff'); g.addColorStop(0.4, '#b197fc'); g.addColorStop(1, 'rgba(120,80,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 16, 0, TAU); c.fill(); c.fillStyle = 'rgba(177,151,252,.7)'; c.beginPath(); c.moveTo(-8, 2); c.quadraticCurveTo(-18, 8 + Math.sin(t * 6) * 4, -24, 2); c.quadraticCurveTo(-16, 0, -8, -3); c.fill(); circ(c, -2, -1, 1.6, '#3b2a80'); circ(c, 3, -1, 1.6, '#3b2a80'); },
    drone: function (c, t) { c.fillStyle = '#495057'; rr(c, -10, -4, 20, 8, 3); c.fill(); c.strokeStyle = '#868e96'; c.lineWidth = 2; c.beginPath(); c.moveTo(-10, -2); c.lineTo(-16, -8); c.moveTo(10, -2); c.lineTo(16, -8); c.stroke(); c.fillStyle = 'rgba(200,200,200,.6)'; var w = Math.abs(Math.sin(t * 40)) * 8 + 2; c.fillRect(-16 - w, -10, w * 2, 2); c.fillRect(16 - w, -10, w * 2, 2); glowEye(c, 4, 0, 2.2, '#ff2d55'); },
    wildbird: function (c, t) { var f = Math.sin(t * 20); c.fillStyle = '#4dabf7'; c.beginPath(); c.ellipse(-2, -6 - f * 5, 10, 4, -0.5, 0, TAU); c.fill(); c.beginPath(); c.ellipse(0, 0, 11, 9, 0, 0, TAU); c.fill(); c.fillStyle = '#e7f5ff'; c.beginPath(); c.ellipse(3, 3, 6, 5, 0, 0, TAU); c.fill(); c.fillStyle = '#4dabf7'; c.beginPath(); c.moveTo(-2, -8); c.lineTo(2, -16); c.lineTo(5, -8); c.fill(); c.fillStyle = '#fab005'; c.beginPath(); c.moveTo(10, -1); c.lineTo(16, 1); c.lineTo(10, 3); c.fill(); eye(c, 6, -3, 2.4); },
    skullwisp: function (c, t) { c.fillStyle = 'rgba(176,76,255,.35)'; c.beginPath(); c.arc(0, 0, 15 + Math.sin(t * 9) * 2, 0, TAU); c.fill(); c.fillStyle = '#e9e3f5'; c.beginPath(); c.arc(0, -2, 9, 0, TAU); c.fill(); c.fillRect(-5, 4, 10, 5); glowEye(c, -3.5, -2, 2.2, '#b04cff'); glowEye(c, 3.5, -2, 2.2, '#b04cff'); c.fillStyle = '#5a2a6a'; c.fillRect(-3, 6, 1.5, 3); c.fillRect(0, 6, 1.5, 3); c.fillRect(3, 6, 1.5, 3); },
    camdrone: function (c, t) { FLYERS.drone(c, t); c.fillStyle = '#212529'; rr(c, -6, 3, 12, 8, 2); c.fill(); circ(c, 4, 7, 3, '#74c0fc'); if (Math.sin(t * 3 + 1) > 0.95) { c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(4, 7, 22, 0, TAU); c.fill(); } }
  };

  // ---------- spiky (never stomp) ----------
  function spikesRing(c, n, r0, r1, cy, col, t) { c.fillStyle = col; for (var k = 0; k < n; k++) { var a = Math.PI + k / (n - 1) * Math.PI, w = Math.sin(t * 6 + k) * 1.2; c.beginPath(); c.moveTo(Math.cos(a - 0.2) * r0, cy + Math.sin(a - 0.2) * r0 * 0.85); c.lineTo(Math.cos(a) * (r1 + w), cy + Math.sin(a) * (r1 + w) * 0.9); c.lineTo(Math.cos(a + 0.2) * r0, cy + Math.sin(a + 0.2) * r0 * 0.85); c.fill(); } }
  var SPIKIES = {
    crystalcrab: function (c, t) { shadow(c); c.fillStyle = '#a5d8ff'; for (var i = 0; i < 5; i++) { c.beginPath(); c.moveTo(-12 + i * 6, -12); c.lineTo(-10 + i * 6, -28 - (i % 2) * 6); c.lineTo(-7 + i * 6, -12); c.fill(); } c.fillStyle = '#4c6ef5'; c.beginPath(); c.ellipse(0, -9, 14, 8, 0, 0, TAU); c.fill(); eye(c, 8, -10, 2.2); },
    oni: function (c, t) { biped(c, t, { body: '#364fc7', dark: '#1c2a6b', head: '#e03131', headR: 9 }); c.fillStyle = '#fff3bf'; c.beginPath(); c.moveTo(-3, -36); c.lineTo(-1, -44); c.lineTo(2, -37); c.fill(); c.beginPath(); c.moveTo(5, -37); c.lineTo(9, -44); c.lineTo(9, -35); c.fill(); glowEye(c, 6, -30, 2, '#ffd43b'); c.fillStyle = '#fff'; c.fillRect(2, -25, 7, 2); c.strokeStyle = '#5c3d2e'; c.lineWidth = 4; c.beginPath(); c.moveTo(11, -14); c.lineTo(20, -34); c.stroke(); c.fillStyle = '#adb5bd'; for (var i = 0; i < 4; i++) circ(c, 15 + i * 1.6, -22 - i * 3.6, 1.6, '#adb5bd'); },
    golem: function (c, t) { shadow(c, 15); var st = Math.sin(t * 6) * 1.5; c.fillStyle = '#868e96'; rr(c, -13, -26 + st, 26, 22, 6); c.fill(); c.fillStyle = '#adb5bd'; rr(c, -9, -36 + st, 18, 12, 4); c.fill(); c.fillStyle = '#495057'; rr(c, -18, -22, 7, 14, 3); c.fill(); rr(c, 11, -22, 7, 14, 3); c.fill(); c.strokeStyle = '#20c997'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-6, -18); c.lineTo(0, -12); c.lineTo(6, -18); c.stroke(); glowEye(c, 4, -31 + st, 1.8, '#20c997'); c.fillStyle = '#495057'; c.fillRect(-7, -4, 6, 4); c.fillRect(1, -4, 6, 4); },
    spikeroller: function (c, t) { shadow(c, 16); c.save(); c.translate(0, -12); c.rotate(-t * 4); c.fillStyle = '#868e96'; for (var i = 0; i < 10; i++) { c.rotate(TAU / 10); c.beginPath(); c.moveTo(-3, -10); c.lineTo(0, -18); c.lineTo(3, -10); c.fill(); } circ(c, 0, 0, 11, '#fab005'); c.fillStyle = '#212529'; c.fillRect(-11, -2, 22, 4); c.restore(); },
    rockmon: function (c, t) { shadow(c); c.fillStyle = '#8d6e63'; c.beginPath(); c.moveTo(-14, 0); c.lineTo(-12, -16); c.lineTo(-4, -24); c.lineTo(8, -22); c.lineTo(14, -12); c.lineTo(13, 0); c.fill(); c.fillStyle = '#a1887f'; c.beginPath(); c.moveTo(-4, -24); c.lineTo(-1, -32); c.lineTo(3, -23); c.fill(); c.beginPath(); c.moveTo(6, -22); c.lineTo(11, -29); c.lineTo(11, -18); c.fill(); eye(c, 6, -14, 2.6); c.strokeStyle = '#4e342e'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(3, -18); c.lineTo(9, -19); c.stroke(); },
    hellhound: function (c, t) { shadow(c, 15); var st = Math.sin(t * 12) * 3; c.strokeStyle = '#1a0e15'; c.lineWidth = 4; c.lineCap = 'round'; [-9, -3, 5, 10].forEach(function (lx, i) { c.beginPath(); c.moveTo(lx, -9); c.lineTo(lx + (i % 2 ? st : -st), -1); c.stroke(); }); c.fillStyle = 'rgba(255,80,40,.35)'; c.beginPath(); c.arc(0, -14, 20 + Math.sin(t * 10) * 2, 0, TAU); c.fill(); c.fillStyle = '#2b0d16'; c.beginPath(); c.ellipse(-1, -15, 15, 9, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(12, -19, 8, 7, 0, 0, TAU); c.fill(); spikesRing(c, 6, 8, 15, -15, '#ff6b35', t); glowEye(c, 14, -21, 1.8, '#ffd43b'); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(15, -15); c.lineTo(17, -12); c.lineTo(19, -15); c.fill(); },
    cactusprop: function (c, t) { shadow(c); c.fillStyle = '#8ce99a'; rr(c, -8, -30, 16, 30, 8); c.fill(); rr(c, -16, -22, 7, 12, 3.5); c.fill(); rr(c, 9, -26, 7, 12, 3.5); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1; for (var i = 0; i < 6; i++) { c.beginPath(); c.moveTo(-8, -26 + i * 4); c.lineTo(-11, -27 + i * 4); c.moveTo(8, -24 + i * 4); c.lineTo(11, -25 + i * 4); c.stroke(); } c.fillStyle = '#e8590c'; c.fillRect(-8, -6, 16, 6); eye(c, 3, -20, 2.2); c.fillStyle = '#212529'; c.beginPath(); c.arc(-1, -12, 2.5, 0, Math.PI); c.fill(); },
    spikebot: function (c, t) { shadow(c, 14); c.save(); c.translate(0, -13); spikesRing(c, 9, 10, 18, 0, '#ced4da', t); c.restore(); c.fillStyle = '#495057'; c.beginPath(); c.arc(0, -11, 12, Math.PI, 0); c.fill(); c.fillRect(-12, -11, 24, 7); circ(c, -7, -3, 3.5, '#212529'); circ(c, 7, -3, 3.5, '#212529'); glowEye(c, 4, -14, 2.2, '#ff2d55'); }
  };

  // ---------- leapers ----------
  var LEAPERS = {
    meteor: function (c, t, vy) { var g = c.createRadialGradient(0, 0, 2, 0, 0, 18); g.addColorStop(0, '#fff7c2'); g.addColorStop(0.4, '#9cff7a'); g.addColorStop(1, 'rgba(60,200,60,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 18, 0, TAU); c.fill(); circ(c, 0, 0, 8, '#6b705c'); circ(c, -2, -2, 2, '#495057'); circ(c, 3, 2, 1.5, '#495057'); },
    eel: function (c, t, vy) { c.rotate(vy < 0 ? -Math.PI / 2 : Math.PI / 2); c.strokeStyle = '#2f9e44'; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(-18, 0); c.quadraticCurveTo(-8, Math.sin(t * 10) * 6, 6, 0); c.stroke(); circ(c, 8, 0, 6, '#37b24d'); eye(c, 10, -2, 2); },
    sandfin: function (c, t, vy) { c.rotate(vy < 0 ? -Math.PI / 2 : Math.PI / 2); c.fillStyle = '#868e96'; c.beginPath(); c.ellipse(0, 0, 15, 8, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-2, -6); c.lineTo(-8, -15); c.lineTo(5, -7); c.fill(); c.beginPath(); c.moveTo(-13, 0); c.lineTo(-21, -7); c.lineTo(-21, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(8, 3); c.lineTo(14, 2); c.lineTo(8, 5); c.fill(); eye(c, 8, -2, 2); },
    koi: function (c, t, vy) { c.rotate(vy < 0 ? -Math.PI / 2 : Math.PI / 2); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(0, 0, 14, 8, 0, 0, TAU); c.fill(); c.fillStyle = '#ff6b35'; c.beginPath(); c.ellipse(-3, -2, 6, 4, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(6, 2, 4, 3, 0, 0, TAU); c.fill(); c.fillStyle = '#ff922b'; c.beginPath(); c.moveTo(-12, 0); c.lineTo(-21, -8); c.lineTo(-21, 8); c.fill(); eye(c, 8, -2, 2); },
    jadecarp: function (c, t, vy) { LEAPERS.koi(c, t, vy); c.fillStyle = 'rgba(127,255,212,.5)'; c.beginPath(); c.ellipse(0, 0, 15, 9, 0, 0, TAU); c.fill(); },
    tire: function (c, t) { c.rotate(t * 8); circ(c, 0, 0, 13, '#212529'); circ(c, 0, 0, 6, '#868e96'); c.strokeStyle = '#495057'; c.lineWidth = 2; for (var i = 0; i < 6; i++) { c.rotate(TAU / 6); c.beginPath(); c.moveTo(9, 0); c.lineTo(13, 0); c.stroke(); } },
    splashfish: function (c, t, vy) { c.rotate(vy < 0 ? -Math.PI / 2 : Math.PI / 2); c.fillStyle = '#ffd43b'; c.beginPath(); c.ellipse(0, 0, 13, 10, 0, 0, TAU); c.fill(); c.fillStyle = '#f08c00'; c.beginPath(); c.moveTo(-11, 0); c.lineTo(-20, -8); c.lineTo(-20, 8); c.fill(); c.beginPath(); c.moveTo(-2, -9); c.lineTo(2, -15); c.lineTo(5, -9); c.fill(); eye(c, 6, -2, 3); },
    fireskull: function (c, t) { var g = c.createRadialGradient(0, 0, 2, 0, 0, 20); g.addColorStop(0, 'rgba(255,240,180,.9)'); g.addColorStop(0.5, 'rgba(255,45,85,.6)'); g.addColorStop(1, 'rgba(255,45,85,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 20, 0, TAU); c.fill(); circ(c, 0, -1, 8, '#f1e7d0'); c.fillRect(-4, 4, 8, 4); circ(c, -3, -2, 2, '#2b0d16'); circ(c, 3, -2, 2, '#2b0d16'); },
    popcorn: function (c, t) { c.rotate(t * 3); c.fillStyle = '#fff'; for (var i = 0; i < 5; i++) { var a = i / 5 * TAU; circ(c, Math.cos(a) * 6, Math.sin(a) * 6, 6, i % 2 ? '#fff9db' : '#fff'); } circ(c, 0, 0, 5, '#ffe066'); },
    sparkbolt: function (c, t) { c.strokeStyle = '#d8f5a2'; c.lineWidth = 3; c.beginPath(); c.moveTo(-6, -14); c.lineTo(3, -3); c.lineTo(-3, 1); c.lineTo(6, 14); c.stroke(); c.fillStyle = 'rgba(157,255,90,.35)'; c.beginPath(); c.arc(0, 0, 16, 0, TAU); c.fill(); }
  };

  // ---------- chargers (sharks, race cars) ----------
  function drawCharger(c, kind, x, y, dir, t, dead) {
    c.save(); c.translate(x, y); c.scale(dir, dead ? 0.5 : 1);
    if (kind === 'racecar') { kartBody(c, t, '#e03131', '#ffd43b'); circ(c, -2, -20, 6.5, '#212529'); c.fillStyle = '#74c0fc'; c.fillRect(0, -23, 5, 3); c.fillStyle = '#fff'; c.font = '900 7px system-ui'; c.textAlign = 'center'; c.fillText('7', 4, -7); }
    else { // shark, swimming at y-12
      c.translate(0, -12 + Math.sin(t * 3) * 2); var tail = Math.sin(t * 10) * 4;
      c.fillStyle = '#748ffc'; c.beginPath(); c.moveTo(24, 0); c.quadraticCurveTo(10, -14, -16, -4); c.lineTo(-26, -12 + tail); c.lineTo(-22, 0); c.lineTo(-26, 10 + tail); c.lineTo(-16, 4); c.quadraticCurveTo(8, 12, 24, 0); c.fill();
      c.fillStyle = '#e7f5ff'; c.beginPath(); c.moveTo(22, 1); c.quadraticCurveTo(6, 10, -12, 3); c.quadraticCurveTo(6, 4, 22, 1); c.fill();
      c.fillStyle = '#5c7cfa'; c.beginPath(); c.moveTo(0, -8); c.lineTo(-6, -20); c.lineTo(8, -9); c.fill();
      c.fillStyle = '#fff'; for (var i = 0; i < 4; i++) { c.beginPath(); c.moveTo(12 + i * 2.5, 3); c.lineTo(13 + i * 2.5, 6); c.lineTo(14 + i * 2.5, 3); c.fill(); }
      eye(c, 15, -3, 2.2); c.strokeStyle = '#4263eb'; c.lineWidth = 1; for (var g = 0; g < 3; g++) { c.beginPath(); c.moveTo(6 - g * 3, -3); c.lineTo(5 - g * 3, 2); c.stroke(); }
    }
    c.restore();
  }
  // ---------- shooters ----------
  var SHOOTERS = {
    alienturret: function (c, t, ch) { c.fillStyle = '#495057'; rr(c, -12, -12, 24, 12, 3); c.fill(); c.fillStyle = '#69db7c'; c.beginPath(); c.arc(0, -12, 10, Math.PI, 0); c.fill(); c.fillStyle = '#343a40'; c.fillRect(4, -20, 14, 5); glowEye(c, 0, -16, 2.5 + ch * 2, '#d8f5a2'); },
    skelgunner: function (c, t, ch) { WALKERS.skeleton(c, 0); c.fillStyle = '#495057'; c.fillRect(8, -22, 16, 5); circ(c, 24, -19.5, 2.8 + ch * 1.5, ch > 0.6 ? '#ff922b' : '#212529'); c.fillStyle = '#7a4a2a'; c.fillRect(6, -19, 5, 7); },
    ninjathrower: function (c, t, ch) { WALKERS.ninja(c, 0); c.save(); c.translate(13, -24); c.rotate(t * 10); c.fillStyle = '#ced4da'; star(c, 0, 0, 5 + ch * 2); c.restore(); },
    demoncaster: function (c, t, ch) { biped(c, 0, { body: '#5f3dc4', dark: '#2b1a6b', head: '#b02e4a', headR: 8 }); c.fillStyle = '#2b1a6b'; c.beginPath(); c.moveTo(-8, -33); c.lineTo(2, -46); c.lineTo(12, -33); c.fill(); glowEye(c, 5, -29, 1.8, '#ffd43b'); var g = c.createRadialGradient(14, -18, 1, 14, -18, 10); g.addColorStop(0, '#fff3bf'); g.addColorStop(0.5, '#ff6b35'); g.addColorStop(1, 'rgba(255,80,40,0)'); c.fillStyle = g; c.beginPath(); c.arc(14, -18, 5 + ch * 6, 0, TAU); c.fill(); },
    sparkmon: function (c, t, ch) { // round teal storm-puff with a crystal horn
      shadow(c, 12); var y = -14 + Math.sin(t * 3) * 1.5;
      c.fillStyle = '#0ca678'; for (var i = 0; i < 7; i++) { var a = Math.PI + i / 6 * Math.PI; c.beginPath(); c.arc(Math.cos(a) * 10, y + Math.sin(a) * 9, 5.5, 0, TAU); c.fill(); }
      circ(c, 0, y, 11, '#20c997'); c.fillStyle = '#e6fcf5'; c.beginPath(); c.ellipse(2, y + 4, 7, 4.5, 0, 0, TAU); c.fill();
      c.fillStyle = '#a5d8ff'; c.beginPath(); c.moveTo(-2, y - 9); c.lineTo(2, y - 22 - ch * 3); c.lineTo(5, y - 9); c.fill();
      c.fillStyle = '#212529'; c.beginPath(); c.ellipse(6, y - 2, 2.2, 3, 0, 0, TAU); c.fill(); circ(c, 6.6, y - 3, 0.8, '#fff');
      if (ch > 0.4) { c.strokeStyle = '#d0ebff'; c.lineWidth = 2; for (var k = 0; k < 3; k++) { var b = t * 10 + k * 2; c.beginPath(); c.moveTo(Math.cos(b) * 15, y + Math.sin(b) * 15); c.lineTo(Math.cos(b) * 20, y + Math.sin(b) * 20); c.stroke(); } }
    },
    demoneye: function (c, t, ch) { var y = -18 + Math.sin(t * 2) * 4; c.fillStyle = 'rgba(176,76,255,.3)'; c.beginPath(); c.arc(0, y, 18 + ch * 4, 0, TAU); c.fill(); c.fillStyle = '#f8f0fc'; c.beginPath(); c.arc(0, y, 12, 0, TAU); c.fill(); c.strokeStyle = '#c2255c'; c.lineWidth = 1; for (var i = 0; i < 5; i++) { var a = i * 1.3; c.beginPath(); c.moveTo(Math.cos(a) * 12, y + Math.sin(a) * 12); c.lineTo(Math.cos(a) * 7, y + Math.sin(a) * 7); c.stroke(); } circ(c, 4, y, 6, '#c2255c'); c.fillStyle = '#111'; c.beginPath(); c.ellipse(5, y, 1.8, 5, 0, 0, TAU); c.fill(); c.fillStyle = '#5a2a6a'; for (var k = 0; k < 3; k++) { c.beginPath(); c.moveTo(-6 + k * 6, y + 10); c.quadraticCurveTo(-8 + k * 6 + Math.sin(t * 5 + k) * 3, y + 20, -6 + k * 6, y + 26); c.lineTo(-4 + k * 6, y + 10); c.fill(); } },
    turret: function (c, t, ch) { c.fillStyle = '#343a40'; rr(c, -12, -10, 24, 10, 2); c.fill(); c.fillStyle = '#868e96'; c.beginPath(); c.arc(0, -10, 11, Math.PI, 0); c.fill(); c.fillStyle = '#495057'; c.fillRect(4, -18, 16, 5); glowEye(c, 20, -15.5, 1.5 + ch * 3, '#ff2d55'); glowEye(c, -2, -14, 2, '#ff2d55'); },
    webbot: function (c, t, ch) { shadow(c, 14); var st = Math.sin(t * 12) * 2; c.strokeStyle = '#212529'; c.lineWidth = 2.5; for (var i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-4, -12); c.quadraticCurveTo(-12 - i * 2, -22 + i * 3, -14 - i * 2, -1 + (i % 2 ? st : -st)); c.moveTo(4, -12); c.quadraticCurveTo(12 + i * 2, -22 + i * 3, 14 + i * 2, -1 + (i % 2 ? -st : st)); c.stroke(); } c.fillStyle = '#495057'; c.beginPath(); c.ellipse(0, -14, 11, 9, 0, 0, TAU); c.fill(); for (var e = 0; e < 4; e++) glowEye(c, -4 + e * 2.8, -16 - (e % 2), 1.2, '#ff2d55'); if (ch > 0.5) { c.strokeStyle = '#fff'; c.lineWidth = 1; c.beginPath(); c.arc(10, -12, 4 * ch, 0, TAU); c.stroke(); } },
    puffer: function (c, t, ch) { var y = -16 + Math.sin(t * 2.5) * 3, r = 10 + ch * 4; c.fillStyle = '#ffd43b'; for (var i = 0; i < 12; i++) { var a = i / 12 * TAU; c.beginPath(); c.moveTo(Math.cos(a - 0.2) * r, y + Math.sin(a - 0.2) * r); c.lineTo(Math.cos(a) * (r + 6), y + Math.sin(a) * (r + 6)); c.lineTo(Math.cos(a + 0.2) * r, y + Math.sin(a + 0.2) * r); c.fill(); } circ(c, 0, y, r, '#fcc419'); c.fillStyle = '#fff3bf'; c.beginPath(); c.ellipse(2, y + 4, r * 0.6, r * 0.4, 0, 0, TAU); c.fill(); eye(c, 5, y - 3, 2.6); },
    spotcannon: function (c, t, ch) { c.fillStyle = '#343a40'; c.fillRect(-2, -18, 4, 18); c.fillRect(-10, -2, 20, 3); c.save(); c.translate(0, -20); c.rotate(-0.2); c.fillStyle = '#212529'; rr(c, -9, -7, 22, 14, 3); c.fill(); circ(c, 13, 0, 6, ch > 0.4 ? '#fff9db' : '#ffd43b'); c.restore(); }
  };
  function drawShooter(c, kind, x, y, dir, t, charge) { c.save(); c.translate(x, y); c.scale(dir, 1); (SHOOTERS[kind] || SHOOTERS.turret)(c, t, charge || 0); c.restore(); }
  function drawAmbusher(c, kind, x, y, dir, t, hidden, air) {
    c.save(); c.translate(x, y);
    if (hidden) { // a bamboo clump with a pair of eyes peeking out
      bamboo(c, -10, 0, 58, t, 0.2); bamboo(c, 2, 0, 66, t, 0.5); bamboo(c, 12, 0, 52, t, 0.8);
      c.fillStyle = '#3b8a3e'; c.beginPath(); c.ellipse(-2, -24, 16, 9, 0, 0, TAU); c.fill();
      if (Math.sin(t * 1.3 + x) > -0.4) { c.fillStyle = '#fff'; c.fillRect(-4, -27, 3, 2); c.fillRect(2, -27, 3, 2); }
    } else { c.scale(dir, 1); if (air) c.rotate(Math.sin(t * 20) * 0.3); WALKERS.ninja(c, t); }
    c.restore();
  }
  // ---------- critters (catchable, companions) ----------
  var CRIT = [['#8ce99a', '#2f9e44'], ['#74c0fc', '#1c7ed6'], ['#ffa94d', '#e8590c'], ['#d0bfff', '#7048e8']];
  /** Original critters: a round puff with a different crest per variant (leaf, droplet fin, flame tuft, star antenna). */
  function drawCritter(c, v, x, y, dir, t, team) {
    var col = CRIT[v % 4], hop = Math.abs(Math.sin(t * (team ? 6 : 4))) * (team ? 3 : 5);
    c.save(); c.translate(x, y); c.scale(dir * (team ? 0.8 : 1), team ? 0.8 : 1);
    if (!team) shadow(c, 10);
    c.translate(0, -hop);
    // crest
    switch (v % 4) {
      case 0: c.fillStyle = '#2f9e44'; c.fillRect(-1, -24, 2, 6); c.fillStyle = '#69db7c'; c.beginPath(); c.ellipse(-5, -26, 6, 3, -0.5, 0, TAU); c.ellipse(5, -27, 6, 3, 0.5, 0, TAU); c.fill(); break;
      case 1: c.fillStyle = '#4dabf7'; c.beginPath(); c.moveTo(-4, -19); c.quadraticCurveTo(0, -32, 6, -19); c.fill(); break;
      case 2: for (var f = 0; f < 3; f++) { c.fillStyle = ['#ffd43b', '#ff922b', '#fa5252'][f]; c.beginPath(); c.moveTo(-5 + f, -18); c.quadraticCurveTo(-3 + f * 2 + Math.sin(t * 12 + f) * 2, -30 + f * 3, 5 - f, -18); c.fill(); } break;
      case 3: c.strokeStyle = '#7048e8'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(1, -19); c.quadraticCurveTo(4, -26, 2, -30); c.stroke(); c.fillStyle = '#fcc419'; star(c, 2, -31, 4.5); break;
    }
    c.fillStyle = col[1]; c.beginPath(); c.ellipse(0, -10, 12, 10.5, 0, 0, TAU); c.fill();
    c.fillStyle = col[0]; c.beginPath(); c.ellipse(-1, -11, 11, 9.5, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(1, -6, 6, 3.5, 0, 0, TAU); c.fill();
    c.fillStyle = '#212529'; c.beginPath(); c.ellipse(3, -12, 1.8, 2.6, 0, 0, TAU); c.ellipse(8, -12, 1.6, 2.4, 0, 0, TAU); c.fill();
    circ(c, 3.5, -13, 0.8, '#fff'); circ(c, 8.4, -13, 0.7, '#fff');
    c.strokeStyle = '#212529'; c.lineWidth = 1; c.beginPath(); c.arc(5.5, -8.5, 1.6, 0.2, Math.PI - 0.2); c.stroke();
    c.fillStyle = col[1]; c.beginPath(); c.ellipse(-9, -2, 4, 2.5, 0, 0, TAU); c.ellipse(6, -1, 4, 2.5, 0, 0, TAU); c.fill(); // feet
    if (team) { c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1.2; c.beginPath(); c.arc(0, -10, 15 + Math.sin(t * 5), 0, TAU); c.stroke(); }
    c.restore();
  }
  // ---------- tornado / whirlpool ----------
  function drawTornado(c, kind, x, y, t) {
    c.save(); c.translate(x, y);
    var col = kind === 'whirlpool' ? [180, 230, 255] : [230, 200, 150];
    for (var i = 0; i < 14; i++) {
      var k = i / 13, yy = -k * 130, w = 10 + k * 46, off = Math.sin(t * 5 + i * 0.6) * (6 + k * 10);
      c.strokeStyle = 'rgba(' + col.join(',') + ',' + (0.25 + 0.35 * (1 - k)) + ')'; c.lineWidth = 4 + k * 3;
      c.beginPath(); c.ellipse(off, yy, w / 2, 4 + k * 3, 0, (t * 6 + i) % TAU, (t * 6 + i) % TAU + 4.2); c.stroke();
    }
    for (var d = 0; d < 6; d++) { var a = t * 7 + d, r = 14 + (d % 3) * 14, h = -((t * 60 + d * 25) % 130); c.fillStyle = 'rgba(' + col.join(',') + ',.8)'; c.fillRect(Math.cos(a) * r * (0.4 - h / 260), h, 3, 3); }
    c.restore();
  }
  // ---------- items / traps ----------
  function drawItem(c, it, t, W) {
    var x = it.x, y = it.y;
    switch (it.type) {
      case 'tele':
        c.save(); c.translate(x, y);
        c.fillStyle = '#495057'; rr(c, -20, -8, 40, 8, 3); c.fill(); c.fillStyle = '#212529'; rr(c, -16, -10, 32, 4, 2); c.fill();
        var g = c.createLinearGradient(0, -110, 0, -8); g.addColorStop(0, 'rgba(120,230,255,0)'); g.addColorStop(1, 'rgba(120,230,255,.55)'); c.fillStyle = g; c.fillRect(-16, -110, 32, 102);
        for (var i = 0; i < 4; i++) { var ph = ((t * 0.8 + i / 4) % 1); c.strokeStyle = 'rgba(190,245,255,' + (1 - ph) + ')'; c.lineWidth = 2; c.beginPath(); c.ellipse(0, -10 - ph * 90, 16, 4, 0, 0, TAU); c.stroke(); }
        c.fillStyle = '#e7f5ff'; c.font = '900 10px system-ui'; c.textAlign = 'center'; c.fillText('WARP', 0, -116);
        c.restore(); break;
      case 'seal':
        c.save(); c.translate(x, y - 3); c.scale(1, 0.32);
        var on = it.glow > 0, col = W.seal === 'banish' ? '#ff6b9a' : '#ffd43b';
        c.strokeStyle = col; c.globalAlpha = on ? 1 : 0.75 + 0.25 * Math.sin(t * 3); c.lineWidth = 3;
        c.beginPath(); c.arc(0, 0, 22, 0, TAU); c.stroke(); c.lineWidth = 1.8; c.beginPath(); c.arc(0, 0, 15, 0, TAU); c.stroke();
        c.save(); c.rotate(t * (on ? 6 : 1)); c.beginPath(); for (var k = 0; k < 6; k++) { var a = k / 6 * TAU; c.lineTo(Math.cos(a) * 15, Math.sin(a) * 15); } c.closePath(); c.stroke();
        for (var r = 0; r < 8; r++) { var b = r / 8 * TAU; c.fillStyle = col; c.fillRect(Math.cos(b) * 19 - 1.5, Math.sin(b) * 19 - 1.5, 3, 3); } c.restore();
        c.restore();
        c.fillStyle = rgba(col, on ? 0.45 : 0.18); c.beginPath(); c.moveTo(x - 20, y - 3); c.lineTo(x - 12, y - 40 - (on ? 40 : 0)); c.lineTo(x + 12, y - 40 - (on ? 40 : 0)); c.lineTo(x + 20, y - 3); c.fill();
        break;
      case 'boost':
        c.save(); c.translate(x, y);
        c.fillStyle = '#212529'; rr(c, -19, -5, 38, 5, 2); c.fill();
        for (var j = 0; j < 3; j++) { var ph2 = (t * 3 + j / 3) % 1; c.fillStyle = 'rgba(255,212,59,' + (0.4 + 0.6 * (1 - ph2)) + ')'; c.beginPath(); c.moveTo(-14 + j * 10, -5); c.lineTo(-8 + j * 10, -2.5); c.lineTo(-14 + j * 10, 0); c.fill(); }
        c.restore(); break;
      case 'curse':
        var yy = y + Math.sin(t * 3 + x) * 3; c.fillStyle = 'rgba(176,76,255,.3)'; c.beginPath(); c.arc(x, yy, 16 + Math.sin(t * 6) * 2, 0, TAU); c.fill();
        var g2 = c.createRadialGradient(x - 3, yy - 3, 1, x, yy, 10); g2.addColorStop(0, '#f3d9ff'); g2.addColorStop(0.5, '#9c36b5'); g2.addColorStop(1, '#3b0a45'); c.fillStyle = g2; c.beginPath(); c.arc(x, yy, 10, 0, TAU); c.fill();
        c.fillStyle = '#f3d9ff'; c.font = 'bold 10px system-ui'; c.textAlign = 'center'; c.fillText('☠', x, yy + 4); break;
      case 'token':
        var ty = y + Math.sin(t * 3) * 3; c.save(); c.translate(x, ty); c.scale(Math.abs(Math.cos(t * 2.5)) * 0.8 + 0.2, 1);
        c.fillStyle = 'rgba(255,212,59,.3)'; c.beginPath(); c.arc(0, 0, 18, 0, TAU); c.fill(); circ(c, 0, 0, 12, '#1c7ed6'); c.strokeStyle = '#ffd43b'; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 12, 0, TAU); c.stroke(); c.fillStyle = '#ffd43b'; star(c, 0, 0, 7);
        c.restore(); break;
    }
  }
  function drawTrap(c, tr, t, W) {
    if (tr.type === 'laser') {
      var top = tr.y - 3 * T;
      c.fillStyle = '#343a40'; rr(c, tr.x - 9, tr.y - 8, 18, 8, 2); c.fill(); rr(c, tr.x - 9, top, 18, 8, 2); c.fill();
      circ(c, tr.x, tr.y - 8, 3, tr.on ? '#ff2d55' : tr.warn ? '#ffd43b' : '#5c1a24'); circ(c, tr.x, top + 8, 3, tr.on ? '#ff2d55' : tr.warn ? '#ffd43b' : '#5c1a24');
      if (tr.on) { c.fillStyle = 'rgba(255,45,85,.3)'; c.fillRect(tr.x - 7, top + 8, 14, 3 * T - 16); c.fillStyle = 'rgba(255,200,210,.95)'; c.fillRect(tr.x - 2 + Math.sin(t * 40) * 0.6, top + 8, 4, 3 * T - 16); }
      else if (tr.warn && Math.sin(t * 40) > 0) { c.fillStyle = 'rgba(255,212,59,.35)'; c.fillRect(tr.x - 1, top + 8, 2, 3 * T - 16); }
    } else if (tr.type === 'dropper') {
      if (tr.state !== 'broken') {
        c.strokeStyle = '#495057'; c.lineWidth = 2; c.beginPath(); c.moveTo(tr.x, tr.y0 - 4); c.lineTo(tr.x, tr.state === 'idle' ? tr.y : tr.y0 + 2); c.stroke();
        c.fillStyle = '#495057'; c.fillRect(tr.x - 22, tr.y0 - 6, 44, 4);
        c.save(); c.translate(tr.x, tr.y + (tr.state === 'idle' ? Math.sin(t * 2 + tr.x) * 1 : 0)); if (tr.state === 'idle') c.rotate(Math.sin(t * 1.5 + tr.x) * 0.06);
        c.fillStyle = '#212529'; rr(c, -12, 0, 24, 18, 4); c.fill(); c.fillStyle = '#868e96'; c.fillRect(-14, 2, 28, 3);
        c.fillStyle = '#fff3bf'; c.beginPath(); c.ellipse(0, 18, 10, 3, 0, 0, TAU); c.fill();
        if (tr.state === 'idle') { c.fillStyle = 'rgba(255,243,191,.12)'; c.beginPath(); c.moveTo(-10, 18); c.lineTo(-40, 160); c.lineTo(40, 160); c.lineTo(10, 18); c.fill(); }
        c.restore();
      } else { c.fillStyle = '#212529'; c.save(); c.translate(tr.x, tr.y + 18); c.rotate(0.3); rr(c, -12, -6, 24, 10, 3); c.fill(); c.restore(); }
    }
  }
  function drawShot(c, s, t, mine) {
    c.save(); c.translate(s.x, s.y);
    switch (s.kind) {
      case 'star': case 'shuriken': c.rotate(s.rot || t * 20); c.fillStyle = s.kind === 'star' ? '#e9ecef' : '#adb5bd'; star(c, 0, 0, 8); circ(c, 0, 0, 2, '#495057'); break;
      case 'qi': var g = c.createRadialGradient(0, 0, 1, 0, 0, 13); g.addColorStop(0, '#fff'); g.addColorStop(0.4, '#7fffd4'); g.addColorStop(1, 'rgba(32,178,154,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 13, 0, TAU); c.fill(); c.fillStyle = 'rgba(127,255,212,.35)'; c.fillRect(-s.dir * 22, -3, s.dir * 18, 6); break;
      case 'orb': c.rotate(s.rot); circ(c, 0, 0, 7.5, '#1c7ed6'); c.fillStyle = '#e7f5ff'; c.beginPath(); c.arc(0, 0, 7.5, 0, Math.PI); c.fill(); c.fillStyle = '#fab005'; c.fillRect(-7.5, -1.2, 15, 2.4); circ(c, 0, 0, 2.6, '#fab005'); circ(c, 0, 0, 1.3, '#fff'); break;
      case 'talisman': c.rotate(Math.sin(t * 20) * 0.3); c.fillStyle = '#ffe066'; c.fillRect(-5, -9, 10, 18); c.strokeStyle = '#c92a2a'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-2, -6); c.lineTo(2, -3); c.lineTo(-2, 0); c.lineTo(2, 3); c.lineTo(-2, 6); c.stroke(); break;
      case 'shield': c.rotate(s.rot); c.fillStyle = 'rgba(77,171,247,.35)'; c.beginPath(); c.arc(0, 0, 15, 0, TAU); c.fill(); c.fillStyle = '#1864ab'; c.beginPath(); for (var i = 0; i < 6; i++) { var a = i / 6 * TAU; c.lineTo(Math.cos(a) * 11, Math.sin(a) * 11); } c.closePath(); c.fill(); c.strokeStyle = '#fcc419'; c.lineWidth = 2.5; c.stroke(); c.fillStyle = '#fcc419'; circ(c, 0, 0, 4, '#fcc419'); break;
      case 'web': c.rotate(s.rot * 0.3); c.strokeStyle = '#fff'; c.lineWidth = 1.3; for (var w = 0; w < 4; w++) { c.rotate(Math.PI / 4); c.beginPath(); c.moveTo(-9, 0); c.lineTo(9, 0); c.stroke(); } c.beginPath(); c.arc(0, 0, 4, 0, TAU); c.stroke(); c.beginPath(); c.arc(0, 0, 8, 0, TAU); c.stroke(); break;
      case 'laser': c.fillStyle = mine ? 'rgba(255,60,60,.4)' : 'rgba(255,45,85,.4)'; c.fillRect(-18, -4, 36, 8); c.fillStyle = '#ffe3e3'; c.fillRect(-18, -1.5, 36, 3); break;
      case 'cannonball': circ(c, 0, 0, 6.5, '#212529'); circ(c, -2, -2, 2, '#495057'); break;
      case 'fireball': case 'plasma': case 'beam': case 'spark': case 'cursebolt': case 'spine':
        var cc = { fireball: ['#fff3bf', '#ff6b35'], plasma: ['#f4fce3', '#69db7c'], beam: ['#fff', '#ffd43b'], spark: ['#fff', '#fcc419'], cursebolt: ['#f3d9ff', '#b04cff'], spine: ['#fff', '#ffd43b'] }[s.kind];
        var g3 = c.createRadialGradient(0, 0, 1, 0, 0, 10); g3.addColorStop(0, cc[0]); g3.addColorStop(0.5, cc[1]); g3.addColorStop(1, rgba(cc[1], 0)); c.fillStyle = g3; c.beginPath(); c.arc(0, 0, 10, 0, TAU); c.fill(); break;
      default: circ(c, 0, 0, 5, '#fff');
    }
    c.restore();
  }
  function drawZap(c, z, t) {
    var col = CRIT[z.v % 4][0]; c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.moveTo(z.x1, z.y1);
    for (var i = 1; i < 6; i++) { var k = i / 6; c.lineTo(z.x1 + (z.x2 - z.x1) * k + (Math.random() - 0.5) * 12, z.y1 + (z.y2 - z.y1) * k + (Math.random() - 0.5) * 12); }
    c.lineTo(z.x2, z.y2); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 1; c.stroke();
  }
  function drawWebbed(c, x, y, t) { c.save(); c.translate(x, y); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.2; for (var i = 0; i < 6; i++) { c.rotate(Math.PI / 6 * 2); c.beginPath(); c.moveTo(0, 0); c.lineTo(18, 0); c.stroke(); } for (var r = 6; r <= 18; r += 6) { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); } c.restore(); }
  function drawAura(c, x, y, t, col) { c.strokeStyle = rgba(col, 0.6); c.lineWidth = 2; for (var i = 0; i < 3; i++) { var a = t * 4 + i * 2.1; c.beginPath(); c.arc(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 22 + i * 3, a, a + 2); c.stroke(); } }
  function drawMover(c, m, W, t) {
    c.save(); c.translate(m.x, m.y);
    if (W.boats) { // little sand ship
      var bob = Math.sin(t * 3 + m.x0) * 1.5; c.translate(0, bob);
      c.fillStyle = '#5c3a1e'; c.beginPath(); c.moveTo(-6, 0); c.lineTo(m.w + 6, 0); c.lineTo(m.w - 8, 22); c.lineTo(8, 22); c.closePath(); c.fill();
      c.fillStyle = '#8b5a2b'; c.fillRect(-6, 0, m.w + 12, 5); c.fillStyle = '#3e2512'; for (var i = 0; i < 4; i++) circ(c, 22 + i * 24, 12, 2.5, '#3e2512');
      c.fillStyle = '#5c3a1e'; c.fillRect(m.w / 2 - 2, -58, 4, 58);
      c.fillStyle = '#f1e7d0'; c.beginPath(); c.moveTo(m.w / 2 + 2, -54); c.quadraticCurveTo(m.w / 2 + 30 + Math.sin(t * 2) * 3, -36, m.w / 2 + 2, -14); c.fill();
      c.fillStyle = '#212529'; c.beginPath(); c.moveTo(m.w / 2 + 2, -58); c.lineTo(m.w / 2 + 18, -54); c.lineTo(m.w / 2 + 2, -50); c.fill(); c.fillStyle = '#fff'; c.font = 'bold 5px system-ui'; c.fillText('☠', m.w / 2 + 5, -52);
    } else { // floating log
      var b2 = Math.sin(t * 2.5 + m.x0) * 1.5; c.translate(0, b2 + 2);
      c.fillStyle = '#6b4226'; rr(c, 0, 0, m.w, 15, 7); c.fill(); c.fillStyle = '#8b5a2b'; rr(c, 0, 0, m.w, 6, 3); c.fill();
      c.fillStyle = '#c69c6d'; c.beginPath(); c.ellipse(m.w - 4, 7.5, 4, 7, 0, 0, TAU); c.fill(); c.strokeStyle = '#8b5a2b'; c.lineWidth = 1; c.beginPath(); c.ellipse(m.w - 4, 7.5, 2, 4, 0, 0, TAU); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(8 + Math.sin(t * 3) * 4, 14, 14, 2);
    }
    c.restore();
  }

  // ---------- the player in a kart, sheep extras ----------
  var baseSheep = RD.drawSheep;
  function drawSheep(c, x, y, o) {
    o = o || {}; var s = o.scale || 1, dir = o.dir || 1;
    if (o.cape) { c.save(); c.translate(x, y); c.scale(s * dir, s); var fl = Math.sin((o.t || 0) * 10) * 3 + (o.air ? -4 : 0); c.fillStyle = '#e03131'; c.beginPath(); c.moveTo(4, -30); c.quadraticCurveTo(-18, -26 + fl, -28, -8 + fl); c.lineTo(-14, -6); c.quadraticCurveTo(-6, -18, 6, -22); c.fill(); c.restore(); }
    baseSheep(c, x, y, o);
    if (!(o.mask || o.helmet || o.swim || o.cape || o.robe)) return;
    c.save(); c.translate(x, y); c.scale(s * dir, s); c.translate(15, -23);
    if (o.mask === 'ninja') { c.fillStyle = '#212529'; c.fillRect(-7, -5, 14, 3.5); c.beginPath(); c.moveTo(-7, -4); c.lineTo(-17, -8 + Math.sin((o.t || 0) * 9) * 3); c.lineTo(-16, -3); c.fill(); }
    if (o.cape) { c.fillStyle = '#1c7ed6'; c.fillRect(-1, -3, 10, 3); }
    if (o.robe) { c.fillStyle = '#fff'; circ(c, -1, -11, 3.5, '#2b2b33'); c.fillStyle = '#fab005'; c.fillRect(-3, -9, 4, 1.5); }
    if (o.helmet || o.swim) { c.strokeStyle = 'rgba(220,245,255,.9)'; c.lineWidth = 1.6; c.fillStyle = 'rgba(200,240,255,.22)'; c.beginPath(); c.arc(1, -1, 13, 0, TAU); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(-4, -7, 3, 1.6, -0.6, 0, TAU); c.fill(); if (o.swim) { c.strokeStyle = '#fab005'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-6, -12); c.lineTo(-6, -22); c.stroke(); } }
    c.restore();
  }
  function drawKart(c, x, y, o, boosting) {
    var t = o.t || 0, dir = o.dir || 1;
    c.save(); c.translate(x, y); c.scale(dir, 1);
    if (boosting) { for (var i = 0; i < 3; i++) { c.fillStyle = ['#fff3bf', '#ffd43b', '#ff6b35'][i]; c.beginPath(); c.moveTo(-24, -12); c.lineTo(-34 - i * 6 - Math.random() * 8, -9); c.lineTo(-24, -6); c.fill(); } }
    c.restore();
    var so = {}; for (var k in o) so[k] = o[k]; so.scale = 0.72; so.noShadow = true; so.air = true; so.squash = 0;
    baseSheep(c, x - dir * 2, y - 10, so);
    c.save(); c.translate(x, y); c.scale(dir, 1); if (o.flash) c.globalAlpha = 0.45;
    var bump = o.air ? 0 : Math.abs(Math.sin((o.phase || 0) * 2)) * 0.8; c.translate(0, -bump);
    kartBody(c, t, '#f03e3e', '#fff');
    c.fillStyle = '#212529'; c.beginPath(); c.arc(16, -16, 3.5, 0, TAU); c.fill(); // steering wheel
    c.restore();
  }

  // ---------- goals ----------
  var baseGoal = RD.drawGoal;
  function drawGoal(c, x, y, W, t, reached) {
    var kind = W.goal; if (!kind) return baseGoal(c, x, y, W, t, reached);
    c.save(); c.translate(x, y);
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(40, 0, 60, 6, 0, 0, TAU); c.fill();
    var open = reached ? 1 : 0;
    function door(col, frame) { c.fillStyle = '#120d1a'; c.fillRect(14, -66, 52, 66); c.fillStyle = col; c.fillRect(14, -66, 26 * (1 - open * 0.85), 66); c.fillRect(66 - 26 * (1 - open * 0.85), -66, 26 * (1 - open * 0.85), 66); c.strokeStyle = frame || '#fff'; c.lineWidth = 3; c.strokeRect(14, -66, 52, 66); }
    function label(txt, yy, col) { c.fillStyle = col || '#fff'; c.font = '900 12px system-ui'; c.textAlign = 'center'; c.fillText(txt, 40, yy); }
    switch (kind) {
      case 'rocket':
        c.fillStyle = '#dee2e6'; c.beginPath(); c.moveTo(10, 0); c.lineTo(10, -120); c.quadraticCurveTo(40, -190, 70, -120); c.lineTo(70, 0); c.fill();
        c.fillStyle = '#e03131'; c.beginPath(); c.moveTo(40, -178); c.quadraticCurveTo(56, -160, 64, -138); c.lineTo(16, -138); c.quadraticCurveTo(24, -160, 40, -178); c.fill();
        c.beginPath(); c.moveTo(10, -40); c.lineTo(-10, 0); c.lineTo(10, 0); c.fill(); c.beginPath(); c.moveTo(70, -40); c.lineTo(90, 0); c.lineTo(70, 0); c.fill();
        circ(c, 40, -110, 11, '#1864ab'); circ(c, 40, -110, 8, '#74c0fc'); door('#adb5bd', '#868e96');
        if (reached) { c.fillStyle = 'rgba(255,170,60,.8)'; c.beginPath(); c.moveTo(18, 0); c.lineTo(40, 30 + Math.random() * 20); c.lineTo(62, 0); c.fill(); }
        label('HOME', -128, '#212529'); break;
      case 'sub':
        c.fillStyle = '#fcc419'; c.beginPath(); c.ellipse(40, -50, 62, 40, 0, 0, TAU); c.fill(); c.fillRect(24, -112, 32, 30); c.fillStyle = '#f08c00'; c.fillRect(36, -130, 6, 20); c.fillRect(36, -130, 16, 5);
        circ(c, 0, -56, 9, '#1864ab'); circ(c, 84, -56, 9, '#1864ab'); door('#e67700', '#fff');
        c.fillStyle = '#868e96'; c.save(); c.translate(-26, -50); c.rotate(t * 6); c.fillRect(-2, -12, 4, 24); c.restore(); label('DOCK', -86, '#5c3d00'); break;
      case 'ship':
        c.fillStyle = '#5c3a1e'; c.beginPath(); c.moveTo(-30, -60); c.lineTo(110, -60); c.lineTo(92, 0); c.lineTo(-12, 0); c.closePath(); c.fill(); c.fillStyle = '#8b5a2b'; c.fillRect(-30, -64, 140, 6);
        c.fillStyle = '#3e2512'; c.fillRect(38, -200, 5, 140); c.fillStyle = '#f1e7d0'; c.beginPath(); c.moveTo(43, -190); c.quadraticCurveTo(90 + Math.sin(t * 2) * 4, -150, 43, -100); c.fill(); c.beginPath(); c.moveTo(38, -180); c.quadraticCurveTo(0, -150, 38, -110); c.fill();
        c.fillStyle = '#212529'; c.fillRect(43, -214, 26, 16); c.fillStyle = '#fff'; c.font = 'bold 11px system-ui'; c.fillText('☠', 50, -202);
        door('#7a4a2a', '#c69c6d'); label('ALL ABOARD', -72, '#f1e7d0'); break;
      case 'pagoda':
        c.fillStyle = '#8a3b2e'; c.fillRect(0, -70, 80, 70); for (var p = 0; p < 3; p++) { var yy = -70 - p * 34, wv = 66 - p * 14; c.fillStyle = '#2b2b33'; c.beginPath(); c.moveTo(40 - wv, yy + 4); c.quadraticCurveTo(40, yy - 14, 40 + wv, yy + 4); c.lineTo(40 + wv - 10, yy - 4); c.lineTo(40 - wv + 10, yy - 4); c.fill(); if (p < 2) { c.fillStyle = '#a63d2f'; c.fillRect(40 - wv + 22, yy - 30, (wv - 22) * 2, 26); } }
        c.fillStyle = '#ffd43b'; circ(c, 40, -176, 4, '#ffd43b'); door('#f1e7d0', '#2b2b33'); c.fillStyle = '#2b2b33'; c.fillRect(39, -66, 2, 66); break;
      case 'temple':
        c.fillStyle = '#c92a2a'; c.fillRect(-8, -110, 10, 110); c.fillRect(78, -110, 10, 110); c.fillStyle = '#2b2b33'; c.beginPath(); c.moveTo(-26, -112); c.quadraticCurveTo(40, -128, 106, -112); c.lineTo(100, -122); c.quadraticCurveTo(40, -142, -20, -122); c.fill(); c.fillStyle = '#c92a2a'; c.fillRect(-14, -100, 108, 8);
        c.fillStyle = 'rgba(255,240,180,' + (0.3 + 0.2 * Math.sin(t * 3)) + ')'; c.fillRect(14, -90, 52, 90); door('#e9c46a', '#c92a2a'); label('仙', -104, '#ffd43b'); break;
      case 'finishline':
        c.fillStyle = '#495057'; c.fillRect(-8, -130, 8, 130); c.fillRect(80, -130, 8, 130);
        for (var ix = 0; ix < 11; ix++) for (var iy = 0; iy < 3; iy++) { c.fillStyle = (ix + iy) % 2 ? '#fff' : '#212529'; c.fillRect(-8 + ix * 8.7, -140 + iy * 8, 8.7, 8); }
        for (var fx = 0; fx < 5; fx++) for (var fy = 0; fy < 2; fy++) { c.fillStyle = (fx + fy) % 2 ? '#fff' : '#212529'; c.fillRect(fx * 16, -12 + fy * 6, 16, 6); }
        label('FINISH', -148, '#fff'); if (reached) for (var q = 0; q < 2; q++) { c.fillStyle = 'rgba(255,255,255,.8)'; star(c, 20 + q * 40, -160 - Math.sin(t * 8 + q) * 6, 6); } break;
      case 'arena':
        c.fillStyle = '#f1e7d0'; c.beginPath(); c.moveTo(-20, 0); c.lineTo(-20, -80); c.quadraticCurveTo(40, -130, 100, -80); c.lineTo(100, 0); c.fill(); c.fillStyle = '#2f9e44'; c.beginPath(); c.moveTo(-20, -80); c.quadraticCurveTo(40, -130, 100, -80); c.lineTo(100, -70); c.quadraticCurveTo(40, -118, -20, -70); c.fill();
        circ(c, 40, -96, 9, '#fab005'); c.fillStyle = '#2f9e44'; star(c, 40, -96, 6); door('#8d6e63'); label('ARENA', -74, '#2b5a2b'); break;
      case 'shrine':
        c.fillStyle = '#2e1a24'; c.fillRect(0, -90, 80, 90); c.fillStyle = '#1a0e15'; c.beginPath(); c.moveTo(-18, -88); c.lineTo(40, -130); c.lineTo(98, -88); c.fill();
        var gl = c.createRadialGradient(40, -40, 5, 40, -40, 70); gl.addColorStop(0, 'rgba(255,240,250,' + (0.5 + 0.2 * Math.sin(t * 4)) + ')'); gl.addColorStop(1, 'rgba(255,107,154,0)'); c.fillStyle = gl; c.beginPath(); c.arc(40, -40, 70, 0, TAU); c.fill();
        door('#5c1a2c', '#ff9ec4'); c.fillStyle = '#ffe066'; c.fillRect(30, -104, 20, 12); c.fillStyle = '#c92a2a'; c.fillRect(38, -102, 4, 8); break;
      case 'stage':
        c.fillStyle = '#5f3dc4'; c.fillRect(-14, -120, 108, 120); c.fillStyle = '#c92a2a'; c.fillRect(-6, -104, 28, 104); c.fillRect(58, -104, 28, 104);
        c.fillStyle = '#212529'; c.fillRect(-20, -140, 120, 26); for (var bl = 0; bl < 12; bl++) circ(c, -14 + bl * 10, -144, 2.5, Math.sin(t * 8 + bl) > 0 ? '#fff3bf' : '#fab005');
        door('#c92a2a', '#ffd43b'); label('PREMIERE', -122, '#ffd43b'); break;
      case 'tower':
        c.fillStyle = '#343a40'; c.fillRect(0, -200, 80, 200); for (var wx = 0; wx < 3; wx++) for (var wy = 0; wy < 7; wy++) { c.fillStyle = hash(wx, wy) > 0.35 ? '#ffe066' : '#495057'; c.fillRect(8 + wx * 24, -190 + wy * 18, 16, 10); }
        c.fillStyle = '#1c7ed6'; c.beginPath(); c.arc(40, -214, 16, 0, TAU); c.fill(); c.fillStyle = '#ffd43b'; star(c, 40, -214, 10); door('#1c7ed6', '#ffd43b'); label('HERO HQ', -72, '#ffd43b'); break;
      default: c.restore(); return baseGoal(c, x, y, W, t, reached);
    }
    c.restore();
  }

  // ---------- decor ----------
  function bamboo(c, x, y, h, t, ph) { c.save(); c.translate(x, y); c.rotate(Math.sin(t * 1.2 + ph * 5) * 0.04); c.fillStyle = '#5c940d'; c.fillRect(-2.5, -h, 5, h); c.fillStyle = '#82c91e'; c.fillRect(-2.5, -h, 2, h); c.fillStyle = '#2b8a3e'; for (var j = 1; j < h / 14; j++) c.fillRect(-3.5, -j * 14, 7, 2); c.fillStyle = '#74b816'; c.beginPath(); c.ellipse(6, -h + 6, 8, 2.5, -0.5, 0, TAU); c.ellipse(-6, -h + 14, 7, 2.2, 0.6, 0, TAU); c.fill(); c.restore(); }
  var baseDecor = RD.drawDecor;
  var DECOR = {
    crater: function (c, W) { c.fillStyle = shade(W.top, -0.25); c.beginPath(); c.ellipse(0, 0, 14, 4, 0, Math.PI, 0); c.fill(); c.fillStyle = shade(W.top, 0.15); c.beginPath(); c.ellipse(0, -1, 10, 2.2, 0, Math.PI, 0); c.fill(); },
    moonrock: function (c, W) { c.fillStyle = W.rock; c.beginPath(); c.moveTo(-9, 0); c.lineTo(-6, -8); c.lineTo(3, -10); c.lineTo(9, -4); c.lineTo(10, 0); c.fill(); circ(c, -1, -5, 1.5, shade(W.rock, -0.25)); },
    flagpole: function (c, W, t) { c.fillStyle = '#ced4da'; c.fillRect(-1, -34, 2, 34); c.fillStyle = '#4dabf7'; c.fillRect(1, -34, 14, 9); c.fillStyle = '#fff'; star(c, 8, -29.5, 3); },
    rover: function (c, W, t) { c.fillStyle = '#ced4da'; rr(c, -12, -12, 24, 7, 2); c.fill(); circ(c, -8, -3, 3.5, '#495057'); circ(c, 0, -3, 3.5, '#495057'); circ(c, 8, -3, 3.5, '#495057'); c.fillStyle = '#868e96'; c.fillRect(4, -22, 2, 10); c.fillRect(2, -24, 8, 3); },
    antenna: function (c, W, t) { c.strokeStyle = '#adb5bd'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -28); c.moveTo(-6, 0); c.lineTo(0, -12); c.lineTo(6, 0); c.stroke(); circ(c, 0, -29, 2.5, Math.sin(t * 4) > 0 ? '#ff6b6b' : '#5c1a24'); c.beginPath(); c.arc(0, -22, 7, -2.4, -0.7); c.stroke(); },
    seaweed: function (c, W, t, x) { c.strokeStyle = '#2b8a3e'; c.lineWidth = 4; c.lineCap = 'round'; for (var i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(i * 4, 0); c.quadraticCurveTo(i * 4 + Math.sin(t * 2 + x + i) * 6, -14, i * 3 + Math.sin(t * 2 + x + i + 1) * 4, -26 - Math.abs(i) * 4); c.stroke(); } },
    coral: function (c, W, t, x, v) { c.strokeStyle = v > 0.5 ? '#ff8787' : '#f783ac'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -12); c.lineTo(-7, -20); c.moveTo(0, -12); c.lineTo(6, -22); c.moveTo(-3, -16); c.lineTo(-1, -24); c.stroke(); },
    shell: function (c) { c.fillStyle = '#ffd8a8'; c.beginPath(); c.arc(0, -4, 6, Math.PI, 0); c.fill(); c.strokeStyle = '#e8590c'; c.lineWidth = 1; for (var i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(0, -1); c.lineTo(i * 2.6, -9); c.stroke(); } },
    anemone: function (c, W, t, x) { c.strokeStyle = '#da77f2'; c.lineWidth = 2.5; c.lineCap = 'round'; for (var i = 0; i < 7; i++) { var a = -Math.PI / 2 + (i - 3) * 0.3; c.beginPath(); c.moveTo(0, -4); c.lineTo(Math.cos(a + Math.sin(t * 3 + i) * 0.15) * 13, -4 + Math.sin(a) * 13); c.stroke(); } circ(c, 0, -3, 5, '#9c36b5'); },
    chest: function (c) { c.fillStyle = '#8b5a2b'; rr(c, -10, -12, 20, 12, 2); c.fill(); c.fillStyle = '#6b4226'; c.beginPath(); c.arc(0, -12, 10, Math.PI, 0); c.fill(); c.fillStyle = '#fcc419'; c.fillRect(-10, -9, 20, 2); c.fillRect(-2, -12, 4, 5); },
    anchor: function (c) { c.strokeStyle = '#495057'; c.lineWidth = 3; c.lineCap = 'round'; c.save(); c.rotate(0.4); c.beginPath(); c.moveTo(0, -2); c.lineTo(0, -24); c.moveTo(-6, -18); c.lineTo(6, -18); c.moveTo(-8, -6); c.quadraticCurveTo(0, 2, 8, -6); c.stroke(); c.beginPath(); c.arc(0, -27, 3, 0, TAU); c.stroke(); c.restore(); },
    barrel: function (c) { c.fillStyle = '#8b5a2b'; rr(c, -8, -18, 16, 18, 5); c.fill(); c.fillStyle = '#495057'; c.fillRect(-8, -15, 16, 2); c.fillRect(-8, -5, 16, 2); },
    lantern: function (c, W, t) { c.strokeStyle = '#3c3026'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -30); c.lineTo(8, -30); c.stroke(); var g = c.createRadialGradient(8, -22, 1, 8, -22, 14); g.addColorStop(0, 'rgba(255,200,120,.6)'); g.addColorStop(1, 'rgba(255,160,80,0)'); c.fillStyle = g; c.beginPath(); c.arc(8, -22, 14, 0, TAU); c.fill(); c.fillStyle = '#e8590c'; c.beginPath(); c.ellipse(8, -22, 5, 7, 0, 0, TAU); c.fill(); c.fillStyle = '#212529'; c.fillRect(6, -30, 4, 2); },
    stonelantern: function (c) { c.fillStyle = '#868e96'; c.fillRect(-3, -14, 6, 14); c.fillRect(-7, -4, 14, 4); c.fillRect(-6, -22, 12, 8); c.fillStyle = '#ffd8a8'; c.fillRect(-3, -20, 6, 4); c.fillStyle = '#495057'; c.beginPath(); c.moveTo(-10, -22); c.lineTo(0, -30); c.lineTo(10, -22); c.fill(); },
    house: function (c) { c.fillStyle = '#f1e7d0'; c.fillRect(-14, -18, 28, 18); c.strokeStyle = '#8a3b2e'; c.lineWidth = 1.5; c.strokeRect(-14, -18, 28, 18); c.beginPath(); c.moveTo(0, -18); c.lineTo(0, 0); c.moveTo(-14, -9); c.lineTo(14, -9); c.stroke(); c.fillStyle = '#2b2b33'; c.beginPath(); c.moveTo(-20, -16); c.quadraticCurveTo(0, -30, 20, -16); c.lineTo(16, -20); c.quadraticCurveTo(0, -32, -16, -20); c.fill(); },
    lotus: function (c, W, t) { c.fillStyle = '#ffc9de'; for (var i = -2; i <= 2; i++) { c.save(); c.rotate(i * 0.4); c.beginPath(); c.ellipse(0, -8, 3, 7, 0, 0, TAU); c.fill(); c.restore(); } circ(c, 0, -4, 2.5, '#ffd43b'); c.fillStyle = 'rgba(255,240,180,' + (0.3 + 0.3 * Math.sin(t * 2)) + ')'; circ(c, 0, -8, 10, 'rgba(255,240,180,.25)'); },
    stele: function (c) { c.fillStyle = '#868e96'; rr(c, -7, -26, 14, 26, 3); c.fill(); c.fillStyle = '#495057'; c.fillRect(-9, -3, 18, 3); c.fillStyle = '#ffd43b'; c.font = 'bold 8px system-ui'; c.textAlign = 'center'; c.fillText('道', 0, -15); },
    incense: function (c, W, t) { c.fillStyle = '#b08968'; c.beginPath(); c.ellipse(0, -3, 8, 4, 0, 0, TAU); c.fill(); c.strokeStyle = '#7f5539'; c.lineWidth = 1; c.beginPath(); c.moveTo(-2, -5); c.lineTo(-3, -16); c.moveTo(2, -5); c.lineTo(3, -15); c.stroke(); for (var s = 0; s < 3; s++) { var ph = (t * 0.4 + s / 3) % 1; c.fillStyle = 'rgba(230,230,240,' + (0.4 * (1 - ph)) + ')'; c.beginPath(); c.arc(Math.sin(ph * 6 + s) * 3, -18 - ph * 22, 2 + ph * 3, 0, TAU); c.fill(); } },
    tires: function (c) { circ(c, -6, -6, 6, '#212529'); circ(c, 6, -6, 6, '#212529'); circ(c, 0, -15, 6, '#212529'); [[-6, -6], [6, -6], [0, -15]].forEach(function (p) { circ(c, p[0], p[1], 2.5, '#495057'); }); },
    cone: function (c) { c.fillStyle = '#fd7e14'; c.beginPath(); c.moveTo(-6, -2); c.lineTo(0, -18); c.lineTo(6, -2); c.fill(); c.fillStyle = '#fff'; c.fillRect(-4, -10, 8, 2.5); c.fillStyle = '#212529'; c.fillRect(-8, -2, 16, 2); },
    flag: function (c, W, t) { c.fillStyle = '#868e96'; c.fillRect(-1, -32, 2, 32); for (var i = 0; i < 3; i++) for (var j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#fff' : '#212529'; c.fillRect(1 + i * 4, -32 + j * 4 + Math.sin(t * 6 + i) * 1, 4, 4); } },
    billboard: function (c, W, t, x, v) { c.fillStyle = '#495057'; c.fillRect(-1, -20, 2, 20); c.fillStyle = ['#e03131', '#1c7ed6', '#fab005'][Math.floor(v * 3)]; rr(c, -14, -34, 28, 15, 2); c.fill(); c.fillStyle = '#fff'; c.font = '900 7px system-ui'; c.textAlign = 'center'; c.fillText(['GO!', 'ZOOM', 'FAST'][Math.floor(v * 3)], 0, -24); },
    tallgrass: function (c, W, t, x) { c.fillStyle = W.topDark; for (var k = -3; k <= 3; k++) { c.beginPath(); c.moveTo(k * 3 - 2, 0); c.quadraticCurveTo(k * 4 + Math.sin(t * 2.5 + x + k) * 2.5, -14 - (3 - Math.abs(k)) * 3, k * 3 + 2, 0); c.fill(); } },
    berrybush: function (c, W) { c.fillStyle = W.topDark; c.beginPath(); c.arc(-7, -7, 8, 0, TAU); c.arc(4, -10, 10, 0, TAU); c.arc(12, -6, 7, 0, TAU); c.fill(); ['#4263eb', '#e64980', '#4263eb', '#e64980'].forEach(function (col, i) { circ(c, -6 + i * 5, -8 - (i % 2) * 4, 2, col); }); },
    sign: function (c) { c.fillStyle = '#8b5a2b'; c.fillRect(-1.5, -18, 3, 18); rr(c, -11, -24, 22, 10, 2); c.fill(); c.fillStyle = '#fff3bf'; c.font = 'bold 7px system-ui'; c.textAlign = 'center'; c.fillText('→', 0, -16.5); },
    deadtree: function (c) { c.strokeStyle = '#1a0e15'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(1, -26); c.moveTo(1, -16); c.lineTo(-9, -24); c.moveTo(1, -21); c.lineTo(9, -30); c.moveTo(-5, -20); c.lineTo(-8, -30); c.stroke(); },
    grave: function (c) { c.fillStyle = '#495057'; c.beginPath(); c.moveTo(-7, 0); c.lineTo(-7, -14); c.arc(0, -14, 7, Math.PI, 0); c.lineTo(7, 0); c.fill(); c.fillStyle = '#343a40'; c.fillRect(-1, -16, 2, 8); c.fillRect(-4, -13, 8, 2); },
    candle: function (c, W, t) { c.fillStyle = '#f1e7d0'; c.fillRect(-2, -10, 4, 10); c.fillStyle = 'rgba(255,170,60,.4)'; circ(c, 0, -13, 7, 'rgba(255,170,60,.3)'); c.fillStyle = '#ffd43b'; c.beginPath(); c.ellipse(0, -13 + Math.sin(t * 9) * 0.6, 1.8, 3.5, 0, 0, TAU); c.fill(); },
    bones: function (c) { c.strokeStyle = '#f1e7d0'; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-8, -2); c.lineTo(6, -6); c.moveTo(-6, -7); c.lineTo(7, -1); c.stroke(); RD.drawDecor(c, 'skull', 2, 0, { id: 'demon' }, 0, 0); },
    cursecrystal: function (c, W, t, x) { c.fillStyle = '#862e9c'; c.beginPath(); c.moveTo(-6, 0); c.lineTo(-3, -16); c.lineTo(1, -22); c.lineTo(4, -12); c.lineTo(5, 0); c.fill(); c.fillStyle = 'rgba(229,179,255,' + (0.4 + 0.4 * Math.sin(t * 3 + x)) + ')'; c.beginPath(); c.moveTo(-3, -16); c.lineTo(1, -22); c.lineTo(-1, -6); c.fill(); },
    palm: function (c, W, t) { c.strokeStyle = '#8b5a2b'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(4, -20, 2, -40); c.stroke(); c.fillStyle = '#2b8a3e'; for (var i = 0; i < 5; i++) { c.save(); c.translate(2, -40); c.rotate(-Math.PI / 2 + (i - 2) * 0.6 + Math.sin(t * 1.5 + i) * 0.05); c.beginPath(); c.ellipse(10, 0, 12, 3, 0.3, 0, TAU); c.fill(); c.restore(); } },
    director: function (c) { c.strokeStyle = '#6b4226'; c.lineWidth = 2; c.beginPath(); c.moveTo(-7, 0); c.lineTo(7, -12); c.moveTo(7, 0); c.lineTo(-7, -12); c.moveTo(-7, -22); c.lineTo(-7, -12); c.moveTo(7, -22); c.lineTo(7, -12); c.stroke(); c.fillStyle = '#212529'; c.fillRect(-8, -14, 16, 3); c.fillRect(-8, -22, 16, 5); c.fillStyle = '#fff'; c.font = 'bold 4px system-ui'; c.textAlign = 'center'; c.fillText('DIRECTOR', 0, -18.5); },
    moviecam: function (c, W, t) { c.strokeStyle = '#495057'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -14); c.lineTo(-7, 0); c.moveTo(0, -14); c.lineTo(7, 0); c.moveTo(0, -14); c.lineTo(0, 0); c.stroke(); c.fillStyle = '#212529'; rr(c, -9, -24, 16, 10, 2); c.fill(); circ(c, -5, -28, 4.5, '#212529'); circ(c, 4, -28, 4.5, '#212529'); c.fillStyle = '#495057'; c.fillRect(7, -21, 6, 4); circ(c, -5, -28, 1.5, '#868e96'); },
    clapper: function (c) { c.fillStyle = '#212529'; c.fillRect(-9, -12, 18, 12); c.save(); c.translate(-9, -12); c.rotate(-0.35); c.fillRect(0, -4, 18, 4); c.fillStyle = '#fff'; for (var i = 0; i < 3; i++) c.fillRect(2 + i * 6, -4, 3, 4); c.restore(); c.fillStyle = '#fff'; c.font = 'bold 5px system-ui'; c.textAlign = 'center'; c.fillText('TAKE 1', 0, -4); },
    starplaque: function (c, W, t) { c.fillStyle = '#e599a6'; c.beginPath(); c.ellipse(0, -1, 12, 2.5, 0, 0, TAU); c.fill(); c.fillStyle = '#fcc419'; c.save(); c.scale(1, 0.3); star(c, 0, -4, 9); c.restore(); },
    acunit: function (c, W, t) { c.fillStyle = '#adb5bd'; rr(c, -11, -14, 22, 14, 2); c.fill(); c.save(); c.translate(-3, -7); c.rotate(t * 8); c.fillStyle = '#495057'; for (var i = 0; i < 3; i++) { c.rotate(TAU / 3); c.fillRect(-1, 0, 2, 5); } c.restore(); circ(c, -3, -7, 5.5, 'rgba(0,0,0,.15)'); c.fillStyle = '#868e96'; c.fillRect(5, -12, 4, 10); },
    watertower: function (c) { c.strokeStyle = '#495057'; c.lineWidth = 2; c.beginPath(); c.moveTo(-8, 0); c.lineTo(-6, -18); c.moveTo(8, 0); c.lineTo(6, -18); c.moveTo(-7, -9); c.lineTo(7, -9); c.stroke(); c.fillStyle = '#8b5a2b'; rr(c, -10, -34, 20, 16, 2); c.fill(); c.fillStyle = '#495057'; c.beginPath(); c.moveTo(-11, -34); c.lineTo(0, -42); c.lineTo(11, -34); c.fill(); },
    vent2: function (c, W, t) { c.fillStyle = '#868e96'; c.fillRect(-4, -14, 8, 14); c.fillRect(-7, -17, 14, 4); for (var s = 0; s < 2; s++) { var ph = (t * 0.6 + s / 2) % 1; c.fillStyle = 'rgba(220,220,230,' + (0.35 * (1 - ph)) + ')'; c.beginPath(); c.arc(Math.sin(ph * 5) * 3, -20 - ph * 20, 3 + ph * 4, 0, TAU); c.fill(); } },
    lamp: function (c, W, t) { c.fillStyle = '#495057'; c.fillRect(-1.5, -34, 3, 34); c.fillRect(-1.5, -34, 10, 3); var g = c.createRadialGradient(8, -30, 1, 8, -20, 24); g.addColorStop(0, 'rgba(255,240,180,.6)'); g.addColorStop(1, 'rgba(255,240,180,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(4, -30); c.lineTo(-6, 0); c.lineTo(22, 0); c.lineTo(12, -30); c.fill(); circ(c, 8, -30, 3, '#fff3bf'); }
  };
  function drawDecor(c, kind, x, y, W, t, v) { var f = DECOR[kind]; if (!f) return baseDecor(c, kind, x, y, W, t, v); c.save(); c.translate(x, y); f(c, W, t, x, v); c.restore(); }

  // ---------- backgrounds (hooks called from render.js) ----------
  var DARK = { space: 1, demon: 1, ninja: 0.6, hero: 0.8, studio: 0.5 };
  var ART = {
    stars: function (W) { return DARK[W.theme] || 0; },
    clouds: function (W) { return W.theme === 'space' || W.theme === 'ocean' || W.theme === 'demon' ? 0 : W.theme === 'hero' || W.theme === 'studio' || W.theme === 'ninja' ? 0.35 : 0.85; },
    vignette: function (W) { return W.theme === 'ocean' ? 'rgba(0,20,50,.5)' : W.theme === 'demon' ? 'rgba(50,0,15,.55)' : W.theme === 'space' ? 'rgba(0,0,20,.4)' : null; },
    /** Sky details; return true to skip the default sun. */
    sky: function (c, W, vw, vh, t, camX) {
      var sx = vw * 0.78 - camX * 0.02, sy = vh * 0.2, sr = Math.min(vw, vh) * 0.07;
      switch (W.theme) {
        case 'space':
          if (W.id === 'moon') { circ(c, sx, sy, sr * 1.3, '#1c7ed6'); c.fillStyle = '#51cf66'; c.beginPath(); c.ellipse(sx - sr * 0.3, sy - sr * 0.2, sr * 0.5, sr * 0.35, 0.5, 0, TAU); c.ellipse(sx + sr * 0.5, sy + sr * 0.4, sr * 0.3, sr * 0.45, -0.3, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(sx, sy - sr * 0.9, sr * 0.6, sr * 0.18, 0, 0, TAU); c.fill(); }
          else if (W.id === 'saturn') { circ(c, sx, sy, sr * 1.4, '#e9c46a'); c.strokeStyle = 'rgba(255,230,170,.8)'; c.lineWidth = sr * 0.25; c.beginPath(); c.ellipse(sx, sy, sr * 2.6, sr * 0.6, -0.25, 0, TAU); c.stroke(); }
          else if (W.id === 'jupiter') { c.save(); c.beginPath(); c.arc(sx - vw * 0.15, sy + sr, sr * 3.4, 0, TAU); c.clip(); c.fillStyle = '#d9a066'; c.fillRect(0, 0, vw, vh); for (var b = 0; b < 8; b++) { c.fillStyle = b % 2 ? '#b5753f' : '#f0d0a0'; c.fillRect(0, sy + sr - sr * 3.4 + b * sr * 0.85, vw, sr * 0.45); } circ(c, sx - vw * 0.12, sy + sr * 1.6, sr * 0.7, '#c2452f'); c.restore(); }
          else if (W.id === 'mars') { circ(c, sx, sy, sr * 0.7, '#ffe2c4'); circ(c, sx - sr * 3, sy + sr, sr * 0.3, '#c8a07a'); }
          else { circ(c, sx, sy, sr * 0.9, '#bfe9ff'); }
          return true;
        case 'ocean':
          for (var i = 0; i < 6; i++) { var x = ((i * 220 - camX * 0.05) % (vw + 300) + vw + 300) % (vw + 300) - 150; c.fillStyle = 'rgba(200,245,255,' + (0.06 + 0.04 * Math.sin(t * 0.7 + i)) + ')'; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 70, 0); c.lineTo(x + 180, vh); c.lineTo(x + 40, vh); c.fill(); }
          c.fillStyle = 'rgba(255,255,255,.12)'; for (var w = 0; w < vw; w += 30) c.fillRect(w, 6 + Math.sin(w / 40 + t * 2) * 3, 18, 2);
          return true;
        case 'demon': var g = c.createRadialGradient(sx, sy, sr * 0.5, sx, sy, sr * 4); g.addColorStop(0, 'rgba(255,60,60,.6)'); g.addColorStop(1, 'rgba(255,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(sx, sy, sr * 4, 0, TAU); c.fill(); circ(c, sx, sy, sr * 1.2, '#ff3b3b'); circ(c, sx + sr * 0.3, sy - sr * 0.2, sr * 0.25, 'rgba(120,0,0,.35)'); return true;
        case 'ninja': var g2 = c.createRadialGradient(sx, sy, sr, sx, sy, sr * 3.5); g2.addColorStop(0, 'rgba(255,241,214,.5)'); g2.addColorStop(1, 'rgba(255,241,214,0)'); c.fillStyle = g2; c.beginPath(); c.arc(sx, sy, sr * 3.5, 0, TAU); c.fill(); circ(c, sx, sy, sr * 1.8, '#fff1d6'); return true;
        case 'studio': for (var s = 0; s < 3; s++) { var a = Math.sin(t * 0.6 + s * 2) * 0.5, bx = vw * (0.2 + s * 0.3); c.save(); c.translate(bx, vh); c.rotate(a); var lg = c.createLinearGradient(0, 0, 0, -vh); lg.addColorStop(0, 'rgba(255,250,220,.35)'); lg.addColorStop(1, 'rgba(255,250,220,0)'); c.fillStyle = lg; c.beginPath(); c.moveTo(-10, 0); c.lineTo(-60, -vh * 1.1); c.lineTo(60, -vh * 1.1); c.lineTo(10, 0); c.fill(); c.restore(); } return false;
        default: return false;
      }
    },
    /** Far layer extras (drawn over the far ridge). */
    far: function (g, W, w, h, pts) {
      if (W.theme === 'studio') { var y = h * 0.42; g.fillStyle = '#fff'; g.font = '900 ' + Math.round(h * 0.06) + 'px system-ui'; g.textAlign = 'center'; 'STUDIOS'.split('').forEach(function (ch, i) { g.save(); g.translate(w * 0.36 + i * h * 0.06, y + Math.sin(i) * 3); g.rotate((hash(i, 2) - 0.5) * 0.1); g.fillText(ch, 0, 0); g.restore(); }); }
      if (W.theme === 'cultivation') for (var i = 0; i < 4; i++) { var x = (i + 0.3) * w / 4, yy = h * (0.3 + hash(i, 4) * 0.12); g.fillStyle = shade(W.far, 0.1); g.beginPath(); g.moveTo(x - 50, yy + 10); g.quadraticCurveTo(x - 30, yy - 70, x, yy - 90); g.quadraticCurveTo(x + 30, yy - 70, x + 50, yy + 10); g.quadraticCurveTo(x, yy + 40, x - 50, yy + 10); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x + 10, yy - 50, 3, 60); g.fillStyle = '#c92a2a'; g.fillRect(x - 8, yy - 100, 16, 10); g.fillStyle = '#2b2b33'; g.beginPath(); g.moveTo(x - 14, yy - 100); g.lineTo(x, yy - 110); g.lineTo(x + 14, yy - 100); g.fill(); }
      if (W.theme === 'hero') for (var b = 0; b < w / 34; b++) { var bh = h * (0.25 + hash(b, 7) * 0.35), bx = b * 34; g.fillStyle = shade(W.far, -0.1); g.fillRect(bx, h - bh - h * 0.2, 30, bh + h * 0.2); for (var wy = 0; wy < bh / 12; wy++) for (var wx = 0; wx < 3; wx++) if (hash(b * 7 + wx, wy) > 0.55) { g.fillStyle = 'rgba(255,224,102,.55)'; g.fillRect(bx + 4 + wx * 9, h - bh - h * 0.2 + 6 + wy * 12, 5, 6); } }
    },
    /** Silhouettes on the mid (layer 1) and near (layer 2) hills. */
    sil: function (g, W, layer, x, y, s, i) {
      var col = layer === 1 ? shade(W.mid, -0.12) : shade(W.near, -0.18); g.fillStyle = col;
      switch (W.theme) {
        case 'space': g.beginPath(); g.ellipse(x, y, 30 * s, 9 * s, 0, Math.PI, 0); g.fill(); if (i % 4 === 1 && layer === 1) { g.fillRect(x - 2, y - 40 * s, 4, 40 * s); g.beginPath(); g.arc(x, y - 44 * s, 10 * s, Math.PI * 1.1, Math.PI * 1.9); g.fill(); } break;
        case 'ocean': if (layer === 1 && i % 5 === 2) { g.save(); g.translate(x, y); g.rotate(-0.15); g.beginPath(); g.moveTo(-60, 0); g.lineTo(60, 0); g.lineTo(46, -24); g.lineTo(-50, -20); g.fill(); g.fillRect(-4, -70, 5, 50); g.restore(); } else { for (var k = 0; k < 3; k++) { g.beginPath(); g.ellipse(x + (k - 1) * 10 * s, y - 20 * s - k * 6, 5 * s, 22 * s, (k - 1) * 0.3, 0, TAU); g.fill(); } } break;
        case 'pirate': if (layer === 1 && i % 4 === 0) { g.beginPath(); g.moveTo(x - 34, y); g.lineTo(x + 30, y); g.lineTo(x + 22, y - 14); g.lineTo(x - 28, y - 14); g.fill(); g.fillRect(x - 2, y - 60, 3, 46); g.beginPath(); g.moveTo(x + 1, y - 56); g.quadraticCurveTo(x + 24, y - 40, x + 1, y - 20); g.fill(); } else { g.beginPath(); g.ellipse(x, y, 40 * s, 14 * s, 0, Math.PI, 0); g.fill(); } break;
        case 'ninja': if (layer === 1 && i % 4 === 1) { for (var p = 0; p < 3; p++) { var wv = 26 - p * 6; g.beginPath(); g.moveTo(x - wv * s, y - p * 22 * s); g.quadraticCurveTo(x, y - (p * 22 + 14) * s, x + wv * s, y - p * 22 * s); g.fill(); g.fillRect(x - (wv - 10) * s, y - (p * 22 + 4) * s, (wv - 10) * 2 * s, 10 * s); } } else { for (var q = 0; q < 3; q++) g.fillRect(x - 10 * s + q * 9 * s, y - (70 + q * 10) * s, 3.5 * s, (70 + q * 10) * s); } break;
        case 'cultivation': if (i % 3 === 0) { g.beginPath(); g.moveTo(x - 6 * s, y); g.lineTo(x, y - 50 * s); g.lineTo(x + 6 * s, y); g.fill(); g.beginPath(); g.ellipse(x, y - 46 * s, 20 * s, 6 * s, 0, 0, TAU); g.ellipse(x - 4, y - 36 * s, 16 * s, 5 * s, 0, 0, TAU); g.fill(); } else { g.beginPath(); g.arc(x, y - 10 * s, 18 * s, Math.PI, 0); g.fill(); } break;
        case 'racing': if (layer === 1 && i % 3 === 0) { g.fillRect(x - 40, y - 30, 80, 30); g.fillStyle = 'rgba(255,255,255,.25)'; for (var r = 0; r < 4; r++) for (var cc = 0; cc < 16; cc++) if (hash(cc + i, r) > 0.4) g.fillRect(x - 38 + cc * 5, y - 26 + r * 6, 3, 3); g.fillStyle = col; g.fillRect(x - 44, y - 36, 88, 6); } else { g.fillRect(x - 3, y - 26 * s, 6, 26 * s); g.beginPath(); g.arc(x, y - 34 * s, 16 * s, 0, TAU); g.fill(); } break;
        case 'critter': g.beginPath(); g.arc(x, y - 34 * s, 22 * s, 0, TAU); g.arc(x - 14 * s, y - 22 * s, 14 * s, 0, TAU); g.arc(x + 14 * s, y - 24 * s, 15 * s, 0, TAU); g.fill(); g.fillRect(x - 3, y - 20 * s, 6, 20 * s); break;
        case 'demon': if (i % 3 === 0) { g.beginPath(); g.moveTo(x - 12 * s, y); g.lineTo(x - 4 * s, y - 70 * s); g.lineTo(x, y - 84 * s); g.lineTo(x + 4 * s, y - 70 * s); g.lineTo(x + 12 * s, y); g.fill(); } else { g.lineWidth = 3; g.strokeStyle = col; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 34 * s); g.moveTo(x, y - 20 * s); g.lineTo(x - 12 * s, y - 32 * s); g.moveTo(x, y - 26 * s); g.lineTo(x + 10 * s, y - 40 * s); g.stroke(); } break;
        case 'studio': if (i % 3 === 0) { g.fillRect(x - 30, y - 50 * s, 60, 50 * s); g.beginPath(); g.arc(x, y - 50 * s, 30, Math.PI, 0); g.fill(); } else { g.lineWidth = 3; g.strokeStyle = col; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 4, y - 30 * s, x + 2, y - 54 * s); g.stroke(); for (var f = 0; f < 5; f++) { g.beginPath(); g.ellipse(x + 2 + Math.cos(-Math.PI / 2 + (f - 2) * 0.6) * 10, y - 54 * s + Math.sin(-Math.PI / 2 + (f - 2) * 0.6) * 4, 12, 3, (f - 2) * 0.6, 0, TAU); g.fill(); } } break;
        case 'hero': g.fillRect(x - 18 * s, y - 60 * s, 36 * s, 60 * s); g.fillStyle = 'rgba(255,224,102,.35)'; for (var wy = 0; wy < 5; wy++) for (var wx = 0; wx < 3; wx++) if (hash(i * 3 + wx, wy) > 0.5) g.fillRect(x - 14 * s + wx * 10 * s, y - 56 * s + wy * 11 * s, 6 * s, 6 * s); break;
        default: g.beginPath(); g.arc(x, y - 18 * s, 16 * s, 0, TAU); g.fill();
      }
    },
    weatherCount: { stars: 30, dust: 35, bubbles: 30, leaves: 26, qi: 30, ash: 45, flash: 10 },
    weather: function (c, W, p, dt, t, vw, vh) {
      switch (W.weather) {
        case 'stars': var a = 0.3 + 0.7 * Math.abs(Math.sin(t * 1.5 + p.p * 5)); c.fillStyle = 'rgba(255,255,255,' + a * 0.8 + ')'; c.fillRect(p.x * vw, p.y * vh * 0.7, 1.5 + p.s, 1.5 + p.s); if (p.s > 1.4 && Math.sin(t * 0.3 + p.p * 9) > 0.995) { c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(p.x * vw, p.y * vh * 0.5); c.lineTo(p.x * vw - 60, p.y * vh * 0.5 + 30); c.stroke(); } break;
        case 'dust': p.x -= dt * 0.12 * p.s; p.y += Math.sin(t + p.p) * dt * 0.01; c.fillStyle = rgba(W.rock, 0.45); c.beginPath(); c.arc(p.x * vw, p.y * vh, 1 + p.s, 0, TAU); c.fill(); break;
        case 'bubbles': p.y -= dt * 0.06 * p.s; p.x += Math.sin(t * 2 + p.p) * dt * 0.01; c.strokeStyle = 'rgba(220,250,255,.55)'; c.lineWidth = 1; c.beginPath(); c.arc(p.x * vw, p.y * vh, 2 + p.s * 2.5, 0, TAU); c.stroke(); break;
        case 'leaves': p.y += dt * 0.05 * p.s; p.x -= dt * 0.06 * p.s; c.save(); c.translate(p.x * vw, p.y * vh); c.rotate(t * 2 + p.p); c.fillStyle = p.s > 1 ? 'rgba(255,170,200,.85)' : 'rgba(130,201,30,.8)'; c.beginPath(); c.ellipse(0, 0, 5, 2, 0, 0, TAU); c.fill(); c.restore(); break;
        case 'qi': p.y -= dt * 0.04 * p.s; p.x += Math.sin(t + p.p) * dt * 0.01; var ga = 0.4 + 0.5 * Math.sin(t * 3 + p.p * 4); c.fillStyle = 'rgba(255,236,150,' + ga + ')'; c.beginPath(); c.arc(p.x * vw, p.y * vh, 1.2 + p.s, 0, TAU); c.fill(); break;
        case 'ash': p.y += dt * 0.05 * p.s; p.x += Math.sin(t + p.p) * dt * 0.02; c.fillStyle = p.s > 1.2 ? 'rgba(255,90,110,.6)' : 'rgba(180,170,180,.5)'; c.fillRect(p.x * vw, p.y * vh, 2 + p.s, 2 + p.s); break;
        case 'flash': if (Math.sin(t * 2.3 + p.p * 20) > 0.997) { var g = c.createRadialGradient(p.x * vw, p.y * vh, 0, p.x * vw, p.y * vh, 40); g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(p.x * vw, p.y * vh, 40, 0, TAU); c.fill(); } break;
      }
    },
    /** Extra marks on top of ground tiles. */
    cap: function (g, W) {
      if (W.theme === 'racing') { g.fillStyle = '#fff'; g.fillRect(4, 3, 14, 2); g.fillRect(24, 3, 12, 2); }
      if (W.theme === 'studio') { g.fillStyle = '#ffd23f'; g.fillRect(0, 9, T, 1.5); }
      if (W.theme === 'hero') { g.fillStyle = '#5c677d'; g.fillRect(0, 0, T, 4); g.fillStyle = 'rgba(255,212,59,.6)'; g.fillRect(0, 4, T, 1); }
      if (W.theme === 'space') { g.fillStyle = 'rgba(0,0,0,.15)'; g.beginPath(); g.ellipse(14, 6, 5, 1.6, 0, 0, TAU); g.ellipse(30, 4, 3, 1, 0, 0, TAU); g.fill(); }
      if (W.theme === 'ocean') { g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.arc(10, 4, 1.4, 0, TAU); g.arc(28, 6, 1.1, 0, TAU); g.fill(); }
    },
    spikes: function (g, W) { // traffic cones instead of spikes
      if (W.spikes !== 'cone') return false;
      g.fillStyle = '#212529'; g.fillRect(2, T - 4, T - 4, 4);
      [10, 30].forEach(function (cx) { g.fillStyle = '#fd7e14'; g.beginPath(); g.moveTo(cx - 7, T - 4); g.lineTo(cx, T - 26); g.lineTo(cx + 7, T - 4); g.fill(); g.fillStyle = '#fff'; g.fillRect(cx - 4, T - 15, 8, 3); });
      return true;
    },
    liquidTop: function (c, W, x, y, t) {
      if (W.theme === 'ocean') { c.fillStyle = '#e599f7'; for (var i = 0; i < 4; i++) { var sx = x + 5 + i * 10; c.beginPath(); c.moveTo(sx - 3, y + 14); c.lineTo(sx, y + 2 + Math.sin(t * 3 + sx) * 1.5); c.lineTo(sx + 3, y + 14); c.fill(); } }
      if (W.theme === 'pirate' && hash(x, 3) > 0.6) { c.fillStyle = 'rgba(120,80,30,.35)'; c.beginPath(); c.ellipse(x + 20, y + 16, 8 + Math.sin(t * 2 + x) * 2, 2, 0, 0, TAU); c.fill(); }
    }
  };

  window.WoolThemeArt = ART;
  var add = { drawCharger: drawCharger, drawShooter: drawShooter, drawAmbusher: drawAmbusher, drawCritter: drawCritter, drawTornado: drawTornado, drawItem: drawItem, drawTrap: drawTrap,
    drawShot: drawShot, drawZap: drawZap, drawWebbed: drawWebbed, drawAura: drawAura, drawMover: drawMover, drawKart: drawKart, drawSheep: drawSheep, drawGoal: drawGoal, drawDecor: drawDecor };
  for (var k in add) RD[k] = add[k];
  function wrap(name, table, args) {
    var base = RD[name];
    RD[name] = function (c, kind, x, y, a, t, b) {
      var f = table[kind]; if (!f) return base.apply(null, arguments);
      c.save(); c.translate(x, y);
      if (name === 'drawLeaper') f(c, t, a); else { c.scale(a, b ? (name === 'drawFlyer' ? 0.4 : 0.35) : 1); f(c, t); }
      c.restore();
    };
  }
  wrap('drawWalker', WALKERS); wrap('drawFlyer', FLYERS); wrap('drawSpiky', SPIKIES); wrap('drawLeaper', LEAPERS);
})();
