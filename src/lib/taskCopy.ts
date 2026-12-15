import { supabase } from './supabase';
import { decodeTaskDescriptionWithChecklist } from './taskUtils';
import type { Task, TaskChecklistItem } from '../types';

export type TaskCopyContent = {
  description?: string;
  checklists?: TaskChecklistItem[];
};

/**
 * O quadro carrega as tarefas sem descrição e sem checklist (para ficar leve).
 * Antes de copiar um card, busca esse conteúdo no banco para a cópia não sair vazia.
 */
export async function fetchTaskCopyContent(taskId: string): Promise<TaskCopyContent> {
  try {
    const { data, error } = await supabase
      .from('tasks')
      .select('description, checklists')
      .eq('id', taskId)
      .maybeSingle();
    if (error || !data) return {};
    const { cleanDescription, checklists: decoded } = decodeTaskDescriptionWithChecklist(data.description || '');
    const checklists = Array.isArray(data.checklists) && data.checklists.length > 0 ? data.checklists : decoded;
    return { description: cleanDescription, checklists };
  } catch {
    return {};
  }
}

/** Monta os dados da cópia de uma tarefa: volta para o backlog, sem prazo, sem comentários e sem anexos. */
export function buildTaskCopy(task: Task, content: TaskCopyContent = {}): Omit<Task, 'id' | 'createdAt'> {
  const checklists = content.checklists ?? task.checklists ?? [];
  return {
    title: `(1) ${task.title}`,
    description: content.description ?? task.description ?? '',
    status: 'backlog',
    priority: task.priority || 'medium',
    dueDate: 'Sem prazo',
    points: task.points,
    projectId: task.projectId,
    projectName: task.projectName,
    sprintId: task.sprintId,
    labels: task.labels ? [...task.labels] : [],
    members: task.members ? task.members.map((m) => ({ ...m })) : [],
    // A cópia começa com os itens desmarcados
    checklists: checklists.map((item, index) => ({
      ...item,
      id: `chk-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
      completed: false,
    })),
    checklistsCount: checklists.length,
    category: task.category,
    tags: task.tags ? [...task.tags] : [],
    comments: [],
    attachments: [],
    referenceImages: [],
    finalImages: [],
    driveFiles: [],
    commentsCount: 0,
    attachmentsCount: 0,
    isFlagged: false,
  };
}
