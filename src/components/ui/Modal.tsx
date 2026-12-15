import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { useFocusTrap } from '../../hooks/useFocusTrap';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: ModalSize;
  className?: string;
  closeOnBackdropClick?: boolean;
  closeOnEscape?: boolean;
}

const sizeStyles: Record<ModalSize, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-xl',
  xl: 'max-w-2xl',
  '2xl': 'max-w-3xl',
  full: 'max-w-5xl',
};

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  icon,
  children,
  footer,
  size = 'lg',
  className = '',
  closeOnBackdropClick = true,
  closeOnEscape = true,
}) => {
  useEffect(() => {
    if (!isOpen || !closeOnEscape) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeOnEscape, onClose]);

  const trapRef = useFocusTrap<HTMLDivElement>(isOpen);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={typeof title === 'string' ? title : undefined}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-in fade-in duration-150"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/85 backdrop-blur-xs transition-opacity"
        onClick={closeOnBackdropClick ? onClose : undefined}
      />

      {/* Modal (Figma V2 · RSP: raio 28, cabeçalho com ícone em degradê, rodapé em superfície 2) */}
      <div
        ref={trapRef}
        onClick={(e) => e.stopPropagation()}
        className={`relative bg-surface rounded-modal shadow-[0_24px_64px_rgba(0,0,0,0.5)] w-full z-10 animate-in zoom-in-95 duration-150 max-h-[90vh] flex flex-col overflow-hidden ${sizeStyles[size]} ${className}`}
      >
        {/* Header */}
        {(title || icon) && (
          <div className="flex items-center gap-3.5 px-6 py-[22px] border-b border-line shrink-0">
            {icon && (
              <div className="w-11 h-11 rounded-[14px] bg-brand-gradient text-white flex items-center justify-center shrink-0 [&_svg]:w-5 [&_svg]:h-5">
                {icon}
              </div>
            )}
            <div className="min-w-0 flex-1">
              {title && (
                <h2 className="text-[15px] leading-[22px] font-semibold text-white">
                  {title}
                </h2>
              )}
              {description && (
                <p className="text-[13px] leading-[19px] font-medium text-fg-muted mt-0.5">{description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="h-9 w-9 shrink-0 inline-flex items-center justify-center rounded-full bg-panel text-white hover:bg-line transition-colors cursor-pointer"
              aria-label="Fechar modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Body */}
        <div className="overflow-y-auto flex-1 p-6">{children}</div>

        {/* Footer */}
        {footer && (
          <div className="flex items-center justify-between gap-3 px-6 py-4 bg-panel shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
