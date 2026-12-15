import React, { useLayoutEffect, useRef, useState } from 'react';
import { TaskRichTextEditor, markdownToHtml } from './TaskRichTextEditor';

export const TaskDescriptionSection: React.FC<{
  description: string;
  onChange: (markdown: string) => void;
  isEditingDescription: boolean;
  setIsEditingDescription: (editing: boolean) => void;
}> = ({
  description,
  onChange,
  isEditingDescription,
  setIsEditingDescription,
}) => {
  // No computador, descrições longas ficam recolhidas (com "Mostrar tudo") para não empurrar o resto da página
  const COLLAPSED_MAX = 360;
  const viewRef = useRef<HTMLDivElement>(null);
  const [isLong, setIsLong] = useState(false);
  const [expanded, setExpanded] = useState(false);
  useLayoutEffect(() => {
    if (isEditingDescription) return;
    const el = viewRef.current;
    if (el) setIsLong(el.scrollHeight > COLLAPSED_MAX + 40);
  }, [description, isEditingDescription]);
  const collapsed = isLong && !expanded;

  const renderFormattedDescription = (text: string = '') => {
    if (!text.trim()) {
      return <span className="text-fg-subtle italic text-sm">Sem descrição informada.</span>;
    }

    const htmlContent = markdownToHtml(text);

    return (
      <div
        className="text-sm leading-[21px] text-fg-muted space-y-1.5 max-w-none break-words whitespace-pre-wrap [overflow-wrap:anywhere] [&_b]:font-semibold [&_strong]:font-semibold [&_strong]:text-white [&_b]:text-white [&_h1]:text-base [&_h1]:font-semibold [&_h1]:text-white [&_h2]:text-sm [&_h2]:font-bold [&_h2]:text-white [&_h3]:text-sm [&_h3]:font-semibold [&_h3]:text-white [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4 [&_li]:my-0.5 [&_a]:text-brand [&_a]:hover:underline [&_a]:cursor-pointer [&_a]:font-semibold"
        dangerouslySetInnerHTML={{ __html: htmlContent }}
      />
    );
  };

  return (
    <div className="flex flex-col gap-2 min-w-0">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-white">Descrição</h3>
        <button
          type="button"
          onClick={() => setIsEditingDescription(!isEditingDescription)}
          className="text-xs font-semibold text-brand hover:underline cursor-pointer"
        >
          {isEditingDescription ? 'Concluir' : 'Editar'}
        </button>
      </div>

      {isEditingDescription ? (
        <TaskRichTextEditor
          value={description}
          onChange={onChange}
          placeholder="Escreva a descrição da tarefa..."
        />
      ) : (
        <div
          onClick={(e) => {
            const target = e.target as HTMLElement;
            if (target.closest('a')) {
              return;
            }
            setIsEditingDescription(true);
          }}
          className="relative cursor-text rounded-2xl border !border-line-strong hover:!border-fg-subtle transition-colors break-words [overflow-wrap:anywhere]"
          title="Clique para editar"
        >
          <div
            ref={viewRef}
            className={`px-4 py-3 ${collapsed ? 'md:max-h-[360px] md:overflow-hidden' : ''}`}
          >
            {renderFormattedDescription(description)}
          </div>
          {isLong && (
            <div
              className={`hidden md:flex justify-center px-4 pb-3 ${
                collapsed ? 'absolute inset-x-0 bottom-0 pt-12 rounded-b-2xl bg-gradient-to-t from-surface via-surface/90 to-transparent' : ''
              }`}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpanded((v) => !v);
                }}
                className="text-xs font-semibold text-brand hover:underline cursor-pointer"
              >
                {collapsed ? 'Mostrar tudo' : 'Mostrar menos'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
