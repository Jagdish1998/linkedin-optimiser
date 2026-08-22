import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-brand-600 text-white hover:bg-brand-700 active:bg-brand-800 dark:bg-brand-500 dark:hover:bg-brand-400 dark:hover:text-brand-950',
  secondary: 'border border-line bg-card text-strong hover:bg-sunken',
  ghost: 'text-muted hover:bg-sunken hover:text-strong',
  danger:
    'border border-critical-200 bg-critical-50 text-critical-700 hover:bg-critical-100 dark:border-critical-700 dark:bg-critical-950 dark:text-critical-100 dark:hover:bg-critical-700/40',
};

const SIZES: Record<Size, string> = {
  sm: 'h-8 gap-1.5 px-3 text-sm',
  md: 'h-10 gap-2 px-4 text-sm',
  lg: 'h-12 gap-2.5 px-6 text-base',
};

const BASE = cn(
  'inline-flex shrink-0 items-center justify-center rounded-field font-medium no-underline',
  'transition-[background-color,color,box-shadow,transform] duration-150',
  'active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50'
);

/** Decorative icon slot: hidden from the a11y tree, since the label carries it. */
function Icon({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden="true" className="grid shrink-0 place-items-center [&>svg]:size-4">
      {children}
    </span>
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
}

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  icon,
  children,
  // Defaulting to `button` rather than `submit`: an icon button inside the
  // profile form must not submit it by accident.
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button type={type} className={cn(BASE, VARIANTS[variant], SIZES[size], className)} {...props}>
      {icon ? <Icon>{icon}</Icon> : null}
      {children}
    </button>
  );
}

export interface ButtonLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
}

/**
 * A link that looks like a button. A separate component rather than an `as` prop
 * so the anchor keeps its own semantics — middle-click, open-in-new-tab, and the
 * correct screen-reader role all keep working.
 */
export function ButtonLink({
  className,
  variant = 'secondary',
  size = 'md',
  icon,
  children,
  ...props
}: ButtonLinkProps) {
  return (
    <a className={cn(BASE, VARIANTS[variant], SIZES[size], className)} {...props}>
      {icon ? <Icon>{icon}</Icon> : null}
      {children}
    </a>
  );
}
