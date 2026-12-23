import { describe, it, expect } from 'vitest';
import type { Task, SpineStatusConfig } from '../../types';
import {
  buildPaceSeries,
  computeClientBreakdown,
  computeMemberBreakdown,
  computeMetrics,
  computeStageDistribution,
  computeTimeInStages,
  csvCell,
  formatDays,
  formatDuration,
  getPeriodRange,
  getPreviousRange,
  getPunctuality,
  isTaskInRange,
  parseInputDate,
  isTaskAssignedTo,
  taskMatchesClient,
} from './reportMetrics';

const makeTask = (overrides: Partial<Task> = {}): Task => ({
  id: overrides.id || `t-${Math.random().toString(36).slice(2, 8)}`,
  title: 'Demanda',
  description: '',
  status: 'in_progress',
  priority: 'medium',
  dueDate: '',
  tags: [],
  ...overrides,
});

const STATUSES: SpineStatusConfig[] = [
  { id: 'novos_pedidos', label: 'Novos Pedidos', color: '', bg: '', dotColor: '#06B6D4' },
  { id: 'in_progress', label: 'Em Produção', color: '', bg: '', dotColor: '#3B82F6' },
  { id: 'done', label: 'Concluído', color: '', bg: '', dotColor: '#10B981' },
];

describe('taskMatchesClient', () => {
  const client = { id: 'p1', name: 'Galera' };

  it('não associa a todos os clientes uma demanda sem categoria ou com etiqueta vazia', () => {
    const t = makeTask({ category: '', labels: [{ id: 'l', name: '', color: '' } as never] });
    expect(taskMatchesClient(t, client)).toBe(false);
  });

  it('associa por id do projeto, nome do projeto, etiqueta ou categoria', () => {
    expect(taskMatchesClient(makeTask({ projectId: 'p1' }), client)).toBe(true);
    expect(taskMatchesClient(makeTask({ projectName: 'Galera Bet' }), client)).toBe(true);
    expect(taskMatchesClient(makeTask({ category: 'Outro, galera' }), client)).toBe(true);
    expect(taskMatchesClient(makeTask({ projectName: 'F12' }), client)).toBe(false);
  });
});

describe('isTaskAssignedTo', () => {
  it('reconhece responsável, membro por id e membro por nome', () => {
    const emp = { id: 'e1', name: 'Ana Souza' };
    expect(isTaskAssignedTo(makeTask({ assigneeId: 'e1' }), emp)).toBe(true);
    expect(isTaskAssignedTo(makeTask({ members: [{ id: 'x', name: 'ana souza', initials: 'AS' }] }), emp)).toBe(true);
    expect(isTaskAssignedTo(makeTask({ assigneeName: 'Outra Pessoa' }), emp)).toBe(false);
  });
});

describe('getPunctuality', () => {
  it('considera no prazo até o fim do dia do prazo', () => {
    expect(getPunctuality(makeTask({ status: 'done', dueDate: '2026-05-10', deliveredAt: '2026-05-10T22:00:00' }))).toBe('on_time');
    expect(getPunctuality(makeTask({ status: 'done', dueDate: '2026-05-10', deliveredAt: '2026-05-11T09:00:00' }))).toBe('late');
    expect(getPunctuality(makeTask({ status: 'done', deliveredAt: '2026-05-11T09:00:00' }))).toBe('no_due_date');
  });

  it('não conta tarefa arquivada como atrasada', () => {
    expect(getPunctuality(makeTask({ status: 'arquivado', dueDate: '2026-05-01', lastMovedAt: new Date('2026-05-20T10:00:00').getTime() }))).toBe('archived');
    expect(getPunctuality(makeTask({ status: 'nao_postado', dueDate: '2026-05-01', deliveredAt: '2026-05-20T10:00:00' }))).toBe('archived');
    const m = computeMetrics([makeTask({ status: 'arquivado', dueDate: '2026-05-01', deliveredAt: '2026-05-20T10:00:00' })]);
    expect(m.lateCount).toBe(0);
    expect(m.lateTasks).toEqual([]);
    expect(m.overdueCount).toBe(0);
  });
});

