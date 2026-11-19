/* Woolly Run 2 – client core: save data, coin economy, shop, Supabase login + sync.
 * Guests play with a local save. When logged in the server (Supabase RPCs) is the source of truth
 * and validates every coin that is earned or spent. */
(function () {
  'use strict';
  if (window.Wool) return;
  var CFG = window.WOOL_CONFIG || {}, KEY = 'woolly.v2', LEVEL_COUNT = 20;
  var SB_SRC = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js';

  // ---------- catalog (prices must match supabase/migrations: shop_items) ----------
  var CATALOG = [
    { id: 'wool_classic', kind: 'wool', key: 'classic', name: 'Classic', price: 0 },
    { id: 'wool_cloud', kind: 'wool', key: 'cloud', name: 'Cloud Blue', price: 150 },
    { id: 'wool_candy', kind: 'wool', key: 'candy', name: 'Cotton Candy', price: 250 },
    { id: 'wool_mint', kind: 'wool', key: 'mint', name: 'Mint Fizz', price: 250 },
    { id: 'wool_midnight', kind: 'wool', key: 'midnight', name: 'Midnight', price: 400 },
    { id: 'wool_golden', kind: 'wool', key: 'golden', name: 'Golden Fleece', price: 1200 },
    { id: 'wool_rainbow', kind: 'wool', key: 'rainbow', name: 'Rainbow', price: 2000 },
    { id: 'hat_none', kind: 'hat', key: 'none', name: 'No hat', price: 0 },
    { id: 'hat_cap', kind: 'hat', key: 'cap', name: 'Red Cap', price: 120 },
    { id: 'hat_flower', kind: 'hat', key: 'flower', name: 'Flower Crown', price: 150 },
    { id: 'hat_party', kind: 'hat', key: 'party', name: 'Party Hat', price: 200 },
    { id: 'hat_beanie', kind: 'hat', key: 'beanie', name: 'Cozy Beanie', price: 250 },
    { id: 'hat_tophat', kind: 'hat', key: 'tophat', name: 'Top Hat', price: 400 },
    { id: 'hat_viking', kind: 'hat', key: 'viking', name: 'Viking Helm', price: 600 },
    { id: 'hat_crown', kind: 'hat', key: 'crown', name: 'Royal Crown', price: 1500 },
    { id: 'pw_shield', kind: 'power', key: 'shield', name: 'Bubble Shield', price: 60, desc: 'Blocks one hit. Used when a run starts.' },
    { id: 'pw_magnet', kind: 'power', key: 'magnet', name: 'Coin Magnet', price: 50, desc: 'Pulls nearby coins to you for one run.' },
    { id: 'pw_heart', kind: 'power', key: 'heart', name: 'Extra Heart', price: 80, desc: '+1 heart for one run.' },
    { id: 'pw_revive', kind: 'power', key: 'revive', name: 'Second Wind', price: 50, desc: 'Continue right where you fell.' }
  ];
  var RULES = { firstClear: 25, cloverBonus: 10, replayDiv: 4, daily: [20, 30, 40, 50, 60, 70, 100], adCoins: 30, adCap: 15, adGapSec: 15, doubleWindowMin: 10, endlessCap: 300, maxQty: 99 };
  var byId = {}; CATALOG.forEach(function (i) { byId[i.id] = i; });

  // ---------- events ----------
  var handlers = {};
  function on(ev, fn) { (handlers[ev] = handlers[ev] || []).push(fn); }
  function emit(ev, data) { (handlers[ev] || []).forEach(function (fn) { try { fn(data); } catch (e) { console.error(e); } }); }

  // ---------- local save ----------
  function blank() { return { v: 2, coins: 0, levels: {}, inv: {}, owned: {}, equipped: { wool: 'classic', hat: 'none' }, best: { score: 0, distance: 0 }, daily: { last: null, streak: 0 }, ad: { day: null, count: 0, last: 0 }, lastReward: { amount: 0, at: 0, doubled: true }, settings: { sound: true, music: true } }; }
  function load() { try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.v === 2) { var b = blank(); for (var k in b) if (s[k] === undefined) s[k] = b[k]; return s; } } catch (e) { /* storage blocked */ } return blank(); }
  var S = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage blocked */ } emit('change', S); }
  function today() { return new Date().toISOString().slice(0, 10); }
  function yesterday() { return new Date(Date.now() - 864e5).toISOString().slice(0, 10); }

  // ---------- shared rules ----------
  function levelReward(prev, coins, clovers) {
    prev = prev || { coins: 0, clovers: 0, cleared: false };
    var best = Math.max(0, coins - (prev.coins || 0)), rest = coins - best;
    var out = { newBest: best, replay: Math.floor(rest / RULES.replayDiv), firstClear: prev.cleared ? 0 : RULES.firstClear, clover: RULES.cloverBonus * Math.max(0, clovers - (prev.clovers || 0)) };
    out.total = out.newBest + out.replay + out.firstClear + out.clover; return out;
  }
  function endlessReward(coins, distance) { return Math.max(0, Math.min(coins, Math.floor(distance / 3), RULES.endlessCap)); }
  function dailyAmount(streak) { return RULES.daily[Math.min(streak, RULES.daily.length) - 1]; }

  // ---------- Supabase ----------
  var clientP = null, session = null, profile = null;
  function hasBackend() { return !!(CFG.supabaseUrl && CFG.supabaseAnonKey); }
  function loadScript(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.async = true; s.onload = ok; s.onerror = function () { no(new Error('Could not load ' + src)); }; document.head.appendChild(s); }); }
  function sb() {
    if (!hasBackend()) return Promise.resolve(null);
    if (!clientP) clientP = (window.supabase ? Promise.resolve() : loadScript(SB_SRC)).then(function () {
      var c = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
      c.auth.onAuthStateChange(function (ev, sess) {
        var was = session && session.user && session.user.id; session = sess;
        if (ev === 'SIGNED_OUT') { profile = null; S = blank(); S.settings = load().settings; save(); emit('auth', null); }
        else if (sess && sess.user && sess.user.id !== was) { pull().then(function () { emit('auth', profile); }); }
      });
      return c;
    }).catch(function (e) { console.warn(e); clientP = null; return null; });
    return clientP;
  }
  var ERR = { login_required: 'Please log in first.', level_locked: 'Finish the previous level first.', implausible: 'That run was rejected by the server.', rate_limited: 'Slow down a little!',
    not_enough_coins: 'Not enough coins.', already_owned: 'You already own this.', not_owned: 'You do not own this item.', unknown_item: 'Unknown item.', already_claimed: 'Already claimed today — come back tomorrow!',
    ad_limit: 'Daily ad reward limit reached.', nothing_to_double: 'Nothing to double right now.', account_suspended: 'This account is suspended.', invalid_country: 'Invalid country.', invalid_level: 'Invalid level.', max_quantity: 'You cannot carry more of these.' };
  function errText(e) { var m = (e && (e.message || e.msg)) || String(e || 'Error'); for (var k in ERR) if (m.indexOf(k) >= 0) return ERR[k]; return m; }
  function rpc(fn, args) {
    return sb().then(function (c) {
      if (!c) throw new Error('offline');
      return c.rpc(fn, args || {}).then(function (r) { if (r.error) { var e = new Error(errText(r.error)); e.code = r.error.message; throw e; } return r.data; });
    });
  }
  function loggedIn() { return !!(session && session.user); }
  /** Replace the local save with the server state. */
  function applyServer(st) {
    if (!st) return;
    var keep = S.settings; S = blank(); S.settings = keep;
    S.coins = st.coins || 0; S.equipped = st.equipped || S.equipped; S.best = st.best || S.best; S.daily = st.daily || S.daily; S.ad = st.ad || S.ad;
    S.lastReward = st.lastReward || S.lastReward; S.inv = st.inventory || {}; S.owned = {};
    (st.owned || []).forEach(function (id) { S.owned[id] = true; });
    var lv = st.levels || {}; Object.keys(lv).forEach(function (n) { S.levels[n] = { coins: lv[n].coins, clovers: lv[n].clovers, time: lv[n].time, cleared: true }; });
    if (st.profile) profile = st.profile;
    save();
  }
  function pull() {
    if (!loggedIn()) return Promise.resolve(null);
    return rpc('get_state').then(function (st) { var guest = load(); applyServer(st); return importGuest(guest, st).then(function () { return profile; }); }).catch(function (e) { console.warn('sync failed', e); return null; });
  }
  /** First login on this device: replay the guest's cleared levels through the server so the progress is kept (coins are validated again). */
  function importGuest(guest, st) {
    var uid = session.user.id, flag = 'woolly.imported.' + uid;
    try { if (localStorage.getItem(flag)) return Promise.resolve(); localStorage.setItem(flag, '1'); } catch (e) { return Promise.resolve(); }
    if (st && st.levels && Object.keys(st.levels).length) return Promise.resolve();
    var ns = Object.keys(guest.levels || {}).map(Number).filter(function (n) { return guest.levels[n].cleared; }).sort(function (a, b) { return a - b; });
    var p = Promise.resolve();
    ns.forEach(function (n) { var l = guest.levels[n]; p = p.then(function () { return rpc('claim_level', { p_level: n, p_coins: l.coins, p_clovers: l.clovers, p_time_ms: Math.max(l.time || 0, 60000) }).then(function (r) { applyServer(r.state); }).catch(function () { /* skip invalid */ }); }); });
    return p;
  }

  // ---------- public API ----------
  var W = {
    CATALOG: CATALOG, RULES: RULES, LEVEL_COUNT: LEVEL_COUNT, item: function (id) { return byId[id]; },
    on: on, emit: emit, get state() { return S; }, get profile() { return profile; }, get session() { return session; },
    hasBackend: hasBackend, sb: sb, rpc: rpc, errText: errText, loggedIn: loggedIn, levelReward: levelReward, endlessReward: endlessReward, dailyAmount: dailyAmount,
    ready: function () { return sb().then(function (c) { if (!c) return null; return c.auth.getSession().then(function (r) { session = r.data.session; return session ? pull() : null; }); }); },
    refresh: pull,
    accessToken: function () { return session ? session.access_token : null; },
    signOut: function () { return sb().then(function (c) { return c && c.auth.signOut(); }); },

    owns: function (id) { var it = byId[id]; return !!it && (it.price === 0 || !!S.owned[id]); },
    qty: function (key) { return S.inv['pw_' + key] || 0; },
    stars: function (n) { var l = S.levels[n]; return l ? l.clovers : 0; },
    cleared: function (n) { return !!(S.levels[n] && S.levels[n].cleared); },
    unlocked: function (n) { return n === 1 || W.cleared(n - 1); },
    totalStars: function () { var t = 0; for (var n in S.levels) t += S.levels[n].clovers || 0; return t; },
    clearedCount: function () { var t = 0; for (var n in S.levels) if (S.levels[n].cleared) t++; return t; },
    nextLevel: function () { for (var n = 1; n <= LEVEL_COUNT; n++) if (!W.cleared(n)) return n; return LEVEL_COUNT; },
    setSetting: function (k, v) { S.settings[k] = v; save(); },

    /** Level finished: returns { reward: {...}, total } */
    claimLevel: function (n, coins, clovers, timeMs) {
      var prev = S.levels[n], rw = levelReward(prev, coins, clovers);
      if (loggedIn()) return rpc('claim_level', { p_level: n, p_coins: coins, p_clovers: clovers, p_time_ms: timeMs }).then(function (r) { applyServer(r.state); emit('coins', { delta: r.reward }); return { reward: rw, total: r.reward }; });
      if (n > 1 && !W.cleared(n - 1)) return Promise.reject(new Error(ERR.level_locked));
      S.levels[n] = { coins: Math.max(prev ? prev.coins : 0, coins), clovers: Math.max(prev ? prev.clovers : 0, clovers), time: prev && prev.time ? Math.min(prev.time, timeMs) : timeMs, cleared: true };
      S.coins += rw.total; S.lastReward = { amount: rw.total, at: Date.now(), doubled: false }; save(); emit('coins', { delta: rw.total });
      return Promise.resolve({ reward: rw, total: rw.total });
    },
    /** Endless run finished. */
    submitRun: function (run) {
      var award = endlessReward(run.coins, run.distance);
      if (loggedIn()) return rpc('submit_score', { p_score: run.score, p_distance: run.distance, p_coins: run.coins, p_duration: run.duration }).then(function (r) { applyServer(r.state); emit('coins', { delta: r.awarded }); return r; });
      var isBest = run.score > S.best.score; if (isBest) S.best = { score: run.score, distance: run.distance };
      S.coins += award; S.lastReward = { amount: award, at: Date.now(), doubled: false }; save(); emit('coins', { delta: award });
      return Promise.resolve({ awarded: award, best: S.best.score, isBest: isBest, guest: true });
    },
    dailyReady: function () { return S.daily.last !== today(); },
    dailyNext: function () { var streak = S.daily.last === yesterday() ? S.daily.streak + 1 : (S.daily.last === today() ? S.daily.streak : 1); return { streak: streak, amount: dailyAmount(Math.max(1, streak)) }; },
    claimDaily: function () {
      if (loggedIn()) return rpc('claim_daily').then(function (r) { applyServer(r.state); emit('coins', { delta: r.reward }); return r; });
      if (!W.dailyReady()) return Promise.reject(new Error(ERR.already_claimed));
      var nx = W.dailyNext(); S.daily = { last: today(), streak: nx.streak }; S.coins += nx.amount; save(); emit('coins', { delta: nx.amount });
      return Promise.resolve({ reward: nx.amount, streak: nx.streak });
    },
    /** Rewarded-ad payout. kind: 'coins' (fixed amount) or 'double' (doubles the last level/run reward). */
    adReward: function (kind) {
      if (loggedIn()) return rpc('claim_ad_reward', { p_kind: kind }).then(function (r) { applyServer(r.state); emit('coins', { delta: r.reward }); return r; });
      var d = today(); if (S.ad.day !== d) S.ad = { day: d, count: 0, last: 0 };
      if (S.ad.count >= RULES.adCap) return Promise.reject(new Error(ERR.ad_limit));
      var amt = 0;
      if (kind === 'double') { var lr = S.lastReward; if (!lr || lr.doubled || !lr.amount || Date.now() - lr.at > RULES.doubleWindowMin * 60000) return Promise.reject(new Error(ERR.nothing_to_double)); amt = Math.min(500, lr.amount); lr.doubled = true; }
      else amt = RULES.adCoins;
      S.ad.count++; S.ad.last = Date.now(); S.coins += amt; save(); emit('coins', { delta: amt });
      return Promise.resolve({ reward: amt });
    },
    buy: function (id) {
      var it = byId[id]; if (!it) return Promise.reject(new Error(ERR.unknown_item));
      if (loggedIn()) return rpc('buy_item', { p_item: id }).then(function (r) { applyServer(r.state); emit('coins', { delta: -it.price }); return r; });
      if (it.kind !== 'power' && W.owns(id)) return Promise.reject(new Error(ERR.already_owned));
      if (S.coins < it.price) return Promise.reject(new Error(ERR.not_enough_coins));
      if (it.kind === 'power' && (S.inv[id] || 0) >= RULES.maxQty) return Promise.reject(new Error(ERR.max_quantity));
      S.coins -= it.price; if (it.kind === 'power') S.inv[id] = (S.inv[id] || 0) + 1; else S.owned[id] = true; save(); emit('coins', { delta: -it.price });
      return Promise.resolve({ ok: true });
    },
    equip: function (id) {
      var it = byId[id]; if (!it || it.kind === 'power') return Promise.reject(new Error(ERR.unknown_item));
      if (!W.owns(id)) return Promise.reject(new Error(ERR.not_owned));
      if (loggedIn()) return rpc('equip_item', { p_item: id }).then(function (r) { applyServer(r.state); return r; });
      S.equipped[it.kind] = it.key; save(); return Promise.resolve({ ok: true });
    },
    /** Consume power-ups (e.g. at the start of a run). Returns the list actually used. */
    useItems: function (ids) {
      ids = ids.filter(function (id) { return (S.inv[id] || 0) > 0; });
      if (!ids.length) return Promise.resolve([]);
      if (loggedIn()) return rpc('use_items', { p_items: ids }).then(function (r) { applyServer(r.state); return r.used || ids; });
      ids.forEach(function (id) { S.inv[id]--; }); save(); return Promise.resolve(ids);
    },
    updateProfile: function (name, country) { return rpc('update_profile', { p_name: name, p_country: country }).then(function (p) { profile = Object.assign(profile || {}, p); emit('auth', profile); return p; }); }
  };
  window.Wool = W;
})();
