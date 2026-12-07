import React from 'react';
import { motion } from 'framer-motion';
import { Bot, Crown, KeyRound, Lock, MapPin, Skull } from 'lucide-react';
import { BOARD_TILES, COLOR_GROUP_META } from '../engine/boardData';
import { getPlayerNetWorth, getPlayerProperties } from '../engine/rules';
import { GameState } from '../engine/types';
import { formatRupiahShort } from '../utils/format';
import { AnimatedRupiah } from './AnimatedNumber';
import { TokenIcon } from './Icons';

interface PlayerHUDProps {
  state: GameState;
  displayPositions: Record<string, number>;
  localPlayerIds: string[];
  onInspectProperty: (tileId: number) => void;
}

export const PlayerHUD: React.FC<PlayerHUDProps> = ({
  state,
  displayPositions,
  localPlayerIds,
  onInspectProperty,
}) => {
  const currentPlayer = state.players[state.currentPlayerIndex];
  const aliveCount = state.players.filter((p) => !p.bankrupt).length;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between px-1.5">
        <div className="flex items-center gap-2">
          <h2 className="font-display font-bold text-sm text-white tracking-wide">Pemain</h2>
          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-mono-num font-bold text-emerald-300">
            {aliveCount}/{state.players.length}
          </span>
        </div>
        <span className="text-[10px] text-slate-400 font-medium">Klik chip cek sertifikat</span>
      </div>

      {state.players.map((player) => {
        const isCurrent = player.id === currentPlayer.id && !player.bankrupt;
        const isLocal = localPlayerIds.includes(player.id);
        const ownedTileIds = getPlayerProperties(state, player.id);
        const netWorth = getPlayerNetWorth(state, player.id);
        const shownPos = displayPositions[player.id] ?? player.position;
        const currentTile = BOARD_TILES[shownPos];

        return (
          <motion.div
            key={player.id}
            layout
            className={`relative rounded-2xl p-3 border transition-all overflow-hidden ${
              player.bankrupt
                ? 'bg-slate-900/45 border-white/5 opacity-50 grayscale'
                : isCurrent
                  ? 'glass-panel border-amber-400/60 shadow-[0_12px_32px_rgba(0,0,0,0.45),0_0_24px_rgba(245,158,11,0.16)]'
                  : 'glass-panel border-white/10 hover:border-white/20'
            }`}
          >
            {/* Glowing Left Accent Bar for Active Turn */}
            {isCurrent && (
              <div
                className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full"
                style={{
                  backgroundColor: player.color,
                  boxShadow: `0 0 12px ${player.color}`,
                }}
              />
            )}

            <div className="flex items-start gap-2.5">
              {/* Token Medallion */}
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0 border shadow-md ${
                  isCurrent ? 'border-amber-300/80' : 'border-white/25'
                }`}
                style={{
                  background: `radial-gradient(circle at 30% 25%, rgba(255,255,255,0.35) 0%, ${player.color} 45%, #0f172a 135%)`,
                }}
              >
                <TokenIcon tokenId={player.tokenId} className="w-4.5 h-4.5" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-display font-bold text-[13.5px] text-white leading-tight break-words">
                    {player.name}
                  </span>
                  {player.isBot && (
                    <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/35 text-[9px] font-bold uppercase text-emerald-300 inline-flex items-center gap-0.5">
                      <Bot className="w-2.5 h-2.5" />
                      AI
                    </span>
                  )}
                  {isLocal && !player.isBot && (
                    <span className="px-1.5 py-0.5 rounded-md bg-amber-400/18 border border-amber-400/35 text-[9px] font-bold uppercase text-amber-200">
                      Kamu
                    </span>
                  )}
                  {player.inJail && !player.bankrupt && (
                    <span className="px-1.5 py-0.5 rounded-md bg-orange-500/25 border border-orange-400/40 text-[9px] font-bold uppercase text-orange-200 inline-flex items-center gap-0.5">
                      <Lock className="w-2.5 h-2.5" />
                      Penjara
                    </span>
                  )}
                  {player.bankrupt && (
                    <span className="px-1.5 py-0.5 rounded-md bg-rose-500/25 border border-rose-400/40 text-[9px] font-black uppercase text-rose-200 inline-flex items-center gap-0.5">
                      <Skull className="w-2.5 h-2.5" />
                      Bangkrut
                    </span>
                  )}
                </div>

                {/* Animated Cash + Net Worth */}
                <div className="mt-1.5 flex items-baseline justify-between gap-1.5 flex-wrap">
                  <AnimatedRupiah
                    value={player.cash}
                    className={`font-mono-num font-extrabold text-[13px] whitespace-nowrap ${
                      player.bankrupt
                        ? 'text-rose-400'
                        : isCurrent
                          ? 'text-emerald-300'
                          : 'text-amber-300'
                    }`}
                  />
                  <span className="text-[10px] font-mono-num text-slate-400 whitespace-nowrap">
                    Aset {formatRupiahShort(netWorth)}
                  </span>
                </div>

                {/* Live Location */}
                <div className="mt-1 flex items-center gap-1 text-[11px] text-slate-400 truncate">
                  <MapPin className="w-3 h-3 text-emerald-400/80 shrink-0" />
                  <span className="truncate">{currentTile?.name ?? 'MULAI'}</span>
                </div>
              </div>
            </div>

            {/* Owned Properties Mini Chips */}
            {!player.bankrupt && (ownedTileIds.length > 0 || player.jailFreeCards.length > 0) && (
              <div className="mt-2.5 pt-2 border-t border-white/10 flex flex-wrap items-center gap-1">
                {ownedTileIds.map((tileId) => {
                  const tile = BOARD_TILES[tileId];
                  const prop = state.properties[tileId];
                  const bg = tile.group
                    ? COLOR_GROUP_META[tile.group].hex
                    : tile.kind === 'station'
                      ? '#475569'
                      : '#0284c7';
                  return (
                    <button
                      key={tileId}
                      type="button"
                      onClick={() => onInspectProperty(tileId)}
                      title={`${tile.name}${prop?.mortgaged ? ' (Hipotek)' : ''}${
                        prop?.houses
                          ? ` (${prop.houses === 5 ? 'Hotel' : `${prop.houses} Rumah`})`
                          : ''
                      }`}
                      className={`h-4.5 min-w-[18px] px-1 rounded-[5px] text-[9px] font-extrabold text-white border border-white/25 hover:scale-110 transition-transform cursor-pointer flex items-center justify-center shadow-xs ${
                        prop?.mortgaged ? 'opacity-40 line-through' : ''
                      }`}
                      style={{ backgroundColor: bg }}
                    >
                      {prop?.houses === 5 ? (
                        <Crown className="w-2.5 h-2.5 text-amber-200" />
                      ) : prop?.houses ? (
                        prop.houses
                      ) : (
                        ''
                      )}
                    </button>
                  );
                })}
                {player.jailFreeCards.length > 0 && (
                  <span className="ml-auto px-1.5 py-0.5 rounded-md bg-sky-500/25 border border-sky-400/40 text-sky-200 text-[9px] font-bold inline-flex items-center gap-0.5">
                    <KeyRound className="w-2.5 h-2.5" />
                    ×{player.jailFreeCards.length}
                  </span>
                )}
              </div>
            )}
          </motion.div>
        );
      })}
    </div>
  );
};
