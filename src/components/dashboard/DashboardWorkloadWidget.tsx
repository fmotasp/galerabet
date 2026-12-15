import React, { useState } from 'react';
import { Employee } from '../../types';
import { Avatar, Panel, PanelHeader } from '../ui';
import { WorkloadMemberItem } from './dashboardUtils';

interface DashboardWorkloadWidgetProps {
  workloadMembers: WorkloadMemberItem[];
  totalBacklogCount: number;
  onSelectEmployee: (emp: Employee) => void;
}

// Reflete o cálculo de computeWorkloadMembers/getActiveWorkloadCount (dashboardUtils.ts)
const WORKLOAD_HELP_TEXT =
  'Demandas ativas são as atribuídas à pessoa que ainda não estão em aprovação, revisão, postagem ou concluídas. A capacidade ideal vem do cadastro de cada colaborador (mínimo de 2). A sugestão de distribuição prioriza criativos com capacidade ociosa.';

export const DashboardWorkloadWidget: React.FC<DashboardWorkloadWidgetProps> = React.memo(
  ({ workloadMembers, totalBacklogCount, onSelectEmployee }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const [isHelpOpen, setIsHelpOpen] = useState(false);

    return (
      <Panel>
        <PanelHeader
          title={
            <span className="inline-flex items-center gap-1.5">
              Carga de Trabalho da Equipe
              {/* Botão em vez de title=: o title não aparece com toque no celular */}
              <button
                type="button"
                onClick={() => setIsHelpOpen((v) => !v)}
                aria-expanded={isHelpOpen}
                aria-label="Como a capacidade é calculada"
                title={WORKLOAD_HELP_TEXT}
                className="shrink-0 flex items-center justify-center w-6 h-6 sm:w-4 sm:h-4 rounded-full bg-panel text-fg-muted text-[11px] cursor-help font-normal"
              >
                ?
              </button>
            </span>
          }
          subtitle="Capacidade ativa e sugestões de distribuição do Backlog"
          action={
            totalBacklogCount > 0 ? (
              <span className="inline-flex items-center rounded-full bg-brand-soft text-brand px-3 py-1.5 text-[13px] leading-[19px] font-medium whitespace-nowrap">
                {totalBacklogCount} no Backlog
              </span>
            ) : undefined
          }
        />

        {isHelpOpen && (
          <p className="mt-4 text-xs text-fg-muted bg-panel rounded-xl p-3 leading-relaxed">
            {WORKLOAD_HELP_TEXT}
          </p>
        )}

        <div className="mt-3">
          {workloadMembers.length === 0 ? (
            <div className="text-center py-6 text-xs text-fg-muted">
              Nenhum designer ou video maker ativo encontrado.
            </div>
          ) : (
            (isExpanded ? workloadMembers : workloadMembers.slice(0, 5)).map(
              ({ emp, totalDemands, activeDemands, availableCapacity, maxIdealCapacity }) => {
                const percentUsed = Math.min(
                  100,
                  Math.round((activeDemands / maxIdealCapacity) * 100)
                );

                const state =
                  availableCapacity > 0 ? 'free' : activeDemands === maxIdealCapacity ? 'full' : 'over';

                const suggestion =
                  state === 'free'
                    ? `Pode receber até +${availableCapacity} ${availableCapacity === 1 ? 'demanda' : 'demandas'}`
                    : state === 'full'
                    ? 'Carga ideal atingida (0 vagas)'
                    : `Sobrecarga (+${activeDemands - maxIdealCapacity} acima do limite)`;

                const textTone =
                  state === 'free' ? 'text-positive' : state === 'full' ? 'text-gold' : 'text-danger';
                const barTone =
                  state === 'free' ? 'bg-brand-gradient' : state === 'full' ? 'bg-gold' : 'bg-danger';

                return (
                  <div
                    key={emp.id}
                    id={`workload-member-${emp.id}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectEmployee(emp)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectEmployee(emp);
                      }
                    }}
                    className="group flex flex-wrap sm:flex-nowrap items-center gap-x-4 gap-y-2 py-4 cursor-pointer min-w-0"
                  >
                    {/* Pessoa */}
                    <div className="flex items-center gap-3 min-w-0 flex-1 sm:flex-none sm:w-[244px]">
                      <Avatar
                        src={emp.avatarUrl}
                        name={emp.name}
                        alt={emp.name}
                        size="md"
                        className="!w-8 !h-8 shrink-0 [&>div]:bg-brand-gradient [&>div]:border-0 [&>div]:text-on-ink [&>div]:font-medium [&>div]:text-xs"
                      />
                      <div className="min-w-0">
                        <div className="text-sm leading-[21px] font-semibold text-white truncate group-hover:text-brand transition-colors">
                          {emp.name}
                        </div>
                        <div className="text-xs leading-[17px] text-fg-muted truncate">
                          {emp.role || 'Colaborador'}
                        </div>
                      </div>
                    </div>

                    {/* Totais */}
                    <div className="w-[88px] shrink-0">
                      <div
                        className="text-[13px] leading-[19px] font-medium text-white"
                        title="Total de demandas atribuídas"
                      >
                        {totalDemands} total
                      </div>
                      <div className="text-xs leading-[17px] text-fg-muted" title="Demandas ativas em produção">
                        {activeDemands} ativas
                      </div>
                    </div>

                    {/* Sugestão + barra de capacidade */}
                    <div className="w-full sm:w-auto sm:flex-1 min-w-0 space-y-2">
                      <p className={`text-xs leading-[17px] ${textTone}`}>
                        Sugestão de Alocação: {suggestion}
                      </p>
                      <div className="w-full h-2 bg-panel rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${barTone}`}
                          style={{
                            width: `${
                              activeDemands === 0 ? 0 : Math.min(100, Math.max(5, percentUsed))
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              }
            )
          )}
        </div>

        {/* Ver mais / menos colaboradores */}
        {workloadMembers.length > 5 && (
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="mt-2 text-sm font-medium text-brand hover:brightness-125 transition cursor-pointer"
          >
            {isExpanded
              ? 'Mostrar menos colaboradores'
              : `Ver mais colaboradores (+${workloadMembers.length - 5})`}
          </button>
        )}
      </Panel>
    );
  }
);

DashboardWorkloadWidget.displayName = 'DashboardWorkloadWidget';
