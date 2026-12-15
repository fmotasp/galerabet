import React from 'react';
import { MoreHorizontal } from 'lucide-react';
import { Panel, PanelHeader } from '../ui';
import { DashboardMetrics } from './dashboardUtils';

interface DashboardSprintOverviewProps {
  metrics: DashboardMetrics;
}

export const DashboardSprintOverview: React.FC<DashboardSprintOverviewProps> = React.memo(
  ({ metrics }) => {
    // Cores das fatias do Figma (status: produção, aprovação, ajustes, postar)
    const segments = [
      { key: 'done', label: 'Concluídas', value: metrics.completedTasks, dot: 'bg-[#FF6A33]', stroke: 'stroke-[#FF6A33]' },
      { key: 'overdue', label: 'Atrasadas', value: metrics.overdueTasks, dot: 'bg-[#FBBF24]', stroke: 'stroke-[#FBBF24]' },
      { key: 'progress', label: 'Em progresso', value: metrics.inProgressTasks, dot: 'bg-danger', stroke: 'stroke-danger' },
      { key: 'backlog', label: 'Backlog', value: metrics.backlogTasks, dot: 'bg-[#FF3D9E]', stroke: 'stroke-[#FF3D9E]' },
    ];

    // Rosca em fatias proporcionais, com um pequeno vão entre elas
    const radius = 40;
    const circumference = 2 * Math.PI * radius;
    const sum = segments.reduce((acc, s) => acc + Math.max(0, s.value), 0);
    const visible = segments.filter((s) => s.value > 0);
    const gap = visible.length > 1 ? 1.6 : 0;
    let offset = 0;
    const arcs = visible.map((s) => {
      const length = (s.value / sum) * circumference;
      const arc = { ...s, dash: Math.max(0, length - gap), offset };
      offset += length;
      return arc;
    });

    return (
      <Panel>
        <PanelHeader
          title="Visão Geral da Sprint"
          action={
            <button
              type="button"
              className="-m-1 p-1 rounded-full text-fg-muted hover:text-white transition-colors cursor-pointer"
              title="Mais opções"
              aria-label="Mais opções"
            >
              <MoreHorizontal className="w-5 h-5" />
            </button>
          }
        />

        <div className="flex flex-col items-center gap-6 mt-6">
          {/* Rosca */}
          <div className="relative w-[184px] h-[184px] flex items-center justify-center shrink-0">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
              {arcs.length === 0 ? (
                <circle cx="50" cy="50" r={radius} fill="transparent" strokeWidth="12" className="stroke-line" />
              ) : (
                arcs.map((a) => (
                  <circle
                    key={a.key}
                    cx="50"
                    cy="50"
                    r={radius}
                    fill="transparent"
                    strokeWidth="12"
                    strokeDasharray={`${a.dash} ${circumference - a.dash}`}
                    strokeDashoffset={-a.offset}
                    className={`${a.stroke} transition-all duration-1000 ease-out`}
                  />
                ))
              )}
            </svg>
            <div className="absolute flex flex-col items-center justify-center">
              <span className="text-2xl leading-8 font-bold tracking-[-0.01em] text-white">
                {metrics.completionPercentage}%
              </span>
              <span className="text-xs leading-[17px] text-fg-muted">concluído</span>
            </div>
          </div>

          {/* Legenda */}
          <div className="w-full space-y-1 px-5">
            {segments.map((s) => (
              <div key={s.key} className="flex items-center justify-between text-sm leading-[21px]">
                <div className="flex items-center gap-2.5 text-white">
                  <span className={`w-2.5 h-2.5 rounded-full ${s.dot}`} />
                  <span>{s.label}</span>
                </div>
                <span className="font-medium text-white">{s.value}</span>
              </div>
            ))}
          </div>
        </div>
      </Panel>
    );
  }
);

DashboardSprintOverview.displayName = 'DashboardSprintOverview';
