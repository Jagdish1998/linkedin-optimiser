import { GRADE_BLURBS } from '../../core/scoring';
import type { Grade } from '../../core/types';
import { cn } from '../../lib/cn';
import { scoreTone } from '../../lib/tone';

export interface ScoreRingProps {
  score: number;
  grade: Grade;
  className?: string;
}

const SIZE = 176;
const STROKE = 12;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * The headline score, as a progress ring.
 *
 * Three accessibility details that are easy to get wrong on an SVG gauge:
 *
 *  1. The ring itself is `aria-hidden`, and the score is announced from the text
 *     beside it. Screen readers make nothing useful of a `<circle>`.
 *  2. That text sits in an `aria-live="polite"` region so the new score is read
 *     out as the user edits, without them having to go looking for it.
 *  3. The sweep is animated with `stroke-dashoffset`, which the global
 *     `prefers-reduced-motion` rule reduces to nothing for users who ask.
 */
export function ScoreRing({ score, grade, className }: ScoreRingProps) {
  const clamped = Math.max(0, Math.min(100, score));
  const tone = scoreTone(clamped);
  const offset = CIRCUMFERENCE * (1 - clamped / 100);

  return (
    <div className={cn('flex flex-col items-center', className)}>
      <div className="relative" style={{ width: SIZE, height: SIZE }}>
        <svg
          aria-hidden="true"
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          // Start the sweep at 12 o'clock instead of 3.
          className="-rotate-90"
        >
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke="var(--ui-sunken)"
            strokeWidth={STROKE}
          />
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke={tone.stroke}
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={offset}
            style={{
              // Transitioning the offset means the ring sweeps to each new score
              // rather than jumping, which makes an improvement legible.
              transition: 'stroke-dashoffset 0.7s var(--ease-out-quint), stroke 0.4s linear',
            }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={cn('text-5xl font-semibold tracking-tight tabular-nums', tone.text)}>
            {clamped}
          </span>
          <span className="text-xs font-medium tracking-wide text-subtle uppercase">
            out of 100
          </span>
        </div>
      </div>

      <div aria-live="polite" className="mt-4 text-center">
        <p className="text-sm font-semibold text-strong">
          Grade {grade} · {clamped}/100
        </p>
        <p className="mt-1 max-w-64 text-sm text-muted">{GRADE_BLURBS[grade]}</p>
      </div>
    </div>
  );
}
