import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { realtimeHub } from '../lib/realtimeHub';
import { logSystemAction } from '../lib/systemLog';
import { isTaskOverdue, isTaskCompleted, getTaskOverdueDays, parseTaskDueDate } from '../lib/taskDateUtils';
import { encodeTaskDescriptionWithChecklist, decodeTaskDescriptionWithChecklist, sumTaskWeight } from '../lib/taskUtils';
import { Task, TaskStatus, SpineStatusConfig, Employee } from '../types';
import { INITIAL_TASKS } from '../data/mockData';
import { useTasksStore } from '../store/useTasksStore';
import { createNotifications } from '../lib/notificationsService';
import { getRestoreStatus, getStatusLabel, isArchivedStatus, normalizeTaskStatus } from '../lib/taskArchive';
import { isApprovalStatus, formatDeliveredAt, deliveredAtFromDb } from '../lib/taskDelivery';

// A coluna delivered_at (data e hora da entrega) só é gravada se existir no banco.
// Sem ela, gravar faria a atualização inteira falhar; então o sistema segue sem guardar a data.
let hasDeliveredAtColumn = false;
const deliveredAtToDb = (value?: string): string | null => {
  const d = parseTaskDueDate(value);
  return d ? d.toISOString() : null;
};

// Histórico vindo do banco: aceita texto JSON ou array e descarta registros automáticos genéricos
export const parseActivityLog = (raw: any): any[] => {
  const list = typeof raw === 'string' ? JSON.parse(raw) : (raw || []);
  return (Array.isArray(list) ? list : []).filter((act: any) => {
    const userName = (act.user || '').trim().toLowerCase();
    const userIn = (act.userInitials || '').trim().toUpperCase();
    return userName !== 'sistema' && userIn !== 'SYS' && userName !== 'equipe' && userIn !== 'EQ';
  });
};

// Entrega = ida para Em Aprovação. Postar e Concluído não contam de novo (vale a primeira entrega).
const isDeliveryStatus = (status: string, label: string) => isApprovalStatus(status, label);

const describeStatusChange = (status: string, label: string) => {
  if (isArchivedStatus(status)) return { description: 'Demanda arquivada', details: `Movida para a coluna ${label}` };
  if (isDeliveryStatus(status, label)) return { description: 'Demanda entregue para aprovação', details: `Movida para a coluna ${label}` };
  return { description: `Status alterado para "${label}"`, details: `Movida para a coluna ${label}` };
};

