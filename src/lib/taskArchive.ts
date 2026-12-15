import { SpineStatusConfig, TaskActivityItem } from '../types';

// "Arquivado" é uma coluna do quadro como as outras. Ela sempre existe, mesmo que a lista de
// status salva no banco seja antiga: o app acrescenta a coluna no fim se ela não estiver lá.
export const ARCHIVED_STATUS = 'arquivado';
/** Status usado por pouco tempo para "Não postados"; hoje é tratado como Arquivado. */
export const LEGACY_NOT_POSTED_STATUS = 'nao_postado';

export const ARCHIVED_STATUS_CONFIG: SpineStatusConfig = {
  id: ARCHIVED_STATUS,
  label: 'Arquivado',
  color: 'text-slate-300',
  bg: 'bg-slate-800/80 border border-slate-700',
  dotColor: '#6B7280',
  isDefault: true,
};

export const isArchivedStatus = (status?: string | null): boolean =>
  status === ARCHIVED_STATUS || status === LEGACY_NOT_POSTED_STATUS;

/** Converte o status antigo "nao_postado" em "arquivado"; os demais ficam iguais. */
export const normalizeTaskStatus = <T extends string | null | undefined>(status: T): T =>
  (status === LEGACY_NOT_POSTED_STATUS ? ARCHIVED_STATUS : status) as T;

/** Garante a coluna Arquivado na lista de status (no fim, se faltar). */
export const withArchivedStatus = (statuses: SpineStatusConfig[]): SpineStatusConfig[] =>
  statuses.some((s) => s.id === ARCHIVED_STATUS) ? statuses : [...statuses, ARCHIVED_STATUS_CONFIG];

/** Nome de exibição de um status. */
export const getStatusLabel = (status: string, spineStatuses: { id: string; label: string }[]): string =>
  spineStatuses.find((s) => s.id === status)?.label ||
  (isArchivedStatus(status) ? ARCHIVED_STATUS_CONFIG.label : status);

/**
 * Coluna para onde a tarefa volta ao sair de Arquivado: a coluna em que ela estava antes
 * de ser arquivada (registrada no histórico), se ainda existir; senão a última coluna de entrega.
 */
export const getRestoreStatus = (
  activityLog: TaskActivityItem[] | undefined,
  columnIds: string[]
): string => {
  const log = activityLog || [];
  const boardColumns = columnIds.filter((id) => !isArchivedStatus(id));
  for (let i = log.length - 1; i >= 0; i--) {
    const from = log[i].fromStatus;
    if (from && !isArchivedStatus(from) && boardColumns.includes(from)) return from;
  }
  return boardColumns.includes('done') ? 'done' : boardColumns[boardColumns.length - 1] || 'backlog';
};
