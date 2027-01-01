'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Panel, PanelTitle } from '@/components/ui';
import { abortUpload, addAlias as addAliasAction, appendDailyRows, appendPromoterDays, appendModelDays, beginVerificationUpload, finishVerificationUpload, rollbackUpload, saveRekap as saveRekapAction } from '../actions';
import { UPLOAD_PARSER } from '@/lib/uploadVersion';
import { isKnownHeaders, isPreorder, isSellIn, isVerificationHeaders, parsePreorder, parseSellIn, preorderKey, parseRekap, parseVerification, type PreorderResult, type SellInResult, type AliasRef, type AreaRef, type RekapResult, type SeriesRule, type VerificationResult } from '@/lib/parse';
import { fmtDateTime, fmtValue, monthName, monthShortYear, nf } from '@/lib/format';
import { daysInMonth } from '@/lib/calc';

type Kpi = { id: string; name: string; unit: string; source: string };
type Upload = { id: string; kind: string; period: string; kpi_id: string | null; file_name: string | null; row_count: number; as_of_day: number | null; summary: Record<string, unknown>; status: string; created_by_name: string | null; created_at: string };
type Props = {
  me: { id: string; name: string };
  areas: AreaRef[];
  aliases: AliasRef[];
  series: SeriesRule[];
  excludePattern: string;
  kpis: Kpi[];
  allKpis: Kpi[];
  uploads: Upload[];
  monthStatus: Record<string, number>;
  today: { period: string; day: number };
};

type Loaded = { file: File; rows: Record<string, unknown>[]; matrix: unknown[][]; headers: string[] };

const btn = 'min-h-11 rounded-full px-5 text-sm font-bold disabled:opacity-50';

async function readFile(file: File): Promise<Loaded> {
  const XLSX = await import('xlsx');
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array', cellDates: false });
  // File mentah sering berisi beberapa sheet (pivot, detail): pakai sheet pertama yang kolomnya dikenali.
  const headerOf = (name: string) => {
    const sh = wb.Sheets[name];
    if (!sh?.['!ref']) return [];
    const r = XLSX.utils.decode_range(sh['!ref']);
    const out: string[] = [];
    for (let c = r.s.c; c <= r.e.c; c++) out.push(String(sh[XLSX.utils.encode_cell({ r: r.s.r, c })]?.v ?? ''));
    return out;
  };
  const name = wb.SheetNames.find((n) => isKnownHeaders(headerOf(n))) ?? wb.SheetNames[0];
  const ws = wb.Sheets[name];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '', raw: true });
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '', raw: true });
  return { file, rows, matrix, headers: (matrix[0] ?? []).map((h) => String(h)) };
}

