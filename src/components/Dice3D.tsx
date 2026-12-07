import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';

interface Dice3DProps {
  values: [number, number];
  rollKey: number;
  isRolling: boolean;
  isDouble?: boolean;
  interactive?: boolean;
}

const FACE_ROTATIONS: Record<number, { x: number; y: number }> = {
  1: { x: 0, y: 0 },
  2: { x: 0, y: 180 },
  3: { x: 0, y: -90 },
  4: { x: 0, y: 90 },
  5: { x: -90, y: 0 },
  6: { x: 90, y: 0 },
};

const PIP_PATTERNS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function SingleDie({ value, spinTurns }: { value: number; spinTurns: number }) {
  const rot = FACE_ROTATIONS[value] ?? FACE_ROTATIONS[1];
  const rx = rot.x + spinTurns * 360;
  const ry = rot.y + spinTurns * 360;

  return (
    <div className="dice-scene">
      <div
        className="dice-cube"
        style={{
          transform: `rotateX(${rx}deg) rotateY(${ry}deg)`,
        }}
      >
        {[1, 2, 3, 4, 5, 6].map((faceNum) => (
          <div key={faceNum} className={`dice-face dice-face-${faceNum}`}>
            {Array.from({ length: 9 }).map((_, idx) => {
              const show = PIP_PATTERNS[faceNum].includes(idx);
              return (
                <div key={idx} className="flex items-center justify-center">
                  {show && (
                    <span
                      className={`dice-pip ${faceNum === 1 || faceNum === 4 ? 'dice-pip-red' : ''}`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

export const Dice3D: React.FC<Dice3DProps> = ({
  values,
  rollKey,
  isRolling,
  isDouble,
  interactive = false,
}) => {
  const [d1, d2] = values;
  const spin1 = useMemo(() => rollKey * 2, [rollKey]);
  const spin2 = useMemo(() => rollKey * 2 + (rollKey > 0 ? 1 : 0), [rollKey]);

  return (
    <div className="flex flex-col items-center gap-2.5 select-none">
      <div
        className={`relative flex items-center gap-5 px-6 py-4 rounded-2xl border backdrop-blur-md transition-all duration-300 ${
          interactive
            ? 'bg-emerald-500/12 border-emerald-400/45 shadow-[0_0_32px_rgba(16,185,129,0.22),inset_0_1px_0_rgba(255,255,255,0.16)] group-hover:bg-emerald-500/18 group-hover:border-emerald-300/70 group-hover:scale-[1.03]'
            : 'bg-slate-900/55 border-white/12 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
        }`}
      >
        <div className="flex flex-col items-center">
          <motion.div
            key={`die1-${rollKey}`}
            animate={
              isRolling
                ? { y: [0, -26, 4, -12, 0], scale: [1, 1.14, 0.95, 1.05, 1] }
                : { y: 0, scale: 1 }
            }
            transition={{ duration: 0.72, ease: 'easeOut' }}
          >
            <SingleDie value={d1} spinTurns={spin1} />
          </motion.div>
          <motion.div
            animate={isRolling ? { scale: [1, 0.55, 1, 0.75, 1], opacity: [0.45, 0.18, 0.45] } : {}}
            transition={{ duration: 0.72 }}
            className="w-10 h-2 mt-2 rounded-full bg-black/55 blur-[3px]"
          />
        </div>

        <div className="flex flex-col items-center">
          <motion.div
            key={`die2-${rollKey}`}
            animate={
              isRolling
                ? { y: [0, -30, 3, -14, 0], scale: [1, 1.16, 0.94, 1.06, 1] }
                : { y: 0, scale: 1 }
            }
            transition={{ duration: 0.78, ease: 'easeOut', delay: 0.04 }}
          >
            <SingleDie value={d2} spinTurns={spin2} />
          </motion.div>
          <motion.div
            animate={isRolling ? { scale: [1, 0.5, 1, 0.7, 1], opacity: [0.45, 0.16, 0.45] } : {}}
            transition={{ duration: 0.78, delay: 0.04 }}
            className="w-10 h-2 mt-2 rounded-full bg-black/55 blur-[3px]"
          />
        </div>
      </div>

      {rollKey > 0 && (
        <motion.div
          key={`sum-${rollKey}`}
          initial={{ opacity: 0, scale: 0.85, y: 4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          className="flex items-center gap-2 text-xs font-bold"
        >
          <span className="px-3 py-1 rounded-full bg-slate-900/90 border border-white/15 text-slate-100 font-mono-num shadow-md">
            Total <strong className="text-amber-300">{d1 + d2}</strong>
          </span>
          {isDouble && (
            <span className="px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-extrabold uppercase tracking-wider shadow-[0_0_16px_rgba(245,158,11,0.5)] flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              Kembar!
            </span>
          )}
        </motion.div>
      )}
    </div>
  );
};
