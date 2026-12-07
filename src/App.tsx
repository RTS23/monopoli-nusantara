import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import {
  AnimationOverlay,
  BannerNotice,
  BuildShowcaseEffect,
  CashTransferEffect,
  FloatingCashItem,
  PropertyBuyShowcaseEffect,
  SellShowcaseEffect,
  StampEffect,
  TradeShowcaseEffect,
} from './components/AnimationOverlay';
import { GameHUD, PlayerCashPulse } from './components/GameHUD';
import { LobbyScreen } from './components/LobbyScreen';
import { AuctionModal } from './components/Modals/AuctionModal';
import { BuildPopoutModal } from './components/Modals/BuildPopoutModal';
import { CardFlipModal } from './components/Modals/CardFlipModal';
import { DebtModal } from './components/Modals/DebtModal';
import { LandingDecisionModal } from './components/Modals/LandingDecisionModal';
import { PropertyManagerModal } from './components/Modals/PropertyManagerModal';
import { PropertyModal } from './components/Modals/PropertyModal';
import { RulesModal } from './components/Modals/RulesModal';
import { TradeModal } from './components/Modals/TradeModal';
import { VictoryModal } from './components/Modals/VictoryModal';
import { CameraMode, SceneEffect, ThreeBoardCanvas } from './components/ThreeBoardCanvas';
import { getNextBotAction } from './engine/aiBot';
import { BOARD_TILES, COLOR_GROUP_META, PLAYER_COLORS, TOKENS } from './engine/boardData';
import { applyGameAction, createInitialGameState } from './engine/gameReducer';
import { calculateRent } from './engine/rules';
import {
  GameAction,
  GameEvent,
  GameSettings,
  GameState,
  PlayerSetupConfig,
  TeamId,
} from './engine/types';
import { NetMessage, OnlineLobbyState, P2PManager } from './net/p2pManager';
import { formatRupiahShort, generateRoomCode } from './utils/format';
import { clearLocalGame, loadLocalGame, saveLocalGame } from './utils/storage';

const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

function getInitialRoomParam(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const params = new URLSearchParams(window.location.search);
  const code = params.get('room');
  return code ? code.trim().toUpperCase() : undefined;
}

