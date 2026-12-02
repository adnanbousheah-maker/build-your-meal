-- Build-Your-Meal: initial schema (multi-tenant, RLS on every table).
-- Money is integer minor units (JOD: 3 decimals → 1.250 JOD = 1250).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- tenants
create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  name jsonb not null,                         -- {"ar": "...", "en": "..."}
  currency char(3) not null default 'JOD',
  currency_minor_units smallint not null default 3,
  default_locale text not null default 'ar' check (default_locale in ('ar','en')),
  asset_pack text not null default 'flat-warm',
  theme jsonb not null default '{}'::jsonb,
  plan text not null default 'trial' check (plan in ('trial','ordering','training','full')),
  published_menu_version_id uuid,              -- fk added below
  created_at timestamptz not null default now()
);

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name jsonb not null,
  is_open boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.branches (restaurant_id);

create type public.member_role as enum ('owner','manager','staff','kitchen');

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.member_role not null,
  branch_id uuid references public.branches(id) on delete set null,  -- kitchen/staff home branch
  display_name text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (restaurant_id, user_id)
);
create index on public.memberships (user_id);

-- helpers used by RLS (security definer so they can read memberships)
create or replace function public.has_role(r uuid, roles public.member_role[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.memberships m
    where m.restaurant_id = r and m.user_id = auth.uid() and m.active and m.role = any(roles)
  );
$$;
create or replace function public.is_member(r uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role(r, array['owner','manager','staff','kitchen']::public.member_role[]);
$$;

-- ---------------------------------------------------------------- menu
-- drafts are edited; versions are immutable snapshots that customers and orders use
create table public.menu_drafts (
  restaurant_id uuid primary key references public.restaurants(id) on delete cascade,
  data jsonb not null,                         -- same shape as data/seed/demo-restaurant.json
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

create table public.menu_versions (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  version int not null,
  snapshot jsonb not null,
  published_by uuid references auth.users(id),
  published_at timestamptz not null default now(),
  unique (restaurant_id, version)
);
alter table public.restaurants
  add constraint restaurants_menu_fk foreign key (published_menu_version_id)
  references public.menu_versions(id) on delete set null;

-- restaurant photos that replace single asset keys of the pack
create table public.asset_overrides (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  asset_key text not null,
  storage_path text not null,                  -- bucket "assets", path "<restaurant_id>/<key>-<hash>.webp"
  base int, stack_height int, height int,      -- geometry for burger layers
  updated_at timestamptz not null default now(),
  primary key (restaurant_id, asset_key)
);

-- ---------------------------------------------------------------- orders
create type public.order_status as enum ('new','accepted','preparing','ready','completed','cancelled');

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  menu_version_id uuid not null references public.menu_versions(id),
  number int not null,                         -- short number shown in the kitchen, per branch per day
  status public.order_status not null default 'new',
  fulfilment text not null default 'pickup' check (fulfilment in ('pickup','dine_in','delivery')),
  table_label text,
  customer_name text check (char_length(customer_name) <= 40),
  customer_phone text check (char_length(customer_phone) <= 20),
  items jsonb not null,                        -- [{builder, layers[], qty, unit_price, title}]
  subtotal int not null check (subtotal >= 0),
  discount int not null default 0 check (discount >= 0),
  total int not null check (total >= 0),
  currency char(3) not null,
  locale text not null default 'ar',
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);
create index orders_open_idx on public.orders (branch_id, created_at desc) where status in ('new','accepted','preparing','ready');
create index orders_restaurant_day_idx on public.orders (restaurant_id, created_at desc);

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  status public.order_status not null,
  by_user uuid references auth.users(id),
  at timestamptz not null default now()
);
create index on public.order_events (order_id);

-- the only write path for customer orders. Called by the server (service role)
-- AFTER it re-priced the items with the engine. Idempotent on idempotency_key.
create or replace function public.place_order(
  p_restaurant uuid, p_branch uuid, p_menu_version uuid, p_items jsonb,
  p_subtotal int, p_discount int, p_total int, p_currency char(3),
  p_fulfilment text, p_table text, p_name text, p_phone text, p_locale text, p_key text
) returns table (order_id uuid, order_number int)
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_num int;
begin
  select o.id, o.number into v_id, v_num from public.orders o where o.idempotency_key = p_key;
  if found then return query select v_id, v_num; return; end if;

  if not exists (select 1 from public.branches b where b.id = p_branch and b.restaurant_id = p_restaurant and b.is_open) then
    raise exception 'branch_closed_or_invalid';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_branch::text));  -- serialise numbering per branch
  select coalesce(max(o.number), 0) + 1 into v_num
  from public.orders o
  where o.branch_id = p_branch and o.created_at >= date_trunc('day', now());

  insert into public.orders (restaurant_id, branch_id, menu_version_id, number, items, subtotal, discount, total,
                             currency, fulfilment, table_label, customer_name, customer_phone, locale, idempotency_key)
  values (p_restaurant, p_branch, p_menu_version, v_num, p_items, p_subtotal, p_discount, p_total,
          p_currency, p_fulfilment, p_table, p_name, p_phone, p_locale, p_key)
  on conflict (idempotency_key) do nothing
  returning id into v_id;

  if v_id is null then  -- lost a race with the same key
    select o.id, o.number into v_id, v_num from public.orders o where o.idempotency_key = p_key;
  else
    insert into public.order_events (order_id, status) values (v_id, 'new');
  end if;
  return query select v_id, v_num;
