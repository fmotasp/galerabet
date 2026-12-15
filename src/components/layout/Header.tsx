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
  Sun,
  Moon,
  Trash2,
  Settings,
  ShieldAlert,
} from 'lucide-react';
import { getNavItems } from './Sidebar';
import { AvatarCropDialog, validateAvatarFile } from '../common/AvatarCropDialog';
import { useThemeStore } from '../../lib/theme';
import { uploadEmployeeAvatarToDrive } from '../../lib/googleDrive';
import { useApp } from '../../context/AppContext';
import { useNotifications } from '../../context/NotificationsContext';
import { getNotificationParts, AppNotification } from '../../lib/notificationsService';
import { supabase } from '../../lib/supabase';
import { useDropdownA11y } from '../../hooks/useDropdownA11y';

// Avatar da notificação: foto quando houver; se faltar ou não carregar, as iniciais
const NotificationActorAvatar: React.FC<{ photo?: string; name: string; initials?: string }> = ({ photo, name, initials }) => {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [photo]);
  if (photo && !broken) {
    return (
      <img
        src={photo}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className="w-7 h-7 rounded-full object-cover"
      />
    );
  }
  return (
    <div className="w-7 h-7 rounded-full bg-brand-gradient flex items-center justify-center text-white font-bold text-[11px]">
      {initials || (name || '').slice(0, 2).toUpperCase()}
    </div>
  );
};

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
    activeTab,
  } = useApp();

  const canManage = isManagerOrAdmin(currentUser);
  const navItems = getNavItems(canManage);

  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [avatarToCrop, setAvatarToCrop] = useState<File | null>(null);
  const [isAvatarDragOver, setIsAvatarDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);

  const findMyEmployee = () =>
    currentUser
      ? employees.find(
          (e) =>
            e.auth_user_id === currentUser.id ||
            e.id === currentUser.id ||
            (currentUser.employeeId && e.id === currentUser.employeeId) ||
            e.name.toLowerCase().trim() === currentUser.name.toLowerCase().trim()
        )
      : undefined;

  // Foto de quem gerou a notificação: a salva na notificação ou a do cadastro da equipe (pelo nome)
  const getActorPhoto = (notif: AppNotification): string | undefined => {
    if (notif.actor_avatar_url) return notif.actor_avatar_url;
    const actor = (notif.actor_name || '').toLowerCase().trim();
    if (!actor) return undefined;
    return employees.find((e) => e.name.toLowerCase().trim() === actor)?.avatarUrl || undefined;
  };

  const saveAvatarUrl = (url: string) => {
    if (!currentUser) return;
    const matchingEmp = findMyEmployee();
    // '' (e não undefined) para a remoção ser gravada no banco
    updateEmployee(matchingEmp ? matchingEmp.id : currentUser.id, { avatarUrl: url });
    setCurrentUser({ ...currentUser, avatarUrl: url || undefined });
  };

  // Foto escolhida (clique, arrastar ou colar): confere e abre o recorte
  const pickAvatarFile = (file: File | undefined | null) => {
    if (!file) return;
    const error = validateAvatarFile(file);
    if (error) {
      addToast('Foto não aceita', error, 'warning');
      return;
    }
    setAvatarToCrop(file);
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    pickAvatarFile(e.target.files?.[0]);
    e.target.value = '';
  };

  const handleAvatarCropped = async (file: File) => {
    if (!currentUser?.id) return;
    setIsUploadingAvatar(true);
    try {
      const result = await uploadEmployeeAvatarToDrive(file, currentUser.name);
      if (result && result.url) {
        saveAvatarUrl(result.url);
        setAvatarToCrop(null);
        addToast('Foto atualizada', 'Sua nova foto já aparece para toda a equipe.', 'success');
      } else {
        addToast('Não foi possível enviar a foto', 'Confira se o Google Drive está conectado e tente de novo.', 'error');
      }
    } catch (err) {
      console.error(err);
      addToast('Não foi possível enviar a foto', 'Houve uma falha no envio para o Google Drive.', 'error');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = () => {
    if (!currentUser?.avatarUrl) return;
    saveAvatarUrl('');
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
    <header className="h-16 lg:h-[72px] px-4 sm:px-8 bg-canvas sticky top-0 z-50 flex items-center justify-between gap-4">
      {/* Marca: símbolo + nome */}
      <button
        type="button"
        onClick={() => setActiveTab('dashboard')}
        className="flex items-center gap-2 shrink-0 rounded-full"
        aria-label="Ir para o painel"
      >
        <img src="/sidebar-icon.png" alt="" className="h-8 w-auto object-contain" />
        <span className="hidden sm:inline text-[19px] font-bold tracking-[-0.03em] text-white">RioSãoPaulo</span>
      </button>

      {/* Navegação principal em pílulas (desktop). No celular ela fica na barra de baixo. */}
      <nav
        aria-label="Navegação principal"
        className="hidden lg:flex items-center gap-0.5 p-1 rounded-full bg-surface min-w-0 overflow-x-auto no-scrollbar"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              id={`nav-item-${item.id}`}
              type="button"
              onClick={() => setActiveTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              aria-label={item.label}
              title={item.label}
              className={`h-9 px-3 xl:px-4 rounded-full flex items-center gap-2 text-sm font-medium whitespace-nowrap transition-colors duration-150 ${
                isActive ? 'bg-ink text-on-ink' : 'text-fg-muted hover:text-white hover:bg-field'
              }`}
            >
              <Icon className="w-4 h-4 xl:hidden" />
              <span className="hidden xl:inline">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Ações: busca, tema, configurações, notificações, perfil */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Quick Search Button */}
        <button
          id="btn-open-search"
          onClick={() => setIsSearchModalOpen(true)}
          className="w-10 h-10 rounded-full bg-surface text-fg-muted hover:text-white hover:bg-field transition-colors duration-150 flex items-center justify-center"
          title="Buscar tarefas (⌘K)"
          aria-label="Buscar tarefas"
        >
          <Search className="w-[18px] h-[18px]" />
        </button>

        {/* Tema claro / escuro */}
        <button
          type="button"
          id="btn-toggle-theme"
          onClick={toggleTheme}
          className="w-10 h-10 rounded-full bg-surface text-fg-muted hover:text-white hover:bg-field transition-colors duration-150 flex items-center justify-center"
          aria-label={theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}
          title={theme === 'dark' ? 'Tema claro' : 'Tema escuro'}
        >
          {theme === 'dark' ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
        </button>

        {canManage && (
          <button
            type="button"
            id="nav-item-settings"
            onClick={() => setActiveTab('settings')}
            aria-current={activeTab === 'settings' ? 'page' : undefined}
            className={`hidden lg:flex w-10 h-10 rounded-full items-center justify-center transition-colors duration-150 ${
              activeTab === 'settings' ? 'bg-ink text-on-ink' : 'bg-surface text-fg-muted hover:text-white hover:bg-field'
            }`}
            aria-label="Configurações"
            title="Configurações"
          >
            <Settings className="w-[18px] h-[18px]" />
          </button>
        )}

        {/* Notifications Popover */}
        <div className="relative" ref={notifRef}>
          <button aria-haspopup="true" aria-expanded={isNotifOpen}
            id="btn-notifications"
            onClick={() => { setIsNotifOpen(!isNotifOpen); }}
            className="w-10 h-10 rounded-full bg-surface text-fg-muted hover:text-white hover:bg-field transition-colors duration-150 relative flex items-center justify-center"
            aria-label="Notificações"
          >
            <Bell className="w-[18px] h-[18px]" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] flex items-center justify-center text-[11px] font-bold text-white bg-brand-gradient rounded-full ring-2 ring-canvas px-1">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {isNotifOpen && (
            <div data-menu
              id="notifications-popover"
              className="fixed left-4 right-4 top-16 sm:absolute sm:left-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-[24rem] bg-raised rounded-2xl shadow-2xl shadow-black/50 border border-white/5 p-4 z-50 animate-in fade-in zoom-in-95 duration-150"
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
                          <NotificationActorAvatar
                            photo={getActorPhoto(notif)}
                            name={notif.actor_name}
                            initials={notif.actor_initials}
                          />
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
                          className="shrink-0 self-center mr-2 flex items-center gap-1 px-2 py-1 rounded-lg border border-brand/30 bg-brand/10 text-brand text-[11px] font-bold hover:bg-brand-gradient hover:text-white transition-colors duration-150"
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
            className="flex items-center gap-2 p-1 pr-2 rounded-full bg-surface hover:bg-field transition-colors duration-150"
          >
            <div className="relative">
              {currentUser?.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.name}
                  className="w-8 h-8 rounded-full object-cover"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-brand-gradient text-white font-bold text-xs flex items-center justify-center">
                  {currentUser?.initials || 'AD'}
                </div>
              )}
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-positive rounded-full ring-2 ring-surface" />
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
                <button
                  type="button"
                  className={`relative group shrink-0 rounded-full ${isAvatarDragOver ? 'ring-2 ring-brand ring-offset-2 ring-offset-raised' : ''}`}
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => {
                    if (!e.dataTransfer.types.includes('Files')) return;
                    e.preventDefault();
                    setIsAvatarDragOver(true);
                  }}
                  onDragLeave={() => setIsAvatarDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsAvatarDragOver(false);
                    pickAvatarFile(e.dataTransfer.files?.[0]);
                  }}
                  disabled={isUploadingAvatar}
                  aria-label="Alterar foto de perfil"
                  title="Clique ou arraste uma foto aqui"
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
                  <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/60 rounded-full opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">
                    <Camera className="w-4 h-4 text-white" />
                  </div>
                  {currentUser?.avatarUrl ? (
                    <img
                      src={currentUser.avatarUrl}
                      alt=""
                      className="w-12 h-12 rounded-full object-cover shrink-0 ring-2 ring-brand/50"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-brand-gradient text-white font-bold text-sm flex items-center justify-center shrink-0">
                      {currentUser?.initials || 'AD'}
                    </div>
                  )}
                  <span className="absolute -bottom-0.5 -right-0.5 z-20 w-5 h-5 rounded-full bg-brand-gradient text-white flex items-center justify-center ring-2 ring-raised">
                    <Camera className="w-3 h-3" />
                  </span>
                </button>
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
                <div className="flex gap-1 pb-1">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingAvatar}
                    className="flex-1 px-3 py-2 rounded-lg hover:bg-line text-slate-300 hover:text-white font-semibold flex items-center gap-2 transition-colors disabled:opacity-50"
                  >
                    <Camera className="w-4 h-4 text-brand" />
                    {currentUser?.avatarUrl ? 'Trocar foto' : 'Adicionar foto'}
                  </button>
                  {currentUser?.avatarUrl && (
                    <button
                      type="button"
                      onClick={handleRemoveAvatar}
                      disabled={isUploadingAvatar}
                      className="px-3 py-2 rounded-lg hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
                      title="Remover foto"
                    >
                      <Trash2 className="w-4 h-4" />
                      Remover
                    </button>
                  )}
                </div>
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
                {canManage && (
                  <button
                    onClick={() => {
                      setIsProfileOpen(false);
                      setActiveTab('logs');
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-line text-slate-300 hover:text-white font-semibold flex items-center gap-2 transition-colors"
                  >
                    <ShieldAlert className="w-4 h-4 text-brand" />
                    Logs do sistema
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

      <AvatarCropDialog
        file={avatarToCrop}
        isSaving={isUploadingAvatar}
        onCancel={() => setAvatarToCrop(null)}
        onConfirm={handleAvatarCropped}
      />
    </header>
  );
};
