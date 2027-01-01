import { ArrowLeftRight, Globe, Heart, Search, Sparkles, Store, Zap } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { POKEDEX, POKEDEX_LIST } from '../data/pokedex';
import {
  playBallShakeSfx,
  playCatchSuccessSfx,
  playShinySparkleSfx,
} from '../engine/soundFx';
import { computePokemonStats } from '../engine/stats';
import {
  getMarketOfferCoinFee,
  getMarketOfferCost,
  getTradeMarketMood,
  NORMAL_TRADE_COPY_CAP,
  SHINY_TRADE_COPY_CAP,
  TRADE_MARKET_MAX_ORDERS,
  TRADE_WISHLIST_MAX,
  WONDER_TRADE_COIN_COST,
  WONDER_TRADE_MAX_CHARGES,
  WONDER_TRADE_PITY_TARGET,
  WONDER_TRADE_PREMIUM_COIN_COST,
} from '../engine/wonderTrade';
import type { GameState, WonderTradeRecord } from '../types/game';
import { PokeballIcon, PokemonSprite } from './PokemonSprite';

interface WonderTradePanelProps {
  state: GameState;
  onWonderTrade: (uid: string, tier: 'normal' | 'premium') => WonderTradeRecord | null;
  onCreateMarketOrder?: (
    pool: 'normal' | 'shiny',
    offerSpeciesId: number,
    wantSpeciesId: number
  ) => void;
  onCancelMarketOrder?: (orderId: string) => void;
  onClaimMarketOrder?: (orderId: string) => {
    speciesId: number;
    shiny: boolean;
    wasNewDex: boolean;
    wasFusion: boolean;
  } | null;
  onToggleWishlist?: (speciesId: number) => void;
}

