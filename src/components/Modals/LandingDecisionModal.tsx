import React from 'react';
import { motion } from 'framer-motion';
import { Bot, Crown, ShieldCheck, Sparkles, Wallet } from 'lucide-react';
import { BOARD_TILES, COLOR_GROUP_META } from '../../engine/boardData';
import { GameAction, GameState } from '../../engine/types';
import { formatRupiah } from '../../utils/format';

interface LandingDecisionModalProps {
  state: GameState;
  localPlayerIds: string[];
  onDispatch: (action: GameAction) => void;
}

export const LandingDecisionModal: React.FC<LandingDecisionModalProps> = ({
  state,
  localPlayerIds,
  onDispatch,
}) => {
  const dec = state.pendingLandingDecision;
  if (!dec) return null;

  const player = state.players.find((p) => p.id === dec.playerId);
  const owner = state.players.find((p) => p.id === dec.ownerId);
  const tile = BOARD_TILES[dec.tileId];
  if (!player || !owner || !tile) return null;

  const groupMeta = tile.group ? COLOR_GROUP_META[tile.group] : null;
  const canAct = !player.isBot && localPlayerIds.includes(player.id);

  return (
    <div className="fixed inset-0 z-40 bg-[#1D1A16]/48 backdrop-blur-[2px] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-sm rounded-2xl atelier-card overflow-hidden text-[#1D1A16]"
      >
        <div
          className="px-5 py-4 text-center border-b-2 border-[#C5A467]"
          style={{
            backgroundColor: groupMeta ? groupMeta.hex : '#2C241D',
            color: groupMeta ? groupMeta.textHex : '#FAF7F1',
          }}
        >
          <div className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] opacity-90">
            <Sparkles className="w-3.5 h-3.5" />
            Gunakan Kartu Spesial?
          </div>
          <h3 className="font-display font-semibold text-3xl mt-0.5 leading-tight">{tile.name}</h3>
          <div className="text-xs opacity-90 mt-0.5">Milik {owner.name}</div>
        </div>

        <div className="p-5 space-y-4 bg-[#FAF7F1]">
          <div className="p-3.5 rounded-xl bg-[#F3EDE2] border border-[#B08D57]/35 flex items-center justify-between text-xs">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#8C6D3F] font-semibold">
                Tagihan Sewa
              </div>
              <div className="font-mono-num font-bold text-lg text-[#8F2D2D] mt-0.5">
                {formatRupiah(dec.rentAmount)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-[#6E655B] font-semibold">
                Kas {player.name}
              </div>
              <div className="font-mono-num font-semibold text-sm text-[#1F3A2E] mt-0.5">
                {formatRupiah(player.cash)}
              </div>
            </div>
          </div>

          {canAct ? (
            <div className="space-y-2">
              {dec.canUseRentWaiver && (
                <button
                  type="button"
                  onClick={() =>
                    onDispatch({
                      type: 'RESOLVE_LANDING_DECISION',
                      playerId: player.id,
                      decision: 'use_rent_waiver',
                    })
                  }
                  className="atelier-btn-primary w-full py-3 px-4 rounded-xl font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-[#D4BC8E]" />
                  Pakai Voucher Bebas Sewa (Rp 0)
                </button>
              )}

              {dec.canUseHostileTakeover && (
                <button
                  type="button"
                  onClick={() =>
                    onDispatch({
                      type: 'RESOLVE_LANDING_DECISION',
                      playerId: player.id,
                      decision: 'use_hostile_takeover',
                    })
                  }
                  className="atelier-btn w-full py-3 px-4 rounded-xl bg-[#8F2D2D] text-[#FAF7F1] border-[#C5A467] font-semibold text-xs sm:text-sm flex flex-col items-center justify-center gap-0.5 cursor-pointer hover:brightness-110"
                >
                  <span className="flex items-center gap-1.5">
                    <Crown className="w-4 h-4 text-[#E6C98B]" />
                    Akuisisi Paksa — {formatRupiah(dec.takeoverPrice)}
                  </span>
                  <span className="text-[10px] font-normal opacity-85">
                    Langsung jadi milikmu · Tanpa bayar sewa
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  onDispatch({
                    type: 'RESOLVE_LANDING_DECISION',
                    playerId: player.id,
                    decision: 'pay_rent',
                  })
                }
                className="atelier-btn w-full py-2.5 px-4 rounded-xl bg-[#F3EDE2] text-[#1D1A16] font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Wallet className="w-3.5 h-3.5 text-[#8C6D3F]" />
                Simpan Kartu &amp; Bayar Sewa ({formatRupiah(dec.rentAmount)})
              </button>
            </div>
          ) : (
            <div className="py-2 text-center text-xs font-medium text-[#6E655B] flex items-center justify-center gap-1.5">
              {player.isBot && <Bot className="w-4 h-4 text-[#8C6D3F]" />}
              <span>
                {player.isBot
                  ? `${player.name} mempertimbangkan kartu spesial…`
                  : `Menunggu keputusan ${player.name}…`}
              </span>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
