import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // File Sell In beberapa bulan dikirim sebagai riwayat per toko & tipe; batas bawaan 1 MB terlalu kecil.
  experimental: { serverActions: { bodySizeLimit: '8mb' } },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
