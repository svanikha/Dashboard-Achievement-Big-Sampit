'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

/** Memulai garis progres dari komponen lain (mis. pilihan periode yang memakai router.push). */
export const startProgress = () => window.dispatchEvent(new Event('bs:nav-start'));

/**
 * Garis progres tipis di atas layar selama pindah halaman, supaya setiap klik langsung terasa ditanggapi
 * walau data baru masih dimuat. Berhenti begitu alamat (path atau query) berubah.
 */
export function TopProgress() {
  const pathname = usePathname();
  const sp = useSearchParams();
  const [w, setW] = useState(0);
  const [visible, setVisible] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const start = () => {
      if (timer.current) clearInterval(timer.current);
      setVisible(true);
      setW(12);
      timer.current = setInterval(() => setW((x) => (x < 90 ? x + (90 - x) * 0.12 : x)), 180);
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest('a');
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.href === location.href) return;
      start();
    };
    document.addEventListener('click', onClick, true);
    window.addEventListener('bs:nav-start', start);
    return () => { document.removeEventListener('click', onClick, true); window.removeEventListener('bs:nav-start', start); };
  }, []);

  useEffect(() => {
    if (!timer.current) return;
    clearInterval(timer.current);
    timer.current = null;
    setW(100);
    const t = setTimeout(() => { setVisible(false); setW(0); }, 260);
    return () => clearTimeout(t);
  }, [pathname, sp]);

  return (
    <div aria-hidden="true" className="no-print pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px]">
      <div
        className="h-full rounded-r-full bg-blue shadow-[0_0_8px_#2F63D1] transition-[width,opacity] duration-200 ease-out"
        style={{ width: `${w}%`, opacity: visible ? 1 : 0 }}
      />
    </div>
  );
}
