-- =====================================================================
-- Woolly Run 2 : schema, row level security and RPC functions
-- Run the whole file in the Supabase SQL editor, or `supabase db push`.
-- Every coin that is earned or spent is validated here (never trust the browser).
-- =====================================================================

-- ---------- tables ----------
create table if not exists public.profiles (
  id             uuid primary key references auth.users(id) on delete cascade,
  email          text,
  name           text not null default 'Player' check (char_length(name) between 1 and 24),
  country        char(2) check (country is null or country ~ '^[A-Z]{2}$'),
  avatar_url     text,
  role           text not null default 'user' check (role in ('user','admin')),
  banned         boolean not null default false,
  coins          integer not null default 0 check (coins >= 0),
  coins_earned   bigint  not null default 0,
  best_score     integer not null default 0 check (best_score >= 0),
  best_distance  integer not null default 0 check (best_distance >= 0),
  best_at        timestamptz,
  total_stars    smallint not null default 0,
  levels_cleared smallint not null default 0,
  equipped       jsonb not null default '{"wool":"classic","hat":"none"}'::jsonb,
  daily_last     date,
  daily_streak   smallint not null default 0,
  ad_day         date,
  ad_count       smallint not null default 0,
  ad_last        timestamptz,
  last_reward    integer not null default 0,
  last_reward_at timestamptz,
  last_reward_doubled boolean not null default true,
  last_claim_at  timestamptz,
  created_at     timestamptz not null default now(),
  last_seen      timestamptz not null default now()
);
-- upgrade path from Woolly Run v1 (adds the new columns to an existing profiles table)
alter table public.profiles add column if not exists coins          integer not null default 0 check (coins >= 0);
alter table public.profiles add column if not exists coins_earned   bigint  not null default 0;
alter table public.profiles add column if not exists total_stars    smallint not null default 0;
alter table public.profiles add column if not exists levels_cleared smallint not null default 0;
alter table public.profiles add column if not exists equipped       jsonb not null default '{"wool":"classic","hat":"none"}'::jsonb;
alter table public.profiles add column if not exists daily_last     date;
alter table public.profiles add column if not exists daily_streak   smallint not null default 0;
alter table public.profiles add column if not exists ad_day         date;
alter table public.profiles add column if not exists ad_count       smallint not null default 0;
alter table public.profiles add column if not exists ad_last        timestamptz;
alter table public.profiles add column if not exists last_reward    integer not null default 0;
alter table public.profiles add column if not exists last_reward_at timestamptz;
alter table public.profiles add column if not exists last_reward_doubled boolean not null default true;
alter table public.profiles add column if not exists last_claim_at  timestamptz;
alter table public.profiles drop column if exists cleared;   -- v1 had 10 different levels; v2 progress starts fresh
drop function if exists public.my_profile();
drop function if exists public.mark_level_cleared(int);
drop function if exists public.submit_score(int, int, int, int);  -- v1 had p_clovers instead of p_coins

create index if not exists profiles_country_idx on public.profiles (country);
create index if not exists profiles_best_idx    on public.profiles (best_score desc, best_at asc) where not banned;
create index if not exists profiles_stars_idx   on public.profiles (total_stars desc) where not banned;
create index if not exists profiles_created_idx on public.profiles (created_at desc);

-- static data: level limits (generated from public/js/game/levels.js – `npm test` checks they match)
create table if not exists public.level_meta (
  level        smallint primary key check (level between 1 and 20),
  max_coins    integer not null,
  min_time_ms  integer not null
);
insert into public.level_meta (level, max_coins, min_time_ms) values
  (1, 35, 9500),
  (2, 39, 10666),
  (3, 28, 10916),
  (4, 36, 12083),
  (5, 42, 11833),
  (6, 51, 13000),
  (7, 40, 13000),
  (8, 46, 14166),
  (9, 47, 14416),
  (10, 51, 15333),
  (11, 44, 15416),
  (12, 48, 17833),
  (13, 48, 17916),
  (14, 58, 19083),
  (15, 43, 19083),
  (16, 37, 20000),
  (17, 62, 20250),
  (18, 60, 21250),
  (19, 51, 21166),
  (20, 63, 22416)
on conflict (level) do update set max_coins = excluded.max_coins, min_time_ms = excluded.min_time_ms;

