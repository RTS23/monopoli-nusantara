import React, { useEffect, useRef, useState } from 'react';
import { formatRupiah, formatRupiahShort } from '../utils/format';

interface AnimatedRupiahProps {
  value: number;
  compact?: boolean;
  className?: string;
}

export const AnimatedRupiah: React.FC<AnimatedRupiahProps> = ({
  value,
  compact = false,
  className = '',
}) => {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);
  const [flash, setFlash] = useState<'up' | 'down' | null>(null);

  useEffect(() => {
    const startVal = prevRef.current;
    const endVal = value;
    if (startVal === endVal) return;

    setFlash(endVal > startVal ? 'up' : 'down');
    const duration = 520;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(startVal + (endVal - startVal) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplay(endVal);
        prevRef.current = endVal;
      }
    };

    rafId = requestAnimationFrame(tick);
    const flashTimer = window.setTimeout(() => setFlash(null), 820);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(flashTimer);
      prevRef.current = endVal;
    };
  }, [value]);

  const flashClass =
    flash === 'up'
      ? '!text-[#15803D] scale-[1.07]'
      : flash === 'down'
        ? '!text-[#B91C1C] scale-[0.95]'
        : '';

  return (
    <span className={`inline-block origin-left transition-all duration-200 ${className} ${flashClass}`}>
      {compact ? formatRupiahShort(display) : formatRupiah(display)}
    </span>
  );
};
