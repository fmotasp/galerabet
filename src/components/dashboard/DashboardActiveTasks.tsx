import React, { useMemo, useState } from 'react';
import { Plus, CheckSquare, Clock, CircleAlert } from 'lucide-react';
import { Task } from '../../types';
import { Panel, PanelHeader, RoundIconButton } from '../ui';
import { Avatar } from '../ui/Avatar';
import { useEmployees } from '../../context/EmployeesContext';
import { formatTaskDueDate } from '../tasks/TaskKanbanCard';
import {
  isTaskOverdue,
  isTaskCompleted,
  getTaskOverdueDays,
} from '../../lib/taskDateUtils';

interface DashboardActiveTasksProps {
  tasks: Task[];
  isLoading?: boolean;
  onTaskClick: (task: Task) => void;
  onAddTaskClick: () => void;
}

/*
 * Tons de status do Figma (RSP escuro): cor do ponto/quadradinho + fundo suave da etiqueta.
 * As cores ficam em classes inteiras para o Tailwind encontrá-las.
 */
type StatusTone = { label: string; square: string; dot: string; soft: string };

const TONES = {
  producao: { square: 'bg-[#FF6A33]', dot: 'bg-[#FF6A33]', soft: 'bg-[#FF6A33]/15' },
  aprovacao: { square: 'bg-[#FBBF24]', dot: 'bg-[#FBBF24]', soft: 'bg-[#FBBF24]/15' },
  ajustes: { square: 'bg-danger', dot: 'bg-danger', soft: 'bg-danger-soft' },
  sucesso: { square: 'bg-positive', dot: 'bg-positive', soft: 'bg-positive/15' },
  backlog: { square: 'bg-[#94A3B8]', dot: 'bg-[#94A3B8]', soft: 'bg-[#94A3B8]/15' },
} as const;

// Mesma lógica de rótulos de antes; só a aparência mudou.
const getStatusTone = (task: Task): StatusTone => {
  if (isTaskCompleted(task)) return { label: 'Concluída', ...TONES.sucesso };
  switch (task.status) {
    case 'in_progress':
      return { label: 'Em progresso', ...TONES.producao };
    case 'in_review':
      return { label: 'Em Aprovação', ...TONES.aprovacao };
    case 'overdue':
      return isTaskOverdue(task)
        ? { label: 'Atrasada', ...TONES.ajustes }
        : { label: 'Em progresso', ...TONES.producao };
    case 'blocked':
      return { label: 'Bloqueada', ...TONES.backlog };
    case 'backlog':
    default:
      return { label: 'Backlog', ...TONES.backlog };
  }
};

