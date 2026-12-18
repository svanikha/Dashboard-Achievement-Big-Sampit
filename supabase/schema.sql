-- =====================================================================
-- Dashboard Achievement KPI Sampit Big: skema database lengkap.
-- Cara pakai: buka Supabase > SQL Editor > New query, tempel SELURUH isi
-- file ini, lalu klik Run. Aman dijalankan sekali di proyek baru.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Master data ----------
create table if not exists areas (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort int not null default 0,
  active boolean not null default true
);

create table if not exists people (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null check (kind in ('sales', 'trainer')),
  active boolean not null default true,
  unique (name, kind)
);

-- Penugasan per bulan. Bulan tanpa baris memakai penugasan bulan terakhir sebelumnya.
create table if not exists assignments (
  period text not null check (period ~ '^\d{4}-\d{2}$'),
  area_id uuid not null references areas(id) on delete cascade,
  sales_id uuid references people(id) on delete set null,
  trainer_id uuid references people(id) on delete set null, -- null = Non-Trainer
  primary key (period, area_id)
);

-- Nama area di file Excel yang berbeda dengan nama resmi (mis. "PKY1").
create table if not exists aliases (
  id uuid primary key default gen_random_uuid(),
  text text not null unique,
  area_id uuid not null references areas(id) on delete cascade
);

create table if not exists kpis (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  unit text not null default 'unit' check (unit in ('unit', 'rupiah')),
  -- so_hp / so_iot = dihitung dari Verification Data; manual = dari file rekap/PO/Sell In
  source text not null default 'manual' check (source in ('so_hp', 'so_iot', 'manual')),
  weight numeric not null default 1,
  sort int not null default 0,
  active boolean not null default true
);

-- Seri produk: pola nama model (regex, tanpa beda huruf besar/kecil) -> seri & kategori.
create table if not exists series (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  category text not null check (category in ('HP', 'IoT')),
  pattern text not null,
  sort int not null default 0
);

create table if not exists settings (
  id int primary key default 1 check (id = 1),
  time_gone_mode text not null default 'auto' check (time_gone_mode in ('auto', 'manual')),
  time_gone_manual numeric,
  day_basis text not null default 'calendar' check (day_basis in ('calendar', 'workday')),
  score_cap numeric not null default 1.5,
  hide_non_trainer boolean not null default false,
  exclude_pattern text not null default 'photocard|sticker|case|vooc|adapter|adaptor|cable|kabel|power ?bank|paper ?bag'
);

-- ---------- Data transaksi ----------
create table if not exists targets (
  period text not null,
  area_id uuid not null references areas(id) on delete cascade,
  kpi_id uuid not null references kpis(id) on delete cascade,
  value numeric not null default 0,
  primary key (period, area_id, kpi_id)
);

create table if not exists uploads (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('verification', 'rekap')),
  period text not null,
  kpi_id uuid references kpis(id) on delete set null,
  file_name text,
  storage_path text,
  row_count int not null default 0,
  as_of_day int,
  summary jsonb not null default '{}'::jsonb,
  status text not null default 'aktif' check (status in ('aktif', 'diganti')),
  created_by uuid,
  created_by_name text,
  created_at timestamptz not null default now()
);
create index if not exists uploads_period_idx on uploads(period);

-- Penjualan harian hasil Verification Data (sudah diringkas per hari/area/seri/toko).
create table if not exists daily_sales (
  id bigserial primary key,
  upload_id uuid not null references uploads(id) on delete cascade,
  period text not null,
  day int not null check (day between 1 and 31),
  area_id uuid not null references areas(id) on delete cascade,
  series text not null,
  category text not null check (category in ('HP', 'IoT')),
  store text not null default '',
  qty numeric not null default 0
);
create index if not exists daily_sales_period_idx on daily_sales(period, area_id);

-- Aktual KPI manual (PO, Sell In, atau rekap) per area per bulan.
create table if not exists actuals (
  period text not null,
  area_id uuid not null references areas(id) on delete cascade,
  kpi_id uuid not null references kpis(id) on delete cascade,
  value numeric not null default 0,
  as_of_day int,
  upload_id uuid references uploads(id) on delete cascade,
  primary key (period, area_id, kpi_id)
);

-- ---------- Akun admin ----------
create table if not exists profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null,
  role text not null default 'admin' check (role in ('admin_utama', 'admin')),
  active boolean not null default true,
  must_change_password boolean not null default true,
  last_login timestamptz,
  created_by uuid,
  created_at timestamptz not null default now()
);
create unique index if not exists one_admin_utama on profiles(role) where role = 'admin_utama';

create table if not exists admin_audit (
  id bigserial primary key,
  actor_id uuid,
  actor_name text,
  action text not null,
  target_email text,
  at timestamptz not null default now()
);

-- ---------- Ringkasan untuk dashboard ----------
create or replace view v_so_area_month with (security_invoker = on) as
  select period, area_id, category, sum(qty) as qty, max(day) as last_day
  from daily_sales group by period, area_id, category;

