import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Banknote,
  Building2,
  Crown,
  Droplets,
  Home,
  KeyRound,
  Lock,
  MapPin,
  Minus,
  Plus,
  RotateCw,
  Train,
  Unlock,
  X,
  Zap,
} from 'lucide-react';
import {
  BOARD_TILES,
  COLOR_GROUP_META,
  STATION_TILE_IDS,
  TEAM_META,
  UTILITY_TILE_IDS,
} from '../../engine/boardData';
import {
  calculateRent,
  canBuildHouse,
  canMortgage,
  canSellHouse,
  canSellProperty,
  canUnmortgage,
  getBankBuildingsRemaining,
  getPlayerNetWorth,
  getPlayerProperties,
  getSellPropertyValue,
  getUnmortgageCost,
  ownsFullGroup,
} from '../../engine/rules';
import { GameAction, GameState } from '../../engine/types';
import { formatRupiah, formatRupiahShort } from '../../utils/format';
import { CityPostcard } from '../CityPostcard';
import { TokenIcon } from '../Icons';

interface PropertyManagerModalProps {
  state: GameState;
  playerId: string;
  controllablePlayerId?: string | null;
  debtMode?: boolean;
  onDispatch: (action: GameAction) => void;
  onClose: () => void;
}

interface AssetDeedCardProps {
  state: GameState;
  tileId: number;
  ownerId: string;
  ownerColor: string;
  index: number;
  canManage: boolean;
  debtMode: boolean;
  onDispatch: (action: GameAction) => void;
}