describe('computeMetrics', () => {
  it('conta cada ponto como uma tarefa', () => {
    const tasks = [
      makeTask({ status: 'done', points: 3, dueDate: '2026-05-10', deliveredAt: '2026-05-09T10:00:00', createdAt: '2026-05-07T10:00:00' }),
      makeTask({ status: 'in_progress' }),
    ];
    const m = computeMetrics(tasks);
    expect(m.total).toBe(4);
    expect(m.taskCount).toBe(2);
    expect(m.deliveredCount).toBe(3);
    expect(m.activeCount).toBe(1);
    expect(m.onTimeCount).toBe(3);
    expect(m.onTimeRate).toBe(100);
    expect(m.medianLeadTimeDays).toBeCloseTo(2);
  });

  it('não inventa pontualidade quando nenhuma entrega tem prazo', () => {
    const m = computeMetrics([makeTask({ status: 'done', deliveredAt: '2026-05-09T10:00:00' })]);
    expect(m.onTimeRate).toBeNull();
    expect(m.noDueDateCount).toBe(1);
  });

  it('lista as entregas com atraso', () => {
    const late = makeTask({ id: 'late', status: 'done', dueDate: '2026-05-01', deliveredAt: '2026-05-05T10:00:00' });
    const m = computeMetrics([late, makeTask({ status: 'done', dueDate: '2026-05-10', deliveredAt: '2026-05-02T10:00:00' })]);
    expect(m.lateTasks.map((t) => t.id)).toEqual(['late']);
    expect(m.onTimeRate).toBe(50);
  });
});

describe('computeStageDistribution', () => {
  it('soma por etapa e agrupa status desconhecidos em "Outros"', () => {
    const rows = computeStageDistribution(
      [makeTask({ status: 'in_progress', points: 2 }), makeTask({ status: 'done' }), makeTask({ status: 'coluna_antiga' })],
      STATUSES
    );
    expect(rows.find((r) => r.id === 'in_progress')?.count).toBe(2);
    expect(rows.find((r) => r.id === '__outros')?.count).toBe(1);
    expect(rows.reduce((s, r) => s + r.count, 0)).toBe(4);
  });
});

describe('computeTimeInStages', () => {
  it('mede o tempo entre movimentações e marca a etapa mais lenta', () => {
    const task = makeTask({
      status: 'done',
      createdAt: '2026-05-01T00:00:00',
      activityLog: [
        { id: 'a', type: 'status_changed', user: 'x', description: 'Moveu para "Em Produção"', timestamp: '2026-05-02T00:00:00' },
        { id: 'b', type: 'status_changed', user: 'x', description: 'Moveu para "Concluído"', timestamp: '2026-05-05T00:00:00' },
      ],
    });
    const rows = computeTimeInStages([task], STATUSES, new Date('2026-05-10T00:00:00').getTime());
    expect(rows.map((r) => r.id)).toEqual(['novos_pedidos', 'in_progress']);
    expect(rows[0].avgHours).toBeCloseTo(24);
    expect(rows[1].avgHours).toBeCloseTo(72);
    expect(rows[1].isSlowest).toBe(true);
  });
});

describe('buildPaceSeries', () => {
  const now = new Date(2026, 4, 10, 15, 0, 0);

  it('gera um ponto por dia e conta criadas e entregues com peso', () => {
    const series = buildPaceSeries(
      [
        makeTask({ createdAt: new Date(2026, 4, 10, 9).toISOString() }),
        makeTask({ status: 'done', points: 2, createdAt: new Date(2026, 3, 1).toISOString(), deliveredAt: new Date(2026, 4, 9, 18).toISOString() }),
        makeTask({ createdAt: new Date(2026, 4, 1).toISOString() }), // fora da janela de 7 dias
      ],
      '7days',
      now
    );
    expect(series).toHaveLength(7);
    expect(series[6].novas).toBe(1);
    expect(series[5].entregues).toBe(2);
    expect(series.reduce((s, p) => s + p.novas, 0)).toBe(1);
  });

  it('agrupa por semana em todo o histórico', () => {
    const series = buildPaceSeries([makeTask({ createdAt: new Date(2026, 4, 4).toISOString() })], 'all', now);
    expect(series).toHaveLength(12);
    expect(series[11].novas).toBe(1);
    expect(series[11].fullLabel).toMatch(/^Semana de /);
  });
});

