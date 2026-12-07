import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Building2,
  Crown,
  Home,
  Lock,
} from 'lucide-react';
import { formatRupiah } from '../utils/format';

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

interface AnimationOverlayProps {
  cashEffects: FloatingCashItem[];
  banner: BannerNotice | null;
  stamp: StampEffect | null;
  jailSlam: { id: string; playerName: string; reason: string } | null;
  buildShowcase: BuildShowcaseEffect | null;
  tradeShowcase: TradeShowcaseEffect | null;
  sellShowcase: SellShowcaseEffect | null;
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

export const AnimationOverlay: React.FC<AnimationOverlayProps> = ({
  cashEffects,
  banner,
  stamp,
  jailSlam,
  buildShowcase,
  tradeShowcase,
  sellShowcase,
}) => {
  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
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
