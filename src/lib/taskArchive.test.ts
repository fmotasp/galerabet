import { describe, expect, it } from 'vitest';
import {
  ARCHIVED_STATUS,
  getRestoreStatus,
  getStatusLabel,
  normalizeTaskStatus,
  withArchivedStatus,
} from './taskArchive';
import type { SpineStatusConfig, TaskActivityItem } from '../types';

const col = (id: string, label = id): SpineStatusConfig => ({ id, label, color: '', bg: '' });

describe('withArchivedStatus', () => {
  it('acrescenta a coluna Arquivado no fim quando falta', () => {
    const list = withArchivedStatus([col('backlog'), col('done')]);
    expect(list.map((s) => s.id)).toEqual(['backlog', 'done', ARCHIVED_STATUS]);
  });

  it('não duplica nem move a coluna quando ela já existe', () => {
    const original = [col('backlog'), col(ARCHIVED_STATUS, 'Guardados'), col('done')];
    expect(withArchivedStatus(original)).toBe(original);
  });
});

describe('normalizeTaskStatus', () => {
  it('trata o antigo "nao_postado" como arquivado', () => {
    expect(normalizeTaskStatus('nao_postado')).toBe(ARCHIVED_STATUS);
    expect(normalizeTaskStatus('in_progress')).toBe('in_progress');
  });
});

describe('getStatusLabel', () => {
  it('usa o nome da coluna e cai em "Arquivado" para o status antigo', () => {
    expect(getStatusLabel('done', [col('done', 'Concluído')])).toBe('Concluído');
    expect(getStatusLabel('nao_postado', [])).toBe('Arquivado');
  });
});

describe('getRestoreStatus', () => {
  const columns = ['backlog', 'in_progress', 'done', ARCHIVED_STATUS];
  const move = (fromStatus: string, toStatus: string): TaskActivityItem =>
    ({ id: `${fromStatus}-${toStatus}`, type: 'status_changed', user: 'A', userInitials: 'A', description: '', timestamp: '', fromStatus, toStatus }) as TaskActivityItem;

  it('volta para a coluna em que a tarefa estava antes de arquivar', () => {
    expect(getRestoreStatus([move('backlog', 'in_progress'), move('in_progress', ARCHIVED_STATUS)], columns)).toBe('in_progress');
  });

  it('sem histórico, volta para Concluído e nunca para Arquivado', () => {
    expect(getRestoreStatus([], columns)).toBe('done');
    expect(getRestoreStatus([], ['backlog', ARCHIVED_STATUS])).toBe('backlog');
  });
});
