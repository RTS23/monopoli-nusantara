import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import { RotateCcw, Trophy } from 'lucide-react';
import { TEAM_META } from '../../engine/boardData';
import { getPlayerNetWorth, getPlayerProperties } from '../../engine/rules';
import { GameState } from '../../engine/types';
import { formatRupiah } from '../../utils/format';
import { TokenIcon } from '../Icons';

interface VictoryModalProps {
  state: GameState;
  onPlayAgain: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({ state, onPlayAgain }) => {
  const winner = state.players.find((p) => p.id === state.winnerId) ?? state.players[0];
  const winningTeamId = state.settings.enableTeams ? state.winnerTeamId ?? winner?.teamId ?? null : null;
  const winningTeamPlayers = winningTeamId
    ? state.players.filter((p) => p.teamId === winningTeamId)
    : [];
  const teamCombinedWorth = winningTeamPlayers.reduce(
    (sum, p) => sum + getPlayerNetWorth(state, p.id),
    0
  );

  useEffect(() => {
    const end = Date.now() + 2400;
    const frame = () => {
      confetti({
        particleCount: 3,
        angle: 60,
        spread: 52,
        origin: { x: 0, y: 0.7 },
        colors: ['#C5A467', '#1F3A2E', '#FAF7F1', '#8F2D2D'],
      });
      confetti({
        particleCount: 3,
        angle: 120,
        spread: 52,
        origin: { x: 1, y: 0.7 },
        colors: ['#C5A467', '#1F3A2E', '#FAF7F1', '#8F2D2D'],
      });
      if (Date.now() < end) requestAnimationFrame(frame);
    };
    frame();
  }, []);

  const ranked = [...state.players].sort((a, b) => {
    if (winningTeamId) {
      const aWin = a.teamId === winningTeamId ? 1 : 0;
      const bWin = b.teamId === winningTeamId ? 1 : 0;
      if (aWin !== bWin) return bWin - aWin;
    }
    if (a.id === winner.id) return -1;
    if (b.id === winner.id) return 1;
    return (b.bankruptOrder ?? 99) - (a.bankruptOrder ?? 99);
  });

  return (
    <div className="fixed inset-0 z-50 bg-[#1D1A16]/55 backdrop-blur-[3px] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-lg rounded-2xl atelier-card overflow-hidden text-[#1D1A16]"
      >
        <div className="px-6 py-7 bg-[#2C241D] text-[#FAF7F1] text-center border-b-2 border-[#C5A467]">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full border border-[#C5A467] mb-3">
            <Trophy className="w-7 h-7 text-[#E6C98B]" strokeWidth={1.6} />
          </div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.26em] text-[#D4BC8E]">
            {winningTeamId ? 'Juara Tim Monopoli Nusantara' : 'Pemenang Monopoli Nusantara'}
          </div>
          <h2 className="font-display font-semibold text-4xl mt-1">
            {winningTeamId ? TEAM_META[winningTeamId].name : winner.name}
          </h2>
          {winningTeamId && (
            <div className="text-xs text-[#FAF7F1]/85 mt-1">
              {winningTeamPlayers.map((p) => p.name).join(' · ')}
            </div>
          )}
          <p className="text-xs text-[#D4BC8E]/90 mt-1.5">
            {winningTeamId ? 'Total Kekayaan Tim:' : 'Total Kekayaan:'}{' '}
            <strong className="font-mono-num text-[#FAF7F1]">
              {formatRupiah(winningTeamId ? teamCombinedWorth : getPlayerNetWorth(state, winner.id))}
            </strong>{' '}
            · {state.turnNumber} Putaran
          </p>
        </div>

        <div className="p-5 space-y-4 bg-[#FAF7F1]">
          <div className="space-y-2">
            {ranked.map((p, idx) => {
              const propCount = getPlayerProperties(state, p.id).length;
              return (
                <div
                  key={p.id}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                    idx === 0
                      ? 'bg-[#F3EDE2] border-[#B08D57]/50'
                      : 'bg-[#FAF7F1] border-[#1D1A16]/10 opacity-85'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono-num font-semibold text-xs text-[#8C6D3F] w-6 text-center">
                      #{idx + 1}
                    </span>
                    <span
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-[#FAF7F1]"
                      style={{ backgroundColor: p.color }}
                    >
                      <TokenIcon tokenId={p.tokenId} className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="font-semibold text-sm text-[#1D1A16] flex items-center gap-1.5">
                        {p.name}
                        {state.settings.enableTeams && p.teamId && (
                          <span
                            className="px-1.5 py-px rounded text-[9px] font-bold text-[#FAF7F1] uppercase"
                            style={{ backgroundColor: TEAM_META[p.teamId].hex }}
                          >
                            {TEAM_META[p.teamId].shortName}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#6E655B]">
                        Sewa diterima {formatRupiah(p.stats.rentCollected)} · {propCount} properti
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono-num font-semibold">
                    {p.bankrupt ? (
                      <span className="text-[#8F2D2D] uppercase text-[11px]">Bangkrut</span>
                    ) : (
                      <span className="text-[#1F3A2E]">
                        {formatRupiah(getPlayerNetWorth(state, p.id))}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onPlayAgain}
            className="atelier-btn-primary w-full py-3.5 rounded-xl font-semibold text-xs sm:text-sm uppercase tracking-[0.1em] flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-[#D4BC8E]" />
            Kembali ke Lobby &amp; Main Lagi
          </button>
        </div>
      </motion.div>
    </div>
  );
};
