import { describe, it, expect } from 'vitest';
import { deliveredAtFromDb, formatDeliveredAt, getDeliveryDateFromLog, isApprovalStatus } from './taskDelivery';
import { wasDeliveredLate } from './taskDateUtils';
import { getPunctuality } from '../components/reports/reportMetrics';
import type { Task } from '../types';

describe('regra de entrega: ida para Em Aprovação', () => {
  it('reconhece a coluna de aprovação pelo id ou pelo nome', () => {
    expect(isApprovalStatus('in_review')).toBe(true);
    expect(isApprovalStatus('coluna-x', 'Em Aprovação do Cliente')).toBe(true);
    expect(isApprovalStatus('postar', 'Postar')).toBe(false);
    expect(isApprovalStatus('done', 'Concluído')).toBe(false);
    expect(isApprovalStatus('arquivado', 'Arquivado')).toBe(false);
  });

  it('voltou de Ajustes para Em Aprovação: vale a nova data, e Postar/Concluído não mudam', () => {
    const log = [
      { type: 'status_changed', toStatus: 'in_progress', timestamp: '2026-12-01T10:00:00Z' },
      { type: 'delivered', toStatus: 'in_review', timestamp: '2026-12-05T10:00:00Z' },
      { type: 'status_changed', toStatus: 'ajustes', timestamp: '2026-12-06T10:00:00Z' },
      { type: 'delivered', toStatus: 'in_review', timestamp: '2026-12-08T10:00:00Z' },
      { type: 'status_changed', toStatus: 'postar', timestamp: '2026-12-10T10:00:00Z' },
      { type: 'status_changed', toStatus: 'done', timestamp: '2026-12-12T10:00:00Z' },
    ];
    expect(getDeliveryDateFromLog(log)?.toISOString()).toBe('2026-12-08T10:00:00.000Z');
  });

  it('entende o histórico antigo (sem toStatus) pelo nome da coluna', () => {
    const log = [
      { type: 'delivered', details: 'Concluída / Entregue no status "Concluído"', timestamp: '2026-11-20T10:00:00Z' },
      { type: 'status_changed', details: 'Movida para a coluna Em Aprovação', timestamp: '2026-11-15T10:00:00Z' },
    ];
    expect(getDeliveryDateFromLog(log)?.toISOString()).toBe('2026-11-15T10:00:00.000Z');
  });

  it('se pulou a aprovação, vale a primeira ida para Postar/Concluído', () => {
    const log = [{ type: 'delivered', details: 'Concluída / Entregue no status "Postar"', timestamp: '2026-11-20T10:00:00Z' }];
    expect(getDeliveryDateFromLog(log)?.toISOString()).toBe('2026-11-20T10:00:00.000Z');
  });

  it('no relatório, mover para Concluído depois do prazo não vira atraso', () => {
    const task = {
      id: 't1',
      status: 'done',
      dueDate: '10/12/2026',
      lastMovedAt: new Date('2026-12-20T10:00:00').getTime(),
      activityLog: [
        { type: 'delivered', toStatus: 'in_review', timestamp: new Date('2026-12-09T15:00:00').toISOString() },
        { type: 'status_changed', toStatus: 'done', timestamp: new Date('2026-12-20T10:00:00').toISOString() },
      ],
    } as unknown as Task;
    expect(getPunctuality(task)).toBe('on_time');
  });

  it('entregue com atraso continua com atraso depois de ir para Postar ou Concluído', () => {
    const base = { dueDate: '01/12/2026', deliveredAt: '10/12/2026 14:30' };
    expect(wasDeliveredLate({ ...base, status: 'in_review' })).toBe(true);
    expect(wasDeliveredLate({ ...base, status: 'postar' })).toBe(true);
    expect(wasDeliveredLate({ ...base, status: 'done' })).toBe(true);

    const task = {
      id: 't2',
      status: 'done',
      dueDate: '01/12/2026',
      activityLog: [
        { type: 'delivered', toStatus: 'in_review', timestamp: new Date('2026-12-10T14:30:00').toISOString() },
        { type: 'status_changed', toStatus: 'done', timestamp: new Date('2026-12-11T09:00:00').toISOString() },
      ],
    } as unknown as Task;
    expect(getPunctuality(task)).toBe('late');
  });

  it('guarda e mostra a entrega com data e hora', () => {
    const d = new Date(2026, 11, 16, 9, 5);
    expect(formatDeliveredAt(d)).toBe('16/12/2026 09:05');
    expect(deliveredAtFromDb(d.toISOString())).toBe('16/12/2026 09:05');
    expect(deliveredAtFromDb(null)).toBeUndefined();
  });
});
