-- =====================================================================================
-- JAWAK | جوّك — initial schema (Supabase PostgreSQL + PostGIS)
-- Principles:
--   * Row Level Security on every table. User data is visible only to its owner.
--   * Admin rights are checked in the database (public.is_admin()), not only in the UI.
--   * Google Places content is NOT stored: only place IDs (allowed by Google's terms).
--   * Precise user coordinates are never stored. Analytics are aggregate & cookie-less.
-- =====================================================================================

create extension if not exists postgis with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- ------------------------------------------------------------------ geography
create table public.countries (
  id smallserial primary key,
  slug text not null unique,
  iso2 char(2) not null unique,
  name_ar text not null,
  name_en text not null,
  timezone text not null,
  city_url_style text not null default 'flat' check (city_url_style in ('flat', 'nested')),
  capital_city_slug text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.regions (
  id serial primary key,
  country_id smallint not null references public.countries (id) on delete cascade,
  slug text not null,
  name_ar text not null,
  name_en text not null,
  iso_code text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (country_id, slug)
);

create table public.cities (
  id serial primary key,
  country_id smallint not null references public.countries (id) on delete cascade,
  region_id integer not null references public.regions (id) on delete cascade,
  slug text not null,
  name_ar text not null,
  name_en text not null,
  location extensions.geography (point, 4326) not null,
  coastal boolean not null default false,
  timezone text not null,
  population integer,
  coord_source text not null default 'csc',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (country_id, slug)
);
create index cities_location_gix on public.cities using gist (location);
create index cities_region_idx on public.cities (region_id);
create index cities_name_ar_trgm on public.cities using gin (name_ar extensions.gin_trgm_ops);

create table public.districts (
  id serial primary key,
  city_id integer not null references public.cities (id) on delete cascade,
  slug text not null,
  name_ar text not null,
  name_en text,
  location extensions.geography (point, 4326),
  boundary extensions.geography (multipolygon, 4326),
  source text not null default 'editorial',
  created_at timestamptz not null default now(),
  unique (city_id, slug)
);
create index districts_location_gix on public.districts using gist (location);
create index districts_boundary_gix on public.districts using gist (boundary);

-- Cities within a radius, by real distance (used by admin tools / future server queries).
create or replace function public.nearby_cities(p_lat double precision, p_lon double precision, p_radius_km double precision default 100)
returns table (id integer, slug text, name_ar text, country_slug text, distance_km double precision)
language sql stable
set search_path = public, extensions
as $$
  select c.id, c.slug, c.name_ar, k.slug,
         st_distance(c.location, st_setsrid(st_makepoint(p_lon, p_lat), 4326)::geography) / 1000.0
  from public.cities c join public.countries k on k.id = c.country_id
  where c.is_active
    and st_dwithin(c.location, st_setsrid(st_makepoint(p_lon, p_lat), 4326)::geography, p_radius_km * 1000)
  order by 5 asc;
$$;

-- ------------------------------------------------------------------ users
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name) values (new.id, split_part(coalesce(new.email, ''), '@', 1))
  on conflict (id) do nothing;
  insert into public.user_preferences (user_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

create table public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  home_city_key text,
  group_type text check (group_type in ('solo', 'family', 'friends')),
  budget text check (budget in ('any', 'free', 'low', 'medium', 'high')),
  interests text[] not null default '{}',
  favorite_activities text[] not null default '{}',
  save_search_history boolean not null default false,
  updated_at timestamptz not null default now()
);

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create table public.user_favorites (
  id bigserial primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('place', 'city', 'activity')),
  -- place: provider-prefixed id ("g:ChIJ…" / "osm:node/1"); city: "country/slug"; activity: activity id
  ref text not null,
  category text,
  -- Only for OSM places (ODbL allows storage). Never store Google Places content here.
  osm_name text,
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  unique (user_id, kind, ref)
);
create index user_favorites_user_idx on public.user_favorites (user_id, kind);

-- ------------------------------------------------------------------ weather (own derived data)
create table public.weather_snapshots (
  id bigserial primary key,
  city_id integer not null references public.cities (id) on delete cascade,
  provider text not null,
  observed_at timestamptz not null,
  data jsonb not null,
  created_at timestamptz not null default now(),
  unique (city_id, provider, observed_at)
);

create table public.weather_forecasts (
  id bigserial primary key,
  city_id integer not null references public.cities (id) on delete cascade,
  provider text not null,
  issued_at timestamptz not null,
  valid_from timestamptz not null,
  valid_to timestamptz not null,
  data jsonb not null,
  unique (city_id, provider, issued_at)
);

create table public.activities (
  id text primary key,
  name_ar text not null,
  name_en text not null,
  icon text,
  description_ar text,
  sort_order smallint not null default 0,
  is_active boolean not null default true
);

