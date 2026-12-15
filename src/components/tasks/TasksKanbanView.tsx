import React, { useState, useRef, useEffect } from 'react';
import { Plus, CheckCheck, SquareKanban } from 'lucide-react';
import { Task, TaskStatus, Project, SpineStatusConfig } from '../../types';
import { TaskKanbanCard } from './TaskKanbanCard';

export interface TasksKanbanColumn {
  id: TaskStatus;
  label: string;
  color: string;
  bg: string;
  dotColor?: string;
}

export interface TasksKanbanViewProps {
  columns: TasksKanbanColumn[];
  filteredTasks: Task[];
  projects: Project[];
  spineStatuses: SpineStatusConfig[];
  isLoadingTasks?: boolean;
  getTaskNumericTimestamp: (t: Task) => number;
  getLabelColorHex: (labelName: string, labelColor?: string) => { bg: string; text: string; border: string };
  getTaskCardBgStyle: (task: Task, projects: Project[]) => { className: string; style?: React.CSSProperties };
  moveTaskStatus: (taskId: string, newStatus: TaskStatus) => void;
  moveAllBacklogToDoneLocally: () => void;
  setIsNewTaskModalOpen: (open: boolean) => void;
  setEditingTask: (task: Task) => void;
  updateTask: (id: string, updates: Partial<Task>) => Promise<void>;
  addTask: (newTaskData: Omit<Task, 'id' | 'createdAt'>) => Promise<Task>;
}

