# Dashboard Achievement KPI · OPPO Big Sampit

Web dashboard ranking achievement KPI per area/sales dan per trainer. Admin mengunggah file Excel mentah, dan semua angka, ranking, estimasi, serta perbandingan Day vs Day langsung ikut terbarui.

Dibangun dengan Next.js 16 (App Router, TypeScript, Tailwind), Postgres (Neon, lewat Vercel Storage), Recharts, dan SheetJS. Login admin dibuat di dalam aplikasi. Siap deploy ke Vercel dengan domain sendiri.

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

**REPORT HARIAN (Sell Out).** Satu baris per unit. Area = `Warehouse_Sales_Org_L9`, tanggal = `Verification_Time`, model = `CSC_Goods_Version`, kategori = `CSC_Category_L1` (mobile phone = HP; audio/tablet/wearables = IoT; Self-collected, aksesoris, third-party tidak dihitung). Sheet yang kolomnya dikenali dipilih otomatis.

**Unit yang tidak dihitung (kedua format):** scan `SYSTEM 24 HR AUTO SOLD` dan semua scan dengan posisi Sales Support (unit demo). Jumlahnya ditampilkan di pratinjau upload.

**Pre-order (Booking Order, PO Reno17).** Satu baris per booking. Area = `L9 Organization`, tanggal = `Booking Time`. Dihitung: `Booking Activity Name` yang memuat nama KPI tanpa "PO" (mis. KPI "PO Reno17" ↔ "(ID) PRE ORDER RENO17 SERIES"), status bukan Cancelled, bulan terbaru di file. KPI, periode, dan tanggal data terisi otomatis. Dicek dengan file 18 Des: 74 booking s/d 17 Des, sama dengan rekap.

**Rekap (PO Reno17, Sell In, KPI manual lain).** Satu sheet dengan baris header berisi `Region`/`Area`, kolom aktual (`Qty`, `Aktual`, `Nilai`, …), opsional `Sales` dan `Target`. Baris total (SAMPIT BIG) dilewati. Format file PO dan Sell In asli belum ada; begitu contohnya ada, parser khusus bisa ditambahkan.

## Setup (sekali saja)

1. **Vercel**: Import repo ini (Add New → Project).
2. **Database**: di proyek Vercel buka **Storage → Create Database → Neon (Postgres)**, region Singapore, paket Free, lalu **Connect** ke proyek ini. Vercel mengisi `DATABASE_URL` sendiri. Tidak perlu menjalankan SQL: semua tabel dan data awal (10 area, 4 KPI, 6 seri) dibuat otomatis saat web pertama dibuka.
3. **Environment Variables** (Settings → Environment Variables): `ADMIN_EMAIL` dan `ADMIN_PASSWORD` (password awal Admin Utama). Lalu **Redeploy**.
4. Buka `/admin`, login dengan email dan password tadi. Akun Admin Utama dibuat otomatis saat login pertama, lalu kamu diminta mengganti password.
5. Nama sales dan trainer: menu **Area & Sales → Isi cepat**, tempel baris `Area | Sales | Trainer` (daftar nama dikirim terpisah, tidak disimpan di repo supaya nama karyawan tidak ikut publik).
6. Tambahkan domain sendiri di Vercel → Settings → Domains.

**Lupa password Admin Utama:** isi `ADMIN_PASSWORD` baru dan `ADMIN_RESET=ya` di Environment Variables, Redeploy, login dengan pasangan itu (lalu ganti password), kemudian hapus `ADMIN_RESET` dan Redeploy lagi.

## Pengembangan

```bash
npm install
cp .env.example .env.local   # isi DATABASE_URL ke Postgres mana pun
npm run dev
npm test                     # unit test rumus dan parser
npm run lint
```

Skema ada di `src/lib/schema.ts` dan dijalankan otomatis oleh `ensureSchema()` (`src/lib/db.ts`). Untuk mengubah skema, naikkan `SCHEMA_VERSION` dan tulis SQL yang aman dijalankan ulang.

## Keamanan

- Database hanya diakses dari server; browser tidak pernah memegang kunci database.
- Password admin disimpan sebagai hash scrypt. Sesi login berupa cookie httpOnly (30 hari), di database hanya hash token yang disimpan.
- Semua halaman admin dan setiap aksi simpan memeriksa sesi dan status aktif admin. Admin nonaktif langsung keluar dari semua sesi.
- File Excel asli tidak disimpan; hanya ringkasan harian per area/seri/toko.
