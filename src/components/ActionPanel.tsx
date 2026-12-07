import React from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeftRight,
  Bot,
  Building2,
  Dices,
  Gavel,
  Globe,
  KeyRound,
  LogOut,
  ScrollText,
  ShieldAlert,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BOARD_TILES, JAIL_BAIL_AMOUNT } from '../engine/boardData';
import { getPlayerProperties } from '../engine/rules';
import { GameAction, GameState } from '../engine/types';
import { formatRupiah } from '../utils/format';

interface ActionPanelProps {
  state: GameState;
  canControlCurrent: boolean;
  isAnimating: boolean;
  muted: boolean;
  onlineRoomCode?: string;
  onDispatch: (action: GameAction) => void;
  onOpenPropertyManager: () => void;
  onOpenTrade: () => void;
  onOpenRules: () => void;
  onToggleMute: () => void;
  onExitToLobby: () => void;
}

export const ActionPanel: React.FC<ActionPanelProps> = ({
  state,
  canControlCurrent,
  isAnimating,
  muted,
  onlineRoomCode,
  onDispatch,
  onOpenPropertyManager,
  onOpenTrade,
  onOpenRules,
  onToggleMute,
  onExitToLobby,
}) => {
  const current = state.players[state.currentPlayerIndex];
  const currentTile = BOARD_TILES[current.position];
  const ownedCount = getPlayerProperties(state, current.id).length;
  const canManageOrTrade =
    canControlCurrent &&
    !isAnimating &&
    !current.isBot &&
    (state.phase === 'WAITING_ROLL' || state.phase === 'TURN_END');

  const logDotColor = (type: GameState['logs'][number]['type']) => {
    switch (type) {
      case 'money':
        return 'bg-emerald-400';
      case 'property':
        return 'bg-amber-400';
      case 'card':
        return 'bg-sky-400';
      case 'jail':
      case 'alert':
        return 'bg-rose-400';
      case 'auction':
        return 'bg-violet-400';
      case 'trade':
        return 'bg-teal-400';
      default:
        return 'bg-slate-400';
    }
  };

  return (
    <div className="flex flex-col gap-3 h-full">
      {/* Top Glass Utility Bar */}
      <div className="glass-panel rounded-2xl px-3 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {onlineRoomCode ? (
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/18 border border-emerald-400/40 text-emerald-300 text-xs font-mono-num font-bold truncate inline-flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 shrink-0" />
              {onlineRoomCode}
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-lg bg-white/6 border border-white/10 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              Mode Lokal
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenRules}
            title="Panduan Aturan Monopoli"
            className="p-2 rounded-xl bg-white/6 hover:bg-white/14 border border-white/10 text-slate-200 transition-colors cursor-pointer"
          >
            <ScrollText className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? 'Nyalakan Suara' : 'Matikan Suara'}
            className="p-2 rounded-xl bg-white/6 hover:bg-white/14 border border-white/10 text-slate-200 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onExitToLobby}
            title="Kembali ke Lobby"
            className="p-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/25 text-rose-300 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Modern Command Dock Card */}
      <div className="glass-panel rounded-2xl p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400">
              Aksi Giliran
            </div>
            <div className="font-display font-extrabold text-lg text-white leading-tight truncate">
              {current.name}
            </div>
          </div>
          <div
            className="px-2.5 py-1 rounded-full text-[11px] font-bold text-white shadow-sm shrink-0 border border-white/20"
            style={{ backgroundColor: current.color }}
          >
            {state.phase === 'WAITING_ROLL' && (current.inJail ? 'Di Penjara' : 'Siap Lempar')}
            {state.phase === 'BUY_OR_AUCTION' && 'Beli / Lelang'}
            {state.phase === 'AUCTION' && 'Lelang Aktif'}
            {state.phase === 'CARD_MODAL' && 'Buka Kartu'}
            {state.phase === 'DEBT_RESOLUTION' && 'Lunasi Utang'}
            {state.phase === 'TURN_END' && 'Akhir Giliran'}
            {state.phase === 'GAME_OVER' && 'Selesai'}
          </div>
        </div>

        {/* Status if Bot or waiting for remote online player */}
        {!canControlCurrent && state.phase !== 'GAME_OVER' && (
          <div className="py-3.5 px-3 rounded-xl bg-white/5 border border-white/10 text-center text-xs font-semibold text-slate-300 flex items-center justify-center gap-2">
            {current.isBot && <Bot className="w-4 h-4 text-emerald-400 animate-bounce" />}
            <span>
              {current.isBot
                ? `${current.name} sedang memikirkan langkah...`
                : `Menunggu giliran ${current.name}...`}
            </span>
          </div>
        )}

        {/* WAITING_ROLL Actions */}
        {canControlCurrent && state.phase === 'WAITING_ROLL' && (
          <div className="flex flex-col gap-2">
            <motion.button
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              disabled={isAnimating}
              onClick={() => onDispatch({ type: 'ROLL_DICE', playerId: current.id })}
              className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-400 hover:to-teal-500 disabled:opacity-45 text-slate-950 font-display font-black text-sm shadow-[0_8px_24px_rgba(16,185,129,0.35)] flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Dices className="w-5 h-5" />
              {current.inJail
                ? `Lempar Kembar (${current.jailTurns}/3)`
                : state.doublesCount > 0
                  ? 'Lempar Dadu Lagi (Kembar!)'
                  : 'Lempar Dadu'}
            </motion.button>

            {current.inJail && (
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  disabled={isAnimating || current.cash < JAIL_BAIL_AMOUNT}
                  onClick={() => onDispatch({ type: 'PAY_JAIL_BAIL', playerId: current.id })}
                  className="w-full py-2.5 px-3 rounded-xl bg-amber-400/18 hover:bg-amber-400/28 border border-amber-400/40 disabled:opacity-40 text-amber-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ShieldAlert className="w-4 h-4" />
                  Bayar Tebusan ({formatRupiah(JAIL_BAIL_AMOUNT)})
                </button>
                {current.jailFreeCards.length > 0 && (
                  <button
                    type="button"
                    disabled={isAnimating}
                    onClick={() => onDispatch({ type: 'USE_JAIL_FREE_CARD', playerId: current.id })}
                    className="w-full py-2.5 px-3 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <KeyRound className="w-4 h-4" />
                    Pakai Kartu Bebas Penjara
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* BUY_OR_AUCTION Inline Fallback */}
        {canControlCurrent && state.phase === 'BUY_OR_AUCTION' && currentTile && (
          <div className="flex flex-col gap-2">
            <div className="p-3 rounded-xl bg-amber-400/10 border border-amber-400/30 text-xs">
              <div className="font-display font-bold text-sm text-amber-200">{currentTile.name}</div>
              <div className="text-slate-300 mt-0.5">
                Harga:{' '}
                <strong className="font-mono-num text-white">
                  {formatRupiah(currentTile.price ?? 0)}
                </strong>
              </div>
            </div>
            <button
              type="button"
              disabled={isAnimating || current.cash < (currentTile.price ?? 0)}
              onClick={() => onDispatch({ type: 'BUY_PROPERTY', playerId: current.id })}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-extrabold text-sm cursor-pointer"
            >
              Beli ({formatRupiah(currentTile.price ?? 0)})
            </button>
            <button
              type="button"
              disabled={isAnimating}
              onClick={() => onDispatch({ type: 'DECLINE_PROPERTY', playerId: current.id })}
              className="w-full py-2 px-4 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Gavel className="w-4 h-4" />
              {state.settings.enableAuctions ? 'Tolak & Buka Lelang' : 'Lewati'}
            </button>
          </div>
        )}

        {/* TURN_END Action */}
        {canControlCurrent && state.phase === 'TURN_END' && (
          <motion.button
            whileHover={{ scale: 1.015 }}
            whileTap={{ scale: 0.98 }}
            type="button"
            disabled={isAnimating}
            onClick={() => onDispatch({ type: 'END_TURN', playerId: current.id })}
            className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 hover:from-amber-300 hover:to-orange-400 disabled:opacity-45 text-slate-950 font-display font-black text-sm shadow-[0_8px_24px_rgba(245,158,11,0.32)] flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <SkipForward className="w-4 h-4" />
            Akhiri Giliran
          </motion.button>
        )}

        {/* Secondary Management Dock */}
        <div className="grid grid-cols-2 gap-2 pt-3 border-t border-white/10">
          <button
            type="button"
            disabled={!canManageOrTrade || ownedCount === 0}
            onClick={onOpenPropertyManager}
            className="py-2.5 px-2.5 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 disabled:opacity-35 text-slate-100 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Building2 className="w-4 h-4 text-emerald-400" />
            Kelola ({ownedCount})
          </button>
          <button
            type="button"
            disabled={!canManageOrTrade || state.players.filter((p) => !p.bankrupt).length < 2}
            onClick={onOpenTrade}
            className="py-2.5 px-2.5 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 disabled:opacity-35 text-slate-100 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4 text-amber-400" />
            Tukar / Trade
          </button>
        </div>
      </div>

      {/* Live Timeline Activity Log */}
      <div className="glass-panel flex-1 min-h-[150px] max-h-[260px] lg:max-h-[calc(100vh-355px)] rounded-2xl p-3.5 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
            Catatan Perjalanan
          </span>
          <span className="text-[10px] font-mono-num text-slate-500">{state.logs.length} aksi</span>
        </div>
        <div className="flex-1 overflow-y-auto custom-scroll space-y-1.5 pr-1">
          {state.logs.map((entry) => (
            <div
              key={entry.id}
              className="flex items-start gap-2 text-[11px] leading-snug bg-white/[0.035] hover:bg-white/[0.06] transition-colors rounded-xl px-2.5 py-2 border border-white/[0.06]"
            >
              <span className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${logDotColor(entry.type)}`} />
              <div className="min-w-0 flex-1 text-slate-200">
                <span className="font-mono-num text-[10px] text-slate-500 mr-1.5">
                  #{entry.turn}
                </span>
                <span>{entry.text}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
