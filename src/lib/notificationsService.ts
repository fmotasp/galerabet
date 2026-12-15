import { supabase } from './supabase';

// ─────────────────────────────────────────────────────────────
// Tipos
// ─────────────────────────────────────────────────────────────

export type NotificationType =
  | 'task_status_changed'
  | 'task_comment_added'
  | 'task_member_added'
  | 'task_overdue'
  | 'task_created'
  | 'task_flagged'
  | 'task_mentioned';

// Enquanto o banco não tiver 'task_mentioned' na lista de tipos permitidos
// (supabase/migrations/20261214_notifications_mentions.sql), a menção é gravada como
// comentário com este prefixo no detalhe e exibida como menção do mesmo jeito.
export const MENTION_DETAIL_PREFIX = '[mencao] ';

export const isMentionNotification = (n: Pick<AppNotification, 'type' | 'detail'>): boolean =>
  n.type === 'task_mentioned' || (n.type === 'task_comment_added' && (n.detail || '').startsWith(MENTION_DETAIL_PREFIX));

export interface AppNotification {
  id: string;
  recipient_id: string;
  actor_name: string;
  actor_initials: string;
  actor_avatar_url?: string;
  type: NotificationType;
  task_id?: string;
  task_title?: string;
  detail?: string;
  is_read: boolean;
  created_at: string;
}

// ─────────────────────────────────────────────────────────────
// Helpers internos
// ─────────────────────────────────────────────────────────────

function mapRow(row: any): AppNotification {
  return {
    id: row.id,
    recipient_id: row.recipient_id,
    actor_name: row.actor_name,
    actor_initials: row.actor_initials || '',
    actor_avatar_url: row.actor_avatar_url,
    type: row.type as NotificationType,
    task_id: row.task_id,
    task_title: row.task_title,
    detail: row.detail,
    is_read: Boolean(row.is_read),
    created_at: row.created_at,
  };
}

// ─────────────────────────────────────────────────────────────
// API pública
// ─────────────────────────────────────────────────────────────

/**
 * Cria notificações para um ou mais destinatários.
 * Nunca notifica o próprio autor da ação.
 */
export async function createNotifications(params: {
  recipientIds: string[];
  actorId: string;        // employee_id do autor (para excluir da lista)
  actorName: string;
  actorInitials: string;
  actorAvatarUrl?: string;
  type: NotificationType;
  taskId?: string;
  taskTitle?: string;
  detail?: string;
}): Promise<void> {
  const targets = params.recipientIds.filter((id) => id !== params.actorId);
  if (targets.length === 0) return;

  const rows = targets.map((recipient_id) => ({
    recipient_id,
    actor_name: params.actorName,
    actor_initials: params.actorInitials,
    actor_avatar_url: params.actorAvatarUrl || null,
    type: params.type,
    task_id: params.taskId || null,
    task_title: params.taskTitle || null,
    detail: params.detail || null,
    is_read: false,
  }));

  const { error } = await supabase.from('notifications').insert(rows);
  if (error && params.type === 'task_mentioned') {
    // Banco ainda sem o tipo novo (CHECK constraint): grava como comentário marcado como menção
    const fallbackRows = rows.map((r) => ({
      ...r,
      type: 'task_comment_added',
      detail: `${MENTION_DETAIL_PREFIX}${params.detail || ''}`,
    }));
    const { error: fallbackError } = await supabase.from('notifications').insert(fallbackRows);
    if (fallbackError) {
      console.error('[Notifications] Erro ao criar notificações de menção:', fallbackError.message);
    }
    return;
  }
  if (error) {
    console.error('[Notifications] Erro ao criar notificações:', error.message);
  }
}

/**
 * Busca as últimas 40 notificações de um usuário.
 */
export async function fetchNotifications(
  recipientId: string
): Promise<AppNotification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('recipient_id', recipientId)
    .order('created_at', { ascending: false })
    .limit(40);

  if (error) {
    console.error('[Notifications] Erro ao buscar notificações:', error.message);
    return [];
  }
  return (data || []).map(mapRow);
}

/**
 * Marca uma notificação individual como lida.
 */
export async function markNotificationRead(id: string): Promise<void> {
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', id);
  if (error) {
    console.error('[Notifications] Erro ao marcar como lida:', error.message);
  }
}

/**
 * Marca todas as notificações de um usuário como lidas.
 */
export async function markAllNotificationsRead(recipientId: string): Promise<void> {
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('recipient_id', recipientId)
    .eq('is_read', false);
  if (error) {
    console.error('[Notifications] Erro ao marcar todas como lidas:', error.message);
  }
}

/**
 * Separa a notificação em ação (verbo, destacado na interface) e o restante do texto.
 */
export function getNotificationParts(n: AppNotification): { action: string; rest: string } {
  if (isMentionNotification(n)) {
    const text = (n.detail || '').replace(MENTION_DETAIL_PREFIX, '');
    return { action: 'te mencionou em', rest: `"${n.task_title}"${text ? `: "${text}"` : ''}` };
  }
  switch (n.type) {
    case 'task_status_changed':
      return { action: 'moveu', rest: `"${n.task_title}"${n.detail ? ` ${n.detail}` : ''}` };
    case 'task_comment_added':
      return { action: 'comentou em', rest: `"${n.task_title}"${n.detail ? `: "${n.detail}"` : ''}` };
    case 'task_member_added':
      return { action: 'te adicionou', rest: `à tarefa "${n.task_title}"` };
    case 'task_overdue':
      return { action: 'avisou:', rest: `a tarefa "${n.task_title}" está atrasada` };
    case 'task_created':
      return { action: 'criou a tarefa', rest: `"${n.task_title}"${n.detail ? ` no projeto ${n.detail}` : ''}` };
    case 'task_flagged':
      return { action: 'marcou como urgente', rest: `"${n.task_title}"` };
    default:
      return { action: '', rest: n.detail || 'nova atividade' };
  }
}

/**
 * Retorna a label legível para cada tipo de notificação.
 */
export function getNotificationLabel(n: AppNotification): string {
  const { action, rest } = getNotificationParts(n);
  return action ? `${action} ${rest}` : rest;
}
