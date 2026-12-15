import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'outline' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-brand-gradient hover:brightness-110 text-white font-semibold active:scale-98 border border-transparent',
  secondary:
    'bg-surface hover:bg-line text-white border border-line-strong hover:border-line-hover font-semibold active:scale-98',
  danger:
    'bg-danger-soft hover:brightness-125 text-danger font-semibold border border-transparent active:scale-98',
  outline:
    'bg-transparent hover:bg-field text-slate-300 hover:text-white border border-line hover:border-slate-500 font-medium active:scale-98',
  ghost:
    'bg-transparent hover:bg-field text-slate-400 hover:text-white font-medium border border-transparent',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'px-3.5 py-1.5 text-[13px] rounded-full gap-1.5',
  md: 'px-[18px] py-2.5 text-sm rounded-full gap-2',
  lg: 'px-6 py-3 text-[15px] rounded-[14px] font-semibold gap-2.5',
  icon: 'p-2 rounded-full aspect-square flex items-center justify-center',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      className = '',
      variant = 'primary',
      size = 'md',
      isLoading = false,
      disabled = false,
      leftIcon,
      rightIcon,
      type = 'button',
      ...props
    },
    ref
  ) => {
    const baseClasses =
      'inline-flex items-center justify-center font-sans transition-all cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none';

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        aria-busy={isLoading}
        className={`${baseClasses} ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
        {...props}
      >
        {isLoading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            {size !== 'icon' && children}
          </>
        ) : (
          <>
            {leftIcon && <span className="shrink-0">{leftIcon}</span>}
            {children}
            {rightIcon && <span className="shrink-0">{rightIcon}</span>}
          </>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';
