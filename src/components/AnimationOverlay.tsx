import React, { useEffect, useLayoutEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Building2,
  Check,
  Crown,
  Droplets,
  Home,
  Lock,
  MapPin,
  Train,
  Zap,
} from 'lucide-react';
import { TokenId } from '../engine/types';
import { formatRupiah, formatRupiahShort } from '../utils/format';
import { CityPostcard } from './CityPostcard';
import { TokenIcon } from './Icons';

export interface FloatingCashItem {
  id: string;
  playerName: string;
  delta: number;
  reason: string;
}

export interface BannerNotice {
  id: string;
  title: string;
  subtitle?: string;
  tone: 'gold' | 'emerald' | 'crimson' | 'sky';
}

export interface StampEffect {
  id: string;
  label: string;
  subtitle?: string;
  color: 'emerald' | 'red' | 'amber' | 'blue';
}

export interface BuildShowcaseEffect {
  id: string;
  tileName: string;
  playerName: string;
  newLevel: number; // 1..4 = Rumah Joglo, 5 = Grand Hotel
  newRent: number;
  colorHex: string;
}

export interface TradeShowcaseEffect {
  id: string;
  fromName: string;
  fromColor: string;
  toName: string;
  toColor: string;
  fromSummary: string;
  toSummary: string;
}

export interface SellShowcaseEffect {
  id: string;
  kind: 'building' | 'property';
  tileName: string;
  playerName: string;
  refund: number;
  remainingLevel?: number;
}

export interface PropertyBuyShowcaseEffect {
  id: string;
  tileId: number;
  tileName: string;
  tileKind: 'property' | 'station' | 'utility';
  province?: string;
  headerHex: string;
  headerTextHex: string;
  price: number;
  playerId: string;
  playerName: string;
  playerColor: string;
  tokenId: TokenId;
  source: 'buy' | 'auction';
}

export interface CashTransferEffect {
  id: string;
  from: string; // playerId or 'bank'
  to: string; // playerId or 'bank'
  amount: number;
  reason: string;
}

interface AnimationOverlayProps {
  cashEffects: FloatingCashItem[];
  cashTransfers?: CashTransferEffect[];
  banner: BannerNotice | null;
  stamp: StampEffect | null;
  jailSlam: { id: string; playerName: string; reason: string } | null;
  propertyBuyShowcase: PropertyBuyShowcaseEffect | null;
  buildShowcase: BuildShowcaseEffect | null;
  tradeShowcase: TradeShowcaseEffect | null;
  sellShowcase: SellShowcaseEffect | null;
  fastMode?: boolean;
  onPropertyDeedArrived?: (playerId: string) => void;
}

const TONE_ACCENT: Record<BannerNotice['tone'], string> = {
  gold: 'border-t-[#B08D57]',
  emerald: 'border-t-[#1F3A2E]',
  crimson: 'border-t-[#8F2D2D]',
  sky: 'border-t-[#23395D]',
};

const STAMP_ACCENT: Record<StampEffect['color'], string> = {
  emerald: 'text-[#1F3A2E] border-[#1F3A2E]/40',
  red: 'text-[#8F2D2D] border-[#8F2D2D]/40',
  amber: 'text-[#8C6D3F] border-[#B08D57]/50',
  blue: 'text-[#23395D] border-[#23395D]/40',
};