create table public.activity_rules (
  id bigserial primary key,
  activity_id text not null unique references public.activities (id) on delete cascade,
  -- Partial override validated by the app (src/lib/scoring/schema.ts) before use.
  rules jsonb not null,
  enabled boolean not null default true,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.weather_scores (
  id bigserial primary key,
  city_id integer not null references public.cities (id) on delete cascade,
  activity_id text not null references public.activities (id) on delete cascade,
  valid_at timestamptz not null,
  score smallint not null check (score between 0 and 100),
  level text not null,
  computed_at timestamptz not null default now(),
  unique (city_id, activity_id, valid_at)
);
create index weather_scores_lookup on public.weather_scores (city_id, activity_id, valid_at desc);

-- ------------------------------------------------------------------ places
create table public.place_categories (
  slug text primary key,
  group_slug text not null,
  name_ar text not null,
  name_en text not null,
  icon text,
  environment text not null check (environment in ('indoor', 'outdoor', 'mixed', 'unknown')),
  is_active boolean not null default true,
  sort_order smallint not null default 0
);

-- Curated place references (featured / hidden / editorial notes). For Google places only the
-- provider id is stored; `location` must stay null for Google (or be refreshed within 30 days).
create table public.places (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('google', 'osm', 'editorial')),
  provider_place_id text not null,
  category_slug text references public.place_categories (slug) on delete set null,
  city_id integer references public.cities (id) on delete set null,
  editorial_note_ar text,
  location extensions.geography (point, 4326),
  location_refreshed_at timestamptz,
  is_featured boolean not null default false,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  unique (provider, provider_place_id)
);
create index places_location_gix on public.places using gist (location);
create index places_city_idx on public.places (city_id, category_slug);

-- ------------------------------------------------------------------ trips
create table public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) <= 120),
  origin_city_key text not null,
  destination_city_key text not null,
  start_date date not null,
  start_time time,
  duration_type text not null check (duration_type in ('day', 'weekend', 'multi')),
  days smallint not null default 1 check (days between 1 and 7),
  trip_type text not null,
  people smallint not null default 1,
  budget text,
  created_at timestamptz not null default now()
);
create index trips_user_idx on public.trips (user_id, start_date);

create table public.trip_stops (
  id bigserial primary key,
  trip_id uuid not null references public.trips (id) on delete cascade,
  day_index smallint not null,
  stop_time time,
  kind text not null check (kind in ('activity', 'meal', 'lodging')),
  place_id text,
  category text,
  osm_name text,
  sort_order smallint not null default 0
);
create index trip_stops_trip_idx on public.trip_stops (trip_id, day_index, sort_order);

-- ------------------------------------------------------------------ search & notifications
create table public.search_history (
  id bigserial primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  query text not null check (char_length(query) <= 120),
  city_key text,
  created_at timestamptz not null default now()
);
create index search_history_user_idx on public.search_history (user_id, created_at desc);

-- Anonymous aggregates for the admin dashboard (no user id).
create table public.search_stats (
  day date not null default current_date,
  category text not null default '',
  city_key text not null default '',
  searches integer not null default 0,
  primary key (day, category, city_key)
);

create table public.notification_subscriptions (
  user_id uuid not null references auth.users (id) on delete cascade,
  city_key text not null,
  activities text[] not null default '{}',
  consent boolean not null default false,
  consented_at timestamptz,
  primary key (user_id, city_key)
);

create table public.notifications (
  id bigserial primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  title text not null,
  body text not null,
  dedupe_key text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);

-- ------------------------------------------------------------------ platform
create table public.api_cache (
  key text primary key,
  provider text not null check (provider in ('open-meteo', 'weatherapi', 'osm')), -- never Google Places
  payload jsonb not null,
  expires_at timestamptz not null
);
create index api_cache_expiry_idx on public.api_cache (expires_at);

create table public.user_feedback (
  id bigserial primary key,
  kind text not null check (kind in ('contact', 'place_report', 'suggestion', 'score_feedback')),
  topic text,
  name text,
  email text,
  message text not null check (char_length(message) <= 3000),
  place_id text,
  user_id uuid references auth.users (id) on delete set null,
  status text not null default 'new' check (status in ('new', 'in_progress', 'done', 'rejected')),
  created_at timestamptz not null default now()
);

