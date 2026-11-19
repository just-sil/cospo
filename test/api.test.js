'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), http = require('http'), path = require('path');
const { createMock } = require('./mock-supabase'), { createSupabase } = require('../server/supabase'), { createApp } = require('../server/app');

let mock, server, base, app; const ids = {};
const call = async (p, { method = 'GET', token, body, headers = {} } = {}) => {
  const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) { /* not json */ } return { status: r.status, json: j, text: t, headers: r.headers };
};

test.before(async () => {
  mock = createMock(); const mport = await mock.listen();
  ids.admin = mock.addUser('t-admin', { email: 'boss@example.com', name: 'Boss', country: 'IN', role: 'admin' });
  ids.alice = mock.addUser('t-alice', { email: 'alice@example.com', name: 'Alice', country: 'US', coins: 50 });
  ids.promo = mock.addUser('t-promo', { email: 'owner@example.com', name: 'Owner', country: 'GB' });
  ids.unconf = mock.addUser('t-unconf', { email: 'owner@example.com', name: 'Spoof', country: 'GB', confirmed: false });
  ids.banned = mock.addUser('t-banned', { email: 'bad@example.com', name: 'Bad', banned: true });
  const cfg = { isProd: true, trustProxy: false, corsOrigin: '', siteUrl: 'https://game.test', supabaseUrl: 'http://127.0.0.1:' + mport, supabaseAnonKey: 'ANON', supabaseServiceKey: 'SERVICE', adminEmails: ['owner@example.com'], adsenseClient: '', metaBanner: 'META_B' };
  const sb = createSupabase({ url: cfg.supabaseUrl, anonKey: 'ANON', serviceKey: 'SERVICE' });
  app = createApp({ cfg, sb, publicDir: path.join(__dirname, '..', 'public') });
  server = http.createServer(app.handler); await new Promise(r => server.listen(0, '127.0.0.1', r)); base = 'http://127.0.0.1:' + server.address().port;
});
test.after(async () => { app.close(); server.close(); await mock.close(); });

