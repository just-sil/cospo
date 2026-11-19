/* Woolly Run 2 – ad containers.
 *   <div class="ad-slot" data-format="banner|rect"></div>  → filled by Ads.mount()
 *   Ads.interstitial(reason)  → full-screen ad between levels (frequency-capped)
 *   Ads.rewarded(reason)      → resolves true when the player watched to the end
 * Providers (chosen in Admin → Ads): "demo" (house ads, clearly labelled), "adsense" (AdSense display
 * + H5 Games Ads adBreak for interstitial/rewarded) and "meta" (Meta Instant Games, FBInstant SDK). */
(function () {
  'use strict';
  if (window.Ads) return;
  var DEFAULT = { enabled: true, provider: 'demo', banner: { enabled: true }, interstitial: { enabled: true, minGapSec: 90, everyLevels: 2 }, rewarded: { enabled: true },
    adsense: { client: '', bannerSlot: '', rectSlot: '' }, meta: { banner: '', interstitial: '', rewarded: '' } };
  var cfg = DEFAULT, cfgP = null, lastInter = 0, levelCount = 0, adsenseP = null;
  var HOUSE = [
    { e: '🛍️', t: 'New hats in the Shop!', s: 'Crowns, viking helms and more', href: '/shop.html', bg: 'linear-gradient(120deg,#ff8a5b,#ff5e8a)' },
    { e: '⚡', t: 'Try Woolly Rush', s: 'Outrun the storm in endless mode', href: '/play.html?mode=endless', bg: 'linear-gradient(120deg,#5b8cff,#8a5bff)' },
    { e: '🏆', t: 'Climb the world ranking', s: 'Beat players from your country', href: '/leaderboard.html', bg: 'linear-gradient(120deg,#1fb978,#13a3c2)' },
    { e: '🎁', t: 'Daily reward waiting', s: 'Log in every day for bigger prizes', href: '/', bg: 'linear-gradient(120deg,#f7b733,#fc4a1a)' },
    { e: '🌈', t: 'Rainbow Fleece', s: 'The flashiest sheep in the meadow', href: '/shop.html', bg: 'linear-gradient(120deg,#ff5f6d,#ffc371,#47e891,#4facfe)' }
  ];
  function track(placement, event) { try { fetch('/api/ads/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ placement: placement, event: event }), keepalive: true }).catch(function () {}); } catch (e) { /* offline */ } }
  function merge(a, b) { var o = {}; for (var k in a) o[k] = (b && b[k] !== undefined) ? (typeof a[k] === 'object' && a[k] && !Array.isArray(a[k]) ? merge(a[k], b[k]) : b[k]) : a[k]; return o; }
  function init() {
    if (!cfgP) cfgP = fetch('/api/config').then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }).then(function (j) { cfg = merge(DEFAULT, j.ads || {}); return cfg; });
    return cfgP;
  }
  function inMeta() { return typeof window.FBInstant !== 'undefined' && cfg.provider === 'meta'; }
  function loadAdsense() {
    if (adsenseP) return adsenseP;
    adsenseP = new Promise(function (ok) {
      if (!cfg.adsense.client) return ok(false);
      window.adsbygoogle = window.adsbygoogle || [];
      window.adBreak = window.adConfig = function (o) { window.adsbygoogle.push(o); };
      var s = document.createElement('script'); s.async = true; s.crossOrigin = 'anonymous';
      s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(cfg.adsense.client);
      s.setAttribute('data-ad-frequency-hint', Math.max(30, cfg.interstitial.minGapSec || 30) + 's');
      s.onload = function () { try { window.adConfig({ preloadAdBreaks: 'on', sound: 'on' }); } catch (e) { /* ignore */ } ok(true); }; s.onerror = function () { ok(false); };
      document.head.appendChild(s);
    });
    return adsenseP;
  }

  // ---------- containers ----------
  var houseI = Math.floor(Math.random() * HOUSE.length);
  function house(el, format) {
    var h = HOUSE[houseI++ % HOUSE.length];
    el.innerHTML = '<a class="ad-house ad-' + format + '" href="' + h.href + '" style="background:' + h.bg + '"><span class="ad-tag">Ad · demo</span><b class="ad-emoji">' + h.e + '</b><span class="ad-txt"><b>' + h.t + '</b><small>' + h.s + '</small></span><span class="ad-cta">Open</span></a>';
    el.querySelector('a').addEventListener('click', function () { track(format === 'rect' ? 'rect' : 'banner', 'click'); });
    track(format === 'rect' ? 'rect' : 'banner', 'impression');
  }
  function mount(root) {
    return init().then(function () {
      var slots = (root || document).querySelectorAll('.ad-slot');
      Array.prototype.forEach.call(slots, function (el) {
        var format = el.getAttribute('data-format') || 'banner';
        if (!cfg.enabled || !cfg.banner.enabled) { el.hidden = true; return; }
        el.hidden = false; el.classList.add('ad-ready');
        if (cfg.provider === 'adsense' && cfg.adsense.client && (format === 'rect' ? cfg.adsense.rectSlot : cfg.adsense.bannerSlot)) {
          loadAdsense().then(function (ok) {
            if (!ok) return house(el, format);
            el.innerHTML = '<span class="ad-tag">Advertisement</span><ins class="adsbygoogle" style="display:block;width:100%;height:100%" data-ad-client="' + cfg.adsense.client + '" data-ad-slot="' + (format === 'rect' ? cfg.adsense.rectSlot : cfg.adsense.bannerSlot) + '"' + (format === 'banner' ? ' data-ad-format="horizontal" data-full-width-responsive="true"' : '') + '></ins>';
            try { (window.adsbygoogle = window.adsbygoogle || []).push({}); track(format === 'rect' ? 'rect' : 'banner', 'impression'); } catch (e) { house(el, format); }
          });
        } else if (inMeta() && format === 'banner' && cfg.meta.banner) {
          el.hidden = true; // Meta draws its own native banner
          window.FBInstant.loadBannerAdAsync(cfg.meta.banner).then(function () { track('banner', 'impression'); }).catch(function () { el.hidden = false; house(el, format); });
        } else house(el, format);
      });
    });
  }

  // ---------- full-screen demo player ----------
  function demoOverlay(kind, seconds) {
    return new Promise(function (resolve) {
      var h = HOUSE[houseI++ % HOUSE.length], left = seconds, done = false;
      var ov = document.createElement('div'); ov.className = 'ad-full';
      ov.innerHTML = '<div class="ad-full-top"><span>' + (kind === 'rewarded' ? '🎁 Rewarded ad · demo' : 'Advertisement · demo') + '</span><button class="ad-x" aria-label="Close ad">✕</button></div>' +
        '<div class="ad-full-card" style="background:' + h.bg + '"><b>' + h.e + '</b><h2>' + h.t + '</h2><p>' + h.s + '</p><p class="ad-note">Replace this placeholder with AdSense or Meta in the admin panel.</p></div>' +
        '<div class="ad-bar"><i></i></div><p class="ad-count"></p>';
      document.body.appendChild(ov);
      var bar = ov.querySelector('.ad-bar i'), cnt = ov.querySelector('.ad-count'), x = ov.querySelector('.ad-x');
      function upd() { bar.style.width = ((seconds - left) / seconds * 100) + '%'; cnt.textContent = left > 0 ? (kind === 'rewarded' ? 'Reward in ' + left + 's' : 'You can close in ' + left + 's') : (kind === 'rewarded' ? 'Reward unlocked! 🎉' : 'Thanks for supporting Woolly Run'); x.classList.toggle('ready', left <= 0 || kind === 'rewarded'); }
      upd();
      var iv = setInterval(function () { left--; upd(); if (left <= 0) { clearInterval(iv); if (kind !== 'rewarded') x.focus(); } }, 1000);
      x.addEventListener('click', function () {
        if (kind !== 'rewarded' && left > 0) return;
        if (kind === 'rewarded' && left > 0 && !confirm('Close the ad? You will not get the reward.')) return;
        if (done) return; done = true; clearInterval(iv); ov.remove(); resolve(left <= 0);
      });
      ov.querySelector('.ad-full-card').addEventListener('click', function () { track(kind, 'click'); window.open(h.href, '_blank'); });
    });
  }

  function interstitial(reason) {
    return init().then(function () {
      levelCount++;
      var gap = (Date.now() - lastInter) / 1000;
      if (!cfg.enabled || !cfg.interstitial.enabled || gap < (cfg.interstitial.minGapSec || 0) || levelCount % Math.max(1, cfg.interstitial.everyLevels || 1) !== 0) return false;
      lastInter = Date.now();
      if (inMeta() && cfg.meta.interstitial) {
        return window.FBInstant.getInterstitialAdAsync(cfg.meta.interstitial).then(function (ad) { return ad.loadAsync().then(function () { return ad.showAsync(); }); }).then(function () { track('interstitial', 'impression'); return true; }).catch(function () { return false; });
      }
      if (cfg.provider === 'adsense' && cfg.adsense.client) {
        return loadAdsense().then(function (ok) { if (!ok) return false; return new Promise(function (res) { window.adBreak({ type: 'next', name: reason || 'level', adViewed: function () { track('interstitial', 'impression'); }, adBreakDone: function () { res(true); } }); }); });
      }
      track('interstitial', 'impression');
      return demoOverlay('interstitial', 4).then(function () { return true; });
    });
  }
  function rewarded(reason) {
    return init().then(function () {
      if (!cfg.enabled || !cfg.rewarded.enabled) return false;
      if (inMeta() && cfg.meta.rewarded) {
        return window.FBInstant.getRewardedVideoAsync(cfg.meta.rewarded).then(function (ad) { return ad.loadAsync().then(function () { return ad.showAsync(); }); }).then(function () { track('rewarded', 'impression'); return true; }).catch(function () { return false; });
      }
      if (cfg.provider === 'adsense' && cfg.adsense.client) {
        return loadAdsense().then(function (ok) {
          if (!ok) return false;
          return new Promise(function (res) {
            var granted = false;
            window.adBreak({ type: 'reward', name: reason || 'reward',
              beforeReward: function (showAdFn) { showAdFn(); }, adDismissed: function () { granted = false; },
              adViewed: function () { granted = true; track('rewarded', 'impression'); }, adBreakDone: function () { res(granted); } });
          });
        });
      }
      track('rewarded', 'impression');
      return demoOverlay('rewarded', 5);
    });
  }
  window.Ads = { init: init, mount: mount, interstitial: interstitial, rewarded: rewarded, available: function () { return init().then(function () { return cfg.enabled && cfg.rewarded.enabled; }); }, config: function () { return cfg; } };
})();
