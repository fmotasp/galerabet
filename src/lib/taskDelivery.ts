import { isArchivedStatus } from './taskArchive';

/**
 * Regra de entrega: a demanda conta como ENTREGUE quando vai para "Em Aprovação" (id in_review).
 * Se voltar de Ajustes para Em Aprovação, vale a nova data e hora (a última ida para aprovação).
 * Ir para Postar ou Concluído não muda a data: quem foi entregue com atraso continua com atraso.
 */
export const APPROVAL_STATUS_ID = 'in_review';

const norm = (s?: string | null) =>
  (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

/** A coluna é a de aprovação? Aceita o id (in_review) ou um rótulo com "aprovação". */
export const isApprovalStatus = (status?: string | null, label?: string | null): boolean => {
  if (!status || isArchivedStatus(status)) return false;
  return status === APPROVAL_STATUS_ID || norm(label).includes('aprovacao');
};

interface LogEntry {
  type?: string;
  timestamp?: string;
  toStatus?: string;
  details?: string;
  description?: string;
}

const isMoveTo = (a: LogEntry, statusId: string, columnName: string): boolean => {
  if (a.type !== 'status_changed' && a.type !== 'delivered') return false;
  if (a.toStatus) return a.toStatus === statusId;
  // Registros antigos não têm toStatus: o nome da coluna está no texto
  const text = norm(`${a.details || ''} ${a.description || ''}`);
  return text.includes(norm(columnName));
};

const pick = (log: LogEntry[], match: (a: LogEntry) => boolean, latest: boolean): Date | null => {
  let best: number | null = null;
  for (const a of log) {
    if (!match(a)) continue;
    const ts = new Date(a.timestamp || '').getTime();
    if (isNaN(ts)) continue;
    if (best === null || (latest ? ts > best : ts < best)) best = ts;
  }
  return best === null ? null : new Date(best);
};

/**
 * Data de entrega pelo histórico: a ÚLTIMA ida para Em Aprovação (voltou de Ajustes = nova entrega).
 * Demanda que pulou a aprovação: a primeira ida para Postar ou Concluído.
 */
export const getDeliveryDateFromLog = (log?: LogEntry[] | null): Date | null => {
  if (!log || log.length === 0) return null;
  return (
    pick(log, (a) => isMoveTo(a, APPROVAL_STATUS_ID, 'Em Aprovação'), true) ||
    pick(
      log,
      (a) =>
        isMoveTo(a, 'postar', 'status "Postar"') ||
        isMoveTo(a, 'done', 'status "Concluído"') ||
        (a.type === 'delivered' && !a.toStatus),
      false
    )
  );
};

const pad = (n: number) => String(n).padStart(2, '0');

/** Data e hora da entrega como aparece no cartão: "16/12/2026 14:30". */
export const formatDeliveredAt = (d: Date): string =>
  `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** Valor do banco (timestamp) para o formato da tarefa; vazio quando não há entrega. */
export const deliveredAtFromDb = (value?: string | null): string | undefined => {
  if (!value) return undefined;
  const d = new Date(value);
  return isNaN(d.getTime()) ? undefined : formatDeliveredAt(d);
};
