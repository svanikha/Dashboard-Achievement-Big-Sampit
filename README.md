# Dashboard Achievement KPI · OPPO Big Sampit

Web dashboard ranking achievement KPI per area/sales dan per trainer. Admin mengunggah file Excel mentah, dan semua angka, ranking, estimasi, serta perbandingan Day vs Day langsung ikut terbarui.

Dibangun dengan Next.js 16 (App Router, TypeScript, Tailwind), Supabase (Postgres, Auth, Storage), Recharts, dan SheetJS. Siap deploy ke Vercel dengan domain sendiri.

## Halaman

| Halaman | Isi | Akses |
| --- | --- | --- |
| `/` | Kartu per KPI, Sales Ranking, Trainer Ranking, Overall Ranking, Time Gone, Est. Ach, export PNG / cetak PDF | Publik |
| `/trainer/[id]` | KPI trainer, tabel per area, kontribusi area ke target trainer | Publik |
| `/area` | Pilih trainer lalu area; kartu KPI, grafik HP & IoT harian/mingguan, kontribusi seri, per tipe, Day vs Day, toko yang turun | Publik |
| `/bulanan` | Tren HP & IoT per bulan, bandingkan dua bulan apa pun dengan detail yang sama seperti `/area` | Publik |
| `/admin/upload` | Upload Verification Data (otomatis dipecah per bulan) atau file rekap (PO / Sell In), pratinjau, peta nama area, riwayat + batalkan | Admin |
| `/admin/targets` | Grid target area × KPI per bulan, salin dari bulan lalu, import Excel, target trainer otomatis | Admin |
| `/admin/master` | Area, sales, trainer, penugasan per bulan, alias nama area | Admin |
| `/admin/kpi` | KPI (nama, satuan, sumber, bobot, urutan, aktif) dan pola seri produk | Admin |
| `/admin/settings` | Time Gone otomatis/manual, hari kalender/kerja, batas skor, sembunyikan Non-Trainer, kata aksesoris | Admin |
| `/admin/users` | Kelola Admin: tambah, reset password, nonaktifkan, hapus, catatan aktivitas | Admin Utama |

## Rumus

- Time Gone = tanggal data terakhir ÷ jumlah hari bulan itu (atau hari kerja Senin–Sabtu, atau angka manual).
- Ach = aktual ÷ target. Target 0/kosong tidak diranking ("Target belum diisi").
- Est. Aktual = aktual ÷ Time Gone; Est. Ach = Ach ÷ Time Gone.
- Trainer dan total SAMPIT BIG = jumlah aktual ÷ jumlah target area (bukan rata-rata persen).
- Skor overall = Σ(bobot × min(Ach, batas)) ÷ Σ bobot, batas default 150%.
- Ranking: Ach tertinggi, seri → aktual terbesar → nama A–Z.
- Day vs Day: tanggal 1..N bulan ini vs 1..N bulan pembanding, N = tanggal data terakhir (maks. jumlah hari bulan pembanding). Minggu: 1–7, 8–14, 15–21, 22–28, 29–akhir.

Semua rumus ada di `src/lib/calc.ts` dan dites di `src/lib/calc.test.ts` dengan angka rekap 17 Desember 2026 (total 3.780/1.606 = 42%, trainer 45,1% / 41,3% / 41,6%, Est. Aktual 2.929, Est. Ach 77%).

## Format file

**Verification Data (Sell Out).** Header di baris 1, baris "Total" dilewati. Area = `Sales Region`, tanggal = `Verification Time`, unit = `Qty`, seri dari `Marketing Name` (pola bisa diubah di menu KPI & Seri): A/Reno/Find = HP, Pad/Watch/Band/Enco = IoT, lainnya (aksesoris, paper bag) tidak dihitung tetapi ditampilkan ke admin. Toko = `Store Name` tanpa awalan `ID-` dan kode `XXX-XXX-`. Sell Out All Type = HP saja; Sell Out IoT = IoT. Parser sudah dicek dengan file 18 Des 2026: HP 1.638, IoT 113, aksesoris 150.

File diparsing di browser admin, lalu hanya ringkasan per hari/area/seri/toko yang dikirim ke database, jadi file besar (histori Jan–Nov) tidak terkena batas ukuran upload server.

**Rekap (PO Reno17, Sell In, KPI manual lain).** Satu sheet dengan baris header berisi `Region`/`Area`, kolom aktual (`Qty`, `Aktual`, `Nilai`, …), opsional `Sales` dan `Target`. Baris total (SAMPIT BIG) dilewati. Format file PO dan Sell In asli belum ada; begitu contohnya ada, parser khusus bisa ditambahkan.

## Setup (sekali saja)

1. **Supabase**: buat proyek (region Singapore). Buka **SQL Editor → New query**, tempel seluruh isi `supabase/schema.sql`, klik **Run**. Ini membuat semua tabel, keamanan (RLS), bucket file, dan data awal (10 area, 4 KPI, 6 seri). Lalu jalankan juga `seed-nama.sql` (dikirim terpisah, tidak disimpan di repo supaya nama karyawan tidak ikut publik) untuk mengisi nama sales, trainer, dan penugasan area. Tanpa file itu, nama bisa diisi dari menu **Area & Sales**.
2. **Vercel**: Import repo ini, isi Environment Variables sesuai `.env.example`, lalu Deploy.
3. Buka `/admin`, login dengan `ADMIN_EMAIL` dan `ADMIN_PASSWORD`. Akun Admin Utama dibuat otomatis saat login pertama, lalu kamu diminta mengganti password.
4. Tambahkan domain sendiri di Vercel → Settings → Domains.

## Pengembangan

```bash
npm install
cp .env.example .env.local   # isi nilainya
npm run dev
npm test                     # unit test rumus dan parser
npm run lint
```

Supabase lokal: `npx supabase start`, lalu jalankan `supabase/schema.sql` ke database lokal dengan `psql`.

## Keamanan

- Row Level Security aktif di semua tabel: pengunjung hanya bisa membaca; hanya admin aktif yang bisa menulis.
- Tabel admin (`profiles`, `admin_audit`) tidak bisa dibaca publik dan hanya diubah dari server dengan service role key.
- Admin nonaktif diblokir di Supabase Auth dan ditolak di setiap halaman admin.
- Service role key hanya dipakai di server (`src/lib/supabase/admin.ts`), tidak pernah dikirim ke browser.
