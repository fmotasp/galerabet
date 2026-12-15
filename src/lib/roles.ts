/**
 * Cargos do sistema e o que cada um pode fazer em cada página.
 * A tabela foi definida pela equipe (ver, criar, editar e excluir por página).
 */

export type CargoId = 'admin' | 'ceo_coo' | 'gestor' | 'social_media' | 'editor' | 'designer' | 'producao';

export const CARGOS: { id: CargoId; label: string }[] = [
  { id: 'admin', label: 'Admin' },
  { id: 'ceo_coo', label: 'CEO/COO' },
  { id: 'gestor', label: 'Gestor' },
  { id: 'social_media', label: 'Social Media' },
  { id: 'editor', label: 'Editor' },
  { id: 'designer', label: 'Designer' },
  { id: 'producao', label: 'Produção' },
];

export type PermissionPage =
  | 'dashboard'
  | 'tasks'
  | 'files'
  | 'accesses'
  | 'materials'
  | 'registrations'
  | 'reports'
  | 'suggestions'
  | 'settings';

export type PermissionAction = 'view' | 'create' | 'edit' | 'delete';

/** V = ver · C = criar · E = editar · X = excluir. Página ausente = não vê. */
type Letters = '' | 'V' | 'VC' | 'VE' | 'VCE' | 'VCEX';

const ALL: Record<PermissionPage, Letters> = {
  dashboard: 'VCEX',
  tasks: 'VCEX',
  files: 'VCEX',
  accesses: 'VCEX',
  materials: 'VCEX',
  registrations: 'VCEX',
  reports: 'VCEX',
  suggestions: 'VCEX',
  settings: 'VCEX',
};

const CREATIVE: Partial<Record<PermissionPage, Letters>> = {
  dashboard: 'V',
  tasks: 'VCE',
  accesses: 'V',
  materials: 'V',
  suggestions: 'VCE',
};

export const PERMISSIONS: Record<CargoId, Partial<Record<PermissionPage, Letters>>> = {
  admin: ALL,
  ceo_coo: {
    dashboard: 'V',
    tasks: 'VCEX',
    accesses: 'VCEX',
    materials: 'VCEX',
    registrations: 'VCEX',
    reports: 'VCE',
    suggestions: 'VCEX',
  },
  gestor: {
    dashboard: 'V',
    tasks: 'VCEX',
    accesses: 'VCE',
    materials: 'VCE',
    reports: 'V',
    suggestions: 'VCE',
  },
  social_media: {
    dashboard: 'V',
    tasks: 'VCEX',
    accesses: 'V',
    materials: 'V',
    suggestions: 'VCE',
  },
  editor: CREATIVE,
  designer: CREATIVE,
  producao: CREATIVE,
};

const ACTION_LETTER: Record<PermissionAction, string> = { view: 'V', create: 'C', edit: 'E', delete: 'X' };

/** Abas antigas que pertencem a uma página da tabela. */
const TAB_TO_PAGE: Record<string, PermissionPage> = {
  projects: 'registrations',
  employees: 'registrations',
  logs: 'settings',
};

export const toPermissionPage = (tab: string): PermissionPage | null => {
  if (tab in TAB_TO_PAGE) return TAB_TO_PAGE[tab];
  return tab in ALL ? (tab as PermissionPage) : null;
};

export const cargoCan = (cargo: CargoId, page: PermissionPage, action: PermissionAction = 'view'): boolean =>
  (PERMISSIONS[cargo][page] || '').includes(ACTION_LETTER[action]);

const strip = (s?: string | null) =>
  (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

/**
 * Cargo de uma pessoa a partir do cadastro. Converte os cargos antigos (texto livre):
 * Copywriter → Social Media, Video Maker e Motion Designer → Editor, PMO → Gestor,
 * Diretor de Arte → Designer. O que não for reconhecido vira Produção.
 */
export const resolveCargo = (person?: { role?: string | null; roleType?: string | null } | null): CargoId => {
  if (!person) return 'producao';
  const role = strip(person.role);
  if (person.roleType === 'admin' || role === 'admin' || role === 'administrador') return 'admin';
  const byLabel = CARGOS.find((c) => strip(c.label) === role);
  if (byLabel) return byLabel.id;
  if (/\b(ceo|coo)\b/.test(role)) return 'ceo_coo';
  if (/gestor|gerente|manager|gestao|pmo|coordenad/.test(role)) return 'gestor';
  if (/social|copy|redat|conteudo/.test(role)) return 'social_media';
  if (/editor|video|motion|audiovisual/.test(role)) return 'editor';
  if (/producao/.test(role)) return 'producao';
  if (/design|arte/.test(role)) return 'designer';
  return 'producao';
};

export const cargoLabel = (cargo: CargoId): string => CARGOS.find((c) => c.id === cargo)?.label || 'Produção';

/** Valor de role_type no banco para cada cargo (mantém o login de admin funcionando). */
export const cargoRoleType = (cargo: CargoId): 'admin' | 'manager' | 'employee' =>
  cargo === 'admin' ? 'admin' : cargo === 'ceo_coo' || cargo === 'gestor' ? 'manager' : 'employee';

/** Cargos de gestão: veem a carga da equipe no painel. */
export const isManagementCargo = (cargo: CargoId): boolean =>
  cargo === 'admin' || cargo === 'ceo_coo' || cargo === 'gestor';
