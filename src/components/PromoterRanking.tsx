import Link from 'next/link';
import { ExportButton } from '@/components/ExportButton';
import { Info, Panel, PanelTitle } from '@/components/ui';
import { ShowAll } from '@/components/ShowAll';
import { xr } from '@/lib/rows';
import type { PromoterList } from '@/lib/data';
import { estActual } from '@/lib/calc';
import { fmtValue, nf, pct } from '@/lib/format';

/** Ranking promoter (PC) di area terpilih: unit HP dan IoT per seri, diurutkan dari HP terbanyak. */
export function PromoterRanking({ data, areaNames, showArea, period, timeGone }: { data: PromoterList; areaNames: Record<string, string>; showArea: boolean; period: string; timeGone: number }) {
  const est = (n: number) => Math.round(estActual(n, timeGone));
  const used = (cat: 'HP' | 'IoT') => data.series.filter((s) => s.category === cat && data.rows.some((r) => r.series[s.name]));
  const hp = used('HP');
  const iot = used('IoT');
  const short = (n: string) => n.replace(/\s*Series$/i, '');
  const tot = (f: (r: PromoterList['rows'][number]) => number) => data.rows.reduce((s, r) => s + f(r), 0);
  const v = (n: number) => (n ? nf(n) : <span className="text-muted">–</span>);
  const rp = (n: number) => fmtValue(n, 'rupiah');
  const estV = (n: number) => Math.round(estActual(n, timeGone));
  const val = data.hasPrices;
  return (
    <Panel id="promoter-ranking">
      <PanelTitle title="Ranking Promoter (PC)" right={<span className="flex items-center gap-3"><span className="text-sm font-semibold text-brown">{data.rows.length} promoter · urut unit HP</span><ExportButton target="promoter-ranking" filename={`ranking-promoter-${period}`} /></span>} />
      {data.rows.length === 0 ? (
        <p className="m-0 text-sm text-muted">Belum ada data promoter bulan ini. Data terisi setelah file Sell Out (Verification Data / REPORT HARIAN) di-upload.</p>
      ) : (
        <ShowAll total={data.rows.length} what="promoter"><div className="overflow-x-auto">
          <table className="t compact sm:min-w-[760px]">
            <thead><tr>
              <th className="text-center">Rank</th><th className="text-left">Promoter</th>{showArea && <th className="mh text-left">Area</th>}<th className="mh text-left">Toko</th>
              {hp.map((s) => <th key={s.name} className="mh num">{short(s.name)}</th>)}<th className="num !text-blue-dark">Total HP</th><th className="mh num !text-brown">Est. HP</th>
              {iot.map((s) => <th key={s.name} className="mh num">{short(s.name)}</th>)}<th className="num !text-brown">Total IoT</th><th className="mh num !text-brown">Est. IoT</th>
              {val && <><th className="num !text-blue-dark">Value</th><th className="mh num !text-brown">Est. Value</th></>}
            </tr></thead>
            <tbody>
              {data.rows.map((r, i) => (
                <tr key={`${r.areaId}|${r.name}`} className={xr(i)}>
                  <td className="text-center font-extrabold text-blue-dark">{i + 1}</td>
                  <td className="font-bold"><Link href={`/promoter?nama=${encodeURIComponent(r.name)}&periode=${period}`} className="text-ink underline decoration-blue-soft decoration-2 underline-offset-2">{r.name}</Link>
                    <span className="ms block text-[11px] font-medium text-muted">{showArea ? `${areaNames[r.areaId] ?? '–'} · ` : ''}{r.store || '–'}</span>
                    <span className="ms block text-[11px] font-medium text-ink2">{[...hp, ...iot].filter((s) => r.series[s.name]).map((s) => `${short(s.name)} ${nf(r.series[s.name])}`).join(' · ') || '–'}</span></td>
                  {showArea && <td className="mh">{areaNames[r.areaId] ?? '–'}</td>}
                  <td className="mh max-w-[220px] truncate text-xs text-ink2" title={r.store}>{r.store || '–'}</td>
                  {hp.map((s) => <td key={s.name} className="mh num">{v(r.series[s.name] ?? 0)}</td>)}
                  <td className={`num font-extrabold ${r.hp ? 'text-blue-dark' : 'text-brown'}`}>{nf(r.hp)}<span className="ms block text-[11px] font-semibold text-brown">est {nf(est(r.hp))}</span></td>
                  <td className="mh num font-bold text-brown">{nf(est(r.hp))}</td>
                  {iot.map((s) => <td key={s.name} className="mh num">{v(r.series[s.name] ?? 0)}</td>)}
                  <td className="num font-extrabold text-brown">{v(r.iot)}{r.iot > 0 && <span className="ms block text-[11px] font-semibold">est {nf(est(r.iot))}</span>}</td>
                  <td className="mh num font-bold text-brown">{r.iot ? nf(est(r.iot)) : <span className="text-muted">–</span>}</td>
                  {val && <>
                    <td className="num whitespace-nowrap font-extrabold text-blue-dark" title={r.noPrice ? `${r.noPrice} unit belum punya harga` : undefined}>{r.value ? rp(r.value) : <span className="text-muted">–</span>}{r.noPrice > 0 && <sup className="text-brown">*</sup>}<span className="ms block text-[11px] font-semibold text-brown">est {rp(estV(r.value))}</span></td>
                    <td className="mh num whitespace-nowrap font-bold text-brown">{r.value ? rp(estV(r.value)) : <span className="text-muted">–</span>}</td>
                  </>}
                </tr>
              ))}
            </tbody>
            <tfoot><tr>
              <td /><td className="font-extrabold">Total</td>{showArea && <td className="mh" />}<td className="mh" />
              {hp.map((s) => <td key={s.name} className="mh num">{nf(tot((r) => r.series[s.name] ?? 0))}</td>)}<td className="num">{nf(tot((r) => r.hp))}</td><td className="mh num">{nf(est(tot((r) => r.hp)))}</td>
              {iot.map((s) => <td key={s.name} className="mh num">{nf(tot((r) => r.series[s.name] ?? 0))}</td>)}<td className="num">{nf(tot((r) => r.iot))}</td><td className="mh num">{nf(est(tot((r) => r.iot)))}</td>
              {val && <><td className="num whitespace-nowrap">{rp(tot((r) => r.value))}</td><td className="mh num whitespace-nowrap">{rp(estV(tot((r) => r.value)))}</td></>}
            </tr></tfoot>
          </table>
        </div></ShowAll>
      )}
      <Info>Promoter = karyawan dengan posisi Promoter yang men-scan di bulan ini. Toko = toko tempat paling banyak scan. Est. = perkiraan unit akhir bulan dengan laju yang sama (aktual ÷ Time Gone {pct(timeGone)}). Klik nama promoter untuk melihat detailnya. Unit DEMO dan scan sistem otomatis tidak dihitung.
        {val ? <> Value = harga jual per unit (kolom Highest Retail Price di file REPORT HARIAN) untuk HP + IoT; unit tanpa harga di file memakai Harga per Tipe di Pengaturan. Est. Value = value ÷ Time Gone.{data.noPriceModels.length > 0 && <> * Ada unit yang tipenya belum punya harga sehingga tidak masuk value: {data.noPriceModels.join(', ')}.</>}</> : ' Value (rupiah) tampil setelah file REPORT HARIAN (yang memuat Highest Retail Price) di-upload, atau admin mengisi Harga per Tipe di Pengaturan.'}</Info>
    </Panel>
  );
}
