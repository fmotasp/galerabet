-- Data e hora da entrega da demanda (ida para "Em Aprovação").
-- Voltou de Ajustes para Em Aprovação = nova entrega (vale a última).
-- Ir para Postar ou Concluído não muda a data, então quem entregou atrasado continua "Entregue c/ atraso".

alter table public.tasks add column if not exists delivered_at timestamptz;

-- Preenche as demandas que já existem a partir do histórico (activity_log)
with logs as (
  select
    t.id,
    e,
    (e->>'timestamp')::timestamptz as ts
  from public.tasks t
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(t.activity_log::jsonb) = 'array' then t.activity_log::jsonb else '[]'::jsonb end
  ) as e
  where e->>'type' in ('status_changed', 'delivered')
    and e->>'timestamp' ~ '^\d{4}-\d{2}-\d{2}'
),
ultima_aprovacao as (
  -- Última ida para Em Aprovação (registros novos têm toStatus; os antigos, o nome da coluna no texto)
  select id, max(ts) as ts
  from logs
  where e->>'toStatus' = 'in_review'
     or (e->>'toStatus' is null and coalesce(e->>'details', '') ilike '%coluna Em Aprova%')
  group by id
),
primeira_conclusao as (
  -- Quem pulou a aprovação: primeira ida para Postar ou Concluído
  select id, min(ts) as ts
  from logs
  where e->>'toStatus' in ('postar', 'done')
     or (e->>'type' = 'delivered' and e->>'toStatus' is null)
  group by id
),
entregas as (
  select t.id, coalesce(a.ts, c.ts) as ts
  from public.tasks t
  left join ultima_aprovacao a on a.id = t.id
  left join primeira_conclusao c on c.id = t.id
)
update public.tasks t
set delivered_at = x.ts
from entregas x
where x.id = t.id
  and x.ts is not null
  and t.delivered_at is null;
