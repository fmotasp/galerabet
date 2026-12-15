import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { Task, TaskStatus, Project, Employee, SpineStatusConfig } from '../../types';
import { CurrentUserType } from '../../context/AuthContext';
import { isTaskAssignedToMe, isDesignerOrVideomaker } from '../../lib/taskUtils';
import { isTaskOverdue, isTaskCompleted, parseTaskDueDate } from '../../lib/taskDateUtils';
import { useDebounce } from '../../hooks/useDebounce';
import { isClientInactive } from '../../lib/clientStatus';
export const getClientLogoFallback = (projectName?: string, logoUrl?: string) => {
  if (logoUrl && logoUrl.trim()) return logoUrl.trim();
  const name = (projectName || '').toLowerCase();
  if (name.includes('f12')) return '/icones/icon_f12.png';
  if (name.includes('galera')) return '/icones/icon_galera.png';
  if (name.includes('luva')) return '/icones/icon_luva.png';
  return '';
};

export interface UseTasksFilterProps {
  tasks: Task[];
  projects: Project[];
  employees: Employee[];
  spineStatuses: SpineStatusConfig[];
  currentUser: CurrentUserType | null;
  activeFilter: 'all' | 'mine' | 'flagged';
  setActiveFilter?: (filter: 'all' | 'mine' | 'flagged') => void;
}

export const isDoneStatus = (statusId: string, label: string = '') => {
  const s = (statusId || '').toLowerCase();
  const l = (label || '').toLowerCase();
  return (
    s === 'done' ||
    s.includes('concl') ||
    s.includes('finaliz') ||
    s.includes('postad') ||
    l.includes('concl') ||
    l.includes('done') ||
    l.includes('finaliz') ||
    l.includes('postad')
  );
};

export const getTaskNumericTimestamp = (t: Task): number => {
  if (t.lastMovedAt && typeof t.lastMovedAt === 'number') return t.lastMovedAt;
  if (t.id.startsWith('task-')) {
    const num = Number(t.id.replace('task-', ''));
    if (!isNaN(num) && num > 0) return num;
  }
  if (t.createdAt) {
    const d = new Date(t.createdAt).getTime();
    if (!isNaN(d) && d > 0) return d;
  }
  return 0;
};

/**
 * Ordena tarefas em ordem crescente de prazo previsto (dueDate):
 * - Tarefas com prazo mais próximo/urgente vêm primeiro (topo)
 * - Tarefas sem prazo vão para o final
 * - Desempate por última movimentação/criação
 */
export const compareTaskDueDatesAscending = (a: Task, b: Task): number => {
  const dateA = parseTaskDueDate(a.dueDate);
  const dateB = parseTaskDueDate(b.dueDate);

  if (dateA && dateB) {
    const diff = dateA.getTime() - dateB.getTime();
    if (diff !== 0) return diff;
  } else if (dateA && !dateB) {
    return -1; // Com data no topo
  } else if (!dateA && dateB) {
    return 1; // Sem data abaixo
  }

  return getTaskNumericTimestamp(b) - getTaskNumericTimestamp(a);
};

type SortBy = 'default' | 'title' | 'dueDate' | 'points';
interface PersistedFilters {
  selectedClient?: string;
  selectedMember?: string;
  showDoneColumn?: boolean;
  sortBy?: SortBy;
}

const filtersStorageKey = (userId?: string | null) => `tasks-filters:${userId || 'anon'}`;

const loadPersistedFilters = (userId?: string | null): PersistedFilters => {
  try {
    const raw = localStorage.getItem(filtersStorageKey(userId));
    return raw ? (JSON.parse(raw) as PersistedFilters) : {};
  } catch {
    return {};
  }
};

const savePersistedFilters = (userId: string | null | undefined, data: PersistedFilters) => {
  try {
    localStorage.setItem(filtersStorageKey(userId), JSON.stringify(data));
  } catch {}
};

const defaultMemberFor = (user: CurrentUserType | null) =>
  user && isDesignerOrVideomaker(user) ? 'mine' : 'all';

