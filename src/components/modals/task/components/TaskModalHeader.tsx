import React from 'react';
import { X, Check, Link2, CalendarDays, AlertTriangle, Copy, Archive, Undo2, Loader2, MoreHorizontal, Trash2 } from 'lucide-react';
import { Task, SpineStatusConfig } from '../../../../types';
import { getTaskOverdueDays } from '../../../../lib/taskDateUtils';
import { getStatusLabel } from '../../../../lib/taskArchive';
import { RoundIconButton } from '../../../ui/Page';
import { Restricted } from '../../../ui/Restricted';
import { TaskModalFormData, TaskReferenceImage, TimelineActionItem } from '../types';

/*
 * Cabeçalho do modal de tarefa (página única, modo escuro): etiqueta de status e cliente
 * à esquerda; copiar, arquivar/restaurar, "⋯" (link e excluir) e fechar à direita.
 * O título da tarefa fica no corpo, logo abaixo.
 */
export const TaskModalHeader: React.FC<{
  editingTask: Task | null;
  formData: TaskModalFormData;
  setFormData: React.Dispatch<React.SetStateAction<TaskModalFormData>>;
  spineStatuses: SpineStatusConfig[];
  attachments: any[];
  referenceImages: TaskReferenceImage[];
  timelineActions: TimelineActionItem[];
  activeDrawerTab: 'details' | 'attachments' | 'history';
  setActiveDrawerTab: (tab: 'details' | 'attachments' | 'history') => void;
  copiedLink: boolean;
  handleShareTask: () => void;
  handleClose: () => void;
  /** Clientes marcados na tarefa (aparecem como "Cliente · canal" ao lado do status). */
  selectedLabels?: string[];
  /** Ações da tarefa (só ao editar): copiar, arquivar/restaurar e excluir. */
  onCopyTask?: () => void;
  onArchiveTask?: () => void;
  onRestoreTask?: () => void;
  onDeleteTask?: () => void;
  /** Sem permissão: o item aparece cinza e avisa ao clicar. */
  canDeleteTask?: boolean;
  isArchived?: boolean;
  pendingAction?: 'copy' | 'park' | 'restore' | null;
}> = ({
  editingTask,
  formData,
  spineStatuses,
  copiedLink,
  handleShareTask,
  handleClose,
  selectedLabels = [],
  onCopyTask,
  onArchiveTask,
  onRestoreTask,
  onDeleteTask,
  canDeleteTask = true,
  isArchived = false,
  pendingAction = null,
}) => {
  const statusConfig = spineStatuses.find((s) => s.id === formData.status);
  const statusLabel = getStatusLabel(formData.status, spineStatuses);
  const statusDot = statusConfig?.dotColor || '#E4007E';

  // "Cliente · canal": clientes marcados e etiquetas da tarefa
  const clientText =
    selectedLabels.join(', ') ||
    (formData.category && formData.category.toUpperCase().trim() !== 'GERAL' ? formData.category : '');
  const metaParts = [clientText, ...((editingTask?.tags || []).filter(Boolean) as string[])].filter(Boolean);

  // Data de Entrega (só aparece quando a tarefa foi entregue, como antes)
  const deliveredDate = (() => {
    const isReview =
      formData.status === 'in_review' ||
      formData.status.toLowerCase().includes('revis') ||
      statusLabel.toLowerCase().includes('revis');
    if (isReview) return null;

    const isDelivered =
      formData.status === 'done' ||
      formData.status === 'postar' ||
      formData.status.toLowerCase().includes('concl') ||
      formData.status.toLowerCase().includes('post') ||
      statusLabel.toLowerCase().includes('concl') ||
      statusLabel.toLowerCase().includes('post') ||
      statusLabel.toLowerCase().includes('entreg') ||
      Boolean(formData.deliveredAt);
    if (!isDelivered) return null;

    return formData.deliveredAt || new Date().toLocaleDateString('pt-BR');
  })();

  const overdueDays = getTaskOverdueDays({
    dueDate: formData.dueDate,
    status: formData.status,
    deliveredAt: formData.deliveredAt,
  });

  const [isMoreOpen, setIsMoreOpen] = React.useState(false);
  const moreRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!isMoreOpen) return;
    const onDown = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setIsMoreOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Fecha só o menu, não a tarefa
        e.preventDefault();
        e.stopImmediatePropagation();
        setIsMoreOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [isMoreOpen]);

  const busy = pendingAction !== null && pendingAction !== undefined;
  const iconBtn = 'active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed';
  const menuItem =
    'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-left transition-colors cursor-pointer';

  return (
    <div className="relative z-20 shrink-0 flex items-center gap-3 px-4 sm:px-6 py-3 sm:py-4 border-b border-line bg-surface">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        {/* Etiqueta de status: bolinha na cor da coluna + fundo suave */}
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-medium text-white shrink-0 max-w-[50%] sm:max-w-none"
          style={{ backgroundColor: `color-mix(in srgb, ${statusDot} 20%, transparent)` }}
        >
          <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: statusDot }} />
          <span className="truncate">{statusLabel}</span>
        </span>

        {editingTask ? (
          metaParts.length > 0 && (
            <span
              className="inline-flex items-center gap-1.5 rounded-full bg-panel px-2.5 py-1 text-[13px] font-medium text-white min-w-0"
              title={metaParts.join(' · ')}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-brand-gradient shrink-0" />
              <span className="truncate">{metaParts.join(' · ')}</span>
            </span>
          )
        ) : (
          <h2 className="text-[15px] leading-[22px] font-semibold text-white truncate">Criar Nova Tarefa</h2>
        )}

        {deliveredDate && (
          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-panel px-2.5 py-1 text-[13px] font-medium text-white shrink-0 select-none">
            <CalendarDays className="w-3.5 h-3.5 text-fg-muted shrink-0" />
            Entregue em {deliveredDate}
          </span>
        )}

        {overdueDays > 0 && (
          <span
            title={`Atrasado (${overdueDays} ${overdueDays === 1 ? 'dia' : 'dias'})`}
            className="inline-flex items-center gap-1.5 shrink-0 rounded-full bg-danger-soft px-2.5 py-1 text-[13px] font-semibold text-danger select-none"
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            {/* No celular fica só o ícone com os dias, para não espremer status e cliente */}
            <span className="sm:hidden tabular-nums">{overdueDays}d</span>
            <span className="hidden sm:inline">Atrasado ({overdueDays} {overdueDays === 1 ? 'dia' : 'dias'})</span>
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* No celular, Copiar e Arquivar ficam dentro do "⋯" para sobrar espaço para status e cliente */}
        <div className="hidden sm:flex items-center gap-2">
        {editingTask && onCopyTask && (
          <RoundIconButton
            aria-label="Copiar tarefa"
            title="Cria uma nova tarefa igual a esta no Backlog, sem prazo, comentários e anexos"
            onClick={onCopyTask}
            disabled={busy}
            className={iconBtn}
          >
            {pendingAction === 'copy' ? <Loader2 className="w-[18px] h-[18px] animate-spin" /> : <Copy className="w-[18px] h-[18px]" />}
          </RoundIconButton>
        )}

        {editingTask && (isArchived ? onRestoreTask : onArchiveTask) && (
          <RoundIconButton
            aria-label={isArchived ? 'Restaurar tarefa' : 'Arquivar tarefa'}
            title={isArchived ? 'Devolve a tarefa para a coluna em que ela estava antes de ser arquivada' : 'Move a tarefa para a coluna Arquivado'}
            onClick={isArchived ? onRestoreTask : onArchiveTask}
            disabled={busy}
            className={iconBtn}
          >
            {pendingAction === 'park' || pendingAction === 'restore' ? (
              <Loader2 className="w-[18px] h-[18px] animate-spin" />
            ) : isArchived ? (
              <Undo2 className="w-[18px] h-[18px]" />
            ) : (
              <Archive className="w-[18px] h-[18px]" />
            )}
          </RoundIconButton>
        )}

        </div>

        {editingTask && (
          <div ref={moreRef} className="relative">
            <RoundIconButton
              aria-label="Mais ações"
              aria-haspopup="menu"
              aria-expanded={isMoreOpen}
              title="Mais ações"
              onClick={() => setIsMoreOpen((v) => !v)}
              className={`${iconBtn} ${isMoreOpen ? '!bg-line' : ''}`}
            >
              <MoreHorizontal className="w-[18px] h-[18px]" />
            </RoundIconButton>
            {isMoreOpen && (
              <div
                data-menu
                role="menu"
                className="absolute right-0 top-full mt-2 z-50 min-w-[210px] bg-raised border border-line rounded-2xl shadow-2xl shadow-black/50 p-1.5 animate-in fade-in zoom-in-95 duration-100"
              >
                {onCopyTask && (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={busy}
                    onClick={() => {
                      setIsMoreOpen(false);
                      onCopyTask();
                    }}
                    className={`${menuItem} sm:hidden text-white hover:bg-panel disabled:opacity-50`}
                  >
                    <Copy className="w-4 h-4 text-fg-muted" />
                    Copiar tarefa
                  </button>
                )}
                {(isArchived ? onRestoreTask : onArchiveTask) && (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={busy}
                    onClick={() => {
                      setIsMoreOpen(false);
                      (isArchived ? onRestoreTask : onArchiveTask)?.();
                    }}
                    className={`${menuItem} sm:hidden text-white hover:bg-panel disabled:opacity-50`}
                  >
                    {isArchived ? <Undo2 className="w-4 h-4 text-fg-muted" /> : <Archive className="w-4 h-4 text-fg-muted" />}
                    {isArchived ? 'Restaurar tarefa' : 'Arquivar tarefa'}
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    handleShareTask();
                    setIsMoreOpen(false);
                  }}
                  className={`${menuItem} text-white hover:bg-panel`}
                >
                  {copiedLink ? <Check className="w-4 h-4 text-positive" /> : <Link2 className="w-4 h-4 text-fg-muted" />}
                  {copiedLink ? 'Link copiado' : 'Copiar link da tarefa'}
                </button>
                {onDeleteTask && (
                  <>
                    <div className="my-1 border-t border-line" />
                    <Restricted allowed={canDeleteTask} className="w-full">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsMoreOpen(false);
                          onDeleteTask();
                        }}
                        className={`${menuItem} text-danger hover:bg-danger-soft`}
                      >
                        <Trash2 className="w-4 h-4" />
                        Excluir tarefa
                      </button>
                    </Restricted>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        <RoundIconButton
          aria-label="Fechar painel lateral"
          onClick={handleClose}
          className="active:scale-95"
          title="Fechar"
        >
          <X className="w-[18px] h-[18px]" />
        </RoundIconButton>
      </div>
    </div>
  );
};
