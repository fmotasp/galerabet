-- ==========================================================
-- MIGRATION: notificação de menção (@pessoa) nos comentários
-- Rodar uma vez no SQL Editor do Supabase.
-- Enquanto não rodar, o app grava a menção como 'task_comment_added' com o prefixo
-- "[mencao] " no detalhe e mostra do mesmo jeito (ver src/lib/notificationsService.ts).
-- ==========================================================

ALTER TABLE public.notifications
    DROP CONSTRAINT IF EXISTS notifications_type_check;

ALTER TABLE public.notifications
    ADD CONSTRAINT notifications_type_check CHECK (type IN (
        'task_status_changed',
        'task_comment_added',
        'task_member_added',
        'task_overdue',
        'task_created',
        'task_flagged',
        'task_mentioned'
    ));