create table public.ad_slots (
  id text primary key,
  label_ar text not null,
  adsense_slot_id text,
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.editorial_content (
  id bigserial primary key,
  kind text not null check (kind in ('city_intro', 'guide', 'page')),
  key text not null,
  title_ar text not null,
  body_ar text not null,
  status text not null default 'draft' check (status in ('draft', 'published')),
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (kind, key)
);

create table public.page_views (
  day date not null default current_date,
  path text not null,
  city_key text not null default '',
  views integer not null default 0,
  primary key (day, path, city_key)
);

create table public.app_logs (
  id bigserial primary key,
  level text not null,
  event text not null,
  data jsonb,
  created_at timestamptz not null default now()
);
create index app_logs_created_idx on public.app_logs (created_at desc);

create or replace function public.increment_page_view(p_path text, p_city text default null)
returns void language sql security definer set search_path = public as $$
  insert into public.page_views (day, path, city_key, views) values (current_date, left(p_path, 200), coalesce(left(p_city, 60), ''), 1)
  on conflict (day, path, city_key) do update set views = public.page_views.views + 1;
$$;
revoke all on function public.increment_page_view(text, text) from public, anon, authenticated;

create or replace function public.increment_search_stat(p_category text, p_city text default null)
returns void language sql security definer set search_path = public as $$
  insert into public.search_stats (day, category, city_key, searches) values (current_date, coalesce(left(p_category, 40), ''), coalesce(left(p_city, 60), ''), 1)
  on conflict (day, category, city_key) do update set searches = public.search_stats.searches + 1;
$$;
revoke all on function public.increment_search_stat(text, text) from public;
grant execute on function public.increment_search_stat(text, text) to anon, authenticated;

-- ===================================================================== RLS
alter table public.countries enable row level security;
alter table public.regions enable row level security;
alter table public.cities enable row level security;
alter table public.districts enable row level security;
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.user_favorites enable row level security;
alter table public.weather_snapshots enable row level security;
alter table public.weather_forecasts enable row level security;
alter table public.weather_scores enable row level security;
alter table public.activities enable row level security;
alter table public.activity_rules enable row level security;
alter table public.place_categories enable row level security;
alter table public.places enable row level security;
alter table public.trips enable row level security;
alter table public.trip_stops enable row level security;
alter table public.search_history enable row level security;
alter table public.search_stats enable row level security;
alter table public.notification_subscriptions enable row level security;
alter table public.notifications enable row level security;
alter table public.api_cache enable row level security;
alter table public.user_feedback enable row level security;
alter table public.ad_slots enable row level security;
alter table public.editorial_content enable row level security;
alter table public.page_views enable row level security;
alter table public.app_logs enable row level security;

-- Public reference data: readable by everyone, writable by admins.
do $$
declare t text;
begin
  foreach t in array array['countries', 'regions', 'cities', 'districts', 'activities', 'activity_rules', 'place_categories', 'weather_snapshots', 'weather_forecasts', 'weather_scores']
  loop
    execute format('create policy "%1$s public read" on public.%1$I for select using (true)', t);
    execute format('create policy "%1$s admin write" on public.%1$I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

create policy "places public read" on public.places for select using (not is_hidden or public.is_admin());
create policy "places admin write" on public.places for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "ad_slots public read" on public.ad_slots for select using (enabled or public.is_admin());
create policy "ad_slots admin write" on public.ad_slots for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "editorial public read" on public.editorial_content for select using (status = 'published' or public.is_admin());
create policy "editorial admin write" on public.editorial_content for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Profiles: users read/update their own row but can never change their role.
create policy "profiles self read" on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "profiles self update" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
-- Column privileges: users may only change their display name. Roles are changed by an
-- admin through the server (service role) after an is_admin() check.
revoke update on public.profiles from anon, authenticated;
grant update (display_name) on public.profiles to authenticated;

-- Owner-only user data.
do $$
declare t text;
begin
  foreach t in array array['user_preferences', 'user_favorites', 'trips', 'search_history', 'notification_subscriptions']
  loop
    execute format('create policy "%1$s owner all" on public.%1$I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

create policy "trip_stops owner all" on public.trip_stops for all to authenticated
  using (exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid()))
  with check (exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid()));

create policy "notifications owner read" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "notifications owner mark read" on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notifications owner delete" on public.notifications for delete to authenticated using (user_id = auth.uid());

-- Admin-only operational data (writes happen through the service role / security definer functions).
create policy "feedback admin" on public.user_feedback for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "page_views admin read" on public.page_views for select to authenticated using (public.is_admin());
create policy "search_stats admin read" on public.search_stats for select to authenticated using (public.is_admin());
create policy "app_logs admin read" on public.app_logs for select to authenticated using (public.is_admin());
-- api_cache: no policies → only the service role can access it.

-- ===================================================================== seed: catalogue
insert into public.activities (id, name_ar, name_en, icon, sort_order) values
  ('general', 'الأنشطة الخارجية عموماً', 'Outdoors (general)', 'Sun', 0),
  ('walking', 'المشي', 'Walking', 'Footprints', 1),
  ('beach', 'البحر والشاطئ', 'Beach', 'Waves', 2),
  ('camping', 'التخييم والكشتة', 'Camping', 'Tent', 3),
  ('bbq', 'الشواء', 'BBQ', 'Flame', 4),
  ('car_wash', 'غسيل السيارة', 'Car wash', 'Car', 5),
  ('cycling', 'ركوب الدراجات', 'Cycling', 'Bike', 6),
  ('outdoor_seating', 'الجلسات الخارجية', 'Outdoor seating', 'Coffee', 7),
  ('family_outing', 'نزهة عائلية خارجية', 'Family outing', 'Users', 8)
on conflict (id) do nothing;

insert into public.ad_slots (id, label_ar) values
  ('after-weather', 'بعد قسم الطقس (الرئيسية)'),
  ('between-places', 'بين أقسام الأماكن'),
  ('city-page', 'داخل صفحات المدن'),
  ('category-page', 'داخل صفحات التصنيفات'),
  ('article-bottom', 'أسفل الأدلة والمقالات')
on conflict (id) do nothing;
