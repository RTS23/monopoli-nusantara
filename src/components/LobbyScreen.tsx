import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bot,
  Check,
  Copy,
  Globe,
  Play,
  Plus,
  RotateCcw,
  ScrollText,
  Shield,
  Trash2,
  User,
  Users,
  Wifi,
} from 'lucide-react';
import { DEFAULT_SETTINGS, PLAYER_COLORS, TEAM_META, TOKENS } from '../engine/boardData';
import { GameSettings, PlayerSetupConfig, TeamId, TokenId } from '../engine/types';
import { OnlineLobbyState } from '../net/p2pManager';
import { formatRupiah } from '../utils/format';
import { TokenIcon } from './Icons';

interface LobbyScreenProps {
  hasSavedGame: boolean;
  initialRoomCode?: string;
  onlineLobby: OnlineLobbyState | null;
  onlineStatus: string;
  onlineError: string | null;
  isOnlineHost: boolean;
  myPeerId: string;
  onStartLocal: (players: PlayerSetupConfig[], settings: GameSettings) => void;
  onResumeSaved: () => void;
  onHostOnline: (hostPlayer: PlayerSetupConfig, settings: GameSettings) => Promise<void>;
  onJoinOnline: (roomCode: string, guestPlayer: PlayerSetupConfig) => Promise<void>;
  onAddOnlineBot: () => void;
  onRemoveOnlinePlayer: (playerId: string) => void;
  onToggleOnlineTeams: (enableTeams: boolean) => void;
  onSetOnlinePlayerTeam: (playerId: string, teamId: TeamId) => void;
  onStartOnlineGame: () => void;
  onLeaveOnline: () => void;
  onOpenRules: () => void;
}