export interface TasksContextType {
  tasks: Task[];
  addTask: (newTaskData: Omit<Task, 'id' | 'createdAt'>) => Promise<Task>;
  /** Cria várias tarefas de uma vez (importação). Devolve os ids criados e quantas falharam. */
  addTasksBulk: (
    list: Omit<Task, 'id' | 'createdAt'>[],
    onProgress?: (done: number, total: number) => void
  ) => Promise<{ createdIds: string[]; failed: number }>;
  deleteTasksBulk: (ids: string[]) => Promise<void>;
  updateTask: (id: string, updates: Partial<Task>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  moveTaskStatus: (id: string, newStatus: TaskStatus) => Promise<void>;
  /** Devolve uma tarefa arquivada/não postada para a coluna em que estava. */
  /** columnIds: colunas atuais do quadro (o provider só conhece as padrão). */
  restoreTask: (id: string, columnIds?: string[]) => Promise<void>;
  moveAllBacklogToDoneLocally: () => void;
  toggleFlagTask: (id: string) => Promise<void>;
  clearAllTasks: () => void;
  resetSystemKeepCredentials: () => void;
  computedMetrics: {
    totalTasks: number;
    completedTasks: number;
    overdueTasks: number;
    completionPercentage: number;
    velocity: number;
    activeProjectsCount: number;
    escalatedCount: number;
  };
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  fetchTasksFromSupabase: () => Promise<void>;
  isLoadingTasks: boolean;
  hasFetchedOnce: boolean;
}



const TasksContext = createContext<TasksContextType | null>(null);

export const TasksProvider: React.FC<{
  children: React.ReactNode;
  spineStatuses: SpineStatusConfig[];
  employees: Employee[];
  setEmployees: React.Dispatch<React.SetStateAction<Employee[]>>;
  projectsCount: number;
  currentUser: any;
  addToast: (title: string, message?: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  addActivity: (userName: string, userInitials: string, message: string, dotColor?: any) => void;
  resetAllStores?: () => void;
}> = ({
  children,
  spineStatuses,
  employees,
  setEmployees,
  projectsCount,
  currentUser,
  addToast,
  addActivity,
  resetAllStores,
}) => {
  const tasks = useTasksStore(state => state.tasks);
  const setTasks = useTasksStore(state => state.setTasks);
  const isLoadingTasks = useTasksStore(state => state.isLoadingTasks);
  const setIsLoadingTasks = useTasksStore(state => state.setIsLoadingTasks);
  const hasFetchedOnce = useTasksStore(state => state.hasFetchedOnce);
  const setHasFetchedOnce = useTasksStore(state => state.setHasFetchedOnce);

  // Helper para obter os dados do usuário autenticado no momento da ação
  const getCurrentActor = () => {
    let actor = currentUser;
    if (!actor || !actor.name) {
      try {
        const saved = localStorage.getItem('spine_logged_user');
        if (saved) {
          actor = JSON.parse(saved);
        }
      } catch (err) {}
    }
    const matchedEmp = employees.find(
      (e) =>
        (actor?.id && e.id === actor.id) ||
        (actor?.email && e.email?.toLowerCase() === actor.email.toLowerCase()) ||
        (actor?.name && e.name.toLowerCase() === actor.name.toLowerCase())
    );
    return {
      id: matchedEmp?.id || actor?.id || 'unassigned',
      name: matchedEmp?.name || actor?.name || 'Membro',
      initials: matchedEmp?.initials || actor?.initials || 'MB',
      avatarUrl: matchedEmp?.avatarUrl || actor?.avatarUrl,
    };
  };

  // Helper para mapear linha bruta do Supabase para objeto Task tipado
  const mapRowToTask = (row: any): Task => {
    const rawDesc = row.description || '';
    const { cleanDescription, checklists: decodedChecklists } = decodeTaskDescriptionWithChecklist(rawDesc);
    const resolvedChecklists = (row.checklists && row.checklists.length > 0) ? row.checklists : decodedChecklists;

    return {
      id: row.id,
      title: row.title,
      description: cleanDescription,
      category: row.category || 'Geral',
      status: normalizeTaskStatus(row.status) as TaskStatus,
      dueDate: row.due_date,
      points: Number(row.points) || 0,
      isFlagged: Boolean(row.is_flagged),
      projectId: row.project_id,
      projectName: row.project_name || 'General',
      sprintId: row.sprint_id || 'sprint-1',
      assigneeId: row.assignee_id,
      assigneeName: row.assignee_name,
      assigneeInitials: row.assignee_initials,
      members: typeof row.members === 'string' ? JSON.parse(row.members) : (row.members || []),
      labels: typeof row.labels === 'string' ? JSON.parse(row.labels) : (row.labels || []),
      attachments: typeof row.attachments === 'string' ? JSON.parse(row.attachments) : (row.attachments || []),
      checklists: resolvedChecklists,
      checklistsCount: Array.isArray(resolvedChecklists) ? resolvedChecklists.length : (row.checklists_count || 0),
      referenceImages: typeof row.reference_images === 'string' ? JSON.parse(row.reference_images) : (row.reference_images || []),
      comments: typeof row.comments === 'string' ? JSON.parse(row.comments) : (row.comments || []),
      coverImageUrl: row.cover_image_url,
      coverAttachmentId: row.cover_attachment_id,
      lastMovedAt: Number(row.last_moved_at) || Date.now(),
      // Só preenche quando a linha traz a coluna, para não apagar a data que já está na tela
      ...('delivered_at' in row ? { deliveredAt: deliveredAtFromDb(row.delivered_at) } : {}),
      // O quadro busca as tarefas sem o histórico (economia de tráfego): undefined = "não carregado",
      // diferente de [] = "sem histórico". Quem for gravar o histórico busca o completo antes (ensureActivityLog).
      activityLog: 'activity_log' in row || 'activityLog' in row ? parseActivityLog(row.activity_log ?? row.activityLog) : undefined,
      createdAt: row.created_at ? row.created_at.split('T')[0] : new Date().toISOString().split('T')[0],
    };
  };

  // Histórico completo da tarefa: usa o que já está em memória ou busca no banco.
  // Sem isso, mover um card do quadro regravava o histórico só com o último registro (apagando o resto).
  const ensureActivityLog = async (id: string, known?: any[]): Promise<any[]> => {
    if (known !== undefined) return known;
    try {
      const { data, error } = await supabase.from('tasks').select('activity_log').eq('id', id).single();
      if (!error && data) return parseActivityLog(data.activity_log);
    } catch (err) {
      console.warn('[Supabase] Não foi possível carregar o histórico da tarefa:', err);
    }
    return [];
  };

  // Busca direta e completa de tarefas no Supabase
  const fetchTasksFromSupabase = useCallback(async () => {
    // Com o quadro já carregado, atualiza em silêncio: sem esqueleto de carregamento piscando na tela
    if (useTasksStore.getState().tasks.length === 0) setIsLoadingTasks(true);
    console.log('[Supabase Tasks] Iniciando busca direta na tabela tasks...');
    try {
      // Retirado description, attachments, reference_images, comments, activity_log para economizar tráfego
      const TASK_SELECT_FIELDS = `id, title, category, status, due_date, points, is_flagged, project_id, project_name, sprint_id, assignee_id, assignee_name, assignee_initials, members, labels, cover_attachment_id, cover_image_url, last_moved_at, created_at, updated_at`;
      let fields = `${TASK_SELECT_FIELDS}, delivered_at`;
      let { data, error } = await supabase
        .from('tasks')
        .select(fields)
        .order('last_moved_at', { ascending: false })
        .limit(1000);
      hasDeliveredAtColumn = !error;
      if (error && (error.code === '42703' || error.message?.includes('delivered_at'))) {
        // Banco ainda sem a coluna delivered_at: carrega sem ela
        fields = TASK_SELECT_FIELDS;
        ({ data, error } = await supabase
          .from('tasks')
          .select(fields)
          .order('last_moved_at', { ascending: false })
          .limit(1000));
      }

      console.log('[Supabase Tasks] Resposta com order:', { count: data?.length, error });

      // Fallback: se falhar com order, tenta sem order
      if (error || !data || data.length === 0) {
        console.log('[Supabase Tasks] Tentando fallback sem order...');
        const fallbackRes = await supabase.from('tasks').select(fields).limit(1000);
        console.log('[Supabase Tasks] Resposta fallback sem order:', { count: fallbackRes.data?.length, error: fallbackRes.error });
        if (fallbackRes.data && fallbackRes.data.length > 0) {
          data = fallbackRes.data;
          error = fallbackRes.error;
        }
      }

      if (error) {
        console.error('[Supabase Tasks] ERRO ao buscar tarefas do banco:', error);
        return;
      }

      if (data && Array.isArray(data)) {
        console.log(`[Supabase Tasks] ✅ Sucesso: ${data.length} tarefas recebidas do Supabase!`);
        const mapped = data.map(mapRowToTask);
        setTasks(mapped);
      } else {
        console.warn('[Supabase Tasks] Supabase retornou array vazio ou nulo.');
      }
    } catch (err) {
      console.error('[Supabase Tasks] Falha de exceção ao carregar tarefas:', err);
    } finally {
      setIsLoadingTasks(false);
      setHasFetchedOnce(true);
    }
  }, [supabase]);

  // Busca inicial imediata ao montar o contexto
  useEffect(() => {
    fetchTasksFromSupabase();
  }, [fetchTasksFromSupabase]);

  // Inscrição em tempo real compartilhada (Supabase Realtime WebSockets) para todos os usuários
  useEffect(() => {
    const unsubscribe = realtimeHub.subscribe('tasks', (payload) => {
      if (payload.eventType === 'INSERT' && payload.new?.id) {
        const incomingTask = mapRowToTask(payload.new);
        setTasks((prev) => {
          if (prev.some((t) => t.id === incomingTask.id)) {
            return prev.map((t) => (t.id === incomingTask.id ? { ...t, ...incomingTask } : t));
          }
          return [incomingTask, ...prev];
        });
      } else if (payload.eventType === 'UPDATE' && payload.new?.id) {
        const updatedTask = mapRowToTask(payload.new);
        setTasks((prev) =>
          prev.map((t) => (t.id === updatedTask.id ? { ...t, ...updatedTask } : t))
        );
      } else if (payload.eventType === 'DELETE' && payload.old?.id) {
        setTasks((prev) => prev.filter((t) => t.id !== payload.old.id));
      }
    });

    // Voltou para a aba depois de muito tempo fora: atualiza só as tarefas, em silêncio (sem tela de
    // carregamento), para trazer o que mudou enquanto o tempo real estava desconectado.
    // Trocas rápidas de aba não buscam nada (economia de tráfego do Supabase).
    const STALE_AFTER_MS = 5 * 60 * 1000;
    let hiddenAt: number | null = null;
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
      } else if (hiddenAt !== null) {
        const awayMs = Date.now() - hiddenAt;
        hiddenAt = null;
        if (awayMs >= STALE_AFTER_MS) fetchTasksFromSupabase();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Quando qualquer usuário faz login ou troca de conta, busca imediatamente todas as tarefas do Supabase
    const handleLoginEvent = () => {
      fetchTasksFromSupabase();
    };
    window.addEventListener('spine_user_logged_in', handleLoginEvent);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('spine_user_logged_in', handleLoginEvent);
      unsubscribe();
    };
  }, [fetchTasksFromSupabase]);

  // Se o currentUser mudar (ex: login efetuado), dispara a busca no Supabase
  useEffect(() => {
    if (currentUser?.id) {
      fetchTasksFromSupabase();
    }
  }, [currentUser?.id, fetchTasksFromSupabase]);


  // Notifications for tasks due in <= 2 days
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'granted') {
      const now = new Date();
      tasks.forEach((t) => {
        if (isTaskCompleted(t) || !t.dueDate || t.dueDate === 'Sem prazo') return;
        let dueObj: Date | null = null;
        if (t.dueDate.includes('/')) {
          const parts = t.dueDate.split('/');
          if (parts.length === 3) dueObj = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
        } else if (t.dueDate.includes('-')) {
          dueObj = new Date(t.dueDate);
        }
        if (dueObj && !isNaN(dueObj.getTime())) {
          const diffDays = (dueObj.getTime() - now.getTime()) / (1000 * 3600 * 24);
          if (diffDays >= -0.5 && diffDays <= 2) {
            const notifiedKey = `spine_notified_${t.id}_${t.dueDate}`;
            if (!sessionStorage.getItem(notifiedKey)) {
              sessionStorage.setItem(notifiedKey, 'true');
              new Notification(`Alerta de Prazo Spine 🚨`, {
                body: `A tarefa "${t.title}" vence em breve (${t.dueDate})!`,
              });
            }
          }
        }
      });
    }
  }, [tasks]);


  // Task Actions
  const addTask = useCallback(async (newTaskData: Omit<Task, 'id' | 'createdAt'>) => {
    const newId = `task-${Date.now()}`;
    const actor = getCurrentActor();
    const hasRealActor = actor.name && actor.name !== 'Membro' && actor.name !== 'Equipe';
    const authorName = hasRealActor ? actor.name : (newTaskData.assigneeName && newTaskData.assigneeName !== 'Sem membro' ? newTaskData.assigneeName : '');
    const authorInitials = hasRealActor ? actor.initials : (newTaskData.assigneeInitials && newTaskData.assigneeInitials !== 'SM' ? newTaskData.assigneeInitials : '');
    const authorAvatar = hasRealActor ? actor.avatarUrl : undefined;

    const initialActivityLog = authorName ? [
      {
        id: `act-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        type: 'created' as const,
        user: authorName,
        userInitials: authorInitials || authorName.substring(0, 2).toUpperCase(),
        avatarUrl: authorAvatar,
        description: `Demanda criada`,
        timestamp: new Date().toISOString(),
        details: `Criada no quadro`,
      },
    ] : [];

    let updatedMembers = [...(newTaskData.members || [])];
    const existingMemberIds = new Set(updatedMembers.map(m => m.id));

    // Se o criador da tarefa for conhecido e ainda não estiver na lista de membros, adiciona-o
    if (actor.name && actor.name !== 'Membro' && actor.id !== 'unassigned' && !existingMemberIds.has(actor.id)) {
      updatedMembers.push({
        id: actor.id,
        name: actor.name,
        initials: actor.initials,
        avatarUrl: actor.avatarUrl,
      });
      existingMemberIds.add(actor.id);
    }

    const newTask: Task = {
      ...newTaskData,
      members: updatedMembers,
      id: newId,
      createdAt: new Date().toISOString().split('T')[0],
      commentsCount: 0,
      attachmentsCount: 0,
      lastMovedAt: Date.now(),
      activityLog: initialActivityLog,
    };

    setTasks((prev) => [newTask, ...prev]);

    try {
      const payload = {
        id: newTask.id,
        title: newTask.title,
        description: encodeTaskDescriptionWithChecklist(newTask.description || '', newTask.checklists || []),
        category: newTask.category || 'Geral',
        status: (newTask.status === 'overdue' ? 'novos_pedidos' : newTask.status) || 'backlog',
        due_date: newTask.dueDate || null,
        points: newTask.points || 0,
        is_flagged: Boolean(newTask.isFlagged),
        project_id: newTask.projectId || null,
        project_name: newTask.projectName || 'General',
        sprint_id: newTask.sprintId || 'sprint-1',
        assignee_id: newTask.assigneeId || null,
        assignee_name: newTask.assigneeName || null,
        assignee_initials: newTask.assigneeInitials || null,
        members: newTask.members || [],
        labels: newTask.labels || [],
        reference_images: newTask.referenceImages || [],
        attachments: newTask.attachments || [],
        comments: newTask.comments || [],
        checklists: newTask.checklists || [],
        cover_image_url: newTask.coverImageUrl || null,
        cover_attachment_id: newTask.coverAttachmentId || null,
        last_moved_at: newTask.lastMovedAt,
        activity_log: initialActivityLog,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const { error: sbErr } = await supabase.from('tasks').insert([payload]);
      if (sbErr) {
        console.warn('[Supabase] Tentando inserção sem campos adicionais devido a:', sbErr.message);
        const { activity_log, checklists, ...fallbackPayload } = payload;
        const { error: retryErr } = await supabase.from('tasks').insert([fallbackPayload]);
        if (retryErr) {
          console.error('[Supabase] Falha ao inserir tarefa (fallback):', retryErr.message);
        }
      }
    } catch (sbErr) {
      console.warn('Supabase task insert warning:', sbErr);
    }

    if (newTask.assigneeId) {
      setEmployees((prev) =>
        prev.map((emp) =>
          emp.id === newTask.assigneeId
            ? {
                ...emp,
                assignedTaskCount: emp.assignedTaskCount + 1,
                currentWorkload: Math.min(100, emp.currentWorkload + 15),
              }
            : emp
        )
      );
    }

    addActivity(currentUser?.name || 'Theo R.', currentUser?.initials || 'TR', `criou a tarefa "${newTask.title}"`, 'blue');
    addToast('Task Created! 🚀', `"${newTask.title}" added to board.`);
    logSystemAction('CREATE', newTask.id, newTask.title, authorName || 'Desconhecido', {
      initialStatus: newTask.status
    });
    
    return newTask;
  }, [employees, currentUser, addActivity, addToast, setEmployees, setTasks]);

  const addTasksBulk = useCallback(
    async (list: Omit<Task, 'id' | 'createdAt'>[], onProgress?: (done: number, total: number) => void) => {
      const actor = getCurrentActor();
      const hasRealActor = actor.name && actor.name !== 'Membro' && actor.name !== 'Equipe';
      const nowMs = Date.now();
      const nowIso = new Date().toISOString();
      const batchId = Math.random().toString(36).slice(2, 7);

      const newTasks: Task[] = list.map((data, index) => {
        const members = [...(data.members || [])];
        if (hasRealActor && actor.id !== 'unassigned' && !members.some((m) => m.id === actor.id)) {
          members.push({ id: actor.id, name: actor.name, initials: actor.initials, avatarUrl: actor.avatarUrl });
        }
        return {
          ...data,
          members,
          // id único por tarefa: o addTask usa só Date.now(), que repetiria dentro do mesmo milissegundo
          id: `task-${nowMs}-${batchId}-${index}`,
          createdAt: nowIso.split('T')[0],
          commentsCount: 0,
          attachmentsCount: 0,
          lastMovedAt: nowMs,
          activityLog: hasRealActor
            ? [
                {
                  id: `act-${nowMs}-${batchId}-${index}`,
                  type: 'created' as const,
                  user: actor.name,
                  userInitials: actor.initials || actor.name.substring(0, 2).toUpperCase(),
                  avatarUrl: actor.avatarUrl,
                  description: 'Demanda criada',
                  timestamp: nowIso,
                  details: 'Criada por importação em massa',
                },
              ]
            : [],
        };
      });

      const toPayload = (t: Task) => ({
        id: t.id,
        title: t.title,
        description: encodeTaskDescriptionWithChecklist(t.description || '', t.checklists || []),
        category: t.category || 'Geral',
        status: (t.status === 'overdue' ? 'novos_pedidos' : t.status) || 'backlog',
        due_date: t.dueDate || null,
        points: t.points || 0,
        is_flagged: Boolean(t.isFlagged),
        project_id: t.projectId || null,
        project_name: t.projectName || 'General',
        sprint_id: t.sprintId || 'sprint-1',
        assignee_id: t.assigneeId || null,
        assignee_name: t.assigneeName || null,
        assignee_initials: t.assigneeInitials || null,
        members: t.members || [],
        labels: t.labels || [],
        reference_images: t.referenceImages || [],
        attachments: t.attachments || [],
        comments: t.comments || [],
        checklists: t.checklists || [],
        cover_image_url: t.coverImageUrl || null,
        cover_attachment_id: t.coverAttachmentId || null,
        last_moved_at: t.lastMovedAt,
        activity_log: t.activityLog || [],
        created_at: nowIso,
        updated_at: nowIso,
      });

      const CHUNK = 20;
      const createdIds: string[] = [];
      let failed = 0;

      for (let i = 0; i < newTasks.length; i += CHUNK) {
        const chunk = newTasks.slice(i, i + CHUNK);
        const payload = chunk.map(toPayload);
        let ok = false;
        try {
          let { error } = await supabase.from('tasks').insert(payload);
          if (error) {
            // Mesma tolerância do addTask: tenta de novo sem colunas que podem não existir no banco
            const fallback = payload.map(({ activity_log, checklists, ...rest }) => rest);
            ({ error } = await supabase.from('tasks').insert(fallback));
          }
          ok = !error;
          if (error) console.error('[Supabase] Falha ao inserir lote de tarefas:', error.message);
        } catch (err) {
          console.error('[Supabase] Falha ao inserir lote de tarefas:', err);
        }
        if (ok) createdIds.push(...chunk.map((t) => t.id));
        else failed += chunk.length;
        onProgress?.(Math.min(i + CHUNK, newTasks.length), newTasks.length);
      }

      // O quadro só recebe o que realmente foi gravado no banco, na ordem do documento
      const saved = new Set(createdIds);
      setTasks((prev) => [...newTasks.filter((t) => saved.has(t.id)), ...prev]);

      if (createdIds.length > 0) {
        addActivity(currentUser?.name || 'Theo R.', currentUser?.initials || 'TR', `importou ${createdIds.length} tarefas em massa`, 'blue');
        logSystemAction('CREATE', createdIds[0], `Importação em massa: ${createdIds.length} tarefas`, actor.name || 'Desconhecido', {
          count: createdIds.length,
          failed,
        });
      }
      return { createdIds, failed };
    },
    [currentUser, addActivity, setTasks]
  );

  const deleteTasksBulk = useCallback(
    async (ids: string[]) => {
      if (ids.length === 0) return;
      try {
        await supabase.from('tasks').delete().in('id', ids);
        logSystemAction('DELETE', ids[0], `Importação em massa desfeita: ${ids.length} tarefas`, getCurrentActor().name || 'Desconhecido', {
          count: ids.length,
        });
      } catch (err) {
        console.warn('Supabase bulk delete warning:', err);
      }
      const gone = new Set(ids);
      setTasks((prev) => prev.filter((t) => !gone.has(t.id)));
    },
    [setTasks]
  );

  const updateTask = useCallback(async (id: string, updates: Partial<Task>) => {
    const now = Date.now();
    const actor = getCurrentActor();
    const currentTasks = useTasksStore.getState().tasks;
    const targetTask = currentTasks.find((t) => t.id === id);

    let nextActivityLog = updates.activityLog ?? (targetTask?.activityLog ? [...targetTask.activityLog] : []);
    // Registro de mudança de status a anexar ao histórico completo na hora de gravar
    let pendingStatusActivity: any = null;

    if (targetTask && updates.status && updates.status !== targetTask.status) {
      const statusLabel = getStatusLabel(updates.status, spineStatuses);
      const { description, details } = describeStatusChange(updates.status, statusLabel);

      pendingStatusActivity = {
        id: `act-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        type: (isDeliveryStatus(updates.status, statusLabel) ? 'delivered' : 'status_changed') as any,
        user: actor.name || targetTask.assigneeName || 'Membro',
        userInitials: actor.initials || targetTask.assigneeInitials || 'MB',
        avatarUrl: actor.avatarUrl,
        description,
        timestamp: new Date().toISOString(),
        details,
        fromStatus: targetTask.status,
        toStatus: updates.status,
      };

      nextActivityLog = [...nextActivityLog, pendingStatusActivity];
      if (updates.activityLog !== undefined) updates.activityLog = nextActivityLog;
    }

    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          const next = { ...t, ...updates };
          // Só mexe no histórico local se ele mudou e já estava carregado; senão continua "não carregado"
          if (updates.activityLog !== undefined || (pendingStatusActivity && t.activityLog !== undefined)) {
            next.activityLog = nextActivityLog;
          }
          if (updates.status && updates.status !== t.status) {
            next.lastMovedAt = now;
          }
          return next;
        }
        return t;
      })
    );



    try {
      const payload: any = {};
      if (updates.status !== undefined) {
        if (updates.status === 'overdue' && targetTask && targetTask.status !== 'overdue') {
          console.warn('[Safety Lock] Ignoring overdue status update from cache.');
        } else {
          payload.status = updates.status;
          payload.last_moved_at = now;
        }
      }
      if (updates.title !== undefined) payload.title = updates.title;
      if (updates.description !== undefined || updates.checklists !== undefined) {
        const currentTask = targetTask;
        const baseDescription = updates.description !== undefined ? updates.description : (currentTask?.description || '');
        const baseChecklists = updates.checklists !== undefined ? updates.checklists : (currentTask?.checklists || []);
        payload.description = encodeTaskDescriptionWithChecklist(baseDescription, baseChecklists);
      }
      if (updates.category !== undefined) payload.category = updates.category;
      if (updates.dueDate !== undefined) payload.due_date = updates.dueDate;
      if (updates.assigneeId !== undefined) payload.assignee_id = updates.assigneeId;
      if (updates.assigneeName !== undefined) payload.assignee_name = updates.assigneeName;
      if (updates.assigneeInitials !== undefined) payload.assignee_initials = updates.assigneeInitials;
      if (updates.members !== undefined) payload.members = updates.members;
      if (updates.labels !== undefined) payload.labels = updates.labels;
      if (updates.referenceImages !== undefined) payload.reference_images = updates.referenceImages;
      if (updates.attachments !== undefined) payload.attachments = updates.attachments;
      if (updates.comments !== undefined) payload.comments = updates.comments;
      if (updates.points !== undefined) payload.points = updates.points;
      if (updates.isFlagged !== undefined) payload.is_flagged = updates.isFlagged;
      if (updates.coverImageUrl !== undefined) payload.cover_image_url = updates.coverImageUrl;
      if (updates.coverAttachmentId !== undefined) payload.cover_attachment_id = updates.coverAttachmentId;
      if (updates.projectName !== undefined) payload.project_name = updates.projectName;
      if (updates.projectId !== undefined) payload.project_id = updates.projectId;
      if (updates.sprintId !== undefined) payload.sprint_id = updates.sprintId;
      if (updates.driveFolderId !== undefined) payload.drive_folder_id = updates.driveFolderId;
      if (updates.driveFolderUrl !== undefined) payload.drive_folder_url = updates.driveFolderUrl;
      if (updates.deliveredAt !== undefined && hasDeliveredAtColumn) payload.delivered_at = deliveredAtToDb(updates.deliveredAt);
      if (updates.activityLog !== undefined) {
        payload.activity_log = updates.activityLog;
      } else if (pendingStatusActivity) {
        // Histórico não veio junto: busca o completo no banco e só acrescenta a mudança de status
        const fullLog = await ensureActivityLog(id, targetTask?.activityLog);
        payload.activity_log = [...fullLog, pendingStatusActivity];
        setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, activityLog: payload.activity_log } : t)));
      }

      const { error: sbErr } = await supabase.from('tasks').update(payload).eq('id', id);
      if (sbErr) {
        console.warn('[Supabase] Tentando atualizar sem campos adicionais devido a:', sbErr.message);
        const { activity_log, checklists, delivered_at, ...fallbackPayload } = payload;
        const { error: retryErr } = await supabase.from('tasks').update(fallbackPayload).eq('id', id);
        if (retryErr) {
          console.error('[Supabase] Fallback update failed:', retryErr.message);
          // Try absolute bare minimum if status was provided
          if (updates.status !== undefined) {
             const { error: thirdErr } = await supabase.from('tasks').update({ status: updates.status, last_moved_at: now }).eq('id', id);
             if (thirdErr) {
                setTasks((prev) => prev.map((t) => (t.id === id ? targetTask : t)));
                addToast('Erro ao Salvar ⚠️', 'Falha ao salvar no servidor.', 'error');
             }
          } else {
             setTasks((prev) => prev.map((t) => (t.id === id ? targetTask : t)));
             addToast('Erro ao Salvar ⚠️', 'Falha ao salvar no servidor.', 'error');
          }
        }
      }
      
      if (targetTask) {
        logSystemAction('UPDATE', id, targetTask.title, actor.name || 'Membro desconhecido', {
          updatedFields: Object.keys(updates)
        });
      }
    } catch (sbErr) {
      console.warn('Supabase task update warning:', sbErr);
    }
  }, [spineStatuses, addToast, setTasks, currentUser]);

  const deleteTask = async (id: string) => {
    const taskToDelete = tasks.find((t) => t.id === id);

    import('../lib/googleDrive').then(({ deleteDriveFolder }) => {
      deleteDriveFolder(taskToDelete?.driveFolderId, taskToDelete?.title).then((success) => {
        if (success) {
          console.log(`Pasta do Google Drive referente a "${taskToDelete?.title}" excluída com sucesso.`);
        }
      });
    });

    try {
      await supabase.from('tasks').delete().eq('id', id);
      const actor = getCurrentActor();
      if (taskToDelete) {
        logSystemAction('DELETE', id, taskToDelete.title, actor.name || 'Membro desconhecido', {
          deletedStatus: taskToDelete.status,
          deletedMembers: taskToDelete.members?.map(m => m.name),
        });
      }
    } catch (sbErr) {
      console.warn('Supabase task delete warning:', sbErr);
    }

    setTasks((prev) => prev.filter((t) => t.id !== id));
    if (taskToDelete?.assigneeId) {
      setEmployees((prev) =>
        prev.map((emp) =>
          emp.id === taskToDelete.assigneeId
            ? {
                ...emp,
                assignedTaskCount: Math.max(0, emp.assignedTaskCount - 1),
                currentWorkload: Math.max(10, emp.currentWorkload - 10),
              }
            : emp
        )
      );
    }
    addToast('Task Deleted', `Removed "${taskToDelete?.title || 'task'}"`, 'info');
  };

  const moveTaskStatus = useCallback(async (id: string, newStatus: TaskStatus) => {
    const currentTasks = useTasksStore.getState().tasks;
    const targetTask = currentTasks.find((t) => t.id === id);
    if (!targetTask) return;

    const oldStatus = targetTask.status;
    if (oldStatus === newStatus) return;

    const now = Date.now();
    const statusLabel = getStatusLabel(newStatus, spineStatuses);
    const isParked = isArchivedStatus(newStatus);
    const isApprovalOrDone = isDeliveryStatus(newStatus, statusLabel);

    // Cada ida para Em Aprovação marca a entrega com a data e hora atuais (voltou de Ajustes = nova entrega).
    // Postar, Concluído e as outras colunas não mudam nem apagam essa data.
    const nextDeliveredAt = !isParked && isApprovalOrDone ? formatDeliveredAt(new Date()) : targetTask.deliveredAt;

    let nextAssigneeId = targetTask.assigneeId;
    let nextAssigneeName = targetTask.assigneeName;
    let nextAssigneeInitials = targetTask.assigneeInitials;
    let nextMembers = targetTask.members ? [...targetTask.members] : [];

    const actor = getCurrentActor();
    const actorName = actor.name || targetTask.assigneeName || 'Membro';
    const actorInitials = actor.initials || targetTask.assigneeInitials || 'MB';
    const actorAvatar = actor.avatarUrl;

    const newActivity = {
      id: `act-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      type: (isApprovalOrDone ? 'delivered' : 'status_changed') as any,
      user: actorName,
      userInitials: actorInitials,
      avatarUrl: actorAvatar,
      ...describeStatusChange(newStatus, statusLabel),
      timestamp: new Date().toISOString(),
      fromStatus: oldStatus,
      toStatus: newStatus,
    };

    // Mostra a mudança na hora; o histórico completo (se não estava carregado) é buscado antes de gravar
    let nextActivityLog = [...(targetTask.activityLog || []), newActivity];

    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          return {
            ...t,
            status: newStatus,
            assigneeId: nextAssigneeId,
            assigneeName: nextAssigneeName,
            assigneeInitials: nextAssigneeInitials,
            members: nextMembers,
            lastMovedAt: now,
            deliveredAt: nextDeliveredAt,
            activityLog: nextActivityLog,
          };
        }
        return t;
      })
    );



    try {
      if (targetTask.activityLog === undefined) {
        const fullLog = await ensureActivityLog(id);
        nextActivityLog = [...fullLog, newActivity];
        setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, activityLog: nextActivityLog } : t)));
      }
      const updatePayload: Record<string, any> = {
        status: newStatus,
        last_moved_at: now,
        activity_log: nextActivityLog,
      };
      if (hasDeliveredAtColumn && nextDeliveredAt !== targetTask.deliveredAt) {
        updatePayload.delivered_at = deliveredAtToDb(nextDeliveredAt);
      }

      if ((newStatus === 'in_review' || newStatus.toLowerCase().includes('revis')) && nextAssigneeId !== targetTask.assigneeId) {
        updatePayload.assignee_id = nextAssigneeId;
        updatePayload.assignee_name = nextAssigneeName;
        updatePayload.assignee_initials = nextAssigneeInitials;
        updatePayload.members = nextMembers;
      }

      const { error: sbErr } = await supabase.from('tasks').update(updatePayload).eq('id', id);
      
      if (sbErr) {
        console.error('[Supabase] Falha ao atualizar status:', sbErr.message);
        const { error: fallbackErr } = await supabase.from('tasks').update({ status: newStatus, last_moved_at: now }).eq('id', id);
        
        if (fallbackErr) {
          console.error('[Supabase] Fallback de status falhou:', fallbackErr.message);
          
          // ROLLBACK
          setTasks((prev) => prev.map((t) => (t.id === id ? targetTask : t)));
          addToast('Erro ao Mover ⚠️', 'Falha ao salvar no servidor. A tarefa voltou ao status anterior.', 'error');
          return;
        }
      }
      
      logSystemAction('UPDATE', id, targetTask.title, actorName, {
        actionDetail: 'Mudança de status da coluna',
        fromStatus: oldStatus,
        toStatus: newStatus
      });
    } catch (sbErr) {
      console.warn('Supabase move status warning:', sbErr);
    }

    if (isParked) {
      addToast('Tarefa arquivada 🗂️', `"${targetTask.title}" foi para a coluna ${statusLabel}.`, 'info');
    } else if (newStatus === 'done' || newStatus.toLowerCase().includes('concl') || newStatus.toLowerCase().includes('done')) {
      addActivity(targetTask.assigneeName || 'User', targetTask.assigneeInitials || 'US', `completed task "${targetTask.title}"`, 'green');
      addToast('Task Completed! 🎉', `"${targetTask.title}" is now done.`);
    } else {
      addActivity(
        targetTask.assigneeName || 'User',
        targetTask.assigneeInitials || 'US',
        `moved "${targetTask.title}" to ${statusLabel}`,
        newStatus === 'overdue' || newStatus === 'blocked' ? 'orange' : 'blue'
      );
      addToast('Status Updated', `Moved to ${statusLabel}`);
    }

    // Notificar todos os membros da tarefa (exceto o próprio ator)
    try {
      const actor = getCurrentActor();
      const actorEmployeeId = currentUser?.employeeId || currentUser?.id || '';
      const memberIds = (targetTask.members || [])
        .map((m: any) => m.id)
        .filter((mid: string) => mid && mid !== actorEmployeeId);
      if (memberIds.length > 0) {
        createNotifications({
          recipientIds: memberIds,
          actorId: actorEmployeeId,
          actorName: actor.name,
          actorInitials: actor.initials,
          actorAvatarUrl: actor.avatarUrl,
          type: 'task_status_changed',
          taskId: targetTask.id,
          taskTitle: targetTask.title,
          detail: `para "${statusLabel}"`,
        });
      }
    } catch (_) {}
  }, [spineStatuses, currentUser, addActivity, addToast, setTasks]);

  // Tira a tarefa de Arquivado e devolve para a coluna onde ela estava antes
  const restoreTask = useCallback(async (id: string, columnIds?: string[]) => {
    const targetTask = useTasksStore.getState().tasks.find((t) => t.id === id);
    if (!targetTask) return;
    const log = await ensureActivityLog(id, targetTask.activityLog);
    const target = getRestoreStatus(log, columnIds && columnIds.length > 0 ? columnIds : spineStatuses.map((s) => s.id));
    if (targetTask.activityLog === undefined) {
      setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, activityLog: log } : t)));
    }
    await moveTaskStatus(id, target);
  }, [spineStatuses, moveTaskStatus, setTasks]);

  const moveAllBacklogToDoneLocally = () => {
    const count = tasks.filter(
      (t) => t.status === 'backlog' || t.status.toLowerCase().includes('backlog')
    ).length;

    if (count === 0) {
      addToast('Backlog Vazio', 'Não há tarefas no backlog para mover.', 'info');
      return;
    }

    setTasks((prev) =>
      prev.map((t) => {
        if (t.status === 'backlog' || t.status.toLowerCase().includes('backlog')) {
          return { ...t, status: 'done' };
        }
        return t;
      })
    );

    addToast(
      'Backlog Movido para Concluídas ✅',
      `${count} tarefas do Backlog foram marcadas como concluídas.`,
      'success'
    );
  };

  const toggleFlagTask = async (id: string) => {
    let nowFlagged = false;
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          nowFlagged = !t.isFlagged;
          return { ...t, isFlagged: nowFlagged };
        }
        return t;
      })
    );

    try {
      await supabase.from('tasks').update({ is_flagged: nowFlagged, updated_at: new Date().toISOString() }).eq('id', id);
    } catch (sbErr) {
      console.warn('Supabase toggle flag warning:', sbErr);
    }

    const task = tasks.find((t) => t.id === id);
    if (task) {
      if (nowFlagged) {
        addActivity(currentUser?.name || 'Theo R.', currentUser?.initials || 'TR', `marcou a tarefa "${task.title}" como prioritária / alerta`, 'orange');
        addToast('Tarefa Marcada', `"${task.title}" marcada como prioridade / alerta.`, 'warning');
      } else {
        addToast('Alerta Removido', `"${task.title}" desmarcada.`, 'info');
      }
    }
  };

  const clearAllTasks = () => {
    setTasks([]);
    supabase.from('tasks').delete().neq('id', '0').then();

    addActivity('Admin', 'AD', 'limpou todas as tarefas do sistema', 'orange');
    addToast('Tarefas Limpas', 'Todas as tarefas do sistema foram removidas com sucesso.', 'info');
  };

  const resetSystemKeepCredentials = () => {
    setTasks([]);
    supabase.from('tasks').delete().neq('id', '0').then();

    if (resetAllStores) {
      resetAllStores();
    }

    addToast('Sistema Limpo! 🧹', 'Todo o sistema foi resetado com sucesso.', 'success');
  };

  // Visibility & computed metrics
  const visibleTasks = useMemo(() => tasks, [tasks]);

  // Cada ponto da demanda conta como uma tarefa
  const completedTasksCount = sumTaskWeight(visibleTasks.filter((t) => isTaskCompleted(t)));
  const overdueTasksCount = sumTaskWeight(visibleTasks.filter((t) => isTaskOverdue(t)));
  const totalTasksCount = sumTaskWeight(visibleTasks);
  const completionPercentage = totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0;
  const uniqueProjectsCount = new Set(visibleTasks.map((t) => t.projectId).filter(Boolean)).size || projectsCount;
  const velocityPoints = totalTasksCount;
  const flaggedOrOverdueCount = visibleTasks.filter((t) => t.isFlagged || isTaskOverdue(t) || t.status === 'blocked').length;

  const computedMetrics = {
    totalTasks: totalTasksCount,
    completedTasks: completedTasksCount,
    overdueTasks: overdueTasksCount,
    completionPercentage,
    velocity: velocityPoints,
    activeProjectsCount: uniqueProjectsCount,
    escalatedCount: flaggedOrOverdueCount,
  };

  return (
    <TasksContext.Provider
      value={{
        tasks: visibleTasks,
        addTask,
        addTasksBulk,
        deleteTasksBulk,
        updateTask,
        deleteTask,
        moveTaskStatus,
        restoreTask,
        moveAllBacklogToDoneLocally,
        toggleFlagTask,
        clearAllTasks,
        resetSystemKeepCredentials,
        computedMetrics,
        setTasks,
        fetchTasksFromSupabase,
        isLoadingTasks,
        hasFetchedOnce,
      }}
    >
      {children}
    </TasksContext.Provider>
  );
};

export const useTasks = (): TasksContextType => {
  const context = useContext(TasksContext);
  if (!context) {
    throw new Error('useTasks must be used within a TasksProvider');
  }
  return context;
};
