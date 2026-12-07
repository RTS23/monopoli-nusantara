export type ColorGroup =
  | 'brown'
  | 'lightblue'
  | 'pink'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'darkblue';

export type TileKind =
  | 'go'
  | 'property'
  | 'community'
  | 'chance'
  | 'tax'
  | 'station'
  | 'utility'
  | 'jail'
  | 'free_parking'
  | 'go_to_jail';

export type TokenId =
  | 'garuda'
  | 'monas'
  | 'becak'
  | 'phinisi'
  | 'keris'
  | 'angklung'
  | 'bajaj'
  | 'komodo';

export interface TokenDefinition {
  id: TokenId;
  name: string;
  emoji: string;
  subtitle: string;
}

export interface TileData {
  id: number; // 0..39
  name: string;
  shortName: string;
  kind: TileKind;
  province?: string;
  landmark?: string;
  group?: ColorGroup;
  price?: number;
  rents?: [number, number, number, number, number, number]; // base, 1h, 2h, 3h, 4h, hotel
  houseCost?: number;
  mortgageValue?: number;
  taxAmount?: number;
}

export interface PropertyState {
  ownerId: string;
  houses: number; // 0..4 = houses, 5 = hotel
  mortgaged: boolean;
}

export type CardDeckType = 'community' | 'chance';

export type CardEffect =
  | { type: 'gain'; amount: number }
  | { type: 'pay'; amount: number }
  | { type: 'pay_each_player'; amount: number }
  | { type: 'collect_from_each_player'; amount: number }
  | { type: 'move_to'; tileId: number; collectGo: boolean }
  | { type: 'move_relative'; steps: number }
  | { type: 'move_nearest'; targetKind: 'station' | 'utility'; multiplier?: number }
  | { type: 'repairs'; perHouse: number; perHotel: number }
  | { type: 'go_to_jail' }
  | { type: 'jail_free' };

export interface GameCard {
  id: string;
  deck: CardDeckType;
  title: string;
  description: string;
  effect: CardEffect;
}

export interface PlayerStats {
  rentCollected: number;
  rentPaid: number;
  propertiesBought: number;
  turnsPlayed: number;
  doublesRolled: number;
  housesBuilt: number;
}

export type TeamId = 'A' | 'B';

export interface PlayerState {
  id: string;
  name: string;
  tokenId: TokenId;
  color: string;
  teamId?: TeamId;
  isBot: boolean;
  peerId?: string;
  cash: number;
  position: number; // 0..39
  inJail: boolean;
  jailTurns: number; // 0..3
  jailFreeCards: CardDeckType[];
  bankrupt: boolean;
  bankruptOrder?: number;
  stats: PlayerStats;
}

export type GamePhase =
  | 'WAITING_ROLL'
  | 'BUY_OR_AUCTION'
  | 'AUCTION'
  | 'CARD_MODAL'
  | 'DEBT_RESOLUTION'
  | 'TURN_END'
  | 'GAME_OVER';

export interface AuctionState {
  tileId: number;
  currentBid: number;
  highestBidderId: string | null;
  activeBidderIds: string[];
  currentBidderIndex: number;
  minIncrement: number;
  bidHistory: Array<{ playerId: string; amount: number; passed?: boolean }>;
}

export interface TradeOffer {
  id: string;
  fromPlayerId: string;
  toPlayerId: string;
  offerCash: number;
  requestCash: number;
  offerProperties: number[];
  requestProperties: number[];
  offerJailCards: number;
  requestJailCards: number;
}

export interface DebtState {
  debtorId: string;
  creditorId: string | 'bank';
  amount: number;
  reason: string;
  /** If true, after paying debt from 3rd jail attempt, player still moves using lastDice */
  moveAfterJailBail?: boolean;
  /** Phase to return to once debt is settled */
  resumeExtraTurn: boolean;
}

export interface PendingCardState {
  deck: CardDeckType;
  card: GameCard;
  playerId: string;
}

export interface GameSettings {
  startingCash: number;
  goSalary: number;
  freeParkingJackpot: boolean;
  enableAuctions: boolean;
  enableTeams?: boolean;
  maxHousesBank: number;
  maxHotelsBank: number;
}

export interface LogEntry {
  id: string;
  turn: number;
  text: string;
  type: 'info' | 'money' | 'property' | 'card' | 'jail' | 'auction' | 'trade' | 'alert';
  timestamp: number;
}