test('health, geo and public ad config defaults', async () => {
  assert.equal((await call('/api/health')).json.ok, true);
  assert.equal((await call('/api/geo', { headers: { 'cf-ipcountry': 'fr' } })).json.country, 'FR');
  assert.equal((await call('/api/geo', { headers: { 'cf-ipcountry': 'ZZ' } })).json.country, '');
  const c = (await call('/api/config')).json;
  assert.equal(c.ads.provider, 'demo'); assert.equal(c.ads.banner.enabled, true); assert.equal(c.ads.rewarded.enabled, true); assert.equal(c.ads.meta.banner, 'META_B');
  assert.equal(c.ads.ecpm, undefined, 'eCPM is admin-only');
  assert.ok(!JSON.stringify(c).includes('SERVICE'));
});
test('/config.js exposes only the public anon key', async () => {
  const r = await call('/config.js'); assert.match(r.text, /WOOL_CONFIG/); assert.match(r.text, /supabaseAnonKey":"ANON"/); assert.ok(!r.text.includes('SERVICE'));
});
test('static pages are served with a CSP that allows fonts and ads', async () => {
  for (const p of ['/', '/play.html', '/shop.html', '/leaderboard.html', '/login.html', '/account.html', '/admin', '/js/game/engine.js', '/css/app.css', '/manifest.webmanifest']) assert.equal((await call(p)).status, 200, p);
  const csp = (await call('/')).headers.get('content-security-policy');
  assert.match(csp, /fonts\.gstatic\.com/); assert.match(csp, /googlesyndication/); assert.match(csp, /frame-src/);
  assert.equal((await call('/../server/app.js')).status, 404);
  assert.notEqual((await call('/%2e%2e/server/app.js')).status, 200);
});
test('auth: missing / bad / banned tokens', async () => {
  assert.equal((await call('/api/me')).status, 401); assert.equal((await call('/api/me', { token: 'nope' })).status, 401);
  const b = await call('/api/me', { token: 't-banned' }); assert.equal(b.status, 403); assert.match(b.json.error, /suspended/);
});
test('/api/me returns the public profile incl. coins', async () => {
  const r = await call('/api/me', { token: 't-alice' }); assert.equal(r.status, 200); assert.equal(r.json.user.name, 'Alice'); assert.equal(r.json.user.coins, 50); assert.equal(r.json.user.role, 'user');
});
test('ADMIN_EMAILS promotion needs a confirmed email', async () => {
  assert.equal((await call('/api/me', { token: 't-unconf' })).json.user.role, 'user');
  assert.equal((await call('/api/me', { token: 't-promo' })).json.user.role, 'admin');
});
test('ad events: all four placements, validation', async () => {
  assert.equal((await call('/api/ads/event', { method: 'POST', body: { placement: 'popup', event: 'impression' } })).status, 400);
  assert.equal((await call('/api/ads/event', { method: 'POST', body: { placement: 'banner', event: 'hack' } })).status, 400);
  for (const p of ['banner', 'banner', 'rect', 'interstitial', 'rewarded']) assert.equal((await call('/api/ads/event', { method: 'POST', body: { placement: p, event: 'impression' } })).status, 200);
  await call('/api/ads/event', { method: 'POST', body: { placement: 'banner', event: 'click' } });
});
test('admin endpoints reject normal users and anonymous callers', async () => {
  for (const p of ['/api/admin/stats', '/api/admin/users', '/api/admin/ads', '/api/admin/scores']) { assert.equal((await call(p)).status, 401, p); assert.equal((await call(p, { token: 't-alice' })).status, 403, p); }
  assert.equal((await call('/api/admin/users/' + ids.alice + '/coins', { method: 'POST', token: 't-alice', body: { delta: 9999 } })).status, 403);
});
test('admin stats: users, economy and estimated revenue per placement', async () => {
  const s = (await call('/api/admin/stats', { token: 't-admin' })).json;
  assert.equal(s.users.total, 5); assert.equal(s.economy.circulating, 50);
  assert.equal(s.ads.today.imp, 5); assert.equal(s.ads.today.clk, 1); assert.equal(s.ads.today.rewarded, 1);
  assert.equal(s.ads.today.est, +((2 * 0.5 + 1 * 1.2 + 1 * 6 + 1 * 12) / 1000).toFixed(4)); assert.equal(s.ads.series.length, 30);
});
test('admin: coin adjustments (validated, never below zero)', async () => {
  assert.equal((await call('/api/admin/users/' + ids.alice + '/coins', { method: 'POST', token: 't-admin', body: { delta: 'lots' } })).status, 400);
  assert.equal((await call('/api/admin/users/' + ids.alice + '/coins', { method: 'POST', token: 't-admin', body: { delta: 0 } })).status, 400);
  let r = await call('/api/admin/users/' + ids.alice + '/coins', { method: 'POST', token: 't-admin', body: { delta: 100, note: 'gift' } }); assert.equal(r.json.coins, 150);
  r = await call('/api/admin/users/' + ids.alice + '/coins', { method: 'POST', token: 't-admin', body: { delta: -1000 } }); assert.equal(r.json.coins, 0);
});
test('admin: search, ban (also in Supabase Auth), role change, self-protection', async () => {
  assert.equal((await call('/api/admin/users?q=alice', { token: 't-admin' })).json.users.length, 1);
  let r = await call('/api/admin/users/' + ids.alice, { method: 'PATCH', token: 't-admin', body: { banned: true } }); assert.equal(r.json.user.banned, true);
  assert.deepEqual(mock.st.authCalls.at(-1).body, { ban_duration: '876000h' });
  await call('/api/admin/users/' + ids.alice, { method: 'PATCH', token: 't-admin', body: { banned: false } }); assert.deepEqual(mock.st.authCalls.at(-1).body, { ban_duration: 'none' });
  assert.equal((await call('/api/admin/users/' + ids.alice, { method: 'PATCH', token: 't-admin', body: { role: 'wizard' } })).status, 400);
  assert.equal((await call('/api/admin/users/' + ids.alice, { method: 'PATCH', token: 't-admin', body: { country: 'XX1' } })).status, 400);
  assert.equal((await call('/api/admin/users/' + ids.admin, { method: 'PATCH', token: 't-admin', body: { banned: true } })).status, 400);
  assert.equal((await call('/api/admin/users/' + ids.admin, { method: 'DELETE', token: 't-admin' })).status, 400);
  assert.equal((await call('/api/admin/users/not-a-uuid', { method: 'PATCH', token: 't-admin', body: { name: 'x' } })).status, 400);
});
test('admin: delete user', async () => { assert.equal((await call('/api/admin/users/' + ids.unconf, { method: 'DELETE', token: 't-admin' })).status, 200); assert.equal(mock.st.authCalls.at(-1).method, 'DELETE'); });
test('admin: ad config round-trip with clamping and sanitising', async () => {
  const r = await call('/api/admin/ads/config', { method: 'PUT', token: 't-admin', body: { provider: 'adsense', adsense: { client: 'ca-pub-123<script>', bannerSlot: '98x76' }, interstitial: { minGapSec: 99999, everyLevels: 0 }, ecpm: { banner: -5, rewarded: 15 } } });
  assert.equal(r.status, 200); const c = r.json.config;
  assert.equal(c.provider, 'adsense'); assert.equal(c.adsense.client, 'ca-pub-123script'); assert.equal(c.adsense.bannerSlot, '9876');
  assert.equal(c.interstitial.minGapSec, 3600); assert.equal(c.interstitial.everyLevels, 1); assert.equal(c.ecpm.banner, 0); assert.equal(c.ecpm.rewarded, 15);
  assert.equal((await call('/api/config')).json.ads.adsense.client, 'ca-pub-123script');
  assert.equal((await call('/api/admin/ads/config', { method: 'PUT', token: 't-admin', body: { provider: 'evil' } })).json.config.provider, 'adsense');
  assert.equal((await call('/api/admin/ads/config', { method: 'PUT', token: 't-admin', body: { enabled: false } })).json.config.enabled, false);
  assert.equal((await call('/api/config')).json.ads.enabled, false);
});
test('admin: revenue entries + CSV export', async () => {
  assert.equal((await call('/api/admin/ads/revenue', { method: 'POST', token: 't-admin', body: { date: 'yesterday', amount: 1 } })).status, 400);
  assert.equal((await call('/api/admin/ads/revenue', { method: 'POST', token: 't-admin', body: { date: '2026-02-01', amount: -3 } })).status, 400);
  const today = new Date().toISOString().slice(0, 10);
  const add = await call('/api/admin/ads/revenue', { method: 'POST', token: 't-admin', body: { date: today, amount: 2.5, network: 'adsense', note: 'test' } }); assert.equal(add.status, 200);
  const ads = (await call('/api/admin/ads', { token: 't-admin' })).json; assert.equal(ads.revenue.length, 1); assert.equal(ads.series.at(-1).reported, 2.5);
  const csv = await call('/api/admin/ads/export.csv', { token: 't-admin' }); assert.match(csv.headers.get('content-type'), /text\/csv/); assert.match(csv.text, /^date,banner_impressions/); assert.match(csv.text, /rewarded_impressions/);
  assert.equal((await call('/api/admin/ads/revenue/' + add.json.revenue.id, { method: 'DELETE', token: 't-admin' })).status, 200);
});
test('unknown endpoints and bad JSON', async () => {
  assert.equal((await call('/api/nope')).status, 404);
  const r = await fetch(base + '/api/ads/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad' }); assert.equal(r.status, 400);
});
