import React, { useEffect, useState } from 'react';
import { ChevronRight, List, Plus, SquareKanban } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useApp } from '../../context/AppContext';

const OPTIONS = [
  {
    key: '1',
    id: 'single',
    title: 'Nova tarefa',
    description: 'Cria uma demanda preenchendo os campos, como sempre.',
    Icon: SquareKanban,
  },
  {
    key: '2',
    id: 'bulk',
    title: 'Tarefas em massa',
    description: 'Cria várias demandas de uma vez a partir de um documento.',
    Icon: List,
  },
] as const;

/** Aparece ao clicar em "Nova tarefa": escolhe entre criar uma tarefa ou importar várias de um documento. */
export const NewTaskChooserModal: React.FC = () => {
  const { isNewTaskChooserOpen, setIsNewTaskChooserOpen, openClassicNewTask, openBulkTasks } = useApp();

  // Opção em destaque (Figma: a primeira já aparece marcada; passar o mouse ou o foco troca)
  const [highlighted, setHighlighted] = useState<(typeof OPTIONS)[number]['id']>('single');

  const choose = (id: (typeof OPTIONS)[number]['id']) => (id === 'single' ? openClassicNewTask() : openBulkTasks());

  // Atalhos 1 e 2 enquanto o seletor está aberto
  useEffect(() => {
    if (!isNewTaskChooserOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const option = OPTIONS.find((o) => o.key === e.key);
      if (option && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        choose(option.id);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isNewTaskChooserOpen]);

  return (
    <Modal
      isOpen={isNewTaskChooserOpen}
      onClose={() => setIsNewTaskChooserOpen(false)}
      title="Criar demandas"
      description="Como você quer criar?"
      icon={<Plus />}
      size="lg"
      className="sm:max-w-[600px]"
    >
      <div className="flex flex-col gap-4">
        {OPTIONS.map(({ key, id, title, description, Icon }) => {
          const active = highlighted === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => choose(id)}
              onMouseEnter={() => setHighlighted(id)}
              onFocus={() => setHighlighted(id)}
              aria-keyshortcuts={key}
              title={`Atalho: ${key}`}
              className={`flex items-center gap-4 w-full text-left p-[18px] rounded-[18px] border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-brand ${
                active ? 'bg-brand-soft border-brand' : 'bg-canvas border-line'
              }`}
            >
              <span
                className={`w-11 h-11 rounded-[14px] flex items-center justify-center shrink-0 transition-colors ${
                  active ? 'bg-brand-gradient text-white' : 'bg-panel text-brand'
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm leading-[21px] font-semibold text-white">{title}</span>
                <span className="block text-[13px] leading-[19px] font-medium text-fg-muted mt-0.5">{description}</span>
              </span>
              <ChevronRight className="w-5 h-5 text-white shrink-0" aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </Modal>
  );
};
