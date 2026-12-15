import { beforeEach, describe, expect, it } from 'vitest';
import { clearTaskDraft, hasDraftChanges, loadTaskDraft, resolveTaskDraft, saveTaskDraft } from './taskDrafts';

const memoryStorage = () => {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => void map.set(k, String(v)),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  };
};

beforeEach(() => {
  (globalThis as any).localStorage = memoryStorage();
});

const base = { title: 'Post Natal', description: 'Briefing antigo' };

describe('hasDraftChanges', () => {
  it('é falso quando nada mudou', () => {
    expect(hasDraftChanges({ ...base, comment: '  ' }, base)).toBe(false);
  });
  it('é verdadeiro quando há texto novo na descrição ou um comentário digitado', () => {
    expect(hasDraftChanges({ ...base, description: 'Briefing novo', comment: '' }, base)).toBe(true);
    expect(hasDraftChanges({ ...base, comment: 'oi' }, base)).toBe(true);
  });
});

describe('salvar e carregar rascunho', () => {
  it('guarda o texto não salvo e devolve depois', () => {
    saveTaskDraft('t1', { ...base, description: 'Briefing novo', comment: '' }, base, 1000);
    expect(loadTaskDraft('t1', 2000)?.description).toBe('Briefing novo');
  });

  it('não guarda nada quando o texto é igual ao salvo, e apaga o rascunho anterior', () => {
    saveTaskDraft('t1', { ...base, description: 'Briefing novo', comment: '' }, base, 1000);
    saveTaskDraft('t1', { ...base, comment: '' }, base, 1500);
    expect(loadTaskDraft('t1', 2000)).toBeNull();
  });

  it('descarta rascunho com mais de 7 dias', () => {
    saveTaskDraft('t1', { ...base, description: 'x', comment: '' }, base, 0);
    expect(loadTaskDraft('t1', 8 * 24 * 60 * 60 * 1000)).toBeNull();
  });

  it('clearTaskDraft remove', () => {
    saveTaskDraft('t1', { ...base, description: 'x', comment: '' }, base, 1000);
    clearTaskDraft('t1');
    expect(loadTaskDraft('t1', 1000)).toBeNull();
  });
});

describe('resolveTaskDraft', () => {
  const draft = { title: 'Post Natal v2', description: 'Briefing novo', comment: 'ajustar cor', base, savedAt: 1 };

  it('devolve os campos alterados quando a tarefa salva não mudou', () => {
    expect(resolveTaskDraft(draft, base)).toEqual({
      title: 'Post Natal v2',
      description: 'Briefing novo',
      comment: 'ajustar cor',
    });
  });

  it('não sobrescreve um campo que outra pessoa mudou depois', () => {
    const current = { title: 'Post Natal', description: 'Briefing editado por outra pessoa' };
    expect(resolveTaskDraft(draft, current)).toEqual({ title: 'Post Natal v2', comment: 'ajustar cor' });
  });

  it('é nulo sem rascunho ou quando não há nada a devolver', () => {
    expect(resolveTaskDraft(null, base)).toBeNull();
    expect(resolveTaskDraft({ ...base, comment: '', base, savedAt: 1 }, base)).toBeNull();
  });
});
