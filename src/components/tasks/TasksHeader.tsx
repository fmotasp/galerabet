import React from 'react';
import { Plus } from 'lucide-react';
import { PageHeader, Segmented, Button } from '../ui';

export interface TasksHeaderProps {
  viewMode: 'kanban' | 'list';
  onViewModeChange: (mode: 'kanban' | 'list') => void;
  onNewTask: () => void;
}

const VIEW_OPTIONS: Array<{ value: 'kanban' | 'list'; label: string }> = [
  { value: 'kanban', label: 'Quadro' },
  { value: 'list', label: 'Lista' },
];

export const TasksHeader: React.FC<TasksHeaderProps> = React.memo(({
  viewMode,
  onViewModeChange,
  onNewTask,
}) => {
  return (
    <>
      <PageHeader
        title="Tarefas"
        subtitle={viewMode === 'kanban' ? 'Quadro de demandas da equipe de criação' : 'Todas as demandas em lista'}
        actions={
          <>
            <Segmented
              ariaLabel="Modo de visualização"
              options={VIEW_OPTIONS}
              value={viewMode}
              onChange={onViewModeChange}
            />
            <Button
              id="btn-tasks-new-task"
              onClick={onNewTask}
              aria-label="Adicionar Nova Tarefa"
              leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
              className="hidden sm:inline-flex"
            >
              Nova Tarefa
            </Button>
          </>
        }
      />
      {/* Celular: o botão do cabeçalho some, então a ação principal vira um botão flutuante */}
      <button
        type="button"
        onClick={onNewTask}
        aria-label="Adicionar Nova Tarefa"
        className="sm:hidden fixed bottom-20 right-4 z-40 w-14 h-14 rounded-full bg-brand-gradient text-white shadow-lg flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
      >
        <Plus className="w-6 h-6" aria-hidden="true" />
      </button>
    </>
  );
});
