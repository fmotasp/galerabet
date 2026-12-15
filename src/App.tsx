/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { NotificationsProvider } from './context/NotificationsContext';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { ToastContainer } from './components/common/ToastContainer';
import { DialogHost } from './components/common/DialogHost';
import { useGlobalShortcuts } from './hooks/useGlobalShortcuts';
import { usePermissions } from './hooks/usePermissions';
import { toPermissionPage } from './lib/roles';
import { LoginView } from './components/auth/LoginView';

// Lazy Loaded Views (Code Splitting)
const DashboardView = lazy(() =>
  import('./components/dashboard/DashboardView').then((m) => ({ default: m.DashboardView }))
);
const TasksView = lazy(() =>
  import('./components/tasks/TasksView').then((m) => ({ default: m.TasksView }))
);
const ProjectsView = lazy(() =>
  import('./components/projects/ProjectsView').then((m) => ({ default: m.ProjectsView }))
);
const EmployeesView = lazy(() =>
  import('./components/employees/EmployeesView').then((m) => ({ default: m.EmployeesView }))
);
const ReportsView = lazy(() =>
  import('./components/reports/ReportsView').then((m) => ({ default: m.ReportsView }))
);
const RegistrationsView = lazy(() =>
  import('./components/registrations/RegistrationsView').then((m) => ({ default: m.RegistrationsView }))
);
const MaterialsView = lazy(() =>
  import('./components/materials/MaterialsView').then((m) => ({ default: m.MaterialsView }))
);

const SettingsView = lazy(() =>
  import('./components/settings/SettingsView').then((m) => ({ default: m.SettingsView }))
);
const SuggestionsView = lazy(() =>
  import('./components/suggestions/SuggestionsView').then((m) => ({ default: m.SuggestionsView }))
);
const AccessesView = lazy(() =>
  import('./components/accesses/AccessesView').then((m) => ({ default: m.AccessesView }))
);
const FilesView = lazy(() =>
  import('./components/files/FilesView').then((m) => ({ default: m.FilesView }))
);

// Lazy Loaded Modals & Overlays
const TaskModal = lazy(() =>
  import('./components/modals/task/TaskModal').then((m) => ({ default: m.TaskModal }))
);
const ProjectModal = lazy(() =>
  import('./components/modals/ProjectModal').then((m) => ({ default: m.ProjectModal }))
);
const EmployeeModal = lazy(() =>
  import('./components/modals/EmployeeModal').then((m) => ({ default: m.EmployeeModal }))
);
const EmployeeDetailModal = lazy(() =>
  import('./components/modals/EmployeeDetailModal').then((m) => ({ default: m.EmployeeDetailModal }))
);
const ProjectDetailModal = lazy(() =>
  import('./components/modals/ProjectDetailModal').then((m) => ({ default: m.ProjectDetailModal }))
);
const NewTaskChooserModal = lazy(() =>
  import('./components/modals/NewTaskChooserModal').then((m) => ({ default: m.NewTaskChooserModal }))
);
const BulkTasksModal = lazy(() =>
  import('./components/modals/BulkTasksModal').then((m) => ({ default: m.BulkTasksModal }))
);
const CommandPaletteModal = lazy(() =>
  import('./components/common/CommandPaletteModal').then((m) => ({ default: m.CommandPaletteModal }))
);
const LogsView = lazy(() =>
  import('./components/logs/LogsView').then((m) => ({ default: m.LogsView }))
);

// Fast Skeleton / Shimmer Fallback
const ViewLoadingFallback: React.FC = () => (
  <div className="w-full min-h-[400px] flex flex-col items-center justify-center p-8 space-y-4 animate-in fade-in duration-150">
    <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-brand-alt to-brand flex items-center justify-center animate-pulse shadow-lg shadow-brand/20">
      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
    </div>
    <div className="w-48 h-1.5 bg-raised rounded-full overflow-hidden relative">
      <div className="absolute inset-0 bg-gradient-to-r from-brand-alt to-brand animate-pulse rounded-full" />
    </div>
    <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">
      Carregando...
    </span>
  </div>
);

