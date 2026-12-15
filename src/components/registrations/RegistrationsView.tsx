import React, { useEffect, useState } from 'react';
import {
  Users,
  Plus,
  Search,
  Tag,
  Edit2,
  Trash2,
  ExternalLink,
  Building2,
  Rocket,
  Flower2,
  BarChart3,
  ShieldCheck,
  Zap,
  Box,
  X,
  MoreHorizontal,
  RefreshCw,
  Power,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Employee, Project } from '../../types';
import { Button, Input, Avatar, Modal, PageHeader, Pill, SectionLabel } from '../ui';
import { isTaskCompleted } from '../../lib/taskDateUtils';
import { confirmDialog } from '../../lib/dialogs';
import { employeeColorHex } from '../../lib/employeeColors';
import { shadeHex } from '../../lib/colorUtils';
import { ACTIVE_CLIENT_STATUS, INACTIVE_CLIENT_STATUS, isClientInactive } from '../../lib/clientStatus';


/* Colunas das tabelas (cabeçalho e linhas usam a mesma grade). */
const CLIENT_GRID =
  'grid grid-cols-[minmax(220px,2.4fr)_minmax(150px,1.5fr)_minmax(110px,1fr)_minmax(80px,0.7fr)_minmax(140px,1.2fr)_minmax(120px,1fr)_40px] items-center gap-4';

const STATUS_PILL: Record<Employee['status'], { label: string; dot: string }> = {
  online: { label: 'Online', dot: 'var(--color-positive)' },
  busy: { label: 'Ocupado', dot: 'var(--color-danger)' },
  away: { label: 'Ausente', dot: 'var(--color-gold)' },
  offline: { label: 'Offline', dot: 'var(--color-fg-subtle)' },
};

interface RowMenuItem {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
}

