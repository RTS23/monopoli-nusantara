import React from 'react';
import { motion } from 'framer-motion';
import { Banknote, Crown, Gavel, Home, Lock, MapPin, Unlock, X } from 'lucide-react';
import {
  BOARD_TILES,
  COLOR_GROUP_META,
  STATION_TILE_IDS,
  UTILITY_TILE_IDS,
} from '../../engine/boardData';
import {
  canBuildHouse,
  canMortgage,
  canSellHouse,
  canSellProperty,
  canUnmortgage,
  getSellPropertyValue,
  getUnmortgageCost,
  isPurchasableTile,
  ownsFullGroup,
} from '../../engine/rules';
import { GameAction, GameState } from '../../engine/types';
import { formatRupiah } from '../../utils/format';
import { CityPostcard } from '../CityPostcard';

interface PropertyModalProps {
  state: GameState;
  tileId: number;
  isPurchasePrompt?: boolean;
  canControlCurrent: boolean;
  onDispatch: (action: GameAction) => void;
  onClose: () => void;
}

export const PropertyModal: React.FC<PropertyModalProps> = ({
  state,
  tileId,
  isPurchasePrompt = false,
  canControlCurrent,
  onDispatch,
  onClose,
}) => {
  const tile = BOARD_TILES[tileId];
  if (!tile) return null;

  const ownership = state.properties[tileId];
  const owner = ownership ? state.players.find((p) => p.id === ownership.ownerId) : undefined;
  const hasMonopoly = Boolean(
    ownership && tile.group && ownsFullGroup(state, ownership.ownerId, tile.group)
  );
  const rentMult = hasMonopoly ? 2 : 1;
  const ownedStations =
    ownership && tile.kind === 'station'
      ? STATION_TILE_IDS.filter((id) => state.properties[id]?.ownerId === ownership.ownerId).length
      : 0;
  const ownedUtilities =
    ownership && tile.kind === 'utility'
      ? UTILITY_TILE_IDS.filter((id) => state.properties[id]?.ownerId === ownership.ownerId).length
      : 0;
  const current = state.players[state.currentPlayerIndex];
  const groupMeta = tile.group ? COLOR_GROUP_META[tile.group] : null;

  const isMyTurnManagement =
    !isPurchasePrompt &&
    canControlCurrent &&
    !current.isBot &&
    ownership?.ownerId === current.id &&
    (state.phase === 'WAITING_ROLL' || state.phase === 'TURN_END');

  const buildCheck = isMyTurnManagement
    ? canBuildHouse(state, current.id, tileId)
    : { allowed: false };
  const sellCheck = isMyTurnManagement ? canSellHouse(state, current.id, tileId) : { allowed: false };
  const mortgageCheck = isMyTurnManagement
    ? canMortgage(state, current.id, tileId)
    : { allowed: false };
  const unmortgageCheck = isMyTurnManagement
    ? canUnmortgage(state, current.id, tileId)
    : { allowed: false };
  const sellPropCheck = isMyTurnManagement
    ? canSellProperty(state, current.id, tileId)
    : { allowed: false };

  const headerBg = groupMeta
    ? groupMeta.hex
    : tile.kind === 'station'
      ? '#2C241D'
      : tile.kind === 'utility'
        ? '#3E5C6E'
        : '#1F3A2E';
  const headerText = groupMeta ? groupMeta.textHex : '#FAF7F1';

  return (
    <div
      className="fixed inset-0 z-40 bg-[#1D1A16]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={isPurchasePrompt ? undefined : onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl atelier-card overflow-hidden text-[#1D1A16]"
      >
        {/* Archival Deed Header */}
        <div
          className="px-10 py-4 relative border-b-2 border-[#C5A467] text-center"
          style={{ backgroundColor: headerBg, color: headerText }}
        >
          {!isPurchasePrompt && (
            <button
              type="button"
              aria-label="Tutup modal sertifikat"
              onClick={onClose}
              className="absolute top-3.5 right-3.5 z-20 w-7 h-7 rounded-full bg-[#FAF7F1]/90 text-[#1D1A16] flex items-center justify-center cursor-pointer hover:bg-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <div className="text-[9.5px] font-semibold uppercase tracking-[0.24em] opacity-85">
            {tile.kind === 'property'
              ? 'Sertifikat Hak Milik'
              : tile.kind === 'station'
                ? 'Sertifikat Transportasi'
                : tile.kind === 'utility'
                  ? 'Sertifikat Utilitas'
                  : 'Informasi Petak'}
          </div>
          <h3 className="font-display font-semibold text-3xl mt-0.5 leading-tight">{tile.name}</h3>
          {tile.province && (
            <div className="inline-flex items-center gap-1 text-[11px] font-medium opacity-85 mt-0.5">
              <MapPin className="w-3 h-3" />
              {tile.province}
            </div>
          )}
        </div>

        {/* Scrollable Deed Body */}
        <div className="p-4 sm:px-5 sm:py-4 space-y-2.5 text-sm bg-[#FAF7F1] max-h-[56dvh] sm:max-h-[72dvh] overflow-y-auto custom-scroll">
          {(tile.kind === 'property' || tile.kind === 'station') && (
            <CityPostcard tileId={tile.id} className="max-h-[168px] sm:max-h-[186px] object-cover" />
          )}
          {tile.landmark && (
            <p className="font-display italic text-sm text-center text-[#6E655B]">
              “{tile.landmark}”
            </p>
          )}

          {isPurchasableTile(tile) && (
            <div className="flex items-center justify-between px-4 py-2.5 rounded-xl atelier-inset">
              <div>
                <div className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[#8C6D3F]">
                  Harga Sertifikat
                </div>
                <div className="font-mono-num font-semibold text-base text-[#1D1A16]">
                  {formatRupiah(tile.price ?? 0)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[#8C6D3F]">
                  Status Kepemilikan
                </div>
                {owner ? (
                  <div className="flex items-center justify-end gap-1.5 font-semibold text-xs mt-0.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full inline-block"
                      style={{ backgroundColor: owner.color }}
                    />
                    {owner.name}
                    {ownership?.mortgaged && (
                      <span className="px-1.5 py-px rounded bg-[#8F2D2D] text-[#FAF7F1] text-[9px] uppercase">
                        Hipotek
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="text-xs font-semibold text-[#1F3A2E] mt-0.5">Tersedia (Bank)</div>
                )}
              </div>
            </div>
          )}

          {tile.kind === 'property' && tile.rents && (
            <div className="space-y-1.5 text-xs rounded-xl p-3.5 bg-[#F4EFE6]/70 border border-[#1D1A16]/10">
              {hasMonopoly ? (
                <div className="mb-1.5 px-2.5 py-1.5 rounded-lg bg-[#EFE7D4] border border-[#C5A467]/60 text-[11px] font-semibold text-[#6E5329] text-center">
                  Monopoli Komplek Aktif — Seluruh Harga Sewa 2× Lipat
                </div>
              ) : (
                <div className="mb-1.5 px-2.5 py-1 rounded-lg bg-[#FAF7F1] border border-[#1D1A16]/10 text-[10.5px] text-[#6E655B] text-center">
                  Monopoli 1 komplek warna menggandakan seluruh sewa <strong className="text-[#1F3A2E]">2× lipat</strong>
                </div>
              )}
              <div
                className={`flex justify-between px-2 py-0.5 rounded-md ${
                  ownership && ownership.houses === 0 && !ownership.mortgaged
                    ? 'bg-[#E4EFE9] text-[#1F3A2E] font-semibold'
                    : 'text-[#5C5349]'
                }`}
              >
                <span>Tanah Kosong{hasMonopoly ? ' (2×)' : ''}</span>
                <strong className="font-mono-num text-[#1D1A16]">
                  {formatRupiah(tile.rents[0] * rentMult)}
                </strong>
              </div>
              <div className="border-t border-[#1D1A16]/10 my-1.5" />
              {[1, 2, 3, 4].map((h) => (
                <div
                  key={h}
                  className={`flex justify-between px-2 py-0.5 rounded-md ${
                    ownership?.houses === h ? 'bg-[#E4EFE9] text-[#1F3A2E] font-semibold' : 'text-[#5C5349]'
                  }`}
                >
                  <span>
                    Dengan {h} Rumah Joglo{hasMonopoly ? ' (2×)' : ''}
                  </span>
                  <span className="font-mono-num text-[#1D1A16]">
                    {formatRupiah(tile.rents![h] * rentMult)}
                  </span>
                </div>
              ))}
              <div
                className={`flex justify-between px-2 py-0.5 rounded-md ${
                  ownership?.houses === 5
                    ? 'bg-[#F4E5E5] text-[#8F2D2D] font-semibold'
                    : 'text-[#8F2D2D]'
                }`}
              >
                <span className="inline-flex items-center gap-1 font-medium">
                  <Crown className="w-3.5 h-3.5" /> Dengan 1 Grand Hotel{hasMonopoly ? ' (2×)' : ''}
                </span>
                <strong className="font-mono-num">{formatRupiah(tile.rents[5] * rentMult)}</strong>
              </div>
              <div className="border-t border-[#1D1A16]/10 pt-2 flex justify-between text-[#6E655B]">
                <span>Biaya Bangun</span>
                <strong className="font-mono-num text-[#1D1A16]">
                  {formatRupiah(tile.houseCost ?? 0)}
                </strong>
              </div>
              <div className="flex justify-between text-[#6E655B]">
                <span>Nilai Hipotek (Tebus +10%)</span>
                <strong className="font-mono-num text-[#1D1A16]">
                  {formatRupiah(tile.mortgageValue ?? 0)}
                </strong>
              </div>
            </div>
          )}

          {tile.kind === 'station' && (
            <div className="space-y-1.5 text-xs rounded-xl p-3.5 bg-[#F4EFE6]/70 border border-[#1D1A16]/10">
              {owner && (
                <div className="mb-1 px-2.5 py-1 rounded-lg bg-[#FAF7F1] border border-[#1D1A16]/10 text-[10.5px] text-[#5C5349] text-center">
                  {ownership?.mortgaged ? (
                    <span className="text-[#8F2D2D] font-semibold">
                      Sedang dihipotek — bebas biaya sewa
                    </span>
                  ) : (
                    <>
                      <strong className="text-[#1D1A16]">{owner.name}</strong> memiliki{' '}
                      <strong className="text-[#1F3A2E]">{ownedStations}/4 Transportasi</strong>
                    </>
                  )}
                </div>
              )}
              {[1, 2, 3, 4].map((cnt) => {
                const isActive = Boolean(owner && !ownership?.mortgaged && ownedStations === cnt);
                return (
                  <div
                    key={cnt}
                    className={`flex justify-between px-2 py-0.5 rounded-md ${
                      isActive
                        ? 'bg-[#E4EFE9] text-[#1F3A2E] font-semibold'
                        : 'text-[#5C5349]'
                    }`}
                  >
                    <span>{cnt} Transportasi</span>
                    <strong
                      className={`font-mono-num ${isActive ? 'text-[#1F3A2E]' : 'text-[#1D1A16]'}`}
                    >
                      {formatRupiah(250_000 * Math.pow(2, cnt - 1))}
                    </strong>
                  </div>
                );
              })}
              <div className="border-t border-[#1D1A16]/10 pt-2 flex justify-between text-[#6E655B]">
                <span>Nilai Hipotek</span>
                <strong className="font-mono-num text-[#1D1A16]">
                  {formatRupiah(tile.mortgageValue ?? 0)}
                </strong>
              </div>
            </div>
          )}

          {tile.kind === 'utility' && (
            <div className="space-y-1.5 text-xs rounded-xl p-3.5 bg-[#F4EFE6]/70 border border-[#1D1A16]/10 text-[#5C5349]">
              {owner && (
                <div className="mb-1 px-2.5 py-1 rounded-lg bg-[#FAF7F1] border border-[#1D1A16]/10 text-[10.5px] text-center">
                  {ownership?.mortgaged ? (
                    <span className="text-[#8F2D2D] font-semibold">
                      Sedang dihipotek — bebas biaya sewa
                    </span>
                  ) : (
                    <>
                      <strong className="text-[#1D1A16]">{owner.name}</strong> memiliki{' '}
                      <strong className="text-[#1F3A2E]">{ownedUtilities}/2 Utilitas</strong>
                    </>
                  )}
                </div>
              )}
              {[
                { cnt: 1, label: '1 Utilitas', desc: '4× total dadu × Rp 10.000' },
                { cnt: 2, label: '2 Utilitas (PLN & PDAM)', desc: '10× total dadu × Rp 10.000' },
              ].map((row) => {
                const isActive = Boolean(owner && !ownership?.mortgaged && ownedUtilities === row.cnt);
                return (
                  <div
                    key={row.cnt}
                    className={`flex justify-between px-2 py-1 rounded-md ${
                      isActive
                        ? 'bg-[#E4EFE9] text-[#1F3A2E] font-semibold'
                        : 'text-[#5C5349]'
                    }`}
                  >
                    <span>{row.label}</span>
                    <strong className="font-mono-num text-[11px]">{row.desc}</strong>
                  </div>
                );
              })}
              <div className="border-t border-[#1D1A16]/10 pt-2 flex justify-between text-[#6E655B]">
                <span>Nilai Hipotek</span>
                <strong className="font-mono-num text-[#1D1A16]">
                  {formatRupiah(tile.mortgageValue ?? 0)}
                </strong>
              </div>
            </div>
          )}

          {isMyTurnManagement && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              {tile.kind === 'property' && (
                <>
                  <button
                    type="button"
                    disabled={!buildCheck.allowed}
                    title={buildCheck.reason}
                    onClick={() =>
                      onDispatch({ type: 'BUILD_HOUSE', playerId: current.id, tileId: tile.id })
                    }
                    className="atelier-btn-primary py-2 px-2.5 rounded-xl disabled:opacity-35 font-semibold text-xs flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Home className="w-3.5 h-3.5 text-[#D4BC8E]" />
                    {ownership?.houses === 4 ? 'Bangun Hotel' : 'Bangun Rumah'}
                  </button>
                  <button
                    type="button"
                    disabled={!sellCheck.allowed}
                    title={sellCheck.reason}
                    onClick={() =>
                      onDispatch({ type: 'SELL_HOUSE', playerId: current.id, tileId: tile.id })
                    }
                    className="atelier-btn py-2 px-2.5 rounded-xl bg-[#F3EDE2] disabled:opacity-35 text-[#1D1A16] font-semibold text-xs cursor-pointer"
                  >
                    Jual Bangunan
                  </button>
                </>
              )}

              {!ownership?.mortgaged ? (
                <>
                  <button
                    type="button"
                    disabled={!mortgageCheck.allowed}
                    title={mortgageCheck.reason}
                    onClick={() =>
                      onDispatch({
                        type: 'MORTGAGE_PROPERTY',
                        playerId: current.id,
                        tileId: tile.id,
                      })
                    }
                    className="atelier-btn py-2 px-2.5 rounded-xl bg-[#F4E5E5] disabled:opacity-35 text-[#8F2D2D] font-semibold text-xs flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    Hipotek (+{formatRupiah(tile.mortgageValue ?? 0)})
                  </button>
                  <button
                    type="button"
                    disabled={!sellPropCheck.allowed}
                    title={sellPropCheck.reason ?? 'Jual properti kembali ke Bank (+50%)'}
                    onClick={() => {
                      onDispatch({
                        type: 'SELL_PROPERTY',
                        playerId: current.id,
                        tileId: tile.id,
                      });
                      onClose();
                    }}
                    className="atelier-btn py-2 px-2.5 rounded-xl bg-[#F3EDE2] disabled:opacity-35 text-[#1D1A16] font-semibold text-xs flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Banknote className="w-3.5 h-3.5 text-[#8C6D3F] shrink-0" />
                    Jual (+{formatRupiah(getSellPropertyValue(tile))})
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={!unmortgageCheck.allowed}
                  title={unmortgageCheck.reason}
                  onClick={() =>
                    onDispatch({
                      type: 'UNMORTGAGE_PROPERTY',
                      playerId: current.id,
                      tileId: tile.id,
                    })
                  }
                  className="atelier-btn col-span-2 py-2 px-3 rounded-xl bg-[#E4EFE9] disabled:opacity-35 text-[#1F3A2E] font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  Tebus Hipotek (-{formatRupiah(getUnmortgageCost(tile))})
                </button>
              )}
            </div>
          )}

          {!isPurchasePrompt && (
            <button
              type="button"
              onClick={onClose}
              className="atelier-btn w-full py-2.5 rounded-xl bg-[#F3EDE2] text-[#1D1A16] font-semibold text-xs cursor-pointer"
            >
              Tutup Sertifikat
            </button>
          )}
        </div>

        {/* Pinned Purchase Action Footer (Always visible without scrolling on mobile!) */}
        {isPurchasePrompt && canControlCurrent && (
          <div className="px-4 sm:px-5 pb-4 pt-3 bg-[#FAF7F1] border-t border-[#1D1A16]/10 flex flex-col gap-2">
            <button
              type="button"
              disabled={current.cash < (tile.price ?? 0)}
              onClick={() => onDispatch({ type: 'BUY_PROPERTY', playerId: current.id })}
              className="atelier-btn-primary w-full py-3 rounded-xl disabled:opacity-40 font-semibold text-xs sm:text-sm tracking-[0.06em] uppercase cursor-pointer"
            >
              {current.cash < (tile.price ?? 0)
                ? 'Dana Tidak Mencukupi'
                : `Beli Sertifikat — ${formatRupiah(tile.price ?? 0)}`}
            </button>
            <button
              type="button"
              onClick={() => onDispatch({ type: 'DECLINE_PROPERTY', playerId: current.id })}
              className="atelier-btn w-full py-2.5 rounded-xl bg-[#F3EDE2] text-[#1D1A16] font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Gavel className="w-3.5 h-3.5 text-[#8C6D3F]" strokeWidth={1.8} />
              {state.settings.enableAuctions ? 'Tolak & Buka Lelang' : 'Lewati Properti'}
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
};
