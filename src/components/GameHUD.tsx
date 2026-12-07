import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeftRight,
  Bot,
  Camera,
  ChevronDown,
  ChevronUp,
  Crown,
  Dices,
  Eye,
  Gavel,
  Globe,
  Hammer,
  History,
  KeyRound,
  Layers,
  Lock,
  LogOut,
  MapPin,
  Navigation,
  ScrollText,
  ShieldAlert,
  SkipForward,
  Skull,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  BOARD_TILES,
  COLOR_GROUP_META,
  JAIL_BAIL_AMOUNT,
  POWER_CARD_META,
  TEAM_META,
} from '../engine/boardData';
import {
  calculateRent,
  canBuildHouse,
  getPlayerNetWorth,
  getPlayerProperties,
  isPurchasableTile,
} from '../engine/rules';
import { GameAction, GameState } from '../engine/types';
import { formatRupiah, formatRupiahShort } from '../utils/format';
import { AnimatedRupiah } from './AnimatedNumber';
import { TokenIcon } from './Icons';
import { CameraMode } from './ThreeBoardCanvas';

export interface PlayerCashPulse {
  id: string;
  delta: number;
  reason: string;
}

interface GameHUDProps {
  state: GameState;
  displayPositions: Record<string, number>;
  displayCash?: Record<string, number>;
  playerCashPulses?: Record<string, PlayerCashPulse>;
  localPlayerIds: string[];
  canControlCurrent: boolean;
  isAnimating: boolean;
  muted: boolean;
  fastMode: boolean;
  cameraMode: CameraMode;
  hoveredTile: { tileId: number; x: number; y: number } | null;
  recentDeedOwnerId?: string | null;
  onlineRoomCode?: string;
  onChangeCameraMode: (mode: CameraMode) => void;
  onToggleFastMode: () => void;
  onDispatch: (action: GameAction) => void;
  onInspectProperty: (tileId: number) => void;
  onOpenBuildHere: (tileId: number) => void;
  onOpenPropertyManager: (playerId?: string) => void;
  onOpenTrade: () => void;
  onOpenRules: () => void;
  onToggleMute: () => void;
  onExitToLobby: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  state,
  displayPositions,
  displayCash = {},
  playerCashPulses = {},
  localPlayerIds,
  canControlCurrent,
  isAnimating,
  muted,
  fastMode,
  cameraMode,
  hoveredTile,
  recentDeedOwnerId = null,
  onlineRoomCode,
  onChangeCameraMode,
  onToggleFastMode,
  onDispatch,
  onInspectProperty,
  onOpenBuildHere,
  onOpenPropertyManager,
  onOpenTrade,
  onOpenRules,
  onToggleMute,
  onExitToLobby,
}) => {
  const [expandedPlayerId, setExpandedPlayerId] = useState<string | null>(null);
  const [showLogDrawer, setShowLogDrawer] = useState(false);

  const current = state.players[state.currentPlayerIndex];
  const currentTile = BOARD_TILES[current.position];
  const ownedCount = getPlayerProperties(state, current.id).length;
  const latestLog = state.logs[0];

  const alivePlayers = state.players.filter((p) => !p.bankrupt);
  const netWorths = alivePlayers.map((p) => ({ id: p.id, nw: getPlayerNetWorth(state, p.id) }));
  netWorths.sort((a, b) => b.nw - a.nw);
  const richestPlayerId =
    netWorths.length >= 2 && netWorths[0].nw > netWorths[1].nw ? netWorths[0].id : null;

  const canManageOrTrade =
    canControlCurrent &&
    !isAnimating &&
    !current.isBot &&
    (state.phase === 'WAITING_ROLL' || state.phase === 'TURN_END');

  const canBuildOnCurrentTile =
    canManageOrTrade && canBuildHouse(state, current.id, current.position).allowed;
  const currentPropHouses = state.properties[current.position]?.houses ?? 0;

  const logDotColor = (type: GameState['logs'][number]['type']) => {
    switch (type) {
      case 'money':
        return 'bg-[#2B5E46]';
      case 'property':
        return 'bg-[#B08D57]';
      case 'card':
        return 'bg-[#23395D]';
      case 'jail':
      case 'alert':
        return 'bg-[#8F2D2D]';
      case 'auction':
        return 'bg-[#613A75]';
      case 'trade':
        return 'bg-[#5D8296]';
      default:
        return 'bg-[#847A6E]';
    }
  };

  const nextCameraMode = (): CameraMode => {
    if (cameraMode === 'iso') return 'follow';
    if (cameraMode === 'follow') return 'top';
    return 'iso';
  };

  const cameraMeta: Record<CameraMode, { label: string; icon: typeof Camera }> = {
    iso: { label: '3D', icon: Camera },
    follow: { label: 'Ikuti', icon: Navigation },
    top: { label: 'Atas', icon: Eye },
  };

  const expandedPlayer = expandedPlayerId
    ? state.players.find((p) => p.id === expandedPlayerId && !p.bankrupt) ?? null
    : null;

  return (
    <div className="fixed inset-0 h-[100dvh] pointer-events-none z-20 flex flex-col justify-between p-2.5 sm:p-4 safe-pt safe-pb">
      {/* MOBILE TOP BAR (< md) */}
      <div className="flex flex-col gap-1.5 md:hidden">
        {/* Row 1: Compact Turn Status + Utility Controls */}
        <div className="pointer-events-auto flex items-center justify-between gap-1.5">
          <div className="atelier-pill px-2.5 py-1.5 rounded-xl flex items-center gap-1.5 text-[11px] font-medium text-[#1D1A16] min-w-0">
            <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[#8C6D3F] shrink-0">
              #{state.turnNumber}
            </span>
            <span className="w-px h-3 bg-[#1D1A16]/15 shrink-0" />
            {state.lastDice ? (
              <span className="inline-flex items-center gap-1 font-mono-num text-[11px] font-semibold text-[#1D1A16] whitespace-nowrap">
                <Dices className="w-3 h-3 text-[#8C6D3F]" strokeWidth={1.75} />
                {state.lastDice[0]}+{state.lastDice[1]}
              </span>
            ) : (
              <span className="font-semibold truncate max-w-[82px]">{current.name}</span>
            )}
            {onlineRoomCode && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#EFE9DD] border border-[#1D1A16]/12 font-mono-num text-[9.5px] shrink-0">
                <Globe className="w-2.5 h-2.5 text-[#5D8296]" strokeWidth={1.75} />
                {onlineRoomCode}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {(() => {
              const ActiveCamIcon = cameraMeta[cameraMode].icon;
              return (
                <button
                  type="button"
                  onClick={() => onChangeCameraMode(nextCameraMode())}
                  title={`Ganti Kamera (${cameraMeta[cameraMode].label})`}
                  className="atelier-btn px-2 py-1.5 rounded-xl bg-[#2C241D] text-[#FAF7F1] font-medium text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  <ActiveCamIcon className="w-3.5 h-3.5 text-[#D4BC8E]" strokeWidth={1.75} />
                  <span>{cameraMeta[cameraMode].label}</span>
                </button>
              );
            })()}
            <button
              type="button"
              onClick={onToggleFastMode}
              title={fastMode ? 'Kecepatan 2×' : 'Kecepatan 1×'}
              className={`atelier-btn px-2 py-1.5 rounded-xl text-[11px] font-mono-num font-semibold flex items-center gap-0.5 cursor-pointer ${
                fastMode
                  ? 'bg-[#1F3A2E] text-[#FAF7F1]'
                  : 'bg-[#FAF7F1]/92 text-[#1D1A16]'
              }`}
            >
              <Zap className="w-3 h-3" strokeWidth={1.75} />
              {fastMode ? '2×' : '1×'}
            </button>
            <button
              type="button"
              onClick={() => setShowLogDrawer((v) => !v)}
              title="Catatan Perjalanan"
              className={`atelier-btn p-1.5 rounded-xl cursor-pointer ${
                showLogDrawer
                  ? 'bg-[#2C241D] text-[#FAF7F1]'
                  : 'bg-[#FAF7F1]/92 text-[#1D1A16]'
              }`}
            >
              <History className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={onOpenRules}
              title="Panduan Aturan"
              className="atelier-btn p-1.5 rounded-xl bg-[#FAF7F1]/92 text-[#1D1A16] cursor-pointer"
            >
              <ScrollText className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              title={muted ? 'Nyalakan Suara' : 'Matikan Suara'}
              className={`atelier-btn p-1.5 rounded-xl cursor-pointer ${
                muted
                  ? 'bg-[#F4E5E5] text-[#8F2D2D]'
                  : 'bg-[#FAF7F1]/92 text-[#1D1A16]'
              }`}
            >
              {muted ? (
                <VolumeX className="w-3.5 h-3.5" strokeWidth={1.75} />
              ) : (
                <Volume2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              )}
            </button>
            <button
              type="button"
              onClick={onExitToLobby}
              title="Kembali ke Lobby"
              className="atelier-btn p-1.5 rounded-xl bg-[#FAF7F1]/92 text-[#8F2D2D] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Row 2: Compact 2-Column Editorial Player Strip */}
        <div className="pointer-events-auto grid grid-cols-2 gap-1.5">
          {state.players.map((player) => {
            const isCurrent = player.id === current.id && !player.bankrupt;
            const ownedCountForPlayer = getPlayerProperties(state, player.id).length;
            const isExpanded = expandedPlayerId === player.id;
            const justReceivedDeed = recentDeedOwnerId === player.id;
            const shownCash = displayCash[player.id] ?? player.cash;
            const cashPulse = playerCashPulses[player.id];
            const cashRingClass = cashPulse
              ? cashPulse.delta >= 0
                ? 'ring-2 ring-[#15803D]/70 border-[#15803D]/60 shadow-[0_0_20px_-4px_rgba(21,128,61,0.55)]'
                : 'ring-2 ring-[#B91C1C]/65 border-[#B91C1C]/55 shadow-[0_0_20px_-4px_rgba(185,28,28,0.5)]'
              : '';

            return (
              <div key={player.id} className="relative">
                <AnimatePresence>
                  {cashPulse && (
                    <motion.div
                      key={cashPulse.id}
                      initial={{ opacity: 0, y: cashPulse.delta >= 0 ? 8 : -6, scale: 0.82 }}
                      animate={{ opacity: 1, y: cashPulse.delta >= 0 ? -4 : 2, scale: 1 }}
                      exit={{ opacity: 0, y: cashPulse.delta >= 0 ? -16 : 12, scale: 0.9 }}
                      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                      className={`pointer-events-none absolute -top-3 right-1.5 z-30 px-2 py-0.5 rounded-full font-mono-num font-bold text-[10px] shadow-md border whitespace-nowrap ${
                        cashPulse.delta >= 0
                          ? 'bg-[#1F3A2E] text-[#E6F4EC] border-[#C5A467]/70'
                          : 'bg-[#8F2D2D] text-[#FAF7F1] border-[#F6D5D5]/50'
                      }`}
                    >
                      {cashPulse.delta >= 0 ? '+' : '-'}
                      {formatRupiahShort(Math.abs(cashPulse.delta))}
                    </motion.div>
                  )}
                </AnimatePresence>

                <button
                  type="button"
                  data-player-card={player.id}
                  onClick={() =>
                    !player.bankrupt && setExpandedPlayerId(isExpanded ? null : player.id)
                  }
                  className={`relative w-full px-2.5 py-1.5 rounded-xl flex items-center gap-2 text-left transition-all cursor-pointer overflow-hidden ${
                    player.bankrupt
                      ? 'bg-[#EAE4DA]/80 border border-[#1D1A16]/12 opacity-55 grayscale'
                      : cashPulse
                        ? `bg-[#FAF7F1] border ${cashRingClass}`
                        : justReceivedDeed
                          ? 'bg-[#FAF7F1] border border-[#C5A467] ring-2 ring-[#C5A467]/85 shadow-[0_0_24px_-4px_rgba(197,164,103,0.75)] scale-[1.02]'
                          : isCurrent
                            ? 'bg-[#FAF7F1] border border-[#B08D57] shadow-[0_6px_18px_-6px_rgba(29,24,18,0.22)] ring-1 ring-[#C5A467]/40'
                            : 'atelier-pill'
                  }`}
                >
                  {/* Thin vertical silk ribbon marker */}
                  <span
                    className="absolute left-0 top-0 bottom-0 w-1"
                    style={{ backgroundColor: player.color }}
                  />
                  <div
                    className="relative w-6.5 h-6.5 rounded-lg flex items-center justify-center text-[#FAF7F1] shrink-0 ml-0.5"
                    style={{ backgroundColor: player.color }}
                  >
                    <TokenIcon tokenId={player.tokenId} className="w-3.5 h-3.5" />
                    {richestPlayerId === player.id && (
                      <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-[#C5A467] border border-[#FAF7F1] flex items-center justify-center text-[#1D1A16]">
                        <Crown className="w-2 h-2" strokeWidth={2.2} />
                      </span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="font-semibold text-[11px] text-[#1D1A16] truncate leading-tight">
                        {player.name}
                      </span>
                      {state.settings.enableTeams && player.teamId && (
                        <span
                          className="px-1 py-px rounded text-[7.5px] font-bold tracking-wider text-[#FAF7F1] uppercase shrink-0"
                          style={{ backgroundColor: TEAM_META[player.teamId].hex }}
                        >
                          {TEAM_META[player.teamId].shortName}
                        </span>
                      )}
                      {player.isBot && (
                        <span className="px-1 py-px rounded bg-[#EFE9DD] text-[7.5px] font-semibold tracking-wider text-[#5C5349] uppercase shrink-0">
                          AI
                        </span>
                      )}
                      {player.inJail && !player.bankrupt && (
                        <Lock className="w-2.5 h-2.5 text-[#B86435] shrink-0" />
                      )}
                      {player.bankrupt && <Skull className="w-2.5 h-2.5 text-[#8F2D2D] shrink-0" />}
                    </div>
                    <div className="flex items-center justify-between gap-1 mt-0.5">
                      <AnimatedRupiah
                        value={shownCash}
                        compact
                        className="font-mono-num font-semibold text-[10.5px] text-[#1F3A2E] whitespace-nowrap"
                      />
                      <span className="inline-flex items-center gap-1 text-[9.5px] font-medium text-[#6E655B] whitespace-nowrap">
                        {ownedCountForPlayer} kota
                        {justReceivedDeed && (
                          <span
                            className="px-1 py-px rounded text-[8.5px] font-bold text-[#FAF7F1] animate-bounce"
                            style={{ backgroundColor: player.color }}
                          >
                            +1
                          </span>
                        )}
                      </span>
                    </div>
                  </div>
                </button>
              </div>
            );
          })}
        </div>

        {/* Mobile Active Board Event Strip */}
        {state.activeBoardEvent && (
          <div className="pointer-events-auto px-3 py-1 rounded-xl bg-[#2C241D]/92 border border-[#C5A467]/75 text-[#FAF7F1] text-[10.5px] flex items-center justify-between gap-2 shadow-sm">
            <span className="flex items-center gap-1.5 truncate">
              <Sparkles className="w-3 h-3 text-[#E6C98B] shrink-0" />
              <strong className="text-[#E6C98B] shrink-0">{state.activeBoardEvent.title}:</strong>
              <span className="truncate opacity-90">{state.activeBoardEvent.summary}</span>
            </span>
            <span className="font-mono-num text-[9.5px] px-1.5 py-0.5 rounded bg-[#FAF7F1]/12 text-[#E6C98B] shrink-0">
              {state.activeBoardEvent.remainingTurns}t
            </span>
          </div>
        )}

        {/* Mobile Floating Player Detail Popover */}
        <AnimatePresence>
          {expandedPlayer && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="pointer-events-auto rounded-2xl atelier-card p-3 text-[11px] space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold text-xs text-[#1D1A16] flex items-center gap-2 truncate">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: expandedPlayer.color }}
                  />
                  <span className="truncate">{expandedPlayer.name}</span>
                  <span className="font-mono-num text-[#1F3A2E] font-semibold">
                    {formatRupiah(expandedPlayer.cash)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setExpandedPlayerId(null)}
                  className="p-1 rounded-lg hover:bg-[#EFE9DD] text-[#5C5349] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center justify-between text-[#5C5349] text-[10.5px]">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-[#8F2D2D]" />
                  {BOARD_TILES[displayPositions[expandedPlayer.id] ?? expandedPlayer.position]
                    ?.shortName ?? 'MULAI'}
                </span>
                <span className="font-mono-num">
                  Total Aset {formatRupiahShort(getPlayerNetWorth(state, expandedPlayer.id))}
                </span>
              </div>
              {(() => {
                const ownedIds = getPlayerProperties(state, expandedPlayer.id);
                return ownedIds.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {ownedIds.map((tileId) => {
                      const tile = BOARD_TILES[tileId];
                      const prop = state.properties[tileId];
                      const bg = tile.group
                        ? COLOR_GROUP_META[tile.group].hex
                        : tile.kind === 'station'
                          ? '#3B332B'
                          : '#4C6B7C';
                      return (
                        <button
                          key={tileId}
                          type="button"
                          onClick={() => {
                            setExpandedPlayerId(null);
                            onInspectProperty(tileId);
                          }}
                          className={`h-5 px-2 rounded-md text-[9.5px] font-medium text-[#FAF7F1] flex items-center gap-1 cursor-pointer ${
                            prop?.mortgaged ? 'opacity-45 line-through' : ''
                          }`}
                          style={{ backgroundColor: bg }}
                        >
                          <span className="truncate max-w-[70px]">{tile.shortName}</span>
                          {prop?.houses === 5 ? (
                            <Crown className="w-2.5 h-2.5 text-[#E6C98B]" />
                          ) : prop?.houses ? (
                            <span>({prop.houses})</span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-[#847A6E] italic text-[10.5px]">Belum memiliki properti</div>
                );
              })()}
              <button
                type="button"
                onClick={() => {
                  const targetId = expandedPlayer.id;
                  setExpandedPlayerId(null);
                  onOpenPropertyManager(targetId);
                }}
                className="w-full py-1.5 px-3 rounded-lg bg-[#2C241D] text-[#FAF7F1] text-[10.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-95 transition-opacity"
              >
                <Layers className="w-3 h-3 text-[#D4BC8E]" />
                Lihat Kartu Aset ({getPlayerProperties(state, expandedPlayer.id).length})
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mobile Latest Event Ticker */}
        {latestLog && !showLogDrawer && !expandedPlayer && (
          <div className="mx-auto px-3 py-0.5 rounded-full bg-[#FAF7F1]/88 border border-[#1D1A16]/10 text-[10.5px] font-medium text-[#5C5349] max-w-[92vw] truncate">
            {latestLog.text}
          </div>
        )}
      </div>

      {/* DESKTOP & TABLET TOP BAR (>= md) */}
      <div className="hidden md:flex items-start justify-between gap-2 lg:gap-3 w-full">
        {/* Top-Left: Architectural Collector Index Cards */}
        <div className="pointer-events-auto flex flex-col gap-2 w-[216px] lg:w-[252px] shrink-0">
          {state.players.map((player) => {
            const isCurrent = player.id === current.id && !player.bankrupt;
            const isLocal = localPlayerIds.includes(player.id);
            const ownedTileIds = getPlayerProperties(state, player.id);
            const shownPos = displayPositions[player.id] ?? player.position;
            const tileName = BOARD_TILES[shownPos]?.shortName ?? 'MULAI';
            const isExpanded = expandedPlayerId === player.id;
            const justReceivedDeed = recentDeedOwnerId === player.id;
            const shownCash = displayCash[player.id] ?? player.cash;
            const cashPulse = playerCashPulses[player.id];
            const cashRingClass = cashPulse
              ? cashPulse.delta >= 0
                ? 'bg-[#FAF7F1] border border-[#15803D]/60 ring-2 ring-[#15803D]/65 shadow-[0_0_24px_-4px_rgba(21,128,61,0.55)]'
                : 'bg-[#FAF7F1] border border-[#B91C1C]/55 ring-2 ring-[#B91C1C]/60 shadow-[0_0_24px_-4px_rgba(185,28,28,0.5)]'
              : '';

            return (
              <div key={player.id} className="relative">
                <AnimatePresence>
                  {cashPulse && (
                    <motion.div
                      key={cashPulse.id}
                      initial={{ opacity: 0, x: -8, y: cashPulse.delta >= 0 ? 6 : -6, scale: 0.84 }}
                      animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: cashPulse.delta >= 0 ? -14 : 14, scale: 0.9 }}
                      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                      className={`pointer-events-none absolute -top-2.5 right-2 z-30 px-2.5 py-0.5 rounded-full font-mono-num font-bold text-[11px] shadow-md border whitespace-nowrap ${
                        cashPulse.delta >= 0
                          ? 'bg-[#1F3A2E] text-[#E6F4EC] border-[#C5A467]/75'
                          : 'bg-[#8F2D2D] text-[#FAF7F1] border-[#F6D5D5]/55'
                      }`}
                    >
                      {cashPulse.delta >= 0 ? '+' : '-'}
                      {formatRupiah(Math.abs(cashPulse.delta))}
                    </motion.div>
                  )}
                </AnimatePresence>

                <motion.div
                  layout
                  data-player-card={player.id}
                  animate={
                    justReceivedDeed
                      ? { scale: [1, 1.045, 1] }
                      : cashPulse
                        ? { scale: [1, cashPulse.delta >= 0 ? 1.03 : 0.985, 1] }
                        : { scale: 1 }
                  }
                  transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                  className={`relative rounded-xl overflow-hidden transition-all ${
                    player.bankrupt
                      ? 'bg-[#EAE4DA]/80 border border-[#1D1A16]/10 opacity-55 grayscale'
                      : cashPulse
                        ? cashRingClass
                        : justReceivedDeed
                          ? 'bg-[#FAF7F1] border border-[#C5A467] ring-2 ring-[#C5A467]/85 shadow-[0_0_28px_-4px_rgba(197,164,103,0.8)]'
                          : isCurrent
                            ? 'bg-[#FAF7F1]/96 backdrop-blur-md border border-[#B08D57] shadow-[0_10px_28px_-8px_rgba(29,24,18,0.22)] ring-1 ring-[#C5A467]/35'
                            : 'atelier-pill'
                  }`}
                >
                {/* Thin player silk ribbon on left edge */}
                <span
                  className="absolute left-0 top-0 bottom-0 w-1"
                  style={{ backgroundColor: player.color }}
                />

                <button
                  type="button"
                  onClick={() => setExpandedPlayerId(isExpanded ? null : player.id)}
                  className="w-full pl-3 pr-2.5 py-2 flex items-center gap-2.5 text-left cursor-pointer"
                >
                  <div
                    className="relative w-8 h-8 rounded-lg flex items-center justify-center text-[#FAF7F1] shrink-0 shadow-xs"
                    style={{ backgroundColor: player.color }}
                  >
                    <TokenIcon tokenId={player.tokenId} className="w-4 h-4" />
                    {richestPlayerId === player.id && (
                      <span
                        title="Pemimpin Kekayaan (#1)"
                        className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#C5A467] border border-[#FAF7F1] flex items-center justify-center text-[#1D1A16] shadow-xs"
                      >
                        <Crown className="w-2.5 h-2.5" strokeWidth={2.2} />
                      </span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-[12.5px] text-[#1D1A16] truncate">
                        {player.name}
                      </span>
                      {state.settings.enableTeams && player.teamId && (
                        <span
                          className="px-1.5 py-px rounded text-[8.5px] font-bold tracking-wider text-[#FAF7F1] uppercase shrink-0"
                          style={{ backgroundColor: TEAM_META[player.teamId].hex }}
                        >
                          {TEAM_META[player.teamId].shortName}
                        </span>
                      )}
                      {player.isBot && (
                        <span className="px-1.5 py-px rounded bg-[#EFE9DD] text-[8.5px] font-semibold tracking-wider text-[#5C5349] uppercase">
                          AI
                        </span>
                      )}
                      {isLocal && !player.isBot && isCurrent && (
                        <span className="px-1.5 py-px rounded bg-[#1F3A2E] text-[8.5px] font-semibold tracking-wider text-[#FAF7F1] uppercase">
                          Giliran
                        </span>
                      )}
                      {player.inJail && !player.bankrupt && (
                        <Lock className="w-3 h-3 text-[#B86435] shrink-0" />
                      )}
                      {player.bankrupt && <Skull className="w-3 h-3 text-[#8F2D2D] shrink-0" />}
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <AnimatedRupiah
                        value={shownCash}
                        className="font-mono-num font-semibold text-[11.5px] text-[#1F3A2E] whitespace-nowrap"
                      />
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#6E655B] whitespace-nowrap">
                        {ownedTileIds.length} kota
                        {justReceivedDeed && (
                          <span
                            className="px-1.5 py-px rounded-full text-[9px] font-bold text-[#FAF7F1]"
                            style={{ backgroundColor: player.color }}
                          >
                            +1
                          </span>
                        )}
                      </span>
                    </div>
                  </div>

                  {!player.bankrupt && (
                    <span className="text-[#847A6E] shrink-0">
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </span>
                  )}
                </button>

                <AnimatePresence>
                  {isExpanded && !player.bankrupt && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="pl-3.5 pr-3 pb-2.5 pt-2 border-t border-[#1D1A16]/10 bg-[#F4EFE6]/70 space-y-2 text-[11px]"
                    >
                      <div className="flex items-center justify-between text-[#5C5349] font-medium">
                        <span className="inline-flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 text-[#8F2D2D]" />
                          {tileName}
                        </span>
                        <span className="font-mono-num text-[#6E655B]">
                          Aset {formatRupiahShort(getPlayerNetWorth(state, player.id))}
                        </span>
                      </div>

                      {ownedTileIds.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {ownedTileIds.map((tileId) => {
                            const tile = BOARD_TILES[tileId];
                            const prop = state.properties[tileId];
                            const bg = tile.group
                              ? COLOR_GROUP_META[tile.group].hex
                              : tile.kind === 'station'
                                ? '#3B332B'
                                : '#4C6B7C';
                            return (
                              <button
                                key={tileId}
                                type="button"
                                onClick={() => onInspectProperty(tileId)}
                                title={tile.name}
                                className={`h-5 px-2 rounded-md text-[9.5px] font-medium text-[#FAF7F1] hover:opacity-90 transition-opacity cursor-pointer flex items-center gap-1 ${
                                  prop?.mortgaged ? 'opacity-45 line-through' : ''
                                }`}
                                style={{ backgroundColor: bg }}
                              >
                                <span className="truncate max-w-[60px]">{tile.shortName}</span>
                                {prop?.houses === 5 ? (
                                  <Crown className="w-2.5 h-2.5 text-[#E6C98B]" />
                                ) : prop?.houses ? (
                                  <span>({prop.houses})</span>
                                ) : null}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-[#847A6E] italic">Belum memiliki properti</div>
                      )}

                      {(player.jailFreeCards.length > 0 || (player.powerCards?.length ?? 0) > 0) && (
                        <div className="flex flex-wrap gap-1">
                          {player.jailFreeCards.length > 0 && (
                            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#E4E9F1] border border-[#23395D]/20 text-[#23395D] text-[9.5px] font-semibold">
                              <KeyRound className="w-3 h-3" />
                              Bebas Penjara ×{player.jailFreeCards.length}
                            </div>
                          )}
                          {Array.from(new Set(player.powerCards ?? [])).map((pc) => {
                            const count = (player.powerCards ?? []).filter((c) => c === pc).length;
                            const meta = POWER_CARD_META[pc];
                            return (
                              <div
                                key={pc}
                                title={meta.description}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[#FAF7F1] text-[9.5px] font-semibold"
                                style={{ backgroundColor: meta.colorHex }}
                              >
                                <Sparkles className="w-2.5 h-2.5 text-[#E6C98B]" />
                                {meta.shortName}
                                {count > 1 ? ` ×${count}` : ''}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => onOpenPropertyManager(player.id)}
                        className="w-full py-1.5 px-2.5 rounded-lg bg-[#2C241D] text-[#FAF7F1] text-[10.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-95 transition-opacity"
                      >
                        <Layers className="w-3 h-3 text-[#D4BC8E]" />
                        Lihat Kartu Aset ({ownedTileIds.length})
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
              </div>
            );
          })}
        </div>

        {/* Top-Center: Understated Editorial Turn Ribbon */}
        <div className="hidden md:flex flex-col items-center gap-1.5 flex-1 min-w-0 max-w-full lg:max-w-xl px-1">
          <div className="atelier-pill px-4 py-1.5 rounded-full flex items-center gap-2.5 text-xs font-medium text-[#1D1A16] max-w-full">
            <span className="font-mono-num text-[11px] font-semibold text-[#8C6D3F] whitespace-nowrap shrink-0">
              Putaran {state.turnNumber}
            </span>
            <span className="w-px h-3.5 bg-[#1D1A16]/15 shrink-0" />
            <span className="font-display font-semibold text-[17px] leading-snug py-0.5 pr-1 tracking-wide truncate">
              {current.name}
            </span>
            {state.lastDice && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EFE9DD] border border-[#1D1A16]/10 font-mono-num text-[11px] font-semibold text-[#1D1A16] whitespace-nowrap shrink-0">
                <Dices className="w-3 h-3 text-[#8C6D3F]" strokeWidth={1.75} />
                {state.lastDice[0]} + {state.lastDice[1]} = {state.lastDice[0] + state.lastDice[1]}
              </span>
            )}
            {onlineRoomCode && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E6EEF2] border border-[#5D8296]/30 font-mono-num text-[11px] text-[#23395D] shrink-0">
                <Globe className="w-3 h-3" strokeWidth={1.75} />
                {onlineRoomCode}
              </span>
            )}
          </div>

          {state.activeBoardEvent && (
            <div className="px-3.5 py-1 rounded-full bg-[#2C241D]/92 backdrop-blur-sm border border-[#C5A467]/75 text-[#FAF7F1] text-[11px] font-medium flex items-center gap-2 max-w-full lg:max-w-lg shadow-sm">
              <Sparkles className="w-3.5 h-3.5 text-[#E6C98B] shrink-0" />
              <span className="font-semibold text-[#E6C98B] shrink-0">
                {state.activeBoardEvent.title}
              </span>
              <span className="opacity-40">·</span>
              <span className="truncate opacity-90">{state.activeBoardEvent.summary}</span>
              <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded-full bg-[#FAF7F1]/12 text-[#E6C98B] shrink-0">
                {state.activeBoardEvent.remainingTurns} giliran
              </span>
            </div>
          )}

          {latestLog && (
            <div className="px-4 py-1 rounded-full bg-[#FAF7F1]/88 backdrop-blur-sm border border-[#1D1A16]/10 text-[11px] font-medium text-[#5C5349] max-w-full lg:max-w-lg truncate">
              {latestLog.text}
            </div>
          )}
        </div>

        {/* Top-Right: Precision Camera & Studio Controls */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5 shrink-0">
          <div className="atelier-pill p-1 rounded-xl flex items-center gap-0.5">
            {(
              [
                { id: 'iso', label: '3D', icon: Camera, title: 'Kamera 3D Isometrik' },
                { id: 'follow', label: 'Ikuti', icon: Navigation, title: 'Kamera Ikuti Pion' },
                { id: 'top', label: 'Atas', icon: Eye, title: 'Kamera Tampak Atas' },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = cameraMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeCameraMode(item.id)}
                  title={item.title}
                  className={`px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                    active
                      ? 'bg-[#2C241D] text-[#FAF7F1] shadow-xs'
                      : 'text-[#5C5349] hover:text-[#1D1A16] hover:bg-[#EFE9DD]/70'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 ${active ? 'text-[#D4BC8E]' : ''}`}
                    strokeWidth={1.75}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleFastMode}
              title={
                fastMode
                  ? 'Kecepatan 2× (Cepat) — klik untuk 1×'
                  : 'Kecepatan 1× (Normal) — klik untuk 2×'
              }
              className={`atelier-btn px-2.5 py-1.5 rounded-xl text-[11px] font-mono-num font-semibold flex items-center gap-1 cursor-pointer ${
                fastMode ? 'bg-[#1F3A2E] text-[#FAF7F1]' : 'bg-[#FAF7F1]/92 text-[#1D1A16]'
              }`}
            >
              <Zap className="w-3.5 h-3.5" strokeWidth={1.75} />
              {fastMode ? '2×' : '1×'}
            </button>
            <button
              type="button"
              onClick={() => setShowLogDrawer((v) => !v)}
              title="Catatan Perjalanan"
              className={`atelier-btn p-2 rounded-xl cursor-pointer ${
                showLogDrawer ? 'bg-[#2C241D] text-[#FAF7F1]' : 'bg-[#FAF7F1]/92 text-[#1D1A16]'
              }`}
            >
              <History className="w-4 h-4" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={onOpenRules}
              title="Panduan Aturan"
              className="atelier-btn p-2 rounded-xl bg-[#FAF7F1]/92 text-[#1D1A16] cursor-pointer"
            >
              <ScrollText className="w-4 h-4" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              title={muted ? 'Nyalakan Suara' : 'Matikan Suara'}
              className={`atelier-btn p-2 rounded-xl cursor-pointer ${
                muted ? 'bg-[#F4E5E5] text-[#8F2D2D]' : 'bg-[#FAF7F1]/92 text-[#1D1A16]'
              }`}
            >
              {muted ? (
                <VolumeX className="w-4 h-4" strokeWidth={1.75} />
              ) : (
                <Volume2 className="w-4 h-4" strokeWidth={1.75} />
              )}
            </button>
            <button
              type="button"
              onClick={onExitToLobby}
              title="Kembali ke Lobby"
              className="atelier-btn p-2 rounded-xl bg-[#FAF7F1]/92 text-[#8F2D2D] hover:bg-[#F4E5E5] cursor-pointer"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>

      {/* Collapsible Activity Ledger Drawer */}
      <AnimatePresence>
        {showLogDrawer && (
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            className="pointer-events-auto fixed top-24 md:top-28 inset-x-2.5 sm:left-auto sm:right-4 sm:w-80 max-h-[52dvh] rounded-2xl atelier-card p-4 flex flex-col z-30"
          >
            <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-[#1D1A16]/10">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8C6D3F]">
                  Kronik Permainan
                </div>
                <span className="font-display font-semibold text-lg text-[#1D1A16]">
                  Catatan Perjalanan
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowLogDrawer(false)}
                className="p-1.5 rounded-lg hover:bg-[#EFE9DD] text-[#5C5349] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto custom-scroll space-y-1.5 pr-1">
              {state.logs.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-start gap-2.5 text-[11.5px] leading-snug bg-[#F4EFE6]/80 rounded-xl px-3 py-2 border border-[#1D1A16]/6"
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${logDotColor(entry.type)}`}
                  />
                  <div className="text-[#2C241D]">
                    <span className="font-mono-num text-[10px] text-[#847A6E] mr-1.5">
                      #{entry.turn}
                    </span>
                    {entry.text}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating 3D Tile Quick-Peek Hover Card (Mouse only) */}
      {hoveredTile &&
        (() => {
          const tile = BOARD_TILES[hoveredTile.tileId];
          if (!tile) return null;
          const prop = state.properties[tile.id];
          const owner = prop ? state.players.find((p) => p.id === prop.ownerId) : null;
          const groupMeta = tile.group ? COLOR_GROUP_META[tile.group] : null;
          const liveRent = prop && !prop.mortgaged ? calculateRent(state, tile.id, 7) : 0;
          const winW = typeof window !== 'undefined' ? window.innerWidth : 1440;
          const placeLeft = hoveredTile.x > winW - 280;
          const clampedX = placeLeft
            ? Math.max(16, hoveredTile.x - 260)
            : Math.min(Math.max(16, hoveredTile.x + 28), winW - 240);
          const clampedY = Math.max(16, hoveredTile.y - 124);

          return (
            <div
              style={{ left: clampedX, top: clampedY }}
              className="fixed z-30 pointer-events-none w-[224px] rounded-xl atelier-card p-3 text-[#1D1A16]"
            >
              <div className="flex items-center gap-2">
                {groupMeta && (
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: groupMeta.hex }}
                  />
                )}
                <span className="font-display font-semibold text-base leading-tight truncate">
                  {tile.name}
                </span>
              </div>
              {tile.province && (
                <div className="text-[10px] font-medium uppercase tracking-wider text-[#847A6E] mt-0.5">
                  {tile.province}
                </div>
              )}
              {isPurchasableTile(tile) ? (
                <div className="mt-2 pt-2 border-t border-[#1D1A16]/10 flex items-center justify-between text-[11px]">
                  {owner ? (
                    <>
                      <span className="truncate max-w-[105px] text-[#5C5349]">
                        Milik <strong style={{ color: owner.color }}>{owner.name}</strong>
                      </span>
                      <span className="font-mono-num font-semibold text-[#1F3A2E]">
                        {prop?.mortgaged ? 'Hipotek' : `Sewa ${formatRupiahShort(liveRent)}`}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-[#1F3A2E] font-medium">Tersedia</span>
                      <span className="font-mono-num font-semibold">
                        {formatRupiahShort(tile.price ?? 0)}
                      </span>
                    </>
                  )}
                </div>
              ) : (
                tile.landmark && (
                  <div className="mt-1.5 text-[10.5px] text-[#5C5349] leading-snug">
                    {tile.landmark}
                  </div>
                )
              )}
              <div className="mt-1.5 text-[9.5px] text-[#847A6E]">
                Klik petak untuk sertifikat
              </div>
            </div>
          );
        })()}

      {/* BOTTOM-CENTER: Sleek Collector Action Dock */}
      <div className="flex flex-col items-center gap-2 pb-0.5 sm:pb-1">
        {canBuildOnCurrentTile && currentTile && (
          <div className="pointer-events-auto">
            <button
              type="button"
              onClick={() => onOpenBuildHere(current.position)}
              className="atelier-btn px-4 py-1.5 rounded-full bg-[#FAF7F1] border-[#B08D57]/60 text-[#1D1A16] font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Hammer className="w-3.5 h-3.5 text-[#8C6D3F]" strokeWidth={1.8} />
              <span>
                {currentPropHouses === 4
                  ? `Upgrade Grand Hotel di ${currentTile.shortName}`
                  : `Bangun Rumah di ${currentTile.shortName}`}
              </span>
            </button>
          </div>
        )}

        {canControlCurrent &&
          state.phase === 'WAITING_ROLL' &&
          !current.inJail &&
          (current.powerCards ?? []).includes('sacred_dice') && (
            <div className="pointer-events-auto atelier-pill px-3 py-1.5 rounded-full border-[#C5A467]/75 bg-[#2C241D]/95 text-[#FAF7F1] flex items-center gap-2 flex-wrap justify-center">
              <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#E6C98B] uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5" />
                Dadu Keramat:
              </span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5, 6].map((steps) => {
                  const destTile = BOARD_TILES[(current.position + steps) % 40];
                  return (
                    <button
                      key={steps}
                      type="button"
                      disabled={isAnimating}
                      title={`Maju ${steps} langkah ke ${destTile?.name ?? ''}`}
                      onClick={() =>
                        onDispatch({ type: 'USE_SACRED_DICE', playerId: current.id, steps })
                      }
                      className="w-6.5 h-6.5 rounded-lg bg-[#FAF7F1] hover:bg-[#E6C98B] text-[#1D1A16] font-mono-num font-bold text-xs flex items-center justify-center cursor-pointer transition-colors disabled:opacity-40"
                    >
                      {steps}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

        {canControlCurrent && state.phase === 'WAITING_ROLL' && current.inJail && (
          <div className="pointer-events-auto flex items-center gap-2 flex-wrap justify-center">
            <button
              type="button"
              disabled={isAnimating || current.cash < JAIL_BAIL_AMOUNT}
              onClick={() => onDispatch({ type: 'PAY_JAIL_BAIL', playerId: current.id })}
              className="atelier-btn px-3.5 py-2 rounded-xl bg-[#FAF7F1] disabled:opacity-40 text-[#1D1A16] font-semibold text-[11px] sm:text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-[#B86435]" strokeWidth={1.8} />
              Tebus Penjara ({formatRupiah(JAIL_BAIL_AMOUNT)})
            </button>
            {current.jailFreeCards.length > 0 && (
              <button
                type="button"
                disabled={isAnimating}
                onClick={() => onDispatch({ type: 'USE_JAIL_FREE_CARD', playerId: current.id })}
                className="atelier-btn px-3.5 py-2 rounded-xl bg-[#23395D] text-[#FAF7F1] font-semibold text-[11px] sm:text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#D4BC8E]" strokeWidth={1.8} />
                Kartu Bebas
              </button>
            )}
          </div>
        )}

        <div className="pointer-events-auto atelier-pill p-1.5 rounded-2xl flex items-center justify-center gap-1.5 sm:gap-2 max-w-full">
          {/* Kartu Aset / Properti Button — always accessible to view cards */}
          <button
            type="button"
            disabled={isAnimating}
            onClick={() => onOpenPropertyManager(current.id)}
            aria-label={`Kartu Aset (${ownedCount})`}
            title={`Lihat Kartu Aset (${ownedCount})`}
            className="atelier-btn px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl bg-[#FAF7F1] disabled:opacity-40 text-[#1D1A16] font-semibold text-xs sm:text-[13px] flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Layers className="w-4 h-4 text-[#2B5E46] shrink-0" strokeWidth={1.75} />
            <span className="hidden sm:inline">Kartu Aset ({ownedCount})</span>
            <span className="sm:hidden font-mono-num">{ownedCount}</span>
          </button>

          {/* Center Primary Action */}
          {!canControlCurrent && state.phase !== 'GAME_OVER' ? (
            <div className="px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl bg-[#F2ECE1] text-[#5C5349] font-medium text-xs sm:text-[13px] flex items-center gap-2 truncate">
              {current.isBot && (
                <Bot className="w-4 h-4 text-[#8C6D3F] animate-pulse shrink-0" strokeWidth={1.75} />
              )}
              <span className="truncate">
                {current.isBot ? `${current.name} melangkah…` : `Menunggu ${current.name}…`}
              </span>
            </div>
          ) : state.phase === 'WAITING_ROLL' ? (
            <button
              type="button"
              disabled={isAnimating}
              onClick={() => onDispatch({ type: 'ROLL_DICE', playerId: current.id })}
              className="atelier-btn-primary px-5 sm:px-9 py-2.5 sm:py-3 rounded-xl disabled:opacity-45 font-semibold text-xs sm:text-sm tracking-[0.06em] uppercase flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Dices className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-[#D4BC8E] shrink-0" strokeWidth={1.8} />
              {current.inJail
                ? `Lempar Kembar (${current.jailTurns}/3)`
                : state.doublesCount > 0
                  ? 'Lempar Lagi'
                  : 'Lempar Dadu'}
            </button>
          ) : state.phase === 'TURN_END' ? (
            <button
              type="button"
              disabled={isAnimating}
              onClick={() => onDispatch({ type: 'END_TURN', playerId: current.id })}
              className="atelier-btn-brass px-5 sm:px-9 py-2.5 sm:py-3 rounded-xl disabled:opacity-45 font-semibold text-xs sm:text-sm tracking-[0.06em] uppercase flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <SkipForward className="w-4 h-4 text-[#D4BC8E] shrink-0" strokeWidth={1.8} />
              Akhiri Giliran
            </button>
          ) : state.phase === 'BUY_OR_AUCTION' && currentTile ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={isAnimating || current.cash < (currentTile.price ?? 0)}
                onClick={() => onDispatch({ type: 'BUY_PROPERTY', playerId: current.id })}
                className="atelier-btn-primary px-3.5 sm:px-5 py-2.5 sm:py-3 rounded-xl disabled:opacity-45 font-semibold text-xs sm:text-[13px] tracking-wide uppercase whitespace-nowrap cursor-pointer"
              >
                Beli {currentTile.shortName}
              </button>
              <button
                type="button"
                disabled={isAnimating}
                onClick={() => onDispatch({ type: 'DECLINE_PROPERTY', playerId: current.id })}
                className="atelier-btn px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl bg-[#F2ECE1] text-[#1D1A16] font-semibold text-xs flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Gavel className="w-3.5 h-3.5 text-[#8C6D3F]" strokeWidth={1.8} />
                Lelang
              </button>
            </div>
          ) : (
            <div className="px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl bg-[#F2ECE1] text-[#5C5349] font-medium text-xs sm:text-[13px] whitespace-nowrap">
              {state.phase === 'AUCTION'
                ? 'Lelang Berlangsung'
                : state.phase === 'CARD_MODAL'
                  ? 'Kartu Terbuka'
                  : state.phase === 'LANDING_DECISION'
                    ? 'Keputusan Kartu'
                    : state.phase === 'DEBT_RESOLUTION'
                      ? 'Pelunasan Tagihan'
                      : 'Permainan Selesai'}
            </div>
          )}

          {/* Tukar Button */}
          <button
            type="button"
            disabled={!canManageOrTrade || state.players.filter((p) => !p.bankrupt).length < 2}
            onClick={onOpenTrade}
            aria-label="Tukar Properti"
            title="Tukar Properti"
            className="atelier-btn px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl bg-[#FAF7F1] disabled:opacity-40 text-[#1D1A16] font-semibold text-xs sm:text-[13px] flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4 text-[#8C6D3F] shrink-0" strokeWidth={1.75} />
            <span className="hidden sm:inline">Tukar</span>
          </button>
        </div>
      </div>
    </div>
  );
};
