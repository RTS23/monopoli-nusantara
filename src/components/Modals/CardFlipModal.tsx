import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeftRight,
  Bot,
  Compass,
  Dices,
  Gift,
  Hammer,
  MapPin,
  Plane,
  Sparkles,
  Wallet,
} from 'lucide-react';
import {
  BOARD_TILES,
  COLOR_GROUP_META,
  GROUP_TILE_IDS,
  STATION_TILE_IDS,
} from '../../engine/boardData';
import {
  getActivePlayers,
  getEligibleBpnDisputeTiles,
  getEligibleRevitalizeTiles,
  getUnownedPurchasableTiles,
  RUPIAH_UNIT,
} from '../../engine/rules';
import {
  CardResolutionPayload,
  ColorGroup,
  GameState,
  PendingCardState,
  PlayerState,
} from '../../engine/types';
import { formatRupiah, formatRupiahShort } from '../../utils/format';

interface CardFlipModalProps {
  state: GameState;
  pendingCard: PendingCardState;
  player: PlayerState;
  canResolve: boolean;
  onResolve: (payload?: CardResolutionPayload) => void;
}

export const CardFlipModal: React.FC<CardFlipModalProps> = ({
  state,
  pendingCard,
  player,
  canResolve,
  onResolve,
}) => {
  const [flipped, setFlipped] = useState(false);

  const effect = pendingCard.card.effect;
  const unownedTiles = useMemo(() => getUnownedPurchasableTiles(state), [state]);
  const revitalizeTiles = useMemo(
    () => getEligibleRevitalizeTiles(state, player.id),
    [state, player.id]
  );
  const bpnTiles = useMemo(
    () => getEligibleBpnDisputeTiles(state, player.id),
    [state, player.id]
  );
  const otherPlayers = useMemo(
    () => getActivePlayers(state).filter((p) => p.id !== player.id),
    [state, player.id]
  );

  const [selectedTileId, setSelectedTileId] = useState<number>(0);
  const [selectedStationId, setSelectedStationId] = useState<number>(STATION_TILE_IDS[0]);
  const [selectedRevTileId, setSelectedRevTileId] = useState<number>(0);
  const [selectedGroup, setSelectedGroup] = useState<ColorGroup>('green');
  const [selectedTargetPlayerId, setSelectedTargetPlayerId] = useState<string>('');

  useEffect(() => {
    setFlipped(false);
    const timer = window.setTimeout(() => setFlipped(true), 240);
    return () => window.clearTimeout(timer);
  }, [pendingCard.card.id]);

  useEffect(() => {
    if (unownedTiles.length > 0) setSelectedTileId(unownedTiles[0].id);
    if (revitalizeTiles.length > 0) setSelectedRevTileId(revitalizeTiles[0].id);
    if (otherPlayers.length > 0) setSelectedTargetPlayerId(otherPlayers[0].id);
    // Default festival group to a group the player owns at least 1 of
    const ownedGroup = (Object.keys(GROUP_TILE_IDS) as ColorGroup[]).find((g) =>
      GROUP_TILE_IDS[g].some((id) => state.properties[id]?.ownerId === player.id)
    );
    setSelectedGroup(ownedGroup ?? 'green');
  }, [pendingCard.card.id, unownedTiles, revitalizeTiles, otherPlayers, state.properties, player.id]);

  const isChance = pendingCard.deck === 'chance';

  const renderInteractiveControls = () => {
    if (!canResolve) {
      return (
        <div className="py-2.5 text-center text-xs font-medium text-[#6E655B] flex items-center justify-center gap-1.5">
          {player.isBot && <Bot className="w-4 h-4 text-[#8C6D3F]" />}
          <span>
            {player.isBot
              ? `${player.name} membaca kartu…`
              : `Menunggu ${player.name} melanjutkan…`}
          </span>
        </div>
      );
    }

    if (effect.type === 'choice_investor') {
      return (
        <div className="space-y-2.5 text-left">
          <button
            type="button"
            onClick={() => onResolve({ option: 'A' })}
            className="atelier-btn-primary w-full py-2.5 px-3.5 rounded-xl font-semibold text-xs flex items-center justify-between gap-2 cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-[#D4BC8E]" />
              Opsi A: Ambil Hibah Tunai
            </span>
            <span className="font-mono-num text-[#E6C98B]">
              +{formatRupiahShort(effect.grantAmount)}
            </span>
          </button>

          <div className="p-2.5 rounded-xl bg-[#F3EDE2] border border-[#B08D57]/35 space-y-2">
            <div className="text-[10.5px] font-semibold text-[#1D1A16] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#8C6D3F]" />
              Opsi B: Terbang ke Kota Kosong
            </div>
            {unownedTiles.length > 0 ? (
              <>
                <select
                  value={selectedTileId}
                  onChange={(e) => setSelectedTileId(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#FAF7F1] border border-[#1D1A16]/15 text-xs font-medium text-[#1D1A16]"
                >
                  {unownedTiles.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({formatRupiahShort(t.price ?? 0)})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onResolve({ option: 'B', tileId: selectedTileId })}
                  className="atelier-btn-brass w-full py-2 rounded-lg font-semibold text-xs cursor-pointer"
                >
                  Terbang ke {BOARD_TILES[selectedTileId]?.shortName ?? 'Kota'}
                </button>
              </>
            ) : (
              <div className="text-[11px] text-[#847A6E] italic">
                Semua kota sudah dimiliki — pilih Opsi A.
              </div>
            )}
          </div>
        </div>
      );
    }

    if (effect.type === 'choice_flight') {
      return (
        <div className="space-y-2.5 text-left">
          <div className="p-2.5 rounded-xl bg-[#F3EDE2] border border-[#B08D57]/35 space-y-2">
            <div className="text-[10.5px] font-semibold text-[#1D1A16] flex items-center gap-1.5">
              <Plane className="w-3.5 h-3.5 text-[#8C6D3F]" />
              Opsi A: Pilih Tujuan Transportasi
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {STATION_TILE_IDS.map((sid) => {
                const st = BOARD_TILES[sid];
                const ownerId = state.properties[sid]?.ownerId;
                const active = selectedStationId === sid;
                return (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => setSelectedStationId(sid)}
                    className={`px-2 py-1.5 rounded-lg text-[10.5px] font-semibold border text-left truncate cursor-pointer transition-all ${
                      active
                        ? 'bg-[#2C241D] text-[#FAF7F1] border-[#2C241D]'
                        : 'bg-[#FAF7F1] text-[#1D1A16] border-[#1D1A16]/12 hover:border-[#B08D57]'
                    }`}
                  >
                    <div className="truncate">{st.shortName}</div>
                    <div className={`text-[9px] font-normal ${active ? 'text-[#D4BC8E]' : 'text-[#847A6E]'}`}>
                      {!ownerId
                        ? 'Tersedia'
                        : ownerId === player.id
                          ? 'Milikmu'
                          : 'Milik lawan'}
                    </div>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => onResolve({ option: 'A', tileId: selectedStationId })}
              className="atelier-btn-primary w-full py-2 rounded-lg font-semibold text-xs cursor-pointer"
            >
              Terbang ke {BOARD_TILES[selectedStationId]?.shortName}
            </button>
          </div>

          <button
            type="button"
            onClick={() => onResolve({ option: 'B' })}
            className="atelier-btn w-full py-2.5 px-3.5 rounded-xl bg-[#F3EDE2] text-[#1D1A16] font-semibold text-xs flex items-center justify-between cursor-pointer"
          >
            <span>Opsi B: Batal &amp; Ambil Refund</span>
            <span className="font-mono-num text-[#1F3A2E]">
              +{formatRupiahShort(effect.refundAmount)}
            </span>
          </button>
        </div>
      );
    }

    if (effect.type === 'choice_revitalize') {
      return (
        <div className="space-y-2.5 text-left">
          <div className="p-2.5 rounded-xl bg-[#F3EDE2] border border-[#B08D57]/35 space-y-2">
            <div className="text-[10.5px] font-semibold text-[#1D1A16] flex items-center gap-1.5">
              <Hammer className="w-3.5 h-3.5 text-[#1F3A2E]" />
              Opsi A: Bangun +1 Rumah/Hotel GRATIS
            </div>
            {revitalizeTiles.length > 0 ? (
              <>
                <select
                  value={selectedRevTileId}
                  onChange={(e) => setSelectedRevTileId(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#FAF7F1] border border-[#1D1A16]/15 text-xs font-medium text-[#1D1A16]"
                >
                  {revitalizeTiles.map((t) => {
                    const lvl = state.properties[t.id]?.houses ?? 0;
                    return (
                      <option key={t.id} value={t.id}>
                        {t.name} ({lvl === 4 ? 'Upgrade Hotel' : `Rumah ke-${lvl + 1}`})
                      </option>
                    );
                  })}
                </select>
                <button
                  type="button"
                  onClick={() => onResolve({ option: 'A', tileId: selectedRevTileId })}
                  className="atelier-btn-primary w-full py-2 rounded-lg font-semibold text-xs cursor-pointer"
                >
                  Bangun Gratis di {BOARD_TILES[selectedRevTileId]?.shortName}
                </button>
              </>
            ) : (
              <div className="text-[11px] text-[#847A6E] italic">
                Belum ada properti siap bangun — pilih Opsi B.
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onResolve({ option: 'B' })}
            className="atelier-btn-brass w-full py-2.5 px-3.5 rounded-xl font-semibold text-xs flex items-center justify-between cursor-pointer"
          >
            <span>Opsi B: Cairkan Dana Tunai</span>
            <span className="font-mono-num text-[#E6C98B]">
              +{formatRupiahShort(effect.cashAmount)}
            </span>
          </button>
        </div>
      );
    }

    if (effect.type === 'choice_audit_donation') {
      const taxAmount =
        Math.round((player.cash * (effect.taxPercent / 100)) / RUPIAH_UNIT) * RUPIAH_UNIT;
      const donateTotal = otherPlayers.length * effect.donationPerPlayer;
      return (
        <div className="space-y-2 text-left">
          <button
            type="button"
            onClick={() => onResolve({ option: 'A' })}
            className="atelier-btn w-full py-2.5 px-3.5 rounded-xl bg-[#F4E5E5] border-[#8F2D2D]/25 text-[#8F2D2D] font-semibold text-xs flex items-center justify-between cursor-pointer"
          >
            <span>Opsi A: Bayar Pajak {effect.taxPercent}% ke Bank</span>
            <span className="font-mono-num">-{formatRupiahShort(taxAmount)}</span>
          </button>
          <button
            type="button"
            onClick={() => onResolve({ option: 'B' })}
            className="atelier-btn-primary w-full py-2.5 px-3.5 rounded-xl font-semibold text-xs flex items-center justify-between cursor-pointer"
          >
            <span>
              Opsi B: Donasi {formatRupiahShort(effect.donationPerPlayer)} × {otherPlayers.length} pemain
            </span>
            <span className="font-mono-num text-[#E6C98B]">-{formatRupiahShort(donateTotal)}</span>
          </button>
        </div>
      );
    }

    if (effect.type === 'board_event' && effect.requiresGroupPick) {
      return (
        <div className="space-y-2.5 text-left">
          <div className="text-[10.5px] font-semibold text-[#5C5349] uppercase tracking-wider">
            Pilih Komplek Warna (+50% Sewa · {effect.rounds} Putaran)
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(Object.keys(COLOR_GROUP_META) as ColorGroup[]).map((g) => {
              const meta = COLOR_GROUP_META[g];
              const active = selectedGroup === g;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => setSelectedGroup(g)}
                  className={`px-2 py-1.5 rounded-lg text-[10px] font-semibold border flex items-center gap-1.5 truncate cursor-pointer transition-all ${
                    active
                      ? 'bg-[#2C241D] text-[#FAF7F1] border-[#2C241D]'
                      : 'bg-[#FAF7F1] text-[#1D1A16] border-[#1D1A16]/12 hover:border-[#B08D57]'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: meta.hex }}
                  />
                  <span className="truncate">{meta.name}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => onResolve({ colorGroup: selectedGroup })}
            className="atelier-btn-primary w-full py-2.5 rounded-xl font-semibold text-xs tracking-wider uppercase cursor-pointer"
          >
            Aktifkan Festival · {COLOR_GROUP_META[selectedGroup].name}
          </button>
        </div>
      );
    }

    if (effect.type === 'swap_position') {
      return (
        <div className="space-y-2.5 text-left">
          <div className="text-[10.5px] font-semibold text-[#5C5349] uppercase tracking-wider flex items-center gap-1.5">
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#8C6D3F]" />
            Pilih Pemain untuk Tukar Posisi
          </div>
          <div className="space-y-1.5">
            {otherPlayers.map((op) => {
              const active = selectedTargetPlayerId === op.id;
              return (
                <button
                  key={op.id}
                  type="button"
                  onClick={() => setSelectedTargetPlayerId(op.id)}
                  className={`w-full px-3 py-2 rounded-xl border text-xs flex items-center justify-between cursor-pointer transition-all ${
                    active
                      ? 'bg-[#2C241D] text-[#FAF7F1] border-[#2C241D]'
                      : 'bg-[#F3EDE2] text-[#1D1A16] border-[#1D1A16]/12 hover:border-[#B08D57]'
                  }`}
                >
                  <span className="flex items-center gap-2 font-semibold">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: op.color }}
                    />
                    {op.name}
                  </span>
                  <span className={`text-[11px] ${active ? 'text-[#D4BC8E]' : 'text-[#6E655B]'}`}>
                    di {BOARD_TILES[op.position]?.shortName}
                  </span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => onResolve({ targetPlayerId: selectedTargetPlayerId })}
            className="atelier-btn-primary w-full py-2.5 rounded-xl font-semibold text-xs tracking-wider uppercase cursor-pointer"
          >
            Tukar Posisi Sekarang
          </button>
        </div>
      );
    }

    if (effect.type === 'choice_bpn_dispute' && bpnTiles.length > 0) {
      return (
        <div className="space-y-2 text-left">
          <button
            type="button"
            onClick={() => onResolve({ option: 'A' })}
            className="atelier-btn-primary w-full py-2.5 px-3.5 rounded-xl font-semibold text-xs flex items-center justify-between cursor-pointer"
          >
            <span>Opsi A: Bayar Biaya Administrasi</span>
            <span className="font-mono-num text-[#E6C98B]">
              -{formatRupiah(effect.adminFee)}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onResolve({ option: 'B' })}
            className="atelier-btn w-full py-2.5 px-3.5 rounded-xl bg-[#F4E5E5] border-[#8F2D2D]/25 text-[#8F2D2D] font-semibold text-xs cursor-pointer"
          >
            Opsi B: 1 Properti Kosong Terkena Hipotek Sementara
          </button>
        </div>
      );
    }

    if (effect.type === 'startup_dice') {
      return (
        <button
          type="button"
          onClick={() => onResolve()}
          className="atelier-btn-brass w-full py-3 rounded-xl font-semibold text-xs sm:text-sm tracking-[0.08em] uppercase flex items-center justify-center gap-2 cursor-pointer"
        >
          <Dices className="w-4 h-4 text-[#E6C98B]" />
          Lempar Dadu Startup!
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={() => onResolve()}
        className="atelier-btn-primary w-full py-3 rounded-xl font-semibold text-xs sm:text-sm tracking-[0.08em] uppercase cursor-pointer"
      >
        Terapkan &amp; Lanjutkan
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-40 bg-[#1D1A16]/45 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="card-perspective w-full max-w-sm">
        <AnimatePresence mode="wait">
          {!flipped ? (
            <motion.div
              key="back"
              initial={{ scale: 0.86, y: 20, rotateY: 0 }}
              animate={{ scale: 1, y: 0, rotateY: 0 }}
              exit={{ rotateY: 90, opacity: 0.6 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className={`relative w-full min-h-[320px] rounded-2xl border border-[#C5A467] shadow-[0_24px_50px_-12px_rgba(20,16,12,0.45)] flex flex-col items-center justify-center p-7 text-center ${
                isChance ? 'bg-[#1E2E47] text-[#F6EFE2]' : 'bg-[#7E352B] text-[#F6EFE2]'
              }`}
            >
              <div className="absolute inset-3 rounded-xl border border-[#C5A467]/45 pointer-events-none" />
              <div className="w-16 h-16 rounded-full border border-[#C5A467] flex items-center justify-center mb-4">
                {isChance ? (
                  <Compass className="w-8 h-8 text-[#E6C98B]" strokeWidth={1.5} />
                ) : (
                  <Gift className="w-8 h-8 text-[#E6C98B]" strokeWidth={1.5} />
                )}
              </div>
              <div className="font-display font-semibold text-3xl uppercase tracking-[0.14em]">
                {isChance ? 'Kesempatan' : 'Dana Umum'}
              </div>
              <p className="text-[10px] font-medium opacity-75 mt-2 tracking-[0.26em] uppercase">
                Monopoli Nusantara
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="front"
              initial={{ rotateY: -90, opacity: 0.5 }}
              animate={{ rotateY: 0, opacity: 1 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-2xl atelier-card overflow-hidden flex flex-col max-h-[86dvh]"
            >
              <div
                className={`px-5 py-4 text-center border-b-2 border-[#C5A467] shrink-0 ${
                  isChance ? 'bg-[#1E2E47] text-[#F6EFE2]' : 'bg-[#7E352B] text-[#F6EFE2]'
                }`}
              >
                <div className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#E6C98B]">
                  {isChance ? <Compass className="w-3.5 h-3.5" /> : <Gift className="w-3.5 h-3.5" />}
                  {isChance ? 'Kartu Kesempatan' : 'Kartu Dana Umum'}
                </div>
                <div className="text-xs font-medium opacity-90 mt-0.5">Untuk {player.name}</div>
              </div>

              <div className="p-5 sm:p-6 flex flex-col items-center text-center bg-[#FAF7F1] overflow-y-auto custom-scroll">
                {pendingCard.card.badge && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EFE7D4] border border-[#C5A467]/60 text-[10px] font-semibold uppercase tracking-wider text-[#6E5329] mb-2.5">
                    <Sparkles className="w-3 h-3 text-[#8C6D3F]" />
                    {pendingCard.card.badge}
                  </span>
                )}
                <h3 className="font-display font-semibold text-2xl sm:text-[26px] text-[#1D1A16] leading-snug">
                  {pendingCard.card.title}
                </h3>
                <div className="w-12 h-px bg-[#C5A467] my-3" />
                <p className="text-xs sm:text-sm text-[#5C5349] leading-relaxed">
                  {pendingCard.card.description}
                </p>

                <div className="w-full mt-5">{renderInteractiveControls()}</div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
