import React from 'react';
import { motion } from 'framer-motion';
import { Gift, HelpCircle, Lock, Sparkles } from 'lucide-react';
import { BOARD_TILES } from '../engine/boardData';
import { GameState } from '../engine/types';
import { BoardTile } from './BoardTile';
import { Dice3D } from './Dice3D';
import { TokenIcon } from './Icons';
import { PawnLayer } from './PawnLayer';

interface BoardProps {
  state: GameState;
  displayPositions: Record<string, number>;
  highlightedTileId: number | null;
  hoppingPlayerId: string | null;
  diceRollKey: number;
  isDiceRolling: boolean;
  onSelectTile: (tileId: number) => void;
  onQuickRoll?: () => void;
  canQuickRoll: boolean;
}

export const Board: React.FC<BoardProps> = ({
  state,
  displayPositions,
  highlightedTileId,
  hoppingPlayerId,
  diceRollKey,
  isDiceRolling,
  onSelectTile,
  onQuickRoll,
  canQuickRoll,
}) => {
  const currentPlayer = state.players[state.currentPlayerIndex];
  const currentDisplayPos = displayPositions[currentPlayer.id] ?? currentPlayer.position;
  const diceValues: [number, number] = state.lastDice ?? [3, 4];
  const isDouble = state.lastDice ? state.lastDice[0] === state.lastDice[1] : false;
  const latestLog = state.logs[0];

  return (
    <div className="monopoly-board-shell relative w-full max-w-[min(760px,calc(100vh-24px))] aspect-square mx-auto">
      <div className="relative w-full h-full">
        <div className="monopoly-board-grid w-full h-full">
          {/* 40 Perimeter Tiles */}
          {BOARD_TILES.map((tile) => {
            const ownership = state.properties[tile.id];
            const owner = ownership
              ? state.players.find((p) => p.id === ownership.ownerId)
              : undefined;
            return (
              <BoardTile
                key={tile.id}
                tile={tile}
                ownership={ownership}
                owner={owner}
                isHighlighted={highlightedTileId === tile.id}
                isCurrentLanding={currentDisplayPos === tile.id}
                freeParkingPool={state.freeParkingPool}
                freeParkingJackpot={state.settings.freeParkingJackpot}
                onSelect={onSelectTile}
              />
            );
          })}

          {/* Center Modern Arena (rows 2..10, cols 2..10) */}
          <div
            style={{ gridRow: '2 / 11', gridColumn: '2 / 11' }}
            className="board-center-bg relative flex flex-col items-center justify-between p-3 sm:p-5 overflow-hidden select-none"
          >
            {/* Ambient Spotlight Orbs */}
            <div className="pointer-events-none absolute -top-14 -left-14 w-44 h-44 rounded-full bg-amber-400/12 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-16 -right-14 w-48 h-48 rounded-full bg-emerald-400/14 blur-3xl" />

            {/* Top Row: Stacked Modern Card Decks + Turn Counter */}
            <div className="relative z-10 w-full flex items-start justify-between gap-2">
              {/* Dana Umum Deck */}
              <motion.div
                whileHover={{ y: -3, rotate: -4 }}
                className="relative w-22 sm:w-28 h-13 sm:h-16 rounded-xl bg-gradient-to-br from-amber-400 via-amber-500 to-orange-600 p-[1.5px] shadow-[0_8px_20px_rgba(245,158,11,0.28)] -rotate-5"
              >
                <div className="w-full h-full rounded-[10.5px] bg-gradient-to-br from-amber-400/95 to-orange-500/95 flex flex-col items-center justify-center p-1 text-center text-slate-950">
                  <Gift className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={2.5} />
                  <span className="font-display font-black text-[8px] sm:text-[10px] uppercase tracking-wider mt-0.5 leading-none">
                    Dana Umum
                  </span>
                </div>
              </motion.div>

              {/* Turn Counter Pill */}
              <div className="px-3 py-1 rounded-full bg-slate-950/75 border border-white/15 text-slate-200 text-[10px] sm:text-xs font-semibold backdrop-blur-md shadow-lg flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>Giliran #{state.turnNumber}</span>
              </div>

              {/* Kesempatan Deck */}
              <motion.div
                whileHover={{ y: -3, rotate: 4 }}
                className="relative w-22 sm:w-28 h-13 sm:h-16 rounded-xl bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 p-[1.5px] shadow-[0_8px_20px_rgba(56,189,248,0.28)] rotate-5"
              >
                <div className="w-full h-full rounded-[10.5px] bg-gradient-to-br from-sky-500/95 to-indigo-600/95 flex flex-col items-center justify-center p-1 text-center text-white">
                  <HelpCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={2.5} />
                  <span className="font-display font-black text-[8px] sm:text-[10px] uppercase tracking-wider mt-0.5 leading-none">
                    Kesempatan
                  </span>
                </div>
              </motion.div>
            </div>

            {/* Center Emblem + Interactive 3D Dice Arena */}
            <div className="relative z-10 flex flex-col items-center gap-3 my-auto">
              <div className="text-center">
                <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-400/12 border border-amber-400/30 text-amber-300 text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.25em] mb-1">
                  <Sparkles className="w-2.5 h-2.5" />
                  Edisi Nusantara
                </div>
                <h1 className="font-display font-black text-xl sm:text-3xl md:text-[34px] tracking-tight bg-gradient-to-b from-white via-slate-100 to-emerald-200 bg-clip-text text-transparent drop-shadow-[0_4px_16px_rgba(16,185,129,0.28)] leading-none">
                  MONOPOLI
                </h1>
              </div>

              <div
                onClick={canQuickRoll ? onQuickRoll : undefined}
                className={canQuickRoll ? 'cursor-pointer group' : ''}
                title={canQuickRoll ? 'Klik untuk melempar dadu!' : undefined}
              >
                <Dice3D
                  values={diceValues}
                  rollKey={diceRollKey}
                  isRolling={isDiceRolling}
                  isDouble={isDouble}
                  interactive={canQuickRoll}
                />
                {canQuickRoll && (
                  <p className="text-center text-[10px] sm:text-xs font-semibold text-emerald-300/90 mt-1.5 group-hover:text-amber-300 transition-colors">
                    Klik dadu atau tekan Spasi untuk melempar
                  </p>
                )}
              </div>
            </div>

            {/* Bottom Live Turn & Activity Ticker */}
            <div className="relative z-10 w-full flex flex-col items-center gap-1.5">
              <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-950/80 border border-white/15 shadow-lg backdrop-blur-md max-w-full">
                <span
                  className="w-5 h-5 rounded-full shrink-0 flex items-center justify-center text-white shadow-xs"
                  style={{ backgroundColor: currentPlayer.color }}
                >
                  <TokenIcon tokenId={currentPlayer.tokenId} className="w-3 h-3" />
                </span>
                <span className="text-[11px] sm:text-xs font-bold text-white truncate">
                  Giliran {currentPlayer.name}
                </span>
                {currentPlayer.isBot && (
                  <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-[9px] font-bold text-emerald-300 uppercase">
                    AI
                  </span>
                )}
                {currentPlayer.inJail && (
                  <span className="px-1.5 py-0.5 rounded-md bg-orange-500/25 border border-orange-400/50 text-[9px] font-bold text-orange-300 uppercase flex items-center gap-0.5">
                    <Lock className="w-2.5 h-2.5" />
                    {currentPlayer.jailTurns}/3
                  </span>
                )}
              </div>

              {latestLog && (
                <div className="hidden sm:block max-w-[92%] truncate text-[10.5px] text-slate-300/80 bg-slate-950/45 px-3 py-0.5 rounded-full border border-white/5">
                  {latestLog.text}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Smooth Hopping Pawn Layer */}
        <PawnLayer
          players={state.players}
          displayPositions={displayPositions}
          currentPlayerId={currentPlayer.id}
          hoppingPlayerId={hoppingPlayerId}
        />
      </div>
    </div>
  );
};
