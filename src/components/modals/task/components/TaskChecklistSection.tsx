import React, { useRef, useState } from 'react';
import { Plus, X, Check } from 'lucide-react';
import { TaskChecklistItem } from '../../../../types';

interface TaskChecklistSectionProps {
  checklists: TaskChecklistItem[];
  onAddChecklistItem: (title: string) => void;
  onToggleChecklistItem: (id: string) => void;
  onDeleteChecklistItem: (id: string) => void;
}

/*
 * Checklist da tarefa (página única): barra de progresso, itens com caixa de marcar
 * e "+ Adicionar item". A contagem "x de y" fica no título da seção (TaskModal).
 */
export const TaskChecklistSection: React.FC<TaskChecklistSectionProps> = ({
  checklists,
  onAddChecklistItem,
  onToggleChecklistItem,
  onDeleteChecklistItem,
}) => {
  const [newItemTitle, setNewItemTitle] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const completedCount = checklists.filter((item) => item.completed).length;
  const totalCount = checklists.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const handleAddNewItem = (e?: React.FormEvent | React.MouseEvent | React.KeyboardEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!newItemTitle.trim()) return;
    onAddChecklistItem(newItemTitle.trim());
    setNewItemTitle('');
    // Continua no campo para emendar o próximo item
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const openAdder = () => {
    setIsAdding(true);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  return (
    <div className="flex flex-col gap-1 min-w-0">
      {/* Progresso */}
      <div
        className="h-1.5 rounded-full bg-line overflow-hidden mb-2"
        role="progressbar"
        aria-label="Progresso do checklist"
        aria-valuenow={progressPercent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full bg-brand-gradient transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Itens */}
      {checklists.map((item) => (
        <div
          key={item.id}
          className="group flex items-center gap-3 rounded-xl px-2.5 py-2 hover:bg-panel transition-colors"
        >
          <button
            aria-label={item.completed ? `Desmarcar "${item.title}"` : `Marcar "${item.title}" como feito`}
            aria-pressed={item.completed}
            type="button"
            onClick={() => onToggleChecklistItem(item.id)}
            className={`w-5 h-5 rounded-md flex items-center justify-center transition-all shrink-0 cursor-pointer ${
              item.completed
                ? 'bg-brand-gradient text-white'
                : 'border-[1.5px] border-line-strong bg-transparent hover:border-brand'
            }`}
          >
            {item.completed && <Check className="w-3.5 h-3.5 stroke-[3]" />}
          </button>
          <span
            onClick={() => onToggleChecklistItem(item.id)}
            className={`flex-1 min-w-0 text-sm cursor-pointer select-none break-words [overflow-wrap:anywhere] ${
              item.completed ? 'line-through text-fg-subtle' : 'text-white'
            }`}
          >
            {item.title}
          </span>

          <button
            aria-label={`Excluir "${item.title}"`}
            type="button"
            onClick={() => onDeleteChecklistItem(item.id)}
            className="w-7 h-7 flex items-center justify-center text-fg-subtle hover:text-danger rounded-md shrink-0 cursor-pointer opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity max-sm:opacity-100"
            title="Excluir item"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}

      {checklists.length === 0 && !isAdding && (
        <p className="px-2.5 py-1.5 text-[13px] text-fg-subtle">Nenhum item no checklist ainda.</p>
      )}

      {/* Novo item */}
      {isAdding ? (
        <div className="flex items-center gap-2 mt-1">
          <input
            ref={inputRef}
            type="text"
            aria-label="Novo item do checklist"
            placeholder="Descreva o item e tecle Enter"
            value={newItemTitle}
            onChange={(e) => setNewItemTitle(e.target.value)}
            onBlur={() => {
              if (!newItemTitle.trim()) setIsAdding(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                e.stopPropagation();
                handleAddNewItem(e);
              } else if (e.key === 'Escape') {
                // Esc só fecha o campo (não fecha a tarefa)
                e.preventDefault();
                e.stopPropagation();
                e.nativeEvent.stopImmediatePropagation();
                setNewItemTitle('');
                setIsAdding(false);
              }
            }}
            className="flex-1 min-w-0 h-10 px-3.5 !bg-canvas !rounded-xl text-sm text-white focus:outline-none"
          />
          <button
            type="button"
            disabled={!newItemTitle.trim()}
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleAddNewItem}
            className="h-10 px-4 shrink-0 rounded-full bg-brand-gradient text-white text-sm font-semibold transition-all hover:opacity-95 active:scale-95 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
          >
            Adicionar
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={openAdder}
          className="self-start mt-1 inline-flex items-center gap-2 px-2.5 py-2 rounded-xl text-sm font-medium text-white hover:bg-panel transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Adicionar item
        </button>
      )}
    </div>
  );
};
