/* Skema database. Dijalankan otomatis (idempoten) saat aplikasi pertama kali tersambung ke database,
   jadi tidak ada SQL yang perlu dijalankan manual. Tambahkan perubahan baru di akhir sebagai langkah baru. */

export const SCHEMA_VERSION = 13;

export const SCHEMA_SQL = /* sql */ `
create extension if not exists pgcrypto;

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
  period text not null check (period ~ '^\\d{4}-\\d{2}$'),
  area_id uuid not null references areas(id) on delete cascade,
  sales_id uuid references people(id) on delete set null,
  trainer_id uuid references people(id) on delete set null,
  primary key (period, area_id)
);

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
  source text not null default 'manual' check (source in ('so_hp', 'so_iot', 'manual')),
  weight numeric not null default 1,
  sort int not null default 0,
  active boolean not null default true
);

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

create table if not exists targets (
  period text not null,
  area_id uuid not null references areas(id) on delete cascade,
  kpi_id uuid not null references kpis(id) on delete cascade,
  value numeric not null default 0,
  primary key (period, area_id, kpi_id)
);

create table if not exists admins (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  password_hash text not null,
  role text not null default 'admin' check (role in ('admin_utama', 'admin')),
  active boolean not null default true,
  must_change_password boolean not null default true,
  last_login timestamptz,
  created_by uuid,
  created_at timestamptz not null default now()
);
create unique index if not exists one_admin_utama on admins(role) where role = 'admin_utama';

create table if not exists sessions (
  token_hash text primary key,
  admin_id uuid not null references admins(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists admin_audit (
  id bigserial primary key,
  actor_id uuid,
  actor_name text,
  action text not null,
  target_email text,
  at timestamptz not null default now()
);

create table if not exists uploads (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('verification', 'rekap')),
  period text not null,
  kpi_id uuid references kpis(id) on delete set null,
  file_name text,
  row_count int not null default 0,
  as_of_day int,
  summary jsonb not null default '{}'::jsonb,
  status text not null default 'proses' check (status in ('proses', 'aktif', 'diganti')),
  created_by uuid,
  created_by_name text,
  created_at timestamptz not null default now()
);
create index if not exists uploads_period_idx on uploads(period);

-- Penjualan harian hasil Verification Data (diringkas per hari/area/seri/toko).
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
create index if not exists daily_sales_upload_idx on daily_sales(upload_id);

create table if not exists actuals (
  period text not null,
  area_id uuid not null references areas(id) on delete cascade,
  kpi_id uuid not null references kpis(id) on delete cascade,
  value numeric not null default 0,
  as_of_day int,
  upload_id uuid references uploads(id) on delete cascade,
  primary key (period, area_id, kpi_id)
);

-- Promoter (PC) yang tercatat men-scan per bulan per area, dari Verification Data / REPORT HARIAN.
create table if not exists promoters (
  upload_id uuid not null references uploads(id) on delete cascade,
  period text not null,
  area_id uuid not null references areas(id) on delete cascade,
  name text not null,
  units numeric not null default 0 -- unit HP (Sell Out All Type) yang di-scan promoter ini
);
create index if not exists promoters_period_idx on promoters(period, area_id);
-- v3: unit IoT, rincian per seri, dan toko utama promoter.
alter table promoters add column if not exists iot numeric not null default 0;
alter table promoters add column if not exists series jsonb not null default '{}'::jsonb;
alter table promoters add column if not exists store text not null default '';

-- Hanya data upload berstatus aktif yang tampil di dashboard.
create or replace view v_sales as
  select d.* from daily_sales d join uploads u on u.id = d.upload_id where u.status = 'aktif';

drop view if exists v_promoters;
create view v_promoters as
  select p.* from promoters p join uploads u on u.id = p.upload_id where u.status = 'aktif';

-- v4: password login sales & trainer (hash, diatur admin) dan catatan login mereka.
create table if not exists app_secrets (key text primary key, value text not null, updated_at timestamptz not null default now());
create table if not exists viewer_logins (name text not null, at timestamptz not null default now());

-- v5: penjualan harian per promoter per tipe (untuk halaman detail promoter).
create table if not exists promoter_daily (
  upload_id uuid not null references uploads(id) on delete cascade,
  period text not null,
  area_id uuid not null references areas(id) on delete cascade,
  name text not null,
  day int not null,
  model text not null,
  series text not null,
  category text not null,
  qty numeric not null default 0
);
create index if not exists promoter_daily_name_idx on promoter_daily(upper(name), period);
-- v9: value rupiah dari harga per unit di file (REPORT HARIAN: Highest_Retail_Price); priced = unit yang punya harga di file.
alter table promoter_daily add column if not exists value numeric not null default 0;
alter table promoter_daily add column if not exists priced numeric not null default 0;
-- v10: varian (RAM/memori, mis. 8/256GB) dan warna dari nama SKU, untuk Detail BK di halaman PC.
alter table promoter_daily add column if not exists variant text not null default '';
alter table promoter_daily add column if not exists color text not null default '';
create or replace view v_promoter_daily as
  select p.* from promoter_daily p join uploads u on u.id = p.upload_id where u.status = 'aktif';

-- v6: pre-order per karyawan per tipe (Detail PO di halaman promoter).
create table if not exists po_people (
  upload_id uuid not null references uploads(id) on delete cascade,
  period text not null,
  kpi_id uuid not null references kpis(id) on delete cascade,
  area_id uuid not null references areas(id) on delete cascade,
  name text not null,
  position text not null default '',
  model text not null,
  qty numeric not null default 0,
  picked numeric not null default 0
);
create index if not exists po_people_name_idx on po_people(upper(name), period);
-- v7: other = pre-order di luar KPI (aktivitas lain atau barang bukan HP produk itu); tidak masuk angka KPI.
alter table po_people add column if not exists other boolean not null default false;
-- v7: tanggal pickup (kolom Pickup Time); null = belum diambil.
alter table po_people add column if not exists pickup_date date;
-- v10: varian dan warna dari kolom Booking Model.
alter table po_people add column if not exists variant text not null default '';
alter table po_people add column if not exists color text not null default '';
create or replace view v_po_people as
  select p.* from po_people p join uploads u on u.id = p.upload_id where u.status = 'aktif';

-- v8: penjualan harian per area per tipe (semua karyawan setelah pengecualian), untuk ranking sales/trainer per produk.
create table if not exists model_daily (
  upload_id uuid not null references uploads(id) on delete cascade,
  period text not null,
  area_id uuid not null references areas(id) on delete cascade,
  day int not null,
  model text not null,
  category text not null,
  qty numeric not null default 0
);
create index if not exists model_daily_period_idx on model_daily(period);
create or replace view v_model_daily as
  select m.* from model_daily m join uploads u on u.id = m.upload_id where u.status = 'aktif';
-- v12: value rupiah per tipe semua karyawan (Highest Retail Price di file), untuk value bulanan HP/IoT dan per seri.
alter table model_daily add column if not exists value numeric not null default 0;
alter table model_daily add column if not exists priced numeric not null default 0;
create or replace view v_model_daily as
  select m.* from model_daily m join uploads u on u.id = m.upload_id where u.status = 'aktif';

-- v11: riwayat Sell In per tanggal, area, toko dan tipe (HP), dari file Sell In. Satu file bisa berisi beberapa bulan.
create table if not exists sellin_lines (
  upload_id uuid not null references uploads(id) on delete cascade,
  day date not null,
  area_id uuid not null references areas(id) on delete cascade,
  store text not null,
  model text not null,
  qty numeric not null default 0,
  value numeric not null default 0
);
create index if not exists sellin_lines_day_idx on sellin_lines(day);
-- Untuk tiap tanggal dipakai upload terbaru yang mencakup tanggal itu (summary.sellin_from..sellin_to),
-- jadi file yang hanya berisi Desember tidak menghapus riwayat Oktober–November dari file sebelumnya.
create or replace view v_sellin as
  select l.* from sellin_lines l join uploads u on u.id = l.upload_id
  where u.status in ('aktif', 'diganti')
    and not exists (
      select 1 from uploads n
      where n.created_at > u.created_at and n.status in ('aktif', 'diganti') and n.summary ? 'sellin_from'
        and l.day between (n.summary->>'sellin_from')::date and (n.summary->>'sellin_to')::date);

create table if not exists schema_meta (id int primary key default 1, version int not null);
`;