function createDefaultPlayers(): PlayerSetupConfig[] {
  return [
    { id: 'p1', name: 'Pemain 1', tokenId: 'garuda', color: PLAYER_COLORS[0].hex, teamId: 'A', isBot: false },
    { id: 'p2', name: 'Pemain 2', tokenId: 'monas', color: PLAYER_COLORS[1].hex, teamId: 'B', isBot: false },
  ];
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  hasSavedGame,
  initialRoomCode,
  onlineLobby,
  onlineStatus,
  onlineError,
  isOnlineHost,
  myPeerId,
  onStartLocal,
  onResumeSaved,
  onHostOnline,
  onJoinOnline,
  onAddOnlineBot,
  onRemoveOnlinePlayer,
  onToggleOnlineTeams,
  onSetOnlinePlayerTeam,
  onStartOnlineGame,
  onLeaveOnline,
  onOpenRules,
}) => {
  const [tab, setTab] = useState<'local' | 'online'>(initialRoomCode ? 'online' : 'local');
  const [localPlayers, setLocalPlayers] = useState<PlayerSetupConfig[]>(createDefaultPlayers);
  const [settings, setSettings] = useState<GameSettings>({ ...DEFAULT_SETTINGS });

  const [onlineName, setOnlineName] = useState('Pemain Nusantara');
  const [onlineToken, setOnlineToken] = useState<TokenId>('garuda');
  const [onlineColor, setOnlineColor] = useState(PLAYER_COLORS[0].hex);
  const [joinCode, setJoinCode] = useState(initialRoomCode ?? '');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const addLocalPlayer = (asBot: boolean) => {
    if (localPlayers.length >= 4) return;
    const usedTokens = new Set(localPlayers.map((p) => p.tokenId));
    const usedColors = new Set(localPlayers.map((p) => p.color));
    const nextToken = TOKENS.find((t) => !usedTokens.has(t.id))?.id ?? TOKENS[0].id;
    const nextColor =
      PLAYER_COLORS.find((c) => !usedColors.has(c.hex))?.hex ?? PLAYER_COLORS[0].hex;
    const num = localPlayers.length + 1;
    const countA = localPlayers.filter((p) => (p.teamId ?? 'A') === 'A').length;
    const countB = localPlayers.filter((p) => (p.teamId ?? 'A') === 'B').length;
    setLocalPlayers([
      ...localPlayers,
      {
        id: `p${Date.now()}_${num}`,
        name: asBot ? `Bot Nusantara ${num}` : `Pemain ${num}`,
        tokenId: nextToken,
        color: nextColor,
        teamId: countA <= countB ? 'A' : 'B',
        isBot: asBot,
      },
    ]);
  };

  const updatePlayer = (idx: number, patch: Partial<PlayerSetupConfig>) => {
    setLocalPlayers((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  };

  const removeLocalPlayer = (idx: number) => {
    if (localPlayers.length <= 2) return;
    setLocalPlayers((prev) => prev.filter((_, i) => i !== idx));
  };

  const toggleLocalTeams = (enable: boolean) => {
    setSettings((s) => ({ ...s, enableTeams: enable }));
    if (enable) {
      setLocalPlayers((prev) =>
        prev.map((p, idx) => ({ ...p, teamId: p.teamId ?? (idx % 2 === 0 ? 'A' : 'B') }))
      );
    }
  };

  const localHasValidTeams =
    !settings.enableTeams ||
    new Set(localPlayers.map((p) => p.teamId ?? 'A')).size >= 2;

  const onlineHasValidTeams =
    !onlineLobby?.settings.enableTeams ||
    new Set(onlineLobby.players.map((p) => p.teamId ?? 'A')).size >= 2;

  const handleHostClick = async () => {
    setBusy(true);
    try {
      await onHostOnline(
        {
          id: `host_${Date.now()}`,
          name: onlineName.trim() || 'Host Nusantara',
          tokenId: onlineToken,
          color: onlineColor,
          teamId: 'A',
          isBot: false,
        },
        settings
      );
    } finally {
      setBusy(false);
    }
  };

  const handleJoinClick = async () => {
    if (!joinCode.trim()) return;
    setBusy(true);
    try {
      await onJoinOnline(joinCode.trim().toUpperCase(), {
        id: `guest_${Date.now()}`,
        name: onlineName.trim() || 'Tamu Nusantara',
        tokenId: onlineToken,
        color: onlineColor,
        isBot: false,
      });
    } finally {
      setBusy(false);
    }
  };

  const copyShareLink = () => {
    if (!onlineLobby) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${onlineLobby.roomCode}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 h-[100dvh] z-20 flex items-start sm:items-center justify-center p-2.5 sm:p-6 safe-pt safe-pb overflow-y-auto bg-[#1D1A16]/32 backdrop-blur-[3px]">
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-3xl my-auto rounded-2xl atelier-card overflow-hidden relative z-10"
      >
        {/* Editorial Monograph Masthead */}
        <div className="px-5 py-5 sm:px-8 sm:py-6 bg-[#F3EDE2] border-b border-[#1D1A16]/10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.26em] text-[#8C6D3F]">
                Edisi Kolektor Nusantara
              </div>
              <h1 className="font-display font-semibold text-3xl sm:text-4xl text-[#1D1A16] tracking-tight leading-none mt-1">
                Monopoli Nusantara
              </h1>
              <p className="text-xs text-[#6E655B] mt-1.5 hidden sm:block">
                40 Kota &amp; Ikon Indonesia · Papan Kayu Walnut 3D · 2–4 Pemain &amp; Online P2P
              </p>
            </div>

            <div className="flex items-center gap-2">
              {hasSavedGame && !onlineLobby && (
                <button
                  type="button"
                  onClick={onResumeSaved}
                  className="atelier-btn px-3.5 py-2 rounded-xl bg-[#2C241D] text-[#FAF7F1] font-medium text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#D4BC8E]" strokeWidth={1.75} />
                  Lanjutkan Sesi
                </button>
              )}
              <button
                type="button"
                onClick={onOpenRules}
                className="atelier-btn px-3.5 py-2 rounded-xl bg-[#FAF7F1] text-[#1D1A16] font-medium text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <ScrollText className="w-3.5 h-3.5 text-[#8C6D3F]" strokeWidth={1.75} />
                Panduan
              </button>
            </div>
          </div>

          {!onlineLobby && (
            <div className="mt-4 inline-flex w-full sm:w-auto p-1 rounded-xl bg-[#E7E0D3] border border-[#1D1A16]/8">
              <button
                type="button"
                onClick={() => setTab('local')}
                className={`flex-1 sm:flex-none justify-center px-4 py-2 rounded-lg text-xs sm:text-[13px] font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                  tab === 'local'
                    ? 'bg-[#FAF7F1] text-[#1D1A16] shadow-xs'
                    : 'text-[#5C5349] hover:text-[#1D1A16]'
                }`}
              >
                <Users className="w-3.5 h-3.5 text-[#8C6D3F]" strokeWidth={1.8} />
                <span>Lokal &amp; Bot AI</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('online')}
                className={`flex-1 sm:flex-none justify-center px-4 py-2 rounded-lg text-xs sm:text-[13px] font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                  tab === 'online'
                    ? 'bg-[#FAF7F1] text-[#1D1A16] shadow-xs'
                    : 'text-[#5C5349] hover:text-[#1D1A16]'
                }`}
              >
                <Globe className="w-3.5 h-3.5 text-[#8C6D3F]" strokeWidth={1.8} />
                <span>Online Room P2P</span>
              </button>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-4 sm:p-7 bg-[#FAF7F1]">
          {onlineLobby ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-[#F3EDE2] border border-[#B08D57]/35">
                <div>
                  <div className="text-[10.5px] font-semibold text-[#8C6D3F] uppercase tracking-[0.18em] flex items-center gap-1.5">
                    <Wifi className="w-3.5 h-3.5" />
                    Kode Room Online
                  </div>
                  <div className="font-mono-num text-3xl font-semibold tracking-[0.22em] text-[#1D1A16] mt-1">
                    {onlineLobby.roomCode}
                  </div>
                  <div className="text-xs text-[#5C5349] mt-0.5">{onlineStatus}</div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={copyShareLink}
                    className="atelier-btn-primary px-4 py-2 rounded-xl font-medium text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Tautan Disalin' : 'Salin Undangan'}
                  </button>
                  <button
                    type="button"
                    onClick={onLeaveOnline}
                    className="atelier-btn px-3.5 py-2 rounded-xl bg-[#FAF7F1] text-[#8F2D2D] font-medium text-xs cursor-pointer"
                  >
                    Keluar
                  </button>
                </div>
              </div>

              {/* Online Room Mode Tim Toggle / Indicator */}
              <div className="p-3.5 rounded-xl bg-[#F3EDE2]/75 border border-[#1D1A16]/10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[#8C6D3F] shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-[#1D1A16]">
                      Mode Permainan:{' '}
                      {onlineLobby.settings.enableTeams ? 'Mode Tim (Tim A vs Tim B)' : 'Bebas (Tanpa Tim)'}
                    </div>
                    <div className="text-[10.5px] text-[#6E655B]">
                      {onlineLobby.settings.enableTeams
                        ? 'Rekan satu tim bebas sewa di properti tim & menang bersama.'
                        : 'Semua pemain bermain sendiri (individu).'}
                    </div>
                  </div>
                </div>
                {isOnlineHost ? (
                  <div className="inline-flex p-0.5 rounded-lg bg-[#E7E0D3] border border-[#1D1A16]/10 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => onToggleOnlineTeams(false)}
                      className={`px-2.5 py-1 rounded-md cursor-pointer transition-all ${
                        !onlineLobby.settings.enableTeams
                          ? 'bg-[#FAF7F1] text-[#1D1A16] shadow-xs'
                          : 'text-[#5C5349]'
                      }`}
                    >
                      Tanpa Tim
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleOnlineTeams(true)}
                      className={`px-2.5 py-1 rounded-md cursor-pointer transition-all ${
                        onlineLobby.settings.enableTeams
                          ? 'bg-[#2C241D] text-[#FAF7F1] shadow-xs'
                          : 'text-[#5C5349]'
                      }`}
                    >
                      Pilih Tim
                    </button>
                  </div>
                ) : (
                  <span className="px-2.5 py-1 rounded-lg bg-[#FAF7F1] border border-[#1D1A16]/12 text-[11px] font-semibold text-[#5C5349]">
                    {onlineLobby.settings.enableTeams ? 'Mode Tim Aktif' : 'Tanpa Tim'}
                  </span>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display font-semibold text-xl text-[#1D1A16]">
                    Peserta Room ({onlineLobby.players.length}/4)
                  </h3>
                  {isOnlineHost && onlineLobby.players.length < 4 && (
                    <button
                      type="button"
                      onClick={onAddOnlineBot}
                      className="atelier-btn px-3 py-1.5 rounded-xl bg-[#FAF7F1] text-[#1D1A16] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Bot className="w-3.5 h-3.5 text-[#8C6D3F]" />
                      Tambah Bot AI
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {onlineLobby.players.map((p, idx) => {
                    const token = TOKENS.find((t) => t.id === p.tokenId) ?? TOKENS[0];
                    const isMe = p.peerId === myPeerId;
                    const canPickTeam = Boolean(onlineLobby.settings.enableTeams && (isOnlineHost || isMe));
                    const activeTeam: TeamId = p.teamId ?? (idx % 2 === 0 ? 'A' : 'B');
                    return (
                      <div
                        key={p.id}
                        className="flex flex-col gap-2 p-3 rounded-xl atelier-inset"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#FAF7F1] shrink-0"
                              style={{ backgroundColor: p.color }}
                            >
                              <TokenIcon tokenId={p.tokenId} className="w-4.5 h-4.5" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-sm text-[#1D1A16] flex items-center gap-1.5 flex-wrap">
                                <span className="truncate">{p.name}</span>
                                {idx === 0 && (
                                  <span className="px-1.5 py-px rounded bg-[#E7E0D3] text-[#5C5349] text-[9.5px] font-semibold">
                                    Host
                                  </span>
                                )}
                                {isMe && (
                                  <span className="px-1.5 py-px rounded bg-[#1F3A2E] text-[#FAF7F1] text-[9.5px] font-semibold">
                                    Anda
                                  </span>
                                )}
                                {p.isBot && (
                                  <span className="px-1.5 py-px rounded bg-[#E6EEF2] text-[#23395D] text-[9.5px] font-semibold">
                                    AI
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#6E655B]">Pion {token.name}</div>
                            </div>
                          </div>

                          {isOnlineHost && idx > 0 && (
                            <button
                              type="button"
                              onClick={() => onRemoveOnlinePlayer(p.id)}
                              className="p-2 rounded-lg text-[#8F2D2D] hover:bg-[#F4E5E5] cursor-pointer shrink-0"
                              title="Keluarkan"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>

                        {onlineLobby.settings.enableTeams && (
                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#1D1A16]/10">
                            <span className="text-[10.5px] font-medium text-[#6E655B]">Pilih Tim</span>
                            <div className="inline-flex gap-1">
                              {(['A', 'B'] as TeamId[]).map((tid) => {
                                const meta = TEAM_META[tid];
                                const selected = activeTeam === tid;
                                return (
                                  <button
                                    key={tid}
                                    type="button"
                                    disabled={!canPickTeam}
                                    onClick={() => onSetOnlinePlayerTeam(p.id, tid)}
                                    className={`px-2.5 py-0.5 rounded-md text-[10.5px] font-semibold border transition-all ${
                                      canPickTeam ? 'cursor-pointer' : 'cursor-default'
                                    } ${
                                      selected
                                        ? 'text-[#FAF7F1] border-transparent shadow-xs'
                                        : 'bg-[#FAF7F1] border-[#1D1A16]/15 text-[#5C5349] opacity-75 hover:opacity-100'
                                    }`}
                                    style={selected ? { backgroundColor: meta.hex } : undefined}
                                  >
                                    {meta.shortName}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {isOnlineHost ? (
                <button
                  type="button"
                  disabled={onlineLobby.players.length < 2 || !onlineHasValidTeams}
                  onClick={onStartOnlineGame}
                  className="atelier-btn-primary w-full py-3.5 rounded-xl disabled:opacity-40 font-semibold text-sm tracking-[0.08em] uppercase flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current text-[#D4BC8E]" />
                  {onlineLobby.players.length < 2
                    ? 'Minimal 2 Pemain (Undang Teman atau Tambah Bot)'
                    : !onlineHasValidTeams
                      ? 'Minimal 1 Pemain di Tim A dan Tim B'
                      : 'Mulai Permainan Online'}
                </button>
              ) : (
                <div className="p-3.5 rounded-xl atelier-inset text-center text-xs font-medium text-[#5C5349]">
                  Menunggu Host memulai permainan…
                </div>
              )}
            </div>
          ) : tab === 'local' ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="font-display font-semibold text-2xl text-[#1D1A16] leading-tight">
                    Susunan Pemain ({localPlayers.length}/4)
                  </h2>
                  <p className="text-xs text-[#6E655B] mt-0.5">
                    Main bergantian 2–4 pemain di satu perangkat atau lawan Bot AI.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={localPlayers.length >= 4}
                    onClick={() => addLocalPlayer(false)}
                    className="atelier-btn px-3 py-1.5 rounded-xl bg-[#FAF7F1] disabled:opacity-40 text-[#1D1A16] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#1F3A2E]" />
                    Tambah Pemain
                  </button>
                  <button
                    type="button"
                    disabled={localPlayers.length >= 4}
                    onClick={() => addLocalPlayer(true)}
                    className="atelier-btn px-3 py-1.5 rounded-xl bg-[#F3EDE2] disabled:opacity-40 text-[#1D1A16] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Bot className="w-3.5 h-3.5 text-[#8C6D3F]" />
                    Tambah Bot AI
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {localPlayers.map((player, idx) => (
                  <div
                    key={player.id}
                    className="p-3.5 rounded-xl atelier-inset space-y-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className="w-9 h-9 rounded-lg flex items-center justify-center text-[#FAF7F1] shrink-0 shadow-xs"
                        style={{ backgroundColor: player.color }}
                      >
                        <TokenIcon tokenId={player.tokenId} className="w-4.5 h-4.5" />
                      </div>
                      <input
                        type="text"
                        value={player.name}
                        maxLength={18}
                        onChange={(e) => updatePlayer(idx, { name: e.target.value })}
                        placeholder={`Pemain ${idx + 1}`}
                        className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#FAF7F1] border border-[#1D1A16]/15 text-sm font-semibold text-[#1D1A16] focus:outline-none focus:border-[#B08D57]"
                      />
                      <button
                        type="button"
                        onClick={() => updatePlayer(idx, { isBot: !player.isBot })}
                        title="Ubah Manusia / Bot AI"
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 border cursor-pointer transition-colors ${
                          player.isBot
                            ? 'bg-[#2C241D] border-[#2C241D] text-[#FAF7F1]'
                            : 'bg-[#FAF7F1] border-[#1D1A16]/15 text-[#5C5349]'
                        }`}
                      >
                        {player.isBot ? <Bot className="w-3.5 h-3.5 text-[#D4BC8E]" /> : <User className="w-3.5 h-3.5" />}
                        {player.isBot ? 'Bot' : 'Orang'}
                      </button>
                      {localPlayers.length > 2 && (
                        <button
                          type="button"
                          onClick={() => removeLocalPlayer(idx)}
                          title="Hapus Pemain"
                          className="p-1.5 rounded-lg text-[#8F2D2D] hover:bg-[#F4E5E5] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
                      <div className="flex items-center gap-1">
                        {TOKENS.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => updatePlayer(idx, { tokenId: t.id })}
                            title={`${t.name} — ${t.subtitle}`}
                            className={`w-7 h-7 rounded-lg flex items-center justify-center border transition-all cursor-pointer ${
                              player.tokenId === t.id
                                ? 'bg-[#2C241D] border-[#2C241D] text-[#D4BC8E]'
                                : 'bg-[#FAF7F1] border-[#1D1A16]/12 text-[#6E655B] hover:border-[#B08D57]'
                            }`}
                          >
                            <TokenIcon tokenId={t.id} className="w-3.5 h-3.5" />
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {PLAYER_COLORS.map((c) => (
                          <button
                            key={c.hex}
                            type="button"
                            onClick={() => updatePlayer(idx, { color: c.hex })}
                            title={c.name}
                            className={`w-5 h-5 rounded-full transition-transform cursor-pointer ${
                              player.color === c.hex
                                ? 'ring-2 ring-offset-2 ring-offset-[#F3EDE2] ring-[#1D1A16] scale-105'
                                : 'opacity-80 hover:opacity-100'
                            }`}
                            style={{ backgroundColor: c.hex }}
                          />
                        ))}
                      </div>
                    </div>

                    {settings.enableTeams && (
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1D1A16]/10">
                        <span className="text-[10.5px] font-medium text-[#6E655B] inline-flex items-center gap-1">
                          <Shield className="w-3 h-3 text-[#8C6D3F]" />
                          Tim Pemain
                        </span>
                        <div className="inline-flex gap-1">
                          {(['A', 'B'] as TeamId[]).map((tid) => {
                            const meta = TEAM_META[tid];
                            const selected = (player.teamId ?? (idx % 2 === 0 ? 'A' : 'B')) === tid;
                            return (
                              <button
                                key={tid}
                                type="button"
                                onClick={() => updatePlayer(idx, { teamId: tid })}
                                className={`px-2.5 py-0.5 rounded-md text-[10.5px] font-semibold border cursor-pointer transition-all ${
                                  selected
                                    ? 'text-[#FAF7F1] border-transparent shadow-xs'
                                    : 'bg-[#FAF7F1] border-[#1D1A16]/15 text-[#5C5349] hover:border-[#B08D57]'
                                }`}
                                style={selected ? { backgroundColor: meta.hex } : undefined}
                              >
                                {meta.shortName}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Refined House Rules Strip */}
              <div className="p-3.5 rounded-xl bg-[#F3EDE2]/75 border border-[#1D1A16]/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                <div>
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E655B] block mb-1">
                    Modal Awal
                  </label>
                  <select
                    value={settings.startingCash}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, startingCash: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-1.5 rounded-lg bg-[#FAF7F1] border border-[#1D1A16]/15 font-mono-num font-semibold text-[#1D1A16] focus:outline-none focus:border-[#B08D57]"
                  >
                    <option value={10_000_000}>{formatRupiah(10_000_000)} (Cepat)</option>
                    <option value={15_000_000}>{formatRupiah(15_000_000)} (Standar)</option>
                    <option value={20_000_000}>{formatRupiah(20_000_000)} (Santai)</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E655B] block mb-1">
                    Dek Kartu
                  </label>
                  <div className="grid grid-cols-2 p-0.5 rounded-lg bg-[#E7E0D3] border border-[#1D1A16]/10 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setSettings((s) => ({ ...s, cardDeckMode: 'creative' }))}
                      className={`py-1 rounded-md cursor-pointer transition-all ${
                        (settings.cardDeckMode ?? 'creative') === 'creative'
                          ? 'bg-[#2C241D] text-[#FAF7F1] shadow-xs'
                          : 'text-[#5C5349]'
                      }`}
                    >
                      Kreatif
                    </button>
                    <button
                      type="button"
                      onClick={() => setSettings((s) => ({ ...s, cardDeckMode: 'classic' }))}
                      className={`py-1 rounded-md cursor-pointer transition-all ${
                        settings.cardDeckMode === 'classic'
                          ? 'bg-[#FAF7F1] text-[#1D1A16] shadow-xs'
                          : 'text-[#5C5349]'
                      }`}
                    >
                      Klasik
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E655B] block mb-1">
                    Mode Tim
                  </label>
                  <div className="grid grid-cols-2 p-0.5 rounded-lg bg-[#E7E0D3] border border-[#1D1A16]/10 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => toggleLocalTeams(false)}
                      className={`py-1 rounded-md cursor-pointer transition-all ${
                        !settings.enableTeams
                          ? 'bg-[#FAF7F1] text-[#1D1A16] shadow-xs'
                          : 'text-[#5C5349]'
                      }`}
                    >
                      Tanpa Tim
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleLocalTeams(true)}
                      className={`py-1 rounded-md cursor-pointer transition-all ${
                        settings.enableTeams
                          ? 'bg-[#2C241D] text-[#FAF7F1] shadow-xs'
                          : 'text-[#5C5349]'
                      }`}
                    >
                      Pilih Tim
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#FAF7F1] border border-[#1D1A16]/10 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.enableAuctions}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, enableAuctions: e.target.checked }))
                    }
                    className="w-4 h-4 accent-[#1F3A2E]"
                  />
                  <div>
                    <div className="font-semibold text-[#1D1A16]">Lelang Otomatis</div>
                    <div className="text-[10.5px] text-[#6E655B]">Buka lelang saat menolak</div>
                  </div>
                </label>

                <label className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#FAF7F1] border border-[#1D1A16]/10 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.freeParkingJackpot}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, freeParkingJackpot: e.target.checked }))
                    }
                    className="w-4 h-4 accent-[#1F3A2E]"
                  />
                  <div>
                    <div className="font-semibold text-[#1D1A16]">Jackpot Parkir</div>
                    <div className="text-[10.5px] text-[#6E655B]">Pajak jadi dana hadiah</div>
                  </div>
                </label>
              </div>

              <button
                type="button"
                disabled={!localHasValidTeams}
                onClick={() => onStartLocal(localPlayers, settings)}
                className="atelier-btn-primary w-full py-3.5 rounded-xl disabled:opacity-40 font-semibold text-sm sm:text-base tracking-[0.12em] uppercase flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current text-[#D4BC8E]" />
                {localHasValidTeams
                  ? 'Mulai Permainan'
                  : 'Pilih Minimal 1 Pemain di Tim A & Tim B'}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[#EFE9DD] border border-[#B08D57]/30 text-xs text-[#5C5349]">
                <strong className="text-[#1D1A16]">Online Room P2P (WebRTC):</strong> Main bersama
                dari perangkat berbeda menggunakan kode room 6 karakter tanpa perlu mendaftar akun.
              </div>

              {onlineError && (
                <div className="p-3 rounded-xl bg-[#F4E5E5] border border-[#8F2D2D]/30 text-[#8F2D2D] text-xs font-medium">
                  {onlineError}
                </div>
              )}

              <div className="p-4 rounded-xl atelier-inset space-y-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6E655B]">
                  Profil Pemain
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center text-[#FAF7F1]"
                    style={{ backgroundColor: onlineColor }}
                  >
                    <TokenIcon tokenId={onlineToken} className="w-5 h-5" />
                  </div>
                  <input
                    type="text"
                    value={onlineName}
                    maxLength={18}
                    onChange={(e) => setOnlineName(e.target.value)}
                    placeholder="Nama pemain..."
                    className="flex-1 min-w-[180px] px-3.5 py-2 rounded-lg bg-[#FAF7F1] border border-[#1D1A16]/15 text-sm font-semibold text-[#1D1A16] focus:outline-none focus:border-[#B08D57]"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {TOKENS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setOnlineToken(t.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 border cursor-pointer ${
                          onlineToken === t.id
                            ? 'bg-[#2C241D] border-[#2C241D] text-[#D4BC8E]'
                            : 'bg-[#FAF7F1] border-[#1D1A16]/12 text-[#5C5349]'
                        }`}
                      >
                        <TokenIcon tokenId={t.id} className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{t.name}</span>
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {PLAYER_COLORS.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => setOnlineColor(c.hex)}
                        className={`w-5.5 h-5.5 rounded-full cursor-pointer ${
                          onlineColor === c.hex
                            ? 'ring-2 ring-offset-2 ring-offset-[#F3EDE2] ring-[#1D1A16]'
                            : 'opacity-80'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#F3EDE2] border border-[#1D1A16]/10 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="font-display font-semibold text-xl text-[#1D1A16]">
                      Buat Room Baru
                    </h3>
                    <p className="text-xs text-[#6E655B] mt-1">
                      Dapatkan kode room dan tautan undangan untuk 1–3 teman.
                    </p>
                    <div className="mt-2.5 grid grid-cols-2 p-0.5 rounded-lg bg-[#E7E0D3] border border-[#1D1A16]/10 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setSettings((s) => ({ ...s, enableTeams: false }))}
                        className={`py-1.5 rounded-md cursor-pointer transition-all ${
                          !settings.enableTeams
                            ? 'bg-[#FAF7F1] text-[#1D1A16] shadow-xs'
                            : 'text-[#5C5349]'
                        }`}
                      >
                        Tanpa Tim
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettings((s) => ({ ...s, enableTeams: true }))}
                        className={`py-1.5 rounded-md cursor-pointer transition-all ${
                          settings.enableTeams
                            ? 'bg-[#2C241D] text-[#FAF7F1] shadow-xs'
                            : 'text-[#5C5349]'
                        }`}
                      >
                        Pilih Tim (A/B)
                      </button>
                    </div>
                    <div className="mt-2 grid grid-cols-2 p-0.5 rounded-lg bg-[#E7E0D3] border border-[#1D1A16]/10 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setSettings((s) => ({ ...s, cardDeckMode: 'creative' }))}
                        className={`py-1 rounded-md cursor-pointer transition-all ${
                          (settings.cardDeckMode ?? 'creative') === 'creative'
                            ? 'bg-[#2C241D] text-[#FAF7F1] shadow-xs'
                            : 'text-[#5C5349]'
                        }`}
                      >
                        Dek Kreatif
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettings((s) => ({ ...s, cardDeckMode: 'classic' }))}
                        className={`py-1 rounded-md cursor-pointer transition-all ${
                          settings.cardDeckMode === 'classic'
                            ? 'bg-[#FAF7F1] text-[#1D1A16] shadow-xs'
                            : 'text-[#5C5349]'
                        }`}
                      >
                        Dek Klasik
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleHostClick}
                    className="atelier-btn-primary w-full py-2.5 rounded-xl disabled:opacity-45 font-semibold text-xs tracking-wider uppercase cursor-pointer"
                  >
                    {busy ? 'Membuka Room…' : 'Buat Room Online'}
                  </button>
                </div>

                <div className="p-4 rounded-xl bg-[#F3EDE2] border border-[#1D1A16]/10 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="font-display font-semibold text-xl text-[#1D1A16]">
                      Gabung Room Teman
                    </h3>
                    <p className="text-xs text-[#6E655B] mt-1">
                      Masukkan kode room 6 karakter dari Host.
                    </p>
                    <input
                      type="text"
                      value={joinCode}
                      maxLength={8}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="A7K9PQ"
                      className="mt-2.5 w-full px-3 py-2 rounded-lg bg-[#FAF7F1] border border-[#1D1A16]/15 font-mono-num font-semibold text-center text-base tracking-[0.22em] uppercase text-[#1D1A16] focus:outline-none focus:border-[#B08D57]"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busy || joinCode.trim().length < 4}
                    onClick={handleJoinClick}
                    className="atelier-btn-brass w-full py-2.5 rounded-xl disabled:opacity-45 font-semibold text-xs tracking-wider uppercase cursor-pointer"
                  >
                    {busy ? 'Menghubungkan…' : 'Gabung Room'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
