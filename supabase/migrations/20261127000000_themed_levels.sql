-- Woolly Run 2.1: levels are ~1.7x longer and levels 11-20 are themed worlds
-- (space teleport, ocean, pirate dunes, ninja, cultivation, racing, critters, demons, Hollywood, heroes).
-- New coin limits and minimum times (generated from public/js/game/levels.js – `npm test` checks they match).
insert into public.level_meta (level, max_coins, min_time_ms) values
  (1, 58, 14166),
  (2, 65, 16500),
  (3, 51, 17916),
  (4, 60, 17916),
  (5, 69, 19083),
  (6, 76, 20000),
  (7, 64, 20250),
  (8, 75, 21166),
  (9, 73, 24000),
  (10, 78, 24916),
  (11, 55, 24202),
  (12, 77, 27916),
  (13, 89, 31166),
  (14, 63, 29500),
  (15, 54, 30416),
  (16, 102, 15034),
  (17, 79, 33666),
  (18, 62, 34833),
  (19, 64, 36583),
  (20, 68, 38750)
on conflict (level) do update set max_coins = excluded.max_coins, min_time_ms = excluded.min_time_ms;