type TradePanelMode = 'market' | 'wonder';
type MarketPool = 'normal' | 'shiny';
type WantFilter = 'wishlist' | 'missing' | 'all';

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function WonderTradePanel({
  state,
  onWonderTrade,
  onCreateMarketOrder,
  onCancelMarketOrder,
  onClaimMarketOrder,
  onToggleWishlist,
}: WonderTradePanelProps) {
  const [mode, setMode] = useState<TradePanelMode>('market');
  const [pool, setPool] = useState<MarketPool>('normal');
  const [selectedOfferId, setSelectedOfferId] = useState<number | null>(null);
  const [selectedWantId, setSelectedWantId] = useState<number | null>(null);
  const [wantFilter, setWantFilter] = useState<WantFilter>('missing');
  const [wantSearch, setWantSearch] = useState('');
  const [targetLimit, setTargetLimit] = useState(60);

  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [trading, setTrading] = useState(false);
  const [lastRecord, setLastRecord] = useState<WonderTradeRecord | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  // Reset pagination when filter or search changes
  useEffect(() => {
    setTargetLimit(60);
  }, [wantFilter, wantSearch, pool]);

  const hourBucket = Math.floor(Date.now() / 3_600_000);
  const mood = useMemo(() => getTradeMarketMood(hourBucket * 3_600_000), [hourBucket]);

  const tradeCopies = state.tradeCopies ?? {};
  const tradeShinyCopies = state.tradeShinyCopies ?? {};
  const orders = state.tradeMarketOrders ?? [];
  const wishlist = state.tradeWishlist ?? [];
  const wishlistSet = useMemo(() => new Set(wishlist), [wishlist]);
  const completedOrderCount = orders.filter((o) => o.completed).length;

  const totalNormalCopies = useMemo(
    () => Object.values(tradeCopies).reduce((sum, n) => sum + (n > 0 ? n : 0), 0),
    [tradeCopies]
  );
  const totalShinyCopies = useMemo(
    () => Object.values(tradeShinyCopies).reduce((sum, n) => sum + (n > 0 ? n : 0), 0),
    [tradeShinyCopies]
  );

  // Market: banked offer list for current pool
  const activeCopyMap = pool === 'shiny' ? tradeShinyCopies : tradeCopies;
  const offerOptions = useMemo(() => {
    return Object.entries(activeCopyMap)
      .map(([idStr, qty]) => ({ speciesId: Number(idStr), qty: Number(qty) }))
      .filter((it) => it.qty > 0 && Boolean(POKEDEX[it.speciesId]))
      .sort((a, b) => b.qty - a.qty || a.speciesId - b.speciesId);
  }, [activeCopyMap]);

  const effectiveOfferId = useMemo(() => {
    if (selectedOfferId !== null && offerOptions.some((o) => o.speciesId === selectedOfferId)) {
      return selectedOfferId;
    }
    return offerOptions[0]?.speciesId ?? null;
  }, [selectedOfferId, offerOptions]);

  const effectiveOfferQty = effectiveOfferId !== null ? (activeCopyMap[effectiveOfferId] ?? 0) : 0;

  // Market: non-legendary targets
  const allNonLegendary = useMemo(
    () => POKEDEX_LIST.filter((sp) => !sp.isLegendary && !sp.isMythical),
    []
  );

  const filteredTargets = useMemo(() => {
    const q = wantSearch.trim().toLowerCase();
    return allNonLegendary.filter((sp) => {
      if (wantFilter === 'wishlist' && !wishlistSet.has(sp.id)) return false;
      if (wantFilter === 'missing') {
        const entry = state.pokedex[sp.id];
        if (pool === 'shiny' ? entry?.shinyCaught : entry?.caught) return false;
      }
      if (q) {
        return sp.name.toLowerCase().includes(q) || String(sp.id).includes(q);
      }
      return true;
    });
  }, [allNonLegendary, wantFilter, wantSearch, wishlistSet, state.pokedex, pool]);

  const effectiveWantId = useMemo(() => {
    if (selectedWantId !== null && POKEDEX[selectedWantId] && !POKEDEX[selectedWantId].isLegendary && !POKEDEX[selectedWantId].isMythical) {
      return selectedWantId;
    }
    return filteredTargets.find((sp) => sp.id !== effectiveOfferId)?.id ?? filteredTargets[0]?.id ?? null;
  }, [selectedWantId, filteredTargets, effectiveOfferId]);

  const offerCost =
    effectiveOfferId !== null && effectiveWantId !== null
      ? getMarketOfferCost(effectiveOfferId, effectiveWantId, pool)
      : 0;

  const coinFee =
    effectiveOfferId !== null && effectiveWantId !== null
      ? getMarketOfferCoinFee(effectiveOfferId, effectiveWantId, pool)
      : 0;

  const canCreateOrder =
    Boolean(onCreateMarketOrder) &&
    orders.length < TRADE_MARKET_MAX_ORDERS &&
    effectiveOfferId !== null &&
    effectiveWantId !== null &&
    effectiveOfferId !== effectiveWantId &&
    effectiveOfferQty >= offerCost &&
    state.coins >= coinFee;

  const handleClaimOrder = (orderId: string) => {
    if (!onClaimMarketOrder) return;
    const res = onClaimMarketOrder(orderId);
    if (!res) return;
    if (res.shiny) {
      playShinySparkleSfx(state.soundEnabled);
    } else {
      playCatchSuccessSfx(res.wasNewDex, state.soundEnabled);
    }
  };

  // Wonder Trade box eligibility
  const partySet = useMemo(() => new Set(state.partyUids), [state.partyUids]);
  const daycareSet = useMemo(
    () =>
      new Set([
        ...(state.daycare?.slotUids ?? []),
        ...(state.daycare?.dittoUid ? [state.daycare.dittoUid] : []),
        ...(state.daycare?.helperUids ?? []),
      ]),
    [state.daycare?.slotUids, state.daycare?.dittoUid, state.daycare?.helperUids]
  );

  const eligibleBox = useMemo(() => {
    return state.collection
      .filter((p) => !partySet.has(p.uid) && !daycareSet.has(p.uid) && !p.locked)
      .sort((a, b) => {
        const aHas = (tradeCopies[a.speciesId] ?? 0) > 0 ? 1 : 0;
        const bHas = (tradeCopies[b.speciesId] ?? 0) > 0 ? 1 : 0;
        if (aHas !== bHas) return bHas - aHas;
        return computePokemonStats(a).power - computePokemonStats(b).power;
      });
  }, [state.collection, partySet, daycareSet, tradeCopies]);

  const selectedMon = useMemo(
    () => eligibleBox.find((p) => p.uid === selectedUid) ?? eligibleBox[0] ?? null,
    [eligibleBox, selectedUid]
  );
  const selectedMonCopies = selectedMon ? (tradeCopies[selectedMon.speciesId] ?? 0) : 0;

  const charges = state.wonderTradeCharges ?? WONDER_TRADE_MAX_CHARGES;
  const pity = state.wonderTradePity ?? 0;
  const history = state.wonderTradeHistory ?? [];
  const totalTrades = state.stats.totalWonderTrades ?? history.length;

  const canPayNormal = charges > 0 || state.coins >= WONDER_TRADE_COIN_COST;
  const canPayPremium = state.raidTickets > 0 || state.coins >= WONDER_TRADE_PREMIUM_COIN_COST;

  const handleSelectLowest = () => {
    const firstWithCopy = eligibleBox.find((p) => (tradeCopies[p.speciesId] ?? 0) > 0);
    const pick = firstWithCopy ?? eligibleBox[0];
    if (pick) setSelectedUid(pick.uid);
  };

  const handleTrade = (tier: 'normal' | 'premium') => {
    if (trading || !selectedMon || selectedMonCopies < 1) return;
    if (tier === 'normal' && !canPayNormal) return;
    if (tier === 'premium' && !canPayPremium) return;

    const uidToTrade = selectedMon.uid;
    setTrading(true);
    setLastRecord(null);
    playBallShakeSfx(state.soundEnabled);

    timerRef.current = window.setTimeout(() => {
      const rec = onWonderTrade(uidToTrade, tier);
      setTrading(false);
      if (rec) {
        setLastRecord(rec);
        if (rec.receivedShiny) {
          playShinySparkleSfx(state.soundEnabled);
        } else {
          playCatchSuccessSfx(rec.wasNewDex, state.soundEnabled);
        }
      }
    }, 950);
  };

  const receivedSp = lastRecord ? POKEDEX[lastRecord.receivedSpeciesId] : null;
  const sentStats = selectedMon ? computePokemonStats(selectedMon) : null;
  const offerSp = effectiveOfferId !== null ? POKEDEX[effectiveOfferId] : null;
  const wantSp = effectiveWantId !== null ? POKEDEX[effectiveWantId] : null;
  const visibleTargets = filteredTargets.slice(0, targetLimit);

  return (
    <div className="flex flex-col gap-2.5">
      {/* Hourly Market Mood & Banked Copies Header */}
      <section className="poke-card-active rounded-2xl p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-black text-sky-200 flex items-center gap-1.5 flex-wrap">
              <span>
                {mood.icon} {mood.label}
              </span>
              {mood.speedMult !== 1 && (
                <span
                  className={`px-1.5 py-[0.5px] rounded-full border text-[9px] font-black tabular-nums ${
                    mood.speedMult < 1
                      ? 'bg-amber-400/20 border-amber-400/50 text-amber-200'
                      : 'bg-slate-700/50 border-white/15 text-slate-300'
                  }`}
                >
                  耗时 ×{mood.speedMult}
                </span>
              )}
            </div>
            <div className="mt-0.5 text-[9.5px] text-slate-300 leading-snug">{mood.desc}</div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-[11px] font-black text-amber-300 tabular-nums">
              我的订单 {orders.length}/{TRADE_MARKET_MAX_ORDERS}
            </div>
            <div className="text-[9px] text-slate-300 tabular-nums mt-0.5">
              多余体 ×{totalNormalCopies} · ✨×{totalShinyCopies}
            </div>
          </div>
        </div>

        <div className="mt-2 px-2 py-1 rounded-xl bg-emerald-500/12 border border-emerald-400/40 text-[9.5px] font-bold text-emerald-100 leading-snug">
          普通宠最多保留 {NORMAL_TRADE_COPY_CAP} 只多余体（再多自动喂作家族经验/糖果），闪光多余体最多可存 {SHINY_TRADE_COPY_CAP} 只/种，绝不扣本体星级！
        </div>
      </section>

      {/* Active Orders Strip */}
      <section className="poke-card rounded-2xl p-2.5">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[11px] font-black text-white">
            📋 进行中挂单 ({orders.length}/{TRADE_MARKET_MAX_ORDERS})
          </span>
          {completedOrderCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-400/25 border border-amber-400/60 text-[9px] font-black text-amber-200 animate-pulse tabular-nums">
              {completedOrderCount} 单待领取
            </span>
          )}
        </div>

        {orders.length === 0 ? (
          <div className="py-2.5 px-2 rounded-xl bg-black/30 border border-dashed border-white/10 text-center text-[9.5px] text-slate-400">
            暂无挂单 · 在下方「全球市场」上架多余体换取心仪宝可梦
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {orders.map((order) => {
              const oName = POKEDEX[order.offerSpeciesId]?.name ?? `#${order.offerSpeciesId}`;
              const wName = POKEDEX[order.wantSpeciesId]?.name ?? `#${order.wantSpeciesId}`;
              const pct = order.completed
                ? 100
                : Math.min(100, (order.elapsedMs / Math.max(1, order.durationMs)) * 100);
              const remainMs = Math.max(0, order.durationMs - order.elapsedMs);
              const isShinyPool = order.pool === 'shiny';
              return (
                <div
                  key={order.id}
                  className={`p-2 rounded-xl border flex flex-col gap-1.5 ${
                    order.completed
                      ? 'bg-amber-400/12 border-amber-400/70 shadow-[0_0_12px_rgba(251,191,36,0.18)]'
                      : 'bg-black/35 border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 min-w-0">
                      <div className="relative shrink-0">
                        <PokemonSprite
                          speciesId={order.offerSpeciesId}
                          shiny={isShinyPool}
                          size={30}
                        />
                        <span className="absolute -bottom-0.5 -right-1 px-1 rounded bg-slate-950/90 border border-white/15 text-[7.5px] font-black text-amber-200 tabular-nums leading-tight">
                          ×{order.offerQty}
                        </span>
                      </div>
                      <ArrowLeftRight className="w-3 h-3 text-sky-400 shrink-0" />
                      <PokemonSprite
                        speciesId={order.wantSpeciesId}
                        shiny={isShinyPool}
                        size={30}
                      />
                      <div className="min-w-0 ml-0.5">
                        <div className="text-[10px] font-black text-white truncate">
                          {isShinyPool ? '✨' : ''}
                          {oName} → {isShinyPool ? '✨' : ''}
                          {wName}
                        </div>
                        <div className="text-[8.5px] text-slate-400 truncate tabular-nums">
                          {order.completed
                            ? `匹配完成 · ${order.partnerRegion}·${order.partnerName}`
                            : `撮合中 · 剩余 ${formatCountdown(remainMs)}`}
                        </div>
                      </div>
                    </div>

                    {order.completed ? (
                      <button
                        type="button"
                        onClick={() => handleClaimOrder(order.id)}
                        className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-300 to-orange-300 text-slate-950 text-[10px] font-black shrink-0 shadow-[0_0_14px_rgba(251,191,36,0.55)] animate-pulse active:scale-95"
                      >
                        🎁 领取成交
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onCancelMarketOrder?.(order.id)}
                        className="px-2 py-1 rounded-lg bg-rose-500/18 border border-rose-400/45 text-[9.5px] font-black text-rose-200 shrink-0 active:scale-95"
                      >
                        撤单退回
                      </button>
                    )}
                  </div>

                  <div className="h-1.5 rounded-full bg-black/55 overflow-hidden border border-white/8">
                    <div
                      className={`h-full transition-all ${
                        order.completed
                          ? 'bg-gradient-to-r from-amber-300 to-emerald-300'
                          : 'bg-gradient-to-r from-sky-400 to-cyan-300'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 2-Tab Switcher: 全球市场 vs 奇迹盲盒 */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-900/90 border border-white/10">
        <button
          type="button"
          onClick={() => setMode('market')}
          className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 transition ${
            mode === 'market'
              ? 'bg-emerald-500/22 border border-emerald-400/60 text-emerald-100'
              : 'text-slate-400'
          }`}
        >
          <Store className="w-3.5 h-3.5" />
          🏪 全球市场
        </button>
        <button
          type="button"
          onClick={() => setMode('wonder')}
          className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 transition ${
            mode === 'wonder'
              ? 'bg-sky-500/22 border border-sky-400/60 text-sky-100'
              : 'text-slate-400'
          }`}
        >
          <Globe className="w-3.5 h-3.5" />
          🌐 奇迹盲盒
          <span className="px-1 rounded-full bg-sky-400/25 text-sky-100 text-[8.5px] font-black tabular-nums">
            {charges}
          </span>
        </button>
      </div>

      {mode === 'market' ? (
        <section className="poke-card rounded-2xl p-2.5 flex flex-col gap-2.5">
          {/* Pool Toggle */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setPool('normal')}
              className={`py-1.5 px-2 rounded-xl border text-[10px] font-black transition active:scale-95 tabular-nums ${
                pool === 'normal'
                  ? 'bg-sky-500/22 border-sky-400/60 text-sky-100'
                  : 'bg-black/30 border-white/10 text-slate-400'
              }`}
            >
              普通交换池 (×{totalNormalCopies})
            </button>
            <button
              type="button"
              onClick={() => setPool('shiny')}
              className={`py-1.5 px-2 rounded-xl border text-[10px] font-black transition active:scale-95 tabular-nums ${
                pool === 'shiny'
                  ? 'bg-amber-400/22 border-amber-400/70 text-amber-100'
                  : 'bg-black/30 border-white/10 text-slate-400'
              }`}
            >
              ✨ 闪光交换池 (1换1必闪)
            </button>
          </div>

          {/* 2-Column Picker: Offer (Left) / Want (Right) */}
          <div className="grid grid-cols-2 gap-2">
            {/* Left: Offer banked copies */}
            <div className="flex flex-col gap-1.5 min-w-0">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10.5px] font-black text-amber-200 truncate">
                  出让多余体
                </span>
                <span className="text-[9px] text-slate-400 tabular-nums shrink-0">
                  {offerOptions.length} 种
                </span>
              </div>

              {offerOptions.length === 0 ? (
                <div className="h-[250px] p-2 rounded-xl bg-black/30 border border-dashed border-white/10 flex flex-col items-center justify-center text-center text-[9.5px] text-slate-400 leading-relaxed">
                  <span>
                    暂无{pool === 'shiny' ? '✨闪光' : '普通'}多余体库存
                  </span>
                  <span className="mt-1 text-[8.5px] text-slate-500">
                    ★10 满星后重复捕获/孵蛋自动存入
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-1 max-h-[250px] overflow-y-auto poke-scroll pr-0.5">
                  {offerOptions.map(({ speciesId, qty }) => {
                    const sp = POKEDEX[speciesId];
                    const active = effectiveOfferId === speciesId;
                    return (
                      <button
                        key={speciesId}
                        type="button"
                        onClick={() => setSelectedOfferId(speciesId)}
                        className={`relative p-1 rounded-xl border flex flex-col items-center transition active:scale-95 ${
                          active
                            ? pool === 'shiny'
                              ? 'bg-amber-400/22 border-amber-400'
                              : 'bg-sky-500/22 border-sky-400'
                            : 'bg-black/35 border-white/8'
                        }`}
                      >
                        <span className="absolute top-0.5 right-0.5 px-1 rounded bg-slate-950/90 border border-white/15 text-[8px] font-black text-amber-200 tabular-nums leading-tight">
                          ×{qty}
                        </span>
                        <PokemonSprite
                          speciesId={speciesId}
                          shiny={pool === 'shiny'}
                          size={34}
                        />
                        <span className="text-[8.5px] font-bold text-slate-100 truncate max-w-full leading-tight">
                          {sp?.name ?? `#${speciesId}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right: Want target */}
            <div className="flex flex-col gap-1.5 min-w-0">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10.5px] font-black text-emerald-200 truncate">
                  想要目标
                </span>
                <span className="text-[9px] text-rose-300 font-bold tabular-nums shrink-0">
                  ♥ {wishlist.length}/{TRADE_WISHLIST_MAX}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-0.5">
                {(
                  [
                    ['wishlist', '心愿单'],
                    ['missing', '未收录'],
                    ['all', '全部'],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setWantFilter(k)}
                    className={`py-1 px-0.5 rounded-lg border text-[8.5px] font-black transition ${
                      wantFilter === k
                        ? 'bg-emerald-500/22 border-emerald-400/60 text-emerald-100'
                        : 'bg-black/30 border-white/10 text-slate-400'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={wantSearch}
                  onChange={(e) => setWantSearch(e.target.value)}
                  placeholder="搜名称/编号"
                  className="w-full pl-6 pr-2 py-1 rounded-lg bg-black/40 border border-white/12 text-[9.5px] text-white placeholder:text-slate-500 outline-none focus:border-emerald-400/60"
                />
              </div>

              {filteredTargets.length === 0 ? (
                <div className="h-[192px] p-2 rounded-xl bg-black/30 border border-dashed border-white/10 flex items-center justify-center text-center text-[9.5px] text-slate-400 leading-relaxed">
                  {wantFilter === 'wishlist'
                    ? '心愿单为空 · 点目标右上角 ♥ 添加'
                    : '暂无匹配的非传说目标'}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-1 max-h-[192px] overflow-y-auto poke-scroll pr-0.5">
                  {visibleTargets.map((sp) => {
                    const active = effectiveWantId === sp.id;
                    const wished = wishlistSet.has(sp.id);
                    const caught = pool === 'shiny' ? Boolean(state.pokedex[sp.id]?.shinyCaught) : Boolean(state.pokedex[sp.id]?.caught);
                    return (
                      <div
                        key={sp.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedWantId(sp.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedWantId(sp.id);
                          }
                        }}
                        className={`relative p-1 rounded-xl border flex flex-col items-center cursor-pointer transition active:scale-95 ${
                          active
                            ? 'bg-emerald-500/22 border-emerald-400'
                            : 'bg-black/35 border-white/8'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleWishlist?.(sp.id);
                          }}
                          title={wished ? '移出心愿单' : '加入心愿单'}
                          className={`absolute top-0.5 right-0.5 p-0.5 rounded leading-none active:scale-90 ${
                            wished ? 'text-rose-400' : 'text-slate-500 hover:text-rose-300'
                          }`}
                        >
                          <Heart
                            className="w-3 h-3"
                            fill={wished ? 'currentColor' : 'none'}
                          />
                        </button>
                        {!caught && (
                          <span className="absolute top-0.5 left-0.5 px-1 rounded bg-sky-400/85 text-slate-950 text-[7px] font-black leading-tight">
                            新
                          </span>
                        )}
                        <PokemonSprite
                          speciesId={sp.id}
                          shiny={pool === 'shiny'}
                          size={34}
                        />
                        <span className="text-[8.5px] font-bold text-slate-100 truncate max-w-full leading-tight">
                          {sp.name}
                        </span>
                      </div>
                    );
                  })}
                  {filteredTargets.length > targetLimit && (
                    <button
                      type="button"
                      onClick={() => setTargetLimit((n) => n + 60)}
                      className="col-span-2 py-1.5 rounded-lg bg-white/8 border border-white/12 text-[9px] font-bold text-slate-200 active:scale-95"
                    >
                      显示更多 ({filteredTargets.length - targetLimit} 只)
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Live Cost Summary Bar & Submit */}
          <div className="p-2.5 rounded-xl bg-black/40 border border-white/10 flex flex-col gap-2">
            {offerSp && wantSp ? (
              <div className="flex flex-col gap-1 text-[10px] leading-snug">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 font-bold">
                    <span
                      className={
                        effectiveOfferId === effectiveWantId
                          ? 'text-rose-300'
                          : effectiveOfferQty >= offerCost
                            ? 'text-emerald-300'
                            : 'text-rose-300'
                      }
                    >
                      {effectiveOfferId === effectiveWantId
                        ? '请选择与出让宠不同的目标宝可梦'
                        : `消耗 ${offerCost} 只【${pool === 'shiny' ? '✨' : ''}${offerSp.name}】多余体 → 换取【${pool === 'shiny' ? '✨' : ''}${wantSp.name}】`}
                    </span>
                  </div>
                  <span
                    className={`text-[9.5px] font-black tabular-nums shrink-0 ${
                      effectiveOfferQty >= offerCost ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    库存 {effectiveOfferQty}/{offerCost}
                  </span>
                </div>
                {coinFee > 0 && (
                  <div className="flex items-center justify-between gap-2 text-[9.5px] font-bold tabular-nums">
                    <span className={state.coins >= coinFee ? 'text-amber-300' : 'text-rose-300'}>
                      +{coinFee.toLocaleString()} 金币跨档手续费
                    </span>
                    <span className={state.coins >= coinFee ? 'text-slate-300' : 'text-rose-300'}>
                      持有 {state.coins.toLocaleString()}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-[10px] text-slate-400 text-center">
                {!offerSp
                  ? `请先存入${pool === 'shiny' ? '✨闪光' : '普通'}多余体`
                  : '请在右侧选择想要的目标宝可梦'}
              </div>
            )}

            <button
              type="button"
              disabled={!canCreateOrder}
              onClick={() => {
                if (effectiveOfferId === null || effectiveWantId === null) return;
                onCreateMarketOrder?.(pool, effectiveOfferId, effectiveWantId);
              }}
              className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-400 to-sky-400 disabled:opacity-40 text-slate-950 font-black text-[11px] flex items-center justify-center gap-1 active:scale-[0.98]"
            >
              {orders.length >= TRADE_MARKET_MAX_ORDERS
                ? `挂单已满 (${orders.length}/${TRADE_MARKET_MAX_ORDERS})`
                : coinFee > 0 && state.coins < coinFee
                  ? `金币不足 (需 ${coinFee.toLocaleString()} 手续费)`
                  : '📤 挂单上架'}
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Wonder Trade Pity & Charges Card */}
          <section className="poke-card rounded-2xl p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-black text-sky-200 flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-sky-300" />
                  奇迹盲盒交换
                </div>
                <div className="mt-0.5 text-[10px] text-slate-300 tabular-nums">
                  仅消耗 1 只真实多余体 + 免费充能/金币，不扣本体星级 · 累计 {totalTrades} 次
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-xs font-black text-amber-300 tabular-nums">
                  ⚡ {charges}/{WONDER_TRADE_MAX_CHARGES}
                </div>
                <div className="text-[9px] text-slate-400 tabular-nums">
                  {charges < WONDER_TRADE_MAX_CHARGES
                    ? `${formatCountdown(state.wonderTradeCooldownMs ?? 120_000)} +1`
                    : '免费充能已满'}
                </div>
              </div>
            </div>

            <div className="mt-2.5">
              <div className="flex items-center justify-between text-[9.5px] mb-1">
                <span className="text-purple-200 font-bold flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-300" />
                  保底进度：满 {WONDER_TRADE_PITY_TARGET} 次必出高稀有御三家/准神 + 3×闪光率
                </span>
                <span className="font-black text-amber-300 tabular-nums">
                  {pity}/{WONDER_TRADE_PITY_TARGET}
                </span>
              </div>
              <div className="h-2 rounded-full bg-black/50 overflow-hidden border border-white/10">
                <div
                  className="h-full bg-gradient-to-r from-sky-400 via-purple-400 to-amber-300 transition-all"
                  style={{
                    width: `${Math.min(100, (pity / WONDER_TRADE_PITY_TARGET) * 100)}%`,
                  }}
                />
              </div>
            </div>
          </section>

          {/* Trade Stage */}
          <section className="poke-card rounded-2xl p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-black text-white">交换传输台</span>
              {eligibleBox.length > 0 && (
                <button
                  type="button"
                  disabled={trading}
                  onClick={handleSelectLowest}
                  className="px-2 py-1 rounded-lg bg-amber-400/18 border border-amber-400/45 disabled:opacity-40 text-[9.5px] font-black text-amber-200 flex items-center gap-1 active:scale-95"
                >
                  <Zap className="w-3 h-3" />
                  优先选有多余体
                </button>
              )}
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              {/* Left: Outgoing Pokémon */}
              <div className="p-2 rounded-2xl bg-black/40 border border-white/10 min-h-[118px] flex flex-col items-center justify-center text-center">
                {selectedMon && sentStats ? (
                  <>
                    <span
                      className={`text-[8.5px] font-bold mb-0.5 tabular-nums ${
                        selectedMonCopies > 0 ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {selectedMonCopies > 0
                        ? `多余体 ×${selectedMonCopies}（耗1）`
                        : '暂无多余体'}
                    </span>
                    <PokemonSprite
                      speciesId={selectedMon.speciesId}
                      megaId={selectedMon.megaId}
                      formId={selectedMon.formId}
                      shiny={Boolean(selectedMon.shiny && !selectedMon.useNormalVisual)}
                      size={56}
                    />
                    <div className="text-[11px] font-black text-white truncate max-w-full">
                      {selectedMon.shiny ? '✨ ' : ''}
                      {sentStats.name}
                    </div>
                    <div className="text-[9px] text-slate-300 tabular-nums">
                      Lv.{selectedMon.level} · ★{selectedMon.stars} 不扣星
                    </div>
                  </>
                ) : (
                  <div className="text-[10px] text-slate-500 leading-relaxed px-1">
                    暂无可选宝可梦
                  </div>
                )}
              </div>

              {/* Center: Transfer Status */}
              <div className="flex flex-col items-center justify-center w-14 text-center">
                {trading ? (
                  <>
                    <div className="animate-spin">
                      <PokeballIcon ballId="ultra" size={28} />
                    </div>
                    <span className="mt-1.5 text-[8.5px] font-bold text-sky-300 leading-tight">
                      跨地区连线交换中...
                    </span>
                  </>
                ) : (
                  <div className="w-9 h-9 rounded-full bg-sky-500/18 border border-sky-400/45 flex items-center justify-center text-sky-300 animate-pulse">
                    <ArrowLeftRight className="w-4 h-4" />
                  </div>
                )}
              </div>

              {/* Right: Incoming Mystery / Reveal */}
              <div
                className={`p-2 rounded-2xl border min-h-[118px] flex flex-col items-center justify-center text-center ${
                  lastRecord?.receivedShiny
                    ? 'bg-amber-400/15 border-amber-400/70'
                    : lastRecord
                      ? 'bg-sky-500/12 border-sky-400/50'
                      : 'bg-black/40 border-dashed border-white/15'
                }`}
              >
                {lastRecord && receivedSp ? (
                  <>
                    <span className="text-[8px] text-sky-200 font-bold truncate max-w-full">
                      {lastRecord.partnerRegion}·{lastRecord.partnerName}
                    </span>
                    <div className="my-0.5">
                      <PokemonSprite
                        speciesId={lastRecord.receivedSpeciesId}
                        shiny={lastRecord.receivedShiny}
                        size={56}
                      />
                    </div>
                    <div className="text-[11px] font-black text-white truncate max-w-full">
                      {lastRecord.receivedShiny ? '✨ ' : ''}
                      {receivedSp.name}
                    </div>
                    <div className="mt-0.5 flex flex-wrap justify-center gap-0.5 text-[8px] font-black">
                      <span className="text-slate-300 tabular-nums">
                        Lv.{lastRecord.receivedLevel}
                      </span>
                      {lastRecord.receivedShiny && (
                        <span className="px-1 rounded bg-amber-400/25 text-amber-200">
                          ✨ 闪光!
                        </span>
                      )}
                      {lastRecord.wasNewDex && (
                        <span className="px-1 rounded bg-emerald-500/25 text-emerald-200">
                          📖 新图鉴!
                        </span>
                      )}
                      {lastRecord.wasFusion && (
                        <span className="px-1 rounded bg-purple-500/25 text-purple-200">
                          ★融合升星!
                        </span>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-sky-500/25 to-purple-500/25 border border-white/15 flex items-center justify-center text-xl font-black text-sky-200">
                      ?
                    </div>
                    <span className="mt-1.5 text-[9.5px] font-bold text-slate-400">
                      {trading ? '信号传输中' : '等待奇迹降临'}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Trade Buttons */}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={trading || !selectedMon || selectedMonCopies < 1 || !canPayNormal}
                onClick={() => handleTrade('normal')}
                className="py-2.5 px-2 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 disabled:opacity-40 text-slate-950 font-black text-[11px] flex flex-col items-center justify-center gap-0.5 active:scale-95"
              >
                <span>🌐 标准奇迹交换</span>
                <span className="text-[9px] font-bold opacity-85 tabular-nums">
                  {selectedMonCopies < 1
                    ? '需多余体 ≥1'
                    : charges > 0
                      ? '1 多余体 + 1 充能'
                      : `1 多余体 + ${WONDER_TRADE_COIN_COST} 金币`}
                </span>
              </button>

              <button
                type="button"
                disabled={trading || !selectedMon || selectedMonCopies < 1 || !canPayPremium}
                onClick={() => handleTrade('premium')}
                className="py-2.5 px-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 disabled:opacity-40 text-slate-950 font-black text-[11px] flex flex-col items-center justify-center gap-0.5 active:scale-95"
              >
                <span>🌟 高级精选交换</span>
                <span className="text-[9px] font-bold opacity-85 tabular-nums">
                  {selectedMonCopies < 1
                    ? '需多余体 ≥1'
                    : state.raidTickets > 0
                      ? '1 多余体 + 1 团体战券'
                      : `1 多余体 + ${WONDER_TRADE_PREMIUM_COIN_COST} 金币`}
                </span>
              </button>
            </div>
          </section>

          {/* Eligible Box Grid */}
          <section className="poke-card rounded-2xl p-2.5">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-xs font-extrabold text-white">
                盲盒参照与多余体资格 ({eligibleBox.length} 只)
              </span>
              <span className="text-[9.5px] font-bold text-amber-300 tabular-nums">
                普通多余体 ×{totalNormalCopies}
              </span>
            </div>
            <p className="text-[9.5px] text-slate-400 mb-2 leading-snug">
              仅消耗 1 只真实多余体 + 免费充能/金币，不扣本体星级（优先显示有多余体库存的宝可梦）
            </p>

            {eligibleBox.length === 0 ? (
              <div className="py-6 px-3 text-center text-[10.5px] text-slate-400 rounded-xl bg-black/30 border border-dashed border-white/10 leading-relaxed">
                暂无空闲未锁定宝可梦可供参照（请先解锁一只箱子里的宝可梦或从队伍/培育屋移出）
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-1.5 max-h-[220px] overflow-y-auto poke-scroll">
                {eligibleBox.map((mon) => {
                  const st = computePokemonStats(mon);
                  const active = selectedMon?.uid === mon.uid;
                  const copies = tradeCopies[mon.speciesId] ?? 0;
                  return (
                    <button
                      key={mon.uid}
                      type="button"
                      disabled={trading}
                      onClick={() => setSelectedUid(mon.uid)}
                      className={`p-1.5 rounded-xl border flex flex-col items-center transition active:scale-95 disabled:opacity-50 ${
                        active
                          ? 'bg-sky-400/20 border-sky-400'
                          : copies > 0
                            ? 'bg-emerald-500/10 border-emerald-400/35'
                            : 'bg-black/35 border-white/8 opacity-75'
                      }`}
                    >
                      <PokemonSprite
                        speciesId={mon.speciesId}
                        megaId={mon.megaId}
                        formId={mon.formId}
                        shiny={Boolean(mon.shiny && !mon.useNormalVisual)}
                        size={38}
                      />
                      <span className="text-[9px] font-bold text-slate-100 truncate max-w-full leading-tight">
                        {st.name}
                      </span>
                      <span className="text-[8px] text-slate-400 tabular-nums">
                        Lv.{mon.level} ★{mon.stars}
                      </span>
                      <span
                        className={`text-[7.5px] font-bold tabular-nums ${
                          copies > 0 ? 'text-emerald-300' : 'text-slate-500'
                        }`}
                      >
                        {copies > 0 ? `多余体 ×${copies}` : '无多余体'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Recent 10 History */}
          <section className="poke-card rounded-2xl p-2.5">
            <div className="text-xs font-extrabold text-amber-200 mb-2">
              📜 最近交换记录 ({Math.min(10, history.length)})
            </div>
            {history.length === 0 ? (
              <div className="py-3 text-center text-[10px] text-slate-500">暂无交换记录</div>
            ) : (
              <div className="flex flex-col gap-1.5 max-h-[190px] overflow-y-auto poke-scroll">
                {history.slice(0, 10).map((rec) => {
                  const sName = POKEDEX[rec.sentSpeciesId]?.name ?? `#${rec.sentSpeciesId}`;
                  const rName =
                    POKEDEX[rec.receivedSpeciesId]?.name ?? `#${rec.receivedSpeciesId}`;
                  return (
                    <div
                      key={rec.id}
                      className="px-2 py-1.5 rounded-xl bg-black/35 border border-white/8 flex items-center justify-between gap-2 text-[10px]"
                    >
                      <div className="min-w-0 truncate text-slate-200">
                        <span>
                          {rec.sentShiny ? '✨' : ''}
                          {sName}
                        </span>
                        <span className="mx-1 text-sky-400 font-black">→</span>
                        <span
                          className={
                            rec.receivedShiny
                              ? 'text-amber-300 font-black'
                              : 'font-bold text-white'
                          }
                        >
                          {rec.receivedShiny ? '✨' : ''}
                          {rName}
                        </span>
                        <span className="ml-1 text-[9px] text-slate-400">
                          Lv.{rec.receivedLevel}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0 text-[9px]">
                        {rec.wasNewDex && (
                          <span className="px-1 rounded bg-emerald-500/20 text-emerald-200 font-bold">
                            新
                          </span>
                        )}
                        {rec.wasFusion && (
                          <span className="px-1 rounded bg-purple-500/20 text-purple-200 font-bold">
                            融合
                          </span>
                        )}
                        <span className="text-slate-400">来自 {rec.partnerName}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