-- static data: shop (must match CATALOG in public/js/core.js – `npm test` checks it)
create table if not exists public.shop_items (
  id     text primary key,
  kind   text not null check (kind in ('wool','hat','power')),
  key    text not null,
  price  integer not null check (price >= 0)
);
insert into public.shop_items (id, kind, key, price) values
  ('wool_classic','wool','classic',0), ('wool_cloud','wool','cloud',150), ('wool_candy','wool','candy',250), ('wool_mint','wool','mint',250),
  ('wool_midnight','wool','midnight',400), ('wool_golden','wool','golden',1200), ('wool_rainbow','wool','rainbow',2000),
  ('hat_none','hat','none',0), ('hat_cap','hat','cap',120), ('hat_flower','hat','flower',150), ('hat_party','hat','party',200),
  ('hat_beanie','hat','beanie',250), ('hat_tophat','hat','tophat',400), ('hat_viking','hat','viking',600), ('hat_crown','hat','crown',1500),
  ('pw_shield','power','shield',60), ('pw_magnet','power','magnet',50), ('pw_heart','power','heart',80), ('pw_revive','power','revive',50)
on conflict (id) do update set kind = excluded.kind, key = excluded.key, price = excluded.price;

create table if not exists public.level_progress (
  user_id      uuid not null references public.profiles(id) on delete cascade,
  level        smallint not null references public.level_meta(level),
  coins        integer not null default 0,
  clovers      smallint not null default 0 check (clovers between 0 and 3),
  best_time_ms integer,
  plays        integer not null default 1,
  cleared_at   timestamptz not null default now(),
  primary key (user_id, level)
);

create table if not exists public.inventory (
  user_id  uuid not null references public.profiles(id) on delete cascade,
  item_id  text not null references public.shop_items(id),
  qty      integer not null default 1 check (qty >= 0 and qty <= 99),
  primary key (user_id, item_id)
);

create table if not exists public.coin_ledger (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  delta       integer not null,
  reason      text not null,
  ref         text,
  created_at  timestamptz not null default now()
);
create index if not exists coin_ledger_user_idx on public.coin_ledger (user_id, created_at desc);
create index if not exists coin_ledger_time_idx on public.coin_ledger (created_at desc);

create table if not exists public.scores (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  score       integer not null check (score between 0 and 2000000),
  distance    integer not null check (distance between 0 and 200000),
  coins       integer not null default 0 check (coins >= 0),
  duration    integer not null check (duration >= 1),
  country     char(2),
  created_at  timestamptz not null default now()
);
alter table public.scores add column if not exists coins integer not null default 0 check (coins >= 0);  -- v1 upgrade
create index if not exists scores_user_idx  on public.scores (user_id, score desc);
create index if not exists scores_score_idx on public.scores (score desc);

create table if not exists public.ad_daily (
  day        date not null,
  placement  text not null check (placement in ('banner','rect','interstitial','rewarded')),
  event      text not null check (event in ('impression','click')),
  n          bigint not null default 0,
  primary key (day, placement, event)
);

-- v1 only allowed banner/interstitial
alter table public.ad_daily drop constraint if exists ad_daily_placement_check;
alter table public.ad_daily add constraint ad_daily_placement_check check (placement in ('banner','rect','interstitial','rewarded'));

create table if not exists public.ad_revenue (
  id           uuid primary key default gen_random_uuid(),
  day          date not null,
  network      text not null default 'adsense',
  placement    text not null default 'all',
  amount       numeric(12,4) not null check (amount >= 0),
  impressions  bigint not null default 0,
  note         text,
  created_at   timestamptz not null default now()
);
create index if not exists ad_revenue_day_idx on public.ad_revenue (day desc);

create table if not exists public.app_config (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);
insert into public.app_config (key, value) values ('ads', '{
  "enabled": true, "provider": "demo",
  "banner": {"enabled": true},
  "interstitial": {"enabled": true, "minGapSec": 90, "everyLevels": 2},
  "rewarded": {"enabled": true},
  "adsense": {"client": "", "bannerSlot": "", "rectSlot": ""},
  "meta": {"banner": "", "interstitial": "", "rewarded": ""},
  "ecpm": {"banner": 0.5, "rect": 1.2, "interstitial": 6, "rewarded": 12}
}'::jsonb) on conflict (key) do nothing;

