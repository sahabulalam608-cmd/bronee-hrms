import { cn } from '@/lib/cn';

/**
 * The BRONNE brand lockup — the mark inside a rotating gradient ring.
 *
 * The glyph itself never turns: it floats gently up and down, while only the
 * hollow gradient ring spins. The same lockup is used on the sign-in hero,
 * the sign-up and password pages and in the portal sidebars, so the brand
 * reads identically everywhere.
 */
export function BrandMark({
  size = 'md',
  done = false,
  legacy = false,
  className,
}: {
  /** `sm` for the portal headers, `md` for the auth lockup, `lg` for the sign-in hero. */
  size?: 'sm' | 'md' | 'lg';
  /** Set once the sign-in succeeds — the ring fades and the mark pops. */
  done?: boolean;
  /** Keeps the old `login-hero` names on the sign-in hero, where the checks look for them. */
  legacy?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'brand-mark',
        `brand-mark--${size}`,
        done && 'brand-mark-done',
        legacy && 'login-hero',
        legacy && done && 'login-hero-done',
        className,
      )}
    >
      <span aria-hidden className={cn('brand-mark-ring', legacy && 'login-hero-ring')} />
      <img
        src="/mark.png"
        alt="BRONNE"
        className={cn('brand-mark-mark', legacy && 'login-hero-mark')}
      />
    </span>
  );
}
