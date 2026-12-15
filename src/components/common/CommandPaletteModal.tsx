import React, { useState, useEffect, useRef } from 'react';
import { Search, AlertCircle, Plus, Filter, X, ArrowUpRight, SquareKanban } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Task } from '../../types';

export const CommandPaletteModal: React.FC = () => {
  const {
    isSearchModalOpen,
    setIsSearchModalOpen,
    tasks,
    setEditingTask,
    setIsNewTaskModalOpen,
    setActiveFilter,
    setActiveTab,
    spineStatuses,
  } = useApp();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Global shortcut Cmd+K or Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchModalOpen(!isSearchModalOpen);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSearchModalOpen, setIsSearchModalOpen]);

  // Focus input on open
  useEffect(() => {
    if (isSearchModalOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isSearchModalOpen]);

  if (!isSearchModalOpen) return null;

  // Filter items
  const cleanQuery = query.toLowerCase().trim();

  const quickActions = [
    {
      id: 'action-new-task',
      title: 'Criar Nova Tarefa',
      subtitle: 'Adicionar tarefa ao quadro',
      icon: Plus,
      color: 'text-white',
      onSelect: () => {
        setIsSearchModalOpen(false);
        setActiveTab('tasks');
        setEditingTask(null);
        setIsNewTaskModalOpen(true);
      },
    },
    {
      id: 'action-filter-mine',
      title: 'Ver Minhas Tarefas',
      subtitle: 'Filtrar cartões atribuídos a você',
      icon: Filter,
      color: 'text-brand',
      onSelect: () => {
        setIsSearchModalOpen(false);
        setActiveTab('tasks');
        setActiveFilter('mine');
      },
    },
    {
      id: 'action-filter-alerts',
      title: 'Ver Tarefas com Alerta',
      subtitle: 'Prazos a vencer em menos de 2 dias ou atrasados',
      icon: AlertCircle,
      color: 'text-danger',
      onSelect: () => {
        setIsSearchModalOpen(false);
        setActiveTab('tasks');
        setActiveFilter('flagged');
      },
    },
  ].filter(
    (a) =>
      a.title.toLowerCase().includes(cleanQuery) ||
      a.subtitle.toLowerCase().includes(cleanQuery)
  );

  const matchedTasks = tasks
    .filter(
      (t) =>
        t.title.toLowerCase().includes(cleanQuery) ||
        (t.description && t.description.toLowerCase().includes(cleanQuery)) ||
        (t.assigneeName && t.assigneeName.toLowerCase().includes(cleanQuery)) ||
        (t.projectName && t.projectName.toLowerCase().includes(cleanQuery)) ||
        (t.category && t.category.toLowerCase().includes(cleanQuery))
    )
    .slice(0, 8);

  // Consolidated results list (Only Actions & Tasks)
  const allResults: Array<{ type: 'action' | 'task'; item: any }> = [
    ...quickActions.map((item) => ({ type: 'action' as const, item })),
    ...matchedTasks.map((item) => ({ type: 'task' as const, item })),
  ];

  const handleSelect = (result: (typeof allResults)[0]) => {
    if (!result) return;
    setIsSearchModalOpen(false);

    if (result.type === 'task') {
      setActiveTab('tasks');
      setEditingTask(result.item as Task);
    } else if (result.type === 'action') {
      result.item.onSelect();
    }
  };

  const handleKeyDownModal = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, allResults.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + allResults.length) % Math.max(1, allResults.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (allResults[selectedIndex]) {
        handleSelect(allResults[selectedIndex]);
      }
    } else if (e.key === 'Escape') {
      setIsSearchModalOpen(false);
    }
  };

  const groupLabelCls = 'px-3 pt-3 pb-2 text-[11px] leading-4 font-semibold uppercase tracking-[0.06em] text-fg-muted';
  const keyCls = 'text-[11px] leading-4 font-semibold text-fg-muted bg-panel border border-line rounded-md px-1.5 py-0.5';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Paleta de Comandos e Busca Rápida"
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-32 px-4 animate-in fade-in duration-150"
      onClick={() => setIsSearchModalOpen(false)}
    >
      <div className="fixed inset-0 bg-black/85 backdrop-blur-xs" aria-hidden="true" />
      {/* Figma · Busca rápida: 680 de largura, raio 28, perto do topo */}
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDownModal}
        className="relative w-full max-w-[680px] bg-surface rounded-modal shadow-[0_24px_64px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col max-h-[80vh] animate-in zoom-in-95 duration-150"
      >
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 px-5 py-[18px] border-b border-line shrink-0">
          <Search className="w-5 h-5 text-brand shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            aria-label="Buscar tarefas ou ações"
            placeholder="Buscar tarefas ou ações (Cmd + K)..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            className="flex-1 min-w-0 py-0.5 !bg-transparent !border-0 !rounded-none focus:!shadow-none text-[15px] leading-[22px] font-semibold text-white placeholder:font-medium focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="w-7 h-7 shrink-0 inline-flex items-center justify-center rounded-full text-fg-muted hover:text-white hover:bg-panel transition-colors cursor-pointer"
              aria-label="Limpar busca"
              title="Limpar busca"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsSearchModalOpen(false)}
            aria-label="Fechar busca"
            title="Fechar (Esc)"
            className={`${keyCls} shrink-0 cursor-pointer hover:text-white`}
          >
            ESC
          </button>
        </div>

        {/* Results Body */}
        <div className="overflow-y-auto px-2.5 pb-2.5">
          {allResults.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Search className="w-8 h-8 mx-auto text-fg-subtle stroke-1" aria-hidden="true" />
              <p className="text-sm font-semibold text-white">Nenhum resultado encontrado</p>
              <p className="text-xs text-fg-muted">Tente buscar por título da tarefa, membro ou cliente.</p>
            </div>
          ) : (
            <>
              {/* Quick Actions */}
              {quickActions.length > 0 && (
                <div>
                  <div className={groupLabelCls}>Ações</div>
                  {quickActions.map((action) => {
                    const globalIdx = allResults.findIndex((r) => r.item === action);
                    const isSelected = globalIdx === selectedIndex;

                    return (
                      <div
                        key={action.id}
                        onClick={() => handleSelect({ type: 'action', item: action })}
                        onMouseEnter={() => setSelectedIndex(globalIdx)}
                        className={`flex items-center gap-3 rounded-xl px-3 py-2.5 cursor-pointer transition-colors ${
                          isSelected ? 'bg-panel' : ''
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            isSelected ? 'bg-surface' : 'bg-panel'
                          } ${action.color}`}
                        >
                          <action.icon className="w-[18px] h-[18px]" aria-hidden="true" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm leading-[21px] font-medium text-white truncate">{action.title}</div>
                          <div className="text-xs leading-[17px] text-fg-muted truncate">{action.subtitle}</div>
                        </div>
                        {isSelected && <ArrowUpRight className="w-[18px] h-[18px] text-white shrink-0" aria-hidden="true" />}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Tasks */}
              {matchedTasks.length > 0 && (
                <div>
                  <div className={groupLabelCls}>Tarefas ({matchedTasks.length})</div>
                  {matchedTasks.map((t) => {
                    const globalIdx = allResults.findIndex((r) => r.item === t);
                    const isSelected = globalIdx === selectedIndex;

                    const customStatus = spineStatuses?.find((s) => s.id === t.status);
                    const statusLabel = customStatus
                      ? customStatus.label
                      : t.status === 'done'
                      ? 'Concluído'
                      : t.status === 'in_progress'
                      ? 'Em Progresso'
                      : t.status === 'in_review'
                      ? 'Em Aprovação'
                      : t.status === 'overdue'
                      ? 'Atrasada'
                      : 'Backlog';
                    const statusDot = customStatus?.dotColor || 'var(--color-fg-subtle)';

                    return (
                      <div
                        key={t.id}
                        onClick={() => handleSelect({ type: 'task', item: t })}
                        onMouseEnter={() => setSelectedIndex(globalIdx)}
                        className={`flex items-center gap-3 rounded-xl px-3 py-2.5 cursor-pointer transition-colors ${
                          isSelected ? 'bg-panel' : ''
                        }`}
                      >
                        <SquareKanban
                          className={`w-5 h-5 shrink-0 ${isSelected ? 'text-brand' : 'text-fg-muted'}`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm leading-[21px] font-semibold text-white truncate">{t.title}</div>
                          <div className="text-xs leading-[17px] text-fg-muted truncate">
                            {t.projectName || 'Geral'} {t.assigneeName ? `· ${t.assigneeName}` : ''}
                          </div>
                        </div>

                        {/* Etiqueta de status: fundo levemente tingido pela cor da coluna; text-ink fica legível nos dois temas */}
                        <span
                          className="shrink-0 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs leading-4 font-medium text-ink"
                          style={{ backgroundColor: `color-mix(in srgb, ${statusDot} 22%, transparent)` }}
                        >
                          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: statusDot }} aria-hidden="true" />
                          {statusLabel}
                        </span>
                        {isSelected && <ArrowUpRight className="w-[18px] h-[18px] text-white shrink-0" aria-hidden="true" />}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Footer Bar */}
        <div className="px-5 py-3.5 bg-panel shrink-0 flex items-center gap-4 text-xs leading-[17px] text-fg-muted">
          <span>↑↓ navegar</span>
          <span>↵ abrir</span>
          <span>esc fechar</span>
        </div>
      </div>
    </div>
  );
};
