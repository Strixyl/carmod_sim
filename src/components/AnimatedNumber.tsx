import { useEffect, useRef, useState } from 'react';

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  durationMs?: number;
  delayMs?: number;
}

/**
 * Counts up smoothly from 0 on initial mount and interpolates smoothly
 * whenever the target value changes (e.g., when switching trims).
 */
export function AnimatedNumber({
  value,
  decimals = 0,
  durationMs = 1200,
  delayMs = 0,
}: AnimatedNumberProps) {
  const [displayValue, setDisplayValue] = useState(0);
  const currentRef = useRef(0);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      currentRef.current = value;
      setDisplayValue(value);
      hasMountedRef.current = true;
      return;
    }

    const from = hasMountedRef.current ? currentRef.current : 0;
    const effectiveDuration = hasMountedRef.current ? 580 : durationMs;
    const effectiveDelay = hasMountedRef.current ? 0 : delayMs;
    hasMountedRef.current = true;

    let rafId = 0;
    let startTime = 0;

    const timerId = window.setTimeout(() => {
      const tick = (now: number) => {
        if (!startTime) startTime = now;
        const progress = Math.min(1, (now - startTime) / effectiveDuration);
        // Smooth cubic ease-out
        const eased = 1 - Math.pow(1 - progress, 3);
        const next = from + (value - from) * eased;
        currentRef.current = next;
        setDisplayValue(next);
        if (progress < 1) {
          rafId = requestAnimationFrame(tick);
        } else {
          currentRef.current = value;
          setDisplayValue(value);
        }
      };
      rafId = requestAnimationFrame(tick);
    }, effectiveDelay);

    return () => {
      window.clearTimeout(timerId);
      cancelAnimationFrame(rafId);
    };
  }, [value, durationMs, delayMs]);

  return <>{displayValue.toFixed(decimals)}</>;
}