/** Data awal: hanya dimasukkan saat tabel masih kosong. Nama karyawan tidak disimpan di repo. */
export const SEED_SQL = /* sql */ `
insert into settings (id) values (1) on conflict (id) do nothing;

insert into areas (name, sort)
select * from (values
  ('Pangkalanbun 1', 1), ('Pangkalanbun 2', 2), ('Lamandau', 3), ('Kasongan', 4), ('PKY 1', 5),
  ('PKY 2', 6), ('Puruk Cahu', 7), ('Muara Teweh', 8), ('Gunung Mas', 9), ('Sampit Kota 1', 10)
) v(name, sort) where not exists (select 1 from areas);

insert into aliases (text, area_id)
select v.alias, a.id from (values
  ('PKY1', 'PKY 1'), ('PALANGKARAYA 1', 'PKY 1'), ('PKY2', 'PKY 2'), ('PALANGKARAYA 2', 'PKY 2'),
  ('PANGKALAN BUN 1', 'Pangkalanbun 1'), ('PANGKALAN BUN 2', 'Pangkalanbun 2'), ('SAMPIT KOTA', 'Sampit Kota 1')
) as v(alias, area) join areas a on a.name = v.area
where not exists (select 1 from aliases)
on conflict (text) do nothing;

insert into kpis (code, name, unit, source, weight, sort)
select * from (values
  ('po_reno17', 'PO Reno17', 'unit', 'manual', 1, 1),
  ('sell_in', 'Sell In All Type', 'rupiah', 'manual', 1, 2),
  ('so_iot', 'Sell Out IoT', 'unit', 'so_iot', 1, 3),
  ('so_all', 'Sell Out All Type', 'unit', 'so_hp', 1, 4)
) v(code, name, unit, source, weight, sort) where not exists (select 1 from kpis);

insert into series (name, category, pattern, sort)
select * from (values
  ('A Series', 'HP', '^A\\d', 1),
  ('Reno Series', 'HP', '^Reno\\s?\\d', 2),
  ('Find Series', 'HP', '^Find ', 3),
  ('Pad Series', 'IoT', '^Pad', 4),
  ('Watch Series', 'IoT', '^(Watch|Band)', 5),
  ('Enco Series', 'IoT', '^Enco', 6)
) v(name, category, pattern, sort) where not exists (select 1 from series);

-- v13: target Januari 2027 dari tabel target Nikha (Sell Out All Type unit, Sell In rupiah).
-- Hanya mengisi yang masih kosong; angka yang sudah diubah admin di menu Target tidak ditimpa.
insert into targets (period, area_id, kpi_id, value)
select '2027-01', a.id, k.id, v.val from (values
  ('Gunung Mas', 'so_all', 215), ('Kasongan', 'so_all', 375), ('Lamandau', 'so_all', 370), ('Muara Teweh', 'so_all', 300),
  ('Pangkalanbun 1', 'so_all', 345), ('Pangkalanbun 2', 'so_all', 195), ('PKY 1', 'so_all', 485), ('PKY 2', 'so_all', 300),
  ('Puruk Cahu', 'so_all', 185), ('Sampit Kota 1', 'so_all', 530),
  ('Gunung Mas', 'sell_in', 800000000), ('Kasongan', 'sell_in', 1470000000), ('Lamandau', 'sell_in', 1350000000),
  ('Muara Teweh', 'sell_in', 1080000000), ('Pangkalanbun 1', 'sell_in', 1350000000), ('Pangkalanbun 2', 'sell_in', 700000000),
  ('PKY 1', 'sell_in', 1890000000), ('PKY 2', 'sell_in', 860000000), ('Puruk Cahu', 'sell_in', 750000000),
  ('Sampit Kota 1', 'sell_in', 1750000000)
) v(area, code, val)
join areas a on lower(a.name) = lower(v.area)
join kpis k on k.code = v.code
on conflict (period, area_id, kpi_id) do nothing;
`;
