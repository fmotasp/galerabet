import React, { useEffect, useState, useCallback } from 'react';
import { HelpCircle, Trash2 } from 'lucide-react';
import { DialogRequest, registerDialogHost } from '../../lib/dialogs';
import { useFocusTrap } from '../../hooks/useFocusTrap';

/** Renderiza os diálogos de confirmação/aviso/entrada do sistema, um por vez (fila). */
export const DialogHost: React.FC = () => {
  const [queue, setQueue] = useState<DialogRequest[]>([]);
  const current = queue[0] ?? null;
  const [value, setValue] = useState('');
  const trapRef = useFocusTrap<HTMLDivElement>(!!current);

  useEffect(() => {
    registerDialogHost((request) => setQueue((q) => [...q, request]));
    return () => registerDialogHost(null);
  }, []);

  useEffect(() => {
    if (current?.kind === 'prompt') setValue(current.defaultValue ?? '');
  }, [current]);

  const finish = useCallback(
    (result: unknown) => {
      if (!current) return;
      current.resolve(result);
      setQueue((q) => q.slice(1));
    },
    [current]
  );

  const cancel = useCallback(() => {
    if (!current) return;
    finish(current.kind === 'confirm' ? false : current.kind === 'prompt' ? null : undefined);
  }, [current, finish]);

  const confirm = useCallback(() => {
    if (!current) return;
    finish(current.kind === 'confirm' ? true : current.kind === 'prompt' ? value : undefined);
  }, [current, finish, value]);

  useEffect(() => {
    if (!current) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        cancel();
      }
    };
    // capture: o diálogo tem prioridade sobre modais/gavetas que também escutam Esc
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [current, cancel]);

  if (!current) return null;

  const danger = current.tone === 'danger';
  const title = current.title ?? (current.kind === 'confirm' ? (danger ? 'Confirmar exclusão' : 'Confirmar ação') : 'Atenção');

  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="dialog-title" aria-describedby="dialog-message" className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/85 backdrop-blur-xs animate-in fade-in duration-150" onClick={cancel} />
      {/* Figma · Confirmar exclusão: 460 de largura, raio 28, p-7, ícone 52 em cima */}
      <div ref={trapRef} className="relative w-full max-w-[460px] bg-surface rounded-modal p-7 shadow-[0_24px_64px_rgba(0,0,0,0.5)] animate-in zoom-in-95 duration-150">
        <div
          className={`w-[52px] h-[52px] rounded-2xl flex items-center justify-center ${
            danger ? 'bg-danger-soft text-danger' : 'bg-brand-soft text-brand'
          }`}
        >
          {danger ? <Trash2 className="w-[22px] h-[22px]" aria-hidden="true" /> : <HelpCircle className="w-[22px] h-[22px]" aria-hidden="true" />}
        </div>
        <h2 id="dialog-title" className="mt-5 text-lg leading-[26px] font-semibold text-white">{title}</h2>
        <p id="dialog-message" className="mt-3 text-sm leading-[21px] text-fg-muted break-words">{current.message}</p>
        {current.kind === 'prompt' && (
          <input
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') confirm();
            }}
            className="mt-4 w-full px-3.5 py-3 !bg-canvas !border !border-transparent focus:!border-brand rounded-xl text-sm font-medium text-white"
          />
        )}

        <div className="flex gap-3 mt-6">
          {current.kind !== 'alert' && (
            <button
              type="button"
              autoFocus={danger}
              onClick={cancel}
              className="flex-1 px-5 py-3 rounded-[14px] text-sm font-semibold text-white bg-panel hover:bg-line transition-colors cursor-pointer"
            >
              {current.cancelLabel ?? 'Cancelar'}
            </button>
          )}
          <button
            type="button"
            autoFocus={!danger && current.kind !== 'prompt'}
            onClick={confirm}
            // Fundo pelo atributo style: assim o texto continua branco também no tema claro
            style={danger ? { backgroundColor: 'var(--color-danger)' } : undefined}
            className={`flex-1 px-5 py-3 rounded-[14px] text-sm font-semibold text-white hover:brightness-110 transition-all cursor-pointer ${
              danger ? '' : 'bg-brand-gradient'
            }`}
          >
            {current.confirmLabel ?? (current.kind === 'confirm' && danger ? 'Excluir' : 'Confirmar')}
          </button>
        </div>
      </div>
    </div>
  );
};
