import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Bot, Compass, Gift } from 'lucide-react';
import { PendingCardState, PlayerState } from '../../engine/types';

interface CardFlipModalProps {
  pendingCard: PendingCardState;
  player: PlayerState;
  canResolve: boolean;
  onResolve: () => void;
}

export const CardFlipModal: React.FC<CardFlipModalProps> = ({
  pendingCard,
  player,
  canResolve,
  onResolve,
}) => {
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    setFlipped(false);
    const timer = window.setTimeout(() => setFlipped(true), 240);
    return () => window.clearTimeout(timer);
  }, [pendingCard.card.id]);

  const isChance = pendingCard.deck === 'chance';

  return (
    <div className="fixed inset-0 z-40 bg-[#1D1A16]/45 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="card-perspective w-full max-w-sm">
        <motion.div
          initial={{ scale: 0.85, y: 24, rotateY: 0 }}
          animate={{ scale: 1, y: 0, rotateY: flipped ? 180 : 0 }}
          transition={{ duration: 0.65, type: 'spring', stiffness: 165, damping: 20 }}
          className="preserve-3d relative w-full min-h-[330px]"
        >
          {/* Archival Tarot-Stock Card Back */}
          <div
            className={`backface-hidden absolute inset-0 rounded-2xl border border-[#C5A467] shadow-[0_24px_50px_-12px_rgba(20,16,12,0.45)] flex flex-col items-center justify-center p-7 text-center ${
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
          </div>

          {/* Archival Cotton Card Front */}
          <div
            style={{ transform: 'rotateY(180deg)' }}
            className="backface-hidden absolute inset-0 rounded-2xl atelier-card overflow-hidden flex flex-col"
          >
            <div
              className={`px-5 py-4 text-center border-b-2 border-[#C5A467] ${
                isChance ? 'bg-[#1E2E47] text-[#F6EFE2]' : 'bg-[#7E352B] text-[#F6EFE2]'
              }`}
            >
              <div className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#E6C98B]">
                {isChance ? <Compass className="w-3.5 h-3.5" /> : <Gift className="w-3.5 h-3.5" />}
                {isChance ? 'Kartu Kesempatan' : 'Kartu Dana Umum'}
              </div>
              <div className="text-xs font-medium opacity-90 mt-0.5">Untuk {player.name}</div>
            </div>

            <div className="flex-1 p-6 flex flex-col items-center justify-center text-center bg-[#FAF7F1]">
              <h3 className="font-display font-semibold text-2xl sm:text-3xl text-[#1D1A16] leading-snug">
                {pendingCard.card.title}
              </h3>
              <div className="w-12 h-px bg-[#C5A467] my-3.5" />
              <p className="text-xs sm:text-sm text-[#5C5349] leading-relaxed">
                {pendingCard.card.description}
              </p>
            </div>

            <div className="p-4 pt-0 bg-[#FAF7F1]">
              {canResolve ? (
                <button
                  type="button"
                  onClick={onResolve}
                  className="atelier-btn-primary w-full py-3 rounded-xl font-semibold text-xs sm:text-sm tracking-[0.08em] uppercase cursor-pointer"
                >
                  Terapkan &amp; Lanjutkan
                </button>
              ) : (
                <div className="py-2.5 text-center text-xs font-medium text-[#6E655B] flex items-center justify-center gap-1.5">
                  {player.isBot && <Bot className="w-4 h-4 text-[#8C6D3F]" />}
                  <span>
                    {player.isBot
                      ? `${player.name} membaca kartu…`
                      : `Menunggu ${player.name} melanjutkan…`}
                  </span>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