/** Menu "..." no fim da linha (Figma). Só aparência: chama as mesmas ações de antes. */
const RowMenu: React.FC<{ label: string; items: RowMenuItem[] }> = ({ label, items }) => {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  return (
    <div className="relative flex justify-end" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        className="h-8 w-8 inline-flex items-center justify-center rounded-full text-fg-muted hover:text-white hover:bg-panel transition-colors cursor-pointer"
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div
            role="menu"
            className="absolute right-0 top-9 z-40 min-w-[168px] rounded-2xl bg-popover border !border-line-strong p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.45)]"
          >
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  item.onClick();
                }}
                className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors cursor-pointer ${
                  item.danger ? 'text-danger hover:bg-danger-soft' : 'text-white hover:bg-panel'
                }`}
              >
                <span className="shrink-0 [&_svg]:w-3.5 [&_svg]:h-3.5">{item.icon}</span>
                {item.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

/** Card de perfil do funcionário: capa na cor de identificação, foto sobreposta e números. */
const EmployeeCard: React.FC<{
  emp: Employee;
  access: string;
  activeCount: number;
  totalCount: number;
  efficiency: number;
  onEdit: () => void;
  onDelete: () => void;
}> = ({ emp, access, activeCount, totalCount, efficiency, onEdit, onDelete }) => {
  const color = employeeColorHex(emp.labelColor);
  const status = STATUS_PILL[emp.status] || STATUS_PILL.offline;
  const tags = emp.tags || [];
  const initials = emp.name
    .trim()
    .split(/\s+/)
    .map((p, i, a) => (i === 0 || i === a.length - 1 ? p[0] : ''))
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const stats = [
    { value: activeCount, label: 'ativas' },
    { value: `${efficiency}%`, label: 'conclusão' },
    { value: totalCount, label: 'no total' },
  ];

  return (
    <article className="flex flex-col rounded-[28px] bg-surface p-2 transition-colors hover:bg-panel/40">
      {/* Capa */}
      <div
        className="relative h-28 overflow-hidden rounded-[22px]"
        style={{ background: `linear-gradient(135deg, ${shadeHex(color, -0.15)} 0%, ${color} 45%, ${shadeHex(color, 0.45)} 100%)` }}
        aria-hidden
      >
        {emp.avatarUrl && (
          <img
            src={emp.avatarUrl}
            alt=""
            className="absolute inset-0 h-full w-full scale-150 object-cover blur-2xl saturate-150"
          />
        )}
      </div>

      <div className="flex flex-1 flex-col px-3 pb-2">
        {/* Foto sobreposta à capa */}
        <div className="relative -mt-11 mb-3 w-fit">
          {emp.avatarUrl ? (
            <img
              src={emp.avatarUrl}
              alt={emp.name}
              className="h-[84px] w-[84px] rounded-full object-cover ring-[5px] ring-surface"
            />
          ) : (
            <div className="h-[84px] w-[84px] rounded-full bg-brand-gradient ring-[5px] ring-surface flex items-center justify-center text-[24px] font-semibold text-white">
              {initials}
            </div>
          )}
          <span
            className="absolute bottom-1.5 right-1.5 h-4 w-4 rounded-full ring-[3px] ring-surface"
            style={{ backgroundColor: status.dot }}
            title={status.label}
          />
        </div>

        {/* Nome + cargo + menu */}
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="text-[19px] leading-[24px] font-semibold text-white truncate">{emp.name}</h3>
            <p className="mt-0.5 text-[13px] text-fg-muted truncate">{emp.role || 'Colaborador'}</p>
          </div>
          <div className="shrink-0 rounded-full border !border-line-strong">
            <RowMenu
              label={`Ações de ${emp.name}`}
              items={[
                { label: 'Editar', icon: <Edit2 />, onClick: onEdit },
                { label: 'Excluir', icon: <Trash2 />, danger: true, onClick: onDelete },
              ]}
            />
          </div>
        </div>

        {/* Equipe, acesso e etiquetas */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {emp.department && (
            <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-panel py-1 pl-1 pr-3 text-[12px] font-medium text-white">
              <span
                className="h-5 w-5 shrink-0 rounded-full flex items-center justify-center"
                style={{ backgroundColor: color }}
                aria-hidden
              >
                <Users className="h-3 w-3 text-white" />
              </span>
              <span className="truncate">{emp.department}</span>
            </span>
          )}
          <span className="rounded-full bg-panel px-3 py-1 text-[12px] font-medium text-fg-muted">{access}</span>
          {tags.length > 0 && (
            <span
              className="rounded-full bg-panel px-2.5 py-1 text-[12px] font-medium text-fg-muted"
              title={tags.join(', ')}
            >
              +{tags.length}
            </span>
          )}
        </div>

        {/* Números */}
        <div className="mt-5 grid grid-cols-3 divide-x divide-line">
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col items-center gap-0.5 px-1">
              <span className="text-[17px] font-semibold text-white tabular-nums">{s.value}</span>
              <span className="text-[12px] text-fg-muted">{s.label}</span>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={onEdit}
          className="mt-5 h-11 w-full rounded-full bg-ink text-on-ink text-[13px] font-semibold transition-opacity hover:opacity-90 cursor-pointer"
        >
          Editar perfil
        </button>
      </div>
    </article>
  );
};

export const RegistrationsView: React.FC = () => {
  const {
    employees,
    projects,
    tasks,
    setIsNewEmployeeModalOpen,
    setEditingEmployee,
    deleteEmployee,
    setIsNewProjectModalOpen,
    setEditingProject,
    deleteProject,
    setSelectedProjectForDetail,
    updateEmployee,
    updateProject,
    addToast,
  } = useApp();

  const toggleClientActive = (proj: Project) => {
    const nowInactive = !isClientInactive(proj);
    updateProject(proj.id, { status: nowInactive ? INACTIVE_CLIENT_STATUS : ACTIVE_CLIENT_STATUS });
    addToast(
      nowInactive ? 'Cliente inativado' : 'Cliente ativado',
      nowInactive ? `${proj.name} saiu dos filtros de tarefas e relatórios.` : `${proj.name} voltou para os filtros.`,
      'success'
    );
  };

  const [activeSubTab, setActiveSubTab] = useState<'employees' | 'clients'>('employees');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedDept] = useState<string>('All');
  const [selectedTagFilter, setSelectedTagFilter] = useState<string>('All');

  // Modal rápido para gerenciar etiquetas de um funcionário específico
  const [tagModalEmployee, setTagModalEmployee] = useState<Employee | null>(null);
  const [newTagInput, setNewTagInput] = useState<string>('');

  // Coleta todas as tags únicas de funcionários no sistema
  const allUniqueTags = Array.from(
    new Set(employees.flatMap((e) => e.tags || []).map((t) => t.trim().toUpperCase()))
  ).filter(Boolean);

  // Filtro de Funcionários
  const filteredEmployees = employees.filter((emp) => {
    const matchesDept =
      selectedDept === 'All' ||
      emp.department === selectedDept ||
      (selectedDept === 'Engineering' && emp.department === 'Infrastructure');

    const matchesTag =
      selectedTagFilter === 'All' ||
      (emp.tags && emp.tags.some((t) => t.toUpperCase() === selectedTagFilter.toUpperCase()));

    const q = searchQuery.toLowerCase();
    const matchesSearch =
      emp.name.toLowerCase().includes(q) ||
      emp.role.toLowerCase().includes(q) ||
      emp.email.toLowerCase().includes(q) ||
      (emp.tags && emp.tags.some((t) => t.toLowerCase().includes(q)));

    return matchesDept && matchesTag && matchesSearch;
  });

  // Filtro de Clientes / Projetos (exclui configurações de sistema)
  const filteredProjects = projects.filter((proj) => {
    if (
      proj.id === 'google-drive-token' ||
      proj.id.startsWith('system-') ||
      proj.id.startsWith('google-') ||
      proj.category?.toLowerCase() === 'system' ||
      proj.status === 'system'
    ) {
      return false;
    }
    const q = searchQuery.toLowerCase();
    return (
      proj.name.toLowerCase().includes(q) ||
      proj.category.toLowerCase().includes(q) ||
      (proj.description && proj.description.toLowerCase().includes(q))
    );
  });

  // Manipulação de tags no modal rápido de tags
  const handleAddTagToEmployee = (emp: Employee) => {
    if (!newTagInput.trim()) return;
    const cleanTag = newTagInput.trim().toUpperCase();
    if (!emp.tags.includes(cleanTag)) {
      const updatedTags = [...emp.tags, cleanTag];
      updateEmployee(emp.id, { tags: updatedTags });
      setTagModalEmployee({ ...emp, tags: updatedTags });
    }
    setNewTagInput('');
  };

  const handleRemoveTagFromEmployee = (emp: Employee, tagToRemove: string) => {
    const updatedTags = emp.tags.filter((t) => t !== tagToRemove);
    updateEmployee(emp.id, { tags: updatedTags });
    setTagModalEmployee({ ...emp, tags: updatedTags });
  };

  const getProjectIcon = (iconType: Project['iconType']) => {
    switch (iconType) {
      case 'rocket':
        return <Rocket className="w-5 h-5 text-white" />;
      case 'flower':
        return <Flower2 className="w-5 h-5 text-white" />;
      case 'chart':
        return <BarChart3 className="w-5 h-5 text-white" />;
      case 'shield':
        return <ShieldCheck className="w-5 h-5 text-white" />;
      case 'zap':
        return <Zap className="w-5 h-5 text-white" />;
      default:
        return <Box className="w-5 h-5 text-white" />;
    }
  };

  const getAvatarBorderColor = (index: number) => {
    const borders = [
      'ring-gold',
      'ring-blue-500',
      'ring-emerald-500',
      'ring-purple-500',
      'ring-rose-500',
      'ring-sky-400',
    ];
    return borders[index % borders.length];
  };

  const getStatusDot = (status?: Employee['status']): 'online' | 'busy' | 'offline' => {
    switch (status) {
      case 'online':
        return 'online';
      case 'busy':
        return 'busy';
      default:
        return 'offline';
    }
  };

  // Helper: Get real tasks assigned to an employee
  const getEmployeeTasks = (emp: Employee) => {
    const empFirstName = emp.name.toLowerCase().split(' ')[0].trim();
    const empFullName = emp.name.toLowerCase().trim();
    const empEmailName = (emp.email || '').split('@')[0].toLowerCase().trim();

    return tasks.filter((t) => {
      // 1. Assignee direto
      if (t.assigneeId === emp.id) return true;
      if (t.assigneeName) {
        const aName = t.assigneeName.toLowerCase().trim();
        if (aName === empFullName || aName.includes(empFirstName) || empFullName.includes(aName)) return true;
      }
      // 2. Lista de membros
      if (t.members && t.members.length > 0) {
        if (
          t.members.some(
            (m) =>
              m.id === emp.id ||
              m.name.toLowerCase().includes(empFirstName) ||
              empFullName.includes(m.name.toLowerCase())
          )
        ) {
          return true;
        }
      }
      return false;
    });
  };

  const getEmployeeEfficiency = (emp: Employee) => {
    const empTasks = getEmployeeTasks(emp);
    if (empTasks.length === 0) return 0;
    const completed = empTasks.filter((t) => isTaskCompleted(t)).length;
    return Math.round((completed / empTasks.length) * 100);
  };


  const getAccessLabel = (emp: Employee) =>
    emp.roleType === 'admin' ? 'Admin' : emp.roleType === 'manager' ? 'Gestor' : 'Colaborador';

  const subTabs: { id: 'employees' | 'clients'; label: string }[] = [
    { id: 'employees', label: `Funcionários (${employees.length})` },
    { id: 'clients', label: `Clientes (${filteredProjects.length})` },
  ];

  return (
    <div className="flex flex-col gap-5 pb-16 animate-in fade-in duration-200">
      {/* Cabeçalho da página */}
      <PageHeader
        title="Central de Cadastros"
        subtitle="Gerencie todos os Funcionários, Equipes, Clientes e Etiquetas do sistema."
        actions={
          <>
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                window.dispatchEvent(new Event('spine_user_logged_in'));
              }}
              title="Atualizar lista de funcionários e clientes do banco de dados"
              leftIcon={<RefreshCw className="w-4 h-4" />}
            >
              Sincronizar
            </Button>

            {activeSubTab === 'employees' ? (
              <Button
                id="btn-cadastrar-funcionario"
                variant="primary"
                size="md"
                onClick={() => setIsNewEmployeeModalOpen(true)}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                Novo funcionário
              </Button>
            ) : (
              <Button
                id="btn-cadastrar-cliente"
                variant="primary"
                size="md"
                onClick={() => setIsNewProjectModalOpen(true)}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                Novo cliente
              </Button>
            )}
          </>
        }
      />

      {/* Abas + busca */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div role="tablist" className="flex items-center gap-1">
          {subTabs.map((t) => {
            const active = activeSubTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveSubTab(t.id);
                  setSearchQuery('');
                }}
                className={`rounded-full px-3.5 py-[7px] text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active ? 'bg-surface text-white' : 'text-fg-muted hover:text-white'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <label className="w-full sm:w-80 h-10 flex items-center gap-2.5 rounded-full border !border-line-strong px-4 focus-within:!border-brand transition-colors">
          <Search className="w-4 h-4 text-fg-subtle shrink-0" aria-hidden />
          <input
            type="text"
            aria-label={activeSubTab === 'employees' ? 'Buscar funcionário' : 'Buscar cliente'}
            placeholder={activeSubTab === 'employees' ? 'Buscar funcionário, cargo ou tag...' : 'Buscar cliente...'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-transparent flex-1 min-w-0 h-full text-[13px] text-white placeholder:text-fg-subtle focus:!border-transparent focus:!shadow-none"
          />
        </label>
      </div>

      {/* SUB-ABA 1: FUNCIONÁRIOS */}
      {activeSubTab === 'employees' && (
        <>
          {/* Filtro por etiqueta */}
          {allUniqueTags.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2">
              <span className="flex items-center gap-1.5 pr-1 text-[13px] font-medium text-fg-muted">
                <Tag className="w-3.5 h-3.5 text-brand" />
                Etiquetas
              </span>

              {/* Mobile */}
              <div className="relative w-full sm:hidden">
                <select
                  value={selectedTagFilter}
                  onChange={(e) => setSelectedTagFilter(e.target.value)}
                  className="appearance-none w-full bg-surface border border-line text-white text-[13px] font-medium py-2.5 pl-4 pr-8 rounded-xl focus:outline-none focus:border-brand"
                >
                  <option value="All">Todas as etiquetas</option>
                  {allUniqueTags.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </select>
              </div>

              {/* Desktop */}
              <div className="hidden sm:flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedTagFilter('All')}
                  className={`rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors cursor-pointer ${
                    selectedTagFilter === 'All' ? 'bg-ink text-on-ink' : 'bg-surface text-white hover:bg-line'
                  }`}
                >
                  Todas
                </button>
                {allUniqueTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setSelectedTagFilter(tag === selectedTagFilter ? 'All' : tag)}
                    className={`rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors cursor-pointer ${
                      selectedTagFilter === tag ? 'bg-ink text-on-ink' : 'bg-surface text-white hover:bg-line'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          )}

          {filteredEmployees.length === 0 ? (
            <div className="rounded-panel bg-surface p-12 text-center">
              <Users className="w-10 h-10 text-fg-subtle mx-auto mb-3" />
              <h3 className="text-[15px] leading-[22px] font-semibold text-white">Nenhum funcionário cadastrado</h3>
              <p className="text-xs text-fg-muted mt-1">
                Clique no botão "Novo funcionário" acima para cadastrar seu primeiro membro da equipe.
              </p>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsNewEmployeeModalOpen(true)}
                leftIcon={<Plus className="w-4 h-4" />}
                className="mt-4"
              >
                Cadastrar agora
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
              {filteredEmployees.map((emp) => {
                const empTasks = getEmployeeTasks(emp);
                return (
                  <EmployeeCard
                    key={emp.id}
                    emp={emp}
                    access={getAccessLabel(emp)}
                    activeCount={empTasks.filter((t) => !isTaskCompleted(t)).length}
                    totalCount={empTasks.length}
                    efficiency={getEmployeeEfficiency(emp)}
                    onEdit={() => setEditingEmployee(emp)}
                    onDelete={async () => {
                      if (await confirmDialog({ message: `Deseja realmente excluir ${emp.name}?`, tone: 'danger' })) {
                        deleteEmployee(emp.id);
                      }
                    }}
                  />
                );
              })}
            </div>
          )}
        </>
      )}

      {/* SUB-ABA 2: CLIENTES */}
      {activeSubTab === 'clients' && (
        <>
          {filteredProjects.length === 0 ? (
            <div className="rounded-panel bg-surface p-12 text-center">
              <Building2 className="w-10 h-10 text-fg-subtle mx-auto mb-3" />
              <h3 className="text-[15px] leading-[22px] font-semibold text-white">Nenhum cliente cadastrado</h3>
              <p className="text-xs text-fg-muted mt-1">
                Clique no botão "Novo cliente" acima para cadastrar seu primeiro cliente.
              </p>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsNewProjectModalOpen(true)}
                leftIcon={<Plus className="w-4 h-4" />}
                className="mt-4"
              >
                Cadastrar agora
              </Button>
            </div>
          ) : (
            <div className="rounded-panel bg-surface p-2 overflow-x-auto xl:overflow-visible">
              <div className="min-w-[880px]">
                <div className={`${CLIENT_GRID} rounded-[14px] bg-panel px-4 py-3`}>
                  <SectionLabel>Cliente</SectionLabel>
                  <SectionLabel>Membros atribuídos</SectionLabel>
                  <SectionLabel>Categoria</SectionLabel>
                  <SectionLabel>Demandas</SectionLabel>
                  <SectionLabel>Progresso</SectionLabel>
                  <SectionLabel>Status</SectionLabel>
                  <span />
                </div>

                {filteredProjects.map((proj, index) => {
                  const projTasks = tasks.filter((t) => t.projectId === proj.id);
                  const completedTasks = projTasks.filter((t) => t.status === 'done').length;
                  const progressPct =
                    projTasks.length > 0 ? Math.round((completedTasks / projTasks.length) * 100) : 0;
                  const isLast = index === filteredProjects.length - 1;
                  const memberIds = proj.teamMemberIds || [];
                  const inactive = isClientInactive(proj);

                  return (
                    <div
                      key={proj.id}
                      className={`${CLIENT_GRID} px-4 py-3 ${isLast ? '' : 'border-b !border-line'} [&>*:not(.client-status):not(:last-child)]:transition-opacity ${inactive ? '[&>*:not(.client-status):not(:last-child)]:opacity-45' : ''}`}
                    >
                      {/* Cliente: logo + nome + descrição */}
                      <button
                        type="button"
                        onClick={() => setSelectedProjectForDetail(proj)}
                        className="flex items-center gap-3 min-w-0 text-left cursor-pointer group"
                      >
                        {proj.logoUrl ? (
                          <img
                            src={proj.logoUrl}
                            alt={proj.name}
                            className="w-8 h-8 rounded-[10px] object-contain shrink-0 bg-panel"
                          />
                        ) : (
                          <div
                            className={`w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0 [&_svg]:!w-4 [&_svg]:!h-4 ${
                              proj.iconColor || 'bg-brand-gradient'
                            }`}
                          >
                            {getProjectIcon(proj.iconType)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate group-hover:text-brand transition-colors">
                            {proj.name}
                          </p>
                          {proj.description && (
                            <p className="text-xs text-fg-muted truncate">{proj.description}</p>
                          )}
                        </div>
                      </button>

                      {/* Membros */}
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="flex items-center -space-x-2">
                          {memberIds.slice(0, 5).map((mId) => {
                            const emp = employees.find((e) => e.id === mId);
                            if (!emp) return null;
                            return (
                              <Avatar
                                key={emp.id}
                                src={emp.avatarUrl}
                                name={emp.name}
                                alt={emp.name}
                                size="sm"
                                className="!w-7 !h-7 ring-2 ring-surface [&>div]:bg-brand-gradient [&>div]:border-0 [&>div]:text-[10px]"
                                title={emp.name}
                              />
                            );
                          })}
                        </div>
                        <span className="text-xs text-fg-muted tabular-nums">{memberIds.length}</span>
                      </div>

                      {/* Categoria */}
                      <div className="min-w-0">
                        {proj.category ? (
                          <Pill className="max-w-full">
                            <span className="truncate">{proj.category}</span>
                          </Pill>
                        ) : (
                          <span className="text-sm text-fg-subtle">—</span>
                        )}
                      </div>

                      {/* Demandas */}
                      <span className="text-sm text-white tabular-nums">{projTasks.length}</span>

                      {/* Progresso */}
                      <div className="flex items-center gap-2.5">
                        <div className="h-1.5 flex-1 max-w-[110px] rounded-full bg-panel overflow-hidden">
                          <div
                            className="h-full rounded-full bg-brand-gradient transition-all duration-300"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                        <span className="text-xs font-medium text-fg-muted tabular-nums">{progressPct}%</span>
                      </div>

                      {/* Status: ativo / inativo */}
                      <div className="client-status flex items-center gap-2.5">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={!inactive}
                          aria-label={`${proj.name} ativo`}
                          title={inactive ? 'Ativar cliente' : 'Inativar cliente'}
                          onClick={() => toggleClientActive(proj)}
                          className={`relative h-5 w-9 shrink-0 rounded-full transition-colors cursor-pointer ${inactive ? 'bg-line-strong' : 'bg-positive'}`}
                        >
                          <span className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${inactive ? '' : 'translate-x-4'}`} />
                        </button>
                        <span className={`text-xs font-medium ${inactive ? 'text-fg-subtle' : 'text-white'}`}>{inactive ? 'Inativo' : 'Ativo'}</span>
                      </div>

                      {/* Ações */}
                      <RowMenu
                        label={`Ações de ${proj.name}`}
                        items={[
                          {
                            label: 'Detalhes',
                            icon: <ExternalLink />,
                            onClick: () => setSelectedProjectForDetail(proj),
                          },
                          {
                            label: 'Editar',
                            icon: <Edit2 />,
                            onClick: () => setEditingProject(proj),
                          },
                          {
                            label: inactive ? 'Ativar cliente' : 'Inativar cliente',
                            icon: <Power />,
                            onClick: () => toggleClientActive(proj),
                          },
                          {
                            label: 'Excluir',
                            icon: <Trash2 />,
                            danger: true,
                            onClick: async () => {
                              if (await confirmDialog({ message: `Deseja realmente excluir o cliente ${proj.name}?`, tone: 'danger' })) {
                                deleteProject(proj.id);
                              }
                            },
                          },
                        ]}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* MODAL RÁPIDO PARA GERENCIAR ETIQUETAS DO FUNCIONÁRIO */}
      {tagModalEmployee && (
        <Modal
          isOpen
          onClose={() => setTagModalEmployee(null)}
          size="sm"
          icon={<Tag />}
          title={`Etiquetas de ${tagModalEmployee.name}`}
          description="Adicione ou remova etiquetas deste funcionário."
          footer={
            <>
              <span />
              <Button variant="secondary" size="sm" onClick={() => setTagModalEmployee(null)}>
                Concluir
              </Button>
            </>
          }
        >
          <div className="space-y-5">
            <div>
              <SectionLabel className="mb-2">Etiquetas atuais</SectionLabel>
              <div className="flex flex-wrap gap-2 min-h-10 p-3 bg-canvas rounded-[14px]">
                {tagModalEmployee.tags && tagModalEmployee.tags.length > 0 ? (
                  tagModalEmployee.tags.map((tag) => (
                    <Pill key={tag} tone="brand">
                      {tag}
                      <button
                        type="button"
                        onClick={() => handleRemoveTagFromEmployee(tagModalEmployee, tag)}
                        className="hover:text-white cursor-pointer"
                        title="Remover tag"
                        aria-label={`Remover tag ${tag}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </Pill>
                  ))
                ) : (
                  <span className="text-xs text-fg-subtle">Nenhuma etiqueta atribuída</span>
                )}
              </div>
            </div>

            <div>
              <SectionLabel className="mb-2">Adicionar nova etiqueta</SectionLabel>
              <div className="flex items-center gap-2">
                <Input
                  type="text"
                  placeholder="Ex: REACT, DESIGNER, MOTION..."
                  value={newTagInput}
                  onChange={(e) => setNewTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTagToEmployee(tagModalEmployee);
                    }
                  }}
                  className="flex-1 !bg-canvas !border-line !rounded-[14px] !shadow-none text-sm font-medium"
                />
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => handleAddTagToEmployee(tagModalEmployee)}
                  className="shrink-0 !py-2.5"
                >
                  Adicionar
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
