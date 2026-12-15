import type React from 'react';
import {
  LayoutGrid,
  ClipboardList,
  Folder,
  Users,
  BarChart3,
  Settings,
  X,
  Layers,
  Palette,
  Image,
  Lightbulb,
  Key,
  Menu,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { NavigationTab } from '../../types';
import { usePermissions } from '../../hooks/usePermissions';
import { PermissionPage } from '../../lib/roles';

export type NavItem = { id: NavigationTab; label: string; icon: React.ComponentType<{ className?: string }> };

/** Itens da navegação principal. Usados pelas pílulas do topo (desktop) e pela navegação do celular.
 *  Cada item só aparece para quem tem "ver" na página (tabela de cargos em lib/roles). */
const ALL_NAV_ITEMS: (NavItem & { page: PermissionPage })[] = [
  { id: 'dashboard', page: 'dashboard', label: 'Painel', icon: LayoutGrid },
  { id: 'tasks', page: 'tasks', label: 'Tarefas', icon: ClipboardList },
  { id: 'files' as NavigationTab, page: 'files', label: 'Arquivos', icon: Folder },
  { id: 'accesses' as NavigationTab, page: 'accesses', label: 'Acessos', icon: Key },
  { id: 'materials', page: 'materials', label: 'Material Auxiliar', icon: Palette },
  { id: 'registrations' as NavigationTab, page: 'registrations', label: 'Cadastros', icon: Layers },
  { id: 'reports' as NavigationTab, page: 'reports', label: 'Relatórios', icon: BarChart3 },
  { id: 'suggestions' as NavigationTab, page: 'suggestions', label: 'Sugestões', icon: Lightbulb },
];

export const getNavItems = (can: (page: PermissionPage) => boolean): NavItem[] =>
  ALL_NAV_ITEMS.filter((item) => can(item.page)).map(({ page: _page, ...item }) => item);

/**
 * Navegação do celular e tablet (barra de baixo + gaveta).
 * No desktop (lg+) a navegação fica nas pílulas do topo, dentro do Header.
 */
export const Sidebar: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    isMobileSidebarOpen,
    setIsMobileSidebarOpen,
  } = useApp();

  const { can } = usePermissions();
  const canManage = can('settings');
  const navItems = getNavItems((page) => can(page));

  const handleNavClick = (tab: NavigationTab) => {
    setActiveTab(tab);
    setIsMobileSidebarOpen(false);
  };

  return (
    <>
      {/* Mobile Bottom Navigation */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-surface border-t border-line z-40 px-2 py-2 flex items-center justify-around pb-safe">
        {navItems.filter(i => ['dashboard', 'tasks', 'reports'].includes(i.id)).map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button aria-label={item.label}
              key={item.id}
              id={`nav-item-mobile-${item.id}`}
              onClick={() => handleNavClick(item.id)}
              className={`flex flex-col items-center justify-center w-14 h-14 rounded-2xl transition-all duration-200 ${
                isActive
                  ? 'bg-brand-gradient text-white shadow-md'
                  : 'text-fg-muted hover:text-white'
              }`}
            >
              <Icon className="w-5 h-5 mb-1" />
              <span className="text-[11px] font-medium tracking-tight">
                {item.label}
              </span>
            </button>
          );
        })}
        
        <button
          onClick={() => setIsMobileSidebarOpen(true)}
          className={`flex flex-col items-center justify-center w-14 h-14 rounded-2xl transition-all duration-200 text-fg-muted hover:text-white`}
        >
          <Menu className="w-5 h-5 mb-1" />
          <span className="text-[11px] font-medium tracking-tight">
            Menu
          </span>
        </button>
      </div>

      {/* Mobile Sidebar Overlay */}
      {isMobileSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/60 z-[60] lg:hidden animate-fade-in" 
          onClick={() => setIsMobileSidebarOpen(false)} 
        />
      )}
      
      {/* Mobile Sidebar Drawer */}
      <div 
        className={`fixed top-0 left-0 bottom-0 w-64 bg-surface border-r border-line z-[70] transform transition-transform duration-300 ease-in-out lg:hidden flex flex-col ${isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="p-6 flex items-center justify-between border-b border-line">
          <img src="/sidebar-icon.png" alt="Logo" className="w-8 h-8 object-contain" />
          <button aria-label="Fechar menu" onClick={() => setIsMobileSidebarOpen(false)} className="p-2 text-fg-muted hover:text-white rounded-full bg-raised">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button aria-label={item.label}
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
                  isActive 
                    ? 'bg-brand/10 text-brand font-semibold' 
                    : 'text-fg-muted hover:bg-raised hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
          
          {canManage && (
            <button
              onClick={() => handleNavClick('settings')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all mt-4 ${
                activeTab === 'settings' 
                  ? 'bg-brand/10 text-brand font-semibold' 
                  : 'text-fg-muted hover:bg-raised hover:text-white'
              }`}
            >
              <Settings className="w-5 h-5" />
              <span>Ajustes</span>
            </button>
          )}
        </div>
      </div>
    </>
  );
};
