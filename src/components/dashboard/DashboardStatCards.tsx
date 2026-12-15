import React, { useState } from 'react';
import { SquareKanban, CircleCheck, CircleAlert } from 'lucide-react';
import { DashboardMetrics } from './dashboardUtils';

interface DashboardStatCardsProps {
  metrics: DashboardMetrics;
}

// Alturas fixas das barrinhas do ícone de tendência (decorativo, como no Figma)
const SPARK_BARS = [8, 14, 10, 18, 15, 22, 26];

const SparkBars: React.FC<{ className: string }> = ({ className }) => (
  <div className="flex items-end gap-[3px] h-[26px] shrink-0" aria-hidden="true">
    {SPARK_BARS.map((h, i) => (
      <span key={i} className={`w-[5px] rounded-full ${className}`} style={{ height: h }} />
    ))}
  </div>
);

export const DashboardStatCards: React.FC<DashboardStatCardsProps> = React.memo(
  ({ metrics }) => {
    const [isHelpOpen, setIsHelpOpen] = useState(false);

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {/* Cartão 1: Total de tarefas (neutro) */}
        <div className="rounded-panel bg-surface p-5 flex flex-col gap-3 min-w-0">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13px] leading-[19px] font-medium text-fg-muted">Total de tarefas</span>
            <SquareKanban className="w-4 h-4 text-white shrink-0" aria-hidden="true" />
          </div>
          <div className="flex items-end justify-between gap-3">
            <span className="text-5xl leading-[52px] font-light tracking-[-0.02em] text-white">
              {metrics.totalTasks}
            </span>
            <SparkBars className="bg-brand-gradient" />
          </div>
          <div className="flex items-center gap-1.5 text-xs leading-[17px] text-fg-muted min-w-0">
            <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-positive/15 text-positive text-[11px] font-medium shrink-0">
              {metrics.activeProjectsCount}
            </span>
            <span className="truncate">projetos ativos · Sprint atual</span>
          </div>
        </div>

        {/* Cartão 2: Concluídas (destaque em degradê) */}
        <div className="rounded-panel bg-brand-gradient p-5 flex flex-col gap-3 min-w-0 text-white">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13px] leading-[19px] font-medium text-white/90">Concluídas</span>
            <CircleCheck className="w-6 h-6 text-white shrink-0" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="flex items-end justify-between gap-3">
            <span className="text-5xl leading-[52px] font-light tracking-[-0.02em] text-white">
              {metrics.completedTasks}
            </span>
            <SparkBars className="bg-white" />
          </div>
          <div className="flex items-center gap-1.5 text-xs leading-[17px] text-white/90 min-w-0">
            <span className="inline-flex items-center justify-center h-5 px-1.5 rounded-full border border-white/90 text-[11px] font-medium shrink-0">
              {metrics.completionPercentage}%
            </span>
            <span className="truncate">concluído · Sprint atual</span>
          </div>
        </div>

        {/* Cartão 3: Atrasadas (alerta) */}
        <div className="rounded-panel bg-danger-soft p-5 flex flex-col gap-3 min-w-0 sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13px] leading-[19px] font-medium text-fg-muted">Atrasadas</span>
            <div className="relative group">
              {/* Botão (não só hover) para o popover abrir com toque no celular */}
              <button
                type="button"
                onClick={() => setIsHelpOpen((v) => !v)}
                onBlur={() => setIsHelpOpen(false)}
                aria-expanded={isHelpOpen}
                aria-label="Critérios de alerta"
                className="-m-1 p-1 rounded-full text-danger cursor-help hover:brightness-125 transition"
              >
                <CircleAlert className="w-6 h-6" strokeWidth={1.75} />
              </button>
              <div
                className={`absolute right-0 top-9 w-64 max-w-[calc(100vw-4rem)] p-3 bg-panel border border-line-strong rounded-xl shadow-2xl transition-all z-[999] pointer-events-none ${
                  isHelpOpen
                    ? 'opacity-100 visible'
                    : 'opacity-0 invisible group-hover:opacity-100 group-hover:visible'
                }`}
              >
                <p className="text-xs text-white font-semibold mb-1.5">Critérios de Alerta:</p>
                <ul className="text-[11px] text-fg-muted space-y-1.5 list-disc pl-3">
                  <li><strong className="text-danger">Atrasadas:</strong> Prazo previsto vencido</li>
                  <li><strong className="text-gold">Vencendo:</strong> Prazo é hoje, amanhã ou depois (D+2)</li>
                  <li><strong className="text-brand">Urgentes:</strong> Marcadas com estrela (Flag)</li>
                </ul>
                <p className="text-[11px] text-fg-subtle font-medium mt-2 border-t border-line pt-1.5 leading-tight">
                  * Ignora tarefas Concluídas ou já Em Aprovação.
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-end justify-between gap-3">
            <span className="text-5xl leading-[52px] font-light tracking-[-0.02em] text-danger">
              {metrics.overdueTasks}
            </span>
            <SparkBars className="bg-danger" />
          </div>
          <div className="flex items-center gap-1.5 text-xs leading-[17px] text-fg-muted min-w-0">
            <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full border border-danger text-danger text-[11px] font-medium shrink-0">
              {metrics.escalatedCount}
            </span>
            <span className="truncate">com alerta / pendência · Atenção</span>
          </div>
        </div>
      </div>
    );
  }
);

DashboardStatCards.displayName = 'DashboardStatCards';
