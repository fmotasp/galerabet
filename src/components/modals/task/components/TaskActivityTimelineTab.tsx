import React from 'react';
import {
  Activity,
  Clock,
  History,
  ArrowRight,
  Edit2,
  Paperclip,
  MessageSquare,
  CheckCircle2,
  UserPlus,
  Plus,
} from 'lucide-react';
import { Task } from '../../../../types';
import { TimelineActionItem } from '../types';

export function formatRelativeDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const now = Date.now();
    const diff = now - d.getTime();
    const mins = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (mins < 1) return 'agora mesmo';
    if (mins < 60) return `há ${mins} min`;
    if (hours < 24) return `há ${hours}h`;
    if (days === 1) return 'ontem';
    if (days < 7) return `há ${days} dias`;
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: days > 365 ? 'numeric' : undefined });
  } catch {
    return dateStr;
  }
}

export function formatAbsoluteDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return `${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
  } catch {
    return dateStr;
  }
}

const TYPE_CONFIG: Record<
  TimelineActionItem['type'],
  { icon: React.ReactNode; color: string; bg: string; border: string }
> = {
  created: {
    icon: <Plus className="w-3 h-3" />,
    color: 'text-positive',
    bg: 'bg-positive/15',
    border: 'border-positive/30',
  },
  status: {
    icon: <ArrowRight className="w-3 h-3" />,
    color: 'text-brand',
    bg: 'bg-brand-soft',
    border: 'border-brand/30',
  },
  delivery: {
    icon: <CheckCircle2 className="w-3 h-3" />,
    color: 'text-positive',
    bg: 'bg-positive/15',
    border: 'border-positive/30',
  },
  comment: {
    icon: <MessageSquare className="w-3 h-3" />,
    color: 'text-blue-400',
    bg: 'bg-blue-500/20',
    border: 'border-blue-500/30',
  },
  file: {
    icon: <Paperclip className="w-3 h-3" />,
    color: 'text-gold',
    bg: 'bg-gold/15',
    border: 'border-gold/30',
  },
  member: {
    icon: <UserPlus className="w-3 h-3" />,
    color: 'text-purple-400',
    bg: 'bg-purple-500/20',
    border: 'border-purple-500/30',
  },
  edited: {
    icon: <Edit2 className="w-3 h-3" />,
    color: 'text-fg-muted',
    bg: 'bg-panel',
    border: 'border-line-strong',
  },
  general: {
    icon: <Activity className="w-3 h-3" />,
    color: 'text-fg-subtle',
    bg: 'bg-panel',
    border: 'border-line-strong',
  },
};

const UserAvatar: React.FC<{ name: string; initials: string; avatarUrl?: string; size?: string }> = ({
  name,
  initials,
  avatarUrl,
  size = 'w-6 h-6',
}) => {
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        className={`${size} rounded-full object-cover ring-1 ring-line-strong shrink-0`}
      />
    );
  }
  const colors = [
    'from-brand-alt to-brand',
    'from-blue-500 to-cyan-500',
    'from-purple-500 to-pink-500',
    'from-emerald-500 to-teal-500',
    'from-amber-500 to-orange-500',
  ];
  const colorClass = colors[(initials.charCodeAt(0) || 0) % colors.length];
  return (
    <div
      className={`${size} rounded-full bg-gradient-to-br ${colorClass} flex items-center justify-center text-white font-bold shrink-0 ring-1 ring-line-strong`}
      style={{ fontSize: '9px' }}
    >
      {initials.slice(0, 2)}
    </div>
  );
};

/** Histórico curto (coluna Detalhes): as últimas ações, com "Ver tudo" para abrir o resto. */
const CompactTimeline: React.FC<{ timelineActions: TimelineActionItem[]; loadingActions: boolean }> = ({
  timelineActions,
  loadingActions,
}) => {
  const [showAll, setShowAll] = React.useState(false);
  const LIMIT = 6;
  const visible = showAll ? timelineActions : timelineActions.slice(0, LIMIT);

  if (timelineActions.length === 0) {
    return (
      <p className="text-[13px] text-fg-subtle">
        {loadingActions ? 'Carregando histórico...' : 'Nenhuma ação registrada ainda.'}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3 min-w-0">
      <ol className={`flex flex-col gap-3 ${showAll ? 'max-h-[360px] overflow-y-auto pr-1 custom-scrollbar' : ''}`}>
        {visible.map((act) => (
          <li key={act.id} className="flex items-start gap-2.5 min-w-0">
            <UserAvatar name={act.user} initials={act.userInitials} avatarUrl={act.avatarUrl} />
            <div className="flex-1 min-w-0">
              <p className="text-[13px] leading-[18px] text-fg-muted break-words [overflow-wrap:anywhere]">
                <span className="font-semibold text-white">{act.user}</span> {act.title}
                {act.details && act.type !== 'comment' && <span className="text-white"> · {act.details}</span>}
              </p>
              <p className="mt-0.5 text-xs text-fg-subtle tabular-nums" title={formatAbsoluteDate(act.date)}>
                {formatRelativeDate(act.date)}
              </p>
            </div>
          </li>
        ))}
      </ol>
      {timelineActions.length > LIMIT && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="self-start text-xs font-semibold text-brand hover:underline cursor-pointer"
        >
          {showAll ? 'Mostrar menos' : `Ver tudo (${timelineActions.length})`}
        </button>
      )}
    </div>
  );
};

export const TaskActivityTimelineTab: React.FC<{
  editingTask: Task;
  timelineActions: TimelineActionItem[];
  loadingActions: boolean;
  /** "compact": lista curta para a coluna Detalhes; "full": painel completo com filtros. */
  variant?: 'full' | 'compact';
}> = ({ editingTask, timelineActions, loadingActions, variant = 'full' }) => {
  if (variant === 'compact') {
    return <CompactTimeline timelineActions={timelineActions} loadingActions={loadingActions} />;
  }
  return <FullTimeline editingTask={editingTask} timelineActions={timelineActions} loadingActions={loadingActions} />;
};

const FullTimeline: React.FC<{
  editingTask: Task;
  timelineActions: TimelineActionItem[];
  loadingActions: boolean;
}> = ({ timelineActions, loadingActions }) => {
  const [filterType, setFilterType] = React.useState<'all' | 'status' | 'file' | 'comment' | 'member'>('all');

  // Count by type for summary and filter tabs
  const statusCount = timelineActions.filter((a) => a.type === 'status' || a.type === 'delivery').length;
  const fileCount = timelineActions.filter((a) => a.type === 'file').length;
  const commentCount = timelineActions.filter((a) => a.type === 'comment').length;
  const memberCount = timelineActions.filter((a) => a.type === 'member').length;

  const filteredActions = React.useMemo(() => {
    if (filterType === 'all') return timelineActions;
    if (filterType === 'status') return timelineActions.filter((a) => a.type === 'status' || a.type === 'delivery');
    if (filterType === 'file') return timelineActions.filter((a) => a.type === 'file');
    if (filterType === 'comment') return timelineActions.filter((a) => a.type === 'comment');
    if (filterType === 'member') return timelineActions.filter((a) => a.type === 'member');
    return timelineActions;
  }, [timelineActions, filterType]);

  const filterOptions = [
    { id: 'all', label: 'Tudo', count: timelineActions.length, icon: Activity },
    { id: 'file', label: 'Arquivos', count: fileCount, icon: Paperclip },
    { id: 'status', label: 'Status & Entregas', count: statusCount, icon: ArrowRight },
    { id: 'comment', label: 'Comentários', count: commentCount, icon: MessageSquare },
    { id: 'member', label: 'Membros', count: memberCount, icon: UserPlus },
  ];

  return (
    <div className="flex flex-col gap-4 text-white min-w-0">
      {/* Summary Cards (Also interactive shortcuts) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button
          type="button"
          onClick={() => setFilterType('all')}
          className={`px-4 py-3 rounded-2xl flex flex-col justify-center text-left transition-all cursor-pointer ${
            filterType === 'all'
              ? 'bg-panel ring-1 ring-brand/60'
              : 'bg-canvas hover:bg-panel'
          }`}
        >
          <span className="text-[11px] font-semibold text-fg-muted uppercase tracking-[0.06em] block mb-1.5">Total</span>
          <span className="text-2xl font-light text-white tabular-nums leading-none">{timelineActions.length}</span>
        </button>

        <button
          type="button"
          onClick={() => setFilterType(filterType === 'file' ? 'all' : 'file')}
          className={`px-4 py-3 rounded-2xl flex flex-col justify-center text-left transition-all cursor-pointer ${
            filterType === 'file'
              ? 'bg-panel ring-1 ring-gold/60'
              : 'bg-canvas hover:bg-panel'
          }`}
        >
          <span className="text-[11px] font-semibold text-gold uppercase tracking-[0.06em] block mb-1.5">Arquivos</span>
          <span className="text-2xl font-light text-white tabular-nums leading-none">{fileCount}</span>
        </button>

        <button
          type="button"
          onClick={() => setFilterType(filterType === 'status' ? 'all' : 'status')}
          className={`px-4 py-3 rounded-2xl flex flex-col justify-center text-left transition-all cursor-pointer ${
            filterType === 'status'
              ? 'bg-panel ring-1 ring-brand/60'
              : 'bg-canvas hover:bg-panel'
          }`}
        >
          <span className="text-[11px] font-semibold text-fg-muted uppercase tracking-[0.06em] block mb-1.5">Status</span>
          <span className="text-2xl font-light text-white tabular-nums leading-none">{statusCount}</span>
        </button>

        <button
          type="button"
          onClick={() => setFilterType(filterType === 'comment' ? 'all' : 'comment')}
          className={`px-4 py-3 rounded-2xl flex flex-col justify-center text-left transition-all cursor-pointer ${
            filterType === 'comment'
              ? 'bg-panel ring-1 ring-brand/60'
              : 'bg-canvas hover:bg-panel'
          }`}
        >
          <span className="text-[11px] font-semibold text-fg-muted uppercase tracking-[0.06em] block mb-1.5">Comentários</span>
          <span className="text-2xl font-light text-white tabular-nums leading-none">{commentCount}</span>
        </button>
      </div>

      {/* Filter Chips Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-1 hide-scrollbar">
        {filterOptions.map((opt) => {
          const Icon = opt.icon;
          const isActive = filterType === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilterType(opt.id as any)}
              className={`flex items-center gap-1.5 px-3.5 py-[7px] rounded-full text-[13px] font-medium transition-colors shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-ink text-on-ink'
                  : 'bg-panel text-fg-muted hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{opt.label}</span>
              <span className={`text-[11px] px-1.5 rounded-full font-semibold tabular-nums ${
                isActive ? 'bg-on-ink/15 text-on-ink' : 'bg-surface text-fg-subtle'
              }`}>
                {opt.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Timeline */}
      <div className="space-y-2">
        <div className="flex items-center justify-between pb-1.5 border-b border-line">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted flex items-center gap-1.5">
            <History className="w-3.5 h-3.5" />
            <span>
              {filterType === 'all'
                ? 'Histórico de Atividade'
                : `Filtrando por: ${filterOptions.find((o) => o.id === filterType)?.label}`}
            </span>
          </h3>
          <div className="flex items-center gap-2">
            <span className="text-xs text-fg-subtle font-medium tabular-nums">
              {filteredActions.length} de {timelineActions.length} ações
            </span>
            {loadingActions && (
              <span className="text-[11px] font-semibold text-fg-muted animate-pulse">Carregando...</span>
            )}
          </div>
        </div>

        {filteredActions.length === 0 ? (
          <div className="py-12 flex flex-col items-center justify-center text-center bg-canvas rounded-2xl">
            <div className="w-12 h-12 rounded-full bg-panel flex items-center justify-center mb-3">
              <History className="w-6 h-6 text-fg-subtle" />
            </div>
            <p className="text-sm font-semibold text-white">Nenhum evento neste filtro</p>
            <p className="text-xs text-fg-muted mt-1 max-w-[240px]">
              {filterType === 'all'
                ? 'A jornada desta tarefa ainda não começou. Todas as ações aparecerão aqui.'
                : 'Não há registros desse tipo no histórico desta demanda.'}
            </p>
            {filterType !== 'all' && (
              <button
                type="button"
                onClick={() => setFilterType('all')}
                className="mt-3 text-xs font-semibold text-brand hover:underline cursor-pointer"
              >
                Ver histórico completo
              </button>
            )}
          </div>
        ) : (
          <div className="relative pl-8 space-y-3 before:absolute before:left-[13px] before:top-3 before:bottom-3 before:w-px before:bg-gradient-to-b before:from-brand/40 before:via-line-strong before:to-transparent">
            {filteredActions.map((act, index) => {
              const cfg = TYPE_CONFIG[act.type] || TYPE_CONFIG.general;
              return (
                <div key={act.id} className="relative group animate-in slide-in-from-bottom-2 fade-in duration-300 fill-mode-both" style={{ animationDelay: `${index * 50}ms` }}>
                  {/* Timeline dot */}
                  <div className={`absolute left-[-22px] top-[9px] w-2.5 h-2.5 rounded-full ${cfg.bg} border ${cfg.border} z-10 ring-[3px] ring-surface`} />

                  <div className="py-2">
                    <div className="flex items-start gap-2.5">
                      {/* Type icon */}
                      <div className={`p-1.5 ${cfg.bg} ${cfg.color} rounded-lg border ${cfg.border} shrink-0 mt-0.5`}>
                        {cfg.icon}
                      </div>

                      <div className="flex-1 min-w-0">
                        {/* User + action */}
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <UserAvatar name={act.user} initials={act.userInitials} avatarUrl={act.avatarUrl} />
                          <span className="text-[13px] font-semibold text-white">{act.user}</span>
                          <span className="text-[13px] text-fg-muted">{act.title}</span>
                        </div>

                        {/* Details */}
                        {act.details && act.type !== 'comment' && (
                          <div className="mt-1.5 inline-flex items-center gap-1 bg-panel px-2.5 py-1 rounded-full">
                            <span className="text-xs text-white font-medium">{act.details}</span>
                          </div>
                        )}
                        {act.details && act.type === 'comment' && (
                          <div className="mt-1.5 bg-panel rounded-2xl px-3.5 py-2.5">
                            <p className="text-[13px] text-white leading-[19px] line-clamp-3">{act.details}</p>
                          </div>
                        )}

                        {/* Timestamp */}
                        <div className="flex items-center gap-1 mt-1.5">
                          <Clock className="w-2.5 h-2.5 text-fg-subtle" />
                          <span
                            className="text-xs text-fg-muted tabular-nums"
                            title={formatAbsoluteDate(act.date)}
                          >
                            {formatRelativeDate(act.date)}
                          </span>
                          <span className="text-fg-subtle text-xs">·</span>
                          <span className="text-xs text-fg-subtle tabular-nums">{formatAbsoluteDate(act.date)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