create or replace view v_period_last_day with (security_invoker = on) as
  select period, max(day) as last_day from daily_sales group by period;

create or replace function daily_series(p_period text, p_areas uuid[])
returns table(day int, series text, category text, qty numeric)
language sql stable as $$
  select day, series, category, sum(qty) from daily_sales
  where period = p_period and area_id = any(p_areas)
  group by day, series, category
$$;

create or replace function store_compare(p_cur text, p_prev text, p_n int, p_areas uuid[])
returns table(area_id uuid, store text, cur_hp numeric, cur_iot numeric, prev_hp numeric, prev_iot numeric)
language sql stable as $$
  select area_id, store,
    sum(case when period = p_cur and category = 'HP' then qty else 0 end),
    sum(case when period = p_cur and category = 'IoT' then qty else 0 end),
    sum(case when period = p_prev and category = 'HP' then qty else 0 end),
    sum(case when period = p_prev and category = 'IoT' then qty else 0 end)
  from daily_sales
  where period in (p_cur, p_prev) and day <= p_n and area_id = any(p_areas)
  group by area_id, store
$$;

-- ---------- Keamanan (Row Level Security) ----------
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where user_id = auth.uid() and active)
$$;

do $$
declare t text;
begin
  foreach t in array array['areas','people','assignments','aliases','kpis','series','settings','targets','uploads','daily_sales','actuals']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "baca publik" on %I', t);
    execute format('create policy "baca publik" on %I for select using (true)', t);
    execute format('drop policy if exists "tulis admin" on %I', t);
    execute format('create policy "tulis admin" on %I for all to authenticated using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;

alter table profiles enable row level security;
drop policy if exists "admin baca profil" on profiles;
create policy "admin baca profil" on profiles for select to authenticated using (is_admin() or user_id = auth.uid());
-- Perubahan profil hanya lewat server (service role), tidak ada policy tulis.

alter table admin_audit enable row level security;
drop policy if exists "admin baca audit" on admin_audit;
create policy "admin baca audit" on admin_audit for select to authenticated using (is_admin());

-- Hak akses Data API (eksplisit, supaya tetap jalan walau proyek tidak memberi akses otomatis).
grant usage on schema public to anon, authenticated, service_role;
grant select on all tables in schema public to anon, authenticated;
grant insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;
revoke select on profiles, admin_audit from anon;

-- File Excel asli disimpan di Storage (bucket privat "uploads").
insert into storage.buckets (id, name, public) values ('uploads', 'uploads', false)
  on conflict (id) do nothing;
drop policy if exists "admin kelola file upload" on storage.objects;
create policy "admin kelola file upload" on storage.objects for all to authenticated
  using (bucket_id = 'uploads' and is_admin()) with check (bucket_id = 'uploads' and is_admin());

-- ---------- Data awal ----------
insert into settings (id) values (1) on conflict (id) do nothing;

insert into areas (name, sort) values
  ('Pangkalanbun 1', 1), ('Pangkalanbun 2', 2), ('Lamandau', 3), ('Kasongan', 4), ('PKY 1', 5),
  ('PKY 2', 6), ('Puruk Cahu', 7), ('Muara Teweh', 8), ('Gunung Mas', 9), ('Sampit Kota 1', 10)
on conflict (name) do nothing;

-- Nama sales, trainer, dan penugasan awal ada di file terpisah (seed-nama.sql),
-- supaya nama karyawan tidak tersimpan di repo. Admin juga bisa mengisinya dari menu Area & Sales.

insert into aliases (text, area_id)
select v.alias, a.id from (values
  ('PKY1', 'PKY 1'), ('PALANGKARAYA 1', 'PKY 1'), ('PKY2', 'PKY 2'), ('PALANGKARAYA 2', 'PKY 2'),
  ('PANGKALAN BUN 1', 'Pangkalanbun 1'), ('PANGKALAN BUN 2', 'Pangkalanbun 2'), ('SAMPIT KOTA', 'Sampit Kota 1')
) as v(alias, area) join areas a on a.name = v.area
on conflict (text) do nothing;

insert into kpis (code, name, unit, source, weight, sort) values
  ('po_reno17', 'PO Reno17', 'unit', 'manual', 1, 1),
  ('sell_in', 'Sell In All Type', 'rupiah', 'manual', 1, 2),
  ('so_iot', 'Sell Out IoT', 'unit', 'so_iot', 1, 3),
  ('so_all', 'Sell Out All Type', 'unit', 'so_hp', 1, 4)
on conflict (code) do nothing;

insert into series (name, category, pattern, sort) values
  ('A Series', 'HP', '^A\d', 1),
  ('Reno Series', 'HP', '^Reno\s?\d', 2),
  ('Find Series', 'HP', '^Find ', 3),
  ('Pad Series', 'IoT', '^Pad', 4),
  ('Watch Series', 'IoT', '^(Watch|Band)', 5),
  ('Enco Series', 'IoT', '^Enco', 6)
on conflict (name) do nothing;
