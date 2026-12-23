// Cálculos puros da tela de Relatórios (sem React), para poderem ser testados.
//
// Regra de contagem: cada ponto da demanda conta como uma tarefa (ver sumTaskWeight em lib/taskUtils).
// Uma demanda de 3 pontos soma 3 em todos os números desta tela.
import type { Task, SpineStatusConfig } from '../../types';
import { isArchivedStatus } from '../../lib/taskArchive';
import { isTaskOverdue, isTaskCompleted, getTaskOverdueDays, parseTaskDueDate } from '../../lib/taskDateUtils';
import { getDeliveryDateFromLog } from '../../lib/taskDelivery';
import { sumTaskWeight, taskWeight } from '../../lib/taskUtils';

const DAY_MS = 1000 * 60 * 60 * 24;

export type ReportPeriod = 'all' | '90days' | '30days' | '7days' | 'custom';

/** Período inicial: 30 dias dá um retrato recente e permite comparar com os 30 dias anteriores. */
export const DEFAULT_PERIOD: ReportPeriod = '30days';

export const PERIOD_DAYS: Record<ReportPeriod, number | null> = { all: null, '90days': 90, '30days': 30, '7days': 7, custom: null };

export const PERIOD_LABELS: Record<ReportPeriod, string> = {
  '7days': 'Últimos 7 dias',
  '30days': 'Últimos 30 dias',
  '90days': 'Últimos 90 dias (trimestre)',
  all: 'Todo o histórico',
  custom: 'Personalizado',
};

/** Período personalizado, como vem dos campos de data (aaaa-mm-dd). */
export interface CustomRange {
  from: string;
  to: string;
}

/** Intervalo do relatório: `from` incluso (null = desde o começo), `to` exclusivo (dia seguinte ao último). */
export interface DateRange {
  from: Date | null;
  to: Date;
}

const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const plusDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** "2026-12-23" no fuso local (new Date("2026-12-23") seria meia-noite UTC, ainda dia 22 no Brasil). */
export const parseInputDate = (value?: string): Date | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return isNaN(d.getTime()) ? null : d;
};

export const toInputDate = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Personalizado começa nos últimos 30 dias, até a pessoa trocar as datas. */
export const defaultCustomRange = (now: Date = new Date()): CustomRange => ({
  from: toInputDate(plusDays(dayStart(now), -29)),
  to: toInputDate(dayStart(now)),
});

/** Converte o período escolhido em datas. 7 dias = hoje e os 6 dias antes, dias inteiros. */
export const getPeriodRange = (period: ReportPeriod, custom?: CustomRange | null, now: Date = new Date()): DateRange => {
  const tomorrow = plusDays(dayStart(now), 1);
  if (period === 'custom') {
    let from = parseInputDate(custom?.from);
    let to = parseInputDate(custom?.to);
    if (from && to && from > to) [from, to] = [to, from];
    return { from, to: to ? plusDays(to, 1) : tomorrow };
  }
  const days = PERIOD_DAYS[period];
  return { from: days ? plusDays(tomorrow, -days) : null, to: tomorrow };
};

/** Período anterior de mesma duração, logo antes do atual (para as comparações). */
export const getPreviousRange = (range: DateRange): DateRange | null => {
  if (!range.from) return null;
  const days = Math.round((range.to.getTime() - range.from.getTime()) / 86400000);
  return { from: plusDays(range.from, -days), to: range.from };
};

/** "23/12/2026" */
export const formatRangeDate = (d: Date) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });

/** "de 01/12/2026 a 23/12/2026" (o fim mostrado é o último dia, não o dia seguinte). */
export const describeRange = (range: DateRange): string =>
  range.from ? `de ${formatRangeDate(range.from)} a ${formatRangeDate(plusDays(range.to, -1))}` : `até ${formatRangeDate(plusDays(range.to, -1))}`;

/** Converte datas em vários formatos (timestamp, DD/MM/AAAA, ISO) sem lançar erro. */
export const parseDateSafe = (val?: string | number | null): Date | null => {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') {
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d;
  }
  const str = String(val).trim();
  if (str.includes('/')) {
    const parts = str.split(' ')[0].split('/');
    if (parts.length === 3) {
      const d = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
      if (!isNaN(d.getTime())) return d;
    }
  }
  const d = new Date(str);
  return isNaN(d.getTime()) ? null : d;
};

