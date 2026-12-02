import React, { useState, useRef, useEffect } from 'react';
import {
  Menu,
  Search,
  Bell,
  ChevronDown,
  User,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  ExternalLink,
  Plus,
  Radio,
  Camera,
  Loader2,
  X,
  CheckCheck,
  Check,
} from 'lucide-react';
import { uploadEmployeeAvatarToDrive } from '../../lib/googleDrive';
import { useApp } from '../../context/AppContext';
import { useNotifications } from '../../context/NotificationsContext';
import { getNotificationParts, AppNotification } from '../../lib/notificationsService';
import { supabase } from '../../lib/supabase';
import { useDropdownA11y } from '../../hooks/useDropdownA11y';

export const Header: React.FC = () => {
  const {
    setIsMobileSidebarOpen,
    setIsSearchModalOpen,
    setIsNewTaskModalOpen,
    activities,
    setActiveTab,
    currentUser,
    logout,
    isManagerOrAdmin,
    addToast,
    updateEmployee,
    employees,
    setCurrentUser,
    openTaskById,
  } = useApp();

  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentUser?.id) return;

    setIsUploadingAvatar(true);
    try {
      const result = await uploadEmployeeAvatarToDrive(file, currentUser.name);
      if (result && result.url) {
        const newAvatarUrl = result.url;
        const matchingEmp = employees.find(e => 
          e.auth_user_id === currentUser.id || 
          e.id === currentUser.id || 
          (currentUser.employeeId && e.id === currentUser.employeeId) ||
          e.name.toLowerCase().trim() === currentUser.name.toLowerCase().trim()
        );
        
        if (matchingEmp) {
          updateEmployee(matchingEmp.id, { avatarUrl: newAvatarUrl });
        } else {
          updateEmployee(currentUser.id, { avatarUrl: newAvatarUrl });
        }
        
        setCurrentUser({ ...currentUser, avatarUrl: newAvatarUrl });
        addToast('Foto Atualizada! 📸', 'Sua foto de perfil foi alterada com sucesso.', 'success');
      }
    } catch (err) {
      console.error(err);
      addToast('Erro ao atualizar foto', 'Não foi possível fazer o upload da imagem no Drive.', 'error');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const { notifications, unreadCount, markRead, markAllRead } = useNotifications();
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [notifTab, setNotifTab] = useState<'unread' | 'read'>('unread');
  const visibleNotifications = notifications.filter((n) =>
    notifTab === 'unread' ? !n.is_read : n.is_read
  );

  // Clique na notificação: marca como lida e abre o card da tarefa
  const openNotification = async (notif: AppNotification) => {
    if (!notif.is_read) markRead(notif.id);
    if (!notif.task_id) return;
    setIsNotifOpen(false);
    const found = await openTaskById(notif.task_id);
    if (!found) {
      addToast('Tarefa não encontrada', 'Ela pode ter sido excluída.', 'error');
    }
  };
  useDropdownA11y(isNotifOpen, () => setIsNotifOpen(false));
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  useDropdownA11y(isProfileOpen, () => setIsProfileOpen(false));
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setIsNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="h-14 px-4 sm:px-8 border-b border-line bg-surface/90 backdrop-blur-md sticky top-0 z-50 flex items-center justify-between">
      {/* Left section: Mobile Logo (since Sidebar is now bottom nav) */}
      <div className="flex items-center gap-3">
        <div 
          className="lg:hidden w-8 h-8 rounded-xl bg-transparent flex items-center justify-center overflow-hidden cursor-pointer"
          onClick={() => setActiveTab('dashboard')}
        >
          <img
            src="/sidebar-icon.png"
            alt="Logo"
            className="w-full h-full object-contain"
          />
        </div>
      </div>

      {/* Right section: Search, Notifications, User profile */}
      <div className="flex items-center gap-2 sm:gap-4">
        {/* Quick Search Button */}
        <button
          id="btn-open-search"
          onClick={() => setIsSearchModalOpen(true)}
          className="p-2 rounded-xl text-fg-muted hover:text-white hover:bg-line transition-colors duration-150 flex items-center gap-2"
          title="Buscar tarefas..."
        >
          <Search className="w-5 h-5" />
          <span className="hidden md:inline-block text-xs text-fg-subtle bg-raised px-1.5 py-0.5 rounded border border-white/5">
            ⌘K
          </span>
        </button>

        {/* Notifications Popover */}
        <div className="relative" ref={notifRef}>
          <button aria-haspopup="true" aria-expanded={isNotifOpen}
            id="btn-notifications"
            onClick={() => { setIsNotifOpen(!isNotifOpen); }}
            className="p-2 rounded-xl text-fg-muted hover:text-white hover:bg-line transition-colors duration-150 relative"
            aria-label="Notificações"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] flex items-center justify-center text-[11px] font-bold text-white bg-gradient-to-r from-brand to-brand-alt rounded-full ring-2 ring-canvas px-1">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {isNotifOpen && (
            <div data-menu
              id="notifications-popover"
              className="absolute right-0 mt-2 w-[calc(100vw-2rem)] max-w-[24rem] bg-raised rounded-2xl shadow-2xl shadow-black/50 border border-white/5 p-4 z-50 animate-in fade-in zoom-in-95 duration-150"
            >
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/5 mb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-bold text-white text-sm whitespace-nowrap">Notificações</span>
                  {unreadCount > 0 && (
                    <span className="text-[11px] bg-brand/15 text-brand border border-brand/30 font-semibold px-2 py-0.5 rounded-full whitespace-nowrap tabular-nums">
                      {unreadCount > 99 ? '99+' : unreadCount} {unreadCount === 1 ? 'nova' : 'novas'}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {unreadCount > 0 && (
                    <button
                      onClick={markAllRead}
                      className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-brand hover:bg-brand/10 font-semibold whitespace-nowrap transition-colors duration-150"
                      title="Marcar todas como lidas"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Marcar lidas
                    </button>
                  )}
                  <button
                    onClick={() => setIsNotifOpen(false)}
                    className="p-1.5 rounded-lg text-fg-subtle hover:text-white hover:bg-line transition-colors duration-150"
                    aria-label="Fechar notificações"
                    title="Fechar"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Abas: Não lidas / Lidas */}
              <div role="tablist" aria-label="Filtrar notificações" className="flex gap-1 p-1 mb-3 rounded-xl bg-black/25">
                {([
                  { id: 'unread', label: 'Não lidas', count: unreadCount },
                  { id: 'read', label: 'Lidas', count: notifications.length - unreadCount },
                ] as const).map((tab) => (
                  <button
                    key={tab.id}
                    role="tab"
                    aria-selected={notifTab === tab.id}
                    onClick={() => setNotifTab(tab.id)}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 ${
                      notifTab === tab.id ? 'bg-line text-white' : 'text-fg-subtle hover:text-white'
                    }`}
                  >
                    {tab.label}
                    <span className={`tabular-nums text-[11px] ${notifTab === tab.id ? 'text-brand' : 'text-fg-subtle'}`}>
                      {tab.count > 99 ? '99+' : tab.count}
                    </span>
                  </button>
                ))}
              </div>

              <div role="tabpanel" className="space-y-1 max-h-80 overflow-y-auto pr-1">
                {visibleNotifications.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 gap-2 text-center">
                    {notifTab === 'unread' ? (
                      <CheckCheck className="w-8 h-8 text-[#404040]" />
                    ) : (
                      <Bell className="w-8 h-8 text-[#404040]" />
                    )}
                    <p className="text-xs text-[#606060] font-medium">
                      {notifTab === 'unread' ? 'Tudo lido por aqui' : 'Nenhuma notificação lida ainda'}
                    </p>
                  </div>
                ) : (
                  visibleNotifications.slice(0, 30).map((notif: AppNotification) => (
                    <div
                      key={notif.id}
                      className={`flex items-start gap-2 rounded-xl transition-colors duration-150 ${
                        notif.is_read ? 'hover:bg-white/[0.04]' : 'bg-white/[0.04] hover:bg-white/[0.07]'
                      }`}
                    >
                      <button
                        onClick={() => openNotification(notif)}
                        className="flex-1 min-w-0 flex items-start gap-3 p-2.5 text-left text-xs rounded-xl"
                        title={notif.task_id ? 'Abrir tarefa' : undefined}
                      >
                        {/* Avatar / Initials */}
                        <div className="shrink-0 mt-0.5">
                          {notif.actor_avatar_url ? (
                            <img
                              src={notif.actor_avatar_url}
                              alt={notif.actor_name}
                              className="w-7 h-7 rounded-full object-cover"
                            />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-brand flex items-center justify-center text-white font-bold text-[11px]">
                              {notif.actor_initials || notif.actor_name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <p className={`leading-snug ${notif.is_read ? 'text-fg-muted' : 'text-white'}`}>
                            {(() => {
                              const { action, rest } = getNotificationParts(notif);
                              return (
                                <>
                                  <span className={`font-semibold ${notif.is_read ? 'text-brand/70' : 'text-brand'}`}>
                                    {notif.actor_name}{action ? ` ${action}` : ''}
                                  </span>{' '}
                                  {rest}
                                </>
                              );
                            })()}
                          </p>
                          <span className="text-[11px] text-[#606060] mt-0.5 block">
                            {new Date(notif.created_at).toLocaleString('pt-BR', {
                              day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
                            })}
                          </span>
                        </div>
                      </button>

                      {/* Marcar como lida sem abrir a tarefa */}
                      {!notif.is_read && (
                        <button
                          onClick={() => markRead(notif.id)}
                          className="shrink-0 self-center mr-2 flex items-center gap-1 px-2 py-1 rounded-lg border border-brand/30 bg-brand/10 text-brand text-[11px] font-bold hover:bg-brand hover:text-white transition-colors duration-150"
                          aria-label={`Marcar como lida: ${notif.actor_name}`}
                          title="Marcar como lida"
                        >
                          <Check className="w-3 h-3" />
                          LIDO
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="pt-3 border-t border-white/5 mt-3 flex items-center justify-between">
                <button
                  onClick={() => {
                    setIsNotifOpen(false);
                    setActiveTab('tasks');
                  }}
                  className="text-xs font-bold text-brand hover:opacity-80 transition-opacity duration-150"
                >
                  Ver todas as tarefas →
                </button>
              </div>
            </div>
          )}
        </div>

        {/* User Profile Avatar with Dropdown */}
        <div className="relative" ref={profileRef}>
          <button aria-haspopup="true" aria-expanded={isProfileOpen}
            id="btn-user-profile"
            onClick={() => setIsProfileOpen(!isProfileOpen)}
            className="flex items-center gap-2 p-1 pl-1.5 pr-2 rounded-full hover:bg-line transition-colors duration-150"
          >
            <div className="relative">
              {currentUser?.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.name}
                  className="w-8 h-8 rounded-full object-cover ring-2 ring-brand/50 shadow-xs"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-brand text-white font-bold text-xs flex items-center justify-center shadow-xs">
                  {currentUser?.initials || 'AD'}
                </div>
              )}
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-[#10B981] rounded-full ring-2 ring-canvas" />
            </div>
            <span className="text-xs font-bold text-slate-200 hidden sm:inline truncate max-w-[120px]">
              {currentUser?.name || 'Administrador'}
            </span>
            <ChevronDown className="w-4 h-4 text-fg-subtle" />
          </button>

          {isProfileOpen && (
            <div data-menu
              id="user-profile-menu"
              className="absolute right-0 mt-2 w-64 bg-raised rounded-2xl shadow-2xl border border-white/5 p-3 z-50 animate-in fade-in zoom-in-95 duration-150 text-white"
            >
              <div className="flex items-center gap-3 p-2 border-b border-white/5 pb-3 mb-2">
                <div 
                  className="relative group cursor-pointer"
                  onClick={() => fileInputRef.current?.click()}
                  title="Alterar foto de perfil"
                >
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    ref={fileInputRef}
                    onChange={handleAvatarChange}
                  />
                  {isUploadingAvatar && (
                    <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/60 rounded-full">
                      <Loader2 className="w-4 h-4 text-white animate-spin" />
                    </div>
                  )}
                  <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/60 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                    <Camera className="w-4 h-4 text-white" />
                  </div>
                  
                  {currentUser?.avatarUrl ? (
                    <img
                      src={currentUser.avatarUrl}
                      alt={currentUser.name}
                      className="w-12 h-12 rounded-full object-cover shrink-0 ring-2 ring-brand/50"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-brand text-white font-bold text-sm flex items-center justify-center shrink-0">
                      {currentUser?.initials || 'AD'}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="font-bold text-sm text-white truncate">
                    {currentUser?.name || 'Administrador'}
                  </h4>
                  <p className="text-xs text-fg-muted font-medium truncate">
                    {currentUser?.email || 'admin@empresa.com'}
                  </p>
                  <span className="inline-block text-[11px] font-bold px-2 py-0.5 rounded-full mt-1 bg-brand/15 text-brand border border-brand/30">
                    {currentUser?.roleType === 'admin'
                      ? '👑 Administrador Geral'
                      : currentUser?.role?.toLowerCase().includes('gestor')
                      ? '💼 Gestor'
                      : currentUser?.role?.toLowerCase().includes('video')
                      ? '🎬 Video Maker'
                      : currentUser?.role?.toLowerCase().includes('design')
                      ? '🎨 Designer'
                      : `👤 ${currentUser?.role || 'Colaborador'}`}
                  </span>
                </div>
              </div>

              <div className="space-y-1 text-xs">
                <button
                  onClick={() => {
                    setIsProfileOpen(false);
                    setActiveTab('tasks');
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-line text-slate-300 hover:text-white font-semibold flex items-center gap-2 transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4 text-brand" />
                  Quadro de Demandas
                </button>
                {isManagerOrAdmin(currentUser) && (
                  <button
                    onClick={() => {
                      setIsProfileOpen(false);
                      setActiveTab('registrations');
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-line text-slate-300 hover:text-white font-semibold flex items-center gap-2 transition-colors"
                  >
                    <User className="w-4 h-4 text-brand-alt" />
                    Gerenciar Cadastros
                  </button>
                )}

                <div className="pt-2 border-t border-white/5 mt-1">
                  <button
                    onClick={() => {
                      setIsProfileOpen(false);
                      logout();
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-rose-950/40 text-rose-400 hover:text-rose-300 font-bold flex items-center gap-2 transition-colors"
                  >
                    <Sparkles className="w-4 h-4" />
                    Sair da Conta (Logout)
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
