import {
  ALL_CARDS_BY_ID,
  AUCTION_MIN_INCREMENT,
  BOARD_TILES,
  COLOR_GROUP_META,
  DEFAULT_SETTINGS,
  getDeckCardIds,
  JAIL_BAIL_AMOUNT,
  JAIL_TILE_ID,
  POWER_CARD_META,
  STATION_TILE_IDS,
  UTILITY_TILE_IDS,
} from './boardData';
import {
  areTeammates,
  calculateRent,
  canBuildHouse,
  canMortgage,
  canPropertyBeTraded,
  canSellHouse,
  canSellProperty,
  canUnmortgage,
  countPlayerBuildings,
  getActivePlayers,
  getCurrentPlayer,
  getEffectiveHouseCost,
  getEligibleBpnDisputeTiles,
  getEligibleRevitalizeTiles,
  getHostileTakeoverPrice,
  getPlayerById,
  getSellPropertyValue,
  getTeamGameWinner,
  getUnmortgageCost,
  getUnownedPurchasableTiles,
  isPurchasableTile,
  ownsFullGroup,
  RUPIAH_UNIT,
} from './rules';
import {
  ActionResult,
  BoardEventKind,
  CardDeckType,
  ColorGroup,
  GameAction,
  GameEvent,
  GameSettings,
  GameState,
  LogEntry,
  PlayerSetupConfig,
  PlayerState,
  PowerCardType,
} from './types';

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function formatRpSimple(amount: number): string {
  return `Rp ${Math.abs(amount).toLocaleString('id-ID')}`;
}

function cloneState(state: GameState): GameState {
  return {
    ...state,
    players: state.players.map((p) => ({
      ...p,
      jailFreeCards: [...p.jailFreeCards],
      powerCards: [...(p.powerCards ?? [])],
      stats: { ...p.stats },
    })),
    properties: Object.fromEntries(
      Object.entries(state.properties).map(([k, v]) => [Number(k), { ...v }])
    ),
    builtTilesThisTurn: [...(state.builtTilesThisTurn ?? [])],
    purchasedTilesThisTurn: [...(state.purchasedTilesThisTurn ?? [])],
    activeBoardEvent: state.activeBoardEvent ? { ...state.activeBoardEvent } : null,
    pendingLandingDecision: state.pendingLandingDecision ? { ...state.pendingLandingDecision } : null,
    chanceDeck: [...state.chanceDeck],
    communityDeck: [...state.communityDeck],
    pendingCard: state.pendingCard ? { ...state.pendingCard } : null,
    auction: state.auction
      ? {
          ...state.auction,
          activeBidderIds: [...state.auction.activeBidderIds],
          bidHistory: [...state.auction.bidHistory],
        }
      : null,
    pendingTrade: state.pendingTrade
      ? {
          ...state.pendingTrade,
          offerProperties: [...state.pendingTrade.offerProperties],
          requestProperties: [...state.pendingTrade.requestProperties],
        }
      : null,
    debt: state.debt ? { ...state.debt } : null,
    logs: [...state.logs],
  };
}

function pushLog(state: GameState, text: string, type: LogEntry['type'] = 'info') {
  state.logs.unshift({
    id: makeId('log'),
    turn: state.turnNumber,
    text,
    type,
    timestamp: Date.now(),
  });
  if (state.logs.length > 80) {
    state.logs = state.logs.slice(0, 80);
  }
}

export function createInitialGameState(
  playerConfigs: PlayerSetupConfig[],
  customSettings: Partial<GameSettings> = {}
): GameState {
  if (playerConfigs.length < 2 || playerConfigs.length > 4) {
    throw new Error('Monopoli Nusantara membutuhkan 2 sampai 4 pemain.');
  }

  const settings: GameSettings = { ...DEFAULT_SETTINGS, ...customSettings };

  const players: PlayerState[] = playerConfigs.map((cfg, idx) => ({
    id: cfg.id,
    name: cfg.name.trim() || 'Pemain',
    tokenId: cfg.tokenId,
    color: cfg.color,
    teamId: settings.enableTeams ? cfg.teamId ?? (idx % 2 === 0 ? 'A' : 'B') : undefined,
    isBot: cfg.isBot,
    peerId: cfg.peerId,
    cash: settings.startingCash,
    position: 0,
    inJail: false,
    jailTurns: 0,
    jailFreeCards: [],
    powerCards: [],
    bankrupt: false,
    stats: {
      rentCollected: 0,
      rentPaid: 0,
      propertiesBought: 0,
      turnsPlayed: 0,
      doublesRolled: 0,
      housesBuilt: 0,
    },
  }));

  const state: GameState = {
    id: makeId('game'),
    turnNumber: 1,
    players,
    currentPlayerIndex: 0,
    phase: 'WAITING_ROLL',
    properties: {},
    lastDice: null,
    doublesCount: 0,
    pendingExtraTurn: false,
    builtTilesThisTurn: [],
    buildableTileIdThisTurn: null,
    purchasedTilesThisTurn: [],
    specialRentMultiplier: null,
    activeBoardEvent: null,
    pendingLandingDecision: null,
    chanceDeck: shuffleArray(getDeckCardIds('chance', settings.cardDeckMode ?? 'creative')),
    communityDeck: shuffleArray(getDeckCardIds('community', settings.cardDeckMode ?? 'creative')),
    pendingCard: null,
    auction: null,
    pendingTrade: null,
    debt: null,
    freeParkingPool: 0,
    winnerId: null,
    winnerTeamId: null,
    settings,
    logs: [],
  };

  pushLog(
    state,
    `Permainan dimulai! ${players.map((p) => p.name).join(', ')} siap menjelajahi Nusantara.`,
    'info'
  );

  return state;
}

function buildStepPath(from: number, steps: number): { path: number[]; to: number; passedGo: boolean } {
  const path: number[] = [];
  let pos = from;
  let passedGo = false;
  const dir = steps >= 0 ? 1 : -1;
  const total = Math.abs(steps);

  for (let i = 0; i < total; i++) {
    pos = (pos + dir + 40) % 40;
    path.push(pos);
    if (dir === 1 && pos === 0) {
      passedGo = true;
    }
  }

  return { path, to: pos, passedGo };
}

function sendPlayerToJail(state: GameState, events: GameEvent[], player: PlayerState, reason: string) {
  const prevPos = player.position;
  player.position = JAIL_TILE_ID;
  player.inJail = true;
  player.jailTurns = 0;
  state.doublesCount = 0;
  state.pendingExtraTurn = false;
  state.specialRentMultiplier = null;

  events.push({
    type: 'PAWN_MOVED',
    playerId: player.id,
    from: prevPos,
    to: JAIL_TILE_ID,
    path: [JAIL_TILE_ID],
    passedGo: false,
    instant: true,
  });
  events.push({ type: 'SENT_TO_JAIL', playerId: player.id, reason });
  pushLog(state, `${player.name} masuk Penjara (${reason}).`, 'jail');
  state.phase = 'TURN_END';
}

function finishLandingStep(state: GameState, events: GameEvent[]) {
  state.specialRentMultiplier = null;
  const winCheck = getTeamGameWinner(state);
  if (winCheck.isGameOver) {
    state.phase = 'GAME_OVER';
    state.winnerId = winCheck.winnerId;
    state.winnerTeamId = winCheck.winnerTeamId;
    if (state.winnerId) {
      events.push({ type: 'GAME_WON', winnerId: state.winnerId });
    }
    return;
  }

  const current = getCurrentPlayer(state);
  if (current.bankrupt) {
    advanceToNextPlayer(state);
    return;
  }

  if (state.pendingExtraTurn && !current.inJail) {
    state.pendingExtraTurn = false;
    state.phase = 'WAITING_ROLL';
    events.push({
      type: 'BANNER',
      title: 'Dadu Kembar!',
      subtitle: `${current.name} mendapat kesempatan lempar lagi`,
      tone: 'gold',
    });
  } else {
    state.phase = 'TURN_END';
  }
}

function chargePlayer(
  state: GameState,
  events: GameEvent[],
  debtor: PlayerState,
  creditorId: string | 'bank',
  amount: number,
  reason: string,
  options: { isRent?: boolean; addToFreeParking?: boolean; moveAfterJailBail?: boolean } = {}
): boolean {
  if (amount <= 0) return true;

  if (debtor.cash >= amount) {
    debtor.cash -= amount;
    events.push({
      type: 'CASH_CHANGE',
      playerId: debtor.id,
      delta: -amount,
      reason,
      counterpartyId: creditorId,
    });

    if (creditorId === 'bank') {
      if (options.addToFreeParking && state.settings.freeParkingJackpot) {
        state.freeParkingPool += amount;
      }
      pushLog(state, `${debtor.name} membayar ${formatRpSimple(amount)} (${reason}).`, 'money');
    } else {
      const creditor = getPlayerById(state, creditorId);
      if (creditor && !creditor.bankrupt) {
        creditor.cash += amount;
        if (options.isRent) {
          debtor.stats.rentPaid += amount;
          creditor.stats.rentCollected += amount;
        }
        events.push({
          type: 'CASH_CHANGE',
          playerId: creditor.id,
          delta: amount,
          reason,
          counterpartyId: debtor.id,
        });
        pushLog(
          state,
          `${debtor.name} membayar ${formatRpSimple(amount)} kepada ${creditor.name} (${reason}).`,
          'money'
        );
      }
    }
    return true;
  }

  // Not enough cash: enter DEBT_RESOLUTION
  state.debt = {
    debtorId: debtor.id,
    creditorId,
    amount,
    reason,
    moveAfterJailBail: options.moveAfterJailBail,
    resumeExtraTurn: state.pendingExtraTurn,
  };
  state.phase = 'DEBT_RESOLUTION';
  pushLog(
    state,
    `${debtor.name} kekurangan uang untuk membayar ${formatRpSimple(amount)} (${reason})!`,
    'alert'
  );
  events.push({
    type: 'BANNER',
    title: 'Kas Tidak Cukup!',
    subtitle: `${debtor.name} perlu melunasi ${formatRpSimple(amount)}`,
    tone: 'crimson',
  });
  return false;
}

function consumePowerCard(player: PlayerState, cardType: PowerCardType): boolean {
  if (!player.powerCards) player.powerCards = [];
  const idx = player.powerCards.indexOf(cardType);
  if (idx === -1) return false;
  player.powerCards.splice(idx, 1);
  return true;
}

