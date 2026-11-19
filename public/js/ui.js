/* Woolly Run 2 – shared UI: top bar with coin wallet, toasts, modals, countries/flags, coin animations. */
(function () {
  'use strict';
  var CODES = 'AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CD CF CG CH CI CK CL CM CN CO CR CU CV CW CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'.split(' ');
  var names = null; try { names = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) { /* old browser */ }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function flag(cc) { if (!cc || !/^[A-Z]{2}$/.test(cc)) return '🏳️'; return String.fromCodePoint(127397 + cc.charCodeAt(0), 127397 + cc.charCodeAt(1)); }
  function countryName(cc) { if (!cc) return 'Unknown'; try { return (names && names.of(cc)) || cc; } catch (e) { return cc; } }
  function countries() { return CODES.map(function (c) { return { code: c, name: countryName(c) }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }); }
  function fmt(n) { return (n || 0).toLocaleString('en-US'); }
  var COIN = '<svg class="coin-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#f59f00"/><circle cx="12" cy="11" r="9" fill="#ffd43b"/><circle cx="12" cy="11" r="5.6" fill="none" stroke="#f08c00" stroke-width="1.6"/><path d="M8 6.5a7 7 0 0 1 5-2" stroke="#fff6" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
  var LOGO = '<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="lg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6cc3ff"/><stop offset="1" stop-color="#ffd59a"/></linearGradient></defs><rect width="64" height="64" rx="16" fill="url(#lg1)"/><rect y="46" width="64" height="18" fill="#59c35e"/><g fill="#fff"><circle cx="26" cy="32" r="10"/><circle cx="35" cy="28" r="10"/><circle cx="20" cy="38" r="8"/><circle cx="33" cy="38" r="9"/><circle cx="41" cy="35" r="7"/></g><ellipse cx="47" cy="30" rx="6.5" ry="7.5" fill="#2d2838"/><circle cx="49" cy="29" r="2.4" fill="#fff"/><circle cx="49.6" cy="29.2" r="1.2" fill="#111"/><path d="M24 46v6M31 46v6M37 46v6" stroke="#2d2838" stroke-width="3" stroke-linecap="round"/></svg>';

  function toast(msg, type) {
    var wrap = document.getElementById('toasts'); if (!wrap) { wrap = document.createElement('div'); wrap.id = 'toasts'; document.body.appendChild(wrap); }
    var t = document.createElement('div'); t.className = 'toast ' + (type || ''); t.textContent = msg; wrap.appendChild(t);
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 400); }, 2800);
  }
  function modal(o) {
    return new Promise(function (resolve) {
      var ov = document.createElement('div'); ov.className = 'modal-bg';
      ov.innerHTML = '<div class="modal card pop" role="dialog" aria-modal="true">' + (o.title ? '<h2>' + o.title + '</h2>' : '') + '<div class="modal-body">' + (o.html || '') + '</div><div class="modal-btns"></div></div>';
      var btns = ov.querySelector('.modal-btns');
      (o.buttons || [{ label: 'OK', value: true, cls: 'btn-primary' }]).forEach(function (b) {
        var el = document.createElement('button'); el.className = 'btn ' + (b.cls || 'btn-ghost'); el.innerHTML = b.label;
        el.addEventListener('click', function () { ov.remove(); resolve(b.value); }); btns.appendChild(el);
      });
      ov.addEventListener('click', function (e) { if (e.target === ov && o.dismiss !== false) { ov.remove(); resolve(null); } });
      document.body.appendChild(ov); var f = btns.querySelector('button'); if (f) f.focus();
    });
  }
  function countUp(el, from, to, ms) {
    var t0 = performance.now(); ms = ms || 700;
    (function f(now) { var k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(Math.round(from + (to - from) * e)); if (k < 1) requestAnimationFrame(f); })(t0);
  }
  /** Little coins flying from an element to the wallet in the top bar. */
  function coinFly(fromEl, n) {
    var pill = document.querySelector('.wallet'); if (!pill || !fromEl) return;
    var a = fromEl.getBoundingClientRect(), b = pill.getBoundingClientRect();
    for (var i = 0; i < Math.min(12, n || 8); i++) (function (i) {
      var c = document.createElement('div'); c.className = 'fly-coin'; c.innerHTML = COIN; document.body.appendChild(c);
      var sx = a.left + a.width / 2 + (Math.random() - 0.5) * 60, sy = a.top + a.height / 2 + (Math.random() - 0.5) * 30;
      c.style.left = sx + 'px'; c.style.top = sy + 'px';
      c.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: 'translate(' + (b.left + 12 - sx) + 'px,' + (b.top + 10 - sy) + 'px) scale(.6)', opacity: 0.9 }], { duration: 650 + i * 45, easing: 'cubic-bezier(.5,-0.3,.7,1)', fill: 'forwards' })
        .onfinish = function () { c.remove(); pill.classList.remove('bump'); void pill.offsetWidth; pill.classList.add('bump'); if (window.WoolAudio && i === 0) window.WoolAudio.play('coin'); };
    })(i);
  }

  function header(active) {
    var el = document.getElementById('topbar'); if (!el) return;
    var W = window.Wool;
    el.innerHTML = '<a class="brand" href="/">' + LOGO + '<span>Woolly<b>Run</b></span></a>' +
      '<nav class="nav">' +
      '<a href="/" data-k="home"><span>🗺️</span><em>Levels</em></a>' +
      '<a href="/play.html?mode=endless" data-k="endless"><span>⚡</span><em>Rush</em></a>' +
      '<a href="/shop.html" data-k="shop"><span>🛍️</span><em>Shop</em></a>' +
      '<a href="/leaderboard.html" data-k="ranks"><span>🏆</span><em>Ranks</em></a></nav>' +
      '<a class="wallet" href="/shop.html" title="Your coins">' + COIN + '<b id="walletN">0</b><i>+</i></a>' +
      '<a class="me" id="meBtn" href="/login.html">Log in</a>';
    var a = el.querySelector('[data-k="' + active + '"]'); if (a) a.classList.add('on');
    var n = document.getElementById('walletN'), shown = W.state.coins;
    n.textContent = fmt(shown);
    W.on('change', function (s) { if (s.coins !== shown) { countUp(n, shown, s.coins, 600); shown = s.coins; } });
    function me() {
      var b = document.getElementById('meBtn'), p = W.profile;
      if (W.loggedIn() && p) { b.href = '/account.html'; b.innerHTML = (p.avatar_url ? '<img src="' + esc(p.avatar_url) + '" alt="">' : '<span class="av">' + esc((p.name || '?').slice(0, 1).toUpperCase()) + '</span>') + '<em>' + esc(p.name) + '</em>'; b.classList.add('in'); }
      else { b.href = '/login.html'; b.textContent = W.hasBackend() ? 'Log in' : 'Guest'; b.classList.remove('in'); }
    }
    me(); W.on('auth', me);
  }
  function settingsButtons(container) {
    var W = window.Wool, AU = window.WoolAudio; if (!container) return;
    function draw() { container.innerHTML = '<button class="icon-btn" data-s="sound" title="Sound">' + (W.state.settings.sound ? '🔊' : '🔇') + '</button><button class="icon-btn" data-s="music" title="Music">' + (W.state.settings.music ? '🎵' : '🎵̸') + '</button>'; }
    draw();
    container.addEventListener('click', function (e) { var b = e.target.closest('[data-s]'); if (!b) return; var k = b.getAttribute('data-s'); W.setSetting(k, !W.state.settings[k]); if (AU) { AU.setMuted(!W.state.settings.sound); AU.setMusic(W.state.settings.music); } draw(); });
    if (AU) { AU.setMuted(!W.state.settings.sound); AU.setMusic(W.state.settings.music); }
  }

  window.UI = { esc: esc, flag: flag, countryName: countryName, countries: countries, fmt: fmt, toast: toast, modal: modal, countUp: countUp, coinFly: coinFly, header: header, settingsButtons: settingsButtons, COIN: COIN, LOGO: LOGO, CODES: CODES };
})();
