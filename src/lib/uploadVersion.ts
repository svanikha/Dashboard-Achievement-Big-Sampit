/**
 * Versi cara membaca file di halaman Upload (parser berjalan di browser).
 * Naikkan setiap kali cara hitung di lib/parse.ts berubah: server menolak simpan dari tab lama
 * yang masih memuat parser sebelumnya, supaya angka tidak tersimpan dengan cara hitung lama.
 */
export const UPLOAD_PARSER = 11;
export const OLD_UPLOAD_PAGE = 'Halaman Upload masih versi lama. Tekan Ctrl+F5 (atau tutup lalu buka lagi halaman Upload), lalu upload ulang file. Data lama tidak berubah.';
