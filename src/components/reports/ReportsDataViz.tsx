// Gráfico "Entregas por semana" do Figma (RSP · Relatórios): barras largas e arredondadas,
// a de maior entrega em degradê com o número numa bolha. Semana = seg a dom desta semana,
// Mês = semanas deste mês, Ano = meses deste ano. Respeita os filtros de cliente e criativo.
import React, { useMemo, useState } from 'react';
import type { Task } from '../../types';
import { taskWeight } from '../../lib/taskUtils';
import { Segmented } from '../ui';
import { getDeliveryDate, isTaskDelivered, plural, type ReportPeriod } from './reportMetrics';
import { ReportSection } from './ReportsUI';

type Range = 'week' | 'month' | 'year';

interface Bucket {
  label: string;
  fullLabel: string;
  start: Date;
  end: Date;
  value: number;
}

const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const ddmm = (d: Date) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

const buildBuckets = (range: Range, now: Date): Bucket[] => {
  const today = startOfDay(now);
  if (range === 'week') {
    const monday = addDays(today, -((today.getDay() + 6) % 7));
    return WEEKDAYS.map((label, i) => {
      const start = addDays(monday, i);
      return {
        label,
        fullLabel: start.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' }),
        start,
        end: addDays(start, 1),
        value: 0,
      };
    });
  }
  if (range === 'month') {
    const first = new Date(today.getFullYear(), today.getMonth(), 1);
    const next = new Date(today.getFullYear(), today.getMonth() + 1, 1);
    const buckets: Bucket[] = [];
    for (let start = first, i = 1; start < next; start = addDays(start, 7), i++) {
      const end = addDays(start, 7) < next ? addDays(start, 7) : next;
      buckets.push({ label: `Sem ${i}`, fullLabel: `${ddmm(start)} a ${ddmm(addDays(end, -1))}`, start, end, value: 0 });
    }
    return buckets;
  }
  return MONTHS.map((label, m) => {
    const start = new Date(today.getFullYear(), m, 1);
    return {
      label,
      fullLabel: start.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }),
      start,
      end: new Date(today.getFullYear(), m + 1, 1),
      value: 0,
    };
  });
};

const RANGE_TITLE: Record<Range, string> = {
  week: 'Entregas por semana',
  month: 'Entregas no mês',
  year: 'Entregas no ano',
};

export const ReportsDataViz: React.FC<{
  tasks: Task[];
  /** Mantido por compatibilidade; o gráfico usa a própria escala (Semana, Mês, Ano). */
  period?: ReportPeriod;
  className?: string;
}> = ({ tasks, className }) => {
  const [range, setRange] = useState<Range>('week');

  const buckets = useMemo(() => {
    const list = buildBuckets(range, new Date());
    tasks.forEach((t) => {
      if (!isTaskDelivered(t)) return;
      const d = getDeliveryDate(t);
      if (!d) return;
      const b = list.find((x) => d >= x.start && d < x.end);
      if (b) b.value += taskWeight(t);
    });
    return list;
  }, [tasks, range]);

  const max = Math.max(0, ...buckets.map((b) => b.value));
  const peakIndex = max > 0 ? buckets.reduce((best, b, i) => (b.value >= buckets[best].value ? i : best), 0) : -1;
  const total = buckets.reduce((sum, b) => sum + b.value, 0);

  return (
    <ReportSection
      className={className}
      title={RANGE_TITLE[range]}
      description="Demandas concluídas"
      aside={
        <Segmented<Range>
          size="sm"
          ariaLabel="Escala do gráfico de entregas"
          value={range}
          onChange={setRange}
          className="!bg-canvas [&_button]:!px-3.5 [&_button]:!py-1.5 [&_button]:!text-[13px] [&_[aria-selected=true]]:!bg-surface [&_[aria-selected=true]]:!text-white"
          options={[
            { value: 'week', label: 'Semana' },
            { value: 'month', label: 'Mês' },
            { value: 'year', label: 'Ano' },
          ]}
        />
      }
    >
      <div
        className="flex items-end gap-2 sm:gap-3.5 h-[232px] pt-7"
        role="img"
        aria-label={`${RANGE_TITLE[range]}: ${plural(total, 'demanda entregue', 'demandas entregues')}.`}
      >
        {buckets.map((b, i) => {
          const isPeak = i === peakIndex;
          const height = max > 0 ? Math.max(12, Math.round((b.value / max) * 100)) : 12;
          return (
            <div key={b.label} className="flex-1 min-w-0 h-full flex flex-col items-center justify-end gap-2.5">
              <div className="relative w-full flex-1 flex items-end">
                <div
                  title={`${b.fullLabel}: ${plural(b.value, 'demanda entregue', 'demandas entregues')}`}
                  className={`relative w-full transition-[height] duration-300 ${range === 'year' ? 'rounded-[12px]' : 'rounded-[18px]'} ${
                    isPeak ? 'bg-brand-gradient' : 'bg-panel'
                  }`}
                  style={{ height: `${height}%` }}
                >
                  {isPeak && (
                    <span className="absolute left-1/2 -translate-x-1/2 -top-8 min-w-[22px] h-[22px] px-1.5 rounded-full bg-ink text-on-ink text-[11px] font-semibold tabular-nums flex items-center justify-center">
                      {b.value}
                    </span>
                  )}
                </div>
              </div>
              <span className="text-[13px] leading-[19px] text-fg-muted whitespace-nowrap">{b.label}</span>
            </div>
          );
        })}
      </div>
    </ReportSection>
  );
};