describe('quebras por cliente e por criativo', () => {
  it('separa entregues, em andamento e atrasadas por cliente', () => {
    const rows = computeClientBreakdown(
      [
        makeTask({ projectId: 'p1', status: 'done' }),
        makeTask({ projectId: 'p1', status: 'in_progress', dueDate: '2020-01-01' }),
        makeTask({ projectId: 'p1', status: 'in_progress' }),
      ],
      [{ id: 'p1', name: 'Cliente' }],
      STATUSES
    );
    expect(rows[0]).toMatchObject({ total: 3, delivered: 1, overdue: 1, openOnTrack: 1, deliveredRate: 33 });
  });

  it('ordena criativos por entregas', () => {
    const rows = computeMemberBreakdown(
      [makeTask({ assigneeId: 'b', status: 'done' }), makeTask({ assigneeId: 'a', status: 'in_progress' })],
      [
        { id: 'a', name: 'Ana' },
        { id: 'b', name: 'Bruno' },
      ]
    );
    expect(rows.map((r) => r.id)).toEqual(['b', 'a']);
    expect(rows[1]).toMatchObject({ total: 1, delivered: 0, open: 1 });
  });
});

describe('formatação', () => {
  it('formata durações em português', () => {
    expect(formatDuration(0)).toBe('—');
    expect(formatDuration(0.5)).toBe('menos de 1 hora');
    expect(formatDuration(5)).toBe('5 horas');
    expect(formatDuration(36)).toBe('1,5 dias');
    expect(formatDays(1)).toBe('1 dia');
  });

  it('escapa aspas no CSV', () => {
    expect(csvCell('Post "Black Friday"')).toBe('"Post ""Black Friday"""');
    expect(csvCell(3)).toBe('3');
  });
});

describe('período do relatório', () => {
  const now = new Date(2026, 11, 23, 15, 30); // qua, 23/12/2026

  it('7 dias = hoje e os 6 dias antes, dias inteiros', () => {
    const r = getPeriodRange('7days', null, now);
    expect(r.from).toEqual(new Date(2026, 11, 17));
    expect(r.to).toEqual(new Date(2026, 11, 24));
  });

  it('personalizado usa as datas escolhidas, com o último dia incluso, e aceita início e fim trocados', () => {
    const r = getPeriodRange('custom', { from: '2026-12-10', to: '2026-12-01' }, now);
    expect(r.from).toEqual(new Date(2026, 11, 1));
    expect(r.to).toEqual(new Date(2026, 11, 11));
    expect(getPreviousRange(r)).toEqual({ from: new Date(2026, 10, 21), to: new Date(2026, 11, 1) });
  });

  it('lê a data do campo no fuso local', () => {
    expect(parseInputDate('2026-12-23')).toEqual(new Date(2026, 11, 23));
    expect(parseInputDate('')).toBeNull();
  });

  it('entregue só conta no período se a entrega aconteceu nele', () => {
    const r = getPeriodRange('7days', null, now);
    const deliveredLongAgo = makeTask({
      status: 'done',
      deliveredAt: '20/11/2026 10:00',
      lastMovedAt: new Date(2026, 11, 22).getTime(),
      createdAt: new Date(2026, 10, 1).toISOString(),
    });
    const deliveredYesterday = makeTask({
      status: 'in_review',
      deliveredAt: '22/12/2026 18:00',
      createdAt: new Date(2026, 10, 1).toISOString(),
    });
    const openCreatedNow = makeTask({ status: 'in_progress', createdAt: new Date(2026, 11, 21).toISOString() });
    expect(isTaskInRange(deliveredLongAgo, r)).toBe(false);
    expect(isTaskInRange(deliveredYesterday, r)).toBe(true);
    expect(isTaskInRange(openCreatedNow, r)).toBe(true);
    expect(isTaskInRange(deliveredLongAgo, getPeriodRange('all', null, now))).toBe(true);
  });
});
