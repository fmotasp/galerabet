import { describe, it, expect } from 'vitest';
import {
  isTaskAlerted,
  filterDashboardTasks,
  computeDashboardMetrics,
  getActiveWorkloadCount,
  computeWorkloadMembers,
  getIndicatorColor,
} from './dashboardUtils';
import { Task, Employee, Project } from '../../types';
import type { CurrentUserType } from '../../context/AuthContext';

describe('dashboardUtils', () => {
  // workloadCapacity não faz parte de Employee, mas computeWorkloadMembers o lê quando existe
  const mockEmployee: Employee & { workloadCapacity: number } = {
    id: 'emp-1',
    name: 'Rafael Barbosa',
    email: 'rafael@example.com',
    role: 'Designer',
    avatarUrl: '',
    department: 'Design',
    initials: 'RB',
    status: 'online',
    tags: [],
    currentWorkload: 0,
    assignedTaskCount: 2,
    collaboratorIds: [],
    workloadCapacity: 4,
  };

  const mockUser: CurrentUserType = {
    id: 'emp-1',
    name: 'Rafael Barbosa',
    email: 'rafael@example.com',
    role: 'Designer',
    roleType: 'employee',
    initials: 'RB',
  };

  const mockTasks: Task[] = [
    {
      id: 'task-1',
      title: 'Tarefa 1',
      description: 'Desc',
      status: 'in_progress',
      priority: 'high',
      dueDate: '2099-12-31',
      assigneeId: 'emp-1',
      assigneeName: 'Rafael Barbosa',
      assigneeInitials: 'RB',
      projectId: 'proj-1',
      tags: [],
      createdAt: '2026-01-01',
      commentsCount: 0,
      attachmentsCount: 0,
      isFlagged: false,
    },
    {
      id: 'task-2',
      title: 'Tarefa Concluída',
      description: 'Desc',
      status: 'done',
      priority: 'low',
      dueDate: '2026-01-01',
      assigneeId: 'emp-1',
      assigneeName: 'Rafael Barbosa',
      assigneeInitials: 'RB',
      projectId: 'proj-1',
      tags: [],
      createdAt: '2026-01-01',
      commentsCount: 0,
      attachmentsCount: 0,
      isFlagged: false,
    },
    {
      id: 'task-3',
      title: 'Tarefa Alerta Flagged',
      description: 'Desc',
      status: 'backlog',
      priority: 'critical',
      dueDate: '2099-12-31',
      assigneeId: 'unassigned',
      assigneeName: 'Não atribuído',
      assigneeInitials: 'NA',
      projectId: 'proj-2',
      tags: [],
      createdAt: '2026-01-01',
      commentsCount: 0,
      attachmentsCount: 0,
      isFlagged: true,
    },
  ];

  const mockProjects: Project[] = [
    {
      id: 'proj-1',
      name: 'Projeto 1',
      description: 'Desc',
      status: 'active',
      clientName: 'Cliente A',
      progress: 50,
      currentSprint: 'Sprint 1',
      iconType: 'rocket',
      iconColor: '#E4007E',
      teamMemberIds: [],
      category: 'Design',
    },
  ];

  it('isTaskAlerted identifica tarefas flagged ou em status de risco', () => {
    expect(isTaskAlerted(mockTasks[0])).toBe(false);
    expect(isTaskAlerted(mockTasks[1])).toBe(false); // Concluída nunca fica em alerta
    expect(isTaskAlerted(mockTasks[2])).toBe(true); // Flagged
  });

  it('isTaskAlerted ignora tarefas em aprovação/revisão, mesmo com prazo vencido', () => {
    const pastDue = { ...mockTasks[0], dueDate: '2020-01-01' };
    expect(isTaskAlerted({ ...pastDue, status: 'in_progress' })).toBe(true);
    expect(isTaskAlerted({ ...pastDue, status: 'in_review' })).toBe(false);
    expect(isTaskAlerted({ ...pastDue, status: 'Em Revisão' })).toBe(false);
  });

  it('filterDashboardTasks filtra adequadamente', () => {
    const all = filterDashboardTasks(mockTasks, 'all', mockUser);
    expect(all.length).toBe(3);

    const mine = filterDashboardTasks(mockTasks, 'mine', mockUser);
    expect(mine.length).toBe(2);

    const flagged = filterDashboardTasks(mockTasks, 'flagged', mockUser);
    expect(flagged.length).toBe(1);
    expect(flagged[0].id).toBe('task-3');
  });

  it('computeDashboardMetrics calcula totais e porcentagem', () => {
    const metrics = computeDashboardMetrics(mockTasks, mockProjects);
    expect(metrics.totalTasks).toBe(3);
    expect(metrics.completedTasks).toBe(1);
    expect(metrics.inProgressTasks).toBe(1);
    expect(metrics.completionPercentage).toBe(33);
    expect(metrics.escalatedCount).toBe(1);
  });

  it('computeWorkloadMembers apura capacidade da equipe de design e video maker', () => {
    const { workloadMembers, totalBacklogCount } = computeWorkloadMembers([mockEmployee], mockTasks);
    expect(workloadMembers.length).toBe(1);
    expect(workloadMembers[0].emp.name).toBe('Rafael Barbosa');
    expect(workloadMembers[0].activeDemands).toBe(1);
    expect(workloadMembers[0].availableCapacity).toBe(3); // 4 - 1
    expect(totalBacklogCount).toBe(1); // task-3 unassigned/backlog
  });

  it('getIndicatorColor retorna classe de cor esperada', () => {
    expect(getIndicatorColor(mockTasks[0])).toBe('bg-[#5D55F9]'); // in_progress
    expect(getIndicatorColor(mockTasks[1])).toBe('bg-[#16A34A]'); // done
  });
});