/** Entregue = concluída ou já enviada para aprovação/revisão (saiu das mãos do criativo). */
export const isTaskDelivered = (t: Task): boolean => {
  const s = (t.status || '').toLowerCase().trim();
  return (
    isTaskCompleted(t) ||
    s === 'in_review' ||
    s === 'postar' ||
    s.includes('aprov') ||
    s.includes('revis') ||
    Boolean(t.deliveredAt)
  );
};

/**
 * Data em que a demanda foi entregue: a primeira ida para Em Aprovação (pelo histórico).
 * Sem histórico, a data de entrega anotada na tarefa; por último, a última movimentação.
 */
export const getDeliveryDate = (t: Task): Date | null =>
  getDeliveryDateFromLog(t.activityLog) ||
  parseDateSafe(t.deliveredAt) ||
  (t.lastMovedAt ? parseDateSafe(t.lastMovedAt) : null);

export type Punctuality = 'on_time' | 'late' | 'no_due_date' | 'archived' | 'unknown';

/** Pontualidade de uma demanda entregue. Tolerância: até o fim do dia do prazo. Arquivadas ficam de fora. */
export const getPunctuality = (t: Task): Punctuality => {
  // Arquivada saiu do fluxo: não conta como entregue no prazo nem com atraso.
  if (isArchivedStatus(t.status)) return 'archived';
  const delivery = getDeliveryDate(t);
  if (!delivery) return 'unknown';
  const due = parseTaskDueDate(t.dueDate);
  if (!due) return 'no_due_date';
  const dueEnd = new Date(due);
  dueEnd.setHours(23, 59, 59, 999);
  return delivery.getTime() <= dueEnd.getTime() ? 'on_time' : 'late';
};

/** Todas as datas conhecidas da demanda (criação, entrega, prazo e última movimentação). */
export const getTaskDates = (t: Task): Date[] =>
  [parseDateSafe(t.createdAt), getDeliveryDateFromLog(t.activityLog) || parseDateSafe(t.deliveredAt), parseDateSafe(t.dueDate), t.lastMovedAt ? parseDateSafe(t.lastMovedAt) : null].filter(
    (d): d is Date => d !== null
  );

/**
 * A demanda entra no período? Entregue: só se a entrega aconteceu dentro dele (uma demanda
 * entregue há um mês e concluída ontem não conta como entrega de ontem). Em aberto: se foi
 * criada, movida ou tem prazo dentro do período.
 */
export const isTaskInRange = (t: Task, range: DateRange): boolean => {
  const inside = (d: Date) => (!range.from || d >= range.from) && d < range.to;
  if (isTaskDelivered(t)) {
    const delivered = getDeliveryDate(t);
    if (delivered) return inside(delivered);
  }
  return getTaskDates(t).some(inside);
};

const normalize = (s?: string | null) => (s || '').toLowerCase().trim();

/**
 * A demanda é deste cliente? Compara id do projeto, nome do projeto, etiquetas e categorias.
 * Textos vazios são ignorados: antes, uma demanda sem categoria contava para TODOS os clientes.
 */
export const taskMatchesClient = (t: Task, client: { id: string; name: string }): boolean => {
  if (t.projectId === client.id) return true;
  const target = normalize(client.name);
  if (!target) return false;
  if (t.projectName && normalize(t.projectName).includes(target)) return true;
  const labels = (t.labels || []).map((l) => normalize(l.name)).filter(Boolean);
  const cats = (t.category || '').split(',').map(normalize).filter(Boolean);
  return [...labels, ...cats].some((v) => v.includes(target) || target.includes(v));
};

/** A demanda está com este criativo (responsável ou membro)? */
export const isTaskAssignedTo = (t: Task, emp: { id: string; name: string }): boolean => {
  const empName = normalize(emp.name);
  return (
    t.assigneeId === emp.id ||
    (Array.isArray(t.members) && t.members.some((m) => m.id === emp.id || (!!empName && normalize(m.name) === empName))) ||
    (!!empName && normalize(t.assigneeName) === empName)
  );
};

/** Passou pela coluna Ajustes (pedido de alteração)? */
export const wentToAdjustments = (t: Task): boolean =>
  t.status === 'ajustes' ||
  Boolean(
    t.activityLog?.some(
      (a) => a.type === 'status_changed' && (a.details?.includes('Ajustes') || a.description?.includes('Ajustes'))
    )
  );

