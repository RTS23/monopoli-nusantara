import React from 'react';
import { motion } from 'framer-motion';
import { getTileGridPosition, TOKENS } from '../engine/boardData';
import { PlayerState } from '../engine/types';
import { TokenIcon } from './Icons';

interface PawnLayerProps {
  players: PlayerState[];
  displayPositions: Record<string, number>;
  currentPlayerId: string;
  hoppingPlayerId: string | null;
}

const TOTAL_UNITS = 1.55 + 9 + 1.55; // 12.1

function gridIndexToPercent(index1Based: number): number {
  if (index1Based === 1) return (1.55 / 2 / TOTAL_UNITS) * 100;
  if (index1Based === 11) return ((1.55 + 9 + 1.55 / 2) / TOTAL_UNITS) * 100;
  return ((1.55 + (index1Based - 2) + 0.5) / TOTAL_UNITS) * 100;
}

function getPawnCoords(tileId: number, inJail: boolean): { x: number; y: number } {
  if (tileId === 10) {
    if (inJail) {
      return { x: 8.2, y: 91.6 };
    }
    return { x: 3.0, y: 96.6 };
  }
  const { row, col } = getTileGridPosition(tileId);
  return {
    x: gridIndexToPercent(col),
    y: gridIndexToPercent(row),
  };
}

const CLUSTER_OFFSETS = [
  { dx: -1.35, dy: -1.2 },
  { dx: 1.35, dy: -1.2 },
  { dx: -1.35, dy: 1.2 },
  { dx: 1.35, dy: 1.2 },
];

export const PawnLayer: React.FC<PawnLayerProps> = ({
  players,
  displayPositions,
  currentPlayerId,
  hoppingPlayerId,
}) => {
  const activePlayers = players.filter((p) => !p.bankrupt);

  const groups = new Map<string, PlayerState[]>();
  for (const p of activePlayers) {
    const pos = displayPositions[p.id] ?? p.position;
    const key = `${pos}-${pos === 10 ? (p.inJail ? 'jail' : 'visit') : 'tile'}`;
    const list = groups.get(key) ?? [];
    list.push(p);
    groups.set(key, list);
  }

  return (
    <div className="absolute inset-0 pointer-events-none z-20 overflow-hidden">
      {activePlayers.map((player) => {
        const pos = displayPositions[player.id] ?? player.position;
        const base = getPawnCoords(pos, player.inJail);
        const key = `${pos}-${pos === 10 ? (player.inJail ? 'jail' : 'visit') : 'tile'}`;
        const siblings = groups.get(key) ?? [player];
        const slotIdx = siblings.findIndex((s) => s.id === player.id);
        const offset =
          siblings.length > 1 ? CLUSTER_OFFSETS[slotIdx % CLUSTER_OFFSETS.length] : { dx: 0, dy: 0 };

        const token = TOKENS.find((t) => t.id === player.tokenId) ?? TOKENS[0];
        const isCurrent = player.id === currentPlayerId;
        const isHopping = player.id === hoppingPlayerId;

        return (
          <motion.div
            key={player.id}
            animate={{
              left: `${base.x + offset.dx}%`,
              top: `${base.y + offset.dy}%`,
            }}
            transition={{
              type: 'spring',
              stiffness: 350,
              damping: 26,
              mass: 0.7,
            }}
            style={{
              position: 'absolute',
              transform: 'translate(-50%, -50%)',
              zIndex: isCurrent ? 30 : 22,
            }}
            className="flex items-center justify-center"
          >
            {/* Active pulsing neon halo */}
            {isCurrent && (
              <motion.span
                animate={{ scale: [1, 1.55, 1], opacity: [0.65, 0, 0.65] }}
                transition={{ duration: 1.7, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute w-7 h-7 rounded-full"
                style={{ backgroundColor: player.color }}
              />
            )}

            {/* 3D Glossy Medallion Pawn */}
            <motion.div
              animate={
                isHopping
                  ? { y: [0, -16, 0], scale: [1, 1.26, 0.92, 1] }
                  : isCurrent
                    ? { y: [0, -3, 0] }
                    : { y: 0, scale: 1 }
              }
              transition={
                isHopping
                  ? { duration: 0.22, ease: 'easeOut' }
                  : isCurrent
                    ? { duration: 1.8, repeat: Infinity, ease: 'easeInOut' }
                    : { duration: 0.2 }
              }
              className={`relative w-5.5 h-5.5 sm:w-7 sm:h-7 rounded-full flex items-center justify-center border-2 text-white ${
                isCurrent ? 'border-amber-300' : 'border-white/95'
              }`}
              style={{
                background: `radial-gradient(circle at 30% 25%, rgba(255,255,255,0.42) 0%, ${player.color} 42%, #0f172a 130%)`,
                boxShadow: isCurrent
                  ? `0 6px 14px rgba(0,0,0,0.55), 0 0 14px ${player.color}BB`
                  : '0 4px 10px rgba(0,0,0,0.48)',
              }}
              title={`${player.name} (${token.name})`}
            >
              <TokenIcon tokenId={player.tokenId} className="w-3 h-3 sm:w-3.5 sm:h-3.5 drop-shadow-xs" />
            </motion.div>
          </motion.div>
        );
      })}
    </div>
  );
};