const MainLayout: React.FC = () => {
  const { activeTab, currentUser, isInitialLoading, isAuthChecking, setActiveTab, setIsNewTaskModalOpen } = useApp();
  const { can } = usePermissions();

  useGlobalShortcuts({
    onNewTask: () => setIsNewTaskModalOpen(true),
    onNavigate: (tab) => setActiveTab(tab),
  });

  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-canvas flex flex-col items-center justify-center p-6 select-none">
        <div className="flex flex-col items-center gap-6 max-w-sm text-center animate-in fade-in duration-150">
          <img
            src="/login-logo.png"
            alt="RioSãoPaulo"
            className="w-48 h-auto object-contain drop-shadow-2xl animate-pulse"
          />
          <div className="w-52 h-1.5 bg-raised rounded-full overflow-hidden relative">
            <div className="absolute inset-0 bg-gradient-to-r from-brand-alt to-brand animate-pulse rounded-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <LoginView />
        <ToastContainer />
        <DialogHost />
      </>
    );
  }

  if (isInitialLoading) {
    return (
      <div className="min-h-screen bg-canvas flex flex-col items-center justify-center p-6 select-none">
        <div className="flex flex-col items-center gap-6 max-w-sm text-center animate-in fade-in zoom-in-95 duration-300">
          <img
            src="/sidebar-icon.png"
            alt="RioSãoPaulo"
            className="w-24 h-24 object-contain drop-shadow-[0_0_15px_rgba(228,0,126,0.5)] animate-bounce"
          />
          <div className="w-52 h-1.5 bg-raised rounded-full overflow-hidden relative">
            <div className="absolute inset-0 bg-gradient-to-r from-brand-alt to-brand animate-pulse rounded-full" />
          </div>
          <p className="text-xs font-bold text-slate-400 tracking-wide">
            Carregando painel e sincronizando demandas...
          </p>
        </div>
      </div>
    );
  }

  /** Abre a página só para quem tem "ver" nela; os demais caem no Painel. */
  const canSee = (tab: string) => {
    const page = toPermissionPage(tab);
    return page ? can(page) : true;
  };

  return (
    <div className="h-screen w-full overflow-hidden bg-canvas text-white flex flex-col antialiased">
      {/* Navegação do celular (barra de baixo + gaveta). No desktop ela fica nas pílulas do Header. */}
      <Sidebar />

      {/* Main View Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        <Header />

        <main className="flex-1 px-4 pt-2 pb-20 sm:px-8 sm:pb-24 lg:pb-8 overflow-y-auto flex flex-col min-h-0">
          <Suspense fallback={<ViewLoadingFallback />}>
            {activeTab === 'dashboard' && <DashboardView />}
            {activeTab === 'tasks' && (canSee('tasks') ? <TasksView /> : <DashboardView />)}
            {activeTab === 'materials' && (canSee('materials') ? <MaterialsView /> : <DashboardView />)}
            {activeTab === 'accesses' && (canSee('accesses') ? <AccessesView /> : <DashboardView />)}
            {activeTab === 'files' && (canSee('files') ? <FilesView /> : <DashboardView />)}

            {activeTab === 'registrations' && (canSee('registrations') ? <RegistrationsView /> : <DashboardView />)}
            {activeTab === 'projects' && (canSee('projects') ? <ProjectsView /> : <DashboardView />)}
            {activeTab === 'employees' && (canSee('employees') ? <EmployeesView /> : <DashboardView />)}
            {activeTab === 'reports' && (canSee('reports') ? <ReportsView /> : <DashboardView />)}
            {activeTab === 'settings' && (canSee('settings') ? <SettingsView /> : <DashboardView />)}
            {activeTab === 'suggestions' && (canSee('suggestions') ? <SuggestionsView /> : <DashboardView />)}
            {activeTab === 'logs' && (canSee('logs') ? <LogsView /> : <DashboardView />)}
          </Suspense>
        </main>
      </div>

      {/* Global Modals, Drawers & Overlays with Suspense */}
      <Suspense fallback={null}>
        <TaskModal />
        <ProjectModal />
        <EmployeeModal />
        <EmployeeDetailModal />
        <ProjectDetailModal />
        <CommandPaletteModal />
        <NewTaskChooserModal />
        <BulkTasksModal />
      </Suspense>
      <ToastContainer />
      <DialogHost />
    </div>
  );
};

// InnerApp lê o currentUser do AppContext e passa o employeeId para NotificationsProvider
const InnerApp: React.FC = () => {
  const { currentUser } = useApp();
  const recipientId = currentUser?.employeeId || currentUser?.id || null;
  return (
    <NotificationsProvider recipientId={recipientId}>
      <MainLayout />
    </NotificationsProvider>
  );
};

export default function App() {
  return (
    <AppProvider>
      <InnerApp />
    </AppProvider>
  );
}
