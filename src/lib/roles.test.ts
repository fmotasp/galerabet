import { describe, it, expect } from 'vitest';
import { cargoCan, cargoRoleType, resolveCargo, toPermissionPage } from './roles';

describe('resolveCargo', () => {
  it('converte os cargos antigos', () => {
    expect(resolveCargo({ role: 'Designer', roleType: 'admin' })).toBe('admin');
    expect(resolveCargo({ role: 'Administrador' })).toBe('admin');
    expect(resolveCargo({ role: 'CEO/COO' })).toBe('ceo_coo');
    expect(resolveCargo({ role: 'Gestor' })).toBe('gestor');
    expect(resolveCargo({ role: 'PMO' })).toBe('gestor');
    expect(resolveCargo({ role: 'Copywriter / Redator' })).toBe('social_media');
    expect(resolveCargo({ role: 'Social Media' })).toBe('social_media');
    expect(resolveCargo({ role: 'Video Maker' })).toBe('editor');
    expect(resolveCargo({ role: 'Motion Designer' })).toBe('editor');
    expect(resolveCargo({ role: 'Diretor de Arte' })).toBe('designer');
    expect(resolveCargo({ role: 'Produção' })).toBe('producao');
    expect(resolveCargo({ role: 'Estagiário' })).toBe('producao');
  });
});

describe('cargoCan', () => {
  it('segue a tabela definida pela equipe', () => {
    expect(cargoCan('admin', 'settings', 'edit')).toBe(true);
    expect(cargoCan('ceo_coo', 'files')).toBe(false);
    expect(cargoCan('ceo_coo', 'reports', 'delete')).toBe(false);
    expect(cargoCan('gestor', 'registrations')).toBe(false);
    expect(cargoCan('gestor', 'accesses', 'edit')).toBe(true);
    expect(cargoCan('gestor', 'accesses', 'delete')).toBe(false);
    expect(cargoCan('social_media', 'tasks', 'delete')).toBe(true);
    expect(cargoCan('designer', 'tasks', 'edit')).toBe(true);
    expect(cargoCan('designer', 'tasks', 'delete')).toBe(false);
    expect(cargoCan('producao', 'suggestions', 'delete')).toBe(false);
  });

  it('mapeia abas antigas e role_type', () => {
    expect(toPermissionPage('employees')).toBe('registrations');
    expect(toPermissionPage('logs')).toBe('settings');
    expect(cargoRoleType('gestor')).toBe('manager');
    expect(cargoRoleType('designer')).toBe('employee');
  });
});
