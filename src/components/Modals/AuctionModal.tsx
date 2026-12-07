import React from 'react';
import { motion } from 'framer-motion';
import { Bot, Gavel } from 'lucide-react';
import { BOARD_TILES, COLOR_GROUP_META } from '../../engine/boardData';
import { GameAction, GameState } from '../../engine/types';
import { formatRupiah, formatRupiahShort } from '../../utils/format';
import { TokenIcon } from '../Icons';

interface AuctionModalProps {
  state: GameState;
  localPlayerIds: string[];
  onDispatch: (action: GameAction) => void;
}

export const AuctionModal: React.FC<AuctionModalProps> = ({
  state,
  localPlayerIds,
  onDispatch,
}) => {
  const auction = state.auction;
  if (!auction) return null;

  const tile = BOARD_TILES[auction.tileId];
  const groupMeta = tile.group ? COLOR_GROUP_META[tile.group] : null;
  const activeBidderId = auction.activeBidderIds[auction.currentBidderIndex];
  const activeBidder = state.players.find((p) => p.id === activeBidderId);
  const highestBidder = auction.highestBidderId
    ? state.players.find((p) => p.id === auction.highestBidderId)
    : null;

  const canAct = Boolean(
    activeBidder && !activeBidder.isBot && localPlayerIds.includes(activeBidder.id)
  );
  const minBid =
    auction.highestBidderId === null
      ? Math.max(auction.minIncrement, auction.startingBid ?? 0)
      : auction.currentBid + auction.minIncrement;

  const increments = [100_000, 250_000, 500_000, 1_000_000];

  return (
    <div className="fixed inset-0 z-40 bg-[#1D1A16]/45 backdrop-blur-[2px] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-md rounded-2xl atelier-card overflow-hidden text-[#1D1A16]"
      >
        <div
          className="px-5 py-4 text-center border-b-2 border-[#C5A467]"
          style={{
            backgroundColor: groupMeta ? groupMeta.hex : '#2C241D',
            color: groupMeta ? groupMeta.textHex : '#FAF7F1',
          }}
        >
          <div className="flex items-center justify-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em] opacity-90">
            <motion.span
              key={auction.currentBid}
              initial={{ rotate: -25 }}
              animate={{ rotate: [0, -20, 0] }}
              transition={{ duration: 0.35 }}
            >
              <Gavel className="w-3.5 h-3.5" />
            </motion.span>
            Balai Lelang Nusantara
          </div>
          <h3 className="font-display font-semibold text-3xl mt-0.5 leading-tight">{tile.name}</h3>
          <div className="text-xs opacity-85 mt-0.5">
            Harga Sertifikat: <span className="font-mono-num">{formatRupiah(tile.price ?? 0)}</span>
          </div>
        </div>

        <div className="p-5 space-y-4 bg-[#FAF7F1]">
          <div className="p-4 rounded-xl bg-[#F3EDE2] border border-[#B08D57]/40 text-center">
            <div className="text-[10px] uppercase tracking-[0.2em] text-[#8C6D3F] font-semibold">
              Tawaran Tertinggi
            </div>
            <motion.div
              key={auction.currentBid}
              initial={{ scale: 1.08 }}
              animate={{ scale: 1 }}
              className="font-mono-num font-semibold text-2xl sm:text-3xl text-[#1D1A16] mt-1"
            >
              {auction.currentBid > 0 ? formatRupiah(auction.currentBid) : 'Belum Ada Tawaran'}
            </motion.div>
            <div className="text-xs text-[#5C5349] mt-1">
              {highestBidder
                ? `Penawar Tertinggi: ${highestBidder.name}`
                : `Penawaran dibuka mulai ${formatRupiah(minBid)}`}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {auction.activeBidderIds.map((pid) => {
              const p = state.players.find((pl) => pl.id === pid);
              if (!p) return null;
              const isTurn = pid === activeBidderId;
              return (
                <div
                  key={pid}
                  className={`px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1.5 border ${
                    isTurn
                      ? 'bg-[#2C241D] border-[#2C241D] text-[#FAF7F1]'
                      : 'bg-[#F3EDE2] border-[#1D1A16]/10 text-[#6E655B]'
                  }`}
                >
                  <TokenIcon tokenId={p.tokenId} className="w-3.5 h-3.5" />
                  <span>{p.name}</span>
                </div>
              );
            })}
          </div>

          {activeBidder && (
            <div className="p-4 rounded-xl atelier-inset space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#1D1A16]">Giliran: {activeBidder.name}</span>
                <span className="font-mono-num font-semibold text-[#1F3A2E]">
                  Kas {formatRupiah(activeBidder.cash)}
                </span>
              </div>

              {canAct ? (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    {increments.map((inc) => {
                      const target =
                        auction.highestBidderId === null ? inc : auction.currentBid + inc;
                      const affordable = target <= activeBidder.cash && target >= minBid;
                      return (
                        <button
                          key={inc}
                          type="button"
                          disabled={!affordable}
                          onClick={() =>
                            onDispatch({
                              type: 'AUCTION_BID',
                              playerId: activeBidder.id,
                              amount: target,
                            })
                          }
                          className="atelier-btn-primary py-2.5 px-3 rounded-xl disabled:opacity-35 font-semibold text-xs cursor-pointer"
                        >
                          Tawar {formatRupiahShort(target)}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onDispatch({ type: 'AUCTION_PASS', playerId: activeBidder.id })
                    }
                    className="atelier-btn w-full py-2.5 rounded-xl bg-[#F4E5E5] text-[#8F2D2D] font-semibold text-xs cursor-pointer"
                  >
                    Mundur dari Lelang
                  </button>
                </>
              ) : (
                <div className="py-2 text-center text-xs font-medium text-[#6E655B] flex items-center justify-center gap-1.5">
                  {activeBidder.isBot && <Bot className="w-4 h-4 text-[#8C6D3F]" />}
                  <span>
                    {activeBidder.isBot
                      ? `${activeBidder.name} sedang menimbang tawaran…`
                      : `Menunggu tawaran dari ${activeBidder.name}…`}
                  </span>
                </div>
              )}
            </div>
          )}

          {auction.bidHistory.length > 0 && (
            <div className="max-h-24 overflow-y-auto custom-scroll text-[11px] space-y-1 text-[#5C5349] px-1">
              {auction.bidHistory.slice(0, 6).map((item, idx) => {
                const p = state.players.find((pl) => pl.id === item.playerId);
                return (
                  <div key={idx} className="flex justify-between">
                    <span>{p?.name ?? 'Pemain'}</span>
                    <span
                      className={
                        item.passed ? 'text-[#8F2D2D]' : 'font-mono-num font-semibold text-[#1F3A2E]'
                      }
                    >
                      {item.passed ? 'Mundur' : formatRupiah(item.amount)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
