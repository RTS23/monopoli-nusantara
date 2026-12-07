import {
  BOARD_TILES,
  GROUP_TILE_IDS,
  STATION_TILE_IDS,
  UTILITY_TILE_IDS,
} from './boardData';
import { ColorGroup, GameState, PlayerState, TileData } from './types';

export const RUPIAH_UNIT = 10_000;

export function isPurchasableTile(tile: TileData): boolean {
  return tile.kind === 'property' || tile.kind === 'station' || tile.kind === 'utility';
}

export function getPlayerById(state: GameState, playerId: string): PlayerState | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getActivePlayers(state: GameState): PlayerState[] {
  return state.players.filter((p) => !p.bankrupt);
}

export function areTeammates(state: GameState, playerIdA: string, playerIdB: string): boolean {
  if (!state.settings.enableTeams || playerIdA === playerIdB) return false;
  const a = getPlayerById(state, playerIdA);
  const b = getPlayerById(state, playerIdB);
  return Boolean(a?.teamId && b?.teamId && a.teamId === b.teamId);
}

export function getTeamGameWinner(state: GameState): {
  isGameOver: boolean;
  winnerId: string | null;
  winnerTeamId: 'A' | 'B' | null;
} {
  const active = getActivePlayers(state);
  if (active.length === 0) {
    return { isGameOver: true, winnerId: null, winnerTeamId: null };
  }
  if (!state.settings.enableTeams) {
    if (active.length <= 1) {
      return { isGameOver: true, winnerId: active[0].id, winnerTeamId: null };
    }
    return { isGameOver: false, winnerId: null, winnerTeamId: null };
  }

  const remainingTeams = new Set(active.map((p) => p.teamId).filter(Boolean));
  if (remainingTeams.size <= 1) {
    const richest = [...active].sort(
      (a, b) => getPlayerNetWorth(state, b.id) - getPlayerNetWorth(state, a.id)
    )[0];
    return {
      isGameOver: true,
      winnerId: richest?.id ?? active[0].id,
      winnerTeamId: (active[0].teamId ?? null) as 'A' | 'B' | null,
    };
  }
  return { isGameOver: false, winnerId: null, winnerTeamId: null };
}

export function getCurrentPlayer(state: GameState): PlayerState {
  return state.players[state.currentPlayerIndex];
}

export function getPlayerProperties(state: GameState, playerId: string): number[] {
  return Object.entries(state.properties)
    .filter(([, prop]) => prop.ownerId === playerId)
    .map(([id]) => Number(id))
    .sort((a, b) => a - b);
}

export function ownsFullGroup(state: GameState, playerId: string, group: ColorGroup): boolean {
  const tileIds = GROUP_TILE_IDS[group];
  return tileIds.every((id) => state.properties[id]?.ownerId === playerId);
}

export function groupHasMortgagedTile(state: GameState, group: ColorGroup): boolean {
  return GROUP_TILE_IDS[group].some((id) => state.properties[id]?.mortgaged);
}

export function groupHasHouses(state: GameState, group: ColorGroup): boolean {
  return GROUP_TILE_IDS[group].some((id) => (state.properties[id]?.houses ?? 0) > 0);
}

export function getBankBuildingsRemaining(state: GameState): { houses: number; hotels: number } {
  let usedHouses = 0;
  let usedHotels = 0;
  for (const prop of Object.values(state.properties)) {
    if (prop.houses === 5) usedHotels += 1;
    else usedHouses += prop.houses;
  }
  return {
    houses: Math.max(0, state.settings.maxHousesBank - usedHouses),
    hotels: Math.max(0, state.settings.maxHotelsBank - usedHotels),
  };
}

export function getUnmortgageCost(tile: TileData, useSubsidy = false): number {
  const base = tile.mortgageValue ?? Math.round((tile.price ?? 0) / 2);
  return useSubsidy ? base : Math.round(base * 1.1);
}

export function getEffectiveHouseCost(
  state: GameState,
  playerId: string,
  tile: TileData,
  useSubsidy = false
): number {
  let cost = tile.houseCost ?? 0;
  if (state.activeBoardEvent?.kind === 'krisis_energi') {
    cost = cost * 0.75;
  }
  const player = getPlayerById(state, playerId);
  if (useSubsidy && (player?.powerCards ?? []).includes('kpr_subsidy')) {
    cost = cost * 0.5;
  }
  return Math.round(cost / RUPIAH_UNIT) * RUPIAH_UNIT;
}

