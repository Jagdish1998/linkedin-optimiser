import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  /** Shown under the label on wider screens. Keep it to a few words. */
  description?: string;
}

export interface SegmentedProps<T extends string> {
  /** Required: the group needs a name for screen readers. */
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/**
 * A segmented control that is a real radio group.
 *
 * This replaces a row of bare `<button>`s, which is what the first version of
 * this app shipped: buttons have no selected state in the accessibility tree, so
 * a screen-reader user could hear all four audience options and no indication of
 * which one was active.
 *
 * What that costs is roughly forty lines of keyboard handling, because
 * `role="radio"` comes with an expected interaction contract:
 *
 *  - **Roving tabindex.** The group is one tab stop, not four. Only the selected
 *    option is tabbable; the arrow keys move within it.
 *  - **Arrow keys select as they move**, which is the standard behaviour for a
 *    radio group and is why Home/End are wired up too.
 *  - **Wrapping**, so Right on the last option returns to the first.
 */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: SegmentedProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const move = (from: number, delta: number) => {
    const count = options.length;
    if (count === 0) return;
    // `+ count` keeps the modulo positive when delta is -1 at index 0.
    const next = (from + delta + count) % count;
    const option = options[next];
    if (!option) return;
    onChange(option.value);
    refs.current[next]?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        event.preventDefault();
        move(index, 1);
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        event.preventDefault();
        move(index, -1);
        break;
      case 'Home':
        event.preventDefault();
        move(0, 0);
        break;
      case 'End':
        event.preventDefault();
        move(options.length - 1, 0);
        break;
      default:
        break;
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        'grid gap-1 rounded-field border border-line bg-sunken p-1',
        'grid-cols-2 sm:grid-cols-4',
        className
      )}
    >
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            ref={(node) => {
              refs.current[index] = node;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            // Roving tabindex: the whole group is a single tab stop.
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={cn(
              'rounded-[0.5rem] px-3 py-2 text-center transition-colors duration-150',
              selected
                ? 'bg-card text-strong shadow-card'
                : 'text-muted hover:bg-card/60 hover:text-strong'
            )}
          >
            <span className="block text-sm font-medium">{option.label}</span>
            {option.description ? (
              <span
                className={cn(
                  'mt-0.5 hidden text-xs leading-tight sm:block',
                  selected ? 'text-muted' : 'text-subtle'
                )}
              >
                {option.description}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
