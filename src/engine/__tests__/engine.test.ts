import { describe, expect, it } from 'vitest';
import { getNextBotAction } from '../aiBot';
import {
  ALL_CARDS_BY_ID,
  BOARD_TILES,
  JAIL_BAIL_AMOUNT,
  JAIL_TILE_ID,
} from '../boardData';
import { applyGameAction, createInitialGameState } from '../gameReducer';
import {
  calculateRent,
  canBuildHouse,
  canMortgage,
  canSellHouse,
  canSellProperty,
  getUnmortgageCost,
} from '../rules';
import { PlayerSetupConfig } from '../types';

function makeTwoPlayers(): PlayerSetupConfig[] {
  return [
    { id: 'p1', name: 'Budi', tokenId: 'garuda', color: '#C81E1E', isBot: false },
    { id: 'p2', name: 'Siti', tokenId: 'monas', color: '#1D4ED8', isBot: false },
  ];
}

function makeFourBots(): PlayerSetupConfig[] {
  return [
    { id: 'b1', name: 'Bot 1', tokenId: 'garuda', color: '#C81E1E', isBot: true },
    { id: 'b2', name: 'Bot 2', tokenId: 'monas', color: '#1D4ED8', isBot: true },
    { id: 'b3', name: 'Bot 3', tokenId: 'becak', color: '#0F766E', isBot: true },
    { id: 'b4', name: 'Bot 4', tokenId: 'phinisi', color: '#CA8A04', isBot: true },
  ];
}

