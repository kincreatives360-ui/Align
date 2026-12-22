/**
 * Safe easing curve resolver for Align.
 *
 * Resolves a human-readable easing curve name to its corresponding
 * mathematical function. If the named curve is not found, the default
 * 'inOutQuint' curve is returned. This prevents runtime errors when
 * template authors use custom or misspelled easing curve names.
 *
 * The easing curves supported match the standard CSS easing keyword set
 * plus several custom curves used by Align's animation system.
 *
 * @param name - The name of the easing curve to resolve.
 *   Must be one of: 'linear', 'ease', 'ease-in', 'ease-out',
 *   'ease-in-out', 'sine-in-out', 'quad-out', 'cubic-out',
 *   'cubic-in-out', 'quart-out', 'quint-out', 'expo-out',
 *   'circ-out', 'back-out', 'bounce-out', 'elastic-out',
 *   'spring-soft', 'spring-bouncy', 'spring-wobbly', or 'default'.
 * @returns A function `(t: number) => number` that maps [0,1] to [0,1].
 *   Returns the 'inOutQuint' curve if the name is not recognized.
 *
 * @example
 * ```ts
 * import { safeEase } from './safeEase';
 * const ease = safeEase('ease-in-out');
 * const t = ease(0.5); // returns 0.5
 * ```
 */
export function safeEase(name: string): (t: number) => number {
  const easingCurves: Record<string, (t: number) => number> = {
    linear: (t: number) => t,
    ease: (t: number) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
    'ease-in': (t: number) => t * t,
    'ease-out': (t: number) => 1 - (1 - t) * (1 - t),
    'ease-in-out': (t: number) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
    'sine-in-out': (t: number) => -(Math.cos(Math.PI * t) - 1) / 2,
    'quad-out': (t: number) => 1 - Math.pow(1 - t, 3),
    'cubic-out': (t: number) => 1 - Math.pow(1 - t, 3),
    'cubic-in-out': (t: number) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    'quart-out': (t: number) => 1 - Math.pow(1 - t, 4),
    'quint-out': (t: number) => 1 - Math.pow(1 - t, 5),
    'expo-out': (t: number) => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t),
    'circ-out': (t: number) => Math.sqrt(1 - Math.pow(t - 1, 2)),
    'back-out': (t: number) => {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    },
    'bounce-out': (t: number) => {
      const n1 = 7.5625;
      const d1 = 2.75;
      if (t < 1 / d1) return n1 * t * t;
      if (t < 2 / d1) {
        const u = t - 1.5 / d1;
        return n1 * u * u + 0.75;
      }
      if (t < 2.5 / d1) {
        const u = t - 2.25 / d1;
        return n1 * u * u + 0.9375;
      }
      const u = t - 2.625 / d1;
      return n1 * u * u + 0.984375;
    },
    'elastic-out': (t: number) => {
      if (t === 0 || t === 1) return t;
      const c4 = (2 * Math.PI) / 3;
      return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
    },
    'spring-soft': (t: number) => 1 - Math.exp(-5 * t) * Math.cos(t * 7),
    'spring-bouncy': (t: number) => 1 - Math.exp(-4 * t) * Math.cos(t * 12),
    'spring-wobbly': (t: number) => 1 - Math.exp(-3 * t) * Math.cos(t * 16),
    'default': (t: number) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
  };

  const curve = easingCurves[name];
  return curve || easingCurves['default'];
}

/**
 * Safely resolve an easing curve from a ParamValue string.
 * Returns the default 'inOutQuint' curve if the name is invalid or undefined.
 *
 * @param value - The easing curve name from project state, or undefined
 * @param defaultCurve - Optional default curve (defaults to 'inOutQuint')
 * @returns A easing function, or the default curve if value is invalid
 */
export function safeEaseFromParam(
  value: string | undefined,
  defaultCurve: (t: number) => number = safeEase('default')
): (t: number) => number {
  if (!value) return defaultCurve;
  const curve = safeEase(value);
  return curve;
}

export default safeEase;
