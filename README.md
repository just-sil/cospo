# 🐑 Woolly Run 2

A canvas sheep platformer for the web: **20 levels across 13 worlds**, with a brand-new themed world for each of levels 11-20, an endless **Woolly Rush** mode, a **coin economy** with a **shop** (wool colours, hats, power-ups), a **daily reward**, **ad containers** (banner, rectangle, interstitial, rewarded), **world / country / clover leaderboards**, **Google · Facebook · e-mail login** and an **admin panel**. Built on **Supabase** (Auth + Postgres) and a small dependency-free **Node.js** server.

All graphics and sound are generated in code (canvas + WebAudio), so there are no image or audio assets to manage.

```
Browser ──(Supabase JS: login, wallet RPCs, leaderboards)──► Supabase (Auth + Postgres + RLS)
   │                                                           ▲ every coin earned/spent is validated in SQL
   └──(/api/*: ad config, ad events, admin)──► Node server ──(service_role key)──┘
```

## What's in the game

| | |
|---|---|
| **Classic worlds** | 🌼 Sunny Meadow (levels 1-4) · 🍄 Whispering Woods (5-8) · 🌵 Dune Desert (9-10). ❄️ Frosty Peaks and 🌋 Ember Volcano now appear in Woolly Rush. Each has its own sky, parallax layers, weather, decorations and enemy skins. |
| **Adventure worlds (11-20)** | 11 🚀 **Space Teleport**: low gravity, a warp pad at the end of each planet (Moon → Mars → Saturn → icy Neptune → Jupiter), rocket finish · 12 🦈 **Deep Ocean**: swimming, sharks, whirlpools, jellyfish, urchin beds · 13 🏴‍☠️ **Pirate Dunes**: sand ships over quicksand, twisters, skeleton pirates firing cannonballs · 14 🥷 **Ninja Bamboo**: throw ninja stars, ninjas ambush from the bamboo, run across water at full speed, floating logs · 15 ☯️ **Immortal Peaks**: divine seals launch you and charge Qi blasts against goblins and demons · 16 🏎️ **Thunder Raceway**: drive a kart, boost pads, rival racers, tar pits, cones · 17 🔮 **Critter Valley**: throw capture orbs; caught critters join your team and zap wild monsters · 18 👹 **Demon Realm**: seals banish nearby demons, curse orbs reverse your controls, talismans · 19 🎬 **Hollywood Lot**: falling stage lights, paparazzi, camera drones, stunt springs · 20 🦸 **Hero City**: shield throw → web shot → laser eyes (switch with ⭐ tokens), laser gates, robots, turrets and web bots. |
| **Levels** | 20 levels built deterministically from 26 classic chunks plus 61 themed ones (themed levels take 2 of every 3 chunks from their world). Levels are ~1.7× longer than in 2.0 (9 → 23 chunks), with a checkpoint every ~5 chunks, 3 golden clovers each and a themed finish. |
| **Things in levels** | walkers (stompable), spiky enemies (don't stomp!), flyers, leapers jumping out of water/lava, spikes, liquid pits, crumbling blocks, `?` coin blocks, springs, moving and lift platforms. |
| **Feel** | coyote time, jump buffering, variable jump height, squash & stretch, particles, screen shake, camera smoothing. |
| **Woolly Rush** | endless mode: chunks keep coming, difficulty rises with distance, and a storm chases you and keeps getting faster. Score = distance + 5 per coin + 25 per stomp. |
| **Controls** | keyboard (←/→ or A/D, Space/↑/W to jump, X/F/Shift to use a power, P/Esc pause, R restart) and on-screen touch buttons on phones (a power button appears in worlds that have one). |

## Coin economy

| Source | Coins |
|---|---|
| Level coins | new best coins count in full; replays pay ¼ |
| First clear of a level | +25 |
| Each new golden clover | +10 |
| Woolly Rush | `min(coins collected, distance ÷ 3, 300)` per run |
| Daily reward | 20 → 30 → 40 → 50 → 60 → 70 → 100 (7-day streak) |
| Rewarded ad | +30, or **double** the last level/run reward (max 15 ads/day, 15 s apart) |

**Spend** coins in the shop on 6 wool colours, 7 hats, and the power-ups Bubble Shield, Coin Magnet, Extra Heart and Second Wind (continue after falling). Second Wind can also be bought straight from the fail screen.

* **Guests** play with a local save in `localStorage`.
* **Logged-in players**: the server is the source of truth. Every action is a Postgres RPC that checks the rules: the level must be unlocked, coins ≤ coins in that level, the time must be physically possible, plus rate limits and daily caps. Every change is written to `coin_ledger` for auditing.
* On the first login on a device, cleared guest levels are replayed through the server, so progress is kept (and re-validated).
* The coin limits per level (`level_meta`) and shop prices (`shop_items`) live in the migration. `npm test` fails if they drift from the game code.

## Ads

Containers: `<div class="ad-slot" data-format="banner|rect">` on the home page, shop, leaderboard and all in-game menus (start, pause, win, fail). Ads never cover live gameplay.

| Placement | Where |
|---|---|
| Banner / rectangle | menus and pages |
| Interstitial | after "Next level" / "Replay" (every N levels, at least X seconds apart) |
| Rewarded | double coins, continue after failing, free coins in the shop |

Pick the provider in **Admin → Ads & revenue** (no redeploy needed):

* **demo**: clearly labelled house ads that link to the shop, the endless mode and so on. This is the default until you configure a network.
* **adsense**: AdSense display units for the containers, and **H5 Games Ads** (`adBreak`) for interstitials and rewarded ads. Enter your `ca-pub-…` ID and slot IDs. You need an approved AdSense account with H5 games ads enabled.
* **meta**: Meta Instant Games (`FBInstant`) banner, interstitial and rewarded-video placements. These only work when the game runs inside Instant Games.

The server counts impressions and clicks per placement per day, estimates revenue using your eCPMs, and lets you enter the real reported revenue to compare. CSV export is included.

## 1. Create / upgrade the Supabase project

1. <https://supabase.com> → **New project** (or use your existing Woolly Run project).
2. **SQL editor** → paste and run `supabase/migrations/20261119000000_init.sql`, then `20261127000000_themed_levels.sql` (or `supabase db push`). Existing projects only need the second file.
   * It can be re-run safely, and it **upgrades a v1 database** in place: it adds the new columns, widens the ad placements and replaces `submit_score`.
   * Old v1 level progress (`profiles.cleared`) is dropped because the 20 new levels are different. Accounts, names, countries and Rush best scores are kept.
3. **Project Settings → API**: copy the Project URL, the `anon` key and the `service_role` key.
4. **Authentication → URL Configuration**: Site URL = your domain. Redirect URLs: `https://your.domain/login.html` and `https://your.domain/`.
5. **Authentication → Providers**: Email (turn *Confirm email* on in production), Google and Facebook. Their redirect URI is `https://<ref>.supabase.co/auth/v1/callback`.

## 2. Run the server

```bash
cp .env.example .env     # SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, ADMIN_EMAILS, SITE_URL
npm start                # zero dependencies, Node 18+  →  http://localhost:3000
```

* `ADMIN_EMAILS`: these addresses become admin on first sign-in, once the e-mail is confirmed. The admin panel is at `/admin`.
* Only `SUPABASE_URL` and the anon key reach the browser (via `/config.js`). The service-role key stays on the server.
* Docker: `docker compose up --build`. Render: `render.yaml` is included. Health check: `/api/health`.
* Without a backend (e.g. serving `public/` as static files), the game still works in guest mode with local saves and demo ads.

## 3. Admin panel (`/admin`)

* **Dashboard**: players (total / active / new), coins in circulation, earned vs spent, coin sources, players per level, top countries, best-selling items, and a 30-day ad revenue chart.
* **Players**: search, give or remove coins (logged in the ledger), ban/unban (also in Supabase Auth), promote/demote, delete.
* **Ads & revenue**: provider, toggles, frequency, AdSense/Meta IDs, eCPMs, reported revenue, CSV export.
* **Scores**: moderate Woolly Rush runs.

## Development

```bash
npm test        # 26 tests: server API (mock Supabase), level data + SQL consistency, economy rules, headless physics
npm run check   # syntax check of server and client JS
npm run levels:check   # a bot plays all 20 levels headless with the real engine and fails if one can't be finished (~30 min; stuck levels are retried with a 4× wider search)
```

```
public/
  index.html  play.html  shop.html  leaderboard.html  login.html  account.html  admin.html
  css/app.css
  js/core.js        save data, coin economy, shop catalog, Supabase sync
  js/ads.js         ad containers + providers (demo / AdSense / Meta)
  js/ui.js          top bar + wallet, toasts, modals, flags
  js/game/levels.js worlds, chunks, deterministic level generator (also used by the tests)
  js/game/engine.js physics, entities, camera, level + endless modes
  js/game/render.js all drawing: parallax, tiles, sheep + skins, enemies, items, weather
  js/game/themes.js art for the themed worlds (enemies, backgrounds, goals, powers, kart, critters)
  js/game/audio.js  WebAudio sound effects + music loop
server/             index.js (boot) · app.js (routes, security, static) · supabase.js (REST/Auth client)
supabase/migrations/20261119000000_init.sql   tables, RLS, economy RPCs, admin RPCs
supabase/migrations/20261127000000_themed_levels.sql   level limits for the longer / themed levels
tools/              solve-levels.js (level bot) · preview-themes.html (open from disk to eyeball the themed levels)
test/               api, game, physics tests + mock Supabase
```

**Changing levels:** edit the chunks in `levels.js`, run `npm test` and `npm run levels:check`, and put the `level_meta` rows the tests ask for into a new migration (the newest migration that writes `level_meta` is the one the test checks). This command prints them:
`node -e "require('./public/js/game/levels.js').levelMeta().forEach(m=>console.log('('+m.level+', '+m.maxCoins+', '+m.minTimeMs+'),'))"`

**Honest limits:** a determined cheater can still send fake level results. The server caps the damage to the coins actually present in each level, with time limits, rate limits and daily ad caps. The ledger and admin tools let you find and fix abuse.