-- ---------- lock everything down ----------
alter table public.profiles       enable row level security;
alter table public.level_meta     enable row level security;
alter table public.shop_items     enable row level security;
alter table public.level_progress enable row level security;
alter table public.inventory      enable row level security;
alter table public.coin_ledger    enable row level security;
alter table public.scores         enable row level security;
alter table public.ad_daily       enable row level security;
alter table public.ad_revenue     enable row level security;
alter table public.app_config     enable row level security;
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- a player can read only their own rows; every write goes through the RPCs below
grant select on public.profiles, public.level_progress, public.inventory to authenticated;
grant select on public.shop_items, public.level_meta to anon, authenticated;
drop policy if exists profiles_own on public.profiles;          create policy profiles_own on public.profiles for select to authenticated using (id = auth.uid());
drop policy if exists progress_own on public.level_progress;    create policy progress_own on public.level_progress for select to authenticated using (user_id = auth.uid());
drop policy if exists inventory_own on public.inventory;        create policy inventory_own on public.inventory for select to authenticated using (user_id = auth.uid());
drop policy if exists shop_public on public.shop_items;         create policy shop_public on public.shop_items for select to anon, authenticated using (true);
drop policy if exists meta_public on public.level_meta;         create policy meta_public on public.level_meta for select to anon, authenticated using (true);

