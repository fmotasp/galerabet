import React from 'react';
import { Plus } from 'lucide-react';
import { Button, PageHeader, Segmented } from '../ui';
import { DashboardFilter } from './dashboardUtils';

interface DashboardHeaderProps {
  activeFilter: DashboardFilter;
  onFilterChange: (filter: DashboardFilter) => void;
  onNewTaskClick: () => void;
}

const FILTER_OPTIONS: { value: DashboardFilter; label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'mine', label: 'Minhas' },
  { value: 'flagged', label: 'Com alerta' },
];

export const DashboardHeader: React.FC<DashboardHeaderProps> = React.memo(
  ({ activeFilter, onFilterChange, onNewTaskClick }) => {
    return (
      <PageHeader
        title="Painel Geral"
        subtitle="Visão executiva e métricas em tempo real"
        actions={
          // No celular os filtros e o botão ficam lado a lado (sem quebrar linha)
          <div className="flex items-center justify-between sm:justify-start gap-2 sm:gap-3 flex-nowrap w-full sm:w-auto">
            <Segmented
              options={FILTER_OPTIONS}
              value={activeFilter}
              onChange={onFilterChange}
              ariaLabel="Filtrar tarefas do painel"
              className="min-w-0 shrink [&>button]:max-sm:px-2.5"
            />
            <Button
              id="btn-dashboard-new-task"
              onClick={onNewTaskClick}
              leftIcon={<Plus className="w-4 h-4 stroke-[2.5]" />}
              className="whitespace-nowrap shrink-0 max-sm:!px-3.5"
              aria-label="Nova tarefa"
            >
              Nova tarefa
            </Button>
          </div>
        }
      />
    );
  }
);

DashboardHeader.displayName = 'DashboardHeader';