end $$;
revoke all on function public.place_order from public, anon, authenticated;

-- ---------------------------------------------------------------- training
create table public.training_recipes (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  key text not null,
  builder text not null check (builder in ('burger','drink','pizza')),
  name jsonb not null,
  definition jsonb not null,                   -- layers[] or steps[] with qty/tolerance/tips
  active boolean not null default true,
  updated_at timestamptz not null default now(),
  unique (restaurant_id, key)
);

create table public.training_assignments (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  membership_id uuid not null references public.memberships(id) on delete cascade,
  recipe_id uuid not null references public.training_recipes(id) on delete cascade,
  due_at timestamptz,
  created_at timestamptz not null default now(),
  unique (membership_id, recipe_id)
);

create table public.training_attempts (
  id uuid primary key default gen_random_uuid(),     -- generated on the device (offline-safe, dedupes retries)
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  membership_id uuid not null references public.memberships(id) on delete cascade,
  recipe_id uuid not null references public.training_recipes(id) on delete cascade,
  level text not null check (level in ('learn','practice','rush')),
  score smallint not null check (score between 0 and 100),
  passed boolean not null,
  duration_ms int not null check (duration_ms >= 0),
  hints_used smallint not null default 0,
  mistakes jsonb not null default '[]'::jsonb,  -- [{step, kind: wrong_order|wrong_qty|missing|extra}]
  started_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index on public.training_attempts (membership_id, recipe_id, created_at desc);
create index on public.training_attempts (restaurant_id, created_at desc);

-- progress for managers and leaderboards; refreshed by pg_cron every 5 minutes
create materialized view public.training_progress as
select
  a.restaurant_id, a.membership_id, a.recipe_id,
  count(*)                                  as attempts,
  max(a.score)                              as best_score,
  bool_or(a.passed and a.level = 'rush')    as mastered,
  bool_or(a.passed and a.level = 'practice') as practiced,
  max(a.created_at)                         as last_attempt_at,
  (array_agg(a.score order by a.created_at desc))[1] as last_score
from public.training_attempts a
group by a.restaurant_id, a.membership_id, a.recipe_id;
create unique index on public.training_progress (membership_id, recipe_id);
-- select cron.schedule('refresh-training-progress', '*/5 * * * *',
--   $$refresh materialized view concurrently public.training_progress$$);

-- ---------------------------------------------------------------- RLS
alter table public.restaurants        enable row level security;
alter table public.branches           enable row level security;
alter table public.memberships        enable row level security;
alter table public.menu_drafts        enable row level security;
alter table public.menu_versions      enable row level security;
alter table public.asset_overrides    enable row level security;
alter table public.orders             enable row level security;
alter table public.order_events       enable row level security;
alter table public.training_recipes   enable row level security;
alter table public.training_assignments enable row level security;
alter table public.training_attempts  enable row level security;

-- public reads: restaurant card, branches, the published menu snapshot, asset overrides
create policy "public read restaurants" on public.restaurants for select using (true);
create policy "public read branches"    on public.branches    for select using (true);
create policy "public read published menu" on public.menu_versions for select
  using (id in (select published_menu_version_id from public.restaurants));
create policy "members read all menu versions" on public.menu_versions for select
  using (public.is_member(restaurant_id));
create policy "public read asset overrides" on public.asset_overrides for select using (true);

-- owners/managers manage their restaurant
create policy "managers update restaurant" on public.restaurants for update
  using (public.has_role(id, array['owner','manager']::public.member_role[]));
create policy "managers write branches" on public.branches for all
  using (public.has_role(restaurant_id, array['owner','manager']::public.member_role[]))
  with check (public.has_role(restaurant_id, array['owner','manager']::public.member_role[]));
create policy "members read memberships" on public.memberships for select
  using (user_id = auth.uid() or public.has_role(restaurant_id, array['owner','manager']::public.member_role[]));
create policy "managers write memberships" on public.memberships for all
  using (public.has_role(restaurant_id, array['owner','manager']::public.member_role[]))
  with check (public.has_role(restaurant_id, array['owner','manager']::public.member_role[]));
create policy "managers manage drafts" on public.menu_drafts for all
  using (public.has_role(restaurant_id, array['owner','manager']::public.member_role[]))
  with check (public.has_role(restaurant_id, array['owner','manager']::public.member_role[]));
create policy "managers publish versions" on public.menu_versions for insert
  with check (public.has_role(restaurant_id, array['owner','manager']::public.member_role[]));
create policy "managers write asset overrides" on public.asset_overrides for all
  using (public.has_role(restaurant_id, array['owner','manager']::public.member_role[]))
  with check (public.has_role(restaurant_id, array['owner','manager']::public.member_role[]));

-- orders: no public access at all (customers go through the API + place_order)
create policy "staff read orders" on public.orders for select
  using (public.has_role(restaurant_id, array['owner','manager','kitchen','staff']::public.member_role[]));
create policy "kitchen update order status" on public.orders for update
  using (public.has_role(restaurant_id, array['owner','manager','kitchen']::public.member_role[]))
  with check (public.has_role(restaurant_id, array['owner','manager','kitchen']::public.member_role[]));
create policy "staff read order events" on public.order_events for select
  using (exists (select 1 from public.orders o where o.id = order_id and public.is_member(o.restaurant_id)));
create policy "kitchen insert order events" on public.order_events for insert
  with check (exists (select 1 from public.orders o where o.id = order_id
    and public.has_role(o.restaurant_id, array['owner','manager','kitchen']::public.member_role[])));

-- training: members read recipes; managers write them; staff insert only their own attempts
create policy "members read recipes" on public.training_recipes for select using (public.is_member(restaurant_id));
create policy "managers write recipes" on public.training_recipes for all
  using (public.has_role(restaurant_id, array['owner','manager']::public.member_role[]))
  with check (public.has_role(restaurant_id, array['owner','manager']::public.member_role[]));
create policy "read own or managed assignments" on public.training_assignments for select
  using (public.has_role(restaurant_id, array['owner','manager']::public.member_role[])
         or membership_id in (select id from public.memberships where user_id = auth.uid()));
create policy "managers write assignments" on public.training_assignments for all
  using (public.has_role(restaurant_id, array['owner','manager']::public.member_role[]))
  with check (public.has_role(restaurant_id, array['owner','manager']::public.member_role[]));
create policy "read own or managed attempts" on public.training_attempts for select
  using (public.has_role(restaurant_id, array['owner','manager']::public.member_role[])
         or membership_id in (select id from public.memberships where user_id = auth.uid()));
create policy "insert own attempts" on public.training_attempts for insert
  with check (membership_id in (select id from public.memberships where user_id = auth.uid() and restaurant_id = training_attempts.restaurant_id and active));

-- materialized views can't have RLS: expose progress only through this function
revoke all on public.training_progress from public, anon, authenticated;
create or replace function public.my_restaurant_progress(r uuid)
returns setof public.training_progress language sql stable security definer set search_path = public as $$
  select * from public.training_progress p
  where p.restaurant_id = r
    and (public.has_role(r, array['owner','manager']::public.member_role[])
         or p.membership_id in (select id from public.memberships where user_id = auth.uid()));
$$;
