import React from 'react';
import {
  Bird,
  Building,
  Car,
  Compass,
  Droplets,
  Flame,
  Gem,
  Gift,
  HelpCircle,
  Landmark,
  Music,
  Plane,
  Sailboat,
  ShieldAlert,
  Ship,
  Sparkles,
  Swords,
  TrainFront,
  Truck,
  Zap,
} from 'lucide-react';
import { TileData, TokenId } from '../engine/types';

export const TokenIcon: React.FC<{ tokenId: TokenId; className?: string }> = ({
  tokenId,
  className = 'w-4 h-4',
}) => {
  switch (tokenId) {
    case 'garuda':
      return <Bird className={className} strokeWidth={2.4} />;
    case 'monas':
      return <Landmark className={className} strokeWidth={2.4} />;
    case 'becak':
      return <Truck className={className} strokeWidth={2.4} />;
    case 'phinisi':
      return <Sailboat className={className} strokeWidth={2.4} />;
    case 'keris':
      return <Swords className={className} strokeWidth={2.4} />;
    case 'angklung':
      return <Music className={className} strokeWidth={2.4} />;
    case 'bajaj':
      return <Car className={className} strokeWidth={2.4} />;
    case 'komodo':
      return <Flame className={className} strokeWidth={2.4} />;
    default:
      return <Compass className={className} strokeWidth={2.4} />;
  }
};

export const TileCategoryIcon: React.FC<{ tile: TileData; className?: string }> = ({
  tile,
  className = 'w-3.5 h-3.5',
}) => {
  switch (tile.kind) {
    case 'community':
      return <Gift className={`${className} text-amber-500`} strokeWidth={2.4} />;
    case 'chance':
      return <HelpCircle className={`${className} text-sky-500`} strokeWidth={2.5} />;
    case 'tax':
      return tile.id === 4 ? (
        <Building className={`${className} text-rose-500`} strokeWidth={2.3} />
      ) : (
        <Gem className={`${className} text-violet-500`} strokeWidth={2.3} />
      );
    case 'station':
      if (tile.id === 15) return <Ship className={`${className} text-slate-700`} strokeWidth={2.3} />;
      if (tile.id === 25) return <Plane className={`${className} text-slate-700`} strokeWidth={2.3} />;
      if (tile.id === 35) return <Sparkles className={`${className} text-indigo-600`} strokeWidth={2.3} />;
      return <TrainFront className={`${className} text-slate-700`} strokeWidth={2.3} />;
    case 'utility':
      return tile.id === 12 ? (
        <Zap className={`${className} text-amber-500`} strokeWidth={2.5} />
      ) : (
        <Droplets className={`${className} text-cyan-500`} strokeWidth={2.5} />
      );
    case 'go_to_jail':
      return <ShieldAlert className={`${className} text-rose-600`} strokeWidth={2.4} />;
    default:
      return null;
  }
};
