import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeftRight, Banknote, Bot, Check, Home, KeyRound, X } from 'lucide-react';
import { BOARD_TILES, COLOR_GROUP_META } from '../../engine/boardData';
import { canPropertyBeTraded, getPlayerProperties } from '../../engine/rules';
import { GameAction, GameState, TradeOffer } from '../../engine/types';
import { formatRupiah } from '../../utils/format';

interface TradeModalProps {
  state: GameState;
  fromPlayerId: string;
  localPlayerIds: string[];
  onDispatch: (action: GameAction) => void;
  onClose: () => void;
}

export const TradeModal: React.FC<TradeModalProps> = ({
  state,
  fromPlayerId,
  localPlayerIds,
  onDispatch,
  onClose,
}) => {
  const pending = state.pendingTrade;

  if (pending) {
    const fromP = state.players.find((p) => p.id === pending.fromPlayerId);
    const toP = state.players.find((p) => p.id === pending.toPlayerId);
    const canRecipientRespond = Boolean(
      toP && !toP.isBot && localPlayerIds.includes(toP.id)
    );
    const canSenderCancel = Boolean(fromP && localPlayerIds.includes(fromP.id));

    return (
      <div className="fixed inset-0 z-40 bg-[#1D1A16]/45 backdrop-blur-[2px] flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-lg rounded-2xl atelier-card overflow-hidden text-[#1D1A16]"
        >
          <div className="px-5 py-4 bg-[#F3EDE2] border-b border-[#1D1A16]/10 text-center">
            <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#8C6D3F] flex items-center justify-center gap-1.5">
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Negosiasi Aset
            </div>
            <div className="font-display font-semibold text-2xl mt-0.5">
              {fromP?.name} ⇄ {toP?.name}
            </div>
          </div>

          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-[#FAF7F1]">
            <div className="p-4 rounded-xl atelier-inset space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1F3A2E]">
                {fromP?.name} Menawarkan
              </div>
              {pending.offerCash > 0 && (
                <div className="font-mono-num font-semibold text-[#1F3A2E] flex items-center gap-1.5">
                  <Banknote className="w-4 h-4" />
                  {formatRupiah(pending.offerCash)}
                </div>
              )}
              {pending.offerJailCards > 0 && (
                <div className="font-medium text-[#23395D] flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5" />
                  Kartu Bebas Penjara ×{pending.offerJailCards}
                </div>
              )}
              {pending.offerProperties.map((id) => (
                <div
                  key={id}
                  className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F1] border border-[#1D1A16]/12 font-medium flex items-center gap-1.5"
                >
                  <Home className="w-3.5 h-3.5 text-[#8C6D3F]" />
                  {BOARD_TILES[id]?.name}
                </div>
              ))}
              {pending.offerCash === 0 &&
                pending.offerJailCards === 0 &&
                pending.offerProperties.length === 0 && (
                  <div className="text-[#847A6E] italic">Tidak ada</div>
                )}
            </div>

            <div className="p-4 rounded-xl atelier-inset space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8C6D3F]">
                {toP?.name} Memberikan
              </div>
              {pending.requestCash > 0 && (
                <div className="font-mono-num font-semibold text-[#1F3A2E] flex items-center gap-1.5">
                  <Banknote className="w-4 h-4" />
                  {formatRupiah(pending.requestCash)}
                </div>
              )}
              {pending.requestJailCards > 0 && (
                <div className="font-medium text-[#23395D] flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5" />
                  Kartu Bebas Penjara ×{pending.requestJailCards}
                </div>
              )}
              {pending.requestProperties.map((id) => (
                <div
                  key={id}
                  className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F1] border border-[#1D1A16]/12 font-medium flex items-center gap-1.5"
                >
                  <Home className="w-3.5 h-3.5 text-[#2B5E46]" />
                  {BOARD_TILES[id]?.name}
                </div>
              ))}
              {pending.requestCash === 0 &&
                pending.requestJailCards === 0 &&
                pending.requestProperties.length === 0 && (
                  <div className="text-[#847A6E] italic">Tidak ada</div>
                )}
            </div>
          </div>

          <div className="p-4 pt-0 bg-[#FAF7F1] flex flex-wrap items-center justify-end gap-2">
            {canRecipientRespond ? (
              <>
                <button
                  type="button"
                  onClick={() => onDispatch({ type: 'REJECT_TRADE', playerId: toP!.id })}
                  className="atelier-btn px-4 py-2.5 rounded-xl bg-[#F4E5E5] text-[#8F2D2D] font-semibold text-xs cursor-pointer"
                >
                  Tolak Penawaran
                </button>
                <button
                  type="button"
                  onClick={() => onDispatch({ type: 'ACCEPT_TRADE', playerId: toP!.id })}
                  className="atelier-btn-primary px-5 py-2.5 rounded-xl font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4 text-[#D4BC8E]" />
                  Setuju &amp; Tukar
                </button>
              </>
            ) : (
              <div className="w-full flex items-center justify-between gap-2">
                <span className="text-xs text-[#6E655B] flex items-center gap-1.5">
                  {toP?.isBot && <Bot className="w-4 h-4 text-[#8C6D3F]" />}
                  {toP?.isBot
                    ? `${toP.name} sedang menimbang penawaran…`
                    : `Menunggu jawaban dari ${toP?.name}…`}
                </span>
                {canSenderCancel && (
                  <button
                    type="button"
                    onClick={() => onDispatch({ type: 'CANCEL_TRADE', playerId: fromP!.id })}
                    className="atelier-btn px-3.5 py-2 rounded-xl bg-[#F3EDE2] text-[#1D1A16] font-semibold text-xs cursor-pointer"
                  >
                    Batalkan
                  </button>
                )}
              </div>
            )}
          </div>
        </motion.div>
      </div>
    );
  }

  const fromPlayer = state.players.find((p) => p.id === fromPlayerId)!;
  const targets = useMemo(
    () => state.players.filter((p) => !p.bankrupt && p.id !== fromPlayerId),
    [state.players, fromPlayerId]
  );

  const [targetId, setTargetId] = useState(targets[0]?.id ?? '');
  const [offerCash, setOfferCash] = useState(0);
  const [requestCash, setRequestCash] = useState(0);
  const [offerProps, setOfferProps] = useState<number[]>([]);
  const [requestProps, setRequestProps] = useState<number[]>([]);
  const [offerJail, setOfferJail] = useState(0);
  const [requestJail, setRequestJail] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const targetPlayer = state.players.find((p) => p.id === targetId);
  const myTradable = getPlayerProperties(state, fromPlayerId).filter((id) =>
    canPropertyBeTraded(state, id)
  );
  const targetTradable = targetPlayer
    ? getPlayerProperties(state, targetPlayer.id).filter((id) => canPropertyBeTraded(state, id))
    : [];

  const toggleId = (list: number[], id: number, setter: (v: number[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const handleSubmit = () => {
    if (!targetPlayer) return;
    const nothing =
      offerCash === 0 &&
      requestCash === 0 &&
      offerProps.length === 0 &&
      requestProps.length === 0 &&
      offerJail === 0 &&
      requestJail === 0;
    if (nothing) {
      setError('Pilih minimal satu aset (uang, properti, atau kartu) untuk ditukarkan.');
      return;
    }

    const offer: TradeOffer = {
      id: `trade_${Date.now()}`,
      fromPlayerId,
      toPlayerId: targetPlayer.id,
      offerCash,
      requestCash,
      offerProperties: offerProps,
      requestProperties: requestProps,
      offerJailCards: offerJail,
      requestJailCards: requestJail,
    };
    onDispatch({ type: 'PROPOSE_TRADE', offer });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-[#1D1A16]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88dvh] rounded-2xl atelier-card overflow-hidden flex flex-col text-[#1D1A16]"
      >
        <div className="px-5 py-4 bg-[#F3EDE2] border-b border-[#1D1A16]/10 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8C6D3F]">
              Pertukaran Aset
            </div>
            <h3 className="font-display font-semibold text-2xl leading-tight">
              Negosiasi Properti
            </h3>
            <p className="text-xs text-[#6E655B] mt-0.5">
              Properti yang sedang memiliki bangunan tidak dapat ditukarkan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#FAF7F1] border border-[#1D1A16]/12 flex items-center justify-center text-[#5C5349] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scroll p-4 sm:p-5 space-y-4 bg-[#FAF7F1]">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-medium text-[#6E655B]">Tukar dengan:</span>
            {targets.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTargetId(t.id);
                  setRequestProps([]);
                  setRequestCash(0);
                  setRequestJail(0);
                }}
                className={`atelier-btn px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  targetId === t.id
                    ? 'bg-[#2C241D] text-[#FAF7F1]'
                    : 'bg-[#FAF7F1] text-[#5C5349]'
                }`}
              >
                {t.name} {t.isBot ? '(AI)' : ''}
              </button>
            ))}
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-[#F4E5E5] border border-[#8F2D2D]/25 text-[#8F2D2D] text-xs font-medium">
              {error}
            </div>
          )}

          {targetPlayer && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl atelier-inset space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#1F3A2E]">
                  Anda Tawarkan ({fromPlayer.name})
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#5C5349]">Uang Tunai</span>
                    <strong className="font-mono-num">{formatRupiah(offerCash)}</strong>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={fromPlayer.cash}
                    step={100_000}
                    value={offerCash}
                    onChange={(e) => setOfferCash(Number(e.target.value))}
                    className="w-full accent-[#1F3A2E]"
                  />
                </div>
                {fromPlayer.jailFreeCards.length > 0 && (
                  <label className="flex items-center gap-2 text-xs text-[#5C5349]">
                    <input
                      type="checkbox"
                      checked={offerJail > 0}
                      onChange={(e) => setOfferJail(e.target.checked ? 1 : 0)}
                      className="accent-[#1F3A2E]"
                    />
                    Sertakan 1 Kartu Bebas Penjara
                  </label>
                )}
                <div className="space-y-1.5 max-h-44 overflow-y-auto custom-scroll">
                  {myTradable.length === 0 ? (
                    <div className="text-xs text-[#847A6E] italic">
                      Tidak ada properti bebas bangunan
                    </div>
                  ) : (
                    myTradable.map((id) => {
                      const tile = BOARD_TILES[id];
                      const selected = offerProps.includes(id);
                      const color = tile.group ? COLOR_GROUP_META[tile.group].hex : '#2C241D';
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => toggleId(offerProps, id, setOfferProps)}
                          className={`w-full px-3 py-2 rounded-lg border text-left text-xs font-medium flex items-center gap-2 cursor-pointer transition-colors ${
                            selected
                              ? 'bg-[#E4EFE9] border-[#1F3A2E] text-[#1F3A2E]'
                              : 'bg-[#FAF7F1] border-[#1D1A16]/12 hover:border-[#B08D57]'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: color }}
                          />
                          <span className="truncate">{tile.name}</span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="p-4 rounded-xl atelier-inset space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#8C6D3F]">
                  Anda Minta ({targetPlayer.name})
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#5C5349]">Uang Tunai</span>
                    <strong className="font-mono-num">{formatRupiah(requestCash)}</strong>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={targetPlayer.cash}
                    step={100_000}
                    value={requestCash}
                    onChange={(e) => setRequestCash(Number(e.target.value))}
                    className="w-full accent-[#8C6D3F]"
                  />
                </div>
                {targetPlayer.jailFreeCards.length > 0 && (
                  <label className="flex items-center gap-2 text-xs text-[#5C5349]">
                    <input
                      type="checkbox"
                      checked={requestJail > 0}
                      onChange={(e) => setRequestJail(e.target.checked ? 1 : 0)}
                      className="accent-[#8C6D3F]"
                    />
                    Minta 1 Kartu Bebas Penjara
                  </label>
                )}
                <div className="space-y-1.5 max-h-44 overflow-y-auto custom-scroll">
                  {targetTradable.length === 0 ? (
                    <div className="text-xs text-[#847A6E] italic">
                      Tidak ada properti bebas bangunan
                    </div>
                  ) : (
                    targetTradable.map((id) => {
                      const tile = BOARD_TILES[id];
                      const selected = requestProps.includes(id);
                      const color = tile.group ? COLOR_GROUP_META[tile.group].hex : '#2C241D';
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => toggleId(requestProps, id, setRequestProps)}
                          className={`w-full px-3 py-2 rounded-lg border text-left text-xs font-medium flex items-center gap-2 cursor-pointer transition-colors ${
                            selected
                              ? 'bg-[#EFE7D4] border-[#8C6D3F] text-[#1D1A16]'
                              : 'bg-[#FAF7F1] border-[#1D1A16]/12 hover:border-[#B08D57]'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: color }}
                          />
                          <span className="truncate">{tile.name}</span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-[#1D1A16]/10 bg-[#F3EDE2] flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="atelier-btn px-4 py-2 rounded-xl bg-[#FAF7F1] text-[#5C5349] font-semibold text-xs cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="atelier-btn-primary px-5 py-2 rounded-xl font-semibold text-xs tracking-wider uppercase cursor-pointer"
          >
            Kirim Penawaran
          </button>
        </div>
      </motion.div>
    </div>
  );
};