-- ---------- new auth user -> profile ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_name text; v_country text;
begin
  v_name := left(regexp_replace(coalesce(
              nullif(trim(new.raw_user_meta_data->>'name'), ''),
              nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
              split_part(coalesce(new.email, 'player'), '@', 1), 'Player'), '[<>]', '', 'g'), 24);
  if v_name is null or v_name = '' then v_name := 'Player'; end if;
  v_country := upper(nullif(new.raw_user_meta_data->>'country', ''));
  if v_country is not null and v_country !~ '^[A-Z]{2}$' then v_country := null; end if;
  insert into public.profiles (id, email, name, country, avatar_url)
  values (new.id, new.email, v_name, v_country, coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture'))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- helpers (not callable by clients) ----------
create or replace function public._me() returns public.profiles
language plpgsql security definer set search_path = public as $$
declare p public.profiles;
begin
  if auth.uid() is null then raise exception 'login_required' using errcode = '28000'; end if;
  select * into p from public.profiles where id = auth.uid() for update;
  if not found then raise exception 'login_required' using errcode = '28000'; end if;
  if p.banned then raise exception 'account_suspended' using errcode = '42501'; end if;
  return p;
end $$;

create or replace function public._add_coins(p_uid uuid, p_delta int, p_reason text, p_ref text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_delta = 0 then return; end if;
  update public.profiles set coins = coins + p_delta, coins_earned = coins_earned + greatest(p_delta, 0) where id = p_uid;
  insert into public.coin_ledger (user_id, delta, reason, ref) values (p_uid, p_delta, p_reason, p_ref);
end $$;

create or replace function public._state(p_uid uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'profile', jsonb_build_object('id', p.id, 'name', p.name, 'country', p.country, 'avatar_url', p.avatar_url, 'role', p.role, 'email', p.email, 'created_at', p.created_at),
    'coins', p.coins,
    'equipped', p.equipped,
    'best', jsonb_build_object('score', p.best_score, 'distance', p.best_distance),
    'daily', jsonb_build_object('last', p.daily_last, 'streak', p.daily_streak),
    'ad', jsonb_build_object('day', p.ad_day, 'count', p.ad_count),
    'lastReward', jsonb_build_object('amount', p.last_reward, 'at', extract(epoch from p.last_reward_at) * 1000, 'doubled', p.last_reward_doubled),
    'owned', coalesce((select jsonb_agg(i.item_id) from public.inventory i join public.shop_items s on s.id = i.item_id where i.user_id = p.id and s.kind <> 'power' and i.qty > 0), '[]'::jsonb),
    'inventory', coalesce((select jsonb_object_agg(i.item_id, i.qty) from public.inventory i join public.shop_items s on s.id = i.item_id where i.user_id = p.id and s.kind = 'power'), '{}'::jsonb),
    'levels', coalesce((select jsonb_object_agg(lp.level, jsonb_build_object('coins', lp.coins, 'clovers', lp.clovers, 'time', lp.best_time_ms)) from public.level_progress lp where lp.user_id = p.id), '{}'::jsonb))
  from public.profiles p where p.id = p_uid
$$;

-- ---------- player RPCs (called from the browser with the player's JWT) ----------
create or replace function public.get_state() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return null; end if;
  update public.profiles set last_seen = now() where id = auth.uid();
  return public._state(auth.uid());
end $$;

create or replace function public.update_profile(p_name text default null, p_country text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p public.profiles := public._me();
        v_name text := nullif(left(regexp_replace(trim(coalesce(p_name, '')), '[<>]', '', 'g'), 24), '');
        v_c text := upper(nullif(trim(coalesce(p_country, '')), ''));
begin
  if v_c is not null and v_c !~ '^[A-Z]{2}$' then raise exception 'invalid_country' using errcode = '22023'; end if;
  update public.profiles set name = coalesce(v_name, name), country = coalesce(v_c, country) where id = p.id;
  return public._state(p.id)->'profile';
end $$;

-- Level finished. Reward = new-best coins + 1/4 of the rest + 25 first clear + 10 per new clover.
create or replace function public.claim_level(p_level int, p_coins int, p_clovers int, p_time_ms int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p public.profiles := public._me(); m public.level_meta; prev public.level_progress;
        v_best int; v_reward int;
begin
  select * into m from public.level_meta where level = p_level;
  if not found then raise exception 'invalid_level' using errcode = '22023'; end if;
  if p_level > 1 and not exists (select 1 from public.level_progress where user_id = p.id and level = p_level - 1) then
    raise exception 'level_locked' using errcode = '22023'; end if;
  if p_coins is null or p_clovers is null or p_time_ms is null or p_coins < 0 or p_coins > m.max_coins
     or p_clovers < 0 or p_clovers > 3 or p_time_ms < m.min_time_ms or p_time_ms > 3600000 then
    raise exception 'implausible' using errcode = '22023'; end if;
  if p.last_claim_at is not null and p.last_claim_at > now() - interval '3 seconds' then raise exception 'rate_limited' using errcode = '54000'; end if;

  select * into prev from public.level_progress where user_id = p.id and level = p_level;
  v_best := greatest(0, p_coins - coalesce(prev.coins, 0));
  v_reward := v_best + (p_coins - v_best) / 4
            + case when prev.user_id is null then 25 else 0 end
            + 10 * greatest(0, p_clovers - coalesce(prev.clovers, 0));

  insert into public.level_progress (user_id, level, coins, clovers, best_time_ms)
  values (p.id, p_level, p_coins, p_clovers, p_time_ms)
  on conflict (user_id, level) do update set coins = greatest(level_progress.coins, excluded.coins), clovers = greatest(level_progress.clovers, excluded.clovers),
     best_time_ms = least(coalesce(level_progress.best_time_ms, excluded.best_time_ms), excluded.best_time_ms), plays = level_progress.plays + 1;

  perform public._add_coins(p.id, v_reward, 'level', p_level::text);
  update public.profiles set last_reward = v_reward, last_reward_at = now(), last_reward_doubled = false, last_claim_at = now(), last_seen = now(),
         total_stars = (select coalesce(sum(clovers), 0) from public.level_progress where user_id = p.id),
         levels_cleared = (select count(*) from public.level_progress where user_id = p.id)
   where id = p.id;
  return jsonb_build_object('reward', v_reward, 'state', public._state(p.id));
end $$;

-- Endless (Woolly Rush) run. Coins awarded = least(coins, distance / 3, 300).
create or replace function public.submit_score(p_score int, p_distance int, p_coins int, p_duration int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p public.profiles := public._me(); v_award int; v_w bigint; v_c bigint; v_new public.profiles;
begin
  if p_score is null or p_distance is null or p_coins is null or p_duration is null or p_score < 0 or p_distance < 0 or p_coins < 0 or p_duration < 1 then
    raise exception 'implausible' using errcode = '22023'; end if;
  -- max run speed is 7.5 tiles/s; score = distance + 5 per coin + 25 per enemy
  if p_score > 2000000 or p_distance > 200000 or p_distance::numeric / p_duration > 9 or p_coins > p_distance + 10
     or p_score > p_distance + p_coins * 5 + p_duration * 25 + 5 then
    raise exception 'implausible' using errcode = '22023'; end if;
  if p.last_claim_at is not null and p.last_claim_at > now() - interval '3 seconds' then raise exception 'rate_limited' using errcode = '54000'; end if;

  v_award := greatest(0, least(p_coins, p_distance / 3, 300));
  insert into public.scores (user_id, score, distance, coins, duration, country) values (p.id, p_score, p_distance, p_coins, p_duration, p.country);
  delete from public.scores where user_id = p.id and id not in (select id from public.scores where user_id = p.id order by score desc, created_at asc limit 20);
  perform public._add_coins(p.id, v_award, 'rush', p_score::text);
  update public.profiles
     set best_distance = case when p_score > best_score then p_distance else best_distance end,
         best_at       = case when p_score > best_score then now() else best_at end,
         best_score    = greatest(best_score, p_score),
         last_reward = v_award, last_reward_at = now(), last_reward_doubled = false, last_claim_at = now(), last_seen = now()
   where id = p.id returning * into v_new;
  if v_new.best_score > 0 then
    select count(*) + 1 into v_w from public.profiles x where not x.banned and (x.best_score > v_new.best_score or (x.best_score = v_new.best_score and x.best_at < v_new.best_at));
    if v_new.country is not null then
      select count(*) + 1 into v_c from public.profiles x where not x.banned and x.country = v_new.country and (x.best_score > v_new.best_score or (x.best_score = v_new.best_score and x.best_at < v_new.best_at));
    end if;
  end if;
  return jsonb_build_object('awarded', v_award, 'best', v_new.best_score, 'isBest', p_score > p.best_score, 'worldRank', v_w, 'countryRank', v_c, 'country', v_new.country, 'state', public._state(p.id));
end $$;

create or replace function public.claim_daily() returns jsonb
language plpgsql security definer set search_path = public as $$
declare p public.profiles := public._me(); d date := (now() at time zone 'utc')::date; v_streak int; v_reward int;
begin
  if p.daily_last = d then raise exception 'already_claimed' using errcode = '22023'; end if;
  v_streak := case when p.daily_last = d - 1 then least(p.daily_streak + 1, 365) else 1 end;
  v_reward := (array[20,30,40,50,60,70,100])[least(v_streak, 7)];
  update public.profiles set daily_last = d, daily_streak = v_streak where id = p.id;
  perform public._add_coins(p.id, v_reward, 'daily', v_streak::text);
  return jsonb_build_object('reward', v_reward, 'streak', v_streak, 'state', public._state(p.id));
end $$;

-- Rewarded ads: 'coins' = flat 30, 'double' = repeat the last level/run reward (within 10 minutes, once).
-- Capped at 15 per day with 15 s between claims, so the worst case of a forged call is small.
create or replace function public.claim_ad_reward(p_kind text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p public.profiles := public._me(); d date := (now() at time zone 'utc')::date; v_count int; v_reward int;
begin
  v_count := case when p.ad_day = d then p.ad_count else 0 end;
  if v_count >= 15 then raise exception 'ad_limit' using errcode = '54000'; end if;
  if p.ad_last is not null and p.ad_last > now() - interval '15 seconds' then raise exception 'rate_limited' using errcode = '54000'; end if;
  if p_kind = 'coins' then v_reward := 30;
  elsif p_kind = 'double' then
    if p.last_reward_doubled or p.last_reward <= 0 or p.last_reward_at is null or p.last_reward_at < now() - interval '10 minutes' then
      raise exception 'nothing_to_double' using errcode = '22023'; end if;
    v_reward := least(p.last_reward, 500);
  else raise exception 'unknown_item' using errcode = '22023';
  end if;
  update public.profiles set ad_day = d, ad_count = v_count + 1, ad_last = now(), last_reward_doubled = case when p_kind = 'double' then true else last_reward_doubled end where id = p.id;
  perform public._add_coins(p.id, v_reward, 'ad_' || p_kind);
  return jsonb_build_object('reward', v_reward, 'state', public._state(p.id));
end $$;

create or replace function public.buy_item(p_item text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p public.profiles := public._me(); it public.shop_items; v_qty int;
begin
  select * into it from public.shop_items where id = p_item;
  if not found then raise exception 'unknown_item' using errcode = '22023'; end if;
  select qty into v_qty from public.inventory where user_id = p.id and item_id = it.id;
  if it.kind <> 'power' and (it.price = 0 or coalesce(v_qty, 0) > 0) then raise exception 'already_owned' using errcode = '22023'; end if;
  if it.kind = 'power' and coalesce(v_qty, 0) >= 99 then raise exception 'max_quantity' using errcode = '22023'; end if;
  if p.coins < it.price then raise exception 'not_enough_coins' using errcode = '22023'; end if;
  perform public._add_coins(p.id, -it.price, 'buy', it.id);
  insert into public.inventory (user_id, item_id, qty) values (p.id, it.id, 1)
  on conflict (user_id, item_id) do update set qty = inventory.qty + 1;
  return jsonb_build_object('ok', true, 'state', public._state(p.id));
end $$;

create or replace function public.equip_item(p_item text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p public.profiles := public._me(); it public.shop_items;
begin
  select * into it from public.shop_items where id = p_item and kind in ('wool', 'hat');
  if not found then raise exception 'unknown_item' using errcode = '22023'; end if;
  if it.price > 0 and not exists (select 1 from public.inventory where user_id = p.id and item_id = it.id and qty > 0) then raise exception 'not_owned' using errcode = '22023'; end if;
  update public.profiles set equipped = jsonb_set(equipped, array[it.kind], to_jsonb(it.key)) where id = p.id;
  return jsonb_build_object('ok', true, 'state', public._state(p.id));
end $$;

create or replace function public.use_items(p_items text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p public.profiles := public._me(); v_id text; v_used text[] := '{}';
begin
  foreach v_id in array coalesce(p_items, '{}') loop
    update public.inventory set qty = qty - 1
     where user_id = p.id and item_id = v_id and qty > 0 and item_id in (select id from public.shop_items where kind = 'power');
    if found then v_used := v_used || v_id; end if;
  end loop;
  delete from public.inventory where user_id = p.id and qty = 0;
  return jsonb_build_object('used', to_jsonb(v_used), 'state', public._state(p.id));
end $$;

-- ---------- public leaderboards ----------
create or replace function public.leaderboard(p_scope text default 'world', p_country text default null, p_limit int default 20)
returns table (rnk bigint, name text, country char(2), score int, distance int, achieved_at timestamptz, is_me boolean)
language sql stable security definer set search_path = public as $$
  select row_number() over (order by p.best_score desc, p.best_at asc), p.name, p.country, p.best_score, p.best_distance, p.best_at, (p.id = auth.uid())
    from public.profiles p
   where not p.banned and p.best_score > 0 and (coalesce(p_scope, 'world') <> 'country' or p.country = upper(p_country))
   order by p.best_score desc, p.best_at asc
   limit least(greatest(coalesce(p_limit, 20), 1), 100)
$$;

create or replace function public.stars_leaderboard(p_limit int default 50)
returns table (rnk bigint, name text, country char(2), stars smallint, levels smallint, is_me boolean)
language sql stable security definer set search_path = public as $$
  select row_number() over (order by p.total_stars desc, p.levels_cleared desc, p.created_at asc), p.name, p.country, p.total_stars, p.levels_cleared, (p.id = auth.uid())
    from public.profiles p where not p.banned and p.levels_cleared > 0
   order by p.total_stars desc, p.levels_cleared desc, p.created_at asc
   limit least(greatest(coalesce(p_limit, 50), 1), 100)
$$;

create or replace function public.my_rank(p_scope text default 'world') returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('score', me.best_score,
    'rank',  (select count(*) + 1 from public.profiles x where not x.banned and (coalesce(p_scope, 'world') <> 'country' or x.country = me.country)
                 and (x.best_score > me.best_score or (x.best_score = me.best_score and x.best_at < me.best_at))),
    'total', (select count(*) from public.profiles x where not x.banned and x.best_score > 0 and (coalesce(p_scope, 'world') <> 'country' or x.country = me.country)))
  from public.profiles me where me.id = auth.uid() and me.best_score > 0
$$;

create or replace function public.country_ranking(p_limit int default 50)
returns table (rnk bigint, country char(2), players bigint, best int, total bigint)
language sql stable security definer set search_path = public as $$
  with ranked as (select p.country, p.best_score, row_number() over (partition by p.country order by p.best_score desc) as rn
                    from public.profiles p where not p.banned and p.best_score > 0 and p.country is not null),
       agg as (select r.country, count(*) as players, max(r.best_score) as best, sum(r.best_score) filter (where r.rn <= 10) as total from ranked r group by r.country)
  select row_number() over (order by a.total desc, a.country), a.country, a.players, a.best, a.total
    from agg a order by a.total desc, a.country limit least(greatest(coalesce(p_limit, 50), 1), 200)
$$;

grant execute on function public.leaderboard(text, text, int), public.country_ranking(int), public.stars_leaderboard(int) to anon, authenticated;
grant execute on function public.get_state(), public.update_profile(text, text), public.claim_level(int, int, int, int), public.submit_score(int, int, int, int),
                          public.claim_daily(), public.claim_ad_reward(text), public.buy_item(text), public.equip_item(text), public.use_items(text[]),
                          public.my_rank(text) to authenticated;

-- ---------- server-only RPCs (the Node server calls these with the service_role key) ----------
create or replace function public.srv_sync_profile(p_id uuid, p_email text, p_make_admin boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  update public.profiles set email = coalesce(p_email, email), last_seen = now(), role = case when p_make_admin then 'admin' else role end where id = p_id;
  select to_jsonb(p) into r from public.profiles p where p.id = p_id;
  return r;
end $$;

create or replace function public.srv_get_config() returns jsonb
language sql stable security definer set search_path = public as $$ select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) from public.app_config $$;

create or replace function public.srv_set_config(p_key text, p_value jsonb) returns void
language sql security definer set search_path = public as $$
  insert into public.app_config (key, value, updated_at) values (p_key, p_value, now()) on conflict (key) do update set value = excluded.value, updated_at = now()
$$;

create or replace function public.srv_track_ad(p_placement text, p_event text) returns void
language sql security definer set search_path = public as $$
  insert into public.ad_daily (day, placement, event, n) values ((now() at time zone 'utc')::date, p_placement, p_event, 1)
  on conflict (day, placement, event) do update set n = public.ad_daily.n + 1
$$;

create or replace function public.srv_ad_series(p_days int default 30) returns jsonb
language sql stable security definer set search_path = public as $$
  with days as (select d::date as day from generate_series((current_date - (greatest(p_days, 1) - 1))::timestamp, current_date::timestamp, interval '1 day') as d),
  a as (select day,
          coalesce(sum(n) filter (where placement = 'banner' and event = 'impression'), 0) as bi, coalesce(sum(n) filter (where placement = 'banner' and event = 'click'), 0) as bc,
          coalesce(sum(n) filter (where placement = 'rect' and event = 'impression'), 0) as ri,
          coalesce(sum(n) filter (where placement = 'interstitial' and event = 'impression'), 0) as ii, coalesce(sum(n) filter (where placement = 'interstitial' and event = 'click'), 0) as ic,
          coalesce(sum(n) filter (where placement = 'rewarded' and event = 'impression'), 0) as wi
        from public.ad_daily group by day),
  r as (select day, sum(amount) as rep from public.ad_revenue group by day)
  select coalesce(jsonb_agg(jsonb_build_object('date', to_char(days.day, 'YYYY-MM-DD'), 'bannerImp', coalesce(a.bi, 0), 'bannerClk', coalesce(a.bc, 0), 'rectImp', coalesce(a.ri, 0),
                                               'intImp', coalesce(a.ii, 0), 'intClk', coalesce(a.ic, 0), 'rewImp', coalesce(a.wi, 0), 'reported', coalesce(r.rep, 0)) order by days.day), '[]'::jsonb)
    from days left join a on a.day = days.day left join r on r.day = days.day
$$;

create or replace function public.srv_admin_stats() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'users', jsonb_build_object(
      'total', (select count(*) from public.profiles), 'new7', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
      'active24', (select count(*) from public.profiles where last_seen > now() - interval '24 hours'), 'banned', (select count(*) from public.profiles where banned),
      'byCountry', (select coalesce(jsonb_agg(jsonb_build_array(t.c, t.n) order by t.n desc), '[]'::jsonb) from (select coalesce(country::text, '??') as c, count(*) as n from public.profiles group by 1 order by 2 desc limit 10) t)),
    'economy', jsonb_build_object(
      'circulating', (select coalesce(sum(coins), 0) from public.profiles),
      'earned7', (select coalesce(sum(delta), 0) from public.coin_ledger where delta > 0 and created_at > now() - interval '7 days'),
      'spent7', (select coalesce(-sum(delta), 0) from public.coin_ledger where delta < 0 and created_at > now() - interval '7 days'),
      'bySource', (select coalesce(jsonb_object_agg(reason, total), '{}'::jsonb) from (select reason, sum(delta) as total from public.coin_ledger where created_at > now() - interval '30 days' group by reason) t),
      'topItems', (select coalesce(jsonb_agg(jsonb_build_array(t.ref, t.n) order by t.n desc), '[]'::jsonb) from (select ref, count(*) as n from public.coin_ledger where reason = 'buy' group by ref order by 2 desc limit 8) t)),
    'levels', (select coalesce(jsonb_agg(jsonb_build_array(t.level, t.n) order by t.level), '[]'::jsonb) from (select level, count(*) as n from public.level_progress group by level) t),
    'scores', (select count(*) from public.scores),
    'top', (select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'country', t.country, 'score', t.best_score, 'distance', t.best_distance) order by t.best_score desc), '[]'::jsonb)
              from (select name, country, best_score, best_distance from public.profiles where not banned and best_score > 0 order by best_score desc limit 5) t))
$$;

create or replace function public.srv_admin_users(p_q text default '', p_page int default 1, p_per int default 25) returns jsonb
language sql stable security definer set search_path = public as $$
  with f as (select * from public.profiles where coalesce(p_q, '') = '' or name ilike '%' || p_q || '%' or email ilike '%' || p_q || '%' or country = upper(p_q))
  select jsonb_build_object('total', (select count(*) from f), 'page', greatest(p_page, 1),
    'users', (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc), '[]'::jsonb)
                from (select id, name, email, country, role, banned, coins, best_score, total_stars, levels_cleared, created_at, last_seen from f order by created_at desc
                       limit least(greatest(p_per, 1), 100) offset (greatest(p_page, 1) - 1) * least(greatest(p_per, 1), 100)) t))
$$;

create or replace function public.srv_admin_update_user(p_id uuid, p_patch jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  update public.profiles set
    name    = coalesce(nullif(left(regexp_replace(trim(p_patch->>'name'), '[<>]', '', 'g'), 24), ''), name),
    country = case when p_patch ? 'country' then nullif(upper(p_patch->>'country'), '') else country end,
    role    = case when p_patch->>'role' in ('user', 'admin') then p_patch->>'role' else role end,
    banned  = case when p_patch ? 'banned' then (p_patch->>'banned')::boolean else banned end
  where id = p_id;
  select jsonb_build_object('id', id, 'name', name, 'email', email, 'country', country, 'role', role, 'banned', banned, 'coins', coins, 'best_score', best_score) into r from public.profiles where id = p_id;
  return r;
end $$;

create or replace function public.srv_admin_adjust_coins(p_id uuid, p_delta int, p_note text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v int;
begin
  select coins into v from public.profiles where id = p_id for update;
  if not found then return null; end if;
  if v + p_delta < 0 then p_delta := -v; end if;
  perform public._add_coins(p_id, p_delta, 'admin', left(p_note, 60));
  return jsonb_build_object('coins', v + p_delta);
end $$;

create or replace function public.srv_admin_scores(p_limit int default 100) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb)
    from (select s.id, s.score, s.distance, s.coins, s.duration, s.country, s.created_at, p.name, p.email
            from public.scores s join public.profiles p on p.id = s.user_id order by s.score desc limit least(greatest(coalesce(p_limit, 100), 1), 500)) t
$$;

create or replace function public.srv_admin_delete_score(p_id bigint) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_uid uuid;
begin
  delete from public.scores where id = p_id returning user_id into v_uid;
  if v_uid is null then return false; end if;
  update public.profiles set best_score = 0, best_distance = 0, best_at = null where id = v_uid;
  update public.profiles p set best_score = m.score, best_distance = m.distance, best_at = m.created_at
    from (select score, distance, created_at from public.scores where user_id = v_uid order by score desc, created_at asc limit 1) m where p.id = v_uid;
  return true;
end $$;

create or replace function public.srv_revenue_list(p_limit int default 200) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb)
    from (select id, to_char(day, 'YYYY-MM-DD') as date, network, placement, amount, impressions, note from public.ad_revenue order by day desc, created_at desc limit least(greatest(coalesce(p_limit, 200), 1), 1000)) t
$$;

create or replace function public.srv_revenue_add(p_day date, p_network text, p_placement text, p_amount numeric, p_impressions bigint, p_note text) returns jsonb
language sql security definer set search_path = public as $$
  insert into public.ad_revenue (day, network, placement, amount, impressions, note)
  values (p_day, left(coalesce(p_network, 'adsense'), 20), left(coalesce(p_placement, 'all'), 20), p_amount, coalesce(p_impressions, 0), left(p_note, 80))
  returning to_jsonb(ad_revenue)
$$;

create or replace function public.srv_revenue_delete(p_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$ begin delete from public.ad_revenue where id = p_id; return found; end $$;

-- helpers + srv_* functions: service_role only
do $$ declare f text; begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and (p.proname like 'srv\_%' or p.proname like '\_%') loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
