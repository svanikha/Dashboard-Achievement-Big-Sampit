'use client';
import { useLinkStatus } from 'next/link';

/** Titik berputar kecil di dalam tautan yang sedang dimuat. Dipasang sebagai anak <Link>. */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return pending ? <span aria-hidden="true" className="ml-2 inline-block size-3 animate-spin rounded-full border-2 border-current border-r-transparent" /> : null;
}
