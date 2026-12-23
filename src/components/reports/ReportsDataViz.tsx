// Gráfico de entregas do Figma (RSP · Relatórios): barras largas e arredondadas, a de maior
// entrega em degradê. Segue o período do topo da página: até 7 dias, uma barra por dia (Seg, Ter...);
// até ~4 meses, uma por semana; mais que isso, uma por mês. Respeita os filtros de cliente e criativo.
import React, { useMemo } from 'react';
import type { Task } from '../../types';
import { taskWeight } from '../../lib/taskUtils';
import { getDeliveryDate, isTaskDelivered, plural, type DateRange } from './reportMetrics';
import { ReportSection } from './ReportsUI';

type Scale = 'day' | 'week' | 'month';

interface Bucket {
  label: string;
  fullLabel: string;
  start: Date;
  end: Date;
  value: number;
  count: number;
}

const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const DAY_MS = 86400000;

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const ddmm = (d: Date) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const maxDate = (a: Date, b: Date) => (a > b ? a : b);
const minDate = (a: Date, b: Date) => (a < b ? a : b);

const bucket = (label: string, fullLabel: string, start: Date, end: Date): Bucket => ({ label, fullLabel, start, end, value: 0, count: 0 });

/** Divide o período em barras. Em "Tudo", começa na primeira entrega registrada. */
const buildBuckets = (range: DateRange, firstDelivery: Date | null): { scale: Scale; buckets: Bucket[] } => {
  const to = range.to;
  const from = range.from || (firstDelivery ? startOfDay(firstDelivery) : addDays(to, -30));
  const days = Math.max(1, Math.round((to.getTime() - from.getTime()) / DAY_MS));

  if (days <= 14) {
    const buckets = Array.from({ length: days }, (_, i) => {
      const start = addDays(from, i);
      return bucket(
        days <= 7 ? WEEKDAYS_SHORT[start.getDay()] : ddmm(start),
        start.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' }),
        start,
        addDays(start, 1)
      );
    });
    return { scale: 'day', buckets };
  }

  if (days <= 120) {
    const buckets: Bucket[] = [];
    for (let start = from; start < to; start = addDays(start, 7)) {
      const end = minDate(addDays(start, 7), to);
      buckets.push(bucket(ddmm(start), `semana de ${ddmm(start)} a ${ddmm(addDays(end, -1))}`, start, end));
    }
    return { scale: 'week', buckets };
  }

  const buckets: Bucket[] = [];
  const spansYears = from.getFullYear() !== addDays(to, -1).getFullYear();
  for (let m = new Date(from.getFullYear(), from.getMonth(), 1); m < to; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) {
    const start = maxDate(m, from);
    const end = minDate(new Date(m.getFullYear(), m.getMonth() + 1, 1), to);
    const label = spansYears ? `${MONTHS[m.getMonth()]}/${String(m.getFullYear()).slice(2)}` : MONTHS[m.getMonth()];
    buckets.push(bucket(label, m.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }), start, end));
  }
  return { scale: 'month', buckets };
};

const SCALE_TITLE: Record<Scale, string> = {
  day: 'Entregas por dia',
  week: 'Entregas por semana',
  month: 'Entregas por mês',
};

export const ReportsDataViz: React.FC<{
  tasks: Task[];
  /** Período escolhido no topo da página. */
  range: DateRange;
  className?: string;
}> = ({ tasks, range, className }) => {
  const { scale, buckets } = useMemo(() => {
    const deliveries = tasks
      .filter(isTaskDelivered)
      .map((task) => ({ task, at: getDeliveryDate(task) }))
      .filter((x): x is { task: Task; at: Date } => x.at !== null);
    let firstDelivery: Date | null = null;
    deliveries.forEach((x) => {
      if (!firstDelivery || x.at < firstDelivery) firstDelivery = x.at;
    });
    const built = buildBuckets(range, firstDelivery);
    deliveries.forEach((x) => {
      const b = built.buckets.find((bk) => x.at >= bk.start && x.at < bk.end);
      if (b) {
        b.value += taskWeight(x.task);
        b.count += 1;
      }
    });
    return built;
  }, [tasks, range]);

  // Muitas barras (semanas de um trimestre, meses): rótulos menores e sem o "0" nas vazias
  const dense = buckets.length > 8;
  const max = Math.max(0, ...buckets.map((b) => b.value));
  const peakIndex = max > 0 ? buckets.reduce((best, b, i) => (b.value >= buckets[best].value ? i : best), 0) : -1;
  const total = buckets.reduce((sum, b) => sum + b.value, 0);

  return (
    <ReportSection
      className={className}
      title={SCALE_TITLE[scale]}
      description="Peças entregues (enviadas para aprovação ou concluídas) no período escolhido no topo."
    >
      <div
        className={`flex items-end h-[232px] pt-7 ${dense ? 'gap-1 sm:gap-2' : 'gap-2 sm:gap-3.5'}`}
        role="img"
        aria-label={`${SCALE_TITLE[scale]}: ${plural(total, 'peça entregue', 'peças entregues')}.`}
      >
        {buckets.map((b, i) => {
          const isPeak = i === peakIndex;
          const height = max > 0 ? Math.max(12, Math.round((b.value / max) * 100)) : 12;
          return (
            <div key={b.label} className="flex-1 min-w-0 h-full flex flex-col items-center justify-end gap-2.5">
              <div className="relative w-full flex-1 flex items-end">
                <div
                  title={`${b.fullLabel}: ${plural(b.value, 'peça entregue', 'peças entregues')} em ${plural(b.count, 'demanda', 'demandas')}`}
                  className={`relative w-full transition-[height] duration-300 ${dense ? 'rounded-[10px]' : 'rounded-[18px]'} ${
                    isPeak ? 'bg-brand-gradient' : 'bg-panel'
                  }`}
                  style={{ height: `${height}%` }}
                >
                  {(b.value > 0 || !dense) && (
                    <span
                      className={`absolute left-1/2 -translate-x-1/2 -top-8 min-w-[22px] h-[22px] px-1.5 rounded-full text-[11px] font-semibold tabular-nums flex items-center justify-center ${
                        isPeak ? 'bg-ink text-on-ink' : b.value > 0 ? 'bg-panel text-white' : 'text-fg-subtle'
                      }`}
                    >
                      {b.value}
                    </span>
                  )}
                </div>
              </div>
              <span className={`${dense ? 'text-[11px]' : 'text-[13px]'} leading-[19px] text-fg-muted whitespace-nowrap`}>{b.label}</span>
            </div>
          );
        })}
      </div>
    </ReportSection>
  );
};
