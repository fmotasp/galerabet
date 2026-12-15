import React from 'react';
import { Lock } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const NO_PERMISSION_TITLE = 'Sem autorização';
export const NO_PERMISSION_MESSAGE = 'Seu cargo não tem permissão para esta ação.';

/** Aviso de "sem autorização" ao clicar num controle bloqueado. */
export const useNoPermissionToast = () => {
  const { addToast } = useApp();
  return () => addToast(NO_PERMISSION_TITLE, NO_PERMISSION_MESSAGE, 'warning');
};

/** Balão que aparece ao passar o mouse (ou focar) num controle bloqueado. */
export const NoPermissionTip: React.FC<{ align?: 'left' | 'right' | 'center' }> = ({ align = 'center' }) => (
  <span
    role="tooltip"
    className={`pointer-events-none absolute bottom-full z-50 mb-2 whitespace-nowrap rounded-lg bg-popover border !border-line-strong px-2.5 py-1.5 text-[12px] font-medium text-white shadow-[0_8px_24px_rgba(0,0,0,0.4)] opacity-0 translate-y-1 transition-all duration-150 group-hover/restricted:opacity-100 group-hover/restricted:translate-y-0 group-focus-within/restricted:opacity-100 group-focus-within/restricted:translate-y-0 ${
      align === 'left' ? 'left-0' : align === 'right' ? 'right-0' : 'left-1/2 -translate-x-1/2'
    }`}
  >
    <Lock className="mr-1.5 inline h-3 w-3 -mt-0.5 text-fg-muted" aria-hidden />
    Você não tem autorização
  </span>
);

/** Classes do visual bloqueado (cinza, sem cor de destaque). */
export const RESTRICTED_CLS = '!opacity-40 grayscale !cursor-not-allowed';

/**
 * Mostra o controle mesmo quando o cargo não pode usá-lo: fica cinza,
 * o mouse mostra "Você não tem autorização" e o clique só avisa, sem executar.
 * Com `allowed`, devolve o controle intacto.
 */
export const Restricted: React.FC<{
  allowed: boolean;
  children: React.ReactElement<any>;
  align?: 'left' | 'right' | 'center';
  className?: string;
}> = ({ allowed, children, align, className = '' }) => {
  const warn = useNoPermissionToast();
  if (allowed) return children;

  const block = (e: React.SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
    warn();
  };

  return (
    <span className={`group/restricted relative inline-flex ${className}`}>
      {React.cloneElement(children, {
        onClick: block,
        onPointerDown: (e: React.PointerEvent) => e.stopPropagation(),
        'aria-disabled': true,
        title: undefined,
        className: `${children.props.className || ''} ${RESTRICTED_CLS}`,
      })}
      <NoPermissionTip align={align} />
    </span>
  );
};
