import { signOutViewer } from '@/app/masuk/actions';
import { currentViewer } from '@/lib/viewer';

/** Nama sales/trainer yang sedang login + tombol keluar (hanya tampil kalau login viewer aktif). */
export async function ViewerChip() {
  const v = await currentViewer().catch(() => null);
  if (!v || v.open || !v.name || v.name === 'admin') return null;
  return (
    <form action={signOutViewer} className="flex items-center gap-2 rounded-full border-2 border-blue-line bg-white py-1 pl-3.5 pr-1 text-xs font-bold text-blue-dark">
      <span className="max-w-[160px] truncate">{v.name}</span>
      <button className="rounded-full bg-tint px-3 py-1.5 text-xs font-bold text-brown">Keluar</button>
    </form>
  );
}
