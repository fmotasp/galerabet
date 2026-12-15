// Peças visuais reutilizadas pela tela de Relatórios (Figma RSP · Relatórios, modo escuro).
import React from 'react';
import type { Task, SpineStatusConfig } from '../../types';
import { getTaskOverdueDays, parseTaskDueDate } from '../../lib/taskDateUtils';
import { taskWeight } from '../../lib/taskUtils';

/** Cartão de seção (Panel do Figma): título 15, legenda 12 e um espaço à direita. */
export const ReportSection: React.FC<{
  /** Mantido por compatibilidade; o layout do Figma não mostra ícone no título. */
  icon?: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  aside?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}> = ({ title, description, aside, className = '', children }) => (
  <section className={`p-5 sm:p-6 bg-surface rounded-panel min-w-0 ${className}`} aria-label={title}>
    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 mb-5">
      <div className="min-w-0">
        <h2 className="text-[15px] leading-[22px] font-semibold text-white">{title}</h2>
        {description && <p className="mt-0.5 text-xs leading-[17px] text-fg-muted max-w-prose">{description}</p>}
      </div>
      {aside && <div className="shrink-0 text-xs text-fg-muted">{aside}</div>}
    </div>
    {children}
  </section>
);

export const EmptyState: React.FC<{ title: string; hint?: string }> = ({ title, hint }) => (
  <div className="py-8 px-4 text-center rounded-[14px] bg-panel">
    <p className="text-sm font-medium text-white">{title}</p>
    {hint && <p className="mt-1 text-xs text-fg-muted">{hint}</p>}
  </div>
);

/**
 * Variação em relação ao período anterior, no formato do Figma: chip com o número + legenda.
 * `lowerIsBetter` inverte a cor (ex.: tempo de entrega). `unit="pp"` mostra pontos percentuais.
 * `onBrand` deixa tudo branco para o cartão em degradê.
 */
export const Delta: React.FC<{
  current: number | null;
  previous: number | null;
  comparisonLabel: string;
  lowerIsBetter?: boolean;
  unit?: 'pct' | 'pp';
  onBrand?: boolean;
}> = ({ current, previous, comparisonLabel, lowerIsBetter = false, unit = 'pct', onBrand = false }) => {
  if (current === null || previous === null) return null;
  const diff = current - previous;
  const caption = onBrand ? 'text-white/85' : 'text-fg-muted';
  if (Math.abs(diff) < 0.05) {
    return <span className={`text-xs ${caption}`}>Igual aos {comparisonLabel}</span>;
  }
  let chip: string;
  let title: string;
  if (unit === 'pp') {
    const pp = Math.abs(Math.round(diff));
    chip = `${diff > 0 ? '+' : '−'}${pp} pp`;
    title = `${diff > 0 ? 'Subiu' : 'Caiu'} ${pp} ${pp === 1 ? 'ponto percentual' : 'pontos percentuais'}`;
  } else if (previous === 0) {
    chip = 'antes 0';
    title = 'Antes era 0';
  } else {
    const pct = Math.abs(Math.round((diff / previous) * 100));
    chip = `${diff > 0 ? '+' : '−'}${pct}%`;
    title = `${diff > 0 ? 'Subiu' : 'Caiu'} ${pct}%`;
  }
  const good = lowerIsBetter ? diff < 0 : diff > 0;
  const chipClass = onBrand
    ? 'border !border-white/80 text-white'
    : good
      ? 'bg-positive/15 text-positive'
      : 'bg-danger-soft text-danger';
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-xs" title={`${title} vs. ${comparisonLabel}`}>
      <span className={`inline-flex items-center rounded-full px-1.5 py-px font-medium tabular-nums ${chipClass}`}>{chip}</span>
      <span className={caption}>vs. {comparisonLabel}</span>
    </span>
  );
};

export type StatTone = 'neutral' | 'good' | 'bad' | 'warn';

/** Cor do ícone no cartão neutro. */
const TONE_ICON: Record<StatTone, string> = {
  neutral: 'text-fg-muted',
  good: 'text-positive',
  bad: 'text-danger',
  warn: 'text-gold',
};

/** Variante do Cartão de KPI do Figma: neutro, destaque (degradê) ou alerta. */
export type StatVariant = 'neutral' | 'brand' | 'alert';

const VARIANT_CARD: Record<StatVariant, string> = {
  neutral: 'bg-surface',
  brand: 'bg-brand-gradient',
  alert: 'bg-danger-soft',
};