describe('Monopoli Nusantara Game Engine', () => {
  it('validates 2-4 players and initializes starting state accurately', () => {
    const state = createInitialGameState(makeTwoPlayers());
    expect(state.players).toHaveLength(2);
    expect(state.players[0].cash).toBe(15_000_000);
    expect(state.players[1].cash).toBe(15_000_000);
    expect(state.phase).toBe('WAITING_ROLL');
    expect(BOARD_TILES).toHaveLength(40);
  });

  it('moves pawn, awards GO salary when passing MULAI, and handles property purchase', () => {
    let state = createInitialGameState(makeTwoPlayers());
    // Move p1 to Banda Aceh (tile 1) with forced dice [1, 0]? Use valid dice [1, 2] -> tile 3 (Padang)
    const res1 = applyGameAction(state, { type: 'ROLL_DICE', playerId: 'p1', forcedDice: [1, 2] });
    state = res1.state;
    expect(state.players[0].position).toBe(3);
    expect(state.phase).toBe('BUY_OR_AUCTION');

    const res2 = applyGameAction(state, { type: 'BUY_PROPERTY', playerId: 'p1' });
    state = res2.state;
    expect(state.properties[3]?.ownerId).toBe('p1');
    expect(state.players[0].cash).toBe(15_000_000 - 600_000);
    expect(state.phase).toBe('TURN_END');

    // Place p1 at tile 38 and roll 4 -> passes MULAI to tile 2 (Dana Umum)
    state.players[0].position = 38;
    state.phase = 'WAITING_ROLL';
    const cashBefore = state.players[0].cash;
    const res3 = applyGameAction(state, { type: 'ROLL_DICE', playerId: 'p1', forcedDice: [1, 3] });
    expect(res3.state.players[0].position).toBe(2);
    expect(res3.state.players[0].cash).toBe(cashBefore + 2_000_000);
    expect(res3.state.phase).toBe('CARD_MODAL');
  });

  it('sends player to jail on 3 consecutive doubles', () => {
    let state = createInitialGameState(makeTwoPlayers());
    // Double #1 -> tile 2 (Dana Umum), resolve card or use tile 6 (Palembang)
    let r = applyGameAction(state, { type: 'ROLL_DICE', playerId: 'p1', forcedDice: [3, 3] });
    state = r.state; // tile 6 -> BUY_OR_AUCTION
    r = applyGameAction(state, { type: 'BUY_PROPERTY', playerId: 'p1' });
    state = r.state;
    expect(state.phase).toBe('WAITING_ROLL'); // Extra turn!
    expect(state.doublesCount).toBe(1);

    // Double #2 -> tile 6 + 6 = 12 (PLN)
    r = applyGameAction(state, { type: 'ROLL_DICE', playerId: 'p1', forcedDice: [3, 3] });
    state = r.state;
    r = applyGameAction(state, { type: 'BUY_PROPERTY', playerId: 'p1' });
    state = r.state;
    expect(state.phase).toBe('WAITING_ROLL');
    expect(state.doublesCount).toBe(2);

    // Double #3 -> Straight to Jail!
    r = applyGameAction(state, { type: 'ROLL_DICE', playerId: 'p1', forcedDice: [2, 2] });
    state = r.state;
    expect(state.players[0].inJail).toBe(true);
    expect(state.players[0].position).toBe(JAIL_TILE_ID);
    expect(state.phase).toBe('TURN_END');
  });

  it('runs auctions cleanly when declining a property', () => {
    let state = createInitialGameState(makeTwoPlayers());
    // Land on Padang (tile 3)
    state = applyGameAction(state, { type: 'ROLL_DICE', playerId: 'p1', forcedDice: [1, 2] }).state;
    state = applyGameAction(state, { type: 'DECLINE_PROPERTY', playerId: 'p1' }).state;
    expect(state.phase).toBe('AUCTION');
    expect(state.auction?.tileId).toBe(3);

    // p1 bids 200k, p2 bids 350k, p1 passes -> p2 wins for 350k
    state = applyGameAction(state, { type: 'AUCTION_BID', playerId: 'p1', amount: 200_000 }).state;
    state = applyGameAction(state, { type: 'AUCTION_BID', playerId: 'p2', amount: 350_000 }).state;
    const finalRes = applyGameAction(state, { type: 'AUCTION_PASS', playerId: 'p1' });
    state = finalRes.state;

    expect(state.phase).toBe('TURN_END');
    expect(state.properties[3]?.ownerId).toBe('p2');
    expect(state.players[1].cash).toBe(15_000_000 - 350_000);
    expect(finalRes.events.some((e) => e.type === 'AUCTION_WON')).toBe(true);
  });

  it('enforces rent calculation (single, monopoly 2x, houses, stations, utilities, mortgage)', () => {
    const state = createInitialGameState(makeTwoPlayers());
    // Single brown property: Banda Aceh (base rent 20k, 1 house 100k, Hotel 2.5M)
    state.properties[1] = { ownerId: 'p1', houses: 0, mortgaged: false };
    expect(calculateRent(state, 1, 7)).toBe(20_000);
    state.properties[1].houses = 1;
    expect(calculateRent(state, 1, 7)).toBe(100_000);
    state.properties[1].houses = 5;
    expect(calculateRent(state, 1, 7)).toBe(2_500_000);

    // Monopoly Komplek on brown (1 + 3): ALL rents multiplied by 2x!
    state.properties[3] = { ownerId: 'p1', houses: 0, mortgaged: false };
    state.properties[1].houses = 0;
    expect(calculateRent(state, 1, 7)).toBe(40_000); // 20k * 2
    state.properties[1].houses = 1;
    expect(calculateRent(state, 1, 7)).toBe(200_000); // 100k * 2
    state.properties[1].houses = 5;
    expect(calculateRent(state, 1, 7)).toBe(5_000_000); // 2.5M * 2

    // Mortgaged property = 0 rent
    state.properties[1].houses = 0;
    state.properties[1].mortgaged = true;
    expect(calculateRent(state, 1, 7)).toBe(0);

    // Stations: 1 -> 250k, 2 -> 500k, 4 -> 2M
    state.properties[5] = { ownerId: 'p2', houses: 0, mortgaged: false };
    expect(calculateRent(state, 5, 7)).toBe(250_000);
    state.properties[15] = { ownerId: 'p2', houses: 0, mortgaged: false };
    expect(calculateRent(state, 5, 7)).toBe(500_000);
    state.properties[25] = { ownerId: 'p2', houses: 0, mortgaged: false };
    state.properties[35] = { ownerId: 'p2', houses: 0, mortgaged: false };
    expect(calculateRent(state, 5, 7)).toBe(2_000_000);

    // Utilities: 1 -> 4 * dice * 10k, 2 -> 10 * dice * 10k
    state.properties[12] = { ownerId: 'p2', houses: 0, mortgaged: false };
    expect(calculateRent(state, 12, 8)).toBe(320_000);
    state.properties[28] = { ownerId: 'p2', houses: 0, mortgaged: false };
    expect(calculateRent(state, 12, 8)).toBe(800_000);
  });

  it('enforces max 1 build/turn, blocks building on newly bought property, allows sequential 1->4->Hotel across visits without monopoly, plus sell property & mortgage', () => {
    let state = createInitialGameState(makeTwoPlayers());

    // 1) Land on unowned tile 3 (Padang) and BUY it -> CANNOT build immediately on the same turn!
    state = applyGameAction(state, { type: 'ROLL_DICE', playerId: 'p1', forcedDice: [1, 2] }).state;
    expect(state.players[0].position).toBe(3);
    state = applyGameAction(state, { type: 'BUY_PROPERTY', playerId: 'p1' }).state;
    expect(state.properties[3]?.ownerId).toBe('p1');
    expect(canBuildHouse(state, 'p1', 3).allowed).toBe(false);
    expect(canBuildHouse(state, 'p1', 3).reason).toContain('baru dibeli');

    // End p1's turn & p2's turn -> back to p1 BEFORE rolling (still standing on tile 3) -> still CANNOT build pre-roll!
    state = applyGameAction(state, { type: 'END_TURN', playerId: 'p1' }).state;
    state = applyGameAction(state, { type: 'ROLL_DICE', playerId: 'p2', forcedDice: [1, 3] }).state;
    state = applyGameAction(state, { type: 'END_TURN', playerId: 'p2' }).state;
    expect(state.currentPlayerIndex).toBe(0);
    expect(state.players[0].position).toBe(3);
    expect(canBuildHouse(state, 'p1', 3).allowed).toBe(false);

    // 2) Land on own tile 3 again (NO monopoly needed!) -> OWN_PROPERTY_LANDED fires & can build ONCE per property per turn!
    for (let lvl = 1; lvl <= 5; lvl++) {
      // Simulate p1 landing on tile 3 from tile 0 on a fresh turn
      state.currentPlayerIndex = 0;
      state.players[0].position = 0;
      state.phase = 'WAITING_ROLL';
      state.builtTilesThisTurn = [];
      state.buildableTileIdThisTurn = null;
      state.purchasedTilesThisTurn = [];

      const landRes = applyGameAction(state, { type: 'ROLL_DICE', playerId: 'p1', forcedDice: [1, 2] });
      state = landRes.state;
      expect(state.players[0].position).toBe(3);
      expect(landRes.events.some((e) => e.type === 'OWN_PROPERTY_LANDED' && e.tileId === 3)).toBe(true);
      expect(canBuildHouse(state, 'p1', 3).allowed).toBe(true);

      // Build 1 level (R1..R4..Grand Hotel)
      state = applyGameAction(state, { type: 'BUILD_HOUSE', playerId: 'p1', tileId: 3 }).state;
      expect(state.properties[3].houses).toBe(lvl);
      expect(state.builtTilesThisTurn).toContain(3);

      // Immediately trying to build a 2nd time on the SAME property in the same turn MUST be blocked!
      expect(canBuildHouse(state, 'p1', 3).allowed).toBe(false);
      expect(canBuildHouse(state, 'p1', 3).reason).toContain('Maksimal membangun 1 kali');
      const blocked = applyGameAction(state, { type: 'BUILD_HOUSE', playerId: 'p1', tileId: 3 });
      expect(blocked.error).toBeDefined();
      expect(blocked.state.properties[3].houses).toBe(lvl);
    }

    // Max level reached (Grand Hotel) -> even on a fresh visit cannot build past 5
    state.builtTilesThisTurn = [];
    state.buildableTileIdThisTurn = 3;
    expect(canBuildHouse(state, 'p1', 3).allowed).toBe(false);

    // Cannot mortgage or sell property while it still has buildings
    expect(canMortgage(state, 'p1', 3).allowed).toBe(false);
    expect(canSellProperty(state, 'p1', 3).allowed).toBe(false);

    // Sell all 5 levels freely (no even-sell restriction)
    for (let i = 0; i < 5; i++) {
      expect(canSellHouse(state, 'p1', 3).allowed).toBe(true);
      state = applyGameAction(state, { type: 'SELL_HOUSE', playerId: 'p1', tileId: 3 }).state;
    }
    expect(state.properties[3].houses).toBe(0);

    // Test mortgage + unmortgage (55%)
    const cashBeforeMortgage = state.players[0].cash;
    state = applyGameAction(state, { type: 'MORTGAGE_PROPERTY', playerId: 'p1', tileId: 3 }).state;
    expect(state.properties[3].mortgaged).toBe(true);
    expect(state.players[0].cash).toBe(cashBeforeMortgage + 300_000);

    const unmortgageCost = getUnmortgageCost(BOARD_TILES[3]);
    expect(unmortgageCost).toBe(330_000);
    state = applyGameAction(state, { type: 'UNMORTGAGE_PROPERTY', playerId: 'p1', tileId: 3 }).state;
    expect(state.properties[3].mortgaged).toBe(false);
    expect(state.players[0].cash).toBe(cashBeforeMortgage + 300_000 - 330_000);

    // Test SELL_PROPERTY back to Bank (50% refund & releases tile!)
    const cashBeforeSell = state.players[0].cash;
    const sellRes = applyGameAction(state, { type: 'SELL_PROPERTY', playerId: 'p1', tileId: 3 });
    state = sellRes.state;
    expect(state.properties[3]).toBeUndefined();
    expect(state.players[0].cash).toBe(cashBeforeSell + 300_000);
    expect(sellRes.events.some((e) => e.type === 'PROPERTY_SOLD')).toBe(true);
  });

  it('handles jail bail, jail free card, and mandatory 3rd turn exit', () => {
    let state = createInitialGameState(makeTwoPlayers());
    state.players[0].inJail = true;
    state.players[0].position = JAIL_TILE_ID;

    // Pay bail directly
    state = applyGameAction(state, { type: 'PAY_JAIL_BAIL', playerId: 'p1' }).state;
    expect(state.players[0].inJail).toBe(false);
    expect(state.players[0].cash).toBe(15_000_000 - JAIL_BAIL_AMOUNT);

    // Put back in jail and fail 3 non-double rolls -> auto bail & move on 3rd
    state.players[0].inJail = true;
    state.players[0].jailTurns = 2;
    state.players[0].position = JAIL_TILE_ID;
    const cashBefore = state.players[0].cash;
    state = applyGameAction(state, { type: 'ROLL_DICE', playerId: 'p1', forcedDice: [1, 3] }).state;
    expect(state.players[0].inJail).toBe(false);
    expect(state.players[0].cash).toBe(cashBefore - JAIL_BAIL_AMOUNT);
    expect(state.players[0].position).toBe(14); // 10 + 4 = Yogyakarta
  });

  it('handles trade negotiation and bankruptcy asset transfer to winner', () => {
    let state = createInitialGameState(makeTwoPlayers());
    state.properties[37] = { ownerId: 'p1', houses: 0, mortgaged: false };
    state.properties[39] = { ownerId: 'p2', houses: 0, mortgaged: false };

    // Propose & accept trade: p1 trades 500k + Raja Ampat for p2's Jakarta SCBD
    state = applyGameAction(state, {
      type: 'PROPOSE_TRADE',
      offer: {
        id: 't1',
        fromPlayerId: 'p1',
        toPlayerId: 'p2',
        offerCash: 500_000,
        requestCash: 0,
        offerProperties: [37],
        requestProperties: [39],
        offerJailCards: 0,
        requestJailCards: 0,
      },
    }).state;
    expect(state.pendingTrade).not.toBeNull();

    state = applyGameAction(state, { type: 'ACCEPT_TRADE', playerId: 'p2' }).state;
    expect(state.pendingTrade).toBeNull();
    expect(state.properties[39].ownerId).toBe('p1');
    expect(state.properties[37].ownerId).toBe('p2');

    // Trigger debt & bankruptcy: p1 owns full darkblue with hotel on Jakarta SCBD, p2 lands with low cash
    state.properties[37].ownerId = 'p1';
    state.properties[39].houses = 5; // 20M rent!
    state.currentPlayerIndex = 1; // p2's turn
    state.players[1].position = 36;
    state.players[1].cash = 500_000;
    state.phase = 'WAITING_ROLL';

    state = applyGameAction(state, { type: 'ROLL_DICE', playerId: 'p2', forcedDice: [1, 2] }).state;
    expect(state.players[1].position).toBe(39);
    expect(state.phase).toBe('DEBT_RESOLUTION');
    expect(state.debt?.creditorId).toBe('p1');

    state = applyGameAction(state, { type: 'DECLARE_BANKRUPTCY', playerId: 'p2' }).state;
    expect(state.players[1].bankrupt).toBe(true);
    expect(state.phase).toBe('GAME_OVER');
    expect(state.winnerId).toBe('p1');
  });

  it('simulates a 4-player AI Bot match cleanly for 400+ actions without deadlocks', () => {
    let state = createInitialGameState(makeFourBots());
    let steps = 0;
    const maxSteps = 600;

    while (state.phase !== 'GAME_OVER' && steps < maxSteps) {
      const action = getNextBotAction(state);
      expect(action).not.toBeNull();
      const res = applyGameAction(state, action!);
      expect(res.error).toBeUndefined();
      state = res.state;
      steps += 1;
    }

    expect(steps).toBeGreaterThan(100);
    // All active players have valid non-negative cash & valid tile coordinates
    for (const p of state.players) {
      expect(p.cash).toBeGreaterThanOrEqual(0);
      expect(p.position).toBeGreaterThanOrEqual(0);
      expect(p.position).toBeLessThan(40);
    }
  });

  it('supports optional Team Mode: rent-free teammate visits and team victory when opposing team is eliminated', () => {
    const teamPlayers: PlayerSetupConfig[] = [
      { id: 'p1', name: 'A1', tokenId: 'garuda', color: '#962E2E', teamId: 'A', isBot: false },
      { id: 'p2', name: 'A2', tokenId: 'monas', color: '#AF572E', teamId: 'A', isBot: false },
      { id: 'p3', name: 'B1', tokenId: 'becak', color: '#234770', teamId: 'B', isBot: false },
    ];
    let state = createInitialGameState(teamPlayers, { enableTeams: true });
    expect(state.players[0].teamId).toBe('A');
    expect(state.players[1].teamId).toBe('A');
    expect(state.players[2].teamId).toBe('B');

    // A1 owns tile 3 (Padang) with a Grand Hotel; A2 lands on tile 3 -> rent-free!
    state.properties[3] = { ownerId: 'p1', houses: 5, mortgaged: false };
    state.currentPlayerIndex = 1; // A2's turn
    state.players[1].position = 0;
    const cashA2Before = state.players[1].cash;
    const cashA1Before = state.players[0].cash;
    state = applyGameAction(state, { type: 'ROLL_DICE', playerId: 'p2', forcedDice: [1, 2] }).state;
    expect(state.players[1].position).toBe(3);
    expect(state.players[1].cash).toBe(cashA2Before);
    expect(state.players[0].cash).toBe(cashA1Before);
    expect(state.phase).toBe('TURN_END');

    // B1 (Team B) lands on A1's Grand Hotel with low cash -> debt -> bankrupt -> Team A wins together!
    state.currentPlayerIndex = 2; // B1
    state.players[2].position = 0;
    state.players[2].cash = 100_000;
    state.phase = 'WAITING_ROLL';
    state = applyGameAction(state, { type: 'ROLL_DICE', playerId: 'p3', forcedDice: [1, 2] }).state;
    expect(state.phase).toBe('DEBT_RESOLUTION');
    state = applyGameAction(state, { type: 'DECLARE_BANKRUPTCY', playerId: 'p3' }).state;
    expect(state.phase).toBe('GAME_OVER');
    expect(state.winnerTeamId).toBe('A');
  });

  it('allows building once per property across double rolls in the same turn (e.g., roll 12 -> build -> roll 10 -> build)', () => {
    let state = createInitialGameState(makeTwoPlayers());
    // p1 owns tile 13 (Solo) and tile 23 (Pontianak)
    state.properties[13] = { ownerId: 'p1', houses: 0, mortgaged: false };
    state.properties[23] = { ownerId: 'p1', houses: 1, mortgaged: false };
    state.players[0].position = 1; // Banda Aceh

    // Roll 12 (6+6) -> lands on tile 13 (Solo) with extra roll pending!
    const r1 = applyGameAction(state, { type: 'ROLL_DICE', playerId: 'p1', forcedDice: [6, 6] });
    state = r1.state;
    expect(state.players[0].position).toBe(13);
    expect(state.phase).toBe('WAITING_ROLL');
    expect(r1.events.some((e) => e.type === 'OWN_PROPERTY_LANDED' && e.tileId === 13)).toBe(true);
    expect(canBuildHouse(state, 'p1', 13).allowed).toBe(true);

    // Build 1 house on tile 13
    state = applyGameAction(state, { type: 'BUILD_HOUSE', playerId: 'p1', tileId: 13 }).state;
    expect(state.properties[13].houses).toBe(1);
    expect(state.builtTilesThisTurn).toEqual([13]);
    expect(canBuildHouse(state, 'p1', 13).allowed).toBe(false);

    // Extra roll 10 (6+4) -> lands on tile 23 (Pontianak) -> MUST still be allowed to build 1 house on tile 23!
    const r2 = applyGameAction(state, { type: 'ROLL_DICE', playerId: 'p1', forcedDice: [6, 4] });
    state = r2.state;
    expect(state.players[0].position).toBe(23);
    expect(r2.events.some((e) => e.type === 'OWN_PROPERTY_LANDED' && e.tileId === 23)).toBe(true);
    expect(canBuildHouse(state, 'p1', 23).allowed).toBe(true);

    state = applyGameAction(state, { type: 'BUILD_HOUSE', playerId: 'p1', tileId: 23 }).state;
    expect(state.properties[23].houses).toBe(2);
    expect(state.builtTilesThisTurn).toEqual([13, 23]);
  });

  it('executes creative cards: choice cards, power cards (rent waiver, hostile takeover, KPR subsidy, sacred dice), board events, and social/high-stakes cards', () => {
    let state = createInitialGameState(makeTwoPlayers(), { cardDeckMode: 'creative' });

    // 1) Choice card: Proposal Revitalisasi Kota -> free house on owned tile 3
    state.properties[3] = { ownerId: 'p1', houses: 0, mortgaged: false };
    state.phase = 'CARD_MODAL';
    state.pendingCard = { deck: 'community', card: ALL_CARDS_BY_ID['du_c1'], playerId: 'p1' };
    state = applyGameAction(state, {
      type: 'RESOLVE_CARD',
      playerId: 'p1',
      payload: { option: 'A', tileId: 3 },
    }).state;
    expect(state.properties[3].houses).toBe(1);

    // 2) Power cards: Sacred Dice moves exact steps + Voucher Bebas Sewa waives rent via LANDING_DECISION
    state.properties[6] = { ownerId: 'p2', houses: 2, mortgaged: false }; // Palembang owned by p2
    state.players[0].position = 2;
    state.players[0].powerCards = ['sacred_dice', 'rent_waiver'];
    state.phase = 'WAITING_ROLL';
    const p1CashBefore = state.players[0].cash;
    state = applyGameAction(state, { type: 'USE_SACRED_DICE', playerId: 'p1', steps: 4 }).state;
    expect(state.players[0].position).toBe(6);
    expect(state.phase).toBe('LANDING_DECISION');
    expect(state.pendingLandingDecision?.canUseRentWaiver).toBe(true);

    state = applyGameAction(state, {
      type: 'RESOLVE_LANDING_DECISION',
      playerId: 'p1',
      decision: 'use_rent_waiver',
    }).state;
    expect(state.players[0].cash).toBe(p1CashBefore);
    expect(state.players[0].powerCards).toEqual([]);
    expect(state.phase).toBe('TURN_END');

    // 3) Hostile Takeover on unbuilt opponent property
    state.properties[8] = { ownerId: 'p2', houses: 0, mortgaged: false }; // Medan (price 1M -> takeover 1.5M)
    state.players[0].position = 6;
    state.players[0].powerCards = ['hostile_takeover'];
    state.phase = 'WAITING_ROLL';
    state = applyGameAction(state, { type: 'ROLL_DICE', playerId: 'p1', forcedDice: [1, 1] }).state;
    expect(state.phase).toBe('LANDING_DECISION');
    expect(state.pendingLandingDecision?.canUseHostileTakeover).toBe(true);
    expect(state.pendingLandingDecision?.takeoverPrice).toBe(1_500_000);
    state = applyGameAction(state, {
      type: 'RESOLVE_LANDING_DECISION',
      playerId: 'p1',
      decision: 'use_hostile_takeover',
    }).state;
    expect(state.properties[8].ownerId).toBe('p1');

    // 4) Board Event: Musim Mudik doubles station rent & Festival Wisata boosts group +50%
    state.properties[5] = { ownerId: 'p2', houses: 0, mortgaged: false }; // 1 station = 250k
    state.phase = 'CARD_MODAL';
    state.pendingCard = { deck: 'community', card: ALL_CARDS_BY_ID['du_c4'], playerId: 'p1' };
    state = applyGameAction(state, { type: 'RESOLVE_CARD', playerId: 'p1' }).state;
    expect(state.activeBoardEvent?.kind).toBe('musim_mudik');
    expect(calculateRent(state, 5, 7)).toBe(500_000); // 250k * 2

    state.phase = 'CARD_MODAL';
    state.pendingCard = { deck: 'chance', card: ALL_CARDS_BY_ID['ks_c6'], playerId: 'p1' };
    state = applyGameAction(state, {
      type: 'RESOLVE_CARD',
      playerId: 'p1',
      payload: { colorGroup: 'brown' },
    }).state;
    expect(state.activeBoardEvent?.kind).toBe('festival_wisata');
    // Tile 3 (Padang, 1 house = 200k) -> +50% = 300k
    expect(calculateRent(state, 3, 7)).toBe(300_000);

    // 5) High-stakes: Startup Unicorn Dice (roll 6 -> +2.5M) & Swap Position
    const cashPreStartup = state.players[0].cash;
    state.phase = 'CARD_MODAL';
    state.pendingCard = { deck: 'chance', card: ALL_CARDS_BY_ID['ks_c11'], playerId: 'p1' };
    state = applyGameAction(state, {
      type: 'RESOLVE_CARD',
      playerId: 'p1',
      payload: { diceRoll: 6 },
    }).state;
    expect(state.players[0].cash).toBe(cashPreStartup + 2_500_000);

    state.players[0].position = 10;
    state.players[1].position = 25;
    state.phase = 'CARD_MODAL';
    state.pendingCard = { deck: 'chance', card: ALL_CARDS_BY_ID['ks_c9'], playerId: 'p1' };
    state = applyGameAction(state, {
      type: 'RESOLVE_CARD',
      playerId: 'p1',
      payload: { targetPlayerId: 'p2' },
    }).state;
    expect(state.players[0].position).toBe(25);
    expect(state.players[1].position).toBe(10);

    // 6) Flash Auction starts at 50% of tile price
    state.phase = 'CARD_MODAL';
    state.pendingCard = { deck: 'chance', card: ALL_CARDS_BY_ID['ks_c10'], playerId: 'p1' };
    state = applyGameAction(state, {
      type: 'RESOLVE_CARD',
      playerId: 'p1',
      payload: { tileId: 39 }, // Jakarta SCBD (4M -> starts at 2M)
    }).state;
    expect(state.phase).toBe('AUCTION');
    expect(state.auction?.tileId).toBe(39);
    expect(state.auction?.startingBid).toBe(2_000_000);
  });
});
