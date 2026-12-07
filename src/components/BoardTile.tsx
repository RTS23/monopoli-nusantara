import React from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Car, Crown, Lock, Siren } from 'lucide-react';
import { COLOR_GROUP_META, getTileGridPosition } from '../engine/boardData';
import { PlayerState, PropertyState, TileData } from '../engine/types';
import { formatRupiahShort } from '../utils/format';
import { TileCategoryIcon } from './Icons';

interface BoardTileProps {
  tile: TileData;
  ownership?: PropertyState;
  owner?: PlayerState;
  isHighlighted: boolean;
  isCurrentLanding: boolean;
  freeParkingPool: number;
  freeParkingJackpot: boolean;
  onSelect: (tileId: number) => void;
}

function renderHouses(houses: number, side: 'bottom' | 'left' | 'top' | 'right' | 'corner') {
  if (houses <= 0) return null;
  const vertical = side === 'left' || side === 'right';

  if (houses === 5) {
    return (
      <motion.div
        key="hotel"
        initial={{ scale: 0, y: -6 }}
        animate={{ scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 450, damping: 18 }}
        title="Hotel"
        className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-[4px] bg-gradient-to-br from-rose-500 to-red-700 border border-amber-300 shadow-[0_2px_6px_rgba(0,0,0,0.45)] flex items-center justify-center text-amber-200"
      >
        <Crown className="w-2.5 h-2.5" strokeWidth={2.8} />
      </motion.div>
    );
  }

  return (
    <div className={`flex items-center justify-center gap-[2px] ${vertical ? 'flex-col' : 'flex-row'}`}>
      {Array.from({ length: houses }).map((_, idx) => (
        <motion.span
          key={idx}
          initial={{ scale: 0, y: -5 }}
          animate={{ scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 500, damping: 20 }}
          title={`Rumah ${idx + 1}`}
          className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-[3px] bg-gradient-to-br from-emerald-400 to-emerald-600 border border-white/90 shadow-xs"
        />
      ))}
    </div>
  );
}

