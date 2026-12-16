import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { parseActivityLog } from '../../context/TasksContext';
import type { Task } from '../../types';

// O quadro carrega as tarefas sem o histórico (economia de tráfego). Os relatórios precisam dele
// para saber quando cada demanda foi para Em Aprovação, quantas vezes voltou para Ajustes etc.
// Busca uma vez e guarda por alguns minutos para não baixar de novo a cada visita.
const CACHE_MS = 5 * 60 * 1000;
const BATCH = 200;
let cache: { at: number; logs: Record<string, any[]> } | null = null;
let inFlight: Promise<Record<string, any[]>> | null = null;

const fetchLogs = async (ids: string[]): Promise<Record<string, any[]>> => {
  // Quem não voltar do banco (tarefa só local) fica com histórico vazio, para não buscar de novo
  const logs: Record<string, any[]> = Object.fromEntries(ids.map((id) => [id, [] as any[]]));
  for (let i = 0; i < ids.length; i += BATCH) {
    const { data, error } = await supabase
      .from('tasks')
      .select('id, activity_log')
      .in('id', ids.slice(i, i + BATCH));
    if (error) throw error;
    (data || []).forEach((row: any) => {
      logs[row.id] = parseActivityLog(row.activity_log);
    });
  }
  return logs;
};

/** Tarefas com o histórico completo. Enquanto carrega, devolve as tarefas como estão. */
export const useTasksWithHistory = (tasks: Task[]): { tasks: Task[]; loadingHistory: boolean } => {
  const [logs, setLogs] = useState<Record<string, any[]> | null>(() =>
    cache && Date.now() - cache.at < CACHE_MS ? cache.logs : null
  );

  // Só refaz a busca quando aparecem tarefas novas, não a cada mudança de status
  const missingKey = useMemo(
    () =>
      tasks
        .filter((t) => t.activityLog === undefined && !(logs && t.id in logs))
        .map((t) => t.id)
        .join(','),
    [tasks, logs]
  );

  useEffect(() => {
    if (!missingKey) return;
    let alive = true;
    const ids = missingKey.split(',');
    const run = inFlight || (inFlight = fetchLogs(ids).finally(() => { inFlight = null; }));
    run
      .then((fetched) => {
        const merged = { ...(cache?.logs || {}), ...fetched };
        cache = { at: Date.now(), logs: merged };
        if (alive) setLogs(merged);
      })
      .catch((err) => console.warn('[Relatórios] Não foi possível carregar o histórico das demandas:', err));
    return () => {
      alive = false;
    };
  }, [missingKey]);

  const withHistory = useMemo(
    () =>
      logs
        ? tasks.map((t) => (t.activityLog === undefined && logs[t.id] ? { ...t, activityLog: logs[t.id] } : t))
        : tasks,
    [tasks, logs]
  );

  return { tasks: withHistory, loadingHistory: Boolean(missingKey) && !logs };
};
