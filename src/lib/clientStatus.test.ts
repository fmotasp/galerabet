import { describe, expect, it } from 'vitest';
import { clientsForFilter, isClientInactive } from './clientStatus';

describe('status do cliente', () => {
  it('só on_hold conta como inativo', () => {
    expect(isClientInactive({ status: 'on_hold' })).toBe(true);
    expect(isClientInactive({ status: 'active' })).toBe(false);
    expect(isClientInactive({ status: undefined })).toBe(false);
  });

  it('tira os inativos do filtro, menos o que já está escolhido', () => {
    const list = [
      { id: 'a', status: 'active' },
      { id: 'b', status: 'on_hold' },
      { id: 'c', status: 'on_hold' },
    ];
    expect(clientsForFilter(list).map((c) => c.id)).toEqual(['a']);
    expect(clientsForFilter(list, 'c').map((c) => c.id)).toEqual(['a', 'c']);
  });
});
