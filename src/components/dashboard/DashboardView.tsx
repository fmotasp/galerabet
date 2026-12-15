import React, { useMemo, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import { useTasks } from '../../context/TasksContext';
import { useEmployees } from '../../context/EmployeesContext';
import { useProjects } from '../../context/ProjectsContext';
import { useAuth } from '../../context/AuthContext';
import { Task, Employee } from '../../types';
import { CreativeRankingWidget } from './CreativeRankingWidget';
import { DashboardHeader } from './DashboardHeader';
import { DashboardStatCards } from './DashboardStatCards';
import { DashboardActiveTasks } from './DashboardActiveTasks';
import { DashboardWorkloadWidget } from './DashboardWorkloadWidget';
import { DashboardSprintOverview } from './DashboardSprintOverview';
import {
  filterDashboardTasks,
  computeDashboardMetrics,
  computeWorkloadMembers,
  DashboardFilter,
} from './dashboardUtils';

export const DashboardView: React.FC = () => {
  // Contextos especializados
  const { tasks, isLoadingTasks } = useTasks();
  const { employees } = useEmployees();
  const { projects } = useProjects();
  const { currentUser, isManagerOrAdmin } = useAuth();
  const {
    activeFilter,
    setActiveFilter,
    setIsNewTaskModalOpen,
    setEditingTask,
    setSelectedEmployeeForDetail,
  } = useApp();

  // Filtragem de tarefas de acordo com o filtro ativo ('all' | 'flagged' | 'mine')
  const filteredTasks = useMemo(() => {
    return filterDashboardTasks(tasks, activeFilter, currentUser);
  }, [tasks, activeFilter, currentUser]);

  // Métricas dinâmicas do Dashboard
  const dashboardMetrics = useMemo(() => {
    return computeDashboardMetrics(filteredTasks, projects);
  }, [filteredTasks, projects]);

  // Carga de trabalho e capacidade da equipe
  const { workloadMembers, totalBacklogCount } = useMemo(() => {
    return computeWorkloadMembers(employees, filteredTasks);
  }, [employees, filteredTasks]);

  // Handlers estabilizados para evitar renders desnecessários nos filhos memoizados
  const handleFilterChange = useCallback(
    (filter: DashboardFilter) => {
      setActiveFilter(filter);
    },
    [setActiveFilter]
  );

  const handleNewTaskClick = useCallback(() => {
    setIsNewTaskModalOpen(true);
  }, [setIsNewTaskModalOpen]);

  const handleTaskClick = useCallback(
    (task: Task) => {
      setEditingTask(task);
    },
    [setEditingTask]
  );

  const handleSelectEmployee = useCallback(
    (emp: Employee) => {
      setSelectedEmployeeForDetail(emp);
    },
    [setSelectedEmployeeForDetail]
  );



  return (
    <div className="flex flex-col gap-5 w-full min-w-0 pb-8">
      {/* Top Header */}
      <DashboardHeader
        activeFilter={activeFilter}
        onFilterChange={handleFilterChange}
        onNewTaskClick={handleNewTaskClick}
      />

      {/* 3 cartões de KPI: neutro, destaque (degradê) e alerta */}
      <DashboardStatCards metrics={dashboardMetrics} />

      {/* Main Grid: Núcleo Operacional (Demandas Ativas vs Produtividade Criativa & Sprint) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Coluna Esquerda (7 cols): Fluxo Operacional & Carga de Trabalho */}
        <div className="lg:col-span-7 flex flex-col gap-5 min-w-0">
          <DashboardActiveTasks
            tasks={filteredTasks}
            isLoading={isLoadingTasks}
            onTaskClick={handleTaskClick}
            onAddTaskClick={handleNewTaskClick}
          />

          {/* Carga de Trabalho da Equipe - preenche perfeitamente a altura com o lado direito */}
          {isManagerOrAdmin(currentUser) && (
            <DashboardWorkloadWidget
              workloadMembers={workloadMembers}
              totalBacklogCount={totalBacklogCount}
              onSelectEmployee={handleSelectEmployee}
            />
          )}
        </div>

        {/* Coluna Direita (5 cols): Ranking Criativo & Sprint Overview */}
        <div className="lg:col-span-5 flex flex-col gap-5 min-w-0">
          {/* 🏆 Ranking de Produtividade Criativa */}
          <CreativeRankingWidget
            employees={employees}
            tasks={tasks}
            onSelectEmployee={handleSelectEmployee}
          />

          {/* Sprint Overview Widget */}
          <DashboardSprintOverview metrics={dashboardMetrics} />
        </div>
      </div>
    </div>
  );
};