export const TasksKanbanView: React.FC<TasksKanbanViewProps> = React.memo(({
  columns,
  filteredTasks,
  projects,
  spineStatuses,
  isLoadingTasks,
  getTaskNumericTimestamp,
  getLabelColorHex,
  getTaskCardBgStyle,
  moveTaskStatus,
  moveAllBacklogToDoneLocally,
  setIsNewTaskModalOpen,
  setEditingTask,
  updateTask,
  addTask,
}) => {
  const kanbanRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);

  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumnId, setDragOverColumnId] = useState<string | null>(null);

  // Região aria-live: leitores de tela anunciam o resultado de movimentos feitos pelo teclado
  const [liveMessage, setLiveMessage] = useState('');
  const announce = (message: string) => {
    setLiveMessage('');
    setTimeout(() => setLiveMessage(message), 50);
  };

  // Celular: uma coluna por vez, escolhida por abas (o quadro largo não cabe em 375 px)
  const [mobileColumnId, setMobileColumnId] = useState<string | null>(null);
  const columnsWithTasks = columns
    .map((col) => ({ col, count: filteredTasks.filter((t) => t.status === col.id).length }))
    .filter((c) => c.count > 0);
  const activeMobileId = columnsWithTasks.find((c) => c.col.id === mobileColumnId)?.col.id ?? columnsWithTasks[0]?.col.id;

  // "Concluir Tudo" move muitas tarefas de uma vez: exige um segundo clique e se cancela sozinho
  const [isConfirmingCompleteAll, setIsConfirmingCompleteAll] = useState(false);
  useEffect(() => {
    if (!isConfirmingCompleteAll) return;
    const timer = setTimeout(() => setIsConfirmingCompleteAll(false), 5000);
    return () => clearTimeout(timer);
  }, [isConfirmingCompleteAll]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!kanbanRef.current) return;
    // Only initiate canvas drag if clicking background (not buttons/inputs/cards click)
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('input') || target.closest('select')) return;
    // Em cima de um card quem manda é o arrastar do card: o preventDefault do arrasto do quadro
    // cancela o drag nativo no WebKit (Safari e app de Mac)
    if (target.closest('[draggable="true"]')) return;
    setIsDragging(true);
    setStartX(e.pageX - kanbanRef.current.offsetLeft);
    setScrollLeft(kanbanRef.current.scrollLeft);
  };

  const handleMouseLeave = () => {
    setIsDragging(false);
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !kanbanRef.current) return;
    e.preventDefault();
    const x = e.pageX - kanbanRef.current.offsetLeft;
    const walk = (x - startX) * 1.5;
    kanbanRef.current.scrollLeft = scrollLeft - walk;
  };

  const draggedTask = draggedTaskId ? filteredTasks.find((t) => t.id === draggedTaskId) : undefined;

  return (
    <>
    <div aria-live="polite" role="status" className="sr-only">{liveMessage}</div>
    <div role="tablist" aria-label="Colunas do quadro" className="sm:hidden flex gap-2 overflow-x-auto no-scrollbar pb-2 shrink-0">
      {columnsWithTasks.map(({ col, count }) => (
        <button
          key={col.id}
          type="button"
          role="tab"
          aria-selected={col.id === activeMobileId}
          onClick={() => setMobileColumnId(col.id)}
          className={`shrink-0 flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
            col.id === activeMobileId ? 'bg-ink text-on-ink' : 'bg-surface text-white'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full bg-current shrink-0 ${col.color}`}
            style={col.dotColor ? { backgroundColor: col.dotColor } : undefined}
            aria-hidden="true"
          />
          {col.label} <span className="opacity-70 tabular-nums">{count}</span>
        </button>
      ))}
    </div>
    <div
      ref={kanbanRef}
      onMouseDown={handleMouseDown}
      onMouseLeave={handleMouseLeave}
      onMouseUp={handleMouseUp}
      onMouseMove={handleMouseMove}
      className="flex gap-4 overflow-x-auto pb-4 items-start no-scrollbar select-none cursor-grab active:cursor-grabbing w-full flex-1 min-h-0"
    >
      {columns.map((col) => {
        const columnTasks = filteredTasks
          .filter((t) => t.status === col.id)
          // Última movida/criada primeiro: qualquer mudança de status (arrastar, menu, teclado) vai para o topo
          .sort((a, b) => getTaskNumericTimestamp(b) - getTaskNumericTimestamp(a));

        const isDragOver = dragOverColumnId === col.id;
        // Lugar de soltar no topo (é lá que a tarefa movida aparece); não aparece na própria coluna da tarefa
        const showDropSlot = isDragOver && !!draggedTask && draggedTask.status !== col.id;
        const isEmpty = columnTasks.length === 0 && !isLoadingTasks;

        return (
          <div
            key={col.id}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              if (dragOverColumnId !== col.id) {
                setDragOverColumnId(col.id);
              }
            }}
            onDragLeave={(e) => {
              // Só reseta se estiver saindo do container principal da coluna
              if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                setDragOverColumnId(null);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragOverColumnId(null);
              const taskId = e.dataTransfer.getData('text/plain') || draggedTaskId;
              if (taskId) {
                moveTaskStatus(taskId, col.id);
              }
              setDraggedTaskId(null);
            }}
            className={`${col.id === activeMobileId ? 'flex' : 'hidden sm:flex'} w-full sm:w-[272px] shrink-0 sm:min-w-[272px] rounded-[24px] p-3 max-h-full flex-col bg-column transition-shadow duration-200 ${
              isDragOver ? 'ring-2 ring-brand' : ''
            }`}
          >
            <div className="flex flex-col flex-1 min-h-0 overflow-hidden animate-in fade-in duration-300">
              {/* Column Header */}
              <div className="flex items-center justify-between gap-2 mb-3 px-1 pt-1 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-2.5 h-2.5 rounded-full bg-current shrink-0 ${col.color}`}
                    style={col.dotColor ? { backgroundColor: col.dotColor } : undefined}
                    aria-hidden="true"
                  />
                  <span className="text-[15px] leading-[22px] font-semibold text-white truncate">{col.label}</span>
                  <span className="shrink-0 min-w-[20px] h-5 px-1.5 rounded-full bg-brand-gradient text-white text-[11px] font-semibold flex items-center justify-center tabular-nums">
                    {columnTasks.length}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {col.id === 'backlog' && columnTasks.length > 0 && (
                    isConfirmingCompleteAll ? (
                      <div className="flex items-center gap-1" role="alertdialog" aria-label="Confirmar conclusão de todas as tarefas do Backlog">
                        <button
                          type="button"
                          autoFocus
                          onClick={() => {
                            setIsConfirmingCompleteAll(false);
                            moveAllBacklogToDoneLocally();
                          }}
                          className="flex items-center gap-1 text-xs font-semibold text-white bg-brand-gradient hover:brightness-110 px-2 py-1 rounded-full transition-all focus-visible:outline-2 focus-visible:outline-brand"
                        >
                          <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Concluir {columnTasks.length} {columnTasks.length === 1 ? 'tarefa' : 'tarefas'}?</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsConfirmingCompleteAll(false)}
                          className="text-xs font-semibold text-fg-muted hover:text-white px-2 py-1 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-brand"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setIsConfirmingCompleteAll(true)}
                        className="flex items-center justify-center w-7 h-7 shrink-0 text-positive bg-positive/15 hover:bg-positive/25 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-brand"
                        title="Concluir Tudo: mover todas as tarefas do Backlog para Concluídas"
                        aria-label="Concluir Tudo"
                      >
                        <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="sr-only">Concluir Tudo</span>
                      </button>
                    )
                  )}
                  <button
                    type="button"
                    onClick={() => setIsNewTaskModalOpen(true)}
                    className="text-white/90 hover:text-white p-1 rounded-full hover:bg-line transition-colors focus-visible:outline-2 focus-visible:outline-brand cursor-pointer"
                    title="Adicionar tarefa nesta coluna"
                    aria-label="Adicionar tarefa nesta coluna"
                  >
                    <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Cards in this column */}
              <div className="flex flex-col gap-2 flex-1 min-h-0 overflow-y-auto no-scrollbar pb-1">
                {showDropSlot && (
                  <div className="shrink-0 h-24 rounded-[18px] border-2 border-dashed border-brand bg-brand-soft flex items-center justify-center text-[13px] font-medium text-white">
                    Soltar aqui
                  </div>
                )}
                {isLoadingTasks ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="shrink-0 w-full bg-card rounded-[18px] animate-pulse p-4 flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <div className="w-24 h-3 bg-line rounded-full" />
                        <div className="w-12 h-5 bg-line rounded-full" />
                      </div>
                      <div className="w-3/4 h-3.5 bg-line rounded-full" />
                      <div className="flex gap-1">
                        <div className="w-14 h-5 bg-line rounded-md" />
                        <div className="w-12 h-5 bg-line rounded-md" />
                      </div>
                      <div className="w-full h-1.5 bg-line rounded-full" />
                      <div className="flex justify-between items-center">
                        <div className="flex -space-x-2">
                          <div className="w-7 h-7 bg-line rounded-full ring-2 ring-card" />
                          <div className="w-7 h-7 bg-line rounded-full ring-2 ring-card" />
                        </div>
                        <div className="w-16 h-5 bg-line rounded-full" />
                      </div>
                    </div>
                  ))
                ) : isEmpty && !showDropSlot ? (
                  <div
                    className={`shrink-0 h-[108px] rounded-[18px] border-2 border-dashed flex flex-col items-center justify-center gap-2 text-[13px] transition-colors ${
                      isDragOver ? 'border-brand bg-brand-soft text-white' : 'border-line-strong text-fg-muted'
                    }`}
                  >
                    <SquareKanban className="w-5 h-5 text-fg-subtle" aria-hidden="true" />
                    <span>{isDragOver ? 'Soltar aqui' : 'Arraste uma demanda para cá'}</span>
                  </div>
                ) : (
                  columnTasks.map((task) => (
                  <TaskKanbanCard
                    key={task.id}
                    task={task}
                    projects={projects}
                    spineStatuses={spineStatuses}
                    getLabelColorHex={getLabelColorHex}
                    getTaskCardBgStyle={getTaskCardBgStyle}
                    isBeingDragged={draggedTaskId === task.id}
                    onDragStart={(e) => {
                      e.stopPropagation();
                      setDraggedTaskId(task.id);
                      e.dataTransfer.setData('text/plain', task.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragEnd={() => {
                      setDraggedTaskId(null);
                      setDragOverColumnId(null);
                    }}
                    onClick={() => setEditingTask(task)}
                    onKeyboardMove={(direction) => {
                      // Alt + ←/→ com o card focado: mesma ação do arrastar, para quem usa teclado
                      const target = columns[columns.findIndex((c) => c.id === col.id) + direction];
                      if (!target) return;
                      moveTaskStatus(task.id, target.id as TaskStatus);
                      announce(`Tarefa ${task.title} movida para ${target.label}`);
                      // O card é remontado na nova coluna: devolve o foco a ele
                      setTimeout(() => document.querySelector<HTMLElement>(`[data-task-id="${task.id}"]`)?.focus(), 150);
                    }}
                    onClone={(clonedTask) => setEditingTask(clonedTask)}
                    updateTask={updateTask}
                    addTask={addTask}
                  />
                )))}
              </div>

              {/* Adicionar demanda */}
              <button
                type="button"
                onClick={() => setIsNewTaskModalOpen(true)}
                className="shrink-0 mt-2 flex items-center gap-2.5 px-2 py-2 rounded-xl text-sm font-semibold text-white hover:bg-line transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-brand"
                title={`Adicionar tarefa em ${col.label}`}
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Adicionar demanda
              </button>
            </div>
          </div>
        );
      })}
    </div>
    </>
  );
});
