import { isArchivedStatus } from './taskArchive';
import { isApprovalStatus } from './taskDelivery';


const MONTH_MAP: Record<string, number> = {
  jan: 0,
  janeiro: 0,
  'jan.': 0,
  january: 0,
  fev: 1,
  fevereiro: 1,
  'fev.': 1,
  feb: 1,
  february: 1,
  mar: 2,
  março: 2,
  marco: 2,
  'mar.': 2,
  march: 2,
  abr: 3,
  abril: 3,
  'abr.': 3,
  apr: 3,
  april: 3,
  mai: 4,
  maio: 4,
  'mai.': 4,
  may: 4,
  jun: 5,
  junho: 5,
  'jun.': 5,
  june: 5,
  jul: 6,
  julho: 6,
  'jul.': 6,
  july: 6,
  ago: 7,
  agosto: 7,
  'ago.': 7,
  aug: 7,
  august: 7,
  set: 8,
  setembro: 8,
  'set.': 8,
  sep: 8,
  sept: 8,
  september: 8,
  out: 9,
  outubro: 9,
  'out.': 9,
  oct: 9,
  october: 9,
  nov: 10,
  novembro: 10,
  'nov.': 10,
  november: 10,
  dez: 11,
  dezembro: 11,
  'dez.': 11,
  dec: 11,
  december: 11,
};

/**
 * Parses any date format (DD/MM/YYYY, YYYY-MM-DD, "02 julho de 2026", "May 12", ISO) into a valid Date object.
 */
export function parseTaskDueDate(dateStr?: string | null): Date | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const str = dateStr.trim().toLowerCase();
  if (
    !str ||
    str === 'sem prazo' ||
    str === 'sem data' ||
    str === 'undefined' ||
    str === 'null' ||
    str === '-'
  ) {
    return null;
  }

  // Helper para extrair data e hora
  const [datePart, timePart] = str.split(' ');
  let hours = 0;
  let minutes = 0;

  if (timePart && timePart.includes(':')) {
    const timeParts = timePart.split(':');
    hours = parseInt(timeParts[0], 10) || 0;
    minutes = parseInt(timeParts[1], 10) || 0;
  }

  // 1. DD/MM/YYYY or DD/MM/YY
  if (datePart.includes('/')) {
    const parts = datePart.split('/').map((p) => parseInt(p.trim(), 10));
    if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
      const year = parts[2] < 100 ? 2000 + parts[2] : parts[2];
      const d = new Date(year, parts[1] - 1, parts[0], hours, minutes);
      if (!isNaN(d.getTime())) return d;
    }
  }

  // 2. YYYY-MM-DD or DD-MM-YYYY
  if (datePart.includes('-')) {
    const parts = datePart.split('-').map((p) => parseInt(p.trim(), 10));
    if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
      if (parts[0] > 1000) {
        const d = new Date(parts[0], parts[1] - 1, parts[2], hours, minutes);
        if (!isNaN(d.getTime())) return d;
      } else {
        const year = parts[2] < 100 ? 2000 + parts[2] : parts[2];
        const d = new Date(year, parts[1] - 1, parts[0], hours, minutes);
        if (!isNaN(d.getTime())) return d;
      }
    }
  }

  // 3. Text format: e.g. "02 julho de 2026", "2 de julho", "May 12", "12 de maio de 2026"
  const clean = str
    .replace(/\bde\b/g, ' ')
    .replace(/,/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const tokens = clean.split(' ');

  let day: number | null = null;
  let month: number | null = null;
  let year: number | null = null;

  for (const token of tokens) {
    if (MONTH_MAP[token] !== undefined) {
      month = MONTH_MAP[token];
    } else {
      const num = parseInt(token, 10);
      if (!isNaN(num)) {
        if (num > 1000) {
          year = num;
        } else if (!day && num >= 1 && num <= 31) {
          day = num;
        } else if (day && !year && (num >= 20 || num < 100)) {
          year = num < 100 ? 2000 + num : num;
        }
      }
    }
  }

  if (month !== null && day !== null) {
    const finalYear = year || new Date().getFullYear();
    const d = new Date(finalYear, month, day);
    if (!isNaN(d.getTime())) return d;
  }

  // 4. Standard Date parsing fallback
  const d = new Date(dateStr);
  if (!isNaN(d.getTime())) {
    return d;
  }

  return null;
}

/**
 * Checks if a task is completed, delivered, or in final approval/posting status (Aprovar, Postar & Concluída).
 * Note: Tasks in review ('in_review', 'revisão', etc.) are NOT considered completed.
 */
