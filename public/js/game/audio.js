/* Tiny WebAudio synth for sound effects and a light background loop. No audio files needed. */
(function () {
  'use strict';
  var ctx = null, master = null, musicGain = null, musicTimer = null, muted = false, musicOn = true, step = 0;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = 0.16; musicGain.connect(master);
    return ctx;
  }
  function tone(freq, dur, type, vol, slide, when, dest) {
    if (!ensure()) return;
    var t = ctx.currentTime + (when || 0), o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || master); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, hp) {
    if (!ensure()) return;
    var len = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = hp || 800; g.gain.value = vol || 0.2;
    s.buffer = buf; s.connect(f); f.connect(g); g.connect(master); s.start();
  }
  var SFX = {
    jump: function () { tone(380, 0.16, 'square', 0.12, 1.9); },
    coin: function () { tone(988, 0.07, 'square', 0.1); tone(1319, 0.16, 'square', 0.1, 1, 0.06); },
    clover: function () { [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, 0.14, 'triangle', 0.16, 1, i * 0.07); }); },
    stomp: function () { tone(220, 0.14, 'square', 0.16, 0.4); noise(0.08, 0.12, 1500); },
    hurt: function () { tone(330, 0.3, 'sawtooth', 0.16, 0.3); },
    spring: function () { tone(260, 0.3, 'triangle', 0.18, 3.2); },
    bump: function () { tone(160, 0.08, 'square', 0.14, 0.8); },
    crumble: function () { noise(0.25, 0.14, 400); },
    checkpoint: function () { [523, 659, 784].forEach(function (f, i) { tone(f, 0.16, 'triangle', 0.15, 1, i * 0.09); }); },
    shield: function () { tone(600, 0.3, 'sine', 0.2, 0.4); noise(0.15, 0.1, 2000); },
    win: function () { [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { tone(f, 0.22, 'triangle', 0.17, 1, i * 0.11); }); },
    lose: function () { [392, 330, 262, 196].forEach(function (f, i) { tone(f, 0.3, 'sawtooth', 0.12, 1, i * 0.16); }); },
    click: function () { tone(660, 0.05, 'square', 0.08); },
    cash: function () { [1047, 1319, 1568, 2093].forEach(function (f, i) { tone(f, 0.1, 'square', 0.08, 1, i * 0.05); }); }
  };
  // gentle 16-step pentatonic loop
  var SCALE = [262, 294, 330, 392, 440, 523, 587, 659];
  var BASS = [131, 131, 165, 165, 147, 147, 196, 196];
  function tick() {
    if (!ctx || muted || !musicOn) return;
    var s = step++ % 32;
    if (s % 4 === 0) tone(BASS[(s / 4) % 8], 0.35, 'triangle', 0.25, 1, 0, musicGain);
    var pat = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 5, 7, 5, 4, 2];
    if (s % 2 === 0) tone(SCALE[pat[(s / 2) % 16]] * (s >= 16 ? 2 : 1), 0.18, 'square', 0.07, 1, 0, musicGain);
  }
  window.WoolAudio = {
    play: function (name) { if (!muted && SFX[name]) try { SFX[name](); } catch (e) { /* audio not available */ } },
    unlock: function () { ensure(); },
    setMuted: function (m) { muted = !!m; if (master) master.gain.value = muted ? 0 : 0.5; },
    isMuted: function () { return muted; },
    setMusic: function (on) { musicOn = !!on; },
    startMusic: function () { if (musicTimer) return; ensure(); musicTimer = setInterval(tick, 150); },
    stopMusic: function () { clearInterval(musicTimer); musicTimer = null; }
  };
})();
