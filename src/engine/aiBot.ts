import { BOARD_TILES, GROUP_TILE_IDS, JAIL_BAIL_AMOUNT, STATION_TILE_IDS } from './boardData';
import {
  canBuildHouse,
  canMortgage,
  canSellHouse,
  canUnmortgage,
  getActivePlayers,
  getCurrentPlayer,
  getEffectiveHouseCost,
  getEligibleRevitalizeTiles,
  getPlayerById,
  getPlayerProperties,
  getUnmortgageCost,
  getUnownedPurchasableTiles,
  ownsFullGroup,
} from './rules';
import { CardResolutionPayload, ColorGroup, GameAction, GameState, TileData } from './types';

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
        ? Math.max(auction.minIncrement, auction.startingBid ?? 0)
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

  // 2b. Pending landing decision (Voucher Bebas Sewa / Akuisisi Paksa)
  if (state.phase === 'LANDING_DECISION' && state.pendingLandingDecision) {
    const dec = state.pendingLandingDecision;
    const player = getPlayerById(state, dec.playerId);
    if (!player?.isBot) return null;
    const tile = BOARD_TILES[dec.tileId];
    const valuation = estimatePropertyValue(state, player.id, tile);
    if (
      dec.canUseHostileTakeover &&
      player.cash - dec.takeoverPrice >= 1_500_000 &&
      (valuation > (tile.price ?? 0) || (tile.price ?? 0) >= 2_400_000)
    ) {
      return { type: 'RESOLVE_LANDING_DECISION', playerId: player.id, decision: 'use_hostile_takeover' };
    }
    if (
      dec.canUseRentWaiver &&
      (dec.rentAmount >= 400_000 || dec.rentAmount >= player.cash * 0.25)
    ) {
      return { type: 'RESOLVE_LANDING_DECISION', playerId: player.id, decision: 'use_rent_waiver' };
    }
    return { type: 'RESOLVE_LANDING_DECISION', playerId: player.id, decision: 'pay_rent' };
  }

  // 3. Pending card modal
  if (state.phase === 'CARD_MODAL' && state.pendingCard) {
    const player = getPlayerById(state, state.pendingCard.playerId);
    if (player?.isBot) {
      const effect = state.pendingCard.card.effect;
      let payload: CardResolutionPayload | undefined;

      if (effect.type === 'choice_investor') {
        const unowned = getUnownedPurchasableTiles(state);
        const affordableBest = unowned
          .filter((t) => (t.price ?? 0) <= player.cash - 1_200_000)
          .sort(
            (a, b) =>
              estimatePropertyValue(state, player.id, b) - estimatePropertyValue(state, player.id, a)
          )[0];
        payload = affordableBest ? { option: 'B', tileId: affordableBest.id } : { option: 'A' };
      } else if (effect.type === 'choice_flight') {
        const unownedStation = STATION_TILE_IDS.find((id) => !state.properties[id]);
        payload =
          unownedStation !== undefined && player.cash >= 2_800_000
            ? { option: 'A', tileId: unownedStation }
            : { option: 'B' };
      } else if (effect.type === 'choice_revitalize') {
        const eligible = getEligibleRevitalizeTiles(state, player.id);
        if (eligible.length > 0) {
          eligible.sort((a, b) => (b.price ?? 0) - (a.price ?? 0));
          payload = { option: 'A', tileId: eligible[0].id };
        } else {
          payload = { option: 'B' };
        }
      } else if (effect.type === 'choice_audit_donation') {
        const othersCount = getActivePlayers(state).filter((p) => p.id !== player.id).length;
        const taxCost = Math.round(player.cash * (effect.taxPercent / 100));
        const donateCost = othersCount * effect.donationPerPlayer;
        payload = { option: donateCost < taxCost && othersCount > 0 ? 'B' : 'A' };
      } else if (effect.type === 'board_event' && effect.requiresGroupPick) {
        const groups = Object.keys(GROUP_TILE_IDS) as ColorGroup[];
        groups.sort((a, b) => {
          const countA = GROUP_TILE_IDS[a].filter((id) => state.properties[id]?.ownerId === player.id).length;
          const countB = GROUP_TILE_IDS[b].filter((id) => state.properties[id]?.ownerId === player.id).length;
          return countB - countA;
        });
        payload = { colorGroup: groups[0] ?? 'green' };
      } else if (effect.type === 'swap_position') {
        const others = getActivePlayers(state).filter((p) => p.id !== player.id);
        payload = others.length > 0 ? { targetPlayerId: others[0].id } : undefined;
      } else if (effect.type === 'choice_bpn_dispute') {
        payload = { option: player.cash >= effect.adminFee + 2_000_000 ? 'A' : 'B' };
      }

      return { type: 'RESOLVE_CARD', playerId: player.id, payload };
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
    const hasSubsidy = (current.powerCards ?? []).includes('kpr_subsidy');
    // If bot just landed on own property on a double roll, consider building before rolling again
    if (
      state.buildableTileIdThisTurn !== null &&
      canBuildHouse(state, current.id, state.buildableTileIdThisTurn, hasSubsidy).allowed
    ) {
      const tile = BOARD_TILES[state.buildableTileIdThisTurn];
      const cost = getEffectiveHouseCost(state, current.id, tile, hasSubsidy);
      if (current.cash - cost >= 2_500_000) {
        return {
          type: 'BUILD_HOUSE',
          playerId: current.id,
          tileId: state.buildableTileIdThisTurn,
          useSubsidy: hasSubsidy,
        };
      }
    }

    if (current.inJail) {
      if (current.jailFreeCards.length > 0) {
        return { type: 'USE_JAIL_FREE_CARD', playerId: current.id };
      }
      const ownedCount = Object.keys(state.properties).length;
      if (ownedCount < 20 && current.cash >= JAIL_BAIL_AMOUNT + 2_000_000) {
        return { type: 'PAY_JAIL_BAIL', playerId: current.id };
      }
    } else if ((current.powerCards ?? []).includes('sacred_dice')) {
      // Pick best step 1..6 (prefer unowned purchasable tile or own buildable property)
      for (let s = 1; s <= 6; s++) {
        const dest = (current.position + s) % 40;
        const t = BOARD_TILES[dest];
        const prop = state.properties[dest];
        if (!prop && t.price && current.cash >= t.price + 1_200_000) {
          return { type: 'USE_SACRED_DICE', playerId: current.id, steps: s };
        }
        if (prop && prop.ownerId === current.id && t.kind === 'property' && prop.houses < 5) {
          return { type: 'USE_SACRED_DICE', playerId: current.id, steps: s };
        }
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
    const hasSubsidy = (current.powerCards ?? []).includes('kpr_subsidy');

    // Unmortgage if cash buffer is healthy
    for (const tileId of ownedIds) {
      const tile = BOARD_TILES[tileId];
      if (
        canUnmortgage(state, current.id, tileId, hasSubsidy).allowed &&
        current.cash - getUnmortgageCost(tile, hasSubsidy) >= 3_500_000
      ) {
        return {
          type: 'UNMORTGAGE_PROPERTY',
          playerId: current.id,
          tileId,
          useSubsidy: hasSubsidy,
        };
      }
    }

    // Build houses evenly if cash buffer is healthy
    const buildable = ownedIds.filter((id) =>
      canBuildHouse(state, current.id, id, hasSubsidy).allowed
    );
    if (buildable.length > 0) {
      // Prefer higher-rent groups where we keep a safe cash reserve
      buildable.sort((a, b) => (BOARD_TILES[b].price ?? 0) - (BOARD_TILES[a].price ?? 0));
      for (const tileId of buildable) {
        const houseCost = getEffectiveHouseCost(state, current.id, BOARD_TILES[tileId], hasSubsidy);
        if (current.cash - houseCost >= 2_800_000) {
          return {
            type: 'BUILD_HOUSE',
            playerId: current.id,
            tileId,
            useSubsidy: hasSubsidy,
          };
        }
      }
    }

    return { type: 'END_TURN', playerId: current.id };
  }

  return null;
}