export function isTaskCompleted(task: { status?: string; deliveredAt?: string }): boolean {
  const s = (task.status || '').toLowerCase().trim();

  // If the task is explicitly in review, it is NEVER completed
  if (
    s === 'in_review' ||
    s.includes('revis') ||
    s.includes('review')
  ) {
    return false;
  }

  // Status check (Aprovar, Postar, Concluída, Done, Finalizada, Entregue, Publicada)
  const isStatusDone =
    s === 'done' ||
    s === 'postar' ||
    s === 'postado' ||
    s === 'postada' ||
    s.includes('concl') ||
    s.includes('final') ||
    s.includes('postar') ||
    s.includes('postad') ||
    s.includes('aprov') ||
    s.includes('publica') ||
    s.includes('entreg') ||
    // Arquivadas e não postadas saíram do fluxo: não contam como pendentes nem atrasadas
    s.includes('arquiv') ||
    s === 'nao_postado';

  if (isStatusDone) return true;

  // deliveredAt check (only if not in active progress/backlog)
  if (task.deliveredAt && task.deliveredAt.trim() !== '') {
    if (s === 'backlog' || s === 'in_progress' || s === 'blocked') {
      return false;
    }
    return true;
  }

  return false;
}

/**
 * Checks if a task is currently in progress (Em Progresso / Em Produção ou Em Revisão).
 */
export function isTaskInProgress(task: { status?: string; deliveredAt?: string }): boolean {
  if (isTaskCompleted(task)) return false;
  const s = (task.status || '').toLowerCase().trim();

  return (
    s === 'in_progress' ||
    s === 'in_review' ||
    s.includes('progresso') ||
    s.includes('andamento') ||
    s.includes('doing') ||
    s.includes('revis') ||
    s.includes('review') ||
    s.includes('produz')
  );
}

/**
 * Returns how many days overdue a task is relative to referenceDate (default: today).
 * As per rule: a task only counts as overdue when it has at least 2 days of delay
 * from the PRAZO PREVISTO (dueDate). For example, if due on Sep 8, it only counts as overdue
 * on Sep 10 or later (diffDays >= 2).
 * If the task is not overdue (< 2 days), is completed, or has a future/today due date, returns 0.
 */
export function getTaskOverdueDays(
  task: { dueDate?: string; status?: string; deliveredAt?: string; isFlagged?: boolean },
  referenceDate = new Date()
): number {
  if (isTaskCompleted(task)) return 0;

  const s = (task.status || '').toLowerCase().trim();
  if (s === 'in_review' || s.includes('revis') || s.includes('review') || s.includes('aprov')) {
    return 0;
  }

  const due = parseTaskDueDate(task.dueDate);
  if (!due) {
    if (task.status === 'overdue') return 2;
    return 0;
  }

  const now = new Date(referenceDate);
  now.setHours(0, 0, 0, 0);

  const dueMidnight = new Date(due);
  dueMidnight.setHours(0, 0, 0, 0);

  const diffMs = now.getTime() - dueMidnight.getTime();
  if (diffMs > 0) {
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    // D+2 logic: 2 days of grace period.
    // If due is 09/09, 10/09 is 1, 11/09 is 2, 12/09 is 3.
    // Delay starts counting on 12/09 as "1 day overdue".
    if (diffDays > 2) {
      return diffDays - 2;
    }
  }

  // Delay less than 2 days or due date is today/future -> NOT overdue
  return 0;
}

/**
 * Returns true if the task is overdue or urgent (atrasada / urgente) based on predicted date or flagged status.
 * Requires at least 2 days of delay (e.g. prazo 8.set -> overdue on 10.set).
 */
export function isTaskOverdue(
  task: { dueDate?: string; status?: string; deliveredAt?: string; isFlagged?: boolean },
  referenceDate = new Date()
): boolean {
  if (isTaskCompleted(task)) return false;

  const s = (task.status || '').toLowerCase().trim();
  if (s === 'in_review' || s.includes('revis') || s.includes('review') || s.includes('aprov')) {
    return false;
  }

  const due = parseTaskDueDate(task.dueDate);
  if (due) {
    return getTaskOverdueDays(task, referenceDate) > 0;
  }

  return task.status === 'overdue';
}

/**
 * Checks if a completed/delivered task was delivered after its due date (including D+2 grace period).
 */
export function wasDeliveredLate(task: { dueDate?: string; status?: string; deliveredAt?: string }): boolean {
  // Entregue = foi para Em Aprovação (ou já seguiu para Postar/Concluído)
  if (!task.deliveredAt || !(isTaskCompleted(task) || isApprovalStatus(task.status))) return false;
  // Arquivada não conta como entregue com atraso.
  if (isArchivedStatus(task.status)) return false;
  
  const due = parseTaskDueDate(task.dueDate);
  if (!due) return false;

  const deliveryDate = parseTaskDueDate(task.deliveredAt);
  if (!deliveryDate) return false;

  const deliveryDateMidnight = new Date(deliveryDate);
  deliveryDateMidnight.setHours(0, 0, 0, 0);

  const dueMidnight = new Date(due);
  dueMidnight.setHours(0, 0, 0, 0);

  const diffMs = deliveryDateMidnight.getTime() - dueMidnight.getTime();
  if (diffMs > 0) {
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays > 2) {
      return true;
    }
  }

  return false;
}

