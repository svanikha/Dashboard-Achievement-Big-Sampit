import { Chip } from './ui';
import { PickSelect } from './PickSelect';
import type { AreaInfo, TrainerInfo } from '@/lib/types';

export type Pick = { trainer: TrainerInfo | null; area: AreaInfo | null; areaIds: string[]; title: string };

/** Menentukan pilihan trainer/area dari query string. */
export function resolvePick(areas: AreaInfo[], trainers: TrainerInfo[], trainerId?: string, areaId?: string): Pick {
  const area = areas.find((a) => a.id === areaId) ?? null;
  let trainer = trainers.find((t) => t.id === trainerId) ?? null;
  if (area && (!trainer || !trainer.areaIds.includes(area.id))) trainer = trainers.find((t) => t.areaIds.includes(area.id)) ?? null;
  const areaIds = area ? [area.id] : trainer ? trainer.areaIds : areas.map((a) => a.id);
  const title = area ? area.name : trainer ? `Trainer ${trainer.name}` : 'Semua area Sampit Big';
  return { trainer, area, areaIds, title };
}

export function AreaPicker({ areas, trainers, pick, href }: { areas: AreaInfo[]; trainers: TrainerInfo[]; pick: Pick; href: (q: { trainer?: string; area?: string }) => string }) {
  const visible = pick.trainer ? areas.filter((a) => pick.trainer!.areaIds.includes(a.id)) : areas;
  return (
    <>
    {/* HP: dua dropdown kecil */}
    <div className="no-print grid grid-cols-2 gap-2.5 sm:hidden">
      <PickSelect label="Trainer" value={pick.trainer ? href({ trainer: pick.trainer.id }) : href({})}
        options={[{ value: href({}), label: 'Semua trainer' }, ...trainers.map((t) => ({ value: href({ trainer: t.id }), label: t.name }))]} />
      <PickSelect label="Area" value={pick.area ? href({ trainer: pick.trainer?.id, area: pick.area.id }) : href({ trainer: pick.trainer?.id })}
        options={[{ value: href({ trainer: pick.trainer?.id }), label: 'Semua area' }, ...visible.map((a) => ({ value: href({ trainer: pick.trainer?.id, area: a.id }), label: a.name }))]} />
    </div>
    <div className="no-print hidden flex-col gap-2.5 rounded-[22px] border border-line2 bg-white/85 px-4 py-4 sm:flex">
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-[70px] text-[13px] font-bold text-brown">Trainer</span>
        <Chip href={href({})} active={!pick.trainer}>Semua</Chip>
        {trainers.map((t) => <Chip key={t.id} href={href({ trainer: t.id })} active={pick.trainer?.id === t.id}>{t.name}</Chip>)}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-[70px] text-[13px] font-bold text-brown">Area</span>
        <Chip href={href({ trainer: pick.trainer?.id })} active={!pick.area}>Semua area</Chip>
        {visible.map((a) => <Chip key={a.id} href={href({ trainer: pick.trainer?.id, area: a.id })} active={pick.area?.id === a.id}>{a.name}</Chip>)}
      </div>
    </div>
    </>
  );
}
