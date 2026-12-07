import React from 'react';
import { motion } from 'framer-motion';
import { Banknote, Crown, Home, Lock, Minus, Plus, Unlock, X } from 'lucide-react';
import { BOARD_TILES, COLOR_GROUP_META } from '../../engine/boardData';
import {
  canBuildHouse,
  canMortgage,
  canSellHouse,
  canSellProperty,
  canUnmortgage,
  getBankBuildingsRemaining,
  getPlayerProperties,
  getSellPropertyValue,
  getUnmortgageCost,
  ownsFullGroup,
} from '../../engine/rules';
import { GameAction, GameState } from '../../engine/types';
import { formatRupiah, formatRupiahShort } from '../../utils/format';

interface PropertyManagerModalProps {
  state: GameState;
  playerId: string;
  debtMode?: boolean;
  onDispatch: (action: GameAction) => void;
  onClose: () => void;
}

export const PropertyManagerModal: React.FC<PropertyManagerModalProps> = ({
  state,
  playerId,
  debtMode = false,
  onDispatch,
  onClose,
}) => {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return null;

  const ownedIds = getPlayerProperties(state, playerId);
  const bankStock = getBankBuildingsRemaining(state);

  return (
    <div
      className="fixed inset-0 z-40 bg-[#1D1A16]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[86dvh] rounded-2xl atelier-card overflow-hidden flex flex-col text-[#1D1A16]"
      >
        <div className="px-5 py-4 bg-[#F3EDE2] border-b border-[#1D1A16]/10 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8C6D3F]">
              Portofolio Aset
            </div>
            <h3 className="font-display font-semibold text-2xl leading-tight">{player.name}</h3>
            <div className="text-xs text-[#5C5349] mt-1 flex flex-wrap items-center gap-3">
              <span>
                Kas:{' '}
                <strong className="font-mono-num text-[#1F3A2E]">
                  {formatRupiah(player.cash)}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <Home className="w-3.5 h-3.5 text-[#2B5E46]" /> {bankStock.houses} Rumah
              </span>
              <span className="inline-flex items-center gap-1">
                <Crown className="w-3.5 h-3.5 text-[#8C6D3F]" /> {bankStock.hotels} Hotel
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#FAF7F1] border border-[#1D1A16]/12 flex items-center justify-center text-[#5C5349] hover:text-[#1D1A16] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scroll p-4 sm:p-5 space-y-2.5 bg-[#FAF7F1]">
          {ownedIds.length === 0 ? (
            <div className="py-10 text-center text-[#847A6E] text-sm">
              Belum memiliki properti apa pun.
            </div>
          ) : (
            ownedIds.map((tileId) => {
              const tile = BOARD_TILES[tileId];
              const prop = state.properties[tileId];
              const groupMeta = tile.group ? COLOR_GROUP_META[tile.group] : null;
              const fullSet = tile.group ? ownsFullGroup(state, playerId, tile.group) : false;

              const buildCheck = debtMode
                ? { allowed: false, reason: 'Lunasi utang terlebih dahulu.' }
                : canBuildHouse(state, playerId, tileId);
              const sellCheck = canSellHouse(state, playerId, tileId);
              const mortgageCheck = canMortgage(state, playerId, tileId);
              const unmortgageCheck = debtMode
                ? { allowed: false, reason: 'Lunasi utang terlebih dahulu.' }
                : canUnmortgage(state, playerId, tileId);
              const sellPropCheck = canSellProperty(state, playerId, tileId);

              return (
                <div
                  key={tileId}
                  className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                    prop.mortgaged
                      ? 'bg-[#F4E5E5]/70 border-[#8F2D2D]/25'
                      : 'bg-[#F4EFE6]/80 border-[#1D1A16]/10'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-2.5 h-11 rounded-full shrink-0"
                      style={{
                        backgroundColor: groupMeta
                          ? groupMeta.hex
                          : tile.kind === 'station'
                            ? '#2C241D'
                            : '#3E5C6E',
                      }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-display font-semibold text-lg leading-none">
                          {tile.name}
                        </span>
                        {fullSet && (
                          <span className="px-1.5 py-0.5 rounded bg-[#E7DEC8] text-[#6E5329] text-[9.5px] font-semibold uppercase tracking-wider">
                            Monopoli
                          </span>
                        )}
                        {prop.mortgaged && (
                          <span className="px-1.5 py-0.5 rounded bg-[#8F2D2D] text-[#FAF7F1] text-[9.5px] font-semibold uppercase">
                            Hipotek
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#5C5349] flex items-center gap-2 mt-1">
                        {tile.kind === 'property' ? (
                          <>
                            <span className="inline-flex items-center gap-1">
                              <Home className="w-3 h-3 text-[#2B5E46]" />
                              {prop.houses === 5 ? '1 Grand Hotel' : `${prop.houses} Rumah Joglo`}
                            </span>
                            <span>·</span>
                            <span className="font-mono-num">
                              Bangun {formatRupiahShort(tile.houseCost ?? 0)}
                            </span>
                          </>
                        ) : (
                          <span>{tile.kind === 'station' ? 'Transportasi' : 'Utilitas'}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {tile.kind === 'property' && (
                      <>
                        <button
                          type="button"
                          disabled={!sellCheck.allowed}
                          title={sellCheck.reason ?? 'Jual 1 Bangunan (+50%)'}
                          onClick={() => onDispatch({ type: 'SELL_HOUSE', playerId, tileId })}
                          className="atelier-btn px-2.5 py-1.5 rounded-lg bg-[#FAF7F1] disabled:opacity-35 text-[#1D1A16] font-semibold text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                          Jual
                        </button>
                        {!debtMode && (
                          <button
                            type="button"
                            disabled={!buildCheck.allowed}
                            title={buildCheck.reason ?? 'Bangun Rumah / Hotel'}
                            onClick={() => onDispatch({ type: 'BUILD_HOUSE', playerId, tileId })}
                            className="atelier-btn-primary px-2.5 py-1.5 rounded-lg disabled:opacity-35 font-semibold text-xs flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3 h-3 text-[#D4BC8E]" />
                            {prop.houses === 4 ? 'Hotel' : 'Rumah'}
                          </button>
                        )}
                      </>
                    )}

                    {!prop.mortgaged ? (
                      <>
                        <button
                          type="button"
                          disabled={!mortgageCheck.allowed}
                          title={mortgageCheck.reason ?? 'Hipotek properti'}
                          onClick={() => onDispatch({ type: 'MORTGAGE_PROPERTY', playerId, tileId })}
                          className="atelier-btn px-2.5 py-1.5 rounded-lg bg-[#F4E5E5] disabled:opacity-35 text-[#8F2D2D] font-semibold text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <Lock className="w-3 h-3" />
                          Hipotek (+{formatRupiahShort(tile.mortgageValue ?? 0)})
                        </button>
                        <button
                          type="button"
                          disabled={!sellPropCheck.allowed}
                          title={sellPropCheck.reason ?? 'Jual properti kembali ke Bank (+50%)'}
                          onClick={() => onDispatch({ type: 'SELL_PROPERTY', playerId, tileId })}
                          className="atelier-btn px-2.5 py-1.5 rounded-lg bg-[#F3EDE2] disabled:opacity-35 text-[#1D1A16] font-semibold text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <Banknote className="w-3 h-3 text-[#8C6D3F]" />
                          Jual (+{formatRupiahShort(getSellPropertyValue(tile))})
                        </button>
                      </>
                    ) : (
                      !debtMode && (
                        <button
                          type="button"
                          disabled={!unmortgageCheck.allowed}
                          title={unmortgageCheck.reason ?? 'Tebus hipotek'}
                          onClick={() =>
                            onDispatch({ type: 'UNMORTGAGE_PROPERTY', playerId, tileId })
                          }
                          className="atelier-btn px-2.5 py-1.5 rounded-lg bg-[#E4EFE9] disabled:opacity-35 text-[#1F3A2E] font-semibold text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <Unlock className="w-3 h-3" />
                          Tebus (-{formatRupiahShort(getUnmortgageCost(tile))})
                        </button>
                      )
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="p-4 border-t border-[#1D1A16]/10 bg-[#F3EDE2] flex justify-end">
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