/** Percentil por posição (nearest-rank) de uma lista já ordenada. */
const percentile = (sorted: number[], p: number): number | null => {
  if (sorted.length === 0) return null;
  const idx = Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
};

export interface ReportMetrics {
  /** Peso total das demandas no recorte */
  total: number;
  /** Quantidade de demandas (sem peso), para mostrar quando difere do peso */
  taskCount: number;
  deliveredCount: number;
  activeCount: number;
  overdueCount: number;
  onTimeCount: number;
  lateCount: number;
  noDueDateCount: number;
  /** % de entregas no prazo entre as que tinham prazo; null quando não há entrega avaliável */
  onTimeRate: number | null;
  avgLeadTimeDays: number | null;
  medianLeadTimeDays: number | null;
  p85LeadTimeDays: number | null;
  /** Atrasadas em aberto, da mais atrasada para a menos */
  overdueTasks: Task[];
  deliveredTasks: Task[];
  activeTasks: Task[];
  lateTasks: Task[];
}

export const computeMetrics = (tasks: Task[]): ReportMetrics => {
  const delivered = tasks.filter(isTaskDelivered);
  const active = tasks.filter((t) => !isTaskDelivered(t));
  const overdue = active.filter((t) => isTaskOverdue(t)).sort((a, b) => getTaskOverdueDays(b) - getTaskOverdueDays(a));

  let onTimeCount = 0;
  let lateCount = 0;
  let noDueDateCount = 0;
  const lateTasks: Task[] = [];
  const leadTimes: number[] = [];

  delivered.forEach((t) => {
    const p = getPunctuality(t);
    if (p === 'on_time') onTimeCount += taskWeight(t);
    else if (p === 'late') {
      lateCount += taskWeight(t);
      lateTasks.push(t);
    } else if (p === 'no_due_date') noDueDateCount += taskWeight(t);

    const created = parseDateSafe(t.createdAt);
    const delivery = getDeliveryDate(t);
    if (created && delivery && delivery >= created) {
      leadTimes.push((delivery.getTime() - created.getTime()) / DAY_MS);
    }
  });

  const evaluated = onTimeCount + lateCount;
  const sorted = [...leadTimes].sort((a, b) => a - b);

  return {
    total: sumTaskWeight(tasks),
    taskCount: tasks.length,
    deliveredCount: sumTaskWeight(delivered),
    activeCount: sumTaskWeight(active),
    overdueCount: sumTaskWeight(overdue),
    onTimeCount,
    lateCount,
    noDueDateCount,
    onTimeRate: evaluated > 0 ? Math.round((onTimeCount / evaluated) * 100) : null,
    avgLeadTimeDays: leadTimes.length > 0 ? leadTimes.reduce((a, b) => a + b, 0) / leadTimes.length : null,
    medianLeadTimeDays: percentile(sorted, 0.5),
    p85LeadTimeDays: percentile(sorted, 0.85),
    overdueTasks: overdue,
    deliveredTasks: delivered,
    activeTasks: active,
    lateTasks,
  };
};

export interface StageCount {
  id: string;
  label: string;
  color: string;
  count: number;
  percentage: number;
}

/** Quantas demandas (com peso) estão em cada etapa do quadro agora. Status fora do quadro vão para "Outros". */
export const computeStageDistribution = (tasks: Task[], statuses: SpineStatusConfig[]): StageCount[] => {
  const total = sumTaskWeight(tasks);
  const known = new Set(statuses.map((s) => s.id));
  const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
  const rows: StageCount[] = statuses.map((st) => {
    const count = sumTaskWeight(tasks.filter((t) => (t.status || 'backlog') === st.id));
    return { id: st.id, label: st.label, color: st.dotColor || '#E4007E', count, percentage: pct(count) };
  });
  const others = sumTaskWeight(tasks.filter((t) => !known.has(t.status || 'backlog')));
  if (others > 0) rows.push({ id: '__outros', label: 'Outros status', color: '#94A3B8', count: others, percentage: pct(others) });
  return rows;
};

export interface StageTime {
  id: string;
  label: string;
  color: string;
  avgHours: number;
  /** Quantas passagens pela etapa entraram na média */
  samples: number;
  isSlowest: boolean;
}

