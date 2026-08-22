import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Raises the shadow. For the score panel, which sits above the form. */
  elevated?: boolean;
}

export function Card({ className, elevated = false, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-card border border-line bg-card',
        elevated ? 'shadow-lifted' : 'shadow-card',
        className
      )}
      {...props}
    />
  );
}

export interface CardHeaderProps {
  title: ReactNode;
  /** One line of context. Skip it rather than padding it out. */
  description?: ReactNode;
  /** Right-aligned slot for a score pip, a count, or an action. */
  aside?: ReactNode;
  /** Heading level, so the page keeps a sane document outline. */
  as?: 'h2' | 'h3' | 'h4';
  id?: string;
  className?: string;
}

export function CardHeader({
  title,
  description,
  aside,
  as: Heading = 'h3',
  id,
  className,
}: CardHeaderProps) {
  return (
    <div className={cn('flex items-start justify-between gap-4', className)}>
      <div className="min-w-0">
        <Heading id={id} className="text-base font-semibold text-strong">
          {title}
        </Heading>
        {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
      </div>
      {aside ? <div className="shrink-0">{aside}</div> : null}
    </div>
  );
}

/** Standard inner padding. Separate so a card can opt out for a flush list. */
export function CardBody({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-5 sm:p-6', className)} {...props} />;
}