function awardGoSalary(state: GameState, events: GameEvent[], player: PlayerState) {
  const mudikBonus = state.activeBoardEvent?.kind === 'musim_mudik' ? 500_000 : 0;
  const total = state.settings.goSalary + mudikBonus;
  player.cash += total;
  events.push({
    type: 'CASH_CHANGE',
    playerId: player.id,
    delta: total,
    reason: mudikBonus > 0 ? 'Gaji MULAI + THR Mudik' : 'Gaji Lewat MULAI',
    counterpartyId: 'bank',
  });
  events.push({
    type: 'BANNER',
    title: mudikBonus > 0 ? 'Melewati MULAI + THR Mudik!' : 'Melewati MULAI!',
    subtitle: `${player.name} menerima ${formatRpSimple(total)}`,
    tone: 'emerald',
  });
  pushLog(
    state,
    `${player.name} melewati MULAI dan menerima ${formatRpSimple(total)}${mudikBonus > 0 ? ' (termasuk THR Musim Mudik)' : ''}.`,
    'money'
  );
}

function drawCard(state: GameState, events: GameEvent[], player: PlayerState, deck: CardDeckType) {
  const deckArr = deck === 'chance' ? state.chanceDeck : state.communityDeck;
  if (deckArr.length === 0) {
    const refill = getDeckCardIds(deck, state.settings.cardDeckMode ?? 'creative');
    deckArr.push(...shuffleArray(refill));
  }

  const cardId = deckArr.shift()!;
  const card = ALL_CARDS_BY_ID[cardId];
  const isOneOfAKindHeld =
    card.effect.type === 'jail_free' ||
    (card.effect.type === 'grant_power_card' && card.effect.cardType === 'hostile_takeover');
  if (!isOneOfAKindHeld) {
    deckArr.push(cardId);
  }

  state.pendingCard = { deck, card, playerId: player.id };
  state.phase = 'CARD_MODAL';

  events.push({ type: 'CARD_DRAWN', playerId: player.id, deck, card });
  pushLog(
    state,
    `${player.name} mengambil kartu ${deck === 'chance' ? 'Kesempatan' : 'Dana Umum'}: "${card.title}".`,
    'card'
  );
}

function resolveLanding(state: GameState, events: GameEvent[], player: PlayerState) {
  const tile = BOARD_TILES[player.position];
  if (!tile) {
    finishLandingStep(state, events);
    return;
  }

  switch (tile.kind) {
    case 'go': {
      pushLog(state, `${player.name} berhenti tepat di petak MULAI.`, 'info');
      finishLandingStep(state, events);
      return;
    }

    case 'jail': {
      if (state.activeBoardEvent?.kind === 'car_free_day') {
        const bonus = 500_000;
        player.cash += bonus;
        events.push({
          type: 'CASH_CHANGE',
          playerId: player.id,
          delta: bonus,
          reason: 'Insentif Hari Bebas Kendaraan',
          counterpartyId: 'bank',
        });
        events.push({
          type: 'BANNER',
          title: 'Insentif CFD!',
          subtitle: `${player.name} menerima ${formatRpSimple(bonus)} di Penjara (Cuma Lewat)`,
          tone: 'emerald',
        });
        pushLog(state, `${player.name} menerima insentif CFD ${formatRpSimple(bonus)} saat cuma lewat Penjara.`, 'money');
      } else {
        pushLog(state, `${player.name} hanya lewat di Penjara.`, 'info');
      }
      finishLandingStep(state, events);
      return;
    }

    case 'free_parking': {
      if (state.activeBoardEvent?.kind === 'car_free_day') {
        const bonus = 500_000;
        player.cash += bonus;
        events.push({
          type: 'CASH_CHANGE',
          playerId: player.id,
          delta: bonus,
          reason: 'Insentif Hari Bebas Kendaraan',
          counterpartyId: 'bank',
        });
        events.push({
          type: 'BANNER',
          title: 'Insentif CFD!',
          subtitle: `${player.name} menerima ${formatRpSimple(bonus)} di Parkir Bebas`,
          tone: 'emerald',
        });
        pushLog(state, `${player.name} menerima insentif CFD ${formatRpSimple(bonus)} di Parkir Bebas.`, 'money');
      }
      if (state.settings.freeParkingJackpot && state.freeParkingPool > 0) {
        const jackpot = state.freeParkingPool;
        state.freeParkingPool = 0;
        player.cash += jackpot;
        events.push({
          type: 'CASH_CHANGE',
          playerId: player.id,
          delta: jackpot,
          reason: 'Jackpot Parkir Bebas',
          counterpartyId: 'bank',
        });
        events.push({
          type: 'BANNER',
          title: 'Jackpot Parkir Bebas!',
          subtitle: `${player.name} menerima ${formatRpSimple(jackpot)}`,
          tone: 'gold',
        });
        pushLog(state, `${player.name} meraih Jackpot Parkir Bebas ${formatRpSimple(jackpot)}!`, 'money');
      } else if (state.activeBoardEvent?.kind !== 'car_free_day') {
        pushLog(state, `${player.name} beristirahat santai di Parkir Bebas.`, 'info');
      }
      finishLandingStep(state, events);
      return;
    }

    case 'go_to_jail': {
      sendPlayerToJail(state, events, player, 'Berhenti di petak Masuk Penjara');
      return;
    }

    case 'tax': {
      const amount = tile.taxAmount ?? 1_000_000;
      const paid = chargePlayer(state, events, player, 'bank', amount, tile.name, {
        addToFreeParking: true,
      });
      if (paid) finishLandingStep(state, events);
      return;
    }

    case 'community': {
      drawCard(state, events, player, 'community');
      return;
    }

    case 'chance': {
      drawCard(state, events, player, 'chance');
      return;
    }

    case 'property':
    case 'station':
    case 'utility': {
      const existing = state.properties[tile.id];
      if (!existing) {
        state.phase = 'BUY_OR_AUCTION';
        pushLog(
          state,
          `${player.name} tiba di ${tile.name} (tersedia seharga ${formatRpSimple(tile.price ?? 0)}).`,
          'property'
        );
        return;
      }

      if (existing.ownerId === player.id) {
        pushLog(state, `${player.name} singgah di properti miliknya sendiri (${tile.name}).`, 'info');
        if (tile.kind === 'property') {
          const alreadyBuiltHere = (state.builtTilesThisTurn ?? []).includes(tile.id);
          const justBoughtHere = state.purchasedTilesThisTurn.includes(tile.id);
          if (!alreadyBuiltHere && !justBoughtHere) {
            state.buildableTileIdThisTurn = tile.id;
            if (!existing.mortgaged && existing.houses < 5) {
              events.push({ type: 'OWN_PROPERTY_LANDED', playerId: player.id, tileId: tile.id });
            }
          }
        }
        finishLandingStep(state, events);
        return;
      }

      if (existing.mortgaged) {
        pushLog(state, `${tile.name} sedang dihipotek — bebas biaya sewa!`, 'info');
        finishLandingStep(state, events);
        return;
      }

      const owner = getPlayerById(state, existing.ownerId);
      if (!owner || owner.bankrupt) {
        finishLandingStep(state, events);
        return;
      }

      if (areTeammates(state, player.id, owner.id)) {
        pushLog(
          state,
          `${player.name} singgah di properti rekan satu tim (${owner.name} · ${tile.name}) — bebas sewa!`,
          'info'
        );
        finishLandingStep(state, events);
        return;
      }

      const diceSum = state.lastDice ? state.lastDice[0] + state.lastDice[1] : 7;
      const rent = calculateRent(state, tile.id, diceSum, state.specialRentMultiplier);

      if (rent === 0 && tile.kind === 'utility' && state.activeBoardEvent?.kind === 'krisis_energi') {
        pushLog(state, `Krisis Energi aktif — ${tile.name} tidak menagih sewa sementara!`, 'info');
      }

      const heldCards = player.powerCards ?? [];
      const canUseRentWaiver = rent > 0 && heldCards.includes('rent_waiver');
      const takeoverPrice = getHostileTakeoverPrice(state, tile.id);
      const canUseHostileTakeover =
        heldCards.includes('hostile_takeover') &&
        existing.houses === 0 &&
        takeoverPrice > 0 &&
        player.cash >= takeoverPrice;

      if (canUseRentWaiver || canUseHostileTakeover) {
        state.pendingLandingDecision = {
          playerId: player.id,
          tileId: tile.id,
          ownerId: owner.id,
          rentAmount: rent,
          canUseRentWaiver,
          canUseHostileTakeover,
          takeoverPrice,
        };
        state.phase = 'LANDING_DECISION';
        return;
      }

      if (rent <= 0) {
        finishLandingStep(state, events);
        return;
      }

      const paid = chargePlayer(
        state,
        events,
        player,
        owner.id,
        rent,
        `Sewa ${tile.name}`,
        { isRent: true }
      );
      if (paid) finishLandingStep(state, events);
      return;
    }
  }
}

function startAuction(state: GameState, events: GameEvent[], tileId: number, startingBid = 0) {
  const activePlayers = getActivePlayers(state);
  const startIdx = activePlayers.findIndex((p) => p.id === getCurrentPlayer(state).id);
  const orderedIds = [
    ...activePlayers.slice(Math.max(0, startIdx)),
    ...activePlayers.slice(0, Math.max(0, startIdx)),
  ].map((p) => p.id);

  state.auction = {
    tileId,
    currentBid: 0,
    startingBid: startingBid > 0 ? startingBid : undefined,
    highestBidderId: null,
    activeBidderIds: orderedIds,
    currentBidderIndex: 0,
    minIncrement: AUCTION_MIN_INCREMENT,
    bidHistory: [],
  };
  state.phase = 'AUCTION';

  const tile = BOARD_TILES[tileId];
  events.push({ type: 'AUCTION_STARTED', tileId });
  pushLog(
    state,
    startingBid > 0
      ? `Lelang Kilat dibuka untuk ${tile.name} (harga buka ${formatRpSimple(startingBid)})!`
      : `Lelang dibuka untuk ${tile.name}!`,
    'auction'
  );
}

function advanceToNextPlayer(state: GameState) {
  const count = state.players.length;
  for (let offset = 1; offset <= count; offset++) {
    const idx = (state.currentPlayerIndex + offset) % count;
    if (!state.players[idx].bankrupt) {
      state.currentPlayerIndex = idx;
      break;
    }
  }
  state.turnNumber += 1;
  state.doublesCount = 0;
  state.pendingExtraTurn = false;
  state.builtTilesThisTurn = [];
  state.buildableTileIdThisTurn = null;
  state.purchasedTilesThisTurn = [];
  state.specialRentMultiplier = null;
  state.pendingLandingDecision = null;
  state.pendingTrade = null;
  if (state.activeBoardEvent) {
    state.activeBoardEvent.remainingTurns -= 1;
    if (state.activeBoardEvent.remainingTurns <= 0) {
      pushLog(state, `Event papan "${state.activeBoardEvent.title}" telah berakhir.`, 'info');
      state.activeBoardEvent = null;
    }
  }
  state.phase = 'WAITING_ROLL';
}

