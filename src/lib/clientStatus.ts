/**
 * Cliente ativo ou inativo. O cliente é guardado como "projeto"; o inativo usa o
 * status "on_hold" que o tipo já prevê. Cliente inativo sai dos filtros do sistema.
 */
export const INACTIVE_CLIENT_STATUS = 'on_hold' as const;
export const ACTIVE_CLIENT_STATUS = 'active' as const;

export const isClientInactive = (client: { status?: string | null }): boolean =>
  client.status === INACTIVE_CLIENT_STATUS;

/** Clientes que aparecem nos filtros: só os ativos, mais o que já estiver escolhido. */
export const clientsForFilter = <T extends { id: string; status?: string | null }>(clients: T[], selectedId?: string): T[] =>
  clients.filter((c) => !isClientInactive(c) || c.id === selectedId);
