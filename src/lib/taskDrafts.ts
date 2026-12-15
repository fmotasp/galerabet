// Rascunho do que foi digitado numa tarefa e ainda não foi salvo (título, descrição, comentário).
// Fica no localStorage do navegador, então sobrevive a atualizar a página, fechar a aba ou o app.
// É apagado quando a tarefa é salva.

export const NEW_TASK_DRAFT_ID = '__new__';
const KEY_PREFIX = 'rsp-task-draft:';
const OPEN_TASK_KEY = 'rsp-open-task-id';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export interface TaskTextValues {
  title: string;
  description: string;
}

export interface TaskDraft extends TaskTextValues {
  comment: string;
  // Valores que estavam salvos quando o rascunho começou. Se a tarefa mudou depois disso
  // (outra pessoa editou), o rascunho daquele campo não é aplicado por cima.
  base: TaskTextValues;
  savedAt: number;
}

const draftKey = (taskId: string | null | undefined) => `${KEY_PREFIX}${taskId || NEW_TASK_DRAFT_ID}`;

export function hasDraftChanges(values: TaskTextValues & { comment: string }, base: TaskTextValues): boolean {
  return values.title !== base.title || values.description !== base.description || values.comment.trim() !== '';
}

export function saveTaskDraft(
  taskId: string | null | undefined,
  values: TaskTextValues & { comment: string },
  base: TaskTextValues,
  now: number = Date.now()
): void {
  try {
    if (!hasDraftChanges(values, base)) {
      localStorage.removeItem(draftKey(taskId));
      return;
    }
    const draft: TaskDraft = { ...values, base, savedAt: now };
    localStorage.setItem(draftKey(taskId), JSON.stringify(draft));
  } catch {
    // Armazenamento cheio ou bloqueado: segue sem rascunho
  }
}

export function loadTaskDraft(taskId: string | null | undefined, now: number = Date.now()): TaskDraft | null {
  try {
    const raw = localStorage.getItem(draftKey(taskId));
    if (!raw) return null;
    const draft = JSON.parse(raw) as TaskDraft;
    if (!draft || typeof draft !== 'object' || !draft.base || now - (draft.savedAt || 0) > MAX_AGE_MS) {
      localStorage.removeItem(draftKey(taskId));
      return null;
    }
    return draft;
  } catch {
    return null;
  }
}

export function clearTaskDraft(taskId: string | null | undefined): void {
  try {
    localStorage.removeItem(draftKey(taskId));
  } catch {}
}

// Decide o que do rascunho volta para o formulário, campo a campo.
// Um campo só volta se o valor salvo ainda for o mesmo de quando o rascunho começou.
export function resolveTaskDraft(
  draft: TaskDraft | null,
  current: TaskTextValues
): { title?: string; description?: string; comment?: string } | null {
  if (!draft) return null;
  const restored: { title?: string; description?: string; comment?: string } = {};
  if (draft.title !== current.title && draft.base.title === current.title) restored.title = draft.title;
  if (draft.description !== current.description && draft.base.description === current.description) {
    restored.description = draft.description;
  }
  if (draft.comment && draft.comment.trim()) restored.comment = draft.comment;
  return Object.keys(restored).length > 0 ? restored : null;
}

// Tarefa aberta nesta aba: se a página atualizar, ela é reaberta com o rascunho.
export function rememberOpenTask(taskId: string | null | undefined): void {
  try {
    sessionStorage.setItem(OPEN_TASK_KEY, taskId || NEW_TASK_DRAFT_ID);
  } catch {}
}

export function forgetOpenTask(): void {
  try {
    sessionStorage.removeItem(OPEN_TASK_KEY);
  } catch {}
}

export function getRememberedOpenTask(): string | null {
  try {
    return sessionStorage.getItem(OPEN_TASK_KEY);
  } catch {
    return null;
  }
}
