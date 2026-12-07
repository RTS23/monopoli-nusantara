import { BOARD_TILES, GROUP_TILE_IDS, JAIL_BAIL_AMOUNT } from './boardData';
import {
  canBuildHouse,
  canMortgage,
  canSellHouse,
  canUnmortgage,
  getCurrentPlayer,
  getPlayerById,
  getPlayerProperties,
  getUnmortgageCost,
  ownsFullGroup,
} from './rules';
import { GameAction, GameState, TileData } from './types';

function estimatePropertyValue(state: GameState, playerId: string, tile: TileData): number {
  const base = tile.price ?? 0;
  if (!tile.group) return base;
  const groupIds = GROUP_TILE_IDS[tile.group];
  const ownedBySelf = groupIds.filter((id) => state.properties[id]?.ownerId === playerId).length;
  const ownedByOthers = groupIds.filter(
    (id) => state.properties[id] && state.properties[id].ownerId !== playerId
  ).length;

  // Completing a monopoly is very valuable
  if (ownedBySelf === groupIds.length - 1 && ownedByOthers === 0) {
    return Math.round(base * 1.45);
  }
  // Blocking an opponent's monopoly is also valuable
  if (ownedByOthers === groupIds.length - 1 && ownedBySelf === 0) {
    return Math.round(base * 1.25);
  }
  return base;
}