export function UploadClient(props: Props) {
  const router = useRouter();
  const [aliases, setAliases] = useState(props.aliases);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);

  const last12 = useMemo(() => {
    const out: string[] = [];
    const [y, m] = props.today.period.split('-').map(Number);
    for (let i = 0; i < 12; i++) { const d = new Date(y, m - 1 - i, 1); out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`); }
    return out.reverse();
  }, [props.today.period]);

  async function addAlias(text: string, areaId: string) {
    const r = await addAliasAction(text, areaId);
    if (r.error) { setMsg({ error: `Gagal menyimpan alias: ${r.error}` }); return; }
    setAliases((a) => [...a.filter((x) => x.text.toUpperCase() !== text.trim().toUpperCase()), { text: text.trim().toUpperCase(), area_id: areaId }]);
  }

  async function rollback(u: Upload) {
    if (!confirm(`Batalkan upload "${u.file_name ?? u.kind}" untuk ${monthName(u.period)}? Data dari upload ini akan dihapus dari dashboard.`)) return;
    const r = await rollbackUpload(u.id);
    if (r.error) setMsg({ error: `Gagal membatalkan: ${r.error}` });
    else { setMsg({ ok: 'Upload dibatalkan. Dashboard sudah diperbarui.' }); router.refresh(); }
  }

  const kpiName = (id: string | null) => props.allKpis.find((k) => k.id === id)?.name ?? '';

  return (
    <div className="flex flex-col gap-6">
      {msg && (
        <p role="status" className={`m-0 rounded-2xl px-4 py-3 text-sm font-semibold ${msg.error ? 'bg-brown-tint text-brown' : 'bg-tint text-blue-dark'}`}>
          {msg.error ?? msg.ok}
        </p>
      )}

      <Panel>
        <PanelTitle title="Upload Excel" right={<span className="text-sm text-muted">.xlsx / .xls / .csv</span>} />
        <Uploader {...props} aliases={aliases} onAlias={addAlias} onDone={(t) => { setMsg({ ok: t }); router.refresh(); }} onError={(t) => setMsg({ error: t })} />
      </Panel>

      <Panel>
        <PanelTitle title="Data bulan sebelumnya" right={<span className="text-sm text-muted">sumber perbandingan Day vs Day</span>} />
        <p className="mt-0 text-sm text-ink2">Upload Verification Data bulan lalu (misalnya November) di kotak <b>Upload Excel</b> di atas. Satu file boleh berisi banyak bulan: otomatis dipecah per bulan berdasarkan Verification Time. Status 12 bulan terakhir:</p>
        <div className="flex flex-wrap gap-2">
          {last12.map((p) => {
            const d = props.monthStatus[p];
            return (
              <div key={p} className={`flex min-w-[96px] flex-col rounded-2xl border-2 px-3 py-2 text-xs ${d ? 'border-blue-line bg-white' : 'border-dashed border-line2 bg-tint'}`}>
                <span className="font-extrabold text-blue-dark">{monthShortYear(p)}</span>
                <span className={d ? 'text-ink2' : 'text-muted'}>{d ? `Ada · s/d tgl ${d}${d >= daysInMonth(p) ? ' (lengkap)' : ''}` : 'Belum ada'}</span>
              </div>
            );
          })}
        </div>
      </Panel>

      <Panel>
        <PanelTitle title="Riwayat upload" />
        {props.uploads.length === 0 ? <p className="m-0 text-sm text-muted">Belum ada upload.</p> : (
          <div className="overflow-x-auto">
            <table className="t compact min-w-[860px]">
              <thead><tr><th className="text-left">Waktu</th><th className="text-left">Periode</th><th className="text-left">Jenis</th><th className="text-left">File</th><th className="num">Baris</th><th className="text-left">Ringkasan</th><th className="text-left">Oleh</th><th /></tr></thead>
              <tbody>
                {props.uploads.map((u) => (
                  <tr key={u.id} className={u.status === 'diganti' ? 'opacity-55' : ''}>
                    <td>{fmtDateTime(u.created_at)}</td>
                    <td>{monthShortYear(u.period)}</td>
                    <td>{u.kind === 'verification' ? 'Verification Data' : `Rekap ${kpiName(u.kpi_id)}`}</td>
                    <td className="max-w-[220px] truncate" title={u.file_name ?? ''}>{u.file_name}</td>
                    <td className="num">{nf(u.row_count)}</td>
                    <td className="text-xs">{u.kind === 'verification' ? `HP ${nf(Number(u.summary.hp ?? 0))} · IoT ${nf(Number(u.summary.iot ?? 0))} · s/d tgl ${u.as_of_day ?? '–'}` : `${nf(Number(u.summary.areas ?? 0))} area · s/d tgl ${u.as_of_day ?? '–'}`}{u.status === 'diganti' && ' · diganti upload baru'}</td>
                    <td>{u.created_by_name}</td>
                    <td className="text-right">{u.status === 'aktif' && <button onClick={() => rollback(u)} className="rounded-full border border-brown px-3 py-1 text-xs font-bold text-brown">Batalkan</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}

function Uploader(p: Props & { onAlias: (t: string, a: string) => Promise<void>; onDone: (t: string) => void; onError: (t: string) => void }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [kind, setKind] = useState<'verification' | 'rekap'>('verification');
  const [mode, setMode] = useState<'replace' | 'append'>('replace');
  const [kpiId, setKpiId] = useState(p.kpis[0]?.id ?? '');
  const [period, setPeriod] = useState(p.today.period);
  const [asOf, setAsOf] = useState(Math.max(1, p.today.day - 1));
  const [saveTargets, setSaveTargets] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [showAcc, setShowAcc] = useState(false);

  async function onFile(f: File | undefined) {
    if (!f) return;
    setBusy('Membaca file…');
    try {
      const l = await readFile(f);
      setLoaded(l);
      const isVer = isVerificationHeaders(l.headers);
      setKind(isVer ? 'verification' : 'rekap');
      if (isPreorder(l.headers)) {
        // Pilih KPI yang namanya cocok dengan aktivitas booking terbanyak, lalu isi periode & tanggal dari file.
        const best = p.kpis
          .map((k) => ({ k, r: parsePreorder(l.rows, { areas: p.areas, aliases: p.aliases, kpiName: k.name }) }))
          .filter((x) => preorderKey(x.k.name) && x.r.counted > 0)
          .sort((a, b) => b.r.counted - a.r.counted)[0];
        if (best) { setKpiId(best.k.id); setPeriod(best.r.period); setAsOf(best.r.lastDay); setSaveTargets(false); }
      }
      if (isSellIn(l.headers)) {
        // KPI Sell In (nilai rupiah), lalu periode & tanggal dari file.
        const k = p.kpis.find((x) => /sell\s*in/i.test(x.name)) ?? p.kpis.find((x) => x.unit === 'rupiah');
        const r = parseSellIn(l.rows, { areas: p.areas, aliases: p.aliases, series: p.series, excludePattern: p.excludePattern });
        if (k) setKpiId(k.id);
        if (r.period) { setPeriod(r.period); setAsOf(r.lastDay); }
        setSaveTargets(false);
      }
    } catch (e) {
      p.onError(`File tidak bisa dibaca: ${(e as Error).message}`);
    } finally { setBusy(null); }
  }

  const ver: VerificationResult | null = useMemo(() => {
    if (!loaded || kind !== 'verification') return null;
    return parseVerification(loaded.rows, { areas: p.areas, aliases: p.aliases, series: p.series, excludePattern: p.excludePattern });
  }, [loaded, kind, p.areas, p.aliases, p.series, p.excludePattern]);

  const pre = !!loaded && kind === 'rekap' && isPreorder(loaded.headers);
  const si = !!loaded && kind === 'rekap' && isSellIn(loaded.headers);
  const rek: { r?: RekapResult | PreorderResult | SellInResult; error?: string } | null = useMemo(() => {
    if (!loaded || kind !== 'rekap') return null;
    if (isSellIn(loaded.headers)) {
      const r = parseSellIn(loaded.rows, { areas: p.areas, aliases: p.aliases, series: p.series, excludePattern: p.excludePattern });
      return r.units > 0 ? { r } : { error: 'Tidak ada unit HP yang terbaca di file Sell In ini.' };
    }
    if (isPreorder(loaded.headers)) {
      const k = p.kpis.find((x) => x.id === kpiId);
      const r = parsePreorder(loaded.rows, { areas: p.areas, aliases: p.aliases, kpiName: k?.name ?? '' });
      return r.counted > 0 ? { r } : { error: `Tidak ada booking yang cocok dengan KPI "${k?.name ?? '-'}". Pilih KPI pre-order yang sesuai (nama KPI harus memuat nama aktivitas, mis. PO Reno17).` };
    }
    try { return { r: parseRekap(loaded.matrix, { areas: p.areas, aliases: p.aliases }) }; } catch (e) { return { error: (e as Error).message }; }
  }, [loaded, kind, kpiId, p.kpis, p.areas, p.aliases, p.series, p.excludePattern]);

  const unknown = ver ? Object.keys(ver.unknownAreas) : rek?.r?.unknownAreas ?? [];
  const months = ver ? Object.values(ver.months).sort((a, b) => a.period.localeCompare(b.period)) : [];

  async function saveVerification() {
    if (!loaded || !ver || months.length === 0) return;
    setBusy('Menyiapkan…');
    const begin = await beginVerificationUpload({
      parser: UPLOAD_PARSER,
      fileName: loaded.file.name, mode,
      months: months.map((m) => ({
        period: m.period, lastDay: m.lastDay, hp: m.hp, iot: m.iot, rowCount: m.rows.length,
        promoters: Object.entries(m.promoters).flatMap(([area_id, list]) => list.map((x) => ({ area_id, name: x.name, units: x.units, iot: x.iot, series: x.series, store: x.store }))),
      })),
    });
    if (begin.error || !begin.ids) { setBusy(null); return p.onError(`Gagal menyimpan: ${begin.error}`); }
    const ids = Object.values(begin.ids);
    try {
      for (const m of months) {
        const id = begin.ids[m.period];
        for (let i = 0; i < m.rows.length; i += 2000) {
          setBusy(`Menyimpan ${monthName(m.period)}… ${Math.min(100, Math.round(((i + 2000) / m.rows.length) * 100))}%`);
          const r = await appendDailyRows(id, m.rows.slice(i, i + 2000));
          if (r.error) throw new Error(r.error);
        }
        for (let i = 0; i < m.promoterDays.length; i += 2000) {
          setBusy(`Menyimpan detail promoter ${monthName(m.period)}… ${Math.min(100, Math.round(((i + 2000) / m.promoterDays.length) * 100))}%`);
          const r = await appendPromoterDays(id, m.promoterDays.slice(i, i + 2000));
          if (r.error) throw new Error(r.error);
        }
        for (let i = 0; i < m.modelDays.length; i += 2000) {
          setBusy(`Menyimpan penjualan per tipe ${monthName(m.period)}… ${Math.min(100, Math.round(((i + 2000) / m.modelDays.length) * 100))}%`);
          const r = await appendModelDays(id, m.modelDays.slice(i, i + 2000));
          if (r.error) throw new Error(r.error);
        }
      }
      const fin = await finishVerificationUpload(ids, mode);
      if (fin.error) throw new Error(fin.error);
    } catch (e) {
      await abortUpload(ids);
      setBusy(null);
      return p.onError(`Gagal menyimpan, data lama tidak berubah: ${(e as Error).message}`);
    }
    setLoaded(null); setBusy(null);
    p.onDone(`Tersimpan: ${months.map((m) => `${monthName(m.period)} (HP ${nf(m.hp)}, IoT ${nf(m.iot)})`).join(', ')}. Dashboard sudah diperbarui.`);
  }

  async function saveRekap() {
    const r = rek?.r;
    if (!loaded || !r || !kpiId) return;
    setBusy('Menyimpan…');
    const res = await saveRekapAction({
      parser: UPLOAD_PARSER,
      period, kpiId, fileName: loaded.file.name, asOf, mode, saveTargets,
      rows: r.rows.filter((x) => x.area_id).map((x) => ({ area_id: x.area_id!, actual: x.actual, target: x.target })),
      people: 'people' in r ? r.people : undefined,
      sellIn: 'lines' in r && r.from ? { from: r.from, to: r.to, lines: r.lines } : undefined,
    });
    setBusy(null);
    if (res.error) return p.onError(`Gagal menyimpan: ${res.error}`);
    setLoaded(null);
    p.onDone(`Tersimpan: ${p.kpis.find((k) => k.id === kpiId)?.name} ${monthName(period)}. ${res.ok}`);
  }

  const canSave = !busy && loaded && (kind === 'verification' ? months.length > 0 : !!rek?.r && rek.r.rows.some((x) => x.area_id) && !!kpiId);

  return (
    <div className="flex flex-col gap-4">
      <label
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); onFile(e.dataTransfer.files[0]); }}
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[22px] border-2 border-dashed px-4 py-10 text-center ${drag ? 'border-blue bg-tint' : 'border-blue-soft bg-white'}`}
      >
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#C9780A" strokeWidth="2" aria-hidden="true"><path d="M12 16V4m0 0l-5 5m5-5l5 5M4 20h16" /></svg>
        <span className="text-base font-extrabold text-blue-dark">{loaded ? loaded.file.name : 'Tarik file ke sini, atau klik untuk memilih'}</span>
        <span className="text-xs text-muted">Verification Data atau REPORT HARIAN (Sell Out) terbaca otomatis. File pre-order (Booking Order), Sales order IMEI (Sell In), dan rekap PO / Sell In (kolom Region, Sales, Target, Qty / Nilai) juga bisa.</span>
        <input type="file" accept=".xlsx,.xls,.csv" className="sr-only" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
      </label>

      {busy && <p className="m-0 text-sm font-semibold text-blue-dark">{busy}</p>}

      {loaded && (
        <>
          <div className="flex flex-wrap items-end gap-4">
            <label className="flex flex-col gap-1 text-[13px] font-bold text-blue-dark">Jenis file
              <select className="input" value={kind} onChange={(e) => setKind(e.target.value as 'verification' | 'rekap')}>
                <option value="verification">Verification Data (Sell Out All Type + IoT)</option>
                <option value="rekap">Rekap: Region, Sales, Target, Qty (PO / Sell In / lainnya)</option>
              </select>
            </label>
            {kind === 'rekap' && (
              <>
                <label className="flex flex-col gap-1 text-[13px] font-bold text-blue-dark">KPI
                  <select className="input" value={kpiId} onChange={(e) => setKpiId(e.target.value)}>
                    {p.kpis.length === 0 && <option value="">Tidak ada KPI manual</option>}
                    {p.kpis.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-[13px] font-bold text-blue-dark">Periode
                  <input type="month" className="input" value={period} onChange={(e) => setPeriod(e.target.value)} />
                </label>
                <label className="flex flex-col gap-1 text-[13px] font-bold text-blue-dark">Data s/d tanggal
                  <input type="number" min={1} max={31} className="input w-24" value={asOf} onChange={(e) => setAsOf(Number(e.target.value))} />
                </label>
                <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={saveTargets} onChange={(e) => setSaveTargets(e.target.checked)} /> Simpan kolom Target juga</label>
              </>
            )}
            <fieldset className="flex flex-col gap-1 border-0 p-0 text-[13px]">
              <legend className="mb-1 font-bold text-blue-dark">Cara simpan</legend>
              <label className="flex items-center gap-2"><input type="radio" checked={mode === 'replace'} onChange={() => setMode('replace')} /> Ganti data bulan itu (file kumulatif)</label>
              <label className="flex items-center gap-2"><input type="radio" checked={mode === 'append'} onChange={() => setMode('append')} /> Tambahkan (file harian)</label>
            </fieldset>
          </div>

          {unknown.length > 0 && (
            <div className="rounded-2xl border-2 border-brown/40 bg-brown-tint p-4">
              <p className="mt-0 text-sm font-bold text-brown">{unknown.length} nama area di file belum dikenal. Pilih area yang dimaksud, nanti diingat untuk upload berikutnya:</p>
              <div className="flex flex-col gap-2">
                {unknown.map((u) => (
                  <label key={u} className="flex flex-wrap items-center gap-3 text-sm">
                    <b className="min-w-[160px]">{u}</b>{ver && <span className="text-xs text-muted">{nf(ver.unknownAreas[u])} unit</span>}
                    <select className="input" defaultValue="" onChange={(e) => e.target.value && p.onAlias(u, e.target.value)}>
                      <option value="">Pilih area…</option>
                      {p.areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </label>
                ))}
              </div>
              <p className="mb-0 mt-2 text-xs text-muted">Baris dengan area yang belum dipetakan tidak ikut disimpan. Nama area baru bisa ditambahkan di menu Area & Sales.</p>
            </div>
          )}

          {ver && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-3">
                {months.map((m) => (
                  <div key={m.period} className="rounded-2xl border-2 border-blue-soft bg-white px-4 py-3 text-sm">
                    <div className="font-extrabold text-blue-dark">{monthName(m.period)}</div>
                    <div>HP <b>{nf(m.hp)}</b> · IoT <b>{nf(m.iot)}</b> · s/d tgl <b>{m.lastDay}</b></div>
                    {p.monthStatus[m.period] && <div className="text-xs text-brown">Sudah ada data bulan ini (s/d tgl {p.monthStatus[m.period]}){mode === 'replace' ? ', akan diganti' : ', akan ditambah'}</div>}
                  </div>
                ))}
                {months.length === 0 && <p className="m-0 text-sm text-brown">Tidak ada baris HP/IoT yang terbaca. Pastikan ini file Verification Data atau REPORT HARIAN.</p>}
              </div>
              <p className="m-0 text-xs text-muted">
                {nf(loaded.rows.length)} baris terbaca · {nf(ver.used)} unit HP/IoT dihitung · {nf(ver.notCountedQty)} unit aksesoris / model lain tidak dihitung
                {ver.skipped > 0 && ` · ${nf(ver.skipped)} baris tanpa area/tanggal dilewati`}.{' '}
                <button className="font-bold text-blue-dark underline" onClick={() => setShowAcc((v) => !v)}>{showAcc ? 'Sembunyikan' : 'Lihat'} daftar model tidak dihitung</button>
              </p>
              {showAcc && (
                <div className="max-h-60 overflow-auto rounded-xl border border-line2 bg-tint p-3 text-xs">
                  {Object.entries(ver.notCounted).sort((a, b) => b[1] - a[1]).map(([k, v]) => <div key={k}>{k} · {nf(v)}</div>)}
                  <p className="mb-0 mt-2 text-muted">Ada model HP/IoT baru yang masuk sini? Tambahkan polanya di menu KPI & Seri.</p>
                </div>
              )}
              {Object.keys(ver.excluded).length > 0 && (
                <p className="m-0 text-xs text-brown">Tidak dihitung: {Object.entries(ver.excluded).map(([k, v]) => `${k} ${nf(v)} unit`).join(' · ')}.</p>
              )}
              {Object.keys(ver.execs).length > 0 && (
                <p className="m-0 text-xs text-muted">Sales Executive di file: {Object.entries(ver.execs).map(([aid, names]) => `${p.areas.find((a) => a.id === aid)?.name}: ${Object.keys(names).join(', ')}`).join(' · ')}</p>
              )}
            </div>
          )}

          {rek?.error && <p className="m-0 rounded-xl bg-brown-tint px-3 py-2 text-sm font-semibold text-brown">{rek.error}</p>}
          {rek?.r && (
            <div className="overflow-x-auto">
              {pre && 'counted' in rek.r && (
                <p className="mt-0 text-sm">File pre-order: <b>{nf(rek.r.counted)} booking</b> {monthName(rek.r.period)} s/d tgl {rek.r.lastDay} dihitung, <b>{nf(rek.r.picked)} sudah diambil (pickup)</b>, {nf(rek.r.counted - rek.r.picked)} belum diambil
                  {rek.r.cancelled > 0 && <> · {nf(rek.r.cancelled)} dibatalkan tidak dihitung</>}
                  {rek.r.otherMonths > 0 && <> · {nf(rek.r.otherMonths)} booking bulan lain dilewati</>}
                  {Object.keys(rek.r.otherItems).length > 0 && <> · barang selain HP tidak dihitung: {Object.entries(rek.r.otherItems).map(([a, n]) => `${a} (${n})`).join(', ')}</>}
                  {Object.keys(rek.r.otherActivities).length > 0 && <> · pre-order lain dipisah, tidak dihitung: {Object.entries(rek.r.otherActivities).map(([a, n]) => `${a} (${n})`).join(', ')}</>}.
                </p>
              )}
              {si && 'excluded' in rek.r && (
                <p className="mt-0 text-sm">File Sell In: <b>{nf(rek.r.units)} unit HP</b> senilai <b>{fmtValue(rek.r.value, 'rupiah')}</b> · {monthName(rek.r.period)} s/d tgl {rek.r.lastDay} dihitung
                  {Object.entries(rek.r.excluded).map(([k, v]) => <span key={k}> · {k}: {nf(v.units)} unit ({fmtValue(v.value, 'rupiah')}) tidak dihitung</span>)}
                  {rek.r.otherMonths > 0 && <> · baris bulan lain tidak masuk KPI bulan ini, tetapi disimpan untuk riwayat</>}.
                  {rek.r.from && <> Riwayat Sell In {rek.r.from.split('-').reverse().join('/')} – {rek.r.to.split('-').reverse().join('/')} ({nf(rek.r.lines.length)} baris toko × tipe × tanggal) ikut tersimpan.</>}
                </p>
              )}
              <p className="mt-0 text-xs text-muted">Header di baris {rek.r.headerRow} · kolom aktual: <b>{rek.r.actualColumn}</b>{rek.r.targetColumn && <> · kolom target: <b>{rek.r.targetColumn}</b></>}</p>
              <table className="t compact min-w-[560px]">
                <thead><tr><th className="text-left">Region di file</th><th className="text-left">Area</th><th className="text-left">Sales</th><th className="num">Target</th><th className="num">Aktual</th></tr></thead>
                <tbody>
                  {rek.r.rows.slice(0, 30).map((x, i) => (
                    <tr key={i}><td>{x.region}</td><td className={x.area_id ? '' : 'font-bold text-brown'}>{p.areas.find((a) => a.id === x.area_id)?.name ?? 'belum dikenal'}</td><td>{x.sales}</td><td className="num">{x.target == null ? '–' : fmtValue(x.target, p.kpis.find((k) => k.id === kpiId)?.unit ?? 'unit')}</td><td className="num">{fmtValue(x.actual, p.kpis.find((k) => k.id === kpiId)?.unit ?? 'unit')}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <details className="text-sm">
            <summary className="cursor-pointer font-bold text-blue-dark">Pratinjau 20 baris pertama file</summary>
            <div className="mt-2 max-h-80 overflow-auto rounded-xl border border-line2">
              <table className="t compact">
                <tbody>
                  {loaded.matrix.slice(0, 21).map((r, i) => (
                    <tr key={i}>{(r as unknown[]).slice(0, 21).map((c, j) => i === 0 ? <th key={j} className="text-left">{String(c)}</th> : <td key={j} className="whitespace-nowrap">{String(c)}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>

          <div className="flex flex-wrap gap-3">
            <button disabled={!canSave} onClick={kind === 'verification' ? saveVerification : saveRekap} className={`${btn} bg-blue text-white`}>Simpan & perbarui dashboard</button>
            <button disabled={!!busy} onClick={() => setLoaded(null)} className={`${btn} border-2 border-blue-line bg-white text-blue-dark`}>Batal</button>
          </div>
        </>
      )}
    </div>
  );
}