export const BoardTile: React.FC<BoardTileProps> = ({
  tile,
  ownership,
  owner,
  isHighlighted,
  isCurrentLanding,
  freeParkingPool,
  freeParkingJackpot,
  onSelect,
}) => {
  const { row, col, side } = getTileGridPosition(tile.id);
  const groupMeta = tile.group ? COLOR_GROUP_META[tile.group] : null;
  const isMortgaged = Boolean(ownership?.mortgaged);

  const highlightRing = isCurrentLanding
    ? 'ring-2 ring-inset ring-amber-400 bg-[#fffbeb] shadow-[inset_0_0_16px_rgba(251,191,36,0.28)]'
    : isHighlighted
      ? 'ring-2 ring-inset ring-emerald-400 bg-[#ecfdf5] shadow-[inset_0_0_14px_rgba(16,185,129,0.28)]'
      : 'bg-[#f8fafc] hover:bg-white';

  // Modern Corner Tiles (0, 10, 20, 30)
  if (side === 'corner') {
    return (
      <button
        type="button"
        onClick={() => onSelect(tile.id)}
        style={{ gridRow: row, gridColumn: col }}
        className={`relative overflow-hidden text-left transition-all cursor-pointer select-none ${highlightRing}`}
      >
        {tile.id === 0 && (
          <div className="w-full h-full flex flex-col items-center justify-center p-1 text-center bg-gradient-to-br from-emerald-50 via-white to-amber-50">
            <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-[7px] sm:text-[8.5px] font-extrabold text-emerald-700 uppercase tracking-tight leading-none">
              +Rp 2 Jt
            </span>
            <span className="font-display font-black text-sm sm:text-lg bg-gradient-to-r from-emerald-700 to-teal-600 bg-clip-text text-transparent leading-tight mt-0.5">
              MULAI
            </span>
            <ArrowLeft className="w-3.5 h-3.5 text-emerald-600 mt-0.5" strokeWidth={2.8} />
          </div>
        )}

        {tile.id === 10 && (
          <div className="w-full h-full relative bg-slate-100">
            <div className="absolute top-0 right-0 w-[68%] h-[68%] bg-gradient-to-br from-orange-500 to-amber-600 border-l border-b border-slate-900/30 rounded-bl-lg flex flex-col items-center justify-center p-0.5 text-center shadow-inner">
              <div
                className="w-full h-full flex flex-col items-center justify-center rounded-bl-md"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(90deg, rgba(15,23,42,0.22) 0 2px, transparent 2px 7px)',
                }}
              >
                <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white drop-shadow-xs" strokeWidth={2.5} />
                <span className="text-[6.5px] sm:text-[8px] font-display font-black text-white uppercase tracking-wider mt-0.5">
                  PENJARA
                </span>
              </div>
            </div>
            <span className="absolute bottom-1 left-1 text-[6px] sm:text-[7.5px] font-bold uppercase tracking-tight text-slate-500 leading-none">
              Lewat
            </span>
          </div>
        )}

        {tile.id === 20 && (
          <div className="w-full h-full flex flex-col items-center justify-center p-1 text-center bg-gradient-to-br from-amber-50 via-white to-sky-50">
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-600">
              <Car className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={2.4} />
            </div>
            <span className="font-display font-black text-[7.5px] sm:text-[9px] text-slate-800 uppercase leading-tight mt-1">
              PARKIR BEBAS
            </span>
            {freeParkingJackpot && freeParkingPool > 0 && (
              <span className="mt-0.5 px-1.5 py-0.2 rounded-full bg-amber-500 text-[7px] font-mono-num font-extrabold text-slate-950">
                {formatRupiahShort(freeParkingPool)}
              </span>
            )}
          </div>
        )}

        {tile.id === 30 && (
          <div className="w-full h-full flex flex-col items-center justify-center p-1 text-center bg-gradient-to-br from-rose-50 via-white to-red-100">
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-rose-500/15 border border-rose-400/40 flex items-center justify-center text-rose-600">
              <Siren className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={2.4} />
            </div>
            <span className="font-display font-black text-[7.5px] sm:text-[9px] text-rose-800 uppercase leading-tight mt-1">
              MASUK PENJARA
            </span>
          </div>
        )}
      </button>
    );
  }

  // Edge Tiles
  const isHorizontalBar = side === 'bottom' || side === 'top';
  const flexDir =
    side === 'bottom'
      ? 'flex-col'
      : side === 'top'
        ? 'flex-col-reverse'
        : side === 'left'
          ? 'flex-row-reverse'
          : 'flex-row';

  const colorStripClass = isHorizontalBar ? 'w-full h-[23%] min-h-[11px]' : 'h-full w-[23%] min-w-[11px]';

  return (
    <button
      type="button"
      onClick={() => onSelect(tile.id)}
      style={{ gridRow: row, gridColumn: col }}
      className={`relative flex ${flexDir} overflow-hidden transition-all cursor-pointer select-none ${highlightRing} ${
        isMortgaged ? 'mortgaged-pattern' : ''
      }`}
      title={`${tile.name}${tile.price ? ` — ${formatRupiahShort(tile.price)}` : ''}`}
    >
      {/* Glossy Modern Color Group Band */}
      {groupMeta && (
        <div
          className={`${colorStripClass} shrink-0 flex items-center justify-center relative overflow-hidden`}
          style={{
            background: `linear-gradient(135deg, ${groupMeta.hex} 0%, ${groupMeta.hex}dd 100%)`,
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35)',
          }}
        >
          {renderHouses(ownership?.houses ?? 0, side)}
        </div>
      )}

      {/* Tile Body */}
      <div className="flex-1 flex flex-col items-center justify-between px-[1px] py-[2px] sm:py-1 text-center min-w-0 min-h-0 overflow-hidden">
        {!groupMeta && (
          <div className="mt-0.5 flex items-center justify-center">
            <TileCategoryIcon tile={tile} className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
          </div>
        )}

        <span
          className={`font-display font-bold text-slate-900 leading-[1.06] tracking-[-0.03em] w-full px-[1px] ${
            isHorizontalBar
              ? tile.shortName.length >= 9 && !tile.shortName.includes(' ')
                ? 'text-[5.6px] sm:text-[6.5px] lg:text-[6.8px] xl:text-[7.5px]'
                : 'text-[6.2px] sm:text-[7.4px] lg:text-[7.8px] xl:text-[8.6px]'
              : 'text-[6.5px] sm:text-[8px] lg:text-[8.5px] xl:text-[9.2px]'
          }`}
        >
          {tile.shortName}
        </span>

        {tile.price && (
          <span className="font-mono-num font-bold text-[6px] sm:text-[7.5px] text-slate-600 leading-none">
            {formatRupiahShort(tile.price).replace('Rp ', '')}
          </span>
        )}
        {tile.taxAmount && (
          <span className="font-mono-num font-extrabold text-[6px] sm:text-[7.5px] text-rose-600 leading-none">
            -{formatRupiahShort(tile.taxAmount).replace('Rp ', '')}
          </span>
        )}
      </div>

      {/* Luminous Owner Ribbon on Outer Edge */}
      {owner && (
        <motion.div
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          className={`absolute ${
            side === 'bottom'
              ? 'bottom-0 left-0 right-0 h-[4px]'
              : side === 'top'
                ? 'top-0 left-0 right-0 h-[4px]'
                : side === 'left'
                  ? 'left-0 top-0 bottom-0 w-[4px]'
                  : 'right-0 top-0 bottom-0 w-[4px]'
          }`}
          style={{
            backgroundColor: owner.color,
            boxShadow: `0 0 8px ${owner.color}AA`,
          }}
        />
      )}

      {/* Sleek Mortgaged Tag */}
      {isMortgaged && (
        <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="px-1 py-0.5 rounded bg-rose-600/95 text-[6px] sm:text-[7px] font-black text-white tracking-wider uppercase -rotate-12 shadow-sm">
            Hipotek
          </span>
        </span>
      )}
    </button>
  );
};