function settleAuctionIfDone(state: GameState, events: GameEvent[]) {
  const auction = state.auction;
  if (!auction) return;
  const tile = BOARD_TILES[auction.tileId];

  // Everyone passed without a single bid
  if (auction.activeBidderIds.length === 0) {
    state.auction = null;
    events.push({ type: 'AUCTION_NO_WINNER', tileId: tile.id });
    pushLog(state, `Lelang ${tile.name} berakhir tanpa penawar.`, 'auction');
    finishLandingStep(state, events);
    return;
  }

  // Only one bidder left AND they already placed the highest bid
  if (
    auction.activeBidderIds.length === 1 &&
    auction.highestBidderId &&
    auction.activeBidderIds[0] === auction.highestBidderId
  ) {
    const winner = getPlayerById(state, auction.highestBidderId)!;
    winner.cash -= auction.currentBid;
    winner.stats.propertiesBought += 1;
    state.properties[tile.id] = {
      ownerId: winner.id,
      houses: 0,
      mortgaged: false,
    };
    if (winner.id === getCurrentPlayer(state).id && !state.purchasedTilesThisTurn.includes(tile.id)) {
      state.purchasedTilesThisTurn.push(tile.id);
    }
    state.auction = null;

    events.push({
      type: 'CASH_CHANGE',
      playerId: winner.id,
      delta: -auction.currentBid,
      reason: `Menang Lelang ${tile.name}`,
      counterpartyId: 'bank',
    });
    events.push({
      type: 'AUCTION_WON',
      playerId: winner.id,
      amount: auction.currentBid,
      tileId: tile.id,
    });
    pushLog(
      state,
      `${winner.name} memenangkan lelang ${tile.name} seharga ${formatRpSimple(auction.currentBid)}!`,
      'auction'
    );
    finishLandingStep(state, events);
  }
}

