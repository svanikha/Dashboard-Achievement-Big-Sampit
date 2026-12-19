'use client';
import { useState } from 'react';

/** Simpan bagian halaman sebagai gambar PNG (untuk dikirim ke grup WhatsApp). */
export function ExportButton({ target, filename }: { target: string; filename: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      className="no-export no-print inline-flex min-h-9 items-center gap-1.5 rounded-full border-2 border-blue-soft bg-white px-3 text-xs font-bold text-blue-dark hover:border-blue-line disabled:opacity-60"
      onClick={async () => {
        const el = document.getElementById(target);
        if (!el) return;
        setBusy(true);
        try {
          const { toPng } = await import('html-to-image');
          const url = await toPng(el, {
            pixelRatio: 2,
            backgroundColor: '#ffffff',
            filter: (n) => !(n instanceof HTMLElement && n.classList.contains('no-export')),
          });
          const a = document.createElement('a');
          a.href = url;
          a.download = `${filename}.png`;
          a.click();
        } catch {
          alert('Gagal membuat gambar. Coba lagi, atau pakai tombol Cetak / PDF.');
        } finally {
          setBusy(false);
        }
      }}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M12 3v12m0 0l-5-5m5 5l5-5M4 21h16" /></svg>
      {busy ? 'Menyimpan…' : 'PNG'}
    </button>
  );
}

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="no-print inline-flex h-11 items-center rounded-full border-2 border-blue-line bg-white px-[18px] text-[13px] font-bold text-blue-dark">
      Cetak / PDF
    </button>
  );
}