const StatusPill: React.FC<{ tone: Pick<StatusTone, 'dot' | 'soft'>; label: string; className?: string }> = ({
  tone,
  label,
  className = '',
}) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] leading-[19px] font-medium text-white whitespace-nowrap ${tone.soft} ${className}`}
  >
    <span className={`h-2 w-2 rounded-full shrink-0 ${tone.dot}`} />
    {label}
  </span>
);

export const DashboardActiveTasks: React.FC<DashboardActiveTasksProps> = React.memo(
  ({ tasks, isLoading, onTaskClick, onAddTaskClick }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const { employees } = useEmployees();

    // Foto do responsável: a do cadastro do colaborador (mais atualizada) ou a do membro da tarefa
    const getAssigneePhoto = (task: Task): string | undefined => {
      const name = task.assigneeName?.toLowerCase().trim();
      const emp = employees.find(
        (e) =>
          (task.assigneeId && e.id === task.assigneeId) ||
          (name && e.name?.toLowerCase().trim() === name)
      );
      const member = task.members?.find(
        (m) => (task.assigneeId && m.id === task.assigneeId) || (name && m.name?.toLowerCase().trim() === name)
      );
      return emp?.avatarUrl || member?.avatarUrl || undefined;
    };

    // "Tarefas Ativas": exclui concluídas/aprovadas/postadas (as tarefas já chegam
    // ordenadas por movimentação mais recente) e mostra no máximo as 20 primeiras
    const activeTasks = useMemo(() => tasks.filter((t) => !isTaskCompleted(t)), [tasks]);
    const limitedTasks = activeTasks.slice(0, 20);

    return (
      <Panel>
        <PanelHeader
          title="Tarefas Ativas"
          subtitle={`${activeTasks.length} ${activeTasks.length === 1 ? 'tarefa' : 'tarefas'}`}
          action={
            <RoundIconButton
              onClick={onAddTaskClick}
              className="bg-transparent border border-line hover:bg-panel"
              title="Adicionar tarefa"
              aria-label="Adicionar tarefa"
            >
              <Plus className="w-4 h-4" />
            </RoundIconButton>
          }
        />

        {/* Linhas de tarefas */}
        <div className="mt-4">
          {isLoading ? (
            // Skeleton Loaders
            Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-3 py-3 border-b border-line last:border-b-0 animate-pulse"
              >
                <div className="flex items-center gap-3 w-1/2">
                  <div className="w-2.5 h-2.5 rounded-[3px] bg-line-strong shrink-0" />
                  <div className="space-y-1.5 w-3/4">
                    <div className="h-3.5 bg-line-strong rounded w-full" />
                    <div className="h-3 bg-line rounded w-1/2" />
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="w-6 h-6 rounded-full bg-line-strong" />
                  <div className="h-6 bg-line-strong rounded-full w-24" />
                </div>
              </div>
            ))
          ) : limitedTasks.length === 0 ? (
            <div className="py-12 text-center flex flex-col items-center">
              <CheckSquare className="w-10 h-10 mb-2 text-fg-subtle" />
              <span className="text-white font-semibold text-sm">Nenhuma tarefa ativa</span>
              <span className="text-fg-muted text-xs mt-1">
                Todas as tarefas deste filtro estão concluídas ou vazias.
              </span>
            </div>
          ) : (
            (isExpanded ? limitedTasks : limitedTasks.slice(0, 7)).map((task) => {
              const tone = getStatusTone(task);
              const overdueDays = getTaskOverdueDays(task);
              const firstLabel =
                task.labels && task.labels.length > 0
                  ? task.labels[0]
                  : task.category
                  ? { name: task.category.split(',')[0].trim() }
                  : null;
              const clientName =
                firstLabel && firstLabel.name && firstLabel.name !== 'Geral' ? firstLabel.name : null;

              return (
                <div
                  key={task.id}
                  id={`task-row-${task.id}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => onTaskClick(task)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onTaskClick(task);
                    }
                  }}
                  className="group flex items-center gap-3 sm:gap-4 py-3 border-b border-line last:border-b-0 cursor-pointer"
                >
                  {/* Quadradinho de status + título e cliente */}
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <span className={`w-2.5 h-2.5 rounded-[3px] shrink-0 ${tone.square}`} />
                    <div className="min-w-0">
                      <div className="text-sm leading-[21px] font-semibold text-white truncate group-hover:text-brand transition-colors">
                        {task.title}
                      </div>
                      {clientName && (
                        <div className="text-xs leading-[17px] text-fg-muted truncate">{clientName}</div>
                      )}
                    </div>
                  </div>

                  {/* Responsável */}
                  {(() => {
                    const photo = getAssigneePhoto(task);
                    return photo ? (
                      <Avatar
                        src={photo}
                        name={task.assigneeName}
                        alt={task.assigneeName || 'Responsável'}
                        size="xs"
                        title={task.assigneeName}
                      />
                    ) : (
                      <div
                        className="w-6 h-6 rounded-full bg-brand-gradient text-on-ink font-medium text-[10px] flex items-center justify-center shrink-0"
                        title={task.assigneeName}
                      >
                        {task.assigneeInitials}
                      </div>
                    );
                  })()}

                  {/* Prazo (ou atraso) */}
                  <div
                    className={`hidden sm:flex items-center gap-1.5 w-[118px] shrink-0 text-[13px] leading-[19px] ${
                      overdueDays > 0 ? 'text-danger' : 'text-fg-muted'
                    }`}
                  >
                    {overdueDays > 0 ? (
                      <>
                        <CircleAlert className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} />
                        <span className="truncate">Atrasada ({overdueDays}d)</span>
                      </>
                    ) : (
                      <>
                        <Clock className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} />
                        <span className="truncate" title={task.dueDate || undefined}>{formatTaskDueDate(task.dueDate)}</span>
                      </>
                    )}
                  </div>

                  {/* Etiqueta de status */}
                  <div className="flex justify-end shrink-0 sm:w-[136px]">
                    {overdueDays > 0 ? (
                      <>
                        {/* No celular a coluna de prazo some: o atraso vai na etiqueta */}
                        <StatusPill tone={TONES.ajustes} label={`Atrasada (${overdueDays}d)`} className="sm:hidden" />
                        <StatusPill tone={tone} label={tone.label} className="hidden sm:inline-flex" />
                      </>
                    ) : (
                      <StatusPill tone={tone} label={tone.label} />
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Ver mais / menos tarefas */}
        {limitedTasks.length > 7 && (
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="mt-3 text-sm font-medium text-brand hover:brightness-125 transition cursor-pointer"
          >
            {isExpanded ? 'Mostrar menos tarefas' : `Ver mais tarefas (+${limitedTasks.length - 7})`}
          </button>
        )}
      </Panel>
    );
  }
);

DashboardActiveTasks.displayName = 'DashboardActiveTasks';
