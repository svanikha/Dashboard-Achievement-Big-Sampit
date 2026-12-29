'use client';
import { useState, type ReactNode } from 'react';

/**
 * Tampilkan N baris teratas dulu; tombol "Lihat semua" membuka sisanya.
 * Baris yang disembunyikan diberi className "xr" (helper xr() di lib/rows.ts).
 * Gambar PNG mengikuti apa yang sedang tampil.
 */
export function ShowAll({ total, limit = 10, children, what = 'baris' }: { total: number; limit?: number; children: ReactNode; what?: string }) {
  const [open, setOpen] = useState(false);
  const more = total > limit;
  return (
    <div className={more && !open ? 'clip' : ''}>
      {children}
      {more && (
        <div className="no-export no-print mt-3 flex justify-center">
          <button type="button" onClick={() => setOpen(!open)} className="rounded-full border-2 border-blue-line bg-white px-4 py-1.5 text-sm font-bold text-blue-dark hover:bg-tint">
            {open ? `Tampilkan ${limit} teratas saja` : `Lihat semua ${total} ${what}`}
          </button>
        </div>
      )}
    </div>
  );
}