/**
 * Tempo médio que uma demanda passa em cada etapa, reconstruído pelo histórico de movimentações.
 * A etapa final (Concluído) fica de fora: lá a demanda não "espera".
 */
export const computeTimeInStages = (tasks: Task[], statuses: SpineStatusConfig[], now: number = Date.now()): StageTime[] => {
  const durations: Record<string, { totalMs: number; count: number }> = {};
  const add = (label: string, ms: number) => {
    if (ms <= 0) return;
    if (!durations[label]) durations[label] = { totalMs: 0, count: 0 };
    durations[label].totalMs += ms;
    durations[label].count += 1;
  };

  const getNextLabel = (log: { details?: string; description?: string }): string | null => {
    const text = log.details || log.description || '';
    const m = text.match(/coluna (.*)|status "(.*?)"|para "(.*?)"/i);
    if (!m) return null;
    const label = (m[1] || m[2] || m[3] || '').trim();
    return label ? label.toUpperCase() : null;
  };

  const firstLabel = (statuses[0]?.label || 'NOVOS PEDIDOS').toUpperCase();

  tasks.forEach((task) => {
    if (!task.activityLog || task.activityLog.length === 0) return;
    const logs = [...task.activityLog].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    let current = firstLabel;
    let last = (parseDateSafe(task.createdAt) || parseDateSafe(logs[0].timestamp) || new Date(now)).getTime();

    logs.forEach((log) => {
      if (log.type !== 'status_changed' && log.type !== 'delivered') return;
      const ts = new Date(log.timestamp).getTime();
      if (isNaN(ts)) return;
      add(current, ts - last);
      const next = getNextLabel(log);
      if (next) current = next;
      last = ts;
    });

    if (!isTaskCompleted(task)) add(current, now - last);
  });

  const rows = statuses
    .filter((st) => !st.label.toLowerCase().includes('conclu') && st.id !== 'done')
    .map((st) => {
      const data = durations[st.label.toUpperCase()];
      const avgMs = data && data.count > 0 ? data.totalMs / data.count : 0;
      return {
        id: st.id,
        label: st.label,
        color: st.dotColor || '#E4007E',
        avgHours: avgMs / (1000 * 60 * 60),
        samples: data?.count ?? 0,
        isSlowest: false,
      };
    });

  const max = rows.reduce((m, r) => Math.max(m, r.avgHours), 0);
  return rows.map((r) => ({ ...r, isSlowest: max > 0 && r.avgHours === max }));
};

/** "3,5 dias", "5 horas", "menos de 1 hora" */
export const formatDuration = (hours: number): string => {
  if (hours <= 0) return '—';
  if (hours < 1) return 'menos de 1 hora';
  if (hours < 24) {
    const h = Math.round(hours);
    return `${h} ${h === 1 ? 'hora' : 'horas'}`;
  }
  return formatDays(hours / 24);
};

/** "1 dia", "2,5 dias" (vírgula decimal, como no Brasil) */
export const formatDays = (days: number): string => {
  const rounded = Math.round(days * 10) / 10;
  const text = rounded.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  return `${text} ${rounded === 1 ? 'dia' : 'dias'}`;
};

export const plural = (n: number, singular: string, pluralForm: string) => `${n} ${n === 1 ? singular : pluralForm}`;

