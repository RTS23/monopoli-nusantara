import React from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Bot, Building2, Skull } from 'lucide-react';
import { getPlayerLiquidatableValue } from '../../engine/rules';
import { GameAction, GameState } from '../../engine/types';
import { formatRupiah } from '../../utils/format';

interface DebtModalProps {
  state: GameState;
  localPlayerIds: string[];
  onDispatch: (action: GameAction) => void;
  onOpenLiquidate: () => void;
}

export const DebtModal: React.FC<DebtModalProps> = ({
  state,
  localPlayerIds,
  onDispatch,
  onOpenLiquidate,
}) => {
  const debt = state.debt;
  if (!debt) return null;

  const debtor = state.players.find((p) => p.id === debt.debtorId);
  if (!debtor) return null;

  const creditorName =
    debt.creditorId === 'bank'
      ? 'Bank Nusantara'
      : state.players.find((p) => p.id === debt.creditorId)?.name ?? 'Pemain';

  const canAct = !debtor.isBot && localPlayerIds.includes(debtor.id);
  const canPayNow = debtor.cash >= debt.amount;
  const maxLiquidatable = getPlayerLiquidatableValue(state, debtor.id);
  const shortfall = Math.max(0, debt.amount - debtor.cash);

  return (
    <div className="fixed inset-0 z-40 bg-[#1D1A16]/45 backdrop-blur-[2px] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md rounded-2xl atelier-card overflow-hidden text-[#1D1A16]"
      >
        <div className="px-5 py-4 bg-[#8F2D2D] text-[#FAF7F1] text-center border-b-2 border-[#C5A467]">
          <AlertTriangle className="w-6 h-6 mx-auto mb-1 text-[#E6C98B]" strokeWidth={1.75} />
          <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#E6C98B]">
            Kewajiban Pembayaran
          </div>
          <h3 className="font-display font-semibold text-2xl mt-0.5">Peringatan Tagihan</h3>
          <p className="text-xs opacity-85 mt-0.5">{debt.reason}</p>
        </div>

        <div className="p-5 space-y-4 bg-[#FAF7F1]">
          <div className="p-4 rounded-xl bg-[#F4E5E5]/60 border border-[#8F2D2D]/20 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[#5C5349]">Pemain</span>
              <strong className="text-[#1D1A16]">{debtor.name}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5C5349]">Kepada</span>
              <strong className="text-[#1D1A16]">{creditorName}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5C5349]">Total Tagihan</span>
              <strong className="font-mono-num text-[#8F2D2D]">{formatRupiah(debt.amount)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5C5349]">Kas Tersedia</span>
              <strong className="font-mono-num text-[#1F3A2E]">{formatRupiah(debtor.cash)}</strong>
            </div>
            {shortfall > 0 && (
              <div className="flex justify-between pt-2 border-t border-[#8F2D2D]/20">
                <span className="text-[#8F2D2D] font-medium">Kekurangan Dana</span>
                <strong className="font-mono-num text-[#8F2D2D]">{formatRupiah(shortfall)}</strong>
              </div>
            )}
          </div>

          {canAct ? (
            <div className="flex flex-col gap-2">
              {canPayNow ? (
                <button
                  type="button"
                  onClick={() => onDispatch({ type: 'PAY_DEBT', playerId: debtor.id })}
                  className="atelier-btn-primary w-full py-3 rounded-xl font-semibold text-xs sm:text-sm uppercase tracking-wider cursor-pointer"
                >
                  Lunasi Tagihan ({formatRupiah(debt.amount)})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenLiquidate}
                  disabled={maxLiquidatable <= debtor.cash}
                  className="atelier-btn-brass w-full py-3 rounded-xl disabled:opacity-40 font-semibold text-xs flex items-center justify-center gap-2 uppercase tracking-wider cursor-pointer"
                >
                  <Building2 className="w-4 h-4 text-[#D4BC8E]" />
                  Likuidasi Rumah / Hipotek Properti
                </button>
              )}

              <button
                type="button"
                onClick={() => onDispatch({ type: 'DECLARE_BANKRUPTCY', playerId: debtor.id })}
                className="atelier-btn w-full py-2.5 rounded-xl bg-[#F4E5E5] text-[#8F2D2D] font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Skull className="w-3.5 h-3.5" />
                Nyatakan Bangkrut &amp; Serahkan Aset
              </button>
            </div>
          ) : (
            <div className="py-2 text-center text-xs text-[#6E655B] flex items-center justify-center gap-1.5">
              {debtor.isBot && <Bot className="w-4 h-4 text-[#8C6D3F]" />}
              <span>
                {debtor.isBot
                  ? `${debtor.name} sedang mengatur aset…`
                  : `Menunggu ${debtor.name} menyelesaikan tagihan…`}
              </span>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
