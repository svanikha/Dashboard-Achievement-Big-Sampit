import { ach, estAch, estActual, overallScore, rankRows, sumAreas } from './calc';
import type { Dashboard, KpiData } from './types';

export type SalesRow = { rank: number | null; areaId: string; area: string; sales: string; target: number; actual: number; ach: number | null; est: number | null; estActual: number; label: string };
export type TrainerRow = { rank: number | null; id: string; name: string; nonTrainer: boolean; areaNames: string[]; target: number; actual: number; ach: number | null; est: number | null; estActual: number; label: string };
export type KpiRanking = { kpi: KpiData; sales: SalesRow[]; trainers: TrainerRow[]; total: { target: number; actual: number; ach: number | null; est: number | null; estActual: number } };
export type OverallRow = { rank: number | null; id: string; name: string; sub: string; nonTrainer?: boolean; areaId?: string; achs: (number | null)[]; ach: number | null; est: number | null; actual: number; label: string };

/** Time Gone yang berlaku untuk KPI ini. */
export const tgOf = (d: Dashboard, k: KpiData) => k.tg ?? d.timeGone;

export function kpiRanking(d: Dashboard, kpi: KpiData): KpiRanking {
  const tg = tgOf(d, kpi);
  const sales = rankRows(d.areas.map((a) => {
    const target = kpi.target[a.id] || 0, actual = kpi.actual[a.id] || 0, x = ach(actual, target);
    return { areaId: a.id, area: a.name, sales: a.salesName, target, actual, ach: x, est: estAch(x, tg), estActual: estActual(actual, tg), label: a.salesName };
  }));
  const areaName = new Map(d.areas.map((a) => [a.id, a.name]));
  const visibleTrainers = d.trainers.filter((t) => !(t.nonTrainer && d.settings.hide_non_trainer));
  const trainers = rankRows(visibleTrainers.map((t) => {
    const s = sumAreas(t.areaIds, kpi.target, kpi.actual), x = ach(s.actual, s.target);
    return { id: t.id, name: t.name, nonTrainer: t.nonTrainer, areaNames: t.areaIds.map((id) => areaName.get(id) ?? ''), ...s, ach: x, est: estAch(x, tg), estActual: estActual(s.actual, tg), label: t.name };
  }));
  const tot = sumAreas(d.areas.map((a) => a.id), kpi.target, kpi.actual), tx = ach(tot.actual, tot.target);
  return { kpi, sales, trainers, total: { ...tot, ach: tx, est: estAch(tx, tg), estActual: estActual(tot.actual, tg) } };
}

function scoreFor(d: Dashboard, areaIds: string[]) {
  const cap = d.settings.score_cap || 1.5;
  const achs = d.kpis.map((k) => { const s = sumAreas(areaIds, k.target, k.actual); return ach(s.actual, s.target); });
  const items = (f: (a: number | null) => number | null) => d.kpis.map((k, i) => ({ ach: f(achs[i]), weight: k.weight }));
  return { achs, ach: overallScore(items((a) => a), cap), est: overallScore(d.kpis.map((k, i) => ({ ach: estAch(achs[i], tgOf(d, k)), weight: k.weight })), cap) };
}

export function overallRanking(d: Dashboard): { sales: OverallRow[]; trainers: OverallRow[] } {
  const sales = rankRows(d.areas.map((a) => ({ id: a.id, areaId: a.id, name: a.salesName, sub: a.name, ...scoreFor(d, [a.id]), actual: 0, label: a.salesName })));
  const areaName = new Map(d.areas.map((a) => [a.id, a.name]));
  const trainers = rankRows(d.trainers.filter((t) => !(t.nonTrainer && d.settings.hide_non_trainer)).map((t) => ({
    id: t.id, name: t.name, nonTrainer: t.nonTrainer, sub: t.areaIds.map((id) => areaName.get(id)).join(', '), ...scoreFor(d, t.areaIds), actual: 0, label: t.name,
  })));
  return { sales, trainers };
}

export function kpiSummary(d: Dashboard, kpi: KpiData, areaIds = d.areas.map((a) => a.id)) {
  const s = sumAreas(areaIds, kpi.target, kpi.actual), x = ach(s.actual, s.target);
  const tg = tgOf(d, kpi);
  return { ...s, ach: x, est: estAch(x, tg), estActual: estActual(s.actual, tg) };
}
