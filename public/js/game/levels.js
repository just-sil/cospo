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
 *   (themed worlds add more tiles, see THEME_CHUNKS)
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
      sky: ['#24407e', '#5f8fd0', '#c4ddf5'], sun: '#ffffff', far: '#7f9fcf', mid: '#6d8fc2', near: '#5878ad',
      top: '#ffffff', topDark: '#b9d3f0', soil: '#4f6fa3', soilDark: '#34507f', rock: '#8aa6cf',
      liquid: ['#7fdcff', '#2a86c4'], plat: '#5a79ab', platTop: '#e8f4ff',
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
    'Golden Dunes', 'Cactus Canyon',
    'Moon to Jupiter', 'Shark Reef', 'Skeleton Sands', 'Bamboo Shadows', 'Divine Seal Peak',
    'Thunder Raceway', 'Critter Catch', 'Cursed Demon Gate', 'Lights, Camera, Action!', 'Hero City Showdown'
  ];
  var LEVEL_COUNT = LEVEL_NAMES.length;

  // ---------- themed worlds (levels 11-20): one world per level, each with its own mechanics ----------
  function W(o) { return o; }
  var SPACE_ENEMY = { walker: 'alien', flyer: 'ufo', spiky: 'crystalcrab', leaper: 'meteor', shooter: 'alienturret' };
  var ZONES = [
    W({ id: 'moon', zone: 'Moon', grav: 0.45, emoji: '🌕', sky: ['#05060f', '#151a33', '#2d3458'], sun: '#e9f1ff', far: '#4a4f66', mid: '#5d6380', near: '#70779a',
      top: '#c9ccd8', topDark: '#9a9eb0', soil: '#7d8196', soilDark: '#5a5e72', rock: '#a3a7b8', liquid: ['#9cff7a', '#38b000'], plat: '#6c7190', platTop: '#d7dae6', weather: 'stars', decor: ['crater', 'moonrock', 'flagpole', 'crater', 'moonrock'] }),
    W({ id: 'mars', zone: 'Mars', grav: 0.62, emoji: '🔴', sky: ['#2a0e0a', '#7a2e1c', '#d9774a'], sun: '#ffe2c4', far: '#8c3b22', mid: '#a4472a', near: '#b85535',
      top: '#e07a4a', topDark: '#b2502c', soil: '#9c4024', soilDark: '#6e2a17', rock: '#c8673f', liquid: ['#ffb347', '#d9480f'], plat: '#7d3420', platTop: '#f09a6a', weather: 'dust', decor: ['moonrock', 'rover', 'crater', 'moonrock', 'antenna'] }),
    W({ id: 'saturn', zone: 'Saturn', grav: 0.8, emoji: '🪐', sky: ['#120a2a', '#3b2466', '#8a5fb8'], sun: '#ffeec2', far: '#4b3378', mid: '#5c3f8f', near: '#6d4ca3',
      top: '#e8c97a', topDark: '#bf9c4f', soil: '#7a5a9e', soilDark: '#553d73', rock: '#b39ddb', liquid: ['#7df9ff', '#2aa7c9'], plat: '#5c4385', platTop: '#f2d891', weather: 'stars', decor: ['crystal', 'moonrock', 'crater', 'crystal'] }),
    W({ id: 'neptune', zone: 'Neptune', grav: 0.95, slippery: true, emoji: '🔵', sky: ['#020b2a', '#0c2f6b', '#2f6fbf'], sun: '#dff6ff', far: '#1b3f7a', mid: '#21508f', near: '#2a61a8',
      top: '#d8f3ff', topDark: '#94c9ec', soil: '#2f64a6', soilDark: '#1f467a', rock: '#7fb3e0', liquid: ['#a5f3ff', '#3aa6d9'], plat: '#2a5592', platTop: '#e6f8ff', weather: 'snow', decor: ['crystal', 'moonrock', 'crystal', 'crater'] }),
    W({ id: 'jupiter', zone: 'Jupiter', grav: 1.2, emoji: '🟠', sky: ['#1c0f08', '#5c3317', '#c98a4b'], sun: '#ffe9c9', far: '#7a4a26', mid: '#8f5a30', near: '#a36a3a',
      top: '#f0c08a', topDark: '#c8925a', soil: '#9a6034', soilDark: '#6e4222', rock: '#d9a06a', liquid: ['#ff7b54', '#c2361a'], plat: '#7a4a26', platTop: '#ffd7a8', weather: 'dust', decor: ['moonrock', 'crater', 'antenna', 'moonrock'] })
  ];
  ZONES.forEach(function (z) {
    z.theme = 'space'; z.name = 'Planet Hopper'; z.enemy = SPACE_ENEMY; z.goal = 'rocket'; z.slippery = !!z.slippery;
    z.phys = { grav: z.grav, jump: Math.sqrt(z.grav) * 1.15 };
  });

  var THEMES = [
    // 11
    W({ id: 'space', theme: 'space', name: 'Space Teleport', emoji: '🚀', zones: ZONES, speed: 1.15,
      tips: 'Low gravity! Step on the glowing <b>teleporter</b> at the end of each planet to warp on: Moon → Mars → Saturn → Neptune → Jupiter.' }),
    // 12
    W({ id: 'ocean', theme: 'ocean', name: 'Deep Ocean', emoji: '🦈', slippery: false, phys: { swim: true, run: 0.82 },
      sky: ['#03203f', '#0b4f7a', '#1c86a8'], sun: '#bff6ff', far: '#0d3b5c', mid: '#0f4f6e', near: '#136382',
      top: '#f2d9a0', topDark: '#cfae6e', soil: '#c7a066', soilDark: '#9a7444', rock: '#e07a5f', liquid: ['#7b2cbf', '#3c096c'], plat: '#c75b7a', platTop: '#ff8fab',
      enemy: { walker: 'crab', flyer: 'jelly', spiky: 'urchin', leaper: 'eel', charger: 'shark', tornado: 'whirlpool', shooter: 'puffer' }, weather: 'bubbles',
      decor: ['seaweed', 'coral', 'shell', 'seaweed', 'anemone', 'chest'], goal: 'sub',
      tips: 'You are <b>swimming</b>! Tap jump to swim up, hold it to rise. Dodge sharks, whirlpools and the purple urchin beds.' }),
    // 13
    W({ id: 'pirate', theme: 'pirate', name: 'Pirate Dunes', emoji: '🏴‍☠️', slippery: false,
      sky: ['#2b1846', '#a8455a', '#f4a259'], sun: '#ffe8b0', far: '#8a4a5e', mid: '#c47a5a', near: '#d9955f',
      top: '#f3cf86', topDark: '#d2a457', soil: '#c98f4e', soilDark: '#9a6532', rock: '#b88b5a', liquid: ['#e8c27a', '#b58840'], plat: '#7a4a2a', platTop: '#b07a48',
      enemy: { walker: 'skeleton', flyer: 'skullparrot', spiky: 'cactus', leaper: 'sandfin', shooter: 'skelgunner', tornado: 'twister' }, weather: 'sand',
      decor: ['skull', 'anchor', 'barrel', 'cactus', 'chest', 'rock'], goal: 'ship', boats: true,
      tips: 'Ride the <b>sand ships</b> over the quicksand. Dodge twisters and skeleton pirates firing cannonballs!' }),
    // 14
    W({ id: 'ninja', theme: 'ninja', name: 'Ninja Bamboo', emoji: '🥷', slippery: false, phys: { waterRun: true }, power: 'star',
      sky: ['#1a1033', '#4a2c5e', '#f28c7a'], sun: '#fff1d6', far: '#3d2b52', mid: '#2f3d3a', near: '#24402f',
      top: '#7fbf5f', topDark: '#4c8a3c', soil: '#5a4a3a', soilDark: '#3c3026', rock: '#7d7468', liquid: ['#5ec8e5', '#1f78a8'], plat: '#8a3b2e', platTop: '#3a3a44',
      enemy: { walker: 'ninja', flyer: 'crow', spiky: 'oni', leaper: 'koi', shooter: 'ninjathrower', ambusher: 'ninja' }, weather: 'leaves',
      decor: ['bamboo', 'lantern', 'bamboo', 'stonelantern', 'bush', 'house'], goal: 'pagoda', logs: true,
      tips: 'Press <b>X</b> (or ✴) to throw <b>ninja stars</b>. Ninjas hide in the bamboo! Run at full speed to dash across water.' }),
    // 15
    W({ id: 'cultivation', theme: 'cultivation', name: 'Immortal Peaks', emoji: '☯️', slippery: false, power: 'qi', ammo: 3,
      sky: ['#6a8fd8', '#f5c6a5', '#fff1dc'], sun: '#fff6c9', far: '#9fb3d9', mid: '#7f9cc7', near: '#5e7fb0',
      top: '#7ed6a5', topDark: '#3fa577', soil: '#8d7b6a', soilDark: '#625446', rock: '#b0a090', liquid: ['#7fffd4', '#20b29a'], plat: '#c9a36b', platTop: '#f2e2b0',
      enemy: { walker: 'goblin', flyer: 'wisp', spiky: 'golem', leaper: 'jadecarp', shooter: 'demoncaster' }, weather: 'qi',
      decor: ['lotus', 'stele', 'pine', 'incense', 'rock'], goal: 'temple', seal: 'qi',
      tips: 'Step on <b>divine seals</b> to soar and charge your Qi. Press <b>X</b> to fire Qi blasts at goblins and demons.' }),
    // 16
    W({ id: 'racing', theme: 'racing', name: 'Thunder Raceway', emoji: '🏎️', slippery: false, phys: { car: true, run: 1.45, acc: 1.5 }, speed: 2.4,
      sky: ['#3a8dde', '#9fd0ff', '#e8f6ff'], sun: '#fff6c0', far: '#7ba7d4', mid: '#5d8f5a', near: '#4c7a48',
      top: '#4a4f5a', topDark: '#2f333b', soil: '#8a8f99', soilDark: '#62666e', rock: '#b0b4bc', liquid: ['#2b2b33', '#0d0d12'], plat: '#d9480f', platTop: '#ffffff',
      enemy: { walker: 'kart', flyer: 'drone', spiky: 'spikeroller', leaper: 'tire', charger: 'racecar' }, weather: 'none', stompCharger: true,
      decor: ['tires', 'cone', 'flag', 'tires', 'billboard'], goal: 'finishline', spikes: 'cone',
      tips: 'You are driving a <b>kart</b>! Hit the ⚡ <b>boost pads</b>, jump the tar pits and bounce on rival racers.' }),
    // 17
    W({ id: 'critter', theme: 'critter', name: 'Critter Valley', emoji: '🔮', slippery: false, power: 'orb',
      sky: ['#6fc3ff', '#c4ecff', '#fff6d6'], sun: '#fff6b0', far: '#9cc9e8', mid: '#7fd07a', near: '#5cbf63',
      top: '#8ee06f', topDark: '#4fae48', soil: '#b9824d', soilDark: '#8a5a30', rock: '#c9a070', liquid: ['#62d2ff', '#2a8fd6'], plat: '#a86b3c', platTop: '#9ef07e',
      enemy: { walker: 'wildpup', flyer: 'wildbird', spiky: 'rockmon', leaper: 'splashfish', shooter: 'sparkmon', critter: 'critter' }, weather: 'petals',
      decor: ['tallgrass', 'flower', 'berrybush', 'sign', 'tallgrass'], goal: 'arena',
      tips: 'Press <b>X</b> to throw <b>capture orbs</b>. Caught critters and monsters join your team and zap wild monsters for you!' }),
    // 18
    W({ id: 'demon', theme: 'demon', name: 'Demon Realm', emoji: '👹', slippery: false, power: 'talisman', ammo: 3,
      sky: ['#0b0610', '#3a0c1c', '#8a1c2c'], sun: '#ff3b3b', far: '#2a0f1f', mid: '#22101a', near: '#180b12',
      top: '#5a2a3a', topDark: '#3a1626', soil: '#2e1a24', soilDark: '#1a0e15', rock: '#5c3a48', liquid: ['#ff2d55', '#8a0f2a'], plat: '#3a1f2c', platTop: '#b02e4a',
      enemy: { walker: 'demon', flyer: 'skullwisp', spiky: 'hellhound', leaper: 'fireskull', shooter: 'demoneye' }, weather: 'ash',
      decor: ['deadtree', 'grave', 'candle', 'bones', 'cursecrystal'], goal: 'shrine', seal: 'banish',
      tips: 'Step on <b>seals</b> to banish nearby demons. Purple <b>curse orbs</b> reverse your controls! Press <b>X</b> to throw talismans.' }),
    // 19
    W({ id: 'studio', theme: 'studio', name: 'Hollywood Lot', emoji: '🎬', slippery: false,
      sky: ['#1b1446', '#6a2c8a', '#ff8f6b'], sun: '#ffe2a8', far: '#5a3a7a', mid: '#3e2a5c', near: '#2e2048',
      top: '#d62839', topDark: '#9b1d2a', soil: '#4a3a5a', soilDark: '#2f2440', rock: '#8a7aa0', liquid: ['#7cff6b', '#2e9e3a'], plat: '#3d3d4a', platTop: '#ffd23f',
      enemy: { walker: 'paparazzo', flyer: 'camdrone', spiky: 'cactusprop', leaper: 'popcorn', shooter: 'spotcannon' }, weather: 'flash',
      decor: ['palm', 'director', 'moviecam', 'clapper', 'starplaque'], goal: 'stage',
      tips: 'Lights, camera, action! Watch out for <b>falling stage lights</b>, paparazzi and camera drones on the movie lot.' }),
    // 20
    W({ id: 'hero', theme: 'hero', name: 'Hero City', emoji: '🦸', slippery: false, power: 'hero',
      sky: ['#0d1b3d', '#2d4a8a', '#ff9a5a'], sun: '#ffd59a', far: '#26365e', mid: '#1c2a4a', near: '#141f38',
      top: '#8d99ae', topDark: '#5c677d', soil: '#4a5568', soilDark: '#2d3748', rock: '#a0aec0', liquid: ['#9dff5a', '#3b8f14'], plat: '#3a4560', platTop: '#ffd23f',
      enemy: { walker: 'robot', flyer: 'drone', spiky: 'spikebot', leaper: 'sparkbolt', shooter: 'turret', shooter2: 'webbot' }, weather: 'none',
      decor: ['antenna', 'acunit', 'watertower', 'vent2', 'lamp'], goal: 'tower',
      tips: 'Press <b>X</b> to use your power. Grab ⭐ tokens to switch: <b>shield throw → web shot → laser eyes</b>. Laser gates blink on and off!' })
  ];
  THEMES.forEach(function (t) { t.phys = t.phys || {}; t.decor = t.decor || []; });
  THEMES[0].sky = ZONES[0].sky; // the space world itself (map tile / menus) looks like its first zone
  ['sun', 'far', 'mid', 'near', 'top', 'topDark', 'soil', 'soilDark', 'rock', 'liquid', 'plat', 'platTop', 'weather', 'decor', 'enemy', 'goal'].forEach(function (k) { THEMES[0][k] = ZONES[0][k]; });
  THEMES[0].phys = ZONES[0].phys; THEMES[0].slippery = false;

  /* Themed chunks. Extra tiles:
   *   T teleporter   X tornado / whirlpool   k charger (shark, race car)   r shooter   y second shooter (web bot)
   *   n hidden ambusher   Z seal pad   c curse orb   L laser gate   K catchable critter   > boost pad
   *   Q power token   F falling stage light */
  var THEME_CHUNKS = {
    space: [
      { id: 'sp_hop', d: 1, rows: ['................', '......ooo.......', '................', '.......*........', '................', '.....=====......', '................', '................', '................', '................', '####.....#######', '####.....#######'] },
      { id: 'sp_ufo', d: 2, rows: ['................', '..b.......b.....', '................', '....o.o.o.o.....', '................', '..........*.....', '................', '................', '................', '................', '################', '################'] },
      { id: 'sp_aliens', d: 3, rows: ['................', '................', '..........*.....', '........r.......', '.......=====....', '................', '................', '................', '...w.......w....', '################', '################'] },
      { id: 'sp_crystal', d: 3, rows: ['................', '......*.........', '................', '.....o...o......', '................', '................', '...h......h.....', '################', '################'] },
      { id: 'sp_meteor', d: 4, rows: ['................', '.......*........', '................', '......===.......', '................', '................', '................', '###~f~~~~f~~####', '###~~~~~~~~~####'] },
      { id: 'sp_field', d: 5, rows: ['................', '..o.....*....o..', '................', '...===....===...', '................', '................', '.....L....L.....', '################', '################'] }
    ],
    ocean: [ // full-height chunks: something always guards the surface lane, so you have to dive
      { id: 'oc_reef', d: 1, rows: ['................', '..........k.....', '................', '................', '................', '.....ooo........', '................', '..........*.....', '....#...........', '....#.....o.....', '....#......#....', '...##.....###...', '################', '################'] },
      { id: 'oc_shark', d: 2, rows: ['................', '....k...........', '................', '.......*........', '................', '..o.o.o.o.o.....', '................', '..........k.....', '................', '................', '..........ooo...', '................', '################', '################'] },
      { id: 'oc_whirl', d: 3, rows: ['................', '.......b........', '................', '................', '..ooo.......*...', '................', '................', '................', '................', '................', '................', '....X......X....', '################', '################'] },
      { id: 'oc_urchin', d: 3, rows: ['................', '...b.......b....', '................', '.......*........', '................', '....o.o.o.o.....', '................', '................', '................', '................', '................', '................', '##~~~~~~~~~~~~##', '##~~~~~~~~~~~~##'] },
      { id: 'oc_kelp', d: 4, rows: ['....#......#....', '....#......#....', '....#...*..#....', '....#......#....', '...........#....', '.......k...#....', '................', '....#...........', '....#....o......', '....#...........', '...##......##...', '...##......##...', '################', '################'] },
      { id: 'oc_abyss', d: 5, rows: ['................', '...k.......b....', '................', '........*.......', '................', '.......k........', '................', '................', '................', '..........k.....', '................', '................', '##............##', '##............##'] }
    ],
    pirate: [
      { id: 'pi_sandsea', d: 1, rows: ['..................', '.......*..........', '..................', '....o.o.o.o.......', '..................', '..................', '....M.............', '####~~~~~~~~~~####', '####~~~~~~~~~~####'] },
      { id: 'pi_twister', d: 2, rows: ['................', '..........*.....', '................', '...ooo..........', '................', '................', '........X.......', '################', '################'] },
      { id: 'pi_gunners', d: 3, rows: ['................', '.........*......', '................', '....r......r....', '...===....===...', '................', '................', '......w...w.....', '################', '################'] },
      { id: 'pi_wreck', d: 3, rows: ['..................', '........*.........', '..................', '..................', '.......===........', '..................', '..................', '....V.............', '####~~~~~~~~~#####', '####~~~~~~~~~#####'] },
      { id: 'pi_storm', d: 4, rows: ['....................', '.........*..........', '....................', '.....ooo.....ooo....', '....................', '....................', '....M.....M.........', '####~~~~~~~~~~~~####', '####~~~~~~~~~~~~####'] },
      { id: 'pi_cove', d: 5, rows: ['..................', '...........*......', '..................', '.....r............', '....===....ooo....', '..................', '..................', '..w...h....X...w..', '##################', '##################'] }
    ],
    ninja: [
      { id: 'nj_bamboo', d: 1, rows: ['................', '..........*.....', '................', '....ooo.........', '................', '................', '.......n........', '################', '################'] },
      { id: 'nj_river', d: 2, rows: ['..................', '........*.........', '..................', '.....ooooo........', '..................', '..................', '....M.............', '####~~~~~~~~~~####', '####~~~~~~~~~~####'] },
      { id: 'nj_roofs', d: 3, rows: ['................', '.........*......', '..........w.....', '.........====...', '................', '...w............', '..====..........', '................', '.........n......', '################', '################'] },
      { id: 'nj_ambush', d: 3, rows: ['................', '......*.........', '................', '..o.o.o.o.o.....', '................', '................', '...n....h...n...', '################', '################'] },
      { id: 'nj_falls', d: 4, rows: ['..................', '.........*........', '..................', '.......BBB........', '..................', '..................', '....M.............', '####~~f~~~~f~~####', '####~~~~~~~~~~####'] },
      { id: 'nj_throwers', d: 5, rows: ['................', '..........*.....', '...r............', '..===......r....', '..........===...', '................', '................', '.....n.....n....', '################', '################'] }
    ],
    cultivation: [
      { id: 'cu_seal', d: 1, rows: ['................', '.......ooo......', '................', '.......*........', '................', '......=====.....', '................', '................', '................', '................', '....Z...........', '################', '################'] },
      { id: 'cu_goblins', d: 2, rows: ['................', '..........*.....', '................', '....ooo.........', '................', '................', '..w.....w...Z...', '################', '################'] },
      { id: 'cu_islands', d: 2, rows: ['................', '........*.......', '................', '................', '.....===........', '................', '.o.........===..', '................', '................', '###.....#.....##', '###.....#.....##'] },
      { id: 'cu_demon', d: 3, rows: ['................', '.........*......', '................', '........r.......', '.......=====....', '................', '................', '..Z.........w...', '################', '################'] },
      { id: 'cu_ascend', d: 4, rows: ['................', '..........*.....', '.........====...', '................', '................', '................', '.....====.......', '................', '................', '................', '.Z.....Z........', '###^^^###^^^####', '################'] },
      { id: 'cu_trib', d: 5, rows: ['................', '...b.....*......', '................', '.........r......', '........===.....', '................', '................', '..w..^^^...h.Z..', '################', '################'] }
    ],
    racing: [
      { id: 'ra_boost', d: 1, rows: ['................', '................', '......ooooo.....', '................', '................', '..>.......*.....', '################', '################'] },
      { id: 'ra_ramp', d: 2, rows: ['..................', '...........*......', '.........ooooo....', '..................', '......##..........', '..>.####..........', '###########.....##', '###########.....##'] },
      { id: 'ra_rivals', d: 2, rows: ['..................', '..........*.......', '..................', '...ooo.....ooo....', '..................', '......k...........', '##################', '##################'] },
      { id: 'ra_tar', d: 3, rows: ['................', '.........*......', '................', '......ooo.......', '................', '.>..............', '####~~~~~#######', '####~~~~~#######'] },
      { id: 'ra_cones', d: 3, rows: ['................', '..........*.....', '................', '....ooo.........', '................', '...^^...k...^^..', '################', '################'] },
      { id: 'ra_bigjump', d: 4, rows: ['....................', '..........*.........', '......ooooooooo.....', '....................', '....................', '.>......===.........', '#####...........####', '#####...........####'] },
      { id: 'ra_chicane', d: 5, rows: ['....................', '............*.......', '....................', '......=====.........', '....................', '....................', '.>....^^....k...^^..', '####################', '####################'] }
    ],
    critter: [
      { id: 'cr_meadow', d: 1, rows: ['................', '.........*......', '................', '...ooo..........', '................', '................', '.....K.....K....', '################', '################'] },
      { id: 'cr_wild', d: 2, rows: ['................', '..........*.....', '................', '....o.o.o.......', '................', '................', '..K....w....w...', '################', '################'] },
      { id: 'cr_birds', d: 3, rows: ['................', '....b.....*.....', '................', '..........b.....', '......K.........', '.....====.......', '................', '................', '...w............', '################', '################'] },
      { id: 'cr_sparks', d: 3, rows: ['................', '.........*......', '................', '.........r......', '........====....', '................', '................', '..K.....h....K..', '################', '################'] },
      { id: 'cr_grass', d: 4, rows: ['................', '.......*........', '................', '.....ooooo......', '................', '................', '..w..^^..K..h...', '################', '################'] },
      { id: 'cr_champ', d: 5, rows: ['..................', '...........*......', '..................', '...r.........r....', '..===.......===...', '..................', '..................', '...w...h..K..w....', '##################', '##################'] }
    ],
    demon: [
      { id: 'de_curse', d: 1, rows: ['................', '..........*.....', '................', '...o.o.c.o.o....', '................', '................', '................', '################', '################'] },
      { id: 'de_pack', d: 2, rows: ['................', '.........*......', '................', '....ooo.........', '................', '................', '.Z....w...w.....', '################', '################'] },
      { id: 'de_eyes', d: 3, rows: ['................', '.........*......', '.....c..........', '.........r......', '........===.....', '................', '................', '...w.........w..', '################', '################'] },
      { id: 'de_sealwall', d: 3, rows: ['................', '..........*.....', '................', '.....ooo........', '................', '................', '.Z...h..w..h....', '################', '################'] },
      { id: 'de_blood', d: 4, rows: ['................', '.......*........', '................', '.....c...c......', '......===.......', '................', '................', '###~f~~~~~f~####', '###~~~~~~~~~####'] },
      { id: 'de_gate', d: 5, rows: ['..................', '...........*......', '..................', '....r........r....', '...===......===...', '........c.........', '..................', '.Z..h..^^..w...h..', '##################', '##################'] }
    ],
    studio: [
      { id: 'st_carpet', d: 1, rows: ['................', '................', '...o.o.o.o.o....', '................', '................', '..........*.....', '################', '################'] },
      { id: 'st_lights', d: 2, rows: ['................', '..F...F...F.....', '................', '................', '................', '................', '.....o...o..*...', '################', '################'] },
      { id: 'st_set', d: 3, rows: ['................', '.........*......', '...b............', '........====....', '................', '...====.....b...', '................', '................', '.......w........', '################', '################'] },
      { id: 'st_stunt', d: 3, rows: ['.................', '.........*.......', '.................', '.......ooo.......', '.................', '.................', '.................', '.................', '...s.............', '#####.....BB#####', '#####.....BB#####'] },
      { id: 'st_action', d: 4, rows: ['..................', '...F....F.....*...', '..................', '..................', '..................', '..................', '....w..^^....w....', '##################', '##################'] },
      { id: 'st_premiere', d: 5, rows: ['..................', '..F.....F.....F...', '..........*.......', '....b.............', '.........====.....', '.............b....', '..................', '..w...h.......w...', '##################', '##################'] }
    ],
    hero: [
      { id: 'he_roof', d: 1, rows: ['................', '.........*......', '................', '.......====.....', '................', '....Q...........', '................', '################', '################'] },
      { id: 'he_robots', d: 2, rows: ['................', '..........*.....', '................', '....ooo.........', '................', '...........Q....', '...w.....w......', '################', '################'] },
      { id: 'he_lasers', d: 3, rows: ['................', '.......*........', '................', '..o.o.o.o.o.o...', '................', '................', '....L...L...L...', '################', '################'] },
      { id: 'he_drones', d: 3, rows: ['................', '...b......*.....', '................', '.........r......', '........===.....', '..b.............', '................', '................', '################', '################'] },
      { id: 'he_web', d: 4, rows: ['................', '.........*......', '................', '..y.............', '.===......Q.....', '................', '................', '......L.....w...', '####....########', '####....########'] },
      { id: 'he_final', d: 5, rows: ['....................', '...........*........', '....................', '...r..........y.....', '..===........===....', '.........Q..........', '....................', '...w...L...h....w...', '####################', '####################'] }
    ]
  };

  // Chunks are bottom-aligned: the last string is row 13 (the bottom of the level).
  var START = ['..........', '..........', '..........', '..........', '..........', '....P.....', '##########', '##########'];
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
    { id: 'lift', d: 3, rows: ['..............', '........*.....', '.......###....', '.......###....', '...V...###....', '.......###....', '##############', '##############'] },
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
  // level n -> world index: Meadow 1-4, Woods 5-8, Desert 9-10, then one themed world per level (11-20)
  var LEVEL_WORLD = [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
  WORLDS = WORLDS.concat(THEMES);

  // teleporter at the end of a planet (full-height wall behind it) and the landing strip of the next one
  var TELE = (function () { var r = [], i; for (i = 0; i < 14; i++) r.push('.......#'); r[8] = '..ooo..#'; r[11] = '...T...#'; r[12] = '########'; r[13] = '########'; return r; })();
  var ZSTART = ['........', '........', '........', '........', '........', '........', '########', '########'];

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
  function pickFrom(list, rand, maxD, prevId) {
    var pool = list.filter(function (c) { return c.d <= maxD && c.id !== prevId; });
    if (!pool.length) pool = list.filter(function (c) { return c.d <= maxD; });
    var weights = pool.map(function (c) { return 1 + (c.d === maxD ? 2.2 : 0) + (c.d === maxD - 1 ? 1 : 0); });
    var total = weights.reduce(function (a, b) { return a + b; }, 0), x = rand() * total;
    for (var i = 0; i < pool.length; i++) { x -= weights[i]; if (x <= 0) return pool[i]; }
    return pool[pool.length - 1];
  }
  function pickChunk(rand, maxD, prevId) { return pickFrom(CHUNKS, rand, maxD, prevId); }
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
  function width(rows) { return rows[0].length; }

  /** Number of chunks in level n (levels are ~1.7x longer than in v2.0). */
  function chunkCount(n) { return 9 + Math.floor(n * 0.7); }

  /** Build level n (1-based). Deterministic: the same n always gives the same level. */
  function buildLevel(n) {
    if (!(n >= 1 && n <= LEVEL_COUNT)) throw new Error('No such level: ' + n);
    var wi = LEVEL_WORLD[n - 1], world = WORLDS[wi], rand = rng(n * 7919 + 1301);
    var maxD = MAX_D[n - 1], count = chunkCount(n), list = [START], prev = null, i, zones = null;
    var themed = world.theme ? THEME_CHUNKS[world.theme] : null;
    function next(i) { // themed levels: two of every three chunks come from the world's own set
      var useTheme = themed && (world.zones ? i % 2 === 0 : i % 3 !== 2);
      var ch = useTheme ? pickFrom(themed, rand, maxD, prev) : pickChunk(rand, maxD, prev); prev = ch.id; return ch.rows;
    }
    if (world.zones) {
      // Planet Hopper: one stretch per planet, a teleporter at the end of each
      zones = []; var col = width(START), nz = world.zones.length, k = 0;
      for (var z = 0; z < world.zones.length; z++) {
        if (z > 0) { list.push(TELE); col += width(TELE); zones.push({ col: col, world: world.zones[z] }); list.push(ZSTART); col += width(ZSTART); }
        else zones.push({ col: 0, world: world.zones[0] });
        for (var end = Math.floor((z + 1) * count / nz); k < end; k++) { var rows = next(k); list.push(rows); col += width(rows); }
      }
    } else {
      var nCp = Math.max(1, Math.floor(count / 5)), checkpoints = [];
      for (i = 1; i <= nCp; i++) checkpoints.push(Math.floor(count * i / (nCp + 1)));
      for (i = 0; i < count; i++) {
        if (checkpoints.indexOf(i) >= 0) list.push(CHECK);
        list.push(next(i));
      }
    }
    list.push(END);
    var grid = join(list);
    placeClovers(grid, rand);
    var s = stats(grid);
    return { n: n, name: LEVEL_NAMES[n - 1], world: world, worldIndex: wi, grid: grid, rows: ROWS, cols: s.width, zones: zones,
      maxCoins: s.coins, clovers: s.clovers, minTimeMs: minTimeMs(s.width, world.speed) };
  }
  /** A run faster than this is physically impossible (max run speed is 7.5 tiles/s; karts and teleporters are faster). */
  function minTimeMs(cols, speed) { return Math.floor(cols / (12 * (speed || 1)) * 1000); }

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

  var api = { ROWS: ROWS, TILE: TILE, WORLDS: WORLDS, THEMES: THEMES, ZONES: ZONES, LEVEL_NAMES: LEVEL_NAMES, LEVEL_COUNT: LEVEL_COUNT, LEVEL_WORLD: LEVEL_WORLD,
    CHUNKS: CHUNKS, THEME_CHUNKS: THEME_CHUNKS, ENDLESS_WORLDS: 5,
    buildLevel: buildLevel, endlessStream: endlessStream, levelMeta: levelMeta, rng: rng, pad: pad, chunkCount: chunkCount,
    worldOf: function (n) { return WORLDS[LEVEL_WORLD[n - 1]]; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WoolLevels = api;
})(typeof self !== 'undefined' ? self : this);