export function getHostileTakeoverPrice(state: GameState, tileId: number): number {
  const tile = BOARD_TILES[tileId];
  const prop = state.properties[tileId];
  if (!tile || !tile.price) return 0;
  const hasMonopoly = Boolean(tile.group && prop && ownsFullGroup(state, prop.ownerId, tile.group));
  return Math.round((tile.price * (hasMonopoly ? 2 : 1.5)) / RUPIAH_UNIT) * RUPIAH_UNIT;
}

export function getUnownedPurchasableTiles(state: GameState): TileData[] {
  return BOARD_TILES.filter((t) => isPurchasableTile(t) && !state.properties[t.id]);
}

export function getEligibleRevitalizeTiles(state: GameState, playerId: string): TileData[] {
  const remaining = getBankBuildingsRemaining(state);
  return getPlayerProperties(state, playerId)
    .map((id) => BOARD_TILES[id])
    .filter((tile) => {
      if (!tile || tile.kind !== 'property') return false;
      const prop = state.properties[tile.id];
      if (!prop || prop.mortgaged || prop.houses >= 5) return false;
      if (prop.houses === 4 && remaining.hotels <= 0) return false;
      if (prop.houses < 4 && remaining.houses <= 0) return false;
      return true;
    });
}

export function getEligibleBpnDisputeTiles(state: GameState, playerId: string): TileData[] {
  return getPlayerProperties(state, playerId)
    .map((id) => BOARD_TILES[id])
    .filter((tile) => {
      const prop = state.properties[tile.id];
      return Boolean(prop && !prop.mortgaged && prop.houses === 0);
    });
}

export function calculateRent(
  state: GameState,
  tileId: number,
  diceTotal: number,
  specialMultiplier: number | null = null
): number {
  const tile = BOARD_TILES[tileId];
  const prop = state.properties[tileId];
  if (!tile || !prop || prop.mortgaged) return 0;

  if (tile.kind === 'property' && tile.rents && tile.group) {
    const hasMonopoly = ownsFullGroup(state, prop.ownerId, tile.group);
    const baseRent = tile.rents[Math.min(prop.houses, 5)];
    let rent = hasMonopoly ? baseRent * 2 : baseRent;
    if (
      state.activeBoardEvent?.kind === 'festival_wisata' &&
      state.activeBoardEvent.targetGroup === tile.group
    ) {
      rent = Math.round(rent * 1.5);
    }
    return rent;
  }

  if (tile.kind === 'station') {
    const ownedStations = STATION_TILE_IDS.filter(
      (id) => state.properties[id]?.ownerId === prop.ownerId
    ).length;
    const baseRent = 250_000 * Math.pow(2, Math.max(0, ownedStations - 1));
    const eventMult = state.activeBoardEvent?.kind === 'musim_mudik' ? 2 : 1;
    return baseRent * (specialMultiplier ?? 1) * eventMult;
  }

  if (tile.kind === 'utility') {
    if (state.activeBoardEvent?.kind === 'krisis_energi') return 0;
    const ownedUtilities = UTILITY_TILE_IDS.filter(
      (id) => state.properties[id]?.ownerId === prop.ownerId
    ).length;
    const mult = specialMultiplier ?? (ownedUtilities >= 2 ? 10 : 4);
    return mult * diceTotal * RUPIAH_UNIT;
  }

  return 0;
}

