import React, { useState, useEffect } from 'react';
import { Check, Trash2, Plus, MoreHorizontal, RotateCcw, CheckCircle2, Lightbulb } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { SystemSuggestion } from '../../types';
import { useApp } from '../../context/AppContext';
import { useEmployees } from '../../context/EmployeesContext';
import { Avatar, Button, PageHeader } from '../ui';
import { confirmDialog } from '../../lib/dialogs';
import { usePermissions } from '../../hooks/usePermissions';
import { Restricted } from '../ui/Restricted';

/** "12 dez" a partir da data ISO. */
const formatShortDate = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace(/\./g, '').replace(' de ', ' ');
};

interface RowMenuItem {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
  /** Sem permissão: aparece cinza e avisa ao clicar. */
  allowed?: boolean;
}

/** Menu "..." no fim da linha (Figma). Chama as mesmas ações de antes. */
const RowMenu: React.FC<{ label: string; items: RowMenuItem[] }> = ({ label, items }) => {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  return (
    <div className="relative flex justify-end shrink-0">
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
            className="absolute right-0 top-9 z-40 min-w-[180px] rounded-2xl bg-popover border !border-line-strong p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.45)]"
          >
            {items.map((item) => (
              <Restricted key={item.label} allowed={item.allowed !== false} className="w-full" align="right">
              <button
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
              </Restricted>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export const SuggestionsView: React.FC = () => {
  const { currentUser, addToast } = useApp();
  const { employees } = useEmployees();
  const [suggestions, setSuggestions] = useState<SystemSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [newTitle, setNewTitle] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchSuggestions();
  }, []);

  const fetchSuggestions = async () => {
    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('system_suggestions')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setSuggestions(data || []);
    } catch (err: any) {
      addToast('Erro ao buscar sugestões', err.message, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    
    try {
      setIsSubmitting(true);
      const { data, error } = await supabase
        .from('system_suggestions')
        .insert([{
          title: newTitle.trim(),
          status: 'pending',
          created_by: currentUser?.id
        }])
        .select();

      if (error) throw error;
      
      addToast('Sugestão adicionada com sucesso!', undefined, 'success');
      setNewTitle('');
      if (data) {
        setSuggestions([data[0], ...suggestions]);
      }
    } catch (err: any) {
      addToast('Erro ao adicionar sugestão', err.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggle = async (suggestion: SystemSuggestion) => {
    const newStatus = suggestion.status === 'pending' ? 'completed' : 'pending';
    const completedAt = newStatus === 'completed' ? new Date().toISOString() : null;

    try {
      const { error } = await supabase
        .from('system_suggestions')
        .update({ status: newStatus, completed_at: completedAt })
        .eq('id', suggestion.id);

      if (error) throw error;

      setSuggestions(suggestions.map(s => 
        s.id === suggestion.id 
          ? { ...s, status: newStatus, completed_at: completedAt }
          : s
      ));
      
      if (newStatus === 'completed') {
        addToast('Sugestão marcada como concluída!', undefined, 'success');
      }
    } catch (err: any) {
      addToast('Erro ao atualizar sugestão', err.message, 'error');
    }
  };

  const handleDelete = async (id: string) => {
    if (!await confirmDialog({ message: 'Tem certeza que deseja remover esta sugestão?', tone: 'danger' })) return;
    
    try {
      const { error } = await supabase
        .from('system_suggestions')
        .delete()
        .eq('id', id);

      if (error) throw error;

      setSuggestions(suggestions.filter(s => s.id !== id));
      addToast('Sugestão removida.', undefined, 'success');
    } catch (err: any) {
      addToast('Erro ao remover sugestão', err.message, 'error');
    }
  };

  const pending = suggestions.filter(s => s.status === 'pending');
  const completed = suggestions.filter(s => s.status === 'completed');

  const total = suggestions.length;
  const progressPct = total > 0 ? Math.round((completed.length / total) * 100) : 0;

  const canDelete = usePermissions().can('suggestions', 'delete');

  const renderRow = (suggestion: SystemSuggestion, isLast: boolean) => {
    const creator = employees.find((e) => e.id === suggestion.created_by);
    const done = suggestion.status === 'completed';
    const suggestedAt = formatShortDate(suggestion.created_at);
    return (
      <div
        key={suggestion.id}
        className={`flex items-center gap-4 px-4 py-3.5 ${isLast ? '' : 'border-b !border-line'}`}
      >
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={done ? 'Reabrir sugestão' : 'Marcar como concluída'}
          onClick={() => handleToggle(suggestion)}
          className={`h-5 w-5 shrink-0 rounded-[6px] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-brand ${
            done ? 'bg-brand-gradient text-white' : 'border !border-line-strong hover:!border-brand'
          }`}
        >
          {done && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
        </button>

        <div className="flex-1 min-w-0">
          <p className={`text-sm font-semibold truncate ${done ? 'text-fg-subtle line-through' : 'text-white'}`}>
            {suggestion.title}
          </p>
          {(done || suggestedAt) && (
            <p className="mt-0.5 text-xs text-fg-muted">
              {done ? 'Concluída' : ''}
              {done && suggestedAt ? ' · ' : ''}
              {suggestedAt ? `Sugerida em ${suggestedAt}` : ''}
            </p>
          )}
        </div>

        {creator && (
          <div className="hidden sm:flex items-center gap-2 shrink-0 max-w-[200px]" title={`Sugerido por ${creator.name}`}>
            <Avatar
              src={creator.avatarUrl}
              name={creator.name}
              alt={creator.name}
              size="xs"
              className="[&>div]:bg-brand-gradient [&>div]:border-0 [&>div]:text-[9px]"
            />
            <span className="text-sm text-white truncate">{creator.name}</span>
          </div>
        )}

        <RowMenu
          label={`Ações da sugestão ${suggestion.title}`}
          items={[
            done
              ? { label: 'Reabrir', icon: <RotateCcw />, onClick: () => handleToggle(suggestion) }
              : { label: 'Marcar como concluída', icon: <CheckCircle2 />, onClick: () => handleToggle(suggestion) },
            { label: 'Excluir', icon: <Trash2 />, danger: true, allowed: canDelete, onClick: () => handleDelete(suggestion.id) },
          ]}
        />
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-5 pb-16 animate-in fade-in duration-200">
      <PageHeader
        title="Sugestões de Melhorias"
        subtitle="Checklist de ideias e melhorias sugeridas pela equipe."
      />

      {/* Nova sugestão */}
      <form onSubmit={handleAdd} className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-panel bg-surface p-4">
        <label className="flex-1 min-w-0 h-11 flex items-center rounded-[14px] bg-canvas px-4 border !border-transparent focus-within:!border-brand transition-colors">
          <input
            type="text"
            placeholder="Descreva uma ideia de melhoria para o sistema..."
            aria-label="Nova sugestão"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            disabled={isSubmitting}
            className="bg-transparent flex-1 min-w-0 h-full text-sm text-white placeholder:text-fg-subtle focus:!border-transparent focus:!shadow-none disabled:opacity-50"
          />
        </label>
        <Button
          type="submit"
          variant="primary"
          size="md"
          disabled={!newTitle.trim() || isSubmitting}
          isLoading={isSubmitting}
          leftIcon={<Plus className="w-4 h-4" />}
          className="shrink-0"
        >
          Adicionar
        </Button>
      </form>

      {isLoading ? (
        <div className="flex justify-center p-10">
          <div className="w-6 h-6 border-2 border-brand border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <>
          {/* Contagem + progresso */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[13px] font-medium text-fg-muted">
              Pendentes <span className="text-white tabular-nums">({pending.length})</span>
              <span className="mx-2 text-fg-subtle">·</span>
              Concluídas <span className="text-white tabular-nums">({completed.length})</span>
            </p>
            {total > 0 && (
              <span className="rounded-full bg-surface px-3 py-1.5 text-xs font-medium text-white tabular-nums">
                {completed.length} de {total} concluídas · {progressPct}%
              </span>
            )}
          </div>

          {total === 0 ? (
            <div className="rounded-panel bg-surface p-12 text-center">
              <Lightbulb className="w-10 h-10 text-fg-subtle mx-auto mb-3" />
              <p className="text-sm font-medium text-white">Nenhuma sugestão pendente no momento.</p>
              <p className="mt-1 text-xs text-fg-muted">Descreva uma ideia acima e clique em Adicionar.</p>
            </div>
          ) : (
            <div className="rounded-panel bg-surface p-2">
              {pending.length === 0 && (
                <p className="px-4 py-3.5 text-sm text-fg-muted border-b !border-line">Nenhuma sugestão pendente no momento.</p>
              )}
              {pending.map((s, i) => renderRow(s, i === pending.length - 1 && completed.length === 0))}
              {completed.map((s, i) => renderRow(s, i === completed.length - 1))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