export const useTasksFilter = ({
  tasks,
  projects,
  employees,
  spineStatuses,
  currentUser,
  activeFilter,
  setActiveFilter,
}: UseTasksFilterProps) => {

  // Sync global activeFilter (from Cmd+K or Dashboard) to local selectedMember
  useEffect(() => {
    if (activeFilter === 'mine') {
      setSelectedMember('mine');
      if (setActiveFilter) setActiveFilter('all');
    } else if (activeFilter === 'flagged') {
      // User requested to remove the banner, so there's no UI to clear this.
      // We'll just reset it immediately to prevent getting trapped.
      if (setActiveFilter) setActiveFilter('all');
    }
  }, [activeFilter, setActiveFilter]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const debouncedSearchQuery = useDebounce(searchQuery, 250);
  const [selectedClient, setSelectedClient] = useState<string>(
    () => loadPersistedFilters(currentUser?.id).selectedClient ?? 'all'
  );
  const [selectedMember, setSelectedMember] = useState<string>(
    () => loadPersistedFilters(currentUser?.id).selectedMember ?? defaultMemberFor(currentUser)
  );

  const [isMemberDropdownOpen, setIsMemberDropdownOpen] = useState<boolean>(false);
  const [memberFilterSearch, setMemberFilterSearch] = useState<string>('');
  const [showDoneColumn, setShowDoneColumn] = useState<boolean>(
    () => loadPersistedFilters(currentUser?.id).showDoneColumn ?? true
  );
  const [sortBy, setSortBy] = useState<SortBy>(
    () => loadPersistedFilters(currentUser?.id).sortBy ?? 'default'
  );

  // Ao trocar de usuário, restaura os filtros salvos dele (ou o padrão)
  const lastUserIdRef = useRef<string | undefined>(currentUser?.id);
  useEffect(() => {
    if (lastUserIdRef.current === currentUser?.id) return;
    lastUserIdRef.current = currentUser?.id;
    const saved = loadPersistedFilters(currentUser?.id);
    setSelectedClient(saved.selectedClient ?? 'all');
    setSelectedMember(saved.selectedMember ?? defaultMemberFor(currentUser));
    setShowDoneColumn(saved.showDoneColumn ?? true);
    setSortBy(saved.sortBy ?? 'default');
  }, [currentUser?.id]);

  // Persiste filtros a cada mudança
  useEffect(() => {
    savePersistedFilters(currentUser?.id, { selectedClient, selectedMember, showDoneColumn, sortBy });
  }, [currentUser?.id, selectedClient, selectedMember, showDoneColumn, sortBy]);

  const [visibleTasksCount, setVisibleTasksCount] = useState<number>(10);

  // Dynamic list of registered clients from projects (cliente inativo fica fora do filtro)
  const registeredClients = useMemo(() => {
    return Array.from(
      new Map(
        projects.filter((p) => !isClientInactive(p)).flatMap((p) => {
          if (p.clientIds && p.clientIds.length > 0) {
            return p.clientIds.map((cId, idx) => {
              const clientName = p.clientNames?.[idx] || p.name;
              return [
                cId,
                {
                  id: cId,
                  name: clientName,
                  color: p.labelColor || p.iconColor || '#10B981',
                  icon: getClientLogoFallback(clientName, p.logoUrl),
                },
              ];
            });
          }
          return [
            [
              p.id,
              {
                id: p.id,
                name: p.name,
                color: p.labelColor || p.iconColor || '#10B981',
                icon: getClientLogoFallback(p.name, p.logoUrl),
              },
            ],
          ];
        })
      ).values()
    );
  }, [projects]);

  // Cliente salvo que não existe mais: volta para "todos"
  useEffect(() => {
    if (
      selectedClient !== 'all' &&
      registeredClients.length > 0 &&
      !registeredClients.some((c) => c.id === selectedClient)
    ) {
      setSelectedClient('all');
    }
  }, [registeredClients, selectedClient]);

  const columns = useMemo(() => {
    return spineStatuses
      .filter((s) => showDoneColumn || !isDoneStatus(s.id, s.label))
      .map((s) => ({
        id: s.id as TaskStatus,
        label: s.label,
        color: s.color,
        bg: s.bg,
        dotColor: s.dotColor,
      }));
  }, [spineStatuses, showDoneColumn]);

  const getSpineStatusConfig = (statusId: string) => {
    const found = spineStatuses.find((s) => s.id === statusId);
    if (found) {
      return {
        label: found.label,
        color: found.color,
        bg: found.bg,
      };
    }
    return {
      label: statusId,
      color: '#64748B',
      bg: '#F8FAFC',
    };
  };

  // Filter tasks
  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      // Client filter - filtra estritamente pelo ID ou Nome do cliente cadastrado
      let matchesClient = true;
      if (selectedClient !== 'all') {
        const selectedClientObj = registeredClients.find((c) => c.id === selectedClient);
        const targetName = (selectedClientObj?.name || selectedClient).toLowerCase().trim();

        const cardLabels = t.labels || [];
        const labelNames = cardLabels.map((l) => (l.name || '').toLowerCase().trim());
        const catNames = (t.category || '')
          .toLowerCase()
          .split(',')
          .map((c) => c.trim());
        const allTagNames = [...labelNames, ...catNames];

        matchesClient =
          t.projectId === selectedClient ||
          (t.projectName && t.projectName.toLowerCase().includes(targetName)) ||
          allTagNames.some((tag) => tag.includes(targetName) || targetName.includes(tag));
      }

      // Member filter — filtra estritamente se o usuário está selecionado em members[] ou é o assignee direto
      let matchesMember = true;
      if (selectedMember === 'mine') {
        matchesMember = isTaskAssignedToMe(t, currentUser);
      } else if (selectedMember !== 'all') {
        const emp = employees.find((e) => e.id === selectedMember);
        const empId = selectedMember.toLowerCase().trim();
        const empName = emp ? emp.name.toLowerCase().trim() : '';

        // 1. Membro explicitamente no array members[]
        const isMemberInMembersList =
          Array.isArray(t.members) &&
          t.members.some((m) => {
            if (!m) return false;
            const mId = (m.id || '').toString().toLowerCase().trim();
            if (mId && mId === empId) return true;
            const mName = (m.name || '').toLowerCase().trim();
            if (empName && mName && mName === empName) return true;
            return false;
          });

        // 2. Assignee direto pelo ID ou Nome exato (caso o campo principal assigneeId tenha sido usado)
        const isDirectAssignee =
          (t.assigneeId != null && t.assigneeId.toString().toLowerCase().trim() === empId) ||
          (empName.length > 0 && t.assigneeName != null && t.assigneeName.toLowerCase().trim() === empName);

        matchesMember = isMemberInMembersList || isDirectAssignee;
      }

      // Search filter (com debounce para alta performance na digitação)
      let matchesSearch = true;
      if (debouncedSearchQuery.trim()) {
        const q = debouncedSearchQuery.toLowerCase();
        matchesSearch =
          t.title.toLowerCase().includes(q) ||
          (t.description || '').toLowerCase().includes(q) ||
          t.id.toLowerCase().includes(q) ||
          (t.projectName || '').toLowerCase().includes(q) ||
          (t.assigneeName || '').toLowerCase().includes(q) ||
          (t.category || '').toLowerCase().includes(q);
      }

      // Quick Active Filter (Cmd+K / Palette Filter: All, Mine, Flagged/Alerts)
      let matchesActiveFilter = true;
      if (activeFilter === 'mine') {
        matchesActiveFilter = isTaskAssignedToMe(t, currentUser);
      } else if (activeFilter === 'flagged') {
        const overdue = isTaskOverdue(t);
        const isUrgent = Boolean(t.isFlagged);
        let isSoonDue = false;
        const parsedDate = parseTaskDueDate(t.dueDate);
        if (parsedDate) {
          const now = new Date();
          now.setHours(0, 0, 0, 0);
          const dueMidnight = new Date(parsedDate);
          dueMidnight.setHours(0, 0, 0, 0);
          const diffDays = (dueMidnight.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
          if (diffDays >= 0 && diffDays <= 2 && !isTaskCompleted(t)) {
            isSoonDue = true;
          }
        }
        matchesActiveFilter = isUrgent || overdue || isSoonDue;
      }

      return matchesClient && matchesMember && matchesSearch && matchesActiveFilter;
    });
  }, [tasks, selectedClient, registeredClients, selectedMember, currentUser, employees, debouncedSearchQuery, activeFilter]);

  // Sort tasks: Sempre em ordem crescente pela data (prazo previsto) no topo por padrão
  const sortedTasks = useMemo(() => {
    return [...filteredTasks].sort((a, b) => {
      if (sortBy === 'title') {
        return a.title.localeCompare(b.title);
      }
      if (sortBy === 'points') {
        return (b.points || 0) - (a.points || 0);
      }
      // 'default' e 'dueDate': ordenação crescente por prazo previsto
      return compareTaskDueDatesAscending(a, b);
    });
  }, [filteredTasks, sortBy]);

  // Pagination / Visible tasks limit logic
  const paginatedTasks = useMemo(() => {
    return sortedTasks.slice(0, visibleTasksCount);
  }, [sortedTasks, visibleTasksCount]);

  const clearAllFilters = useCallback(() => {
    setSelectedClient('all');
    setSelectedMember('all');
    setSearchQuery('');
    setVisibleTasksCount(10);
  }, []);

  const exportTasksToCSV = useCallback(() => {
    const headers = ['ID', 'Titulo', 'Projeto', 'Responsavel', 'Data Entrega', 'Categoria', 'Status'];
    const rows = filteredTasks.map((t) => [
      `"${t.id}"`,
      `"${t.title.replace(/"/g, '""')}"`,
      `"${t.projectName || ''}"`,
      `"${t.assigneeName || ''}"`,
      `"${t.dueDate || ''}"`,
      `"${t.category || ''}"`,
      `"${t.status}"`,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `spine_tarefas_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [filteredTasks]);

  return {
    searchQuery,
    setSearchQuery,
    selectedClient,
    setSelectedClient,
    selectedMember,
    setSelectedMember,
    isMemberDropdownOpen,
    setIsMemberDropdownOpen,
    memberFilterSearch,
    setMemberFilterSearch,
    showDoneColumn,
    setShowDoneColumn,
    sortBy,
    setSortBy,
    visibleTasksCount,
    setVisibleTasksCount,
    registeredClients,
    columns,
    getSpineStatusConfig,
    filteredTasks,
    sortedTasks,
    paginatedTasks,
    clearAllFilters,
    exportTasksToCSV,
  };
};