export default function App() {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [hasSavedGame, setHasSavedGame] = useState<boolean>(() => Boolean(loadLocalGame()));
  const [mode, setMode] = useState<'local' | 'online'>('local');
  const [cameraMode, setCameraMode] = useState<CameraMode>('iso');
  const [fastMode, setFastMode] = useState(false);
  const fastModeRef = useRef(false);
  useEffect(() => {
    fastModeRef.current = fastMode;
  }, [fastMode]);
  const [hoveredTile, setHoveredTile] = useState<{ tileId: number; x: number; y: number } | null>(
    null
  );

  // Online P2P state
  const p2pRef = useRef<P2PManager | null>(null);
  const [onlineLobby, setOnlineLobby] = useState<OnlineLobbyState | null>(null);
  const [onlineStatus, setOnlineStatus] = useState('');
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [isOnlineHost, setIsOnlineHost] = useState(false);
  const [myPeerId, setMyPeerId] = useState('');
  const initialRoomCode = useMemo(() => getInitialRoomParam(), []);

  // Latest state refs for callbacks (prevents stale closures in P2P WebRTC handlers)
  const gameStateRef = useRef<GameState | null>(null);
  const onlineLobbyRef = useRef<OnlineLobbyState | null>(null);
  const modeRef = useRef<'local' | 'online'>(mode);
  const isOnlineHostRef = useRef<boolean>(isOnlineHost);
  const myPeerIdRef = useRef<string>(myPeerId);
  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);
  useEffect(() => {
    onlineLobbyRef.current = onlineLobby;
  }, [onlineLobby]);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);
  useEffect(() => {
    isOnlineHostRef.current = isOnlineHost;
  }, [isOnlineHost]);
  useEffect(() => {
    myPeerIdRef.current = myPeerId;
  }, [myPeerId]);

  // 3D Animation states
  const [displayPositions, setDisplayPositions] = useState<Record<string, number>>({});
  const [displayCash, setDisplayCash] = useState<Record<string, number>>({});
  const [highlightedTileId, setHighlightedTileId] = useState<number | null>(null);
  const [diceRollKey, setDiceRollKey] = useState(0);
  const [sceneFx, setSceneFx] = useState<SceneEffect | null>(null);
  const [isAnimating, setIsAnimating] = useState(false);
  const animRunIdRef = useRef(0);

  // Visual overlays
  const [cashEffects, setCashEffects] = useState<FloatingCashItem[]>([]);
  const [cashTransfers, setCashTransfers] = useState<CashTransferEffect[]>([]);
  const [playerCashPulses, setPlayerCashPulses] = useState<Record<string, PlayerCashPulse>>({});
  const [banner, setBanner] = useState<BannerNotice | null>(null);
  const [stamp, setStamp] = useState<StampEffect | null>(null);
  const [jailSlam, setJailSlam] = useState<{ id: string; playerName: string; reason: string } | null>(
    null
  );
  const [propertyBuyShowcase, setPropertyBuyShowcase] =
    useState<PropertyBuyShowcaseEffect | null>(null);
  const [recentDeedOwnerId, setRecentDeedOwnerId] = useState<string | null>(null);
  const [buildShowcase, setBuildShowcase] = useState<BuildShowcaseEffect | null>(null);
  const [tradeShowcase, setTradeShowcase] = useState<TradeShowcaseEffect | null>(null);
  const [sellShowcase, setSellShowcase] = useState<SellShowcaseEffect | null>(null);

  // UI Modals & Audio
  const [inspectedTileId, setInspectedTileId] = useState<number | null>(null);
  const [buildPopoutTileId, setBuildPopoutTileId] = useState<number | null>(null);
  const [assetPortfolioPlayerId, setAssetPortfolioPlayerId] = useState<string | null>(null);
  const [showTradeModal, setShowTradeModal] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());

  const showTempPropertyBuyShowcase = useCallback(
    (item: Omit<PropertyBuyShowcaseEffect, 'id'>) => {
      const id = `pb_${Date.now()}_${Math.random()}`;
      setPropertyBuyShowcase({ id, ...item });
      const duration = fastModeRef.current ? 1120 : 1720;
      window.setTimeout(() => {
        setPropertyBuyShowcase((prev) => (prev?.id === id ? null : prev));
      }, duration);
    },
    []
  );

  const handlePropertyDeedArrived = useCallback((playerId: string) => {
    soundEngine.playTileSelect();
    setRecentDeedOwnerId(playerId);
    window.setTimeout(() => {
      setRecentDeedOwnerId((prev) => (prev === playerId ? null : prev));
    }, 950);
  }, []);

  const showTempBuildShowcase = useCallback((item: Omit<BuildShowcaseEffect, 'id'>) => {
    const id = `bs_${Date.now()}_${Math.random()}`;
    setBuildShowcase({ id, ...item });
    window.setTimeout(() => {
      setBuildShowcase((prev) => (prev?.id === id ? null : prev));
    }, 1650);
  }, []);

  const showTempTradeShowcase = useCallback((item: Omit<TradeShowcaseEffect, 'id'>) => {
    const id = `ts_${Date.now()}_${Math.random()}`;
    setTradeShowcase({ id, ...item });
    window.setTimeout(() => {
      setTradeShowcase((prev) => (prev?.id === id ? null : prev));
    }, 2000);
  }, []);

  const showTempSellShowcase = useCallback((item: Omit<SellShowcaseEffect, 'id'>) => {
    const id = `ss_${Date.now()}_${Math.random()}`;
    setSellShowcase({ id, ...item });
    window.setTimeout(() => {
      setSellShowcase((prev) => (prev?.id === id ? null : prev));
    }, 1600);
  }, []);

  const showTempBanner = useCallback(
    (title: string, subtitle: string | undefined, tone: BannerNotice['tone']) => {
      const id = `bn_${Date.now()}_${Math.random()}`;
      setBanner({ id, title, subtitle, tone });
      window.setTimeout(() => {
        setBanner((prev) => (prev?.id === id ? null : prev));
      }, 2600);
    },
    []
  );

  const showTempStamp = useCallback(
    (label: string, subtitle: string | undefined, color: StampEffect['color']) => {
      const id = `st_${Date.now()}_${Math.random()}`;
      setStamp({ id, label, subtitle, color });
      window.setTimeout(() => {
        setStamp((prev) => (prev?.id === id ? null : prev));
      }, 1250);
    },
    []
  );

  const pushCashEffect = useCallback((playerName: string, delta: number, reason: string) => {
    const id = `cf_${Date.now()}_${Math.random()}`;
    setCashEffects((prev) => [...prev.slice(-3), { id, playerName, delta, reason }]);
    window.setTimeout(() => {
      setCashEffects((prev) => prev.filter((item) => item.id !== id));
    }, 2400);
  }, []);

  const pushPlayerCashPulse = useCallback((playerId: string, delta: number, reason: string) => {
    const id = `cp_${Date.now()}_${Math.random()}`;
    setPlayerCashPulses((prev) => ({ ...prev, [playerId]: { id, delta, reason } }));
    window.setTimeout(() => {
      setPlayerCashPulses((prev) => {
        if (prev[playerId]?.id !== id) return prev;
        const next = { ...prev };
        delete next[playerId];
        return next;
      });
    }, 1550);
  }, []);

  const pushCashTransfer = useCallback(
    (from: string, to: string, amount: number, reason: string) => {
      const id = `ct_${Date.now()}_${Math.random()}`;
      setCashTransfers((prev) => [...prev.slice(-4), { id, from, to, amount, reason }]);
      const duration = fastModeRef.current ? 780 : 1150;
      window.setTimeout(() => {
        setCashTransfers((prev) => prev.filter((item) => item.id !== id));
      }, duration);
    },
    []
  );

  const syncDisplayPositionsFromState = useCallback((st: GameState) => {
    const map: Record<string, number> = {};
    for (const p of st.players) {
      map[p.id] = p.position;
    }
    setDisplayPositions(map);
  }, []);

  const syncDisplayCashFromState = useCallback((st: GameState) => {
    const map: Record<string, number> = {};
    for (const p of st.players) {
      map[p.id] = p.cash;
    }
    setDisplayCash(map);
  }, []);

  const playEventsSequentially = useCallback(
    async (nextState: GameState, events: GameEvent[]) => {
      const runId = ++animRunIdRef.current;
      const stale = () => animRunIdRef.current !== runId;

      if (events.length === 0) {
        syncDisplayPositionsFromState(nextState);
        syncDisplayCashFromState(nextState);
        return;
      }

      setIsAnimating(true);

      const getName = (pid: string) =>
        nextState.players.find((p) => p.id === pid)?.name ?? 'Pemain';

      try {
        for (const ev of events) {
          if (stale()) return;

          switch (ev.type) {
            case 'DICE_ROLLED': {
              soundEngine.playDiceRoll();
              setDiceRollKey((k) => k + 1);
              await sleep(fastModeRef.current ? 440 : 780);
              if (stale()) return;
              break;
            }

            case 'PAWN_MOVED': {
              if (ev.instant) {
                setDisplayPositions((prev) => ({ ...prev, [ev.playerId]: ev.to }));
                setHighlightedTileId(ev.to);
                await sleep(fastModeRef.current ? 200 : 340);
              } else {
                const stepMs = fastModeRef.current ? 85 : 165;
                for (let i = 0; i < ev.path.length; i++) {
                  if (stale()) return;
                  const stepTile = ev.path[i];
                  setDisplayPositions((prev) => ({ ...prev, [ev.playerId]: stepTile }));
                  setHighlightedTileId(stepTile);
                  soundEngine.playPawnHop(i);
                  await sleep(stepMs);
                }
                await sleep(fastModeRef.current ? 75 : 140);
              }
              break;
            }

            case 'CASH_CHANGE': {
              const absAmt = Math.abs(ev.delta);
              if (ev.delta >= 0) soundEngine.playCashGain();
              else soundEngine.playCashPay();

              setDisplayCash((prev) => {
                const fallbackPrev =
                  (nextState.players.find((p) => p.id === ev.playerId)?.cash ?? 0) - ev.delta;
                const base = prev[ev.playerId] ?? fallbackPrev;
                return { ...prev, [ev.playerId]: Math.max(0, base + ev.delta) };
              });

              pushPlayerCashPulse(ev.playerId, ev.delta, ev.reason);

              if (absAmt > 0) {
                const cp = ev.counterpartyId ?? 'bank';
                if (ev.delta < 0) {
                  pushCashTransfer(ev.playerId, cp, absAmt, ev.reason);
                  setSceneFx({
                    id: `fx_cash_${Date.now()}_${Math.random()}`,
                    type: 'CASH_TRANSFER',
                    fromPlayerId: ev.playerId,
                    toPlayerId: cp,
                    amount: absAmt,
                  });
                } else if (cp === 'bank') {
                  pushCashTransfer('bank', ev.playerId, absAmt, ev.reason);
                  setSceneFx({
                    id: `fx_cash_${Date.now()}_${Math.random()}`,
                    type: 'CASH_TRANSFER',
                    fromPlayerId: 'bank',
                    toPlayerId: ev.playerId,
                    amount: absAmt,
                  });
                }
              }

              pushCashEffect(getName(ev.playerId), ev.delta, ev.reason);
              await sleep(fastModeRef.current ? 190 : 310);
              break;
            }

            case 'PROPERTY_BOUGHT': {
              const tile = BOARD_TILES[ev.tileId];
              const buyer = nextState.players.find((p) => p.id === ev.playerId);
              const groupMeta = tile.group ? COLOR_GROUP_META[tile.group] : null;
              const headerHex = groupMeta
                ? groupMeta.hex
                : tile.kind === 'station'
                  ? '#3B332B'
                  : '#4C6B7C';
              const headerTextHex = groupMeta ? groupMeta.textHex : '#FAF7F1';
              const ownerColor = buyer?.color ?? '#962E2E';

              soundEngine.playPropertyBuy();
              setSceneFx({
                id: `fx_buy_${Date.now()}_${Math.random()}`,
                type: 'BUY_PROPERTY',
                tileId: ev.tileId,
                headerColor: headerHex,
                ownerColor,
              });
              showTempPropertyBuyShowcase({
                tileId: tile.id,
                tileName: tile.name,
                tileKind:
                  tile.kind === 'station'
                    ? 'station'
                    : tile.kind === 'utility'
                      ? 'utility'
                      : 'property',
                province: tile.province,
                headerHex,
                headerTextHex,
                price: ev.price,
                playerId: ev.playerId,
                playerName: buyer?.name ?? 'Pemain',
                playerColor: ownerColor,
                tokenId: buyer?.tokenId ?? 'garuda',
                source: 'buy',
              });
              await sleep(fastModeRef.current ? 520 : 860);
              break;
            }

            case 'CARD_DRAWN': {
              soundEngine.playCardFlip();
              await sleep(180);
              break;
            }

            case 'HOUSE_BUILT': {
              const tile = BOARD_TILES[ev.tileId];
              const colorHex = tile.group ? COLOR_GROUP_META[tile.group].hex : '#1F3A2E';
              const newRent = calculateRent(nextState, ev.tileId, 7);
              soundEngine.playBuild();
              setSceneFx({
                id: `fx_b_${Date.now()}_${Math.random()}`,
                type: 'BUILD',
                tileId: ev.tileId,
                isHotel: ev.newLevel === 5,
              });
              showTempBuildShowcase({
                tileName: tile.name,
                playerName: getName(ev.playerId),
                newLevel: ev.newLevel,
                newRent,
                colorHex,
              });
              setBuildPopoutTileId((prev) => (prev === ev.tileId ? null : prev));
              await sleep(fastModeRef.current ? 320 : 540);
              break;
            }

            case 'HOUSE_SOLD': {
              const tile = BOARD_TILES[ev.tileId];
              const refund = Math.floor((tile.houseCost ?? 0) / 2);
              soundEngine.playCashGain();
              setSceneFx({
                id: `fx_sb_${Date.now()}_${Math.random()}`,
                type: 'SELL_BUILDING',
                tileId: ev.tileId,
                wasHotel: ev.newLevel === 4,
              });
              showTempSellShowcase({
                kind: 'building',
                tileName: tile.name,
                playerName: getName(ev.playerId),
                refund,
                remainingLevel: ev.newLevel,
              });
              await sleep(fastModeRef.current ? 240 : 420);
              break;
            }

            case 'PROPERTY_SOLD': {
              const tile = BOARD_TILES[ev.tileId];
              soundEngine.playStamp();
              setSceneFx({
                id: `fx_sp_${Date.now()}_${Math.random()}`,
                type: 'SELL_PROPERTY',
                tileId: ev.tileId,
              });
              showTempSellShowcase({
                kind: 'property',
                tileName: tile.name,
                playerName: getName(ev.playerId),
                refund: ev.price,
              });
              setBuildPopoutTileId((prev) => (prev === ev.tileId ? null : prev));
              await sleep(fastModeRef.current ? 280 : 480);
              break;
            }

            case 'OWN_PROPERTY_LANDED': {
              const lander = nextState.players.find((p) => p.id === ev.playerId);
              const isLocalHuman =
                lander &&
                !lander.isBot &&
                (modeRef.current === 'local' || lander.peerId === myPeerIdRef.current);
              if (isLocalHuman) {
                soundEngine.playTileSelect();
                setBuildPopoutTileId(ev.tileId);
              }
              await sleep(160);
              break;
            }

            case 'PROPERTY_MORTGAGED': {
              const tile = BOARD_TILES[ev.tileId];
              soundEngine.playStamp();
              showTempStamp(
                ev.mortgaged ? 'HIPOTEK!' : 'TEBUS LUNAS!',
                tile.name,
                ev.mortgaged ? 'red' : 'emerald'
              );
              await sleep(260);
              break;
            }

            case 'SENT_TO_JAIL': {
              soundEngine.playJail();
              const id = `jail_${Date.now()}`;
              setJailSlam({ id, playerName: getName(ev.playerId), reason: ev.reason });
              await sleep(1350);
              if (stale()) return;
              setJailSlam((prev) => (prev?.id === id ? null : prev));
              break;
            }

            case 'FREED_FROM_JAIL': {
              soundEngine.playCashGain();
              showTempBanner(
                'Bebas dari Penjara!',
                `${getName(ev.playerId)} kembali bebas menjelajah Nusantara`,
                'sky'
              );
              await sleep(250);
              break;
            }

            case 'AUCTION_STARTED': {
              soundEngine.playGavel();
              await sleep(200);
              break;
            }

            case 'AUCTION_BID_PLACED': {
              soundEngine.playGavel();
              await sleep(120);
              break;
            }

            case 'AUCTION_WON': {
              const tile = BOARD_TILES[ev.tileId];
              const winner = nextState.players.find((p) => p.id === ev.playerId);
              const groupMeta = tile.group ? COLOR_GROUP_META[tile.group] : null;
              const headerHex = groupMeta
                ? groupMeta.hex
                : tile.kind === 'station'
                  ? '#3B332B'
                  : '#4C6B7C';
              const headerTextHex = groupMeta ? groupMeta.textHex : '#FAF7F1';
              const ownerColor = winner?.color ?? '#962E2E';

              soundEngine.playPropertyBuy();
              setSceneFx({
                id: `fx_auc_${Date.now()}_${Math.random()}`,
                type: 'BUY_PROPERTY',
                tileId: ev.tileId,
                headerColor: headerHex,
                ownerColor,
              });
              showTempPropertyBuyShowcase({
                tileId: tile.id,
                tileName: tile.name,
                tileKind:
                  tile.kind === 'station'
                    ? 'station'
                    : tile.kind === 'utility'
                      ? 'utility'
                      : 'property',
                province: tile.province,
                headerHex,
                headerTextHex,
                price: ev.amount,
                playerId: ev.playerId,
                playerName: winner?.name ?? 'Pemain',
                playerColor: ownerColor,
                tokenId: winner?.tokenId ?? 'garuda',
                source: 'auction',
              });
              await sleep(fastModeRef.current ? 520 : 860);
              break;
            }

            case 'TRADE_COMPLETED': {
              const offer = ev.offer;
              const fromP = nextState.players.find((p) => p.id === offer.fromPlayerId);
              const toP = nextState.players.find((p) => p.id === offer.toPlayerId);
              const summarize = (props: number[], cash: number, jailCards: number) => {
                const parts: string[] = [];
                if (props.length > 0) {
                  parts.push(props.map((id) => BOARD_TILES[id]?.shortName).join(', '));
                }
                if (cash > 0) parts.push(formatRupiahShort(cash));
                if (jailCards > 0) parts.push(`Kartu Bebas ×${jailCards}`);
                return parts.length > 0 ? parts.join(' + ') : '—';
              };
              soundEngine.playTrade();
              setSceneFx({
                id: `fx_tr_${Date.now()}_${Math.random()}`,
                type: 'TRADE',
                fromTileIds: offer.offerProperties,
                toTileIds: offer.requestProperties,
                fromColor: fromP?.color ?? '#962E2E',
                toColor: toP?.color ?? '#234770',
              });
              showTempTradeShowcase({
                fromName: fromP?.name ?? 'Pemain',
                fromColor: fromP?.color ?? '#962E2E',
                toName: toP?.name ?? 'Pemain',
                toColor: toP?.color ?? '#234770',
                fromSummary: summarize(offer.offerProperties, offer.offerCash, offer.offerJailCards),
                toSummary: summarize(
                  offer.requestProperties,
                  offer.requestCash,
                  offer.requestJailCards
                ),
              });
              await sleep(fastModeRef.current ? 360 : 620);
              break;
            }

            case 'PLAYER_BANKRUPT': {
              soundEngine.playBankrupt();
              showTempStamp('BANGKRUT!', `${getName(ev.playerId)} keluar dari permainan`, 'red');
              await sleep(650);
              break;
            }

            case 'GAME_WON': {
              soundEngine.playVictory();
              break;
            }

            case 'BANNER': {
              showTempBanner(ev.title, ev.subtitle, ev.tone);
              await sleep(180);
              break;
            }
          }
        }
      } finally {
        if (!stale()) {
          syncDisplayPositionsFromState(nextState);
          syncDisplayCashFromState(nextState);
          setHighlightedTileId(null);
          setIsAnimating(false);
        }
      }
    },
    [
      mode,
      myPeerId,
      pushCashEffect,
      pushCashTransfer,
      pushPlayerCashPulse,
      showTempBanner,
      showTempPropertyBuyShowcase,
      showTempBuildShowcase,
      showTempSellShowcase,
      showTempStamp,
      showTempTradeShowcase,
      syncDisplayCashFromState,
      syncDisplayPositionsFromState,
    ]
  );

  // Commit state + trigger 3D animations (+ broadcast if online host)
  const commitResult = useCallback(
    (nextState: GameState, events: GameEvent[], broadcastIfHost = true) => {
      const moveEvent = events.find((e) => e.type === 'PAWN_MOVED');
      if (moveEvent && moveEvent.type === 'PAWN_MOVED' && gameStateRef.current) {
        const preMap: Record<string, number> = {};
        for (const p of gameStateRef.current.players) {
          preMap[p.id] = p.position;
        }
        setDisplayPositions(preMap);
      }

      gameStateRef.current = nextState;
      setGameState(nextState);

      if (modeRef.current === 'local') {
        if (nextState.phase === 'GAME_OVER') {
          clearLocalGame();
          setHasSavedGame(false);
        } else {
          saveLocalGame(nextState);
          setHasSavedGame(true);
        }
      } else if (broadcastIfHost && p2pRef.current?.role === 'host') {
        p2pRef.current.broadcast({ type: 'GAME_SYNC', state: nextState, events });
      }

      void playEventsSequentially(nextState, events);
    },
    [playEventsSequentially]
  );

  const commitResultRef = useRef(commitResult);
  const showTempBannerRef = useRef(showTempBanner);
  useEffect(() => {
    commitResultRef.current = commitResult;
  }, [commitResult]);
  useEffect(() => {
    showTempBannerRef.current = showTempBanner;
  }, [showTempBanner]);

  const dispatchAction = useCallback(
    (action: GameAction) => {
      const current = gameStateRef.current;
      if (!current) return;

      if (modeRef.current === 'online' && p2pRef.current?.role !== 'host') {
        const sent = p2pRef.current?.sendToHost({ type: 'ACTION_REQUEST', action });
        if (!sent) {
          showTempBannerRef.current(
            'Koneksi Terputus',
            'Tidak dapat mengirim aksi ke Host Room.',
            'crimson'
          );
        }
        return;
      }

      const result = applyGameAction(current, action);
      if (result.error) {
        showTempBannerRef.current('Aksi Tidak Valid', result.error, 'crimson');
        return;
      }
      commitResultRef.current(result.state, result.events, true);
    },
    []
  );

  const ensureP2P = useCallback(() => {
    if (!p2pRef.current) {
      p2pRef.current = new P2PManager();
    }
    p2pRef.current.setHandlers({
      onStatus: (_status, detail) => {
        if (detail) setOnlineStatus(detail);
      },
      onPeerDisconnected: (peerId) => {
        const lobby = onlineLobbyRef.current;
        const activeGame = gameStateRef.current;

        if (p2pRef.current?.role === 'host') {
          if (activeGame) {
            const disconnectedPlayer = activeGame.players.find(
              (p) => p.peerId === peerId && !p.bankrupt && !p.isBot
            );
            if (disconnectedPlayer) {
              const res = applyGameAction(activeGame, {
                type: 'CONVERT_TO_BOT',
                playerId: disconnectedPlayer.id,
              });
              commitResultRef.current(res.state, res.events, true);
              showTempBannerRef.current(
                `${disconnectedPlayer.name} Terputus`,
                'Diambil alih otomatis oleh Bot AI agar permainan tetap lanjut',
                'gold'
              );
            }
          } else if (lobby) {
            const updated: OnlineLobbyState = {
              ...lobby,
              players: lobby.players.filter((p) => p.peerId !== peerId),
            };
            onlineLobbyRef.current = updated;
            setOnlineLobby(updated);
            p2pRef.current.broadcast({ type: 'LOBBY_SYNC', lobby: updated });
          }
        } else {
          setOnlineError('Koneksi ke Host terputus.');
        }
      },
      onMessage: (msg: NetMessage, fromPeerId: string) => {
        if (p2pRef.current?.role === 'host') {
          if (msg.type === 'JOIN_REQUEST') {
            const lobby = onlineLobbyRef.current;
            if (!lobby || lobby.started || lobby.players.length >= 4) {
              p2pRef.current.sendToPeer(fromPeerId, {
                type: 'ERROR_NOTICE',
                message: lobby?.started
                  ? 'Permainan sudah dimulai.'
                  : 'Room sudah penuh (maks 4 pemain).',
              });
              return;
            }
            const usedTokens = new Set(lobby.players.map((p) => p.tokenId));
            const usedColors = new Set(lobby.players.map((p) => p.color));
            const chosenToken = usedTokens.has(msg.player.tokenId)
              ? TOKENS.find((t) => !usedTokens.has(t.id))?.id ?? msg.player.tokenId
              : msg.player.tokenId;
            const chosenColor = usedColors.has(msg.player.color)
              ? PLAYER_COLORS.find((c) => !usedColors.has(c.hex))?.hex ?? msg.player.color
              : msg.player.color;

            const countA = lobby.players.filter((p) => (p.teamId ?? 'A') === 'A').length;
            const countB = lobby.players.filter((p) => (p.teamId ?? 'A') === 'B').length;
            const joinedPlayer: PlayerSetupConfig = {
              ...msg.player,
              peerId: fromPeerId,
              tokenId: chosenToken,
              color: chosenColor,
              teamId: msg.player.teamId ?? (countA <= countB ? 'A' : 'B'),
            };
            const updated: OnlineLobbyState = {
              ...lobby,
              players: [...lobby.players.filter((p) => p.peerId !== fromPeerId), joinedPlayer],
            };
            onlineLobbyRef.current = updated;
            setOnlineLobby(updated);
            p2pRef.current.broadcast({ type: 'LOBBY_SYNC', lobby: updated });
          } else if (msg.type === 'UPDATE_PLAYER') {
            const lobby = onlineLobbyRef.current;
            if (!lobby || lobby.started) return;
            const updated: OnlineLobbyState = {
              ...lobby,
              players: lobby.players.map((p) =>
                p.peerId === fromPeerId
                  ? {
                      ...p,
                      teamId: msg.player.teamId ?? p.teamId,
                    }
                  : p
              ),
            };
            onlineLobbyRef.current = updated;
            setOnlineLobby(updated);
            p2pRef.current.broadcast({ type: 'LOBBY_SYNC', lobby: updated });
          } else if (msg.type === 'ACTION_REQUEST') {
            const activeGame = gameStateRef.current;
            if (!activeGame) return;
            const senderPlayer = activeGame.players.find((p) => p.peerId === fromPeerId);
            if (!senderPlayer) return;
            const actionPlayerId =
              msg.action.type === 'PROPOSE_TRADE'
                ? msg.action.offer.fromPlayerId
                : msg.action.playerId;
            if (senderPlayer.id !== actionPlayerId) return;

            const res = applyGameAction(activeGame, msg.action);
            if (!res.error) {
              commitResultRef.current(res.state, res.events, true);
            } else {
              p2pRef.current.sendToPeer(fromPeerId, {
                type: 'ERROR_NOTICE',
                message: res.error,
              });
            }
          }
        } else {
          if (msg.type === 'LOBBY_SYNC') {
            onlineLobbyRef.current = msg.lobby;
            setOnlineLobby(msg.lobby);
          } else if (msg.type === 'GAME_SYNC') {
            modeRef.current = 'online';
            isOnlineHostRef.current = false;
            setMode('online');
            commitResultRef.current(msg.state, msg.events, false);
          } else if (msg.type === 'ERROR_NOTICE') {
            setOnlineError(msg.message);
            showTempBannerRef.current('Info Room', msg.message, 'crimson');
          }
        }
      },
    });
    return p2pRef.current;
  }, []);

  useEffect(() => {
    return () => {
      p2pRef.current?.destroy();
    };
  }, []);

  // Bot AI automatic turn runner
  useEffect(() => {
    if (!gameState || gameState.phase === 'GAME_OVER' || isAnimating) return;
    if (mode === 'online' && !isOnlineHost) return;

    const botAction = getNextBotAction(gameState);
    if (!botAction) return;

    const baseDelay =
      gameState.phase === 'CARD_MODAL'
        ? 1550
        : gameState.phase === 'AUCTION'
          ? 700
          : gameState.phase === 'BUY_OR_AUCTION'
            ? 800
            : 650;
    const delay = fastMode ? Math.round(baseDelay * 0.5) : baseDelay;

    const timer = window.setTimeout(() => {
      dispatchAction(botAction);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [dispatchAction, fastMode, gameState, isAnimating, isOnlineHost, mode]);

  // Spacebar shortcut for Roll Dice / End Turn
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
      const current = gameStateRef.current;
      if (!current || isAnimating) return;
      if (assetPortfolioPlayerId !== null || showTradeModal || showRulesModal || inspectedTileId !== null || buildPopoutTileId !== null) return;
      if (current.pendingTrade || current.pendingCard || current.auction || current.debt) return;

      const active = current.players[current.currentPlayerIndex];
      if (!active || active.isBot) return;
      if (mode === 'online' && active.peerId !== myPeerId) return;

      if (current.phase === 'WAITING_ROLL') {
        e.preventDefault();
        dispatchAction({ type: 'ROLL_DICE', playerId: active.id });
      } else if (current.phase === 'TURN_END') {
        e.preventDefault();
        dispatchAction({ type: 'END_TURN', playerId: active.id });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    buildPopoutTileId,
    dispatchAction,
    inspectedTileId,
    isAnimating,
    mode,
    myPeerId,
    assetPortfolioPlayerId,
    showRulesModal,
    showTradeModal,
  ]);

  // Lobby Handlers
  const handleStartLocal = (players: PlayerSetupConfig[], settings: GameSettings) => {
    soundEngine.playUiClick();
    modeRef.current = 'local';
    isOnlineHostRef.current = false;
    setMode('local');
    const initial = createInitialGameState(players, settings);
    gameStateRef.current = initial;
    syncDisplayPositionsFromState(initial);
    syncDisplayCashFromState(initial);
    setGameState(initial);
    saveLocalGame(initial);
    setHasSavedGame(true);
    setDiceRollKey(0);
    setInspectedTileId(null);
    setBuildPopoutTileId(null);
    setAssetPortfolioPlayerId(null);
    setShowTradeModal(false);
  };

  const handleResumeSaved = () => {
    const saved = loadLocalGame();
    if (!saved) return;
    soundEngine.playUiClick();
    modeRef.current = 'local';
    isOnlineHostRef.current = false;
    setMode('local');
    gameStateRef.current = saved;
    syncDisplayPositionsFromState(saved);
    syncDisplayCashFromState(saved);
    setGameState(saved);
  };

  const handleHostOnline = async (hostPlayer: PlayerSetupConfig, settings: GameSettings) => {
    setOnlineError(null);
    const code = generateRoomCode();
    const mgr = ensureP2P();
    try {
      const peerId = await mgr.hostRoom(code);
      modeRef.current = 'online';
      isOnlineHostRef.current = true;
      myPeerIdRef.current = peerId;
      setIsOnlineHost(true);
      setMyPeerId(peerId);
      setMode('online');
      const nextLobby: OnlineLobbyState = {
        roomCode: code,
        hostPeerId: peerId,
        players: [{ ...hostPlayer, peerId }],
        settings,
        started: false,
      };
      onlineLobbyRef.current = nextLobby;
      setOnlineLobby(nextLobby);
    } catch (err) {
      setOnlineError(err instanceof Error ? err.message : 'Gagal membuat room.');
    }
  };

  const handleJoinOnline = async (roomCode: string, guestPlayer: PlayerSetupConfig) => {
    setOnlineError(null);
    const mgr = ensureP2P();
    try {
      const peerId = await mgr.joinRoom(roomCode, guestPlayer);
      modeRef.current = 'online';
      isOnlineHostRef.current = false;
      myPeerIdRef.current = peerId;
      setIsOnlineHost(false);
      setMyPeerId(peerId);
      setMode('online');
    } catch (err) {
      setOnlineError(err instanceof Error ? err.message : 'Gagal bergabung ke room.');
    }
  };

  const handleAddOnlineBot = () => {
    if (!onlineLobby || !isOnlineHost || onlineLobby.players.length >= 4) return;
    const usedTokens = new Set(onlineLobby.players.map((p) => p.tokenId));
    const usedColors = new Set(onlineLobby.players.map((p) => p.color));
    const botIdx = onlineLobby.players.length + 1;
    const countA = onlineLobby.players.filter((p) => (p.teamId ?? 'A') === 'A').length;
    const countB = onlineLobby.players.filter((p) => (p.teamId ?? 'A') === 'B').length;
    const bot: PlayerSetupConfig = {
      id: `bot_${Date.now()}_${botIdx}`,
      name: `Bot Nusantara ${botIdx}`,
      tokenId: TOKENS.find((t) => !usedTokens.has(t.id))?.id ?? 'komodo',
      color: PLAYER_COLORS.find((c) => !usedColors.has(c.hex))?.hex ?? PLAYER_COLORS[3].hex,
      teamId: countA <= countB ? 'A' : 'B',
      isBot: true,
    };
    const updated: OnlineLobbyState = {
      ...onlineLobby,
      players: [...onlineLobby.players, bot],
    };
    onlineLobbyRef.current = updated;
    setOnlineLobby(updated);
    p2pRef.current?.broadcast({ type: 'LOBBY_SYNC', lobby: updated });
  };

  const handleRemoveOnlinePlayer = (playerId: string) => {
    if (!onlineLobby || !isOnlineHost) return;
    const updated: OnlineLobbyState = {
      ...onlineLobby,
      players: onlineLobby.players.filter((p) => p.id !== playerId),
    };
    onlineLobbyRef.current = updated;
    setOnlineLobby(updated);
    p2pRef.current?.broadcast({ type: 'LOBBY_SYNC', lobby: updated });
  };

  const handleToggleOnlineTeams = (enableTeams: boolean) => {
    if (!onlineLobby || !isOnlineHost) return;
    const updated: OnlineLobbyState = {
      ...onlineLobby,
      settings: { ...onlineLobby.settings, enableTeams },
      players: enableTeams
        ? onlineLobby.players.map((p, idx) => ({
            ...p,
            teamId: p.teamId ?? (idx % 2 === 0 ? 'A' : 'B'),
          }))
        : onlineLobby.players,
    };
    onlineLobbyRef.current = updated;
    setOnlineLobby(updated);
    p2pRef.current?.broadcast({ type: 'LOBBY_SYNC', lobby: updated });
  };

  const handleSetOnlinePlayerTeam = (playerId: string, teamId: TeamId) => {
    if (!onlineLobby || !onlineLobby.settings.enableTeams) return;
    if (isOnlineHost) {
      const updated: OnlineLobbyState = {
        ...onlineLobby,
        players: onlineLobby.players.map((p) => (p.id === playerId ? { ...p, teamId } : p)),
      };
      onlineLobbyRef.current = updated;
      setOnlineLobby(updated);
      p2pRef.current?.broadcast({ type: 'LOBBY_SYNC', lobby: updated });
    } else {
      const me = onlineLobby.players.find((p) => p.id === playerId && p.peerId === myPeerId);
      if (!me) return;
      p2pRef.current?.sendToHost({ type: 'UPDATE_PLAYER', player: { ...me, teamId } });
    }
  };

  const handleStartOnlineGame = () => {
    if (!onlineLobby || !isOnlineHost || onlineLobby.players.length < 2) return;
    const startedLobby: OnlineLobbyState = { ...onlineLobby, started: true };
    onlineLobbyRef.current = startedLobby;
    setOnlineLobby(startedLobby);
    const initial = createInitialGameState(onlineLobby.players, onlineLobby.settings);
    gameStateRef.current = initial;
    syncDisplayPositionsFromState(initial);
    syncDisplayCashFromState(initial);
    setGameState(initial);
    p2pRef.current?.broadcast({ type: 'LOBBY_SYNC', lobby: startedLobby });
    p2pRef.current?.broadcast({ type: 'GAME_SYNC', state: initial, events: [] });
  };

  const handleExitToLobby = () => {
    animRunIdRef.current += 1;
    setIsAnimating(false);
    gameStateRef.current = null;
    setGameState(null);
    setAssetPortfolioPlayerId(null);
    setShowTradeModal(false);
    setInspectedTileId(null);
    if (modeRef.current === 'online') {
      p2pRef.current?.destroy();
      onlineLobbyRef.current = null;
      setOnlineLobby(null);
      isOnlineHostRef.current = false;
      setIsOnlineHost(false);
      modeRef.current = 'local';
      setMode('local');
    }
    setHasSavedGame(Boolean(loadLocalGame()));
  };

  const handleToggleMute = () => {
    const nextMuted = soundEngine.toggleMute();
    setMuted(nextMuted);
  };

  // Active Game Computation
  const currentPlayer = gameState ? gameState.players[gameState.currentPlayerIndex] : null;
  const localPlayerIds = gameState
    ? mode === 'local'
      ? gameState.players.filter((p) => !p.isBot).map((p) => p.id)
      : gameState.players.filter((p) => p.peerId === myPeerId && !p.isBot).map((p) => p.id)
    : [];

  const canControlCurrent = Boolean(
    currentPlayer && !currentPlayer.isBot && localPlayerIds.includes(currentPlayer.id)
  );
  const canQuickRoll = Boolean(
    gameState && currentPlayer && canControlCurrent && !isAnimating && gameState.phase === 'WAITING_ROLL'
  );
  const anyModalOpen = Boolean(
    inspectedTileId !== null ||
      buildPopoutTileId !== null ||
      assetPortfolioPlayerId !== null ||
      showTradeModal ||
      showRulesModal ||
      (gameState &&
        (gameState.pendingCard ||
          gameState.pendingLandingDecision ||
          gameState.auction ||
          gameState.debt ||
          gameState.pendingTrade ||
          gameState.phase === 'BUY_OR_AUCTION' ||
          gameState.phase === 'GAME_OVER'))
  );

  const showPurchaseModal = Boolean(
    gameState && !isAnimating && gameState.phase === 'BUY_OR_AUCTION' && canControlCurrent
  );
  const showCardModal = Boolean(
    gameState && !isAnimating && gameState.phase === 'CARD_MODAL' && gameState.pendingCard
  );
  const showLandingDecisionModal = Boolean(
    gameState &&
      !isAnimating &&
      gameState.phase === 'LANDING_DECISION' &&
      gameState.pendingLandingDecision
  );
  const showAuctionModal = Boolean(
    gameState && !isAnimating && gameState.phase === 'AUCTION' && gameState.auction
  );
  const showDebtModal = Boolean(
    gameState &&
      !isAnimating &&
      gameState.phase === 'DEBT_RESOLUTION' &&
      gameState.debt &&
      assetPortfolioPlayerId === null
  );
  const showPendingTradeModal = Boolean(gameState && !isAnimating && gameState.pendingTrade);
  const showVictoryModal = Boolean(gameState && !isAnimating && gameState.phase === 'GAME_OVER');

  return (
    <div className="fixed inset-0 w-full h-[100dvh] overflow-hidden bg-[#e5ddd0]">
      {/* Persistent Full-Screen 3D WebGL Monopoly Nusantara World */}
      <ThreeBoardCanvas
        state={gameState}
        displayPositions={displayPositions}
        displayCash={displayCash}
        highlightedTileId={highlightedTileId}
        diceRollKey={diceRollKey}
        sceneFx={sceneFx}
        cameraMode={cameraMode}
        isLobby={!gameState}
        canQuickRoll={canQuickRoll}
        fastMode={fastMode}
        onSelectTile={(tileId) => {
          if (gameState && !isAnimating) {
            soundEngine.playTileSelect();
            setInspectedTileId(tileId);
          }
        }}
        onRollDice={() => {
          if (canQuickRoll && currentPlayer) {
            dispatchAction({ type: 'ROLL_DICE', playerId: currentPlayer.id });
          }
        }}
        onHoverTile={(tileId, pos) => {
          if (tileId !== null && pos) setHoveredTile({ tileId, x: pos.x, y: pos.y });
          else setHoveredTile(null);
        }}
      />

      {/* Lobby Floating Overlay (over live rotating 3D board!) */}
      {!gameState && (
        <LobbyScreen
          hasSavedGame={hasSavedGame}
          initialRoomCode={initialRoomCode}
          onlineLobby={onlineLobby}
          onlineStatus={onlineStatus}
          onlineError={onlineError}
          isOnlineHost={isOnlineHost}
          myPeerId={myPeerId}
          onStartLocal={handleStartLocal}
          onResumeSaved={handleResumeSaved}
          onHostOnline={handleHostOnline}
          onJoinOnline={handleJoinOnline}
          onAddOnlineBot={handleAddOnlineBot}
          onRemoveOnlinePlayer={handleRemoveOnlinePlayer}
          onToggleOnlineTeams={handleToggleOnlineTeams}
          onSetOnlinePlayerTeam={handleSetOnlinePlayerTeam}
          onStartOnlineGame={handleStartOnlineGame}
          onLeaveOnline={handleExitToLobby}
          onOpenRules={() => setShowRulesModal(true)}
        />
      )}

      {/* Video-Game Floating HUD (zero sidebars!) */}
      {gameState && (
        <GameHUD
          state={gameState}
          displayPositions={displayPositions}
          displayCash={displayCash}
          playerCashPulses={playerCashPulses}
          localPlayerIds={localPlayerIds}
          canControlCurrent={canControlCurrent}
          isAnimating={isAnimating}
          muted={muted}
          fastMode={fastMode}
          cameraMode={cameraMode}
          hoveredTile={anyModalOpen ? null : hoveredTile}
          recentDeedOwnerId={recentDeedOwnerId}
          onlineRoomCode={mode === 'online' ? onlineLobby?.roomCode : undefined}
          onChangeCameraMode={(m) => {
            soundEngine.playUiClick();
            setCameraMode(m);
          }}
          onToggleFastMode={() => {
            soundEngine.playUiClick();
            setFastMode((v) => !v);
          }}
          onDispatch={(action) => {
            if (
              action.type === 'END_TURN' ||
              action.type === 'ROLL_DICE' ||
              action.type === 'USE_SACRED_DICE'
            ) {
              setBuildPopoutTileId(null);
            }
            if (action.type === 'END_TURN') soundEngine.playUiClick();
            dispatchAction(action);
          }}
          onInspectProperty={(tileId) => {
            soundEngine.playTileSelect();
            setInspectedTileId(tileId);
          }}
          onOpenBuildHere={(tileId) => {
            soundEngine.playTileSelect();
            setBuildPopoutTileId(tileId);
          }}
          onOpenPropertyManager={(targetPlayerId) => {
            soundEngine.playUiClick();
            setAssetPortfolioPlayerId(targetPlayerId ?? currentPlayer?.id ?? null);
          }}
          onOpenTrade={() => {
            soundEngine.playUiClick();
            setShowTradeModal(true);
          }}
          onOpenRules={() => {
            soundEngine.playUiClick();
            setShowRulesModal(true);
          }}
          onToggleMute={handleToggleMute}
          onExitToLobby={handleExitToLobby}
        />
      )}

      {/* Per-Activity Visual Animations Overlay */}
      <AnimationOverlay
        cashEffects={cashEffects}
        cashTransfers={cashTransfers}
        banner={banner}
        stamp={stamp}
        jailSlam={jailSlam}
        propertyBuyShowcase={propertyBuyShowcase}
        buildShowcase={buildShowcase}
        tradeShowcase={tradeShowcase}
        sellShowcase={sellShowcase}
        fastMode={fastMode}
        onPropertyDeedArrived={handlePropertyDeedArrived}
      />

      {/* Interactive Modals */}
      {gameState &&
        currentPlayer &&
        !isAnimating &&
        buildPopoutTileId !== null &&
        currentPlayer.position === buildPopoutTileId &&
        !showPurchaseModal &&
        !showCardModal &&
        !showLandingDecisionModal &&
        !showAuctionModal &&
        !showDebtModal && (
          <BuildPopoutModal
            state={gameState}
            tileId={buildPopoutTileId}
            playerId={currentPlayer.id}
            isAnimating={isAnimating}
            onDispatch={dispatchAction}
            onClose={() => setBuildPopoutTileId(null)}
          />
        )}
      {gameState && currentPlayer && showPurchaseModal && (
        <PropertyModal
          state={gameState}
          tileId={currentPlayer.position}
          isPurchasePrompt
          canControlCurrent={canControlCurrent}
          onDispatch={dispatchAction}
          onClose={() => {}}
        />
      )}

      {gameState && !showPurchaseModal && inspectedTileId !== null && (
        <PropertyModal
          state={gameState}
          tileId={inspectedTileId}
          canControlCurrent={canControlCurrent}
          onDispatch={dispatchAction}
          onClose={() => setInspectedTileId(null)}
        />
      )}

      {gameState && currentPlayer && showCardModal && gameState.pendingCard && (
        <CardFlipModal
          state={gameState}
          pendingCard={gameState.pendingCard}
          player={
            gameState.players.find((p) => p.id === gameState.pendingCard!.playerId) ?? currentPlayer
          }
          canResolve={
            localPlayerIds.includes(gameState.pendingCard.playerId) &&
            !gameState.players.find((p) => p.id === gameState.pendingCard!.playerId)?.isBot
          }
          onResolve={(payload) =>
            dispatchAction({
              type: 'RESOLVE_CARD',
              playerId: gameState.pendingCard!.playerId,
              payload,
            })
          }
        />
      )}

      {gameState && showLandingDecisionModal && (
        <LandingDecisionModal
          state={gameState}
          localPlayerIds={localPlayerIds}
          onDispatch={dispatchAction}
        />
      )}

      {gameState && showAuctionModal && (
        <AuctionModal
          state={gameState}
          localPlayerIds={localPlayerIds}
          onDispatch={dispatchAction}
        />
      )}

      {gameState && showDebtModal && (
        <DebtModal
          state={gameState}
          localPlayerIds={localPlayerIds}
          onDispatch={dispatchAction}
          onOpenLiquidate={() =>
            setAssetPortfolioPlayerId(gameState.debt?.debtorId ?? currentPlayer?.id ?? null)
          }
        />
      )}

      {gameState && currentPlayer && assetPortfolioPlayerId !== null && (
        <PropertyManagerModal
          state={gameState}
          playerId={
            gameState.phase === 'DEBT_RESOLUTION' && gameState.debt
              ? gameState.debt.debtorId
              : assetPortfolioPlayerId
          }
          controllablePlayerId={
            canControlCurrent &&
            !isAnimating &&
            !currentPlayer.isBot &&
            (gameState.phase === 'WAITING_ROLL' || gameState.phase === 'TURN_END')
              ? currentPlayer.id
              : null
          }
          debtMode={gameState.phase === 'DEBT_RESOLUTION'}
          onDispatch={dispatchAction}
          onClose={() => setAssetPortfolioPlayerId(null)}
        />
      )}

      {gameState && currentPlayer && (showTradeModal || showPendingTradeModal) && (
        <TradeModal
          state={gameState}
          fromPlayerId={currentPlayer.id}
          localPlayerIds={localPlayerIds}
          onDispatch={dispatchAction}
          onClose={() => setShowTradeModal(false)}
        />
      )}

      {gameState && showVictoryModal && (
        <VictoryModal state={gameState} onPlayAgain={handleExitToLobby} />
      )}

      {showRulesModal && <RulesModal onClose={() => setShowRulesModal(false)} />}
    </div>
  );
}