/** Mini gráfico de barras do cartão de KPI (Figma): 7 barras finas, a última mais alta em destaque. */
export const Sparkline: React.FC<{ values: number[]; onBrand?: boolean }> = ({ values, onBrand = false }) => {
  const max = Math.max(1, ...values);
  return (
    <span className="flex items-end gap-[3px] h-8 shrink-0" aria-hidden>
      {values.map((v, i) => (
        <span
          key={i}
          className={`w-[5px] rounded-full ${onBrand ? 'bg-white' : 'bg-brand-gradient'}`}
          style={{ height: `${Math.max(22, Math.round((v / max) * 100))}%`, opacity: onBrand ? 1 : 0.55 + (0.45 * (i + 1)) / values.length }}
        />
      ))}
    </span>
  );
};

/** Etiqueta curta da linha de rodapé do cartão (o "+12%", "78", "23" do Figma). */
export const StatChip: React.FC<{ children: React.ReactNode; tone?: 'good' | 'bad' | 'outline' | 'neutral'; title?: string }> = ({
  children,
  tone = 'neutral',
  title,
}) => {
  const cls =
    tone === 'good'
      ? 'bg-positive/15 text-positive'
      : tone === 'bad'
        ? 'bg-danger/15 text-danger'
        : tone === 'outline'
          ? 'border !border-current'
          : 'bg-panel text-fg-muted';
  return (
    <span title={title} className={`inline-flex items-center rounded-full px-1.5 py-px text-xs font-medium tabular-nums ${cls}`}>
      {children}
    </span>
  );
};

/**
 * Cartão de indicador do Figma: rótulo e ícone, número grande com mini gráfico e uma linha de rodapé
 * (etiqueta + legenda). A explicação completa fica na dica (title). Com `onClick`, o cartão abre a lista.
 */
export const StatCard: React.FC<{
  label: string;
  value: React.ReactNode;
  unit?: string;
  /** Texto completo do indicador, mostrado como dica ao passar o mouse. */
  explanation?: string;
  icon: React.ReactNode;
  tone?: StatTone;
  variant?: StatVariant;
  valueClassName?: string;
  /** Linha de rodapé (etiqueta + legenda). */
  footer?: React.ReactNode;
  /** Mantido por compatibilidade: quando não há `footer`, a variação vai no rodapé. */
  delta?: React.ReactNode;
  sparkline?: number[];
  onClick?: () => void;
  active?: boolean;
  actionLabel?: string;
}> = ({
  label,
  value,
  unit,
  explanation,
  icon,
  tone = 'neutral',
  variant = 'neutral',
  valueClassName,
  footer,
  delta,
  sparkline,
  onClick,
  active,
  actionLabel = 'Ver demandas',
}) => {
  const onBrand = variant === 'brand';
  const labelColor = onBrand ? 'text-white' : variant === 'alert' ? 'text-white/85' : 'text-fg-muted';
  const iconColor = onBrand ? 'text-white' : variant === 'alert' ? 'text-danger' : TONE_ICON[tone];
  const numberColor = valueClassName || (onBrand ? 'text-white' : variant === 'alert' ? 'text-danger' : 'text-white');
  const captionColor = onBrand ? 'text-white' : variant === 'alert' ? 'text-white/85' : 'text-fg-muted';
  const bottom = footer ?? delta;

  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className={`text-[13px] leading-[19px] font-medium ${labelColor}`}>{label}</span>
        <span className={`shrink-0 [&_svg]:w-6 [&_svg]:h-6 ${iconColor}`} aria-hidden>
          {icon}
        </span>
      </div>
      <div className="flex items-end justify-between gap-3 min-w-0">
        <span className="flex items-baseline gap-2 min-w-0">
          <span className={`text-5xl leading-[52px] font-light tracking-[-0.02em] tabular-nums ${numberColor}`}>{value}</span>
          {unit && <span className={`text-5xl leading-[52px] font-light tracking-[-0.02em] ${numberColor}`}>{unit}</span>}
        </span>
        {sparkline && sparkline.length > 0 && <Sparkline values={sparkline} onBrand={onBrand} />}
      </div>
      {bottom && <div className={`flex flex-wrap items-center gap-1.5 text-xs leading-[17px] ${captionColor}`}>{bottom}</div>}
      {onClick && <span className="sr-only">{active ? 'Ocultar lista' : actionLabel}</span>}
    </>
  );
  const base = `flex flex-col gap-2.5 p-5 rounded-panel text-left min-w-0 ${VARIANT_CARD[variant]}`;
  if (!onClick) return <div className={base} title={explanation}>{body}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={active}
      title={explanation ? `${explanation} Clique para ${active ? 'ocultar a lista' : 'ver as demandas'}.` : undefined}
      className={`${base} cursor-pointer transition-[filter,box-shadow] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-brand ${
        active ? (onBrand ? 'ring-2 ring-white/70' : 'ring-1 ring-brand') : ''
      }`}
    >
      {body}
    </button>
  );
};