export interface GameState {
  id: string;
  turnNumber: number;
  players: PlayerState[];
  currentPlayerIndex: number;
  phase: GamePhase;
  properties: Record<number, PropertyState>;
  lastDice: [number, number] | null;
  doublesCount: number;
  pendingExtraTurn: boolean;
  /** Whether the active player has already built a house/hotel during this turn (max 1 per turn). */
  hasBuiltThisTurn: boolean;
  /** Own property tile landed on during this turn that is eligible for building. */
  buildableTileIdThisTurn: number | null;
  /** Property tiles newly acquired during this turn (cannot be built on immediately). */
  purchasedTilesThisTurn: number[];
  specialRentMultiplier: number | null; // e.g., 2x station or 10x utility from Chance card
  chanceDeck: string[];
  communityDeck: string[];
  pendingCard: PendingCardState | null;
  auction: AuctionState | null;
  pendingTrade: TradeOffer | null;
  debt: DebtState | null;
  freeParkingPool: number;
  winnerId: string | null;
  winnerTeamId?: TeamId | null;
  settings: GameSettings;
  logs: LogEntry[];
}

export interface PlayerSetupConfig {
  id: string;
  name: string;
  tokenId: TokenId;
  color: string;
  teamId?: TeamId;
  isBot: boolean;
  peerId?: string;
}

export type GameAction =
  | { type: 'ROLL_DICE'; playerId: string; forcedDice?: [number, number] }
  | { type: 'PAY_JAIL_BAIL'; playerId: string }
  | { type: 'USE_JAIL_FREE_CARD'; playerId: string }
  | { type: 'BUY_PROPERTY'; playerId: string }
  | { type: 'DECLINE_PROPERTY'; playerId: string }
  | { type: 'AUCTION_BID'; playerId: string; amount: number }
  | { type: 'AUCTION_PASS'; playerId: string }
  | { type: 'RESOLVE_CARD'; playerId: string }
  | { type: 'BUILD_HOUSE'; playerId: string; tileId: number }
  | { type: 'SELL_HOUSE'; playerId: string; tileId: number }
  | { type: 'SELL_PROPERTY'; playerId: string; tileId: number }
  | { type: 'MORTGAGE_PROPERTY'; playerId: string; tileId: number }
  | { type: 'UNMORTGAGE_PROPERTY'; playerId: string; tileId: number }
  | { type: 'PROPOSE_TRADE'; offer: TradeOffer }
  | { type: 'ACCEPT_TRADE'; playerId: string }
  | { type: 'REJECT_TRADE'; playerId: string }
  | { type: 'CANCEL_TRADE'; playerId: string }
  | { type: 'PAY_DEBT'; playerId: string }
  | { type: 'DECLARE_BANKRUPTCY'; playerId: string }
  | { type: 'END_TURN'; playerId: string }
  | { type: 'CONVERT_TO_BOT'; playerId: string };

export type GameEvent =
  | { type: 'DICE_ROLLED'; playerId: string; dice: [number, number]; isDouble: boolean }
  | {
      type: 'PAWN_MOVED';
      playerId: string;
      from: number;
      to: number;
      path: number[];
      passedGo: boolean;
      instant?: boolean;
    }
  | {
      type: 'CASH_CHANGE';
      playerId: string;
      delta: number;
      reason: string;
      counterpartyId?: string | 'bank';
    }
  | { type: 'PROPERTY_BOUGHT'; playerId: string; tileId: number; price: number }
  | { type: 'PROPERTY_SOLD'; playerId: string; tileId: number; price: number }
  | { type: 'OWN_PROPERTY_LANDED'; playerId: string; tileId: number }
  | { type: 'CARD_DRAWN'; playerId: string; deck: CardDeckType; card: GameCard }
  | { type: 'HOUSE_BUILT'; playerId: string; tileId: number; newLevel: number }
  | { type: 'HOUSE_SOLD'; playerId: string; tileId: number; newLevel: number }
  | { type: 'PROPERTY_MORTGAGED'; playerId: string; tileId: number; mortgaged: boolean }
  | { type: 'SENT_TO_JAIL'; playerId: string; reason: string }
  | { type: 'FREED_FROM_JAIL'; playerId: string; method: 'double' | 'bail' | 'card' }
  | { type: 'AUCTION_STARTED'; tileId: number }
  | { type: 'AUCTION_BID_PLACED'; playerId: string; amount: number; tileId: number }
  | { type: 'AUCTION_WON'; playerId: string; amount: number; tileId: number }
  | { type: 'AUCTION_NO_WINNER'; tileId: number }
  | { type: 'TRADE_PROPOSED'; offer: TradeOffer }
  | { type: 'TRADE_COMPLETED'; offer: TradeOffer }
  | { type: 'TRADE_REJECTED'; fromPlayerId: string; toPlayerId: string }
  | { type: 'PLAYER_BANKRUPT'; playerId: string; creditorId: string | 'bank' }
  | { type: 'GAME_WON'; winnerId: string }
  | { type: 'BANNER'; title: string; subtitle?: string; tone: 'gold' | 'emerald' | 'crimson' | 'sky' };

export interface ActionResult {
  state: GameState;
  events: GameEvent[];
  error?: string;
}