const AssetDeedCard: React.FC<AssetDeedCardProps> = ({
  state,
  tileId,
  ownerId,
  ownerColor,
  index,
  canManage,
  debtMode,
  onDispatch,
}) => {
  const [flipped, setFlipped] = useState(false);

  const tile = BOARD_TILES[tileId];
  const prop = state.properties[tileId];
  if (!tile || !prop) return null;

  const groupMeta = tile.group ? COLOR_GROUP_META[tile.group] : null;
  const headerBg = groupMeta
    ? groupMeta.hex
    : tile.kind === 'station'
      ? '#3B332B'
      : '#4C6B7C';
  const headerText = groupMeta ? groupMeta.textHex : '#FAF7F1';

  const fullSet = tile.group ? ownsFullGroup(state, ownerId, tile.group) : false;
  const ownedStations =
    tile.kind === 'station'
      ? STATION_TILE_IDS.filter((id) => state.properties[id]?.ownerId === ownerId).length
      : 0;
  const ownedUtilities =
    tile.kind === 'utility'
      ? UTILITY_TILE_IDS.filter((id) => state.properties[id]?.ownerId === ownerId).length
      : 0;

  const liveRent = prop.mortgaged ? 0 : calculateRent(state, tileId, 7);

  const activeTierLabel = (() => {
    if (prop.mortgaged) return 'Sedang Dihipotek';
    if (tile.kind === 'property') {
      const monoSuffix = fullSet ? ' · Monopoli 2×' : '';
      if (prop.houses === 5) return `Grand Hotel${monoSuffix}`;
      if (prop.houses > 0) return `${prop.houses} Rumah Joglo${monoSuffix}`;
      return fullSet ? 'Tanah Kosong · Monopoli 2×' : 'Tarif Tanah Kosong';
    }
    if (tile.kind === 'station') return `Tarif ${ownedStations} Stasiun`;
    return ownedUtilities >= 2 ? 'Tarif 2 Utilitas (10×)' : 'Tarif 1 Utilitas (4×)';
  })();

  const buildCheck = debtMode
    ? { allowed: false, reason: 'Lunasi utang terlebih dahulu.' }
    : canBuildHouse(state, ownerId, tileId);
  const sellCheck = canSellHouse(state, ownerId, tileId);
  const mortgageCheck = canMortgage(state, ownerId, tileId);
  const unmortgageCheck = debtMode
    ? { allowed: false, reason: 'Lunasi utang terlebih dahulu.' }
    : canUnmortgage(state, ownerId, tileId);
  const sellPropCheck = canSellProperty(state, ownerId, tileId);

  const hasHotel = tile.kind === 'property' && prop.houses === 5;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        delay: Math.min(index * 0.055, 0.35),
        type: 'spring',
        stiffness: 320,
        damping: 26,
      }}
      whileHover={{ y: -4, transition: { duration: 0.18 } }}
      style={{ perspective: 1100 }}
      className="relative"
    >
      <AnimatePresence mode="wait" initial={false}>
        {!flipped ? (
          /* ================= FRONT FACE: PHYSICAL COLLECTOR DEED CARD ================= */
          <motion.div
            key="front"
            initial={{ rotateY: -88, opacity: 0.4 }}
            animate={{ rotateY: 0, opacity: 1 }}
            exit={{ rotateY: 88, opacity: 0.4 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={`relative rounded-2xl overflow-hidden border transition-shadow flex flex-col ${
              prop.mortgaged
                ? 'bg-[#F8F1F0] border-[#8F2D2D]/35 shadow-sm'
                : hasHotel
                  ? 'bg-[#FAF7F1] border-[#C5A467] shadow-[0_14px_32px_-12px_rgba(143,45,45,0.28)]'
                  : 'bg-[#FAF7F1] border-[#1D1A16]/14 shadow-[0_12px_28px_-12px_rgba(29,24,18,0.22)]'
            }`}
          >
            {/* Owner signature vertical spine */}
            <span
              className="absolute left-0 top-0 bottom-0 w-1.5 z-20"
              style={{ backgroundColor: ownerColor }}
            />

            {/* Deed Header */}
            <div
              className="pl-4 pr-3 py-2.5 border-b-2 border-[#C5A467] flex items-start justify-between gap-2"
              style={{ backgroundColor: headerBg, color: headerText }}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h4 className="font-display font-semibold text-xl leading-tight truncate">
                    {tile.name}
                  </h4>
                  {fullSet && !prop.mortgaged && (
                    <span className="px-1.5 py-px rounded bg-[#FAF7F1]/22 border border-[#FAF7F1]/35 text-[8.5px] font-semibold uppercase tracking-wider shrink-0">
                      Monopoli
                    </span>
                  )}
                </div>
                {tile.province ? (
                  <div className="inline-flex items-center gap-1 text-[10px] opacity-85 mt-0.5">
                    <MapPin className="w-2.5 h-2.5 shrink-0" />
                    <span className="truncate">{tile.province}</span>
                  </div>
                ) : (
                  <div className="text-[9.5px] uppercase tracking-[0.16em] opacity-85 mt-0.5">
                    {tile.kind === 'station' ? 'Transportasi' : 'Utilitas Nusantara'}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setFlipped(true)}
                title="Balik kartu untuk daftar tarif lengkap"
                className="px-2 py-1 rounded-lg bg-[#FAF7F1]/18 hover:bg-[#FAF7F1]/30 border border-[#FAF7F1]/30 text-[10px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
              >
                <RotateCw className="w-3 h-3" />
                Tarif
              </button>
            </div>

            {/* Card Visual + Building Status + Live Rent */}
            <div className="pl-4 pr-3 py-3 space-y-2.5 flex-1 flex flex-col">
              {/* Artwork / Crest */}
              <button
                type="button"
                onClick={() => setFlipped(true)}
                className="relative w-full text-left rounded-xl overflow-hidden cursor-pointer group"
                title="Ketuk kartu untuk melihat tabel tarif lengkap"
              >
                {tile.kind === 'property' ? (
                  <div className={prop.mortgaged ? 'opacity-45 grayscale' : ''}>
                    <CityPostcard
                      tileId={tile.id}
                      className="h-[92px] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                ) : (
                  <div
                    className={`h-[78px] rounded-xl atelier-inset flex flex-col items-center justify-center gap-1 ${
                      prop.mortgaged ? 'opacity-50 grayscale' : ''
                    }`}
                  >
                    <div className="w-9 h-9 rounded-lg bg-[#EFE7D4] border border-[#C5A467]/60 text-[#8C6D3F] flex items-center justify-center">
                      {tile.kind === 'station' ? (
                        <Train className="w-4.5 h-4.5" strokeWidth={1.7} />
                      ) : tile.id === 12 ? (
                        <Zap className="w-4.5 h-4.5" strokeWidth={1.7} />
                      ) : (
                        <Droplets className="w-4.5 h-4.5" strokeWidth={1.7} />
                      )}
                    </div>
                    <span className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[#8C6D3F]">
                      {tile.kind === 'station' ? 'Jaringan Kereta & Pelabuhan' : 'Layanan Publik'}
                    </span>
                  </div>
                )}

                {prop.mortgaged && (
                  <div className="absolute inset-0 flex items-center justify-center bg-[#1D1A16]/15">
                    <span className="px-3 py-1 rounded-lg bg-[#8F2D2D] border border-[#FAF7F1]/60 text-[#FAF7F1] text-[10px] font-bold uppercase tracking-[0.2em] shadow-md -rotate-3">
                      Dihipotek
                    </span>
                  </div>
                )}
              </button>

              {/* Building / Ownership Tier Row */}
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-[#6E655B] font-medium">Status Bangunan</span>
                {tile.kind === 'property' ? (
                  hasHotel ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#8F2D2D] text-[#F6E6C2] font-semibold text-[10.5px] shadow-xs">
                      <Crown className="w-3 h-3 text-[#E6C98B]" />
                      1 Grand Hotel
                    </span>
                  ) : prop.houses > 0 ? (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#1F3A2E]">
                      <span className="inline-flex items-center gap-0.5">
                        {[1, 2, 3, 4].map((slot) => (
                          <span
                            key={slot}
                            className={`w-4 h-4 rounded flex items-center justify-center ${
                              slot <= prop.houses
                                ? 'bg-[#1F3A2E] text-[#E6C98B]'
                                : 'bg-[#E9E2D4] text-[#9E9384]'
                            }`}
                          >
                            <Home className="w-2.5 h-2.5" />
                          </span>
                        ))}
                      </span>
                      <span className="text-[10.5px]">{prop.houses} Rumah</span>
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-[#EFE9DD] text-[#5C5349] font-medium text-[10.5px]">
                      Tanah Kosong
                    </span>
                  )
                ) : tile.kind === 'station' ? (
                  <span className="px-2 py-0.5 rounded-full bg-[#EFE9DD] text-[#1D1A16] font-semibold text-[10.5px]">
                    {ownedStations}/4 Stasiun
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-[#EFE9DD] text-[#1D1A16] font-semibold text-[10.5px]">
                    {ownedUtilities}/2 Utilitas
                  </span>
                )}
              </div>

              {/* LIVE CURRENT RENT HIGHLIGHT */}
              <div
                className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 ${
                  prop.mortgaged
                    ? 'bg-[#F4E5E5] border-[#8F2D2D]/25'
                    : hasHotel
                      ? 'bg-gradient-to-r from-[#F6EBE6] to-[#F3E9D6] border-[#C5A467]/70'
                      : 'bg-[#E4EFE9] border-[#1F3A2E]/22'
                }`}
              >
                <div className="min-w-0">
                  <div
                    className={`text-[9px] font-bold uppercase tracking-[0.16em] ${
                      prop.mortgaged
                        ? 'text-[#8F2D2D]'
                        : hasHotel
                          ? 'text-[#8F2D2D]'
                          : 'text-[#1F3A2E]'
                    }`}
                  >
                    Sewa Saat Ini
                  </div>
                  <div className="text-[10px] text-[#5C5349] truncate mt-0.5">{activeTierLabel}</div>
                </div>
                <div className="text-right shrink-0">
                  {prop.mortgaged ? (
                    <div className="font-mono-num font-bold text-sm text-[#8F2D2D]">Rp 0</div>
                  ) : tile.kind === 'utility' ? (
                    <div>
                      <div className="font-mono-num font-bold text-sm text-[#1F3A2E]">
                        {ownedUtilities >= 2 ? '10× Dadu' : '4× Dadu'}
                      </div>
                      <div className="font-mono-num text-[9.5px] text-[#5C5349]">
                        ~{formatRupiahShort(liveRent)}
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`font-mono-num font-bold text-sm ${
                        hasHotel ? 'text-[#8F2D2D]' : 'text-[#1F3A2E]'
                      }`}
                    >
                      {formatRupiah(liveRent)}
                    </div>
                  )}
                </div>
              </div>

              {/* Footer: Management Controls (when own turn) or Read-Only Value Info */}
              {canManage ? (
                <div className="pt-1.5 mt-auto border-t border-[#1D1A16]/10 flex flex-wrap items-center gap-1.5">
                  {tile.kind === 'property' && !debtMode && (
                    <button
                      type="button"
                      disabled={!buildCheck.allowed}
                      title={buildCheck.reason ?? 'Bangun Rumah / Grand Hotel'}
                      onClick={() => onDispatch({ type: 'BUILD_HOUSE', playerId: ownerId, tileId })}
                      className="atelier-btn-primary px-2.5 py-1.5 rounded-lg disabled:opacity-35 font-semibold text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3 text-[#D4BC8E]" />
                      {prop.houses === 4 ? 'Hotel' : 'Rumah'}
                    </button>
                  )}

                  {tile.kind === 'property' && prop.houses > 0 && (
                    <button
                      type="button"
                      disabled={!sellCheck.allowed}
                      title={sellCheck.reason ?? 'Jual 1 Bangunan (+50%)'}
                      onClick={() => onDispatch({ type: 'SELL_HOUSE', playerId: ownerId, tileId })}
                      className="atelier-btn px-2.5 py-1.5 rounded-lg bg-[#FAF7F1] disabled:opacity-35 text-[#1D1A16] font-semibold text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                      Jual Bangunan
                    </button>
                  )}

                  {!prop.mortgaged ? (
                    <>
                      <button
                        type="button"
                        disabled={!mortgageCheck.allowed}
                        title={mortgageCheck.reason ?? 'Hipotek properti'}
                        onClick={() =>
                          onDispatch({ type: 'MORTGAGE_PROPERTY', playerId: ownerId, tileId })
                        }
                        className="atelier-btn px-2 py-1.5 rounded-lg bg-[#F4E5E5] disabled:opacity-35 text-[#8F2D2D] font-semibold text-[10.5px] flex items-center gap-1 cursor-pointer"
                      >
                        <Lock className="w-3 h-3" />
                        Hipotek (+{formatRupiahShort(tile.mortgageValue ?? 0)})
                      </button>
                      <button
                        type="button"
                        disabled={!sellPropCheck.allowed}
                        title={sellPropCheck.reason ?? 'Jual properti kembali ke Bank (+50%)'}
                        onClick={() =>
                          onDispatch({ type: 'SELL_PROPERTY', playerId: ownerId, tileId })
                        }
                        className="atelier-btn px-2 py-1.5 rounded-lg bg-[#F3EDE2] disabled:opacity-35 text-[#1D1A16] font-semibold text-[10.5px] flex items-center gap-1 cursor-pointer"
                      >
                        <Banknote className="w-3 h-3 text-[#8C6D3F]" />
                        Jual (+{formatRupiahShort(getSellPropertyValue(tile))})
                      </button>
                    </>
                  ) : (
                    !debtMode && (
                      <>
                        <button
                          type="button"
                          disabled={!unmortgageCheck.allowed}
                          title={unmortgageCheck.reason ?? 'Tebus hipotek'}
                          onClick={() =>
                            onDispatch({ type: 'UNMORTGAGE_PROPERTY', playerId: ownerId, tileId })
                          }
                          className="atelier-btn px-2.5 py-1.5 rounded-lg bg-[#E4EFE9] disabled:opacity-35 text-[#1F3A2E] font-semibold text-[11px] flex items-center gap-1 cursor-pointer"
                        >
                          <Unlock className="w-3 h-3" />
                          Tebus (-{formatRupiahShort(getUnmortgageCost(tile))})
                        </button>
                        {(state.players.find((p) => p.id === ownerId)?.powerCards ?? []).includes(
                          'kpr_subsidy'
                        ) && (
                          <button
                            type="button"
                            disabled={!canUnmortgage(state, ownerId, tileId, true).allowed}
                            title="Pakai Subsidi KPR 0% (tanpa bunga 10%)"
                            onClick={() =>
                              onDispatch({
                                type: 'UNMORTGAGE_PROPERTY',
                                playerId: ownerId,
                                tileId,
                                useSubsidy: true,
                              })
                            }
                            className="atelier-btn px-2 py-1.5 rounded-lg bg-[#EFE7D4] border-[#C5A467] disabled:opacity-35 text-[#6E5329] font-semibold text-[10.5px] flex items-center gap-1 cursor-pointer"
                          >
                            <Unlock className="w-3 h-3" />
                            Subsidi 0% (-{formatRupiahShort(getUnmortgageCost(tile, true))})
                          </button>
                        )}
                      </>
                    )
                  )}
                </div>
              ) : (
                <div className="pt-1.5 mt-auto border-t border-[#1D1A16]/10 flex items-center justify-between text-[10.5px] text-[#6E655B]">
                  <span>
                    Harga Beli{' '}
                    <strong className="font-mono-num text-[#1D1A16]">
                      {formatRupiahShort(tile.price ?? 0)}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setFlipped(true)}
                    className="text-[#8C6D3F] font-semibold hover:underline cursor-pointer"
                  >
                    Lihat Tarif Lengkap →
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        ) : (
          /* ================= BACK FACE: COMPLETE ARCHIVAL RENT SCHEDULE ================= */
          <motion.div
            key="back"
            initial={{ rotateY: 88, opacity: 0.4 }}
            animate={{ rotateY: 0, opacity: 1 }}
            exit={{ rotateY: -88, opacity: 0.4 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative rounded-2xl overflow-hidden border border-[#C5A467] bg-[#FAF7F1] shadow-[0_14px_32px_-12px_rgba(29,24,18,0.28)] flex flex-col"
          >
            <span
              className="absolute left-0 top-0 bottom-0 w-1.5 z-20"
              style={{ backgroundColor: ownerColor }}
            />
            <div
              className="pl-4 pr-3 py-2.5 border-b-2 border-[#C5A467] flex items-center justify-between gap-2"
              style={{ backgroundColor: headerBg, color: headerText }}
            >
              <div className="min-w-0">
                <div className="text-[9px] uppercase tracking-[0.2em] opacity-85">Daftar Tarif</div>
                <div className="font-display font-semibold text-lg leading-tight truncate">
                  {tile.name}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFlipped(false)}
                className="px-2 py-1 rounded-lg bg-[#FAF7F1]/20 hover:bg-[#FAF7F1]/32 border border-[#FAF7F1]/35 text-[10px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <RotateCw className="w-3 h-3" />
                Kartu
              </button>
            </div>

            <div className="pl-4 pr-3 py-2.5 flex-1 space-y-1 text-[11px]">
              {tile.kind === 'property' && tile.rents && (
                <>
                  {fullSet && (
                    <div className="mb-1 px-2 py-1 rounded-lg bg-[#EFE7D4] border border-[#C5A467]/60 text-[10px] font-semibold text-[#6E5329] text-center">
                      Monopoli Komplek Aktif · Semua Tarif 2×
                    </div>
                  )}
                  {[
                    {
                      label: `Tanah Kosong${fullSet ? ' (2×)' : ''}`,
                      value: formatRupiah(tile.rents[0] * (fullSet ? 2 : 1)),
                      active: !prop.mortgaged && prop.houses === 0,
                    },
                    {
                      label: `1 Rumah Joglo${fullSet ? ' (2×)' : ''}`,
                      value: formatRupiah(tile.rents[1] * (fullSet ? 2 : 1)),
                      active: !prop.mortgaged && prop.houses === 1,
                    },
                    {
                      label: `2 Rumah Joglo${fullSet ? ' (2×)' : ''}`,
                      value: formatRupiah(tile.rents[2] * (fullSet ? 2 : 1)),
                      active: !prop.mortgaged && prop.houses === 2,
                    },
                    {
                      label: `3 Rumah Joglo${fullSet ? ' (2×)' : ''}`,
                      value: formatRupiah(tile.rents[3] * (fullSet ? 2 : 1)),
                      active: !prop.mortgaged && prop.houses === 3,
                    },
                    {
                      label: `4 Rumah Joglo${fullSet ? ' (2×)' : ''}`,
                      value: formatRupiah(tile.rents[4] * (fullSet ? 2 : 1)),
                      active: !prop.mortgaged && prop.houses === 4,
                    },
                    {
                      label: `Grand Hotel${fullSet ? ' (2×)' : ''}`,
                      value: formatRupiah(tile.rents[5] * (fullSet ? 2 : 1)),
                      active: !prop.mortgaged && prop.houses === 5,
                      hotel: true,
                    },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className={`flex items-center justify-between px-2 py-1 rounded-lg ${
                        row.active
                          ? row.hotel
                            ? 'bg-[#8F2D2D] text-[#FAF7F1] font-semibold'
                            : 'bg-[#1F3A2E] text-[#FAF7F1] font-semibold'
                          : 'text-[#5C5349]'
                      }`}
                    >
                      <span className="truncate">{row.label}</span>
                      <span className="font-mono-num shrink-0">{row.value}</span>
                    </div>
                  ))}
                  <div className="pt-1.5 mt-1 border-t border-[#1D1A16]/10 grid grid-cols-2 gap-1.5 text-[10px] text-[#5C5349]">
                    <div className="px-2 py-1 rounded bg-[#F3EDE2] flex justify-between">
                      <span>Bangun</span>
                      <strong className="font-mono-num text-[#1D1A16]">
                        {formatRupiahShort(tile.houseCost ?? 0)}
                      </strong>
                    </div>
                    <div className="px-2 py-1 rounded bg-[#F3EDE2] flex justify-between">
                      <span>Hipotek</span>
                      <strong className="font-mono-num text-[#1D1A16]">
                        {formatRupiahShort(tile.mortgageValue ?? 0)}
                      </strong>
                    </div>
                  </div>
                </>
              )}

              {tile.kind === 'station' && (
                <>
                  {[1, 2, 3, 4].map((cnt) => (
                    <div
                      key={cnt}
                      className={`flex items-center justify-between px-2 py-1.5 rounded-lg ${
                        !prop.mortgaged && ownedStations === cnt
                          ? 'bg-[#1F3A2E] text-[#FAF7F1] font-semibold'
                          : 'text-[#5C5349]'
                      }`}
                    >
                      <span>Milik {cnt} Stasiun</span>
                      <span className="font-mono-num">
                        {formatRupiah(250_000 * Math.pow(2, cnt - 1))}
                      </span>
                    </div>
                  ))}
                  <div className="pt-2 mt-1 border-t border-[#1D1A16]/10 flex justify-between text-[10.5px] text-[#5C5349]">
                    <span>Nilai Hipotek</span>
                    <strong className="font-mono-num text-[#1D1A16]">
                      {formatRupiah(tile.mortgageValue ?? 0)}
                    </strong>
                  </div>
                </>
              )}

              {tile.kind === 'utility' && (
                <>
                  {[
                    { cnt: 1, label: '1 Utilitas (PLN / PDAM)', mult: '4× Angka Dadu' },
                    { cnt: 2, label: '2 Utilitas (PLN + PDAM)', mult: '10× Angka Dadu' },
                  ].map((row) => (
                    <div
                      key={row.cnt}
                      className={`flex items-center justify-between px-2 py-2 rounded-lg ${
                        !prop.mortgaged && ownedUtilities === row.cnt
                          ? 'bg-[#1F3A2E] text-[#FAF7F1] font-semibold'
                          : 'text-[#5C5349]'
                      }`}
                    >
                      <span>{row.label}</span>
                      <span className="font-mono-num">{row.mult}</span>
                    </div>
                  ))}
                  <div className="pt-2 mt-1 border-t border-[#1D1A16]/10 flex justify-between text-[10.5px] text-[#5C5349]">
                    <span>Nilai Hipotek</span>
                    <strong className="font-mono-num text-[#1D1A16]">
                      {formatRupiah(tile.mortgageValue ?? 0)}
                    </strong>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export const PropertyManagerModal: React.FC<PropertyManagerModalProps> = ({
  state,
  playerId,
  controllablePlayerId = null,
  debtMode = false,
  onDispatch,
  onClose,
}) => {
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(playerId);

  useEffect(() => {
    setSelectedPlayerId(playerId);
  }, [playerId]);

  const activePlayer =
    state.players.find((p) => p.id === selectedPlayerId) ??
    state.players.find((p) => p.id === playerId) ??
    state.players[0];

  if (!activePlayer) return null;

  const ownedIds = getPlayerProperties(state, activePlayer.id);
  const bankStock = getBankBuildingsRemaining(state);
  const netWorth = getPlayerNetWorth(state, activePlayer.id);

  let totalHouses = 0;
  let totalHotels = 0;
  for (const id of ownedIds) {
    const h = state.properties[id]?.houses ?? 0;
    if (h === 5) totalHotels += 1;
    else totalHouses += h;
  }

  const canManageSelected =
    !activePlayer.bankrupt &&
    (debtMode
      ? activePlayer.id === playerId
      : controllablePlayerId !== null && activePlayer.id === controllablePlayerId);

  return (
    <div
      className="fixed inset-0 z-40 bg-[#1D1A16]/50 backdrop-blur-[3px] flex items-center justify-center p-2.5 sm:p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[88dvh] rounded-2xl atelier-card overflow-hidden flex flex-col text-[#1D1A16]"
      >
        {/* Folio Header */}
        <div className="px-4 sm:px-5 pt-4 pb-3 bg-[#F3EDE2] border-b border-[#1D1A16]/10 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#8C6D3F]">
                {debtMode ? 'Likuidasi Aset Utang' : 'Folio Kartu Aset Nusantara'}
              </div>
              <h3 className="font-display font-semibold text-2xl sm:text-3xl leading-tight">
                Portofolio {activePlayer.name}
              </h3>
            </div>
            <button
              type="button"
              aria-label="Tutup portofolio aset"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-[#FAF7F1] border border-[#1D1A16]/12 flex items-center justify-center text-[#5C5349] hover:text-[#1D1A16] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Animated Player Switcher Tabs (disabled in debt mode so debtor focuses on own assets) */}
          {!debtMode && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {state.players.map((p) => {
                const selected = p.id === activePlayer.id;
                const count = getPlayerProperties(state, p.id).length;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPlayerId(p.id)}
                    className={`relative px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 shrink-0 transition-colors cursor-pointer ${
                      selected
                        ? 'text-[#FAF7F1]'
                        : 'bg-[#FAF7F1]/80 text-[#5C5349] hover:text-[#1D1A16] border border-[#1D1A16]/10'
                    } ${p.bankrupt ? 'opacity-55' : ''}`}
                  >
                    {selected && (
                      <motion.span
                        layoutId="folio-active-player"
                        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                        className="absolute inset-0 rounded-xl bg-[#2C241D] shadow-xs"
                      />
                    )}
                    <span
                      className="relative z-10 w-4.5 h-4.5 rounded-md flex items-center justify-center text-[#FAF7F1]"
                      style={{ backgroundColor: p.color }}
                    >
                      <TokenIcon tokenId={p.tokenId} className="w-3 h-3" />
                    </span>
                    <span className="relative z-10 truncate max-w-[110px]">{p.name}</span>
                    {state.settings.enableTeams && p.teamId && (
                      <span
                        className="relative z-10 px-1.5 py-px rounded text-[9px] font-bold text-[#FAF7F1] uppercase"
                        style={{ backgroundColor: TEAM_META[p.teamId].hex }}
                      >
                        {TEAM_META[p.teamId].shortName}
                      </span>
                    )}
                    <span
                      className={`relative z-10 px-1.5 py-px rounded-full font-mono-num text-[10px] ${
                        selected
                          ? 'bg-[#C5A467] text-[#1D1A16] font-bold'
                          : 'bg-[#EFE9DD] text-[#5C5349]'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Compact Portfolio Stats Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="px-3 py-2 rounded-xl bg-[#FAF7F1] border border-[#1D1A16]/10">
              <div className="text-[9.5px] uppercase tracking-wider text-[#847A6E]">Kas Tunai</div>
              <div className="font-mono-num font-bold text-[#1F3A2E] mt-0.5">
                {formatRupiah(activePlayer.cash)}
              </div>
            </div>
            <div className="px-3 py-2 rounded-xl bg-[#FAF7F1] border border-[#1D1A16]/10">
              <div className="text-[9.5px] uppercase tracking-wider text-[#847A6E]">Total Aset</div>
              <div className="font-mono-num font-bold text-[#1D1A16] mt-0.5">
                {formatRupiah(netWorth)}
              </div>
            </div>
            <div className="px-3 py-2 rounded-xl bg-[#FAF7F1] border border-[#1D1A16]/10">
              <div className="text-[9.5px] uppercase tracking-wider text-[#847A6E]">Sertifikat</div>
              <div className="font-semibold text-[#1D1A16] mt-0.5">
                {ownedIds.length} Properti
              </div>
            </div>
            <div className="px-3 py-2 rounded-xl bg-[#FAF7F1] border border-[#1D1A16]/10">
              <div className="text-[9.5px] uppercase tracking-wider text-[#847A6E]">Bangunan</div>
              <div className="font-semibold text-[#1D1A16] mt-0.5 flex items-center gap-2">
                <span className="inline-flex items-center gap-0.5 text-[#1F3A2E]">
                  <Home className="w-3 h-3" /> {totalHouses}
                </span>
                <span className="inline-flex items-center gap-0.5 text-[#8F2D2D]">
                  <Crown className="w-3 h-3" /> {totalHotels}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Animated Card Deck Grid */}
        <div className="flex-1 overflow-y-auto custom-scroll p-4 sm:p-5 bg-[#F7F3EA]">
          <AnimatePresence mode="wait">
            <motion.div
              key={activePlayer.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              {ownedIds.length === 0 && activePlayer.jailFreeCards.length === 0 ? (
                <div className="py-14 flex flex-col items-center justify-center text-center">
                  <div className="w-14 h-14 rounded-2xl bg-[#EFE9DD] border border-[#B08D57]/40 text-[#8C6D3F] flex items-center justify-center mb-3">
                    <Building2 className="w-6 h-6" strokeWidth={1.6} />
                  </div>
                  <div className="font-display font-semibold text-2xl text-[#1D1A16]">
                    Belum Memiliki Kartu Aset
                  </div>
                  <p className="text-xs text-[#6E655B] max-w-xs mt-1">
                    {activePlayer.name} belum membeli sertifikat kota, stasiun, atau utilitas di
                    papan Nusantara.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {ownedIds.map((tileId, idx) => (
                    <AssetDeedCard
                      key={`${activePlayer.id}-${tileId}`}
                      state={state}
                      tileId={tileId}
                      ownerId={activePlayer.id}
                      ownerColor={activePlayer.color}
                      index={idx}
                      canManage={canManageSelected}
                      debtMode={debtMode}
                      onDispatch={onDispatch}
                    />
                  ))}

                  {/* Special Collector Card: Kartu Bebas Penjara */}
                  {activePlayer.jailFreeCards.map((deck, idx) => (
                    <motion.div
                      key={`jail-${activePlayer.id}-${idx}`}
                      initial={{ opacity: 0, y: 24, rotate: -1.8, scale: 0.94 }}
                      animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
                      transition={{
                        delay: Math.min((ownedIds.length + idx) * 0.055, 0.4),
                        type: 'spring',
                        stiffness: 310,
                        damping: 25,
                      }}
                      whileHover={{ y: -4 }}
                      className="relative rounded-2xl overflow-hidden border border-[#C5A467] bg-[#FAF7F1] shadow-[0_12px_28px_-12px_rgba(35,57,93,0.28)] flex flex-col"
                    >
                      <span
                        className="absolute left-0 top-0 bottom-0 w-1.5 z-20"
                        style={{ backgroundColor: activePlayer.color }}
                      />
                      <div className="pl-4 pr-3 py-3 bg-[#23395D] text-[#FAF7F1] border-b-2 border-[#C5A467]">
                        <div className="text-[9px] uppercase tracking-[0.2em] text-[#E6C98B] font-semibold">
                          Kartu Khusus · {deck === 'chance' ? 'Kesempatan' : 'Dana Umum'}
                        </div>
                        <div className="font-display font-semibold text-xl leading-tight mt-0.5">
                          Bebas Penjara
                        </div>
                      </div>
                      <div className="pl-4 pr-3 py-4 flex-1 flex flex-col items-center justify-center text-center gap-2">
                        <div className="w-12 h-12 rounded-xl bg-[#E4E9F1] border border-[#23395D]/25 text-[#23395D] flex items-center justify-center">
                          <KeyRound className="w-6 h-6" strokeWidth={1.7} />
                        </div>
                        <p className="text-[11px] text-[#5C5349] leading-relaxed">
                          Gunakan untuk keluar dari Penjara gratis kapan saja, atau tukarkan dengan
                          pemain lain.
                        </p>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-[#1D1A16]/10 bg-[#F3EDE2] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5C5349]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Home className="w-3.5 h-3.5 text-[#1F3A2E]" /> Stok Bank: {bankStock.houses} Rumah
            </span>
            <span className="inline-flex items-center gap-1">
              <Crown className="w-3.5 h-3.5 text-[#8C6D3F]" /> {bankStock.hotels} Hotel
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="atelier-btn-brass px-5 py-2 rounded-xl font-semibold text-xs tracking-wider uppercase cursor-pointer"
          >
            Selesai
          </button>
        </div>
      </motion.div>
    </div>
  );
};