export function getNextBotAction(state: GameState): GameAction | null {
  if (state.phase === 'GAME_OVER') return null;

  // 1. Incoming trade offer targeted at a bot
  if (state.pendingTrade) {
    const offer = state.pendingTrade;
    const recipient = getPlayerById(state, offer.toPlayerId);
    if (recipient?.isBot && !recipient.bankrupt) {
      let incomingValue = offer.offerCash + offer.offerJailCards * 500_000;
      for (const id of offer.offerProperties) {
        const tile = BOARD_TILES[id];
        const prop = state.properties[id];
        const val = estimatePropertyValue(state, recipient.id, tile);
        incomingValue += prop?.mortgaged ? Math.round(val * 0.5) : val;
      }

      let outgoingValue = offer.requestCash + offer.requestJailCards * 500_000;
      for (const id of offer.requestProperties) {
        const tile = BOARD_TILES[id];
        const prop = state.properties[id];
        const val = estimatePropertyValue(state, recipient.id, tile);
        // Protect properties that give opponent a monopoly
        const givesOpponentMonopoly =
          tile.group &&
          GROUP_TILE_IDS[tile.group].filter(
            (gid) =>
              state.properties[gid]?.ownerId === offer.fromPlayerId ||
              offer.requestProperties.includes(gid)
          ).length === GROUP_TILE_IDS[tile.group].length;
        const strategicMultiplier = givesOpponentMonopoly ? 1.5 : 1.0;
        outgoingValue += Math.round((prop?.mortgaged ? val * 0.5 : val) * strategicMultiplier);
      }

      if (incomingValue >= outgoingValue * 0.95 && recipient.cash - offer.requestCash >= 1_000_000) {
        return { type: 'ACCEPT_TRADE', playerId: recipient.id };
      }
      return { type: 'REJECT_TRADE', playerId: recipient.id };
    }
    return null;
  }

  // 2. Auction turn
  if (state.phase === 'AUCTION' && state.auction) {
    const auction = state.auction;
    const bidderId = auction.activeBidderIds[auction.currentBidderIndex];
    const bidder = getPlayerById(state, bidderId);
    if (!bidder || !bidder.isBot) return null;

    const tile = BOARD_TILES[auction.tileId];
    const nextBid =
      auction.highestBidderId === null
        ? auction.minIncrement
        : auction.currentBid + auction.minIncrement;
    const valuation = estimatePropertyValue(state, bidder.id, tile);
    const maxSafeBid = Math.min(
      Math.round(valuation * 0.95),
      Math.max(0, bidder.cash - 1_200_000)
    );

    if (nextBid <= maxSafeBid && nextBid <= bidder.cash) {
      return { type: 'AUCTION_BID', playerId: bidder.id, amount: nextBid };
    }
    return { type: 'AUCTION_PASS', playerId: bidder.id };
  }

  // 3. Pending card modal
  if (state.phase === 'CARD_MODAL' && state.pendingCard) {
    const player = getPlayerById(state, state.pendingCard.playerId);
    if (player?.isBot) {
      return { type: 'RESOLVE_CARD', playerId: player.id };
    }
    return null;
  }

  // 4. Debt resolution
  if (state.phase === 'DEBT_RESOLUTION' && state.debt) {
    const debtor = getPlayerById(state, state.debt.debtorId);
    if (!debtor || !debtor.isBot) return null;

    if (debtor.cash >= state.debt.amount) {
      return { type: 'PAY_DEBT', playerId: debtor.id };
    }

    const ownedIds = getPlayerProperties(state, debtor.id);
    // Sell houses first
    for (const tileId of ownedIds) {
      if (canSellHouse(state, debtor.id, tileId).allowed) {
        return { type: 'SELL_HOUSE', playerId: debtor.id, tileId };
      }
    }
    // Mortgage non-monopoly properties first, then any mortgageable property
    const mortgageable = ownedIds.filter((id) => canMortgage(state, debtor.id, id).allowed);
    if (mortgageable.length > 0) {
      mortgageable.sort((a, b) => {
        const ta = BOARD_TILES[a];
        const tb = BOARD_TILES[b];
        const ma = ta.group && ownsFullGroup(state, debtor.id, ta.group) ? 1 : 0;
        const mb = tb.group && ownsFullGroup(state, debtor.id, tb.group) ? 1 : 0;
        if (ma !== mb) return ma - mb;
        return (ta.price ?? 0) - (tb.price ?? 0);
      });
      return { type: 'MORTGAGE_PROPERTY', playerId: debtor.id, tileId: mortgageable[0] };
    }

    return { type: 'DECLARE_BANKRUPTCY', playerId: debtor.id };
  }

  // 5. Current player actions
  const current = getCurrentPlayer(state);
  if (!current || !current.isBot || current.bankrupt) return null;

  if (state.phase === 'WAITING_ROLL') {
    if (current.inJail) {
      if (current.jailFreeCards.length > 0) {
        return { type: 'USE_JAIL_FREE_CARD', playerId: current.id };
      }
      const ownedCount = Object.keys(state.properties).length;
      if (ownedCount < 20 && current.cash >= JAIL_BAIL_AMOUNT + 2_000_000) {
        return { type: 'PAY_JAIL_BAIL', playerId: current.id };
      }
    }
    return { type: 'ROLL_DICE', playerId: current.id };
  }

  if (state.phase === 'BUY_OR_AUCTION') {
    const tile = BOARD_TILES[current.position];
    const price = tile.price ?? 0;
    const valuation = estimatePropertyValue(state, current.id, tile);
    const keepBuffer = valuation > price ? 600_000 : 1_500_000;
    if (current.cash >= price && (current.cash - price >= keepBuffer || price <= 1_200_000)) {
      return { type: 'BUY_PROPERTY', playerId: current.id };
    }
    return { type: 'DECLINE_PROPERTY', playerId: current.id };
  }

  if (state.phase === 'TURN_END') {
    const ownedIds = getPlayerProperties(state, current.id);

    // Unmortgage if cash buffer is healthy
    for (const tileId of ownedIds) {
      const tile = BOARD_TILES[tileId];
      if (
        canUnmortgage(state, current.id, tileId).allowed &&
        current.cash - getUnmortgageCost(tile) >= 3_500_000
      ) {
        return { type: 'UNMORTGAGE_PROPERTY', playerId: current.id, tileId };
      }
    }

    // Build houses evenly if cash buffer is healthy
    const buildable = ownedIds.filter((id) => canBuildHouse(state, current.id, id).allowed);
    if (buildable.length > 0) {
      // Prefer higher-rent groups where we keep a safe cash reserve
      buildable.sort((a, b) => (BOARD_TILES[b].price ?? 0) - (BOARD_TILES[a].price ?? 0));
      for (const tileId of buildable) {
        const houseCost = BOARD_TILES[tileId].houseCost ?? 0;
        if (current.cash - houseCost >= 2_800_000) {
          return { type: 'BUILD_HOUSE', playerId: current.id, tileId };
        }
      }
    }

    return { type: 'END_TURN', playerId: current.id };
  }

  return null;
}