export function applyGameAction(prevState: GameState, action: GameAction): ActionResult {
  if (prevState.phase === 'GAME_OVER') {
    return { state: prevState, events: [], error: 'Permainan sudah selesai.' };
  }

  const state = cloneState(prevState);
  const events: GameEvent[] = [];

  if (action.type === 'CONVERT_TO_BOT') {
    const target = getPlayerById(state, action.playerId);
    if (target && !target.bankrupt) {
      target.isBot = true;
      pushLog(state, `${target.name} diambil alih oleh Bot AI.`, 'info');
    }
    return { state, events };
  }

  const current = getCurrentPlayer(state);

  switch (action.type) {
    case 'ROLL_DICE': {
      if (state.phase !== 'WAITING_ROLL' || action.playerId !== current.id) {
        return { state: prevState, events: [], error: 'Bukan giliran lempar dadu.' };
      }

      const d1 = action.forcedDice ? action.forcedDice[0] : Math.floor(Math.random() * 6) + 1;
      const d2 = action.forcedDice ? action.forcedDice[1] : Math.floor(Math.random() * 6) + 1;
      const isDouble = d1 === d2;
      const sum = d1 + d2;

      state.lastDice = [d1, d2];
      state.pendingTrade = null;
      state.buildableTileIdThisTurn = null;
      current.stats.turnsPlayed += 1;
      if (isDouble) current.stats.doublesRolled += 1;

      events.push({ type: 'DICE_ROLLED', playerId: current.id, dice: [d1, d2], isDouble });

      // Handle rolling while in Jail
      if (current.inJail) {
        if (isDouble) {
          current.inJail = false;
          current.jailTurns = 0;
          state.doublesCount = 0;
          state.pendingExtraTurn = false; // Classic rule: double out of jail gives no extra turn
          events.push({ type: 'FREED_FROM_JAIL', playerId: current.id, method: 'double' });
          pushLog(state, `${current.name} melempar kembar (${d1}+${d2}) dan bebas dari Penjara!`, 'jail');

          const move = buildStepPath(current.position, sum);
          const prevPos = current.position;
          current.position = move.to;
          events.push({
            type: 'PAWN_MOVED',
            playerId: current.id,
            from: prevPos,
            to: move.to,
            path: move.path,
            passedGo: move.passedGo,
          });
          resolveLanding(state, events, current);
          return { state, events };
        }

        current.jailTurns += 1;
        if (current.jailTurns >= 3) {
          pushLog(
            state,
            `${current.name} gagal kembar ke-3 (${d1}+${d2}) — wajib bayar tebusan ${formatRpSimple(JAIL_BAIL_AMOUNT)}!`,
            'jail'
          );
          const paid = chargePlayer(state, events, current, 'bank', JAIL_BAIL_AMOUNT, 'Tebusan Penjara Wajib', {
            addToFreeParking: true,
            moveAfterJailBail: true,
          });
          if (!paid) {
            return { state, events };
          }
          current.inJail = false;
          current.jailTurns = 0;
          events.push({ type: 'FREED_FROM_JAIL', playerId: current.id, method: 'bail' });

          const move = buildStepPath(current.position, sum);
          const prevPos = current.position;
          current.position = move.to;
          events.push({
            type: 'PAWN_MOVED',
            playerId: current.id,
            from: prevPos,
            to: move.to,
            path: move.path,
            passedGo: move.passedGo,
          });
          resolveLanding(state, events, current);
          return { state, events };
        }

        pushLog(
          state,
          `${current.name} melempar ${d1}+${d2} — masih di Penjara (percobaan ${current.jailTurns}/3).`,
          'jail'
        );
        state.phase = 'TURN_END';
        return { state, events };
      }

      // Normal roll (not in jail)
      if (isDouble) {
        if (state.activeBoardEvent?.kind === 'car_free_day') {
          state.doublesCount = 0;
          state.pendingExtraTurn = false;
          pushLog(
            state,
            `${current.name} melempar kembar (${d1}+${d2}), namun Hari Bebas Kendaraan aktif — tanpa lemparan ekstra.`,
            'info'
          );
        } else {
          state.doublesCount += 1;
          if (state.doublesCount >= 3) {
            pushLog(state, `${current.name} melempar kembar 3× berturut-turut!`, 'jail');
            sendPlayerToJail(state, events, current, 'Dadu kembar 3× berturut-turut');
            return { state, events };
          }
          state.pendingExtraTurn = true;
        }
      } else {
        state.doublesCount = 0;
        state.pendingExtraTurn = false;
      }

      const prevPos = current.position;
      const move = buildStepPath(prevPos, sum);
      current.position = move.to;

      events.push({
        type: 'PAWN_MOVED',
        playerId: current.id,
        from: prevPos,
        to: move.to,
        path: move.path,
        passedGo: move.passedGo,
      });

      if (move.passedGo) {
        awardGoSalary(state, events, current);
      }

      resolveLanding(state, events, current);
      return { state, events };
    }

    case 'USE_SACRED_DICE': {
      if (state.phase !== 'WAITING_ROLL' || action.playerId !== current.id || current.inJail) {
        return { state: prevState, events: [], error: 'Dadu Keramat tidak dapat digunakan saat ini.' };
      }
      const steps = Math.floor(action.steps);
      if (steps < 1 || steps > 6) {
        return { state: prevState, events: [], error: 'Pilih langkah antara 1 sampai 6.' };
      }
      if (!consumePowerCard(current, 'sacred_dice')) {
        return { state: prevState, events: [], error: 'Kamu tidak memiliki kartu Dadu Keramat.' };
      }

      state.pendingTrade = null;
      state.buildableTileIdThisTurn = null;
      state.doublesCount = 0;
      state.pendingExtraTurn = false;
      current.stats.turnsPlayed += 1;

      events.push({
        type: 'BANNER',
        title: 'Dadu Keramat!',
        subtitle: `${current.name} memilih maju tepat ${steps} langkah`,
        tone: 'gold',
      });
      pushLog(state, `${current.name} memakai Dadu Keramat dan melangkah tepat ${steps} petak!`, 'card');

      const prevPos = current.position;
      const move = buildStepPath(prevPos, steps);
      current.position = move.to;
      events.push({
        type: 'PAWN_MOVED',
        playerId: current.id,
        from: prevPos,
        to: move.to,
        path: move.path,
        passedGo: move.passedGo,
      });
      if (move.passedGo) {
        awardGoSalary(state, events, current);
      }
      resolveLanding(state, events, current);
      return { state, events };
    }

    case 'RESOLVE_LANDING_DECISION': {
      if (state.phase !== 'LANDING_DECISION' || !state.pendingLandingDecision) {
        return { state: prevState, events: [], error: 'Tidak ada keputusan singgah yang menunggu.' };
      }
      const dec = state.pendingLandingDecision;
      if (action.playerId !== dec.playerId) {
        return { state: prevState, events: [], error: 'Bukan giliranmu memilih keputusan ini.' };
      }
      const player = getPlayerById(state, dec.playerId)!;
      const owner = getPlayerById(state, dec.ownerId)!;
      const tile = BOARD_TILES[dec.tileId];
      state.pendingLandingDecision = null;

      if (action.decision === 'use_rent_waiver') {
        if (!dec.canUseRentWaiver || !consumePowerCard(player, 'rent_waiver')) {
          return { state: prevState, events: [], error: 'Voucher Bebas Sewa tidak tersedia.' };
        }
        events.push({
          type: 'BANNER',
          title: 'Tamu Kehormatan!',
          subtitle: `${player.name} memakai Voucher Bebas Sewa di ${tile.name}`,
          tone: 'emerald',
        });
        pushLog(
          state,
          `${player.name} memakai Voucher Bebas Sewa di ${tile.name} (hemat ${formatRpSimple(dec.rentAmount)})!`,
          'card'
        );
        finishLandingStep(state, events);
        return { state, events };
      }

      if (action.decision === 'use_hostile_takeover') {
        if (
          !dec.canUseHostileTakeover ||
          player.cash < dec.takeoverPrice ||
          !consumePowerCard(player, 'hostile_takeover')
        ) {
          return { state: prevState, events: [], error: 'Akuisisi Paksa tidak dapat dilakukan.' };
        }
        player.cash -= dec.takeoverPrice;
        owner.cash += dec.takeoverPrice;
        player.stats.propertiesBought += 1;
        state.properties[tile.id] = {
          ownerId: player.id,
          houses: 0,
          mortgaged: false,
        };
        if (!state.purchasedTilesThisTurn.includes(tile.id)) {
          state.purchasedTilesThisTurn.push(tile.id);
        }
        // Return rare hostile takeover card to bottom of chance deck
        state.chanceDeck.push('ks_c4');

        events.push({
          type: 'CASH_CHANGE',
          playerId: player.id,
          delta: -dec.takeoverPrice,
          reason: `Akuisisi Paksa ${tile.name}`,
          counterpartyId: owner.id,
        });
        events.push({
          type: 'CASH_CHANGE',
          playerId: owner.id,
          delta: dec.takeoverPrice,
          reason: `Akuisisi Paksa ${tile.name}`,
          counterpartyId: player.id,
        });
        events.push({
          type: 'PROPERTY_BOUGHT',
          playerId: player.id,
          tileId: tile.id,
          price: dec.takeoverPrice,
        });
        events.push({
          type: 'BANNER',
          title: 'Akuisisi Paksa!',
          subtitle: `${player.name} mengambil alih ${tile.name} dari ${owner.name} seharga ${formatRpSimple(dec.takeoverPrice)}!`,
          tone: 'crimson',
        });
        pushLog(
          state,
          `${player.name} mengakuisisi paksa ${tile.name} dari ${owner.name} seharga ${formatRpSimple(dec.takeoverPrice)}!`,
          'property'
        );

        if (tile.group && ownsFullGroup(state, player.id, tile.group)) {
          const groupName = COLOR_GROUP_META[tile.group].name;
          events.push({
            type: 'BANNER',
            title: 'MONOPOLI KOMPLEK!',
            subtitle: `${player.name} menguasai penuh ${groupName} — seluruh sewa komplek ini 2× lipat!`,
            tone: 'gold',
          });
        }
        finishLandingStep(state, events);
        return { state, events };
      }

      // Default: pay_rent
      if (dec.rentAmount <= 0) {
        finishLandingStep(state, events);
        return { state, events };
      }
      const paid = chargePlayer(state, events, player, owner.id, dec.rentAmount, `Sewa ${tile.name}`, {
        isRent: true,
      });
      if (paid) finishLandingStep(state, events);
      return { state, events };
    }

    case 'PAY_JAIL_BAIL': {
      if (state.phase !== 'WAITING_ROLL' || action.playerId !== current.id || !current.inJail) {
        return { state: prevState, events: [], error: 'Tidak bisa membayar tebusan saat ini.' };
      }
      if (current.cash < JAIL_BAIL_AMOUNT) {
        return { state: prevState, events: [], error: 'Uang tunai tidak cukup untuk tebusan.' };
      }
      current.cash -= JAIL_BAIL_AMOUNT;
      if (state.settings.freeParkingJackpot) {
        state.freeParkingPool += JAIL_BAIL_AMOUNT;
      }
      current.inJail = false;
      current.jailTurns = 0;

      events.push({
        type: 'CASH_CHANGE',
        playerId: current.id,
        delta: -JAIL_BAIL_AMOUNT,
        reason: 'Tebusan Penjara',
        counterpartyId: 'bank',
      });
      events.push({ type: 'FREED_FROM_JAIL', playerId: current.id, method: 'bail' });
      pushLog(
        state,
        `${current.name} membayar tebusan ${formatRpSimple(JAIL_BAIL_AMOUNT)} dan bebas dari Penjara!`,
        'jail'
      );
      return { state, events };
    }

    case 'USE_JAIL_FREE_CARD': {
      if (
        state.phase !== 'WAITING_ROLL' ||
        action.playerId !== current.id ||
        !current.inJail ||
        current.jailFreeCards.length === 0
      ) {
        return { state: prevState, events: [], error: 'Tidak memiliki kartu Bebas Penjara.' };
      }
      const deckType = current.jailFreeCards.shift()!;
      const cardId = deckType === 'chance' ? 'ks_7' : 'du_5';
      if (deckType === 'chance') state.chanceDeck.push(cardId);
      else state.communityDeck.push(cardId);

      current.inJail = false;
      current.jailTurns = 0;
      events.push({ type: 'FREED_FROM_JAIL', playerId: current.id, method: 'card' });
      pushLog(state, `${current.name} memakai Kartu Bebas Penjara!`, 'jail');
      return { state, events };
    }

    case 'BUY_PROPERTY': {
      if (state.phase !== 'BUY_OR_AUCTION' || action.playerId !== current.id) {
        return { state: prevState, events: [], error: 'Tidak ada properti untuk dibeli.' };
      }
      const tile = BOARD_TILES[current.position];
      if (!tile || !isPurchasableTile(tile) || state.properties[tile.id] || !tile.price) {
        return { state: prevState, events: [], error: 'Properti tidak tersedia.' };
      }
      if (current.cash < tile.price) {
        return { state: prevState, events: [], error: 'Uang tunai tidak cukup.' };
      }

      current.cash -= tile.price;
      current.stats.propertiesBought += 1;
      state.properties[tile.id] = {
        ownerId: current.id,
        houses: 0,
        mortgaged: false,
      };
      if (!state.purchasedTilesThisTurn.includes(tile.id)) {
        state.purchasedTilesThisTurn.push(tile.id);
      }

      events.push({
        type: 'CASH_CHANGE',
        playerId: current.id,
        delta: -tile.price,
        reason: `Beli ${tile.name}`,
        counterpartyId: 'bank',
      });
      events.push({ type: 'PROPERTY_BOUGHT', playerId: current.id, tileId: tile.id, price: tile.price });
      pushLog(
        state,
        `${current.name} membeli ${tile.name} seharga ${formatRpSimple(tile.price)}!`,
        'property'
      );

      if (tile.group && ownsFullGroup(state, current.id, tile.group)) {
        const groupName = COLOR_GROUP_META[tile.group].name;
        events.push({
          type: 'BANNER',
          title: 'MONOPOLI KOMPLEK!',
          subtitle: `${current.name} menguasai penuh ${groupName} — seluruh sewa komplek ini 2× lipat!`,
          tone: 'gold',
        });
        pushLog(state, `⭐ ${current.name} meraih MONOPOLI KOMPLEK ${groupName} (sewa 2× lipat)!`, 'property');
      }

      finishLandingStep(state, events);
      return { state, events };
    }

    case 'DECLINE_PROPERTY': {
      if (state.phase !== 'BUY_OR_AUCTION' || action.playerId !== current.id) {
        return { state: prevState, events: [], error: 'Tidak dapat menolak properti saat ini.' };
      }
      const tile = BOARD_TILES[current.position];
      pushLog(state, `${current.name} tidak membeli ${tile.name}.`, 'property');

      if (state.settings.enableAuctions) {
        startAuction(state, events, tile.id);
      } else {
        finishLandingStep(state, events);
      }
      return { state, events };
    }

    case 'AUCTION_BID': {
      if (state.phase !== 'AUCTION' || !state.auction) {
        return { state: prevState, events: [], error: 'Tidak ada lelang aktif.' };
      }
      const auction = state.auction;
      const expectedBidderId = auction.activeBidderIds[auction.currentBidderIndex];
      if (action.playerId !== expectedBidderId) {
        return { state: prevState, events: [], error: 'Bukan giliran menawar.' };
      }

      const bidder = getPlayerById(state, action.playerId)!;
      const minRequired =
        auction.highestBidderId === null
          ? Math.max(auction.minIncrement, auction.startingBid ?? 0)
          : auction.currentBid + auction.minIncrement;
      if (action.amount < minRequired || action.amount > bidder.cash) {
        return { state: prevState, events: [], error: 'Nominal tawaran tidak valid.' };
      }

      auction.currentBid = action.amount;
      auction.highestBidderId = bidder.id;
      auction.bidHistory.unshift({ playerId: bidder.id, amount: action.amount });

      events.push({
        type: 'AUCTION_BID_PLACED',
        playerId: bidder.id,
        amount: action.amount,
        tileId: auction.tileId,
      });

      if (auction.activeBidderIds.length === 1) {
        settleAuctionIfDone(state, events);
      } else {
        auction.currentBidderIndex = (auction.currentBidderIndex + 1) % auction.activeBidderIds.length;
      }
      return { state, events };
    }

    case 'AUCTION_PASS': {
      if (state.phase !== 'AUCTION' || !state.auction) {
        return { state: prevState, events: [], error: 'Tidak ada lelang aktif.' };
      }
      const auction = state.auction;
      const expectedBidderId = auction.activeBidderIds[auction.currentBidderIndex];
      if (action.playerId !== expectedBidderId) {
        return { state: prevState, events: [], error: 'Bukan giliran lelangmu.' };
      }

      auction.bidHistory.unshift({ playerId: action.playerId, amount: 0, passed: true });
      auction.activeBidderIds.splice(auction.currentBidderIndex, 1);

      if (auction.activeBidderIds.length > 0) {
        auction.currentBidderIndex = auction.currentBidderIndex % auction.activeBidderIds.length;
      }

      settleAuctionIfDone(state, events);
      return { state, events };
    }

    case 'RESOLVE_CARD': {
      if (state.phase !== 'CARD_MODAL' || !state.pendingCard) {
        return { state: prevState, events: [], error: 'Tidak ada kartu yang perlu diselesaikan.' };
      }
      if (action.playerId !== state.pendingCard.playerId) {
        return { state: prevState, events: [], error: 'Hanya pemain yang mengambil kartu yang dapat melanjutkan.' };
      }

      const { card, deck } = state.pendingCard;
      const player = getPlayerById(state, state.pendingCard.playerId)!;
      state.pendingCard = null;

      const effect = card.effect;
      switch (effect.type) {
        case 'gain': {
          player.cash += effect.amount;
          events.push({
            type: 'CASH_CHANGE',
            playerId: player.id,
            delta: effect.amount,
            reason: card.title,
            counterpartyId: 'bank',
          });
          pushLog(state, `${player.name} menerima ${formatRpSimple(effect.amount)} (${card.title}).`, 'money');
          finishLandingStep(state, events);
          return { state, events };
        }

        case 'pay': {
          const paid = chargePlayer(state, events, player, 'bank', effect.amount, card.title, {
            addToFreeParking: true,
          });
          if (paid) finishLandingStep(state, events);
          return { state, events };
        }

        case 'pay_each_player': {
          const others = getActivePlayers(state).filter((p) => p.id !== player.id);
          const total = others.length * effect.amount;
          if (player.cash >= total) {
            player.cash -= total;
            events.push({
              type: 'CASH_CHANGE',
              playerId: player.id,
              delta: -total,
              reason: card.title,
              counterpartyId: 'bank',
            });
            for (const other of others) {
              other.cash += effect.amount;
              events.push({
                type: 'CASH_CHANGE',
                playerId: other.id,
                delta: effect.amount,
                reason: card.title,
                counterpartyId: player.id,
              });
            }
            pushLog(
              state,
              `${player.name} membayar ${formatRpSimple(effect.amount)} kepada setiap pemain lain.`,
              'money'
            );
            finishLandingStep(state, events);
          } else {
            // Treat total owed to bank/pool in debt resolution if unable to pay everyone immediately
            const paid = chargePlayer(state, events, player, 'bank', total, card.title);
            if (paid) finishLandingStep(state, events);
          }
          return { state, events };
        }

        case 'collect_from_each_player': {
          const others = getActivePlayers(state).filter((p) => p.id !== player.id);
          let collected = 0;
          for (const other of others) {
            const actual = Math.min(other.cash, effect.amount);
            if (actual > 0) {
              other.cash -= actual;
              collected += actual;
              events.push({
                type: 'CASH_CHANGE',
                playerId: other.id,
                delta: -actual,
                reason: card.title,
                counterpartyId: player.id,
              });
            }
          }
          if (collected > 0) {
            player.cash += collected;
            events.push({
              type: 'CASH_CHANGE',
              playerId: player.id,
              delta: collected,
              reason: card.title,
              counterpartyId: 'bank',
            });
          }
          pushLog(state, `${player.name} menerima total ${formatRpSimple(collected)} (${card.title}).`, 'money');
          finishLandingStep(state, events);
          return { state, events };
        }

        case 'repairs': {
          const { houses, hotels } = countPlayerBuildings(state, player.id);
          const cost = houses * effect.perHouse + hotels * effect.perHotel;
          if (cost === 0) {
            pushLog(state, `${player.name} belum punya bangunan — bebas biaya perbaikan!`, 'info');
            finishLandingStep(state, events);
            return { state, events };
          }
          const paid = chargePlayer(
            state,
            events,
            player,
            'bank',
            cost,
            `Perbaikan (${houses} rumah, ${hotels} hotel)`,
            { addToFreeParking: true }
          );
          if (paid) finishLandingStep(state, events);
          return { state, events };
        }

        case 'jail_free': {
          player.jailFreeCards.push(deck);
          events.push({
            type: 'BANNER',
            title: 'Kartu Bebas Penjara!',
            subtitle: `${player.name} menyimpan kartu penyelamat`,
            tone: 'sky',
          });
          pushLog(state, `${player.name} menyimpan Kartu Bebas Penjara.`, 'card');
          finishLandingStep(state, events);
          return { state, events };
        }

        case 'go_to_jail': {
          sendPlayerToJail(state, events, player, `Kartu: ${card.title}`);
          return { state, events };
        }

        case 'move_to': {
          const prevPos = player.position;
          const steps = (effect.tileId - prevPos + 40) % 40 || 40;
          const move = buildStepPath(prevPos, steps);
          player.position = effect.tileId;
          events.push({
            type: 'PAWN_MOVED',
            playerId: player.id,
            from: prevPos,
            to: effect.tileId,
            path: move.path,
            passedGo: effect.collectGo && move.passedGo,
          });
          if (effect.collectGo && move.passedGo) {
            awardGoSalary(state, events, player);
          }
          resolveLanding(state, events, player);
          return { state, events };
        }

        case 'move_relative': {
          const prevPos = player.position;
          const move = buildStepPath(prevPos, effect.steps);
          player.position = move.to;
          events.push({
            type: 'PAWN_MOVED',
            playerId: player.id,
            from: prevPos,
            to: move.to,
            path: move.path,
            passedGo: false,
          });
          resolveLanding(state, events, player);
          return { state, events };
        }

        case 'move_nearest': {
          const targets = effect.targetKind === 'station' ? STATION_TILE_IDS : UTILITY_TILE_IDS;
          const prevPos = player.position;
          let targetId = targets.find((id) => id > prevPos);
          if (targetId === undefined) targetId = targets[0];
          const steps = (targetId - prevPos + 40) % 40;
          const move = buildStepPath(prevPos, steps);
          player.position = targetId;
          state.specialRentMultiplier = effect.multiplier ?? null;

          events.push({
            type: 'PAWN_MOVED',
            playerId: player.id,
            from: prevPos,
            to: targetId,
            path: move.path,
            passedGo: move.passedGo,
          });
          if (move.passedGo) {
            awardGoSalary(state, events, player);
          }
          resolveLanding(state, events, player);
          return { state, events };
        }

        case 'choice_investor': {
          const payload = action.payload;
          const unowned = getUnownedPurchasableTiles(state);
          if (payload?.option === 'B' && unowned.length > 0) {
            const targetId =
              payload.tileId !== undefined && unowned.some((t) => t.id === payload.tileId)
                ? payload.tileId
                : unowned[0].id;
            const prevPos = player.position;
            const steps = (targetId - prevPos + 40) % 40 || 40;
            const move = buildStepPath(prevPos, steps);
            player.position = targetId;
            events.push({
              type: 'PAWN_MOVED',
              playerId: player.id,
              from: prevPos,
              to: targetId,
              path: move.path,
              passedGo: move.passedGo,
            });
            if (move.passedGo) {
              awardGoSalary(state, events, player);
            }
            pushLog(
              state,
              `${player.name} memilih terbang menuju kota kosong ${BOARD_TILES[targetId].name} (${card.title}).`,
              'card'
            );
            resolveLanding(state, events, player);
            return { state, events };
          }
          // Default Option A: take grant cash
          player.cash += effect.grantAmount;
          events.push({
            type: 'CASH_CHANGE',
            playerId: player.id,
            delta: effect.grantAmount,
            reason: card.title,
            counterpartyId: 'bank',
          });
          pushLog(
            state,
            `${player.name} memilih hibah cepat ${formatRpSimple(effect.grantAmount)} (${card.title}).`,
            'money'
          );
          finishLandingStep(state, events);
          return { state, events };
        }

        case 'choice_flight': {
          const payload = action.payload;
          if (payload?.option === 'A') {
            const targetId =
              payload.tileId !== undefined && STATION_TILE_IDS.includes(payload.tileId)
                ? payload.tileId
                : STATION_TILE_IDS[0];
            const prevPos = player.position;
            const steps = (targetId - prevPos + 40) % 40 || 40;
            const move = buildStepPath(prevPos, steps);
            player.position = targetId;
            events.push({
              type: 'PAWN_MOVED',
              playerId: player.id,
              from: prevPos,
              to: targetId,
              path: move.path,
              passedGo: move.passedGo,
            });
            if (move.passedGo) {
              awardGoSalary(state, events, player);
            }
            pushLog(
              state,
              `${player.name} terbang menuju ${BOARD_TILES[targetId].name} (${card.title}).`,
              'card'
            );
            resolveLanding(state, events, player);
            return { state, events };
          }
          // Option B: refund cash
          player.cash += effect.refundAmount;
          events.push({
            type: 'CASH_CHANGE',
            playerId: player.id,
            delta: effect.refundAmount,
            reason: `Refund ${card.title}`,
            counterpartyId: 'bank',
          });
          pushLog(
            state,
            `${player.name} membatalkan penerbangan dan menerima refund ${formatRpSimple(effect.refundAmount)}.`,
            'money'
          );
          finishLandingStep(state, events);
          return { state, events };
        }

        case 'choice_revitalize': {
          const payload = action.payload;
          const eligible = getEligibleRevitalizeTiles(state, player.id);
          if (payload?.option === 'A' && eligible.length > 0) {
            const targetTile =
              eligible.find((t) => t.id === payload.tileId) ?? eligible[0];
            const prop = state.properties[targetTile.id];
            prop.houses += 1;
            player.stats.housesBuilt += 1;
            events.push({
              type: 'HOUSE_BUILT',
              playerId: player.id,
              tileId: targetTile.id,
              newLevel: prop.houses,
            });
            events.push({
              type: 'BANNER',
              title: 'Revitalisasi Gratis!',
              subtitle: `${player.name} membangun ${prop.houses === 5 ? 'Grand Hotel' : `Rumah ke-${prop.houses}`} gratis di ${targetTile.name}`,
              tone: 'emerald',
            });
            pushLog(
              state,
              `${player.name} membangun ${prop.houses === 5 ? 'Grand Hotel' : `Rumah ke-${prop.houses}`} GRATIS di ${targetTile.name} (${card.title})!`,
              'property'
            );
            finishLandingStep(state, events);
            return { state, events };
          }
          // Option B: take renovation cash
          player.cash += effect.cashAmount;
          events.push({
            type: 'CASH_CHANGE',
            playerId: player.id,
            delta: effect.cashAmount,
            reason: card.title,
            counterpartyId: 'bank',
          });
          pushLog(
            state,
            `${player.name} mencairkan dana renovasi ${formatRpSimple(effect.cashAmount)} (${card.title}).`,
            'money'
          );
          finishLandingStep(state, events);
          return { state, events };
        }

        case 'choice_audit_donation': {
          const payload = action.payload;
          const others = getActivePlayers(state).filter((p) => p.id !== player.id);
          if (payload?.option === 'B' && others.length > 0) {
            const total = others.length * effect.donationPerPlayer;
            if (player.cash >= total) {
              player.cash -= total;
              events.push({
                type: 'CASH_CHANGE',
                playerId: player.id,
                delta: -total,
                reason: 'Donasi Sosial',
                counterpartyId: 'bank',
              });
              for (const other of others) {
                other.cash += effect.donationPerPlayer;
                events.push({
                  type: 'CASH_CHANGE',
                  playerId: other.id,
                  delta: effect.donationPerPlayer,
                  reason: 'Donasi Sosial',
                  counterpartyId: player.id,
                });
              }
              pushLog(
                state,
                `${player.name} memilih Donasi Sosial: membagikan ${formatRpSimple(effect.donationPerPlayer)} ke tiap pemain lain.`,
                'money'
              );
              finishLandingStep(state, events);
            } else {
              const paid = chargePlayer(state, events, player, 'bank', total, 'Donasi Sosial');
              if (paid) finishLandingStep(state, events);
            }
            return { state, events };
          }
          // Option A: pay 10% cash to bank
          const taxAmount =
            Math.round((player.cash * (effect.taxPercent / 100)) / RUPIAH_UNIT) * RUPIAH_UNIT;
          if (taxAmount <= 0) {
            pushLog(state, `${player.name} tidak memiliki kas kena pajak audit.`, 'info');
            finishLandingStep(state, events);
            return { state, events };
          }
          const paid = chargePlayer(state, events, player, 'bank', taxAmount, 'Audit Pajak 10%', {
            addToFreeParking: true,
          });
          if (paid) finishLandingStep(state, events);
          return { state, events };
        }

        case 'grant_power_card': {
          if (!player.powerCards) player.powerCards = [];
          player.powerCards.push(effect.cardType);
          const meta = POWER_CARD_META[effect.cardType];
          events.push({
            type: 'BANNER',
            title: `${meta.name} Disimpan!`,
            subtitle: `${player.name} menyimpan kartu spesial: ${meta.shortName}`,
            tone: 'gold',
          });
          pushLog(state, `${player.name} menyimpan kartu spesial: ${meta.name}.`, 'card');
          finishLandingStep(state, events);
          return { state, events };
        }

        case 'board_event': {
          const activeCount = Math.max(1, getActivePlayers(state).length);
          const remainingTurns = activeCount * effect.rounds;
          const eventMeta: Record<BoardEventKind, { title: string; summary: string }> = {
            musim_mudik: {
              title: 'Musim Mudik & Libur Panjang',
              summary: 'Sewa Transportasi 2× · Lewat MULAI +Rp 500 Rb THR',
            },
            festival_wisata: {
              title: 'Festival Wisata Nusantara',
              summary: 'Sewa komplek terpilih naik +50%',
            },
            krisis_energi: {
              title: 'Krisis Energi Nasional',
              summary: 'PLN & PDAM bebas sewa · Diskon bangun rumah 25%',
            },
            car_free_day: {
              title: 'Hari Bebas Kendaraan (CFD)',
              summary: 'Parkir/Lewat Penjara +Rp 500 Rb · Kembar tanpa ekstra',
            },
          };
          const chosenGroup: ColorGroup | undefined = effect.requiresGroupPick
            ? action.payload?.colorGroup ?? 'green'
            : undefined;
          const base = eventMeta[effect.kind];
          const summary =
            effect.kind === 'festival_wisata' && chosenGroup
              ? `Sewa komplek ${COLOR_GROUP_META[chosenGroup].name} naik +50%`
              : base.summary;

          state.activeBoardEvent = {
            kind: effect.kind,
            title: base.title,
            summary,
            remainingTurns,
            targetGroup: chosenGroup,
            triggeredByPlayerId: player.id,
          };
          events.push({
            type: 'BANNER',
            title: `Event Papan: ${base.title}!`,
            subtitle: `${summary} (${remainingTurns} giliran)`,
            tone: 'gold',
          });
          pushLog(
            state,
            `${player.name} mengaktifkan Event Papan "${base.title}" — ${summary} (${remainingTurns} giliran).`,
            'card'
          );
          finishLandingStep(state, events);
          return { state, events };
        }

        case 'wealth_redistribution': {
          const active = getActivePlayers(state);
          if (active.length < 2) {
            finishLandingStep(state, events);
            return { state, events };
          }
          const sorted = [...active].sort((a, b) => b.cash - a.cash);
          const richest = sorted[0];
          const poorest = sorted[sorted.length - 1];
          if (richest.id === poorest.id || richest.cash === poorest.cash) {
            pushLog(state, `Kas semua pemain seimbang — tidak ada transfer Pajak Progresif.`, 'info');
            finishLandingStep(state, events);
            return { state, events };
          }
          const transfer = Math.min(richest.cash, effect.amount);
          if (transfer > 0) {
            richest.cash -= transfer;
            poorest.cash += transfer;
            events.push({
              type: 'CASH_CHANGE',
              playerId: richest.id,
              delta: -transfer,
              reason: 'Pajak Progresif Konglomerat',
              counterpartyId: poorest.id,
            });
            events.push({
              type: 'CASH_CHANGE',
              playerId: poorest.id,
              delta: transfer,
              reason: 'Bantuan Pajak Progresif',
              counterpartyId: richest.id,
            });
            events.push({
              type: 'BANNER',
              title: 'Pajak Progresif Konglomerat!',
              subtitle: `${richest.name} menyumbang ${formatRpSimple(transfer)} ke ${poorest.name}`,
              tone: 'gold',
            });
            pushLog(
              state,
              `Pajak Progresif: ${richest.name} menyumbang ${formatRpSimple(transfer)} kepada ${poorest.name}!`,
              'money'
            );
          }
          finishLandingStep(state, events);
          return { state, events };
        }

        case 'arisan_pot': {
          const active = getActivePlayers(state);
          let pot = 0;
          for (const p of active) {
            const contribution = Math.min(p.cash, effect.ante);
            if (contribution > 0) {
              p.cash -= contribution;
              pot += contribution;
              events.push({
                type: 'CASH_CHANGE',
                playerId: p.id,
                delta: -contribution,
                reason: 'Setoran Arisan Nusantara',
                counterpartyId: 'bank',
              });
            }
          }
          const winnerIdx =
            action.payload?.diceRoll !== undefined
              ? Math.abs(action.payload.diceRoll) % active.length
              : Math.floor(Math.random() * active.length);
          const winner = active[winnerIdx] ?? player;
          if (pot > 0) {
            winner.cash += pot;
            events.push({
              type: 'CASH_CHANGE',
              playerId: winner.id,
              delta: pot,
              reason: 'Menang Undian Arisan Nusantara',
              counterpartyId: 'bank',
            });
            events.push({
              type: 'BANNER',
              title: 'Pemenang Arisan Nusantara!',
              subtitle: `${winner.name} membawa pulang seluruh pot ${formatRpSimple(pot)}!`,
              tone: 'gold',
            });
            pushLog(
              state,
              `Arisan Nusantara: ${winner.name} memenangkan seluruh pot sebesar ${formatRpSimple(pot)}!`,
              'money'
            );
          }
          finishLandingStep(state, events);
          return { state, events };
        }

        case 'swap_position': {
          const others = getActivePlayers(state).filter((p) => p.id !== player.id);
          if (others.length === 0) {
            finishLandingStep(state, events);
            return { state, events };
          }
          const target =
            others.find((p) => p.id === action.payload?.targetPlayerId) ?? others[0];
          const myPos = player.position;
          const targetPos = target.position;
          player.position = targetPos;
          target.position = myPos;

          events.push({
            type: 'PAWN_MOVED',
            playerId: player.id,
            from: myPos,
            to: targetPos,
            path: [targetPos],
            passedGo: false,
            instant: true,
          });
          events.push({
            type: 'PAWN_MOVED',
            playerId: target.id,
            from: targetPos,
            to: myPos,
            path: [myPos],
            passedGo: false,
            instant: true,
          });
          events.push({
            type: 'BANNER',
            title: 'Tukar Posisi!',
            subtitle: `${player.name} ↔ ${target.name} bertukar lokasi di papan`,
            tone: 'sky',
          });
          pushLog(
            state,
            `${player.name} bertukar posisi pion dengan ${target.name} (${BOARD_TILES[targetPos].shortName} ↔ ${BOARD_TILES[myPos].shortName}).`,
            'card'
          );
          finishLandingStep(state, events);
          return { state, events };
        }

        case 'gotong_royong': {
          if (state.settings.enableTeams && player.teamId) {
            const teammates = getActivePlayers(state).filter((p) => p.teamId === player.teamId);
            for (const member of teammates) {
              member.cash += effect.teamBonus;
              events.push({
                type: 'CASH_CHANGE',
                playerId: member.id,
                delta: effect.teamBonus,
                reason: 'Gotong Royong Tim',
                counterpartyId: 'bank',
              });
            }
            events.push({
              type: 'BANNER',
              title: 'Gotong Royong Tim!',
              subtitle: `Semua anggota Tim ${player.teamId} masing-masing menerima ${formatRpSimple(effect.teamBonus)}`,
              tone: 'emerald',
            });
            pushLog(
              state,
              `Gotong Royong: setiap anggota Tim ${player.teamId} menerima ${formatRpSimple(effect.teamBonus)}!`,
              'money'
            );
          } else {
            const sideIndex = Math.floor(player.position / 10);
            const sideStart = sideIndex * 10;
            const sideEnd = sideStart + 9;
            let opponentTilesOnSide = 0;
            for (let id = sideStart; id <= sideEnd; id++) {
              const prop = state.properties[id];
              if (prop && prop.ownerId !== player.id) {
                opponentTilesOnSide += 1;
              }
            }
            const bonus = Math.max(1, opponentTilesOnSide) * effect.perOpponentTile;
            player.cash += bonus;
            events.push({
              type: 'CASH_CHANGE',
              playerId: player.id,
              delta: bonus,
              reason: 'Gotong Royong Komunitas',
              counterpartyId: 'bank',
            });
            pushLog(
              state,
              `Gotong Royong: ${player.name} menerima ${formatRpSimple(bonus)} (${opponentTilesOnSide} properti lawan di sisi papan ini).`,
              'money'
            );
          }
          finishLandingStep(state, events);
          return { state, events };
        }

        case 'flash_auction': {
          const unowned = getUnownedPurchasableTiles(state);
          if (unowned.length === 0) {
            player.cash += effect.fallbackCash;
            events.push({
              type: 'CASH_CHANGE',
              playerId: player.id,
              delta: effect.fallbackCash,
              reason: 'Kompensasi Lelang Kilat',
              counterpartyId: 'bank',
            });
            pushLog(
              state,
              `Semua lahan sudah dimiliki — ${player.name} menerima kompensasi ${formatRpSimple(effect.fallbackCash)}.`,
              'money'
            );
            finishLandingStep(state, events);
            return { state, events };
          }
          const pickedIdx =
            action.payload?.tileId !== undefined
              ? unowned.findIndex((t) => t.id === action.payload?.tileId)
              : Math.floor(Math.random() * unowned.length);
          const tile = unowned[pickedIdx >= 0 ? pickedIdx : 0];
          const openingBid = Math.max(
            AUCTION_MIN_INCREMENT,
            Math.round(((tile.price ?? 0) * effect.discountRatio) / AUCTION_MIN_INCREMENT) *
              AUCTION_MIN_INCREMENT
          );
          events.push({
            type: 'BANNER',
            title: 'Lelang Kilat Lahan Negara!',
            subtitle: `${tile.name} dilelang mulai ${formatRpSimple(openingBid)} (50%)!`,
            tone: 'gold',
          });
          startAuction(state, events, tile.id, openingBid);
          return { state, events };
        }

        case 'startup_dice': {
          const roll =
            action.payload?.diceRoll !== undefined
              ? Math.max(1, Math.min(6, Math.floor(action.payload.diceRoll)))
              : Math.floor(Math.random() * 6) + 1;
          if (roll <= 2) {
            events.push({
              type: 'BANNER',
              title: `Dadu Startup: ${roll} · Burn Rate!`,
              subtitle: `${player.name} menanggung rugi ${formatRpSimple(effect.lossAmount)}`,
              tone: 'crimson',
            });
            const paid = chargePlayer(
              state,
              events,
              player,
              'bank',
              effect.lossAmount,
              `Rugi Investasi Startup (Dadu ${roll})`,
              { addToFreeParking: true }
            );
            if (paid) finishLandingStep(state, events);
            return { state, events };
          }
          const reward = roll <= 4 ? effect.midGain : effect.jackpotGain;
          player.cash += reward;
          events.push({
            type: 'CASH_CHANGE',
            playerId: player.id,
            delta: reward,
            reason: roll >= 5 ? `IPO Unicorn (Dadu ${roll})` : `Balik Modal Startup (Dadu ${roll})`,
            counterpartyId: 'bank',
          });
          events.push({
            type: 'BANNER',
            title: roll >= 5 ? `Dadu Startup: ${roll} · IPO SUKSES!` : `Dadu Startup: ${roll} · Balik Modal`,
            subtitle: `${player.name} meraih ${formatRpSimple(reward)}!`,
            tone: roll >= 5 ? 'gold' : 'emerald',
          });
          pushLog(
            state,
            `Investasi Startup Unicorn (dadu ${roll}): ${player.name} menerima ${formatRpSimple(reward)}!`,
            'money'
          );
          finishLandingStep(state, events);
          return { state, events };
        }

        case 'choice_bpn_dispute': {
          const eligible = getEligibleBpnDisputeTiles(state, player.id);
          if (eligible.length === 0) {
            pushLog(state, `Berkas ${player.name} aman — tidak ada properti kosong yang bersengketa.`, 'info');
            finishLandingStep(state, events);
            return { state, events };
          }
          if (action.payload?.option === 'A') {
            const paid = chargePlayer(
              state,
              events,
              player,
              'bank',
              effect.adminFee,
              'Biaya Administrasi Sengketa BPN',
              { addToFreeParking: true }
            );
            if (paid) finishLandingStep(state, events);
            return { state, events };
          }
          // Option B: 1 random empty property gets mortgaged temporarily (no cash received)
          const idx =
            action.payload?.tileId !== undefined
              ? eligible.findIndex((t) => t.id === action.payload?.tileId)
              : Math.floor(Math.random() * eligible.length);
          const victimTile = eligible[idx >= 0 ? idx : 0];
          state.properties[victimTile.id].mortgaged = true;
          events.push({
            type: 'PROPERTY_MORTGAGED',
            playerId: player.id,
            tileId: victimTile.id,
            mortgaged: true,
          });
          events.push({
            type: 'BANNER',
            title: 'Sengketa Sertifikat BPN!',
            subtitle: `${victimTile.name} terkena hipotek sementara hingga ditebus`,
            tone: 'crimson',
          });
          pushLog(
            state,
            `Sengketa BPN: ${victimTile.name} milik ${player.name} terkena hipotek sementara.`,
            'alert'
          );
          finishLandingStep(state, events);
          return { state, events };
        }
      }
      return { state, events };
    }

    case 'BUILD_HOUSE': {
      const allowedPhases = ['WAITING_ROLL', 'TURN_END'];
      if (!allowedPhases.includes(state.phase) || action.playerId !== current.id) {
        return { state: prevState, events: [], error: 'Bangun rumah hanya bisa dilakukan di giliranmu.' };
      }
      const wantsSubsidy = Boolean(action.useSubsidy && (current.powerCards ?? []).includes('kpr_subsidy'));
      const check = canBuildHouse(state, action.playerId, action.tileId, wantsSubsidy);
      if (!check.allowed) {
        return { state: prevState, events: [], error: check.reason };
      }

      const tile = BOARD_TILES[action.tileId];
      const prop = state.properties[action.tileId];
      const cost = getEffectiveHouseCost(state, current.id, tile, wantsSubsidy);

      if (wantsSubsidy) {
        consumePowerCard(current, 'kpr_subsidy');
      }

      current.cash -= cost;
      prop.houses += 1;
      current.stats.housesBuilt += 1;
      if (!state.builtTilesThisTurn.includes(tile.id)) {
        state.builtTilesThisTurn.push(tile.id);
      }
      state.buildableTileIdThisTurn = null;

      events.push({
        type: 'CASH_CHANGE',
        playerId: current.id,
        delta: -cost,
        reason: prop.houses === 5 ? `Bangun Hotel di ${tile.name}` : `Bangun Rumah di ${tile.name}`,
        counterpartyId: 'bank',
      });
      events.push({
        type: 'HOUSE_BUILT',
        playerId: current.id,
        tileId: tile.id,
        newLevel: prop.houses,
      });
      pushLog(
        state,
        `${current.name} membangun ${prop.houses === 5 ? 'Hotel' : `Rumah ke-${prop.houses}`} di ${tile.name}${wantsSubsidy ? ' (Subsidi KPR -50%)' : ''}.`,
        'property'
      );
      return { state, events };
    }

    case 'SELL_HOUSE': {
      const canAct =
        (state.phase === 'WAITING_ROLL' || state.phase === 'TURN_END') && action.playerId === current.id ||
        (state.phase === 'DEBT_RESOLUTION' && state.debt?.debtorId === action.playerId);
      if (!canAct) {
        return { state: prevState, events: [], error: 'Tidak bisa menjual bangunan saat ini.' };
      }
      const check = canSellHouse(state, action.playerId, action.tileId);
      if (!check.allowed) {
        return { state: prevState, events: [], error: check.reason };
      }

      const player = getPlayerById(state, action.playerId)!;
      const tile = BOARD_TILES[action.tileId];
      const prop = state.properties[action.tileId];
      const refund = Math.floor((tile.houseCost ?? 0) / 2);

      prop.houses -= 1;
      player.cash += refund;

      events.push({
        type: 'CASH_CHANGE',
        playerId: player.id,
        delta: refund,
        reason: `Jual Bangunan di ${tile.name}`,
        counterpartyId: 'bank',
      });
      events.push({
        type: 'HOUSE_SOLD',
        playerId: player.id,
        tileId: tile.id,
        newLevel: prop.houses,
      });
      pushLog(state, `${player.name} menjual 1 bangunan di ${tile.name} (+${formatRpSimple(refund)}).`, 'property');
      return { state, events };
    }

    case 'SELL_PROPERTY': {
      const canAct =
        ((state.phase === 'WAITING_ROLL' || state.phase === 'TURN_END') && action.playerId === current.id) ||
        (state.phase === 'DEBT_RESOLUTION' && state.debt?.debtorId === action.playerId);
      if (!canAct) {
        return { state: prevState, events: [], error: 'Tidak bisa menjual properti saat ini.' };
      }
      const check = canSellProperty(state, action.playerId, action.tileId);
      if (!check.allowed) {
        return { state: prevState, events: [], error: check.reason };
      }

      const player = getPlayerById(state, action.playerId)!;
      const tile = BOARD_TILES[action.tileId];
      const refund = getSellPropertyValue(tile);

      delete state.properties[action.tileId];
      if (state.buildableTileIdThisTurn === action.tileId) {
        state.buildableTileIdThisTurn = null;
      }
      player.cash += refund;

      events.push({
        type: 'CASH_CHANGE',
        playerId: player.id,
        delta: refund,
        reason: `Jual Properti ${tile.name}`,
        counterpartyId: 'bank',
      });
      events.push({
        type: 'PROPERTY_SOLD',
        playerId: player.id,
        tileId: tile.id,
        price: refund,
      });
      pushLog(
        state,
        `${player.name} menjual properti ${tile.name} ke Bank (+${formatRpSimple(refund)}).`,
        'property'
      );
      return { state, events };
    }

    case 'MORTGAGE_PROPERTY': {
      const canAct =
        ((state.phase === 'WAITING_ROLL' || state.phase === 'TURN_END') && action.playerId === current.id) ||
        (state.phase === 'DEBT_RESOLUTION' && state.debt?.debtorId === action.playerId);
      if (!canAct) {
        return { state: prevState, events: [], error: 'Tidak bisa menghipotek saat ini.' };
      }
      const check = canMortgage(state, action.playerId, action.tileId);
      if (!check.allowed) {
        return { state: prevState, events: [], error: check.reason };
      }

      const player = getPlayerById(state, action.playerId)!;
      const tile = BOARD_TILES[action.tileId];
      const value = tile.mortgageValue ?? Math.floor((tile.price ?? 0) / 2);

      state.properties[action.tileId].mortgaged = true;
      player.cash += value;

      events.push({
        type: 'CASH_CHANGE',
        playerId: player.id,
        delta: value,
        reason: `Hipotek ${tile.name}`,
        counterpartyId: 'bank',
      });
      events.push({
        type: 'PROPERTY_MORTGAGED',
        playerId: player.id,
        tileId: tile.id,
        mortgaged: true,
      });
      pushLog(state, `${player.name} menghipotek ${tile.name} (+${formatRpSimple(value)}).`, 'property');
      return { state, events };
    }

    case 'UNMORTGAGE_PROPERTY': {
      const allowedPhases = ['WAITING_ROLL', 'TURN_END'];
      if (!allowedPhases.includes(state.phase) || action.playerId !== current.id) {
        return { state: prevState, events: [], error: 'Tebus hipotek hanya bisa dilakukan di giliranmu.' };
      }
      const wantsSubsidy = Boolean(action.useSubsidy && (current.powerCards ?? []).includes('kpr_subsidy'));
      const check = canUnmortgage(state, action.playerId, action.tileId, wantsSubsidy);
      if (!check.allowed) {
        return { state: prevState, events: [], error: check.reason };
      }

      const tile = BOARD_TILES[action.tileId];
      const cost = getUnmortgageCost(tile, wantsSubsidy);
      if (wantsSubsidy) {
        consumePowerCard(current, 'kpr_subsidy');
      }
      current.cash -= cost;
      state.properties[action.tileId].mortgaged = false;

      events.push({
        type: 'CASH_CHANGE',
        playerId: current.id,
        delta: -cost,
        reason: `Tebus Hipotek ${tile.name}`,
        counterpartyId: 'bank',
      });
      events.push({
        type: 'PROPERTY_MORTGAGED',
        playerId: current.id,
        tileId: tile.id,
        mortgaged: false,
      });
      pushLog(
        state,
        `${current.name} menebus hipotek ${tile.name} (-${formatRpSimple(cost)}${wantsSubsidy ? ', Subsidi KPR 0%' : ''}).`,
        'property'
      );
      return { state, events };
    }

    case 'PROPOSE_TRADE': {
      const allowedPhases = ['WAITING_ROLL', 'TURN_END', 'DEBT_RESOLUTION'];
      if (!allowedPhases.includes(state.phase)) {
        return { state: prevState, events: [], error: 'Tidak bisa mengajukan tukar pada fase ini.' };
      }
      const offer = action.offer;
      const from = getPlayerById(state, offer.fromPlayerId);
      const to = getPlayerById(state, offer.toPlayerId);
      if (!from || !to || from.bankrupt || to.bankrupt || from.id === to.id) {
        return { state: prevState, events: [], error: 'Pemain tujuan tukar tidak valid.' };
      }
      if (offer.offerCash < 0 || offer.requestCash < 0) {
        return { state: prevState, events: [], error: 'Nominal uang tidak boleh negatif.' };
      }
      if (offer.offerCash > from.cash || offer.requestCash > to.cash) {
        return { state: prevState, events: [], error: 'Uang tunai tidak mencukupi untuk penawaran ini.' };
      }
      if (
        offer.offerJailCards > from.jailFreeCards.length ||
        offer.requestJailCards > to.jailFreeCards.length
      ) {
        return { state: prevState, events: [], error: 'Kartu Bebas Penjara tidak mencukupi.' };
      }
      for (const id of offer.offerProperties) {
        if (state.properties[id]?.ownerId !== from.id || !canPropertyBeTraded(state, id)) {
          return {
            state: prevState,
            events: [],
            error: 'Properti yang ditawarkan harus kosong dari rumah/hotel.',
          };
        }
      }
      for (const id of offer.requestProperties) {
        if (state.properties[id]?.ownerId !== to.id || !canPropertyBeTraded(state, id)) {
          return {
            state: prevState,
            events: [],
            error: 'Properti yang diminta harus kosong dari rumah/hotel.',
          };
        }
      }
      const nothingOffered =
        offer.offerCash === 0 && offer.offerProperties.length === 0 && offer.offerJailCards === 0;
      const nothingRequested =
        offer.requestCash === 0 && offer.requestProperties.length === 0 && offer.requestJailCards === 0;
      if (nothingOffered && nothingRequested) {
        return { state: prevState, events: [], error: 'Pilih minimal satu aset untuk ditukarkan.' };
      }

      state.pendingTrade = offer;
      events.push({ type: 'TRADE_PROPOSED', offer });
      pushLog(state, `${from.name} mengajukan penawaran tukar kepada ${to.name}.`, 'trade');
      return { state, events };
    }

    case 'ACCEPT_TRADE': {
      const offer = state.pendingTrade;
      if (!offer || action.playerId !== offer.toPlayerId) {
        return { state: prevState, events: [], error: 'Tidak ada penawaran tukar untuk diterima.' };
      }
      const from = getPlayerById(state, offer.fromPlayerId)!;
      const to = getPlayerById(state, offer.toPlayerId)!;

      if (offer.offerCash > from.cash || offer.requestCash > to.cash) {
        state.pendingTrade = null;
        return { state: prevState, events: [], error: 'Saldo berubah, penawaran tidak valid lagi.' };
      }

      if (offer.offerCash > 0) {
        from.cash -= offer.offerCash;
        to.cash += offer.offerCash;
        events.push({
          type: 'CASH_CHANGE',
          playerId: from.id,
          delta: -offer.offerCash,
          reason: `Tukar dengan ${to.name}`,
          counterpartyId: to.id,
        });
        events.push({
          type: 'CASH_CHANGE',
          playerId: to.id,
          delta: offer.offerCash,
          reason: `Tukar dengan ${from.name}`,
          counterpartyId: from.id,
        });
      }
      if (offer.requestCash > 0) {
        to.cash -= offer.requestCash;
        from.cash += offer.requestCash;
        events.push({
          type: 'CASH_CHANGE',
          playerId: to.id,
          delta: -offer.requestCash,
          reason: `Tukar dengan ${from.name}`,
          counterpartyId: from.id,
        });
        events.push({
          type: 'CASH_CHANGE',
          playerId: from.id,
          delta: offer.requestCash,
          reason: `Tukar dengan ${to.name}`,
          counterpartyId: to.id,
        });
      }

      for (const id of offer.offerProperties) {
        state.properties[id].ownerId = to.id;
      }
      for (const id of offer.requestProperties) {
        state.properties[id].ownerId = from.id;
      }

      for (let i = 0; i < offer.offerJailCards; i++) {
        const card = from.jailFreeCards.shift();
        if (card) to.jailFreeCards.push(card);
      }
      for (let i = 0; i < offer.requestJailCards; i++) {
        const card = to.jailFreeCards.shift();
        if (card) from.jailFreeCards.push(card);
      }

      state.pendingTrade = null;
      events.push({ type: 'TRADE_COMPLETED', offer });
      pushLog(state, `${to.name} menerima penawaran tukar dari ${from.name}!`, 'trade');
      return { state, events };
    }

    case 'REJECT_TRADE': {
      const offer = state.pendingTrade;
      if (!offer || action.playerId !== offer.toPlayerId) {
        return { state: prevState, events: [], error: 'Tidak ada penawaran untuk ditolak.' };
      }
      const from = getPlayerById(state, offer.fromPlayerId)!;
      const to = getPlayerById(state, offer.toPlayerId)!;
      state.pendingTrade = null;
      events.push({ type: 'TRADE_REJECTED', fromPlayerId: from.id, toPlayerId: to.id });
      pushLog(state, `${to.name} menolak penawaran tukar dari ${from.name}.`, 'trade');
      return { state, events };
    }

    case 'CANCEL_TRADE': {
      const offer = state.pendingTrade;
      if (!offer || action.playerId !== offer.fromPlayerId) {
        return { state: prevState, events: [], error: 'Tidak bisa membatalkan penawaran ini.' };
      }
      state.pendingTrade = null;
      pushLog(state, `Penawaran tukar dibatalkan.`, 'trade');
      return { state, events };
    }

    case 'PAY_DEBT': {
      if (state.phase !== 'DEBT_RESOLUTION' || !state.debt || action.playerId !== state.debt.debtorId) {
        return { state: prevState, events: [], error: 'Tidak ada utang yang perlu dibayar.' };
      }
      const debt = state.debt;
      const debtor = getPlayerById(state, debt.debtorId)!;
      if (debtor.cash < debt.amount) {
        return { state: prevState, events: [], error: 'Uang tunai masih belum cukup untuk melunasi utang.' };
      }

      debtor.cash -= debt.amount;
      events.push({
        type: 'CASH_CHANGE',
        playerId: debtor.id,
        delta: -debt.amount,
        reason: debt.reason,
        counterpartyId: debt.creditorId,
      });

      if (debt.creditorId === 'bank') {
        if (state.settings.freeParkingJackpot) {
          state.freeParkingPool += debt.amount;
        }
      } else {
        const creditor = getPlayerById(state, debt.creditorId);
        if (creditor && !creditor.bankrupt) {
          creditor.cash += debt.amount;
          debtor.stats.rentPaid += debt.amount;
          creditor.stats.rentCollected += debt.amount;
          events.push({
            type: 'CASH_CHANGE',
            playerId: creditor.id,
            delta: debt.amount,
            reason: debt.reason,
            counterpartyId: debtor.id,
          });
        }
      }

      pushLog(state, `${debtor.name} melunasi utang ${formatRpSimple(debt.amount)} (${debt.reason}).`, 'money');
      const moveAfterBail = debt.moveAfterJailBail;
      state.pendingExtraTurn = debt.resumeExtraTurn;
      state.debt = null;
      state.pendingTrade = null;

      if (moveAfterBail && state.lastDice) {
        debtor.inJail = false;
        debtor.jailTurns = 0;
        events.push({ type: 'FREED_FROM_JAIL', playerId: debtor.id, method: 'bail' });
        const sum = state.lastDice[0] + state.lastDice[1];
        const prevPos = debtor.position;
        const move = buildStepPath(prevPos, sum);
        debtor.position = move.to;
        events.push({
          type: 'PAWN_MOVED',
          playerId: debtor.id,
          from: prevPos,
          to: move.to,
          path: move.path,
          passedGo: move.passedGo,
        });
        resolveLanding(state, events, debtor);
      } else {
        finishLandingStep(state, events);
      }
      return { state, events };
    }

    case 'DECLARE_BANKRUPTCY': {
      if (state.phase !== 'DEBT_RESOLUTION' || !state.debt || action.playerId !== state.debt.debtorId) {
        return { state: prevState, events: [], error: 'Tidak bisa menyatakan bangkrut saat ini.' };
      }

      const debt = state.debt;
      const debtor = getPlayerById(state, debt.debtorId)!;
      const alreadyBankruptCount = state.players.filter((p) => p.bankrupt).length;

      // Liquidate any remaining buildings at 50%
      let liquidationCash = debtor.cash;
      for (const [idStr, prop] of Object.entries(state.properties)) {
        if (prop.ownerId !== debtor.id) continue;
        const tile = BOARD_TILES[Number(idStr)];
        if (prop.houses > 0 && tile?.houseCost) {
          liquidationCash += Math.floor((prop.houses * tile.houseCost) / 2);
          prop.houses = 0;
        }
      }

      if (debt.creditorId !== 'bank') {
        const creditor = getPlayerById(state, debt.creditorId);
        if (creditor && !creditor.bankrupt) {
          if (liquidationCash > 0) {
            creditor.cash += liquidationCash;
            events.push({
              type: 'CASH_CHANGE',
              playerId: creditor.id,
              delta: liquidationCash,
              reason: `Aset Bangkrut ${debtor.name}`,
              counterpartyId: debtor.id,
            });
          }
          for (const prop of Object.values(state.properties)) {
            if (prop.ownerId === debtor.id) {
              prop.ownerId = creditor.id;
            }
          }
          creditor.jailFreeCards.push(...debtor.jailFreeCards);
          if (!creditor.powerCards) creditor.powerCards = [];
          creditor.powerCards.push(...(debtor.powerCards ?? []));
        }
      } else {
        // Return all properties to bank
        for (const idStr of Object.keys(state.properties)) {
          const id = Number(idStr);
          if (state.properties[id].ownerId === debtor.id) {
            delete state.properties[id];
          }
        }
        // Return jail cards & rare hostile takeover card to deck
        for (const deck of debtor.jailFreeCards) {
          if (deck === 'chance') state.chanceDeck.push('ks_7');
          else state.communityDeck.push('du_5');
        }
        for (const pc of debtor.powerCards ?? []) {
          if (pc === 'hostile_takeover') state.chanceDeck.push('ks_c4');
        }
      }

      debtor.cash = 0;
      debtor.jailFreeCards = [];
      debtor.powerCards = [];
      debtor.bankrupt = true;
      debtor.bankruptOrder = alreadyBankruptCount + 1;
      state.debt = null;
      state.pendingTrade = null;
      state.pendingExtraTurn = false;

      events.push({ type: 'PLAYER_BANKRUPT', playerId: debtor.id, creditorId: debt.creditorId });
      events.push({
        type: 'BANNER',
        title: `${debtor.name} BANGKRUT!`,
        subtitle:
          debt.creditorId === 'bank'
            ? 'Semua aset kembali ke Bank'
            : `Semua aset diserahkan ke ${getPlayerById(state, debt.creditorId)?.name ?? 'Kreditur'}`,
        tone: 'crimson',
      });
      pushLog(state, `${debtor.name} dinyatakan BANGKRUT!`, 'alert');

      const winCheck = getTeamGameWinner(state);
      if (winCheck.isGameOver) {
        state.phase = 'GAME_OVER';
        state.winnerId = winCheck.winnerId;
        state.winnerTeamId = winCheck.winnerTeamId;
        if (state.winnerId) {
          const winner = getPlayerById(state, state.winnerId)!;
          events.push({ type: 'GAME_WON', winnerId: winner.id });
          pushLog(
            state,
            winCheck.winnerTeamId
              ? `🏆 Tim ${winCheck.winnerTeamId} memenangkan Monopoli Nusantara!`
              : `🏆 ${winner.name} memenangkan Monopoli Nusantara!`,
            'info'
          );
        }
      } else {
        advanceToNextPlayer(state);
      }

      return { state, events };
    }

    case 'END_TURN': {
      if (state.phase !== 'TURN_END' || action.playerId !== current.id) {
        return { state: prevState, events: [], error: 'Belum bisa mengakhiri giliran.' };
      }
      advanceToNextPlayer(state);
      return { state, events };
    }
  }
}
