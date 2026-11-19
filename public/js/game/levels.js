/* Woolly Run 2 – worlds, level chunks and the deterministic level generator.
 * Works in the browser (window.WoolLevels) and in Node (require) so the server tests
 * can verify the coin limits stored in the database.
 *
 * Tile legend (one character = one 40px tile, 14 rows per level):
 *   .  empty           #  ground           =  one-way platform    B  crumbling block
 *   ?  bonus block     o  coin             *  golden clover slot  ^  spikes
 *   ~  hazard liquid   w  walker enemy     h  spiky enemy         b  flyer enemy
 *   f  leaper (jumps out of liquid)        s  spring              M  moving platform (horizontal)
 *   V  moving platform (vertical)          C  checkpoint          G  goal              P  player start
 */
(function (root) {
  'use strict';
  var ROWS = 14, TILE = 40;

  var WORLDS = [
    { id: 'meadow', name: 'Sunny Meadow', emoji: '🌼', slippery: false,
      sky: ['#5fb7ff', '#bfe6ff', '#ffe9c2'], sun: '#fff4b0', far: '#8fb8de', mid: '#6cc070', near: '#4fa65a',
      top: '#6fd36b', topDark: '#3f9d48', soil: '#a8703e', soilDark: '#7b4f2a', rock: '#c48a52',
      liquid: ['#4ec0ff', '#1f7fd1'], plat: '#b9824d', platTop: '#79d86f',
      enemy: { walker: 'wolf', flyer: 'bee', spiky: 'hedgehog', leaper: 'fish' }, weather: 'petals', decor: ['flower', 'tuft', 'flower', 'bush', 'tuft'] },
    { id: 'forest', name: 'Whispering Woods', emoji: '🍄', slippery: false,
      sky: ['#2a6f6b', '#6fb39a', '#d6f0c4'], sun: '#fff7d6', far: '#3f7a6a', mid: '#2f6a4f', near: '#245a3f',
      top: '#58b85a', topDark: '#2f7a3b', soil: '#7a5233', soilDark: '#553822', rock: '#8d6a4a',
      liquid: ['#4fd1b5', '#1d8a76'], plat: '#8a5a35', platTop: '#5fbf5c',
      enemy: { walker: 'boar', flyer: 'bat', spiky: 'hedgehog', leaper: 'fish' }, weather: 'fireflies', decor: ['mushroom', 'tuft', 'fern', 'mushroom', 'stump'] },
    { id: 'desert', name: 'Dune Desert', emoji: '🌵', slippery: false,
      sky: ['#ff9e5e', '#ffc98a', '#fff0c9'], sun: '#fffbe0', far: '#e8a86a', mid: '#e0b673', near: '#d29a55',
      top: '#f3d38a', topDark: '#d4a95b', soil: '#d9a35c', soilDark: '#b07a3c', rock: '#e2b06e',
      liquid: ['#e9c46a', '#b8873b'], plat: '#c98d4f', platTop: '#f5da95',
      enemy: { walker: 'scorpion', flyer: 'vulture', spiky: 'cactus', leaper: 'worm' }, weather: 'sand', decor: ['cactus', 'rock', 'skull', 'cactus', 'tuft'] },
    { id: 'frost', name: 'Frosty Peaks', emoji: '❄️', slippery: true,
      sky: ['#3b5fa8', '#8fb6e8', '#e8f4ff'], sun: '#ffffff', far: '#a9c4e8', mid: '#cfe0f5', near: '#b3cbe8',
      top: '#ffffff', topDark: '#c9def5', soil: '#7d9cc4', soilDark: '#5a789f', rock: '#9cb7da',
      liquid: ['#9be7ff', '#3aa0d8'], plat: '#8aa9cf', platTop: '#ffffff',
      enemy: { walker: 'penguin', flyer: 'owl', spiky: 'urchin', leaper: 'fish' }, weather: 'snow', decor: ['pine', 'snowman', 'crystal', 'pine', 'rock'] },
    { id: 'volcano', name: 'Ember Volcano', emoji: '🌋', slippery: false,
      sky: ['#1b0f2e', '#5a1f3d', '#d2553a'], sun: '#ffb070', far: '#4a2338', mid: '#3a1c2c', near: '#2b1520',
      top: '#5c4a5e', topDark: '#3a2c3c', soil: '#3b2a35', soilDark: '#251a22', rock: '#6b4a58',
      liquid: ['#ffb02e', '#e8411f'], plat: '#4a3542', platTop: '#ff8a3d',
      enemy: { walker: 'imp', flyer: 'firebat', spiky: 'magmaurchin', leaper: 'fireball' }, weather: 'embers', decor: ['crystal', 'rock', 'vent', 'crystal', 'rock'] }
  ];

  var LEVEL_NAMES = [
    'Sunrise Pasture', 'Clover Hills', 'Buttercup Brook', 'Windmill Ridge',
    'Mossy Trail', 'Mushroom Hollow', 'Firefly Glade', "Owl's Canopy",
    'Golden Dunes', 'Cactus Canyon', 'Mirage Oasis', 'Scorpion Pass',
    'Snowdrift Slope', 'Icicle Cave', 'Aurora Lake', 'Blizzard Summit',
    'Ashen Path', 'Magma Falls', 'Obsidian Keep', 'Heart of the Volcano'
  ];
  var LEVEL_COUNT = LEVEL_NAMES.length;

  // Chunks are bottom-aligned: the last string is row 13 (the bottom of the level).
  var START = ['..........', '..........', '..........', '..........', '..........', '.P........', '##########', '##########'];
  var END = [
    '....ooo.............',
    '....................',
    '....................',
    '....................',
    '....................',
    '...........G........',
    '####################',
    '####################'];
  var CHECK = ['..............', '..............', '....o.o.o.....', '..............', '..............', '.......C......', '##############', '##############'];

  var CHUNKS = [
    { id: 'flat', d: 1, rows: ['..............', '..............', '...ooooo......', '..............', '..............', '.........*....', '##############', '##############'] },
    { id: 'gap2', d: 1, rows: ['..............', '.....o*o......', '..............', '....o...o.....', '..............', '..............', '#####...######', '#####...######'] },
    { id: 'steps', d: 1, rows: ['..............', '.......*......', '......###.....', '....o#####o...', '...o#######o..', '..o#########o.', '##############', '##############'] },
    { id: 'float', d: 1, rows: ['.......*......', '..............', '.....ooo......', '....=====.....', '.o..........o.', '..............', '##############', '##############'] },
    { id: 'walker', d: 1, rows: ['..............', '..............', '..........*...', '...ooo..ooo...', '..............', '.......w......', '##############', '##############'] },
    { id: 'bonus', d: 1, rows: ['..............', '..............', '....?.?.?.....', '..............', '..............', '..w.......*...', '##############', '##############'] },
    { id: 'pitplat', d: 2, rows: ['..............', '.......*......', '..............', '......===.....', '....o.....o...', '..............', '####.......###', '####.......###'] },
    { id: 'spikes', d: 2, rows: ['..............', '.....ooo......', '..............', '..............', '..............', '.....^^^...*..', '##############', '##############'] },
    { id: 'pool', d: 2, rows: ['..............', '......*.......', '.....o.o......', '....o...o.....', '..............', '..............', '####~~~~######', '####~~~~######'] },
    { id: 'crumble', d: 2, rows: ['..............', '......*.......', '...o.o.o.o....', '..............', '..............', '..............', '##BBBBBBBB####', '##........####'] },
    { id: 'spring', d: 2, rows: ['.......ooo.......', '.................', '.......*.........', '.................', '.................', '.........#####...', '.........#####...', '.........#####...', '....s....#####...', '#################', '#################'] },
    { id: 'tunnel', d: 3, rows: ['##############', '..............', '...?o?..?o?...', '..............', '..............', '...w.....w..*.', '##############', '##############'] },
    { id: 'mover', d: 3, rows: ['..............', '.....ooo..*...', '..............', '..............', '...M..........', '..............', '##........####', '##........####'] },
    { id: 'lift', d: 3, rows: ['..............', '..........*...', '.........###..', '.........###..', '..V......###..', '.........###..', '##############', '##############'] },
    { id: 'patrol', d: 3, rows: ['..............', '...ooo...*....', '..===....===..', '..............', '..............', '....w....w....', '##############', '##############'] },
    { id: 'spiky', d: 3, rows: ['..............', '..........*...', '.....ooo......', '..............', '..............', '...h.....h....', '##############', '##############'] },
    { id: 'flyers', d: 3, rows: ['..............', '.....b....*...', '..............', '..o.o.o.o.o...', '..........b...', '..............', '##############', '##############'] },
    { id: 'skysteps', d: 4, rows: ['..............', '.........*....', '.......##.....', '.....##.......', '...##.........', '..............', '##^^^^^^^^^###', '##############'] },
    { id: 'pillars', d: 4, rows: ['..............', '..o...*...o...', '..............', '..............', '..............', '..............', '##..##..##..##', '##..##..##..##'] },
    { id: 'crumblepool', d: 4, rows: ['..............', '.....*........', '..............', '...BBB..BBB...', '..............', '..............', '##~~~~~~~~~~##', '##~~~~~~~~~~##'] },
    { id: 'leapers', d: 4, rows: ['..............', '......*.......', '..............', '.....===......', '..............', '..............', '###~f~~~~f~###', '###~~~~~~~~###'] },
    { id: 'springpool', d: 4, rows: ['......ooo......', '...............', '......*........', '...............', '...............', '...............', '...............', '...s...........', '#####~~~~~#####', '#####~~~~~#####'] },
    { id: 'spikeroute', d: 5, rows: ['......*.......', '..............', '....==...==...', '..............', '.==.........=.', '..............', '#^^^^^^^^^^^^#', '##############'] },
    { id: 'pack', d: 5, rows: ['..............', '...ooo..ooo...', '..===....===..', '..............', '..............', '..w..h..w...*.', '##############', '##############'] },
    { id: 'climb', d: 5, rows: ['........*.....', '......===.....', '..............', '...===........', '..............', '......===.....', '..............', '...===........', '..............', '.......b......', '##############', '##############'] },
    { id: 'gauntlet', d: 5, rows: ['..............', '..o..*....o...', '..............', '...b......b...', '..............', '..............', '##BB~~BB~~BB##', '##~~~~~~~~~~##'] }
  ];

  var MAX_D = [1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5];

  function rng(seed) { // mulberry32
    var a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function pad(rows) {
    var w = rows[0].length, out = [], i;
    for (i = 0; i < rows.length; i++) if (rows[i].length !== w) throw new Error('Chunk row width mismatch: ' + rows.join('|'));
    var blank = new Array(w + 1).join('.');
    for (i = 0; i < ROWS - rows.length; i++) out.push(blank);
    return out.concat(rows);
  }
  function join(chunks) {
    var grid = [], r, c;
    for (r = 0; r < ROWS; r++) grid.push([]);
    for (c = 0; c < chunks.length; c++) {
      var p = pad(chunks[c]);
      for (r = 0; r < ROWS; r++) Array.prototype.push.apply(grid[r], p[r].split(''));
    }
    return grid;
  }
  function pickChunk(rand, maxD, prevId) {
    var pool = CHUNKS.filter(function (c) { return c.d <= maxD && c.id !== prevId; });
    var weights = pool.map(function (c) { return 1 + (c.d === maxD ? 2.2 : 0) + (c.d === maxD - 1 ? 1 : 0); });
    var total = weights.reduce(function (a, b) { return a + b; }, 0), x = rand() * total;
    for (var i = 0; i < pool.length; i++) { x -= weights[i]; if (x <= 0) return pool[i]; }
    return pool[pool.length - 1];
  }
  /** Turn exactly three `*` slots into clovers (spread over the level), the rest into coins. */
  function placeClovers(grid, rand) {
    var slots = [], r, c;
    for (r = 0; r < ROWS; r++) for (c = 0; c < grid[r].length; c++) if (grid[r][c] === '*') slots.push([r, c]);
    slots.sort(function (a, b) { return a[1] - b[1]; });
    var chosen = [];
    if (slots.length >= 3) {
      for (var k = 0; k < 3; k++) {
        var lo = Math.floor(slots.length * k / 3), hi = Math.floor(slots.length * (k + 1) / 3);
        chosen.push(slots[lo + Math.floor(rand() * (hi - lo))]);
      }
    } else chosen = slots;
    slots.forEach(function (s) { grid[s[0]][s[1]] = 'o'; });
    chosen.forEach(function (s) { grid[s[0]][s[1]] = '*'; });
  }
  function stats(grid) {
    var coins = 0, clovers = 0;
    grid.forEach(function (row) { row.forEach(function (ch) { if (ch === 'o' || ch === '?') coins++; else if (ch === '*') clovers++; }); });
    return { coins: coins, clovers: clovers, width: grid[0].length };
  }

  /** Build level n (1-based). Deterministic: the same n always gives the same level. */
  function buildLevel(n) {
    if (!(n >= 1 && n <= LEVEL_COUNT)) throw new Error('No such level: ' + n);
    var world = WORLDS[Math.floor((n - 1) / 4)], rand = rng(n * 7919 + 1301);
    var maxD = MAX_D[n - 1], count = 5 + Math.floor(n * 0.5), list = [START], prev = null, i;
    var checkpoints = count >= 11 ? [Math.floor(count / 3), Math.floor(2 * count / 3)] : [Math.floor(count / 2)];
    for (i = 0; i < count; i++) {
      if (checkpoints.indexOf(i) >= 0) list.push(CHECK);
      var ch = pickChunk(rand, maxD, prev); prev = ch.id; list.push(ch.rows);
    }
    list.push(END);
    var grid = join(list);
    placeClovers(grid, rand);
    var s = stats(grid);
    return { n: n, name: LEVEL_NAMES[n - 1], world: world, worldIndex: Math.floor((n - 1) / 4), grid: grid, rows: ROWS, cols: s.width,
      maxCoins: s.coins, clovers: s.clovers, minTimeMs: minTimeMs(s.width) };
  }
  /** A run faster than this is physically impossible (max run speed is 7.5 tiles/s). */
  function minTimeMs(cols) { return Math.floor(cols / 12 * 1000); }

  /** Endless mode: an infinite stream of chunks that gets harder with distance. */
  function endlessStream(seed) {
    var rand = rng(seed >>> 0), prev = null, n = 0;
    return {
      first: function () { return pad(START.map(function (r) { return r + '....'; })); },
      next: function (distanceTiles) {
        n++;
        var maxD = Math.min(5, 1 + Math.floor(distanceTiles / 180));
        var ch = pickChunk(rand, maxD, prev); prev = ch.id;
        // in endless mode clover slots become coin bundles and there are no checkpoints/goals
        return pad(ch.rows.map(function (r) { return r.replace(/\*/g, 'o'); }));
      }
    };
  }

  function levelMeta() {
    var out = [];
    for (var n = 1; n <= LEVEL_COUNT; n++) { var L = buildLevel(n); out.push({ level: n, maxCoins: L.maxCoins, minTimeMs: L.minTimeMs, cols: L.cols, clovers: L.clovers }); }
    return out;
  }

  var api = { ROWS: ROWS, TILE: TILE, WORLDS: WORLDS, LEVEL_NAMES: LEVEL_NAMES, LEVEL_COUNT: LEVEL_COUNT, CHUNKS: CHUNKS,
    buildLevel: buildLevel, endlessStream: endlessStream, levelMeta: levelMeta, rng: rng, pad: pad,
    worldOf: function (n) { return WORLDS[Math.floor((n - 1) / 4)]; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WoolLevels = api;
})(typeof self !== 'undefined' ? self : this);