/** Barra horizontal simples (proporção de 0 a 100). `color="brand"` usa o degradê da marca. */
export const MeterBar: React.FC<{ percent: number; color: string; label?: string }> = ({ percent, color, label }) => {
  const width = `${Math.max(0, Math.min(100, percent))}%`;
  return (
    <div className="h-1.5 w-full rounded-full bg-panel overflow-hidden" role={label ? 'img' : undefined} aria-label={label}>
      <div
        className={`h-full rounded-full transition-[width] duration-300 ${color === 'brand' ? 'bg-brand-gradient' : ''}`}
        style={color === 'brand' ? { width } : { width, backgroundColor: color }}
      />
    </div>
  );
};

const formatDueDate = (raw?: string): string => {
  const d = parseTaskDueDate(raw);
  if (d) return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
  return raw && raw.trim() ? raw : 'Sem prazo';
};

const TH = 'bg-panel py-3 px-4 text-[11px] leading-[14px] font-semibold uppercase tracking-[0.06em] text-fg-muted whitespace-nowrap first:rounded-l-[14px] last:rounded-r-[14px]';

/** Tabela de demandas clicáveis (abre a demanda no quadro). Rola na horizontal em telas pequenas. */
export const TaskListTable: React.FC<{
  tasks: Task[];
  statuses: SpineStatusConfig[];
  onOpen: (task: Task) => void;
  showOverdueDays?: boolean;
  tone?: 'default' | 'danger';
}> = ({ tasks, statuses, onOpen, showOverdueDays = false, tone = 'default' }) => {
  const statusLabel = (id?: string) => statuses.find((s) => s.id === id)?.label || id || '—';
  return (
    <div className="overflow-x-auto max-h-[28rem] overflow-y-auto custom-scrollbar">
      <table className="w-full min-w-[560px] text-left text-sm border-separate border-spacing-0">
        <thead className="sticky top-0 z-10">
          <tr>
            <th scope="col" className={TH}>Demanda</th>
            <th scope="col" className={TH}>Cliente</th>
            <th scope="col" className={TH}>Responsável</th>
            <th scope="col" className={TH}>Etapa</th>
            <th scope="col" className={TH}>Prazo</th>
            {showOverdueDays && <th scope="col" className={`${TH} text-right`}>Atraso</th>}
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => {
            const days = showOverdueDays ? getTaskOverdueDays(task) : 0;
            const weight = taskWeight(task);
            const cell = `py-3 px-4 border-b ${tone === 'danger' ? '!border-danger/20' : '!border-line'}`;
            return (
              <tr key={task.id} className="hover:bg-panel/60 transition-colors">
                <td className={`${cell} max-w-[300px]`}>
                  <button
                    type="button"
                    onClick={() => onOpen(task)}
                    title="Abrir demanda"
                    className="block max-w-full truncate font-semibold text-white hover:text-brand text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-brand rounded"
                  >
                    {task.title}
                  </button>
                  {weight > 1 && <span className="text-xs text-fg-muted">{weight} pontos · conta como {weight}</span>}
                </td>
                <td className={`${cell} text-fg-muted whitespace-nowrap`}>{task.projectName || 'Sem cliente'}</td>
                <td className={`${cell} text-fg-muted whitespace-nowrap`}>{task.assigneeName || 'Sem responsável'}</td>
                <td className={`${cell} text-fg-muted whitespace-nowrap`}>{statusLabel(task.status)}</td>
                <td className={`${cell} text-fg-muted whitespace-nowrap tabular-nums`}>{formatDueDate(task.dueDate)}</td>
                {showOverdueDays && (
                  <td className={`${cell} text-right font-semibold text-danger whitespace-nowrap tabular-nums`}>
                    {days} {days === 1 ? 'dia' : 'dias'}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
