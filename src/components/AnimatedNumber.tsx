import React, { useEffect, useRef, useState } from 'react';
import { formatRupiah } from '../utils/format';

interface AnimatedRupiahProps {
  value: number;
  className?: string;
}

export const AnimatedRupiah: React.FC<AnimatedRupiahProps> = ({ value, className = '' }) => {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);
  const [flash, setFlash] = useState<'up' | 'down' | null>(null);

  useEffect(() => {
    const startVal = prevRef.current;
    const endVal = value;
    if (startVal === endVal) return;

    setFlash(endVal > startVal ? 'up' : 'down');
    const duration = 420;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(startVal + (endVal - startVal) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = endVal;
      }
    };

    rafId = requestAnimationFrame(tick);
    const flashTimer = window.setTimeout(() => setFlash(null), 650);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(flashTimer);
      prevRef.current = endVal;
    };
  }, [value]);

  const flashClass =
    flash === 'up'
      ? 'text-emerald-400 scale-[1.03]'
      : flash === 'down'
        ? 'text-rose-400 scale-[0.98]'
        : '';

  return (
    <span className={`inline-block transition-all duration-200 ${className} ${flashClass}`}>
      {formatRupiah(display)}
    </span>
  );
};
