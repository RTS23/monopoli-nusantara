import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDownLeft, ArrowUpRight, Lock } from 'lucide-react';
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

interface AnimationOverlayProps {
  cashEffects: FloatingCashItem[];
  banner: BannerNotice | null;
  stamp: StampEffect | null;
  jailSlam: { id: string; playerName: string; reason: string } | null;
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