export function canBuildHouse(
  state: GameState,
  playerId: string,
  tileId: number,
  useSubsidy = false
): { allowed: boolean; reason?: string } {
  const player = getPlayerById(state, playerId);
  const tile = BOARD_TILES[tileId];
  const prop = state.properties[tileId];

  if (!player || player.bankrupt) return { allowed: false, reason: 'Pemain tidak aktif.' };
  if (!tile || tile.kind !== 'property' || !tile.group || !tile.houseCost) {
    return { allowed: false, reason: 'Petak ini tidak dapat dibangun rumah.' };
  }
  if (!prop || prop.ownerId !== playerId) {
    return { allowed: false, reason: 'Kamu bukan pemilik properti ini.' };
  }
  if (player.position !== tileId) {
    return { allowed: false, reason: 'Pion harus berdiri di kota ini untuk membangun.' };
  }
  if ((state.builtTilesThisTurn ?? []).includes(tileId)) {
    return {
      allowed: false,
      reason: 'Maksimal membangun 1 kali di properti ini dalam satu giliran.',
    };
  }
  if (state.purchasedTilesThisTurn.includes(tileId)) {
    return {
      allowed: false,
      reason: 'Properti yang baru dibeli baru bisa dibangun pada giliran berikutnya.',
    };
  }
  if (state.buildableTileIdThisTurn !== tileId) {
    return {
      allowed: false,
      reason: 'Singgah kembali di kota ini setelah melempar dadu untuk membangun.',
    };
  }
  if (prop.mortgaged) {
    return { allowed: false, reason: 'Properti sedang dihipotek.' };
  }
  if (prop.houses >= 5) {
    return { allowed: false, reason: 'Sudah mencapai level maksimal (Grand Hotel).' };
  }

  const remaining = getBankBuildingsRemaining(state);
  if (prop.houses === 4 && remaining.hotels <= 0) {
    return { allowed: false, reason: 'Stok Hotel di Bank sedang habis.' };
  }
  if (prop.houses < 4 && remaining.houses <= 0) {
    return { allowed: false, reason: 'Stok Rumah di Bank sedang habis.' };
  }

  const effectiveCost = getEffectiveHouseCost(state, playerId, tile, useSubsidy);
  if (player.cash < effectiveCost) {
    return { allowed: false, reason: 'Uang tunai tidak cukup untuk membangun.' };
  }

  return { allowed: true };
}

export function canSellHouse(
  state: GameState,
  playerId: string,
  tileId: number
): { allowed: boolean; reason?: string } {
  const player = getPlayerById(state, playerId);
  const tile = BOARD_TILES[tileId];
  const prop = state.properties[tileId];

  if (!player || player.bankrupt) return { allowed: false, reason: 'Pemain tidak aktif.' };
  if (!tile || tile.kind !== 'property' || !tile.group) {
    return { allowed: false, reason: 'Tidak ada bangunan pada petak ini.' };
  }
  if (!prop || prop.ownerId !== playerId || prop.houses <= 0) {
    return { allowed: false, reason: 'Belum ada rumah/hotel untuk dijual.' };
  }

  return { allowed: true };
}

export function getSellPropertyValue(tile: TileData): number {
  return Math.floor((tile.price ?? 0) * 0.5);
}

export function canSellProperty(
  state: GameState,
  playerId: string,
  tileId: number
): { allowed: boolean; reason?: string } {
  const player = getPlayerById(state, playerId);
  const tile = BOARD_TILES[tileId];
  const prop = state.properties[tileId];

  if (!player || player.bankrupt) return { allowed: false, reason: 'Pemain tidak aktif.' };
  if (!tile || !isPurchasableTile(tile)) return { allowed: false, reason: 'Tidak bisa dijual.' };
  if (!prop || prop.ownerId !== playerId) return { allowed: false, reason: 'Bukan milikmu.' };
  if (prop.houses > 0) {
    return { allowed: false, reason: 'Jual dulu seluruh rumah/hotel di kota ini.' };
  }
  if (prop.mortgaged) {
    return { allowed: false, reason: 'Tebus hipotek dulu sebelum menjual properti ke Bank.' };
  }
  return { allowed: true };
}

export function canMortgage(
  state: GameState,
  playerId: string,
  tileId: number
): { allowed: boolean; reason?: string } {
  const player = getPlayerById(state, playerId);
  const tile = BOARD_TILES[tileId];
  const prop = state.properties[tileId];

  if (!player || player.bankrupt) return { allowed: false, reason: 'Pemain tidak aktif.' };
  if (!tile || !isPurchasableTile(tile)) return { allowed: false, reason: 'Tidak bisa dihipotek.' };
  if (!prop || prop.ownerId !== playerId) return { allowed: false, reason: 'Bukan milikmu.' };
  if (prop.mortgaged) return { allowed: false, reason: 'Sudah dalam status hipotek.' };
  if (prop.houses > 0) {
    return {
      allowed: false,
      reason: 'Jual seluruh rumah/hotel di kota ini sebelum menghipotek.',
    };
  }
  return { allowed: true };
}

