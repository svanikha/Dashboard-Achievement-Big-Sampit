import Link from 'next/link';
import { ExportButton } from '@/components/ExportButton';
import { Info, Panel, PanelTitle } from '@/components/ui';
import { ShowAll } from '@/components/ShowAll';
import { xr } from '@/lib/rows';
import { estActual } from '@/lib/calc';
import type { NonPcPo, OtherPo, PcProduct, PcProductRow, PickupDay } from '@/lib/data';
import { compareModels } from '@/lib/parse';
import { monthName, nf, pct } from '@/lib/format';
import type { Dashboard } from '@/lib/types';

/** Halaman Reno17: bagian "po" = ranking PO per PC + pre-order lain; bagian "pickup" = ranking pickup per PC, pickup per area dan per tanggal. */
export function PcProductRanking({ d, data, part }: { d: Dashboard; data: PcProduct; part: 'po' | 'pickup' }) {
  const other = data.poPeriod !== d.period;
  return (
    <div className="flex flex-col gap-6">
      {other && data.po.length > 0 && (
        <p className="m-0 rounded-xl bg-brown-tint px-3 py-2 text-sm font-semibold text-brown">PO {data.product} sudah ditutup. Data di bawah dari PO {monthName(data.poPeriod)}, dengan status pickup dari file PO terakhir yang di-upload.</p>
      )}
      {part === 'po' ? (
        <>
          <RankTable d={d} id="pc-product-po" title={`Ranking PO ${data.product} by PC`} unit="PO" rows={data.po} po noEst
            empty={`Belum ada PO ${data.product} atas nama promoter di bulan ini. Data dari file pre-order (Booking Order); upload ulang file itu bila perlu.`} />
          <OtherPreorders product={data.product} rows={data.others} period={data.poPeriod} />
        </>
      ) : (
        <>
          <PickupByArea d={d} product={data.product} rows={data.po} nonPc={data.nonPc} period={data.poPeriod} />
          <div className="flex flex-wrap items-start gap-6">
            <PickupTable d={d} product={data.product} rows={data.po} period={data.poPeriod} />
            <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-6">
              <PickupDaily product={data.product} days={data.pickupDaily} totalPo={data.po.reduce((s, r) => s + r.qty, 0) + data.nonPc.reduce((s, r) => s + r.qty, 0)} period={data.poPeriod} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

const rate = (picked: number, qty: number) => (qty > 0 ? picked / qty : 0);
const pctTone = (r: number) => (r >= 0.8 ? 'text-blue-dark' : r >= 0.5 ? 'text-ink' : 'text-brown');

/** Ranking PC menurut jumlah PO yang sudah diambil (Status "Picked up"). */
function PickupTable({ d, product, rows: all, period }: { d: Dashboard; product: string; rows: PcProductRow[]; period: string }) {
  const id = 'pc-product-pickup';
  const area = new Map(d.areas.map((a) => [a.id, a]));
  const rows = [...all].sort((a, b) => (b.picked ?? 0) - (a.picked ?? 0) || rate(b.picked ?? 0, b.qty) - rate(a.picked ?? 0, a.qty) || a.name.localeCompare(b.name, 'id'));
  const tp = rows.reduce((s, r) => s + (r.picked ?? 0), 0);
  const tq = rows.reduce((s, r) => s + r.qty, 0);
  const types = (r: PcProductRow) => Object.entries(r.pickedModels ?? {}).sort((a, b) => compareModels(a[0], b[0])).map(([m, q]) => `${m} ${nf(q)}`).join(' · ');
  return (
    <Panel id={id} className="flex-[1_1_520px]">
      <PanelTitle title={`Ranking Pickup ${product} by PC`} right={<span className="flex items-center gap-3"><span className="text-sm font-semibold text-brown">{nf(tp)} dari {nf(tq)} PO diambil · {pct(rate(tp, tq))}</span><ExportButton target={id} filename={`${id}-${period}`} /></span>} />
      {rows.length === 0 ? <p className="m-0 text-sm text-muted">Belum ada data PO {product}. Upload file pre-order (Booking Order) terbaru agar status pickup ikut terbaca.</p> : (
        <ShowAll total={rows.length} what="PC">
          <table className="t compact">
            <thead><tr>
              <th className="text-center">Rank</th><th className="text-left">PC</th><th className="mh text-left">Area</th><th className="mh text-left">Trainer</th>
              <th className="num !text-blue-dark">Pickup</th><th className="mh num">PO</th><th className="mh num">Belum</th><th className="num !text-brown">% Pickup</th>
            </tr></thead>
            <tbody>
              {rows.map((r, i) => {
                const a = area.get(r.areaId);
                const p = r.picked ?? 0;
                const t = types(r);
                return (
                  <tr key={`${r.areaId}|${r.name}`} className={xr(i)}>
                    <td className="text-center font-extrabold text-blue-dark">{i + 1}</td>
                    <td className="font-bold">
                      <Link href={`/promoter?nama=${encodeURIComponent(r.name)}&periode=${period}`} className="text-ink underline decoration-blue-soft decoration-2 underline-offset-2">{r.name}</Link>
                      <span className="ms block text-[11px] font-medium text-muted">{a?.name ?? '–'} · {a?.trainerName || '–'} · PO {nf(r.qty)}, belum {nf(r.qty - p)}</span>
                      {t && <span className="block text-[11px] font-medium text-ink2">{t}</span>}
                    </td>
                    <td className="mh"><Link href={`/area?periode=${d.period}&area=${r.areaId}`} className="font-medium text-ink no-underline">{a?.name ?? '–'}</Link></td>
                    <td className="mh text-ink2">{a?.trainerName || '–'}</td>
                    <td className="num font-extrabold text-blue-dark">{nf(p)}</td>
                    <td className="mh num">{nf(r.qty)}</td>
                    <td className="mh num">{nf(r.qty - p)}</td>
                    <td className={`num font-bold ${pctTone(rate(p, r.qty))}`}>{pct(rate(p, r.qty))}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot><tr>
              <td /><td className="font-extrabold">Total</td><td className="mh" /><td className="mh" />
              <td className="num">{nf(tp)}</td><td className="mh num">{nf(tq)}</td><td className="mh num">{nf(tq - tp)}</td><td className="num">{pct(rate(tp, tq))}</td>
            </tr></tfoot>
          </table>
        </ShowAll>
      )}
      <Info>Pickup = PO yang sudah punya tanggal di kolom Pickup Time pada file pre-order terakhir. Belum = PO yang masih menunggu diambil (pending/unpaid). PO yang dibatalkan tidak dihitung. Upload ulang file pre-order terbaru untuk memperbarui angka pickup.</Info>
    </Panel>
  );
}

/** Rekap pickup per area: PO & pickup PC, PO & pickup non-PC (Sales Executive dll.), lalu total gabungan. Urut dari % pickup total tertinggi. */
function PickupByArea({ d, product, rows, nonPc, period }: { d: Dashboard; product: string; rows: PcProductRow[]; nonPc: NonPcPo[]; period: string }) {
  if (rows.length === 0 && nonPc.length === 0) return null;
  const id = 'pc-product-pickup-area';
  type Agg = { qty: number; picked: number; pcs: number; nq: number; np: number };
  const zero = (): Agg => ({ qty: 0, picked: 0, pcs: 0, nq: 0, np: 0 });
  const agg = new Map<string, Agg>();
  for (const r of rows) {
    const x = agg.get(r.areaId) ?? zero();
    x.qty += r.qty; x.picked += r.picked ?? 0; x.pcs += 1;
    agg.set(r.areaId, x);
  }
  const byPos = new Map<string, { qty: number; picked: number }>();
  for (const r of nonPc) {
    const x = agg.get(r.areaId) ?? zero();
    x.nq += r.qty; x.np += r.picked;
    agg.set(r.areaId, x);
    const y = byPos.get(r.position) ?? { qty: 0, picked: 0 };
    y.qty += r.qty; y.picked += r.picked;
    byPos.set(r.position, y);
  }
  const list = d.areas.filter((a) => agg.has(a.id)).map((a) => ({ a, ...agg.get(a.id)! }))
    .sort((x, y) => rate(y.picked + y.np, y.qty + y.nq) - rate(x.picked + x.np, x.qty + x.nq) || (y.picked + y.np) - (x.picked + x.np));
  const t = list.reduce((s, x) => ({ qty: s.qty + x.qty, picked: s.picked + x.picked, pcs: s.pcs + x.pcs, nq: s.nq + x.nq, np: s.np + x.np }), zero());
  const posNote = [...byPos.entries()].sort((a, b) => b[1].qty - a[1].qty).map(([p, v]) => `${p} ${nf(v.qty)} PO (${nf(v.picked)} pickup)`).join(', ');
  const g = 'border-l border-blue-soft/60';
  return (
    <Panel id={id}>
      <PanelTitle title={`Pickup ${product} per Area`} right={<ExportButton target={id} filename={`${id}-${period}`} />} />
      <table className="t compact">
        <thead>
          <tr>
            <th className="text-left" rowSpan={2}>Area</th><th className="mh text-left" rowSpan={2}>Sales</th><th className="mh text-left" rowSpan={2}>Trainer</th>
            <th className={`text-center ${g}`} colSpan={4}>PC</th><th className={`text-center ${g}`} colSpan={3}>Non-PC</th><th className={`text-center !text-brown ${g}`} colSpan={3}>Total</th>
          </tr>
          <tr>
            <th className={`mh num ${g}`}>PC</th><th className="num">PO</th><th className="num !text-blue-dark">Pickup</th><th className="mh num">%</th>
            <th className={`num ${g}`}>PO</th><th className="num !text-blue-dark">Pickup</th><th className="mh num">%</th>
            <th className={`mh num ${g}`}>PO</th><th className="mh num !text-blue-dark">Pickup</th><th className="num !text-brown">% Pickup</th>
          </tr>
        </thead>
        <tbody>
          {list.map((x) => {
            const tq = x.qty + x.nq, tp = x.picked + x.np;
            return (
              <tr key={x.a.id}>
                <td className="font-bold">{x.a.name}<span className="ms block text-[11px] font-medium text-muted">{x.a.salesName || '–'} · {x.a.trainerName || '–'} · total {nf(tp)}/{nf(tq)}</span></td>
                <td className="mh text-ink2">{x.a.salesName || '–'}</td><td className="mh text-ink2">{x.a.trainerName || '–'}</td>
                <td className={`mh num ${g}`}>{nf(x.pcs)}</td><td className="num">{nf(x.qty)}</td><td className="num font-extrabold text-blue-dark">{nf(x.picked)}</td>
                <td className="mh num">{x.qty ? pct(rate(x.picked, x.qty)) : '–'}</td>
                <td className={`num ${g}`}>{nf(x.nq)}</td><td className="num font-extrabold text-blue-dark">{nf(x.np)}</td><td className="mh num">{x.nq ? pct(rate(x.np, x.nq)) : '–'}</td>
                <td className={`mh num font-bold ${g}`}>{nf(tq)}</td><td className="mh num font-extrabold text-blue-dark">{nf(tp)}</td>
                <td className={`num font-bold ${pctTone(rate(tp, tq))}`}>{pct(rate(tp, tq))}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot><tr>
          <td className="font-extrabold">Total</td><td className="mh" /><td className="mh" />
          <td className="mh num">{nf(t.pcs)}</td><td className="num">{nf(t.qty)}</td><td className="num">{nf(t.picked)}</td><td className="mh num">{pct(rate(t.picked, t.qty))}</td>
          <td className="num">{nf(t.nq)}</td><td className="num">{nf(t.np)}</td><td className="mh num">{t.nq ? pct(rate(t.np, t.nq)) : '–'}</td>
          <td className="mh num">{nf(t.qty + t.nq)}</td><td className="mh num">{nf(t.picked + t.np)}</td><td className="num">{pct(rate(t.picked + t.np, t.qty + t.nq))}</td>
        </tr></tfoot>
      </table>
      <Info>PC = posisi Promoter. Non-PC = PO yang dibuat posisi lain{posNote ? `: ${posNote}` : ''}. Total = PC + Non-PC, diurutkan dari % pickup total tertinggi.</Info>
    </Panel>
  );
}

const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const fmtDate = (s: string) => { const [y, m, d] = s.split('-').map(Number); return `${HARI[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}, ${d} ${BLN[m - 1]} ${y}`; };

/** Pickup per tanggal diambil (kolom Pickup Time), dengan kumulatif dan persentase dari total PO. */
function PickupDaily({ product, days, totalPo, period }: { product: string; days: PickupDay[]; totalPo: number; period: string }) {
  if (days.length === 0) return null;
  const id = 'pc-product-pickup-daily';
  const rows = days.map((x, i) => ({ ...x, cum: days.slice(0, i + 1).reduce((s, y) => s + y.pc + y.nonPc, 0) }));
  const t = days.reduce((s, x) => ({ pc: s.pc + x.pc, nonPc: s.nonPc + x.nonPc }), { pc: 0, nonPc: 0 });
  return (
    <Panel id={id}>
      <PanelTitle title={`Pickup ${product} per Tanggal`} right={<ExportButton target={id} filename={`${id}-${period}`} />} />
      <table className="t compact">
        <thead><tr>
          <th className="text-left">Tanggal pickup</th><th className="num">PC</th><th className="num">Non-PC</th><th className="num !text-blue-dark">Total</th>
          <th className="mh num">Kumulatif</th><th className="num !text-brown">% dari PO</th>
        </tr></thead>
        <tbody>
          {rows.map((x) => (
            <tr key={x.date}>
              <td className="font-bold">{fmtDate(x.date)}<span className="ms block text-[11px] font-medium text-muted">kumulatif {nf(x.cum)}</span></td>
              <td className="num">{nf(x.pc)}</td><td className="num">{nf(x.nonPc)}</td><td className="num font-extrabold text-blue-dark">{nf(x.pc + x.nonPc)}</td>
              <td className="mh num">{nf(x.cum)}</td><td className="num font-bold text-brown">{pct(rate(x.cum, totalPo))}</td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr>
          <td className="font-extrabold">Total</td><td className="num">{nf(t.pc)}</td><td className="num">{nf(t.nonPc)}</td><td className="num">{nf(t.pc + t.nonPc)}</td>
          <td className="mh num">{nf(t.pc + t.nonPc)}</td><td className="num">{pct(rate(t.pc + t.nonPc, totalPo))}</td>
        </tr></tfoot>
      </table>
      <Info>Pickup dihitung menurut tanggal di kolom Pickup Time. % dari PO = pickup kumulatif ÷ total PO {product} ({nf(totalPo)}).</Info>
    </Panel>
  );
}

/** Pre-order di luar KPI (produk lain seperti Watch 5 / Find X10, aksesori, paper bag): dipisah, tidak masuk ranking. */
function OtherPreorders({ product, rows, period }: { product: string; rows: OtherPo[]; period: string }) {
  if (rows.length === 0) return null;
  const id = 'pc-product-other-po';
  const t = rows.reduce((s, r) => ({ qty: s.qty + r.qty, picked: s.picked + r.picked, pc: s.pc + r.pc }), { qty: 0, picked: 0, pc: 0 });
  return (
    <Panel id={id}>
      <PanelTitle title="Pre-order Lain" right={<ExportButton target={id} filename={`${id}-${period}`} />} />
      <table className="t compact">
        <thead><tr>
          <th className="text-left">Barang</th><th className="num">PO</th><th className="mh num">oleh PC</th><th className="mh num">oleh Non-PC</th>
          <th className="num !text-blue-dark">Pickup</th><th className="num !text-brown">% Pickup</th>
        </tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.model}>
              <td className="font-bold">{r.model}</td><td className="num">{nf(r.qty)}</td><td className="mh num">{nf(r.pc)}</td><td className="mh num">{nf(r.qty - r.pc)}</td>
              <td className="num font-extrabold text-blue-dark">{nf(r.picked)}</td><td className={`num font-bold ${pctTone(rate(r.picked, r.qty))}`}>{pct(rate(r.picked, r.qty))}</td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr>
          <td className="font-extrabold">Total</td><td className="num">{nf(t.qty)}</td><td className="mh num">{nf(t.pc)}</td><td className="mh num">{nf(t.qty - t.pc)}</td>
          <td className="num">{nf(t.picked)}</td><td className="num">{pct(rate(t.picked, t.qty))}</td>
        </tr></tfoot>
      </table>
      <Info>Booking di file pre-order yang bukan HP {product}: pre-order produk lain, aksesori, dan paper bag. Tidak dihitung di ranking, pickup, maupun angka KPI PO {product}. PO yang dibatalkan tidak dihitung.</Info>
    </Panel>
  );
}

function RankTable({ d, id, title, unit, rows, po, noEst, empty }: { d: Dashboard; id: string; title: string; unit: string; rows: PcProductRow[]; po?: boolean; noEst?: boolean; empty: string }) {
  const area = new Map(d.areas.map((a) => [a.id, a]));
  const est = (n: number) => Math.round(estActual(n, d.timeGone));
  const ongoing = d.timeGone < 1 && !noEst;
  const total = rows.reduce((s, r) => s + r.qty, 0);
  const types = (r: PcProductRow) => Object.entries(r.models).sort((a, b) => compareModels(a[0], b[0])).map(([m, q]) => `${m} ${nf(q)}`).join(' · ');
  return (
    <Panel id={id} className="flex-[1_1_520px]">
      <PanelTitle title={title} right={<span className="flex items-center gap-3"><span className="text-sm font-semibold text-brown">{rows.length} PC · {nf(total)} {unit}</span><ExportButton target={id} filename={`${id}-${d.period}`} /></span>} />
      {rows.length === 0 ? <p className="m-0 text-sm text-muted">{empty}</p> : (
        <ShowAll total={rows.length} what="PC">
          <table className="t compact">
            <thead><tr>
              <th className="text-center">Rank</th><th className="text-left">PC</th><th className="mh text-left">Area</th><th className="mh text-left">Sales</th><th className="mh text-left">Trainer</th>
              <th className="num !text-blue-dark">{po ? 'PO' : 'Unit'}</th>{po && <th className="mh num">Diambil</th>}{ongoing && <th className="mh num !text-brown">Est.</th>}
            </tr></thead>
            <tbody>
              {rows.map((r, i) => {
                const a = area.get(r.areaId);
                return (
                  <tr key={`${r.areaId}|${r.name}`} className={xr(i)}>
                    <td className="text-center font-extrabold text-blue-dark">{i + 1}</td>
                    <td className="font-bold">
                      <Link href={`/promoter?nama=${encodeURIComponent(r.name)}&periode=${d.period}`} className="text-ink underline decoration-blue-soft decoration-2 underline-offset-2">{r.name}</Link>
                      <span className="ms block text-[11px] font-medium text-muted">{a?.name ?? '–'} · {a?.salesName || '–'} · {a?.trainerName || '–'}</span>
                      <span className="block text-[11px] font-medium text-ink2">{types(r)}</span>
                    </td>
                    <td className="mh"><Link href={`/area?periode=${d.period}&area=${r.areaId}`} className="font-medium text-ink no-underline">{a?.name ?? '–'}</Link></td>
                    <td className="mh text-ink2">{a?.salesName || '–'}</td>
                    <td className="mh text-ink2">{a?.trainerName || '–'}</td>
                    <td className="num font-extrabold text-blue-dark">{nf(r.qty)}{ongoing && <span className="ms block text-[11px] font-semibold text-brown">est {nf(est(r.qty))}</span>}</td>
                    {po && <td className="mh num">{nf(r.picked ?? 0)}</td>}
                    {ongoing && <td className="mh num font-bold text-brown">{nf(est(r.qty))}</td>}
                  </tr>
                );
              })}
            </tbody>
            <tfoot><tr>
              <td /><td className="font-extrabold">Total</td><td className="mh" /><td className="mh" /><td className="mh" />
              <td className="num">{nf(total)}</td>{po && <td className="mh num">{nf(rows.reduce((s, r) => s + (r.picked ?? 0), 0))}</td>}{ongoing && <td className="mh num">{nf(est(total))}</td>}
            </tr></tfoot>
          </table>
        </ShowAll>
      )}
      <Info>PC = karyawan dengan posisi Promoter. {po ? 'PO yang dibatalkan tidak dihitung. ' : 'Unit DEMO dan scan sistem otomatis tidak dihitung. '}{ongoing && `Est. = perkiraan akhir bulan (aktual ÷ Time Gone ${pct(d.timeGone)}). `}Klik nama PC untuk detailnya.</Info>
    </Panel>
  );
}
