import React, { useEffect, useRef, useCallback } from 'react';
import {
  CheckSquare,
  ChevronDown,
  Download,
  Flag,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { Task, TaskStatus, Employee, SpineStatusConfig, Project } from '../../types';
import { getTaskOverdueDays } from '../../lib/taskDateUtils';
import { TaskMembersStack } from './TaskMembersStack';
import { confirmDialog } from '../../lib/dialogs';
import { usePermissions } from '../../hooks/usePermissions';
import { EmptyState } from '../ui/EmptyState';
import { Button, Restricted } from '../ui';
import { formatTaskDueDate, getTaskClientAndTags, getTaskPriorityBadge } from './TaskKanbanCard';

export interface TasksTableViewProps {
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  sortedTasks: Task[];
  paginatedTasks: Task[];
  visibleTasksCount: number;
  onLoadMore: () => void;
  exportTasksToCSV: () => void;
  sortBy: 'default' | 'title' | 'dueDate' | 'points';
  onSortByChange: (sort: 'default' | 'title' | 'dueDate' | 'points') => void;
  setIsNewTaskModalOpen: (open: boolean) => void;
  selectedClient: string;
  onClientClear: () => void;
  selectedMember: string;
  onMemberClear: () => void;
  onClearAllFilters: () => void;
  registeredClients: Array<{ id: string; name: string }>;
  employees: Employee[];
  /** Usado só para a cor do cliente na linha. */
  projects?: Project[];
  spineStatuses: SpineStatusConfig[];
  getSpineStatusConfig: (statusId: string) => { label: string; color?: string; bg?: string };
  moveTaskStatus: (taskId: string, newStatus: TaskStatus) => void;
  setEditingTask: (task: Task) => void;
  deleteTask: (taskId: string) => void;
}

// Fundo da pílula de status: a cor do status com pouca opacidade (só quando é hex)
const tintFromHex = (hex?: string): string | undefined =>
  hex && /^#[0-9a-f]{6}$/i.test(hex) ? `${hex}29` : undefined;

const thClass = 'bg-panel px-4 py-3 text-left first:rounded-l-[14px] last:rounded-r-[14px] whitespace-nowrap';
const thLabelClass = 'text-[11px] leading-[14px] font-semibold uppercase tracking-[0.06em] text-fg-muted';
const tdClass = 'px-4 py-3 border-b border-line align-middle transition-colors group-hover:bg-panel/50';

const checkboxClass =
  'appearance-none w-5 h-5 rounded-md border border-line-strong bg-transparent checked:bg-brand-gradient checked:border-transparent cursor-pointer align-middle focus-visible:outline-2 focus-visible:outline-brand';

export const TasksTableView: React.FC<TasksTableViewProps> = React.memo(({
  searchQuery,
  onSearchQueryChange,
  sortedTasks,
  paginatedTasks,
  visibleTasksCount,
  onLoadMore,
  exportTasksToCSV,
  sortBy,
  onSortByChange,
  setIsNewTaskModalOpen,
  selectedClient,
  onClientClear,
  selectedMember,
  onMemberClear,
  onClearAllFilters,
  registeredClients,
  employees,
  projects = [],
  spineStatuses,
  getSpineStatusConfig,
  moveTaskStatus,
  setEditingTask,
  deleteTask,
}) => {
  const canDeleteTask = usePermissions().can('tasks', 'delete');
  const sentinelRef = useRef<HTMLDivElement>(null);

  const handleObserver = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      const [entry] = entries;
      if (entry.isIntersecting && sortedTasks.length > visibleTasksCount) {
        onLoadMore();
      }
    },
    [sortedTasks.length, visibleTasksCount, onLoadMore]
  );

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(handleObserver, {
      root: null,
      rootMargin: '0px',
      threshold: 0.1,
    });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [handleObserver]);

  const hasActiveFilters = selectedClient !== 'all' || selectedMember !== 'all' || searchQuery !== '';

  // Cabeçalho que ordena: clique liga a ordenação; clique de novo volta à ordem padrão
  const renderSortHeader = (field: 'title' | 'dueDate', label: string) => (
    <button
      type="button"
      onClick={() => onSortByChange(sortBy === field ? 'default' : field)}
      className={`inline-flex items-center gap-1 cursor-pointer transition-colors text-[11px] leading-[14px] font-semibold uppercase tracking-[0.06em] ${
        sortBy === field ? 'text-white' : 'text-fg-muted hover:text-white'
      }`}
      title="Ordenar"
    >
      {label}
      <ChevronDown
        className={`w-3 h-3 transition-opacity ${sortBy === field ? 'opacity-100' : 'opacity-0'}`}
        aria-hidden="true"
      />
    </button>
  );

  const shownCount = Math.min(paginatedTasks.length, sortedTasks.length);

  return (
    <div className="flex flex-col gap-4 w-full">
      {/* Busca, filtros ativos e exportação */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-fg-muted absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              placeholder="Buscar demandas..."
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              className="w-full h-10 pl-10 pr-4 bg-surface border border-line rounded-full text-sm text-white placeholder:text-fg-subtle focus:outline-none focus:border-brand transition-colors"
            />
          </div>

          {hasActiveFilters && (
            <>
              {selectedClient !== 'all' && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface pl-3 pr-1.5 py-1.5 text-xs font-medium text-white">
                  Cliente: {registeredClients.find((c) => c.id === selectedClient)?.name || selectedClient}
                  <button
                    type="button"
                    onClick={onClientClear}
                    aria-label="Remover filtro de cliente"
                    className="w-5 h-5 rounded-full flex items-center justify-center text-fg-muted hover:text-white hover:bg-line cursor-pointer"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </span>
              )}
              {selectedMember !== 'all' && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface pl-3 pr-1.5 py-1.5 text-xs font-medium text-white">
                  Membro: {selectedMember === 'mine' ? 'Meus' : employees.find((e) => e.id === selectedMember)?.name || selectedMember}
                  <button
                    type="button"
                    onClick={onMemberClear}
                    aria-label="Remover filtro de membro"
                    className="w-5 h-5 rounded-full flex items-center justify-center text-fg-muted hover:text-white hover:bg-line cursor-pointer"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </span>
              )}
              <button
                type="button"
                onClick={onClearAllFilters}
                className="text-xs font-semibold text-brand hover:underline cursor-pointer px-1"
              >
                Limpar todos
              </button>
            </>
          )}
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={exportTasksToCSV}
          aria-label="Exportar tarefas para CSV"
          leftIcon={<Download className="w-4 h-4" aria-hidden="true" />}
          className="self-start sm:self-auto h-10 px-4"
        >
          Exportar
        </Button>
      </div>

      {/* Tabela */}
      <div className="rounded-panel bg-surface p-2">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left border-separate border-spacing-0">
            <thead>
              <tr>
                <th className={`${thClass} w-12`}>
                  <input type="checkbox" aria-label="Selecionar todas as tarefas" className={checkboxClass} />
                </th>
                <th className={thClass} aria-sort={sortBy === 'title' ? 'ascending' : undefined}>
                  {renderSortHeader('title', 'Demanda')}
                </th>
                <th className={`${thClass} w-[180px]`}>
                  <span className={thLabelClass}>Status</span>
                </th>
                <th className={`${thClass} w-[200px]`}>
                  <span className={thLabelClass}>Responsável</span>
                </th>
                <th className={`${thClass} w-[140px]`} aria-sort={sortBy === 'dueDate' ? 'ascending' : undefined}>
                  {renderSortHeader('dueDate', 'Prazo')}
                </th>
                <th className={`${thClass} w-[130px]`}>
                  <span className={thLabelClass}>Prioridade</span>
                </th>
                <th className={`${thClass} w-[96px]`}>
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody className="[&>tr:last-child>td]:border-b-0">
              {paginatedTasks.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center">
                    <EmptyState
                      icon={CheckSquare}
                      title="Nenhuma demanda encontrada"
                      description="Não há tarefas correspondentes aos filtros selecionados."
                      className="py-0"
                      action={
                        <Button size="sm" leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />} onClick={() => setIsNewTaskModalOpen(true)}>
                          Nova demanda
                        </Button>
                      }
                    />
                  </td>
                </tr>
              ) : (
                paginatedTasks.map((task) => {
                  const statusConfig = getSpineStatusConfig(task.status);
                  const spine = spineStatuses.find((s) => s.id === task.status);
                  const dotColor = spine?.dotColor;
                  const tint = tintFromHex(dotColor);

                  const { client, tags } = getTaskClientAndTags(task, projects);
                  const subtitle = [client?.name, ...tags].filter(Boolean).join(' · ');
                  const badge = getTaskPriorityBadge(task);
                  const overdueDays = getTaskOverdueDays(task);
                  const responsibleName =
                    task.assigneeName && task.assigneeName !== 'Sem membro'
                      ? task.assigneeName
                      : task.members?.[0]?.name;

                  return (
                    <tr
                      key={task.id}
                      onClick={() => setEditingTask(task)}
                      tabIndex={0}
                      aria-label={`Abrir tarefa: ${task.title}`}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setEditingTask(task);
                        }
                      }}
                      className="cursor-pointer group focus-visible:outline-2 focus-visible:outline-brand focus-visible:-outline-offset-2"
                    >
                      {/* Seleção */}
                      <td className={tdClass} onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" aria-label={`Selecionar tarefa ${task.title}`} className={checkboxClass} />
                      </td>

                      {/* Demanda: título + cliente · canal */}
                      <td className={tdClass}>
                        <div className="flex flex-col min-w-[200px]">
                          <span className="text-sm font-medium text-white leading-5">{task.title}</span>
                          {subtitle && <span className="text-xs text-fg-muted mt-0.5 truncate max-w-[360px]">{subtitle}</span>}
                        </div>
                      </td>

                      {/* Status (seletor em pílula) */}
                      <td className={tdClass} onClick={(e) => e.stopPropagation()}>
                        <div
                          className={`relative inline-flex items-center rounded-full max-w-full ${tint ? '' : 'bg-panel'}`}
                          style={tint ? { backgroundColor: tint } : undefined}
                        >
                          <span
                            className={`absolute left-2.5 w-1.5 h-1.5 rounded-full pointer-events-none ${dotColor ? '' : 'bg-fg-muted'}`}
                            style={dotColor ? { backgroundColor: dotColor } : undefined}
                            aria-hidden="true"
                          />
                          <select
                            value={task.status}
                            aria-label={`Status de ${task.title}`}
                            onChange={(e) => moveTaskStatus(task.id, e.target.value as TaskStatus)}
                            className="appearance-none bg-transparent pl-[22px] pr-7 py-1 text-xs font-medium text-white rounded-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand max-w-[160px] truncate"
                            title={statusConfig.label}
                          >
                            {spineStatuses.map((status) => (
                              <option key={status.id} value={status.id} className="bg-surface text-white">
                                {status.label}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="w-3 h-3 absolute right-2.5 pointer-events-none text-fg-muted" aria-hidden="true" />
                        </div>
                      </td>

                      {/* Responsável */}
                      <td className={tdClass}>
                        <div className="flex items-center gap-2 min-w-0">
                          <TaskMembersStack task={task} />
                          <span className={`text-[13px] truncate ${responsibleName ? 'text-white' : 'text-fg-subtle'}`}>
                            {responsibleName || 'Sem responsável'}
                          </span>
                        </div>
                      </td>

                      {/* Prazo */}
                      <td className={tdClass}>
                        <div className="flex flex-col gap-1">
                          {overdueDays > 0 ? (
                            <span
                              className="inline-flex w-fit items-center rounded-full bg-danger-soft text-danger px-2 py-0.5 text-xs font-medium whitespace-nowrap"
                              title={`Prazo previsto: ${task.dueDate}`}
                            >
                              Atrasada {overdueDays}d
                            </span>
                          ) : (
                            <span className="text-[13px] text-fg-muted whitespace-nowrap">{formatTaskDueDate(task.dueDate, true)}</span>
                          )}
                          {task.deliveredAt && (
                            <span className="text-xs text-positive whitespace-nowrap" title="Entregue em">
                              Entregue: {task.deliveredAt}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Prioridade */}
                      <td className={tdClass}>
                        {badge ? (
                          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${badge.className}`}>
                            <Flag className="w-3 h-3" aria-hidden="true" />
                            {badge.label}
                          </span>
                        ) : (
                          <span className="text-[13px] text-fg-subtle">—</span>
                        )}
                      </td>

                      {/* Ações */}
                      <td className={`${tdClass} text-right`} onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <Restricted allowed={canDeleteTask} align="right">
                          <button
                            type="button"
                            aria-label="Excluir Demanda"
                            onClick={async () => {
                              if (await confirmDialog({ message: 'Tem certeza que deseja excluir esta demanda?', tone: 'danger' })) {
                                deleteTask(task.id);
                              }
                            }}
                            className="w-8 h-8 rounded-full flex items-center justify-center text-fg-muted hover:text-danger hover:bg-danger-soft transition-all cursor-pointer sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
                            title="Excluir Demanda"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                          </Restricted>
                          <button
                            type="button"
                            aria-label="Visualizar Detalhes"
                            onClick={() => setEditingTask(task)}
                            className="w-8 h-8 rounded-full flex items-center justify-center text-fg-muted hover:text-white hover:bg-line transition-colors cursor-pointer"
                            title="Visualizar Detalhes"
                          >
                            <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Infinite Scroll Sentinel */}
      <div ref={sentinelRef} className="h-1 w-full" aria-hidden="true" />

      {/* Rodapé: contagem e carregamento contínuo */}
      {paginatedTasks.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 -mt-3">
          <span className="text-[13px] text-fg-muted">
            Mostrando 1–{shownCount} de {sortedTasks.length} {sortedTasks.length === 1 ? 'demanda' : 'demandas'}
          </span>
          {sortedTasks.length > visibleTasksCount ? (
            <span className="flex items-center gap-2 text-[13px] text-fg-muted">
              <span className="w-4 h-4 border-2 border-brand border-t-transparent rounded-full animate-spin" aria-hidden="true" />
              Carregando mais demandas...
            </span>
          ) : (
            <span className="text-[13px] text-fg-subtle">Fim da lista</span>
          )}
        </div>
      )}
    </div>
  );
});
