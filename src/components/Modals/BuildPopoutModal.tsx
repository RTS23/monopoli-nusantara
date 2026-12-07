import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Crown, Hammer, Home, MapPin, Sparkles, Tag, X } from 'lucide-react';
import { BOARD_TILES, COLOR_GROUP_META } from '../../engine/boardData';
import { canBuildHouse, getBuildUpgradePreview } from '../../engine/rules';
import { GameAction, GameState } from '../../engine/types';
import { formatRupiah } from '../../utils/format';
import { CityPostcard } from '../CityPostcard';

interface BuildPopoutModalProps {
  state: GameState;
  tileId: number;
  playerId: string;
  isAnimating: boolean;
  onDispatch: (action: GameAction) => void;
  onClose: () => void;
}

export const BuildPopoutModal: React.FC<BuildPopoutModalProps> = ({
  state,
  tileId,
  playerId,
  isAnimating,
  onDispatch,
  onClose,
}) => {
  const [useSubsidy, setUseSubsidy] = useState(false);

  const tile = BOARD_TILES[tileId];
  const player = state.players.find((p) => p.id === playerId);
  const prop = state.properties[tileId];
  const hasSubsidy = Boolean((player?.powerCards ?? []).includes('kpr_subsidy'));
  const activeSubsidy = hasSubsidy && useSubsidy;
  const preview = getBuildUpgradePreview(state, tileId, activeSubsidy);

  if (!tile || !player || !prop || prop.ownerId !== playerId || !preview) {
    return null;
  }

  const groupMeta = tile.group ? COLOR_GROUP_META[tile.group] : null;
  const check = canBuildHouse(state, playerId, tileId, activeSubsidy);
  const isHotelUpgrade = preview.nextLevel === 5;
  const rentGain = preview.nextRent - preview.currentRent;
  const cashAfter = player.cash - preview.cost;

  const levelLabel = (lvl: number) => {
    if (lvl === 0) return 'Tanah Kosong';
    if (lvl === 5) return 'Grand Hotel';
    return `${lvl} Rumah Joglo`;
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-[#1D1A16]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl atelier-card overflow-hidden text-[#1D1A16]"
      >
        {/* Architectural Header */}
        <div
          className="px-10 py-4 relative border-b-2 border-[#C5A467] text-center"
          style={{
            backgroundColor: groupMeta ? groupMeta.hex : '#1F3A2E',
            color: groupMeta ? groupMeta.textHex : '#FAF7F1',
          }}
        >
          <button
            type="button"
            aria-label="Tutup opsi bangun"
            onClick={onClose}
            className="absolute top-3.5 right-3.5 z-20 w-7 h-7 rounded-full bg-[#FAF7F1]/90 text-[#1D1A16] flex items-center justify-center cursor-pointer hover:bg-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="inline-flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-[0.24em] opacity-90">
            <Hammer className="w-3 h-3" />
            {isHotelUpgrade ? 'Upgrade Grand Hotel' : 'Bangun Properti'}
          </div>
          <h3 className="font-display font-semibold text-3xl mt-0.5 leading-tight">{tile.name}</h3>
          {tile.province && (
            <div className="inline-flex items-center gap-1 text-[11px] font-medium opacity-85 mt-0.5">
              <MapPin className="w-3 h-3" />
              {tile.province}
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-4 sm:px-5 sm:py-4 space-y-3 bg-[#FAF7F1] max-h-[60dvh] sm:max-h-[72dvh] overflow-y-auto custom-scroll">
          <CityPostcard tileId={tile.id} className="max-h-[146px] sm:max-h-[164px] object-cover" />

          {/* Sequential 5-Step Building Progress Track */}
          <div className="p-3 rounded-xl atelier-inset space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold uppercase tracking-[0.14em] text-[#8C6D3F]">
                Tahap Bangunan
              </span>
              <span className="font-semibold text-[#1D1A16]">
                {levelLabel(preview.currentLevel)} →{' '}
                <span className={isHotelUpgrade ? 'text-[#8F2D2D]' : 'text-[#1F3A2E]'}>
                  {levelLabel(preview.nextLevel)}
                </span>
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((lvl) => {
                const built = preview.currentLevel >= lvl;
                const isNext = preview.nextLevel === lvl;
                const isHotelStep = lvl === 5;
                return (
                  <div
                    key={lvl}
                    className={`py-1.5 rounded-lg border text-center flex flex-col items-center justify-center gap-0.5 transition-all ${
                      built
                        ? isHotelStep
                          ? 'bg-[#8F2D2D] border-[#8F2D2D] text-[#FAF7F1]'
                          : 'bg-[#1F3A2E] border-[#1F3A2E] text-[#FAF7F1]'
                        : isNext
                          ? 'bg-[#EFE7D4] border-[#B08D57] text-[#1D1A16] ring-1 ring-[#C5A467]/60'
                          : 'bg-[#FAF7F1] border-[#1D1A16]/10 text-[#847A6E]'
                    }`}
                  >
                    {isHotelStep ? (
                      <Crown className="w-3.5 h-3.5" />
                    ) : (
                      <Home className="w-3.5 h-3.5" />
                    )}
                    <span className="text-[9px] font-semibold">
                      {isHotelStep ? 'Hotel' : `R${lvl}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Rent Comparison Before vs After Building */}
          <div className="p-3.5 rounded-xl bg-[#F4EFE6] border border-[#B08D57]/35 space-y-2">
            <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8C6D3F] flex items-center justify-between">
              <span>Perubahan Harga Sewa</span>
              <span className="text-[#1F3A2E] font-mono-num">
                +{formatRupiah(rentGain)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex-1 p-2.5 rounded-lg bg-[#FAF7F1] border border-[#1D1A16]/10">
                <div className="text-[9.5px] text-[#6E655B] uppercase tracking-wider">
                  Sewa Sekarang
                </div>
                <div className="font-mono-num font-semibold text-sm text-[#5C5349] mt-0.5">
                  {formatRupiah(preview.currentRent)}
                </div>
              </div>

              <ArrowRight className="w-4 h-4 text-[#B08D57] shrink-0" />

              <div className="flex-1 p-2.5 rounded-lg bg-[#E4EFE9] border border-[#1F3A2E]/25">
                <div className="text-[9.5px] text-[#1F3A2E] uppercase tracking-wider font-semibold">
                  Setelah Bangun
                </div>
                <div className="font-mono-num font-bold text-sm text-[#1F3A2E] mt-0.5">
                  {formatRupiah(preview.nextRent)}
                </div>
              </div>
            </div>

            <div className="pt-1.5 border-t border-[#1D1A16]/10 flex items-center justify-between text-xs">
              <span className="text-[#5C5349]">
                Biaya Pembangunan
                {state.activeBoardEvent?.kind === 'krisis_energi' && (
                  <span className="ml-1.5 px-1.5 py-0.5 rounded bg-[#E4EFE9] text-[#1F3A2E] text-[9.5px] font-semibold">
                    Diskon Krisis -25%
                  </span>
                )}
              </span>
              <strong className="font-mono-num text-[#1D1A16]">{formatRupiah(preview.cost)}</strong>
            </div>
            {hasSubsidy && (
              <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#EFE7D4] border border-[#C5A467]/60 text-[11px] font-semibold text-[#6E5329] cursor-pointer">
                <span className="flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#8C6D3F]" />
                  Pakai Kartu Subsidi KPR (Diskon 50%)
                </span>
                <input
                  type="checkbox"
                  checked={useSubsidy}
                  onChange={(e) => setUseSubsidy(e.target.checked)}
                  className="w-4 h-4 accent-[#1F3A2E]"
                />
              </label>
            )}
            <div className="flex items-center justify-between text-[11px] text-[#6E655B]">
              <span>Kas Kamu ({formatRupiah(player.cash)})</span>
              <span
                className={`font-mono-num font-semibold ${
                  cashAfter >= 0 ? 'text-[#1F3A2E]' : 'text-[#8F2D2D]'
                }`}
              >
                {cashAfter >= 0 ? `Sisa ${formatRupiah(cashAfter)}` : 'Dana tidak cukup'}
              </span>
            </div>
            <div className="text-[10px] text-[#847A6E] text-center pt-1">
              Maksimal 1 bangunan per properti di setiap giliran saat singgah kembali
            </div>
          </div>

          {!check.allowed && check.reason && (
            <div className="px-3 py-2 rounded-lg bg-[#F4E5E5] border border-[#8F2D2D]/25 text-[11px] font-medium text-[#8F2D2D] text-center">
              {check.reason}
            </div>
          )}
        </div>

        {/* Pinned Footer */}
        <div className="px-4 sm:px-5 pb-4 pt-3 bg-[#FAF7F1] border-t border-[#1D1A16]/10 flex flex-col gap-2">
          <button
            type="button"
            disabled={isAnimating || !check.allowed}
            onClick={() =>
              onDispatch({ type: 'BUILD_HOUSE', playerId, tileId, useSubsidy: activeSubsidy })
            }
            className={`${
              isHotelUpgrade ? 'atelier-btn-brass' : 'atelier-btn-primary'
            } w-full py-3 rounded-xl disabled:opacity-40 font-semibold text-xs sm:text-sm tracking-[0.06em] uppercase flex items-center justify-center gap-2 cursor-pointer`}
          >
            {isHotelUpgrade ? (
              <Crown className="w-4 h-4 text-[#E6C98B]" />
            ) : (
              <Sparkles className="w-4 h-4 text-[#D4BC8E]" />
            )}
            {isHotelUpgrade
              ? `Bangun Grand Hotel — ${formatRupiah(preview.cost)}`
              : `Bangun Rumah ke-${preview.nextLevel} — ${formatRupiah(preview.cost)}`}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="atelier-btn w-full py-2.5 rounded-xl bg-[#F3EDE2] text-[#1D1A16] font-semibold text-xs cursor-pointer"
          >
            Nanti Saja
          </button>
        </div>
      </motion.div>
    </div>
  );
};