export function canUnmortgage(
  state: GameState,
  playerId: string,
  tileId: number,
  useSubsidy = false
): { allowed: boolean; reason?: string } {
  const player = getPlayerById(state, playerId);
  const tile = BOARD_TILES[tileId];
  const prop = state.properties[tileId];

  if (!player || player.bankrupt) return { allowed: false, reason: 'Pemain tidak aktif.' };
  if (!tile || !prop || prop.ownerId !== playerId) return { allowed: false, reason: 'Bukan milikmu.' };
  if (!prop.mortgaged) return { allowed: false, reason: 'Properti tidak sedang dihipotek.' };
  const applySub = useSubsidy && (player.powerCards ?? []).includes('kpr_subsidy');
  const cost = getUnmortgageCost(tile, applySub);
  if (player.cash < cost) return { allowed: false, reason: 'Uang tidak cukup untuk menebus hipotek.' };
  return { allowed: true };
}

export function canPropertyBeTraded(state: GameState, tileId: number): boolean {
  const tile = BOARD_TILES[tileId];
  const prop = state.properties[tileId];
  if (!tile || !prop) return false;
  if (prop.houses > 0) return false;
  return true;
}

/** Preview rent before & after upgrading a property by 1 sequential level (0->1->2->3->4->5) */
export function getBuildUpgradePreview(
  state: GameState,
  tileId: number,
  useSubsidy = false
): { currentLevel: number; nextLevel: number; currentRent: number; nextRent: number; cost: number } | null {
  const tile = BOARD_TILES[tileId];
  const prop = state.properties[tileId];
  if (!tile || tile.kind !== 'property' || !tile.rents || !tile.houseCost || !prop) return null;
  if (prop.houses >= 5) return null;

  const hasMonopoly = tile.group ? ownsFullGroup(state, prop.ownerId, tile.group) : false;
  const currentRent = calculateRent(state, tileId, 7);
  const nextLevel = prop.houses + 1;
  let nextRent = hasMonopoly ? tile.rents[nextLevel] * 2 : tile.rents[nextLevel];
  if (
    state.activeBoardEvent?.kind === 'festival_wisata' &&
    state.activeBoardEvent.targetGroup === tile.group
  ) {
    nextRent = Math.round(nextRent * 1.5);
  }
  const cost = getEffectiveHouseCost(state, prop.ownerId, tile, useSubsidy);
  return {
    currentLevel: prop.houses,
    nextLevel,
    currentRent,
    nextRent,
    cost,
  };
}

export function getPlayerNetWorth(state: GameState, playerId: string): number {
  const player = getPlayerById(state, playerId);
  if (!player || player.bankrupt) return 0;
  let total = player.cash;
  for (const [idStr, prop] of Object.entries(state.properties)) {
    if (prop.ownerId !== playerId) continue;
    const tile = BOARD_TILES[Number(idStr)];
    if (!tile) continue;
    total += prop.mortgaged ? tile.mortgageValue ?? 0 : tile.price ?? 0;
    if (prop.houses > 0 && tile.houseCost) {
      total += prop.houses * tile.houseCost;
    }
  }
  return total;
}

export function getPlayerLiquidatableValue(state: GameState, playerId: string): number {
  const player = getPlayerById(state, playerId);
  if (!player || player.bankrupt) return 0;
  let total = player.cash;
  for (const [idStr, prop] of Object.entries(state.properties)) {
    if (prop.ownerId !== playerId) continue;
    const tile = BOARD_TILES[Number(idStr)];
    if (!tile) continue;
    if (prop.houses > 0 && tile.houseCost) {
      total += Math.floor((prop.houses * tile.houseCost) / 2);
    }
    if (!prop.mortgaged) {
      total += tile.mortgageValue ?? 0;
    }
  }
  return total;
}

export function countPlayerBuildings(
  state: GameState,
  playerId: string
): { houses: number; hotels: number } {
  let houses = 0;
  let hotels = 0;
  for (const prop of Object.values(state.properties)) {
    if (prop.ownerId !== playerId) continue;
    if (prop.houses === 5) hotels += 1;
    else houses += prop.houses;
  }
  return { houses, hotels };
}