const PropertyAcquisitionCard: React.FC<{
  effect: PropertyBuyShowcaseEffect;
  fastMode?: boolean;
  onArrived?: (playerId: string) => void;
}> = ({ effect, fastMode = false, onArrived }) => {
  const [stage, setStage] = useState<'present' | 'stamped' | 'fly'>('present');
  const [target, setTarget] = useState<{ x: number; y: number }>({ x: -320, y: -260 });

  useLayoutEffect(() => {
    const computeTarget = () => {
      const nodes = document.querySelectorAll<HTMLElement>(
        `[data-player-card="${effect.playerId}"]`
      );
      for (const el of Array.from(nodes)) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setTarget({
            x: rect.left + rect.width / 2 - window.innerWidth / 2,
            y: rect.top + rect.height / 2 - window.innerHeight / 2,
          });
          return;
        }
      }
      setTarget({
        x: -Math.min(window.innerWidth * 0.34, 340),
        y: -window.innerHeight * 0.36,
      });
    };
    computeTarget();
  }, [effect.id, effect.playerId]);

  useEffect(() => {
    setStage('present');
    const stampDelay = fastMode ? 170 : 280;
    const flyDelay = fastMode ? 680 : 1080;
    const arriveDelay = fastMode ? 930 : 1420;

    const t1 = window.setTimeout(() => setStage('stamped'), stampDelay);
    const t2 = window.setTimeout(() => setStage('fly'), flyDelay);
    const t3 = window.setTimeout(() => onArrived?.(effect.playerId), arriveDelay);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [effect.id, effect.playerId, fastMode, onArrived]);

  const isFly = stage === 'fly';
  const isStamped = stage === 'stamped' || isFly;
  const flyDuration = fastMode ? 0.38 : 0.56;

  return (
    <motion.div
      key={effect.id}
      initial={{ opacity: 0, x: 0, y: 28, scale: 0.86, rotate: 0 }}
      animate={
        isFly
          ? {
              opacity: [1, 0.96, 0],
              x: target.x,
              y: target.y,
              scale: 0.22,
              rotate: -7,
            }
          : stage === 'stamped'
            ? {
                opacity: 1,
                x: 0,
                y: 0,
                scale: [1, 0.975, 1.01, 1],
                rotate: 0,
              }
            : {
                opacity: 1,
                x: 0,
                y: 0,
                scale: 1,
                rotate: 0,
              }
      }
      exit={{ opacity: 0, scale: 0.18 }}
      transition={
        isFly
          ? { duration: flyDuration, ease: [0.42, 0, 0.2, 1] }
          : { duration: 0.32, ease: [0.22, 1, 0.36, 1] }
      }
      className="fixed inset-0 flex items-center justify-center px-4 z-50"
    >
      <div className="relative w-[262px] sm:w-[278px] rounded-2xl atelier-card overflow-hidden border border-[#C5A467]/75 shadow-[0_24px_60px_-14px_rgba(29,24,18,0.42)]">
        {/* Owner's signature spine illuminates once stamped */}
        <motion.span
          initial={{ scaleY: 0 }}
          animate={{ scaleY: isStamped ? 1 : 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="absolute left-0 top-0 bottom-0 w-1.5 z-20 origin-top"
          style={{ backgroundColor: effect.playerColor }}
        />

        {/* Subtle Satin-Brass Sheen Sweep on Endorsement */}
        {isStamped && (
          <motion.div
            initial={{ x: '-130%', opacity: 0.65 }}
            animate={{ x: '160%', opacity: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute inset-y-0 w-24 z-30 -skew-x-12 bg-gradient-to-r from-transparent via-[#F6E6C2]/55 to-transparent"
          />
        )}

        {/* Archival Deed Header */}
        <div
          className="px-4 py-3 text-center border-b-2 border-[#C5A467]"
          style={{ backgroundColor: effect.headerHex, color: effect.headerTextHex }}
        >
          <div className="text-[9px] font-semibold uppercase tracking-[0.24em] opacity-90">
            {effect.source === 'auction' ? 'Dimenangkan Lelang' : 'Sertifikat Properti'}
          </div>
          <div className="font-display font-semibold text-2xl leading-tight mt-0.5 truncate">
            {effect.tileName}
          </div>
          {effect.province && (
            <div className="inline-flex items-center gap-1 text-[10px] font-medium opacity-85 mt-0.5">
              <MapPin className="w-2.5 h-2.5" />
              {effect.province}
            </div>
          )}
        </div>

        {/* Archival Artwork / Utility Crest + Price */}
        <div className="p-3.5 bg-[#FAF7F1] space-y-2.5">
          {effect.tileKind === 'property' ? (
            <CityPostcard tileId={effect.tileId} className="max-h-[118px] object-cover" />
          ) : (
            <div className="h-[88px] rounded-xl atelier-inset flex flex-col items-center justify-center gap-1.5 text-[#5C5349]">
              <div className="w-10 h-10 rounded-xl bg-[#EFE7D4] border border-[#C5A467]/60 text-[#8C6D3F] flex items-center justify-center">
                {effect.tileKind === 'station' ? (
                  <Train className="w-5 h-5" strokeWidth={1.7} />
                ) : effect.tileId === 12 ? (
                  <Zap className="w-5 h-5" strokeWidth={1.7} />
                ) : (
                  <Droplets className="w-5 h-5" strokeWidth={1.7} />
                )}
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8C6D3F]">
                {effect.tileKind === 'station' ? 'Jaringan Transportasi' : 'Utilitas Nusantara'}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between text-[11px] px-1">
            <span className="text-[#6E655B]">Nilai Akta</span>
            <span className="font-mono-num font-semibold text-[#1D1A16]">
              {formatRupiah(effect.price)}
            </span>
          </div>

          {/* Ownership Endorsement Seal Ribbon — stamps onto card */}
          <div className="min-h-[46px] flex items-center justify-center">
            <motion.div
              initial={{ opacity: 0, scale: 1.45, rotate: -4 }}
              animate={
                isStamped
                  ? { opacity: 1, scale: 1, rotate: 0 }
                  : { opacity: 0, scale: 1.45, rotate: -4 }
              }
              transition={{ type: 'spring', stiffness: 380, damping: 22 }}
              className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-[#FAF7F1] border border-[#E6C98B]/70 shadow-md"
              style={{ backgroundColor: effect.playerColor }}
            >
              <div className="w-7 h-7 rounded-lg bg-[#FAF7F1]/18 border border-[#FAF7F1]/30 flex items-center justify-center shrink-0">
                <TokenIcon tokenId={effect.tokenId} className="w-4 h-4 text-[#FAF7F1]" />
              </div>
              <div className="flex-1 min-w-0 text-left">
                <div className="text-[8.5px] uppercase tracking-[0.2em] text-[#F6E6C2] font-semibold leading-none">
                  Hak Milik Sah
                </div>
                <div className="font-display font-semibold text-base leading-tight truncate mt-0.5">
                  Milik {effect.playerName}
                </div>
              </div>
              <div className="w-6 h-6 rounded-full bg-[#E6C98B] text-[#1D1A16] flex items-center justify-center shrink-0 shadow-xs">
                <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

function getAnchorCenter(targetId: string): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: 0, y: 0 };
  if (targetId === 'bank') {
    return { x: window.innerWidth / 2, y: window.innerHeight * 0.48 };
  }
  const nodes = document.querySelectorAll<HTMLElement>(`[data-player-card="${targetId}"]`);
  for (const el of Array.from(nodes)) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    }
  }
  return { x: window.innerWidth * 0.16, y: window.innerHeight * 0.12 };
}

const CashTransferFlight: React.FC<{
  transfer: CashTransferEffect;
  fastMode?: boolean;
}> = ({ transfer, fastMode = false }) => {
  const [coords, setCoords] = useState<{
    start: { x: number; y: number };
    end: { x: number; y: number };
  } | null>(null);

  useLayoutEffect(() => {
    setCoords({
      start: getAnchorCenter(transfer.from),
      end: getAnchorCenter(transfer.to),
    });
  }, [transfer.id, transfer.from, transfer.to]);

  if (!coords) return null;

  const isPlayerGain = transfer.to !== 'bank';
  const duration = fastMode ? 0.44 : 0.72;
  const midX = (coords.start.x + coords.end.x) / 2;
  const midY = Math.min(coords.start.y, coords.end.y) - 36;
  const billCount = transfer.amount >= 1_500_000 ? 4 : 3;

  return (
    <div className="fixed inset-0 pointer-events-none z-50">
      {Array.from({ length: billCount }).map((_, idx) => {
        const spreadX = (idx - (billCount - 1) / 2) * 18;
        const spreadY = (idx - (billCount - 1) / 2) * 8;
        const tilt = (idx - (billCount - 1) / 2) * 10;
        return (
          <motion.div
            key={`${transfer.id}-bill-${idx}`}
            initial={{
              x: coords.start.x - 42,
              y: coords.start.y - 18,
              scale: 0.62,
              rotate: tilt - 10,
              opacity: 0,
            }}
            animate={{
              x: [coords.start.x - 42, midX + spreadX - 42, coords.end.x - 42],
              y: [coords.start.y - 18, midY + spreadY - 18, coords.end.y - 18],
              scale: [0.68, 1.04, 0.56],
              rotate: [tilt - 10, tilt, tilt + 8],
              opacity: [0, 1, 1, 0],
            }}
            transition={{
              duration,
              delay: idx * (fastMode ? 0.045 : 0.075),
              ease: [0.22, 1, 0.36, 1],
              times: [0, 0.45, 1],
            }}
            className={`fixed top-0 left-0 w-[84px] h-[38px] rounded-lg border shadow-[0_10px_22px_-6px_rgba(29,24,18,0.38)] flex items-center justify-between px-2 overflow-hidden ${
              isPlayerGain
                ? 'bg-[#FAF7F1] border-[#1F3A2E]/65 text-[#1F3A2E]'
                : 'bg-[#FAF7F1] border-[#8F2D2D]/60 text-[#8F2D2D]'
            }`}
          >
            {/* Inner filigree hairline */}
            <div
              className={`absolute inset-[3px] rounded border pointer-events-none ${
                isPlayerGain ? 'border-[#C5A467]/55' : 'border-[#8F2D2D]/25'
              }`}
            />
            <span
              className={`relative z-10 w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold ${
                isPlayerGain
                  ? 'bg-[#1F3A2E] text-[#E6C98B]'
                  : 'bg-[#8F2D2D] text-[#FAF7F1]'
              }`}
            >
              Rp
            </span>
            <span className="relative z-10 font-mono-num font-bold text-[10px] tracking-tight truncate">
              {formatRupiahShort(transfer.amount).replace(/^Rp\s*/, '')}
            </span>
          </motion.div>
        );
      })}
    </div>
  );
};

export const AnimationOverlay: React.FC<AnimationOverlayProps> = ({
  cashEffects,
  cashTransfers = [],
  banner,
  stamp,
  jailSlam,
  propertyBuyShowcase,
  buildShowcase,
  tradeShowcase,
  sellShowcase,
  fastMode = false,
  onPropertyDeedArrived,
}) => {
  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
      {/* Flying Archival Rupiah Banknotes between Players & Bank */}
      <AnimatePresence>
        {cashTransfers.map((tr) => (
          <CashTransferFlight key={tr.id} transfer={tr} fastMode={fastMode} />
        ))}
      </AnimatePresence>

      {/* Archival Property Acquisition Deed Stamp & Fly-to-Owner */}
      <AnimatePresence>
        {propertyBuyShowcase && (
          <PropertyAcquisitionCard
            key={propertyBuyShowcase.id}
            effect={propertyBuyShowcase}
            fastMode={fastMode}
            onArrived={onPropertyDeedArrived}
          />
        )}
      </AnimatePresence>

      {/* Top Center Editorial Banner */}
      <AnimatePresence>
        {banner && (
          <motion.div
            key={banner.id}
            initial={{ opacity: 0, y: -20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="fixed top-28 md:top-16 left-1/2 -translate-x-1/2 z-50"
          >
            <div
              className={`px-6 py-3 rounded-xl atelier-card border-t-[3px] text-center min-w-[240px] max-w-[90vw] ${TONE_ACCENT[banner.tone]}`}
            >
              <div className="font-display font-semibold text-xl text-[#1D1A16] leading-tight">
                {banner.title}
              </div>
              {banner.subtitle && (
                <div className="text-[11.5px] font-medium text-[#5C5349] mt-0.5">
                  {banner.subtitle}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Architectural Build Animation Showcase (Rumah Joglo / Grand Hotel) */}
      <AnimatePresence>
        {buildShowcase && (
          <motion.div
            key={buildShowcase.id}
            initial={{ opacity: 0, y: 26, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -18, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
            className="fixed inset-x-0 top-1/2 -translate-y-1/2 flex items-center justify-center px-4 z-50"
          >
            <div className="w-full max-w-xs rounded-2xl atelier-card overflow-hidden text-center">
              <div
                className="h-1.5 w-full"
                style={{ backgroundColor: buildShowcase.colorHex }}
              />
              <div className="px-6 py-5 bg-[#FAF7F1]">
                <motion.div
                  initial={{ y: -24, opacity: 0, scale: 0.7 }}
                  animate={{ y: 0, opacity: 1, scale: 1 }}
                  transition={{ delay: 0.08, type: 'spring', stiffness: 280, damping: 18 }}
                  className={`mx-auto w-14 h-14 rounded-2xl flex items-center justify-center border ${
                    buildShowcase.newLevel === 5
                      ? 'bg-[#8F2D2D] border-[#C5A467] text-[#E6C98B]'
                      : 'bg-[#1F3A2E] border-[#C5A467] text-[#E6C98B]'
                  } shadow-md mb-3`}
                >
                  {buildShowcase.newLevel === 5 ? (
                    <Crown className="w-7 h-7" strokeWidth={1.7} />
                  ) : (
                    <Home className="w-7 h-7" strokeWidth={1.7} />
                  )}
                </motion.div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#8C6D3F]">
                  {buildShowcase.newLevel === 5
                    ? 'Grand Hotel Berdiri'
                    : `Rumah Joglo ke-${buildShowcase.newLevel}`}
                </div>
                <div className="font-display font-semibold text-2xl text-[#1D1A16] mt-0.5">
                  {buildShowcase.tileName}
                </div>
                <div className="mt-2.5 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E4EFE9] border border-[#1F3A2E]/20 text-[11px] font-semibold text-[#1F3A2E]">
                  <span>Sewa Baru:</span>
                  <span className="font-mono-num">{formatRupiah(buildShowcase.newRent)}</span>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Animated Trade Exchange Showcase (Crossing Deeds!) */}
      <AnimatePresence>
        {tradeShowcase && (
          <motion.div
            key={tradeShowcase.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 flex items-center justify-center px-4 z-50"
          >
            <div className="w-full max-w-md rounded-2xl atelier-card p-5 text-center space-y-4">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#8C6D3F]">
                  Pertukaran Sertifikat
                </div>
                <div className="font-display font-semibold text-2xl text-[#1D1A16]">
                  Kesepakatan Disahkan
                </div>
              </div>

              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5">
                <motion.div
                  initial={{ x: -24, opacity: 0 }}
                  animate={{ x: [0, 8, 0], opacity: 1 }}
                  transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                  className="relative p-3 rounded-xl atelier-inset text-left overflow-hidden"
                >
                  <span
                    className="absolute left-0 top-0 bottom-0 w-1"
                    style={{ backgroundColor: tradeShowcase.fromColor }}
                  />
                  <div className="pl-1.5">
                    <div className="text-[11px] font-semibold text-[#1D1A16] truncate">
                      {tradeShowcase.fromName}
                    </div>
                    <div className="text-[10px] text-[#5C5349] mt-0.5 line-clamp-2">
                      {tradeShowcase.fromSummary}
                    </div>
                  </div>
                </motion.div>

                <motion.div
                  initial={{ rotate: -180, scale: 0.7 }}
                  animate={{ rotate: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                  className="w-9 h-9 rounded-full bg-[#2C241D] border border-[#C5A467] text-[#E6C98B] flex items-center justify-center shrink-0"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </motion.div>

                <motion.div
                  initial={{ x: 24, opacity: 0 }}
                  animate={{ x: [0, -8, 0], opacity: 1 }}
                  transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                  className="relative p-3 rounded-xl atelier-inset text-left overflow-hidden"
                >
                  <span
                    className="absolute left-0 top-0 bottom-0 w-1"
                    style={{ backgroundColor: tradeShowcase.toColor }}
                  />
                  <div className="pl-1.5">
                    <div className="text-[11px] font-semibold text-[#1D1A16] truncate">
                      {tradeShowcase.toName}
                    </div>
                    <div className="text-[10px] text-[#5C5349] mt-0.5 line-clamp-2">
                      {tradeShowcase.toSummary}
                    </div>
                  </div>
                </motion.div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Animated Property / Building Sale Showcase */}
      <AnimatePresence>
        {sellShowcase && (
          <motion.div
            key={sellShowcase.id}
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, y: -16, scale: 0.96 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-x-0 top-1/2 -translate-y-1/2 flex items-center justify-center px-4 z-50"
          >
            <div className="w-full max-w-xs rounded-2xl atelier-card border-t-[3px] border-t-[#B08D57] p-5 text-center">
              <motion.div
                initial={{ y: 8, opacity: 0 }}
                animate={{ y: [0, -4, 0], opacity: 1 }}
                transition={{ duration: 0.5 }}
                className="mx-auto w-12 h-12 rounded-xl bg-[#F3EDE2] border border-[#B08D57]/50 text-[#8C6D3F] flex items-center justify-center mb-2.5"
              >
                {sellShowcase.kind === 'property' ? (
                  <Building2 className="w-6 h-6" strokeWidth={1.7} />
                ) : (
                  <Banknote className="w-6 h-6" strokeWidth={1.7} />
                )}
              </motion.div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#8C6D3F]">
                {sellShowcase.kind === 'property' ? 'Properti Dijual ke Bank' : 'Bangunan Dijual'}
              </div>
              <div className="font-display font-semibold text-2xl text-[#1D1A16] mt-0.5">
                {sellShowcase.tileName}
              </div>
              <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E4EFE9] border border-[#1F3A2E]/20 font-mono-num text-xs font-semibold text-[#1F3A2E]">
                +{formatRupiah(sellShowcase.refund)}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom-Right Subtle Ledger Rupiah Toasts (positioned cleanly above dock on mobile/tablet) */}
      <div className="fixed bottom-24 right-3 lg:bottom-5 lg:right-5 flex flex-col gap-2 items-end">
        <AnimatePresence>
          {cashEffects.map((item) => {
            const positive = item.delta >= 0;
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, x: 24, y: 6 }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.25 }}
                className="px-3.5 py-2.5 rounded-xl atelier-card flex items-center gap-2.5"
              >
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                    positive
                      ? 'bg-[#E4EFE9] text-[#1F3A2E]'
                      : 'bg-[#F4E5E5] text-[#8F2D2D]'
                  }`}
                >
                  {positive ? (
                    <ArrowUpRight className="w-4 h-4" strokeWidth={1.8} />
                  ) : (
                    <ArrowDownLeft className="w-4 h-4" strokeWidth={1.8} />
                  )}
                </div>
                <div className="text-right">
                  <div
                    className={`font-mono-num font-semibold text-sm leading-none ${
                      positive ? 'text-[#1F3A2E]' : 'text-[#8F2D2D]'
                    }`}
                  >
                    {positive ? '+' : ''}
                    {formatRupiah(item.delta)}
                  </div>
                  <div className="text-[11px] font-medium text-[#5C5349] mt-0.5">
                    {item.playerName} · {item.reason}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Subtle Engraved Wax-Seal Stamp Notice */}
      <AnimatePresence>
        {stamp && (
          <motion.div
            key={stamp.id}
            initial={{ opacity: 0, scale: 1.35 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94, y: -10 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 flex items-center justify-center"
          >
            <div className="px-8 py-4 rounded-2xl atelier-card text-center">
              <div
                className={`px-5 py-1.5 rounded-lg border-2 font-display font-semibold text-3xl sm:text-4xl tracking-[0.14em] uppercase ${STAMP_ACCENT[stamp.color]}`}
              >
                {stamp.label}
              </div>
              {stamp.subtitle && (
                <div className="text-xs font-medium text-[#5C5349] mt-2">{stamp.subtitle}</div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Restrained Editorial Jail Notice */}
      <AnimatePresence>
        {jailSlam && (
          <motion.div
            key={jailSlam.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 bg-[#1D1A16]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.28 }}
              className="relative z-10 px-8 py-6 rounded-2xl atelier-card border-t-[3px] border-t-[#8F2D2D] text-center max-w-sm w-full"
            >
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#F4E5E5] text-[#8F2D2D] mb-3">
                <Lock className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#8F2D2D]">
                Perintah Penahanan
              </div>
              <div className="font-display font-semibold text-3xl text-[#1D1A16] mt-0.5">
                Masuk Penjara
              </div>
              <div className="text-sm font-semibold text-[#1D1A16] mt-1.5">
                {jailSlam.playerName}
              </div>
              <div className="text-xs text-[#6E655B] mt-1">{jailSlam.reason}</div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
