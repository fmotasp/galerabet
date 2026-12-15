import React from 'react';

/*
 * Peças visuais do layout V2 "Brasa Editorial" com a paleta RioSãoPaulo
 * (Figma: RSP · Telas do sistema, modo escuro). Só aparência: nenhuma
 * delas guarda estado de negócio.
 */

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ');

/** Cabeçalho de página: título 24 bold, subtítulo 14 e ações à direita. */
export const PageHeader: React.FC<{
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, actions, className }) => (
  <div className={cx('flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between', className)}>
    <div className="min-w-0">
      <h1 className="text-2xl leading-8 font-bold tracking-[-0.01em] text-white">{title}</h1>
      {subtitle && <p className="mt-1 text-sm leading-[21px] text-fg-muted">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-3 shrink-0">{actions}</div>}
  </div>
);

/** Cartão grande das telas (raio 24, superfície). */
export const Panel: React.FC<React.HTMLAttributes<HTMLDivElement> & { padded?: boolean }> = ({
  className,
  padded = true,
  children,
  ...rest
}) => (
  <div className={cx('rounded-panel bg-surface', padded && 'p-6', className)} {...rest}>
    {children}
  </div>
);

/** Título de cartão (15 semibold) com legenda e ação opcional. */
export const PanelHeader: React.FC<{
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, action, className }) => (
  <div className={cx('flex items-start justify-between gap-3', className)}>
    <div className="min-w-0">
      <h3 className="text-[15px] leading-[22px] font-semibold text-white">{title}</h3>
      {subtitle && <p className="mt-0.5 text-xs leading-[17px] text-fg-muted">{subtitle}</p>}
    </div>
    {action && <div className="shrink-0 flex items-center gap-2">{action}</div>}
  </div>
);

export interface SegmentedOption<T extends string> {
  value: T;
  label: React.ReactNode;
}

/** Seletor em pílula: fundo de superfície, opção ativa invertida (tinta). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
  size = 'md',
  ariaLabel,
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  size?: 'sm' | 'md';
  ariaLabel?: string;
}) {
  return (
    <div role="tablist" aria-label={ariaLabel} className={cx('inline-flex items-center gap-0.5 rounded-full bg-surface p-1', className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cx(
              'rounded-full font-medium transition-colors cursor-pointer whitespace-nowrap',
              size === 'sm' ? 'px-3 py-1 text-xs' : 'px-3.5 py-[7px] text-[13px]',
              active ? 'bg-ink text-on-ink' : 'text-fg-muted hover:text-white'
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Pílula pequena (etiqueta, contador, categoria). */
export const Pill: React.FC<{
  children: React.ReactNode;
  dotColor?: string;
  tone?: 'neutral' | 'brand' | 'ink' | 'danger';
  className?: string;
}> = ({ children, dotColor, tone = 'neutral', className }) => {
  const tones = {
    neutral: 'bg-panel text-white',
    brand: 'bg-brand-soft text-brand',
    ink: 'bg-ink text-on-ink',
    danger: 'bg-danger-soft text-danger',
  } as const;
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium', tones[tone], className)}>
      {dotColor && <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: dotColor }} />}
      {children}
    </span>
  );
};

/** Botão redondo de ícone (36/40) usado no topo e nos modais. */
export const RoundIconButton = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { size?: 36 | 40 }
>(({ className, size = 36, type = 'button', children, ...rest }, ref) => (
  <button
    ref={ref}
    type={type}
    className={cx(
      'inline-flex items-center justify-center rounded-full bg-panel text-white hover:bg-line transition-colors cursor-pointer shrink-0',
      size === 36 ? 'h-9 w-9' : 'h-10 w-10',
      className
    )}
    {...rest}
  >
    {children}
  </button>
));
RoundIconButton.displayName = 'RoundIconButton';

/** Rótulo de seção em caixa alta (11 semibold, espaçado). */
export const SectionLabel: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <span className={cx('block text-[11px] leading-[14px] font-semibold uppercase tracking-[0.06em] text-fg-muted', className)}>
    {children}
  </span>
);

/** Quadrado com degradê da marca e ícone branco (cabeçalho de modal, logos). */
export const BrandIconSquare: React.FC<{ children: React.ReactNode; size?: 32 | 40 | 44; className?: string }> = ({
  children,
  size = 44,
  className,
}) => (
  <div
    className={cx(
      'bg-brand-gradient text-white flex items-center justify-center shrink-0',
      size === 44 ? 'h-11 w-11 rounded-[14px]' : size === 40 ? 'h-10 w-10 rounded-[12px]' : 'h-8 w-8 rounded-[10px]',
      className
    )}
  >
    {children}
  </div>
);