export interface PacePoint {
  /** Rótulo curto do eixo (dd/mm) */
  label: string;
  /** Rótulo completo para a dica (ex.: "seg., 14/12" ou "Semana de 01/12 a 07/12") */
  fullLabel: string;
  novas: number;
  entregues: number;
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const ddmm = (d: Date) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

/**
 * Série "novas x entregues" para o gráfico de ritmo.
 * 7 e 30 dias: um ponto por dia. Todo o histórico: um ponto por semana (últimas 12 semanas).
 */
export const buildPaceSeries = (tasks: Task[], period: ReportPeriod, now: Date = new Date()): PacePoint[] => {
  const weekly = period === 'all';
  const buckets = weekly ? 12 : (PERIOD_DAYS[period] ?? 30);
  const size = weekly ? 7 : 1;
  const today = startOfDay(now);
  const first = addDays(today, -(buckets * size - 1));

  const points: PacePoint[] = Array.from({ length: buckets }, (_, i) => {
    const start = addDays(first, i * size);
    const end = addDays(start, size - 1);
    return weekly
      ? { label: ddmm(start), fullLabel: `Semana de ${ddmm(start)} a ${ddmm(end)}`, novas: 0, entregues: 0 }
      : {
          label: ddmm(start),
          fullLabel: start.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }),
          novas: 0,
          entregues: 0,
        };
  });

  const bucketOf = (d: Date | null): number => {
    if (!d) return -1;
    // Math.round absorve a hora a mais/a menos do horário de verão
    const dayIndex = Math.round((startOfDay(d).getTime() - first.getTime()) / DAY_MS);
    const b = Math.floor(dayIndex / size);
    return dayIndex >= 0 && b < buckets ? b : -1;
  };

  tasks.forEach((t) => {
    const created = bucketOf(parseDateSafe(t.createdAt));
    if (created >= 0) points[created].novas += taskWeight(t);
    if (isTaskDelivered(t)) {
      const delivered = bucketOf(getDeliveryDate(t));
      if (delivered >= 0) points[delivered].entregues += taskWeight(t);
    }
  });

  return points;
};

export interface ClientRow {
  id: string;
  name: string;
  logoUrl?: string;
  total: number;
  delivered: number;
  /** Em aberto e dentro do prazo */
  openOnTrack: number;
  overdue: number;
  deliveredRate: number;
  statusCounts: Record<string, number>;
}

export const computeClientBreakdown = (
  tasks: Task[],
  clients: { id: string; name: string; logoUrl?: string }[],
  statuses: SpineStatusConfig[]
): ClientRow[] =>
  clients
    .map((c) => {
      const list = tasks.filter((t) => taskMatchesClient(t, c));
      const total = sumTaskWeight(list);
      const delivered = sumTaskWeight(list.filter(isTaskDelivered));
      const overdue = sumTaskWeight(list.filter((t) => !isTaskDelivered(t) && isTaskOverdue(t)));
      const statusCounts: Record<string, number> = {};
      statuses.forEach((st) => {
        statusCounts[st.id] = sumTaskWeight(list.filter((t) => (t.status || 'backlog') === st.id));
      });
      return {
        id: c.id,
        name: c.name,
        logoUrl: c.logoUrl,
        total,
        delivered,
        openOnTrack: Math.max(0, total - delivered - overdue),
        overdue,
        deliveredRate: total > 0 ? Math.round((delivered / total) * 100) : 0,
        statusCounts,
      };
    })
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'pt-BR'));

export interface MemberRow {
  id: string;
  name: string;
  initials: string;
  avatarUrl?: string;
  role: string;
  total: number;
  delivered: number;
  open: number;
  overdue: number;
  adjustments: number;
  adjustmentRate: number;
  deliveredRate: number;
}

export const computeMemberBreakdown = (
  tasks: Task[],
  members: { id: string; name: string; initials?: string; avatarUrl?: string; role?: string; department?: string }[]
): MemberRow[] =>
  members
    .map((emp) => {
      const list = tasks.filter((t) => isTaskAssignedTo(t, emp));
      const total = sumTaskWeight(list);
      const delivered = sumTaskWeight(list.filter(isTaskDelivered));
      const adjustments = sumTaskWeight(list.filter(wentToAdjustments));
      return {
        id: emp.id,
        name: emp.name,
        initials: emp.initials || emp.name.slice(0, 2).toUpperCase(),
        avatarUrl: emp.avatarUrl,
        role: emp.role || emp.department || 'Criação',
        total,
        delivered,
        open: total - delivered,
        overdue: sumTaskWeight(list.filter((t) => !isTaskDelivered(t) && isTaskOverdue(t))),
        adjustments,
        adjustmentRate: total > 0 ? Math.round((adjustments / total) * 100) : 0,
        deliveredRate: total > 0 ? Math.round((delivered / total) * 100) : 0,
      };
    })
    .sort((a, b) => b.delivered - a.delivered || b.total - a.total || a.name.localeCompare(b.name, 'pt-BR'));

/** Escapa um valor para CSV separado por ponto e vírgula. */
export const csvCell = (v: string | number | null | undefined): string => {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return String(v);
  return `"${v.replace(/"/g, '""')}"`;
};
