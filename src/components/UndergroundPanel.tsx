import { Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { POKEDEX } from '../data/pokedex';
import { TYPE_META } from '../data/types';
import { playCatchSuccessSfx, playShinySparkleSfx } from '../engine/soundFx';
import { computePokemonStats } from '../engine/stats';
import {
  ARCEUS_PLATE_TYPES,
  EXPEDITION_MAX_SLOTS,
  EXPEDITION_ROUTES,
  EXPEDITION_ROUTE_MAP,
  FOSSIL_DEFS,
  FOSSIL_MAP,
  GEM_SHOP_REROLL_COIN_COST,
  GEODE_DEFS,
  THEME_REROLL_SHARD_COST,
  UNDERGROUND_MAX_LAYER,
  buyUndergroundGemShopOffer,
  compareMainPartyForRoute,
  countPreferredTypeMatches,
  getArceusPlateBonusPct,
  getExpeditionBusyUids,
  getRecommendedUndergroundCandidates,
  getUndergroundDepthMult,
  getUndergroundGemShopOffers,
  getUndergroundTheme,
  openAllGeodes,
  openGeode,
  pickIdleExpeditionTeam,
  rerollUndergroundGemShop,
  rerollUndergroundTheme,
} from '../engine/underground';
import type { GameState, OwnedPokemon } from '../types/game';
import { PokemonSprite } from './PokemonSprite';

export interface UndergroundPanelProps {
  state: GameState;
  onDigTile?: (index: number, tool: 'pickaxe' | 'hammer') => void;
  onNextLayer?: () => void;
  onReviveFossil: (
    fossilId: string
  ) => { speciesId: number; shiny: boolean; wasNewDex: boolean; wasFusion: boolean } | null;
  onStartExpedition?: (routeId: string, partyUids: string[]) => void;
  onClaimExpedition?: (runId: string) => void;
  onToggleAutoRepeatExpeditions?: () => void;
  onCraftSupremeGem?: () => void;
  onShatterGem?: () => void;
  onCraftShardsCandy?: () => void;
  onUpdateState?: (nextState: GameState) => void;
}

interface ReviveBannerState {
  fossilId: string;
  speciesId: number;
  shiny: boolean;
  wasNewDex: boolean;
  wasFusion: boolean;
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return min > 0 ? `${min}:${sec.toString().padStart(2, '0')}` : `${sec}s`;
}

export function UndergroundPanel({
  state,
  onReviveFossil,
  onStartExpedition,
  onClaimExpedition,
  onToggleAutoRepeatExpeditions,
  onCraftSupremeGem,
  onShatterGem,
  onCraftShardsCandy,
  onUpdateState,
}: UndergroundPanelProps) {
  const ug = state.underground;
  const layer = Math.max(1, ug?.layer ?? 1);
  const theme = getUndergroundTheme(layer, ug?.themeOverrideId);
  const depthMult = getUndergroundDepthMult(layer);
  const gemShards = Math.max(0, ug?.gemShards ?? 0);
  const legendaryGems = Math.max(0, ug?.legendaryGems ?? 0);
  const platesOwned = ug?.arceusPlates ?? [];
  const plateBonusPct = Math.round(getArceusPlateBonusPct(state) * 100);
  const geodesStock = ug?.geodes ?? {};
  const totalGeodes = GEODE_DEFS.reduce((s, d) => s + (geodesStock[d.tier] ?? 0), 0);
  const gemShopOffers = getUndergroundGemShopOffers(state);
  const fossils = ug?.fossils ?? {};
  const totalFossilStock = FOSSIL_DEFS.reduce(
    (sum, def) => sum + Math.max(0, fossils[def.id] ?? 0),
    0
  );

  const [reviveBanner, setReviveBanner] = useState<ReviveBannerState | null>(null);
  const [claimToast, setClaimToast] = useState<string | null>(null);
  const [fossilsExpanded, setFossilsExpanded] = useState<boolean>(totalFossilStock > 0);
  const awaitingClaimLogIdRef = useRef<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!awaitingClaimLogIdRef.current) return;
    const prevTopId = awaitingClaimLogIdRef.current;
    const latestExpLog = state.logs.find(
      (l) => l.text.startsWith('🎁 远征归来！') && l.id !== prevTopId
    );
    if (latestExpLog) {
      awaitingClaimLogIdRef.current = null;
      setClaimToast(latestExpLog.text);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setClaimToast(null);
      }, 5500);
    }
  }, [state.logs]);

  const activeRuns = ug?.expeditions ?? [];
  const readyRunCount = activeRuns.filter((r) => r.completed).length;

  const monByUid = useMemo(() => {
    const map = new Map<string, OwnedPokemon>();
    for (const mon of state.collection) {
      map.set(mon.uid, mon);
    }
    return map;
  }, [state.collection]);

  const busyCount = useMemo(() => getExpeditionBusyUids(state).size, [state]);
  const idleCount = Math.max(0, state.collection.length - busyCount);

  const handleRevive = (fossilId: string) => {
    const res = onReviveFossil(fossilId);
    if (!res) return;
    setReviveBanner({
      fossilId,
      speciesId: res.speciesId,
      shiny: res.shiny,
      wasNewDex: res.wasNewDex,
      wasFusion: res.wasFusion,
    });
    if (res.shiny) {
      playShinySparkleSfx(state.soundEnabled);
    } else {
      playCatchSuccessSfx(res.wasNewDex, state.soundEnabled);
    }
  };

  const handleClaim = (runId: string) => {
    if (!onClaimExpedition) return;
    const prevTop = state.logs.find((l) => l.text.startsWith('🎁 远征归来！'));
    awaitingClaimLogIdRef.current = prevTop?.id ?? '__none__';
    onClaimExpedition(runId);
    playCatchSuccessSfx(false, state.soundEnabled);
    if (!claimToast) {
      setClaimToast('🎁 正在领取远征战利品…');
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setClaimToast(null);
      }, 4500);
    }
  };

  const bannerSpecies = reviveBanner ? POKEDEX[reviveBanner.speciesId] : undefined;

  return (
    <div className="flex flex-col gap-2.5">
      {/* 1. Underground Auto Expedition Header */}
      <section
        className="rounded-2xl p-3 border border-cyan-500/35"
        style={{
          background:
            'linear-gradient(135deg, rgba(14,116,144,0.38) 0%, rgba(15,23,42,0.94) 55%, rgba(6,78,59,0.32) 100%)',
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-black text-cyan-100 flex items-center gap-1.5 flex-wrap">
              <span>🧭 地下自动远征派遣</span>
              <span
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-black border"
                style={{
                  color: theme.accent,
                  borderColor: `${theme.accent}66`,
                  backgroundColor: `${theme.accent}1f`,
                }}
              >
                <span>{theme.icon}</span>
                <span>{theme.name}</span>
              </span>
            </div>
            <div className="mt-1 text-[10px] text-cyan-100/85 tabular-nums">
              第 <span className="font-black text-white">{layer}</span> / {UNDERGROUND_MAX_LAYER} 层（每次远征完成自动深入+1层 · 深层×{depthMult.toFixed(2)}）
            </div>
            <div className="mt-0.5 text-[9.5px] text-cyan-100/75">
              匹配推荐属性每只 <span className="font-black text-amber-300">+25%</span> 收益
            </div>
            <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
              {onToggleAutoRepeatExpeditions && (
                <button
                  type="button"
                  onClick={onToggleAutoRepeatExpeditions}
                  className={`px-2.5 py-1 rounded-xl border text-[10px] font-black transition active:scale-95 ${
                    ug?.autoRepeatExpeditions
                      ? 'bg-emerald-500/25 border-emerald-300/70 text-emerald-100'
                      : 'bg-slate-900/70 border-white/15 text-slate-300'
                  }`}
                >
                  {`🔁 自动领奖续派:${ug?.autoRepeatExpeditions ? '开' : '关'}`}
                </button>
              )}
              {onUpdateState && (
                <button
                  type="button"
                  disabled={gemShards < THEME_REROLL_SHARD_COST}
                  onClick={() => onUpdateState(rerollUndergroundTheme(state))}
                  className="px-2.5 py-1 rounded-xl border border-amber-300/50 bg-amber-400/18 disabled:opacity-40 text-[10px] font-black text-amber-100 active:scale-95"
                >
                  {`🎲 换主题(${THEME_REROLL_SHARD_COST}碎片)`}
                </button>
              )}
            </div>
          </div>
          <div className="shrink-0 text-right tabular-nums">
            <div className="px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/45 text-[11px] font-black text-cyan-100">
              槽位 {activeRuns.length}/{EXPEDITION_MAX_SLOTS}
            </div>
            <div className="mt-1 text-[9.5px] font-bold text-slate-300">
              空闲 {idleCount} 只
            </div>
          </div>
        </div>
      </section>

      {/* Inline Reward Toast */}
      {claimToast && (
        <section className="rounded-2xl px-3 py-2 border border-emerald-400/65 bg-emerald-500/18 flex items-center justify-between gap-2">
          <span className="text-[11px] font-black text-emerald-100 leading-snug">
            {claimToast}
          </span>
          <button
            type="button"
            onClick={() => setClaimToast(null)}
            className="shrink-0 p-1 rounded-lg text-emerald-200 hover:text-white"
            aria-label="关闭奖励提示"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </section>
      )}

      {/* Geodes & 17 Arceus Plates */}
      {onUpdateState && (
        <section className="poke-card rounded-2xl p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-amber-200">
              🪨 晶洞开箱 & 创世神石板 ({platesOwned.length}/{ARCEUS_PLATE_TYPES.length})
            </span>
            <span className="text-[9.5px] font-black text-emerald-300 tabular-nums">
              阿尔宙斯+{plateBonusPct}%
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-black/50 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-400 via-purple-400 to-cyan-300 transition-all"
              style={{ width: `${Math.round((platesOwned.length / ARCEUS_PLATE_TYPES.length) * 100)}%` }}
            />
          </div>
          <div className="grid grid-cols-5 gap-1">
            {GEODE_DEFS.map((def) => {
              const cnt = geodesStock[def.tier] ?? 0;
              return (
                <button
                  key={def.tier}
                  type="button"
                  disabled={cnt <= 0}
                  onClick={() => {
                    const res = openGeode(state, def.tier);
                    if (res) {
                      onUpdateState(res.state);
                      setClaimToast(res.rewardText);
                    }
                  }}
                  className="rounded-xl p-1.5 border border-white/10 bg-black/40 disabled:opacity-45 flex flex-col items-center active:scale-95"
                >
                  <span className="text-sm leading-none">{def.icon}</span>
                  <span className="text-[8px] font-bold text-slate-300 mt-0.5 truncate w-full text-center">
                    {def.name.replace('晶洞', '')}
                  </span>
                  <span className="text-[9.5px] font-black text-amber-200 tabular-nums">×{cnt}</span>
                </button>
              );
            })}
          </div>
          {totalGeodes > 0 && (
            <button
              type="button"
              onClick={() => {
                const res = openAllGeodes(state);
                if (res.opened > 0) {
                  onUpdateState(res.state);
                  setClaimToast(
                    `🪨 已开启 ${res.opened} 枚晶洞${res.newPlates.length > 0 ? ` · 解锁 ${res.newPlates.length} 块新石板！` : ''}`
                  );
                }
              }}
              className="w-full py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-purple-400 text-slate-950 text-[10.5px] font-black active:scale-95"
            >
              {`✨ 一键开启全部晶洞 (${totalGeodes})`}
            </button>
          )}
        </section>
      )}

      {/* 3-hour Rotating Gem Shard Shop */}
      {onUpdateState && (
        <section className="poke-card rounded-2xl p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-sky-200">
              🏪 碎片特惠店（持 {gemShards} 碎片）
            </span>
            <button
              type="button"
              disabled={state.coins < GEM_SHOP_REROLL_COIN_COST}
              onClick={() => onUpdateState(rerollUndergroundGemShop(state))}
              className="px-2 py-1 rounded-lg bg-white/8 border border-white/15 disabled:opacity-40 text-[9px] font-black text-slate-200 active:scale-95"
            >
              {`🔄 刷新(${GEM_SHOP_REROLL_COIN_COST.toLocaleString()}金)`}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {gemShopOffers.map((offer) => (
              <button
                key={offer.id}
                type="button"
                disabled={Boolean(offer.bought) || gemShards < offer.costShards}
                onClick={() => onUpdateState(buyUndergroundGemShopOffer(state, offer.id))}
                className={`rounded-xl p-2 border text-left flex flex-col gap-0.5 active:scale-95 ${
                  offer.bought
                    ? 'bg-emerald-500/12 border-emerald-400/35 opacity-60'
                    : gemShards >= offer.costShards
                      ? 'bg-sky-500/12 border-sky-400/45'
                      : 'bg-black/35 border-white/10 opacity-55'
                }`}
              >
                <span className="text-[10px] font-black text-white truncate">{offer.label}</span>
                <span className="text-[9px] font-bold text-amber-200 tabular-nums">
                  {offer.bought ? '✓ 已兑换' : `${offer.costShards} 碎片`}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Active & Completed Expeditions */}
      <section className="poke-card rounded-2xl p-2.5 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-black text-white">
            ⏳ 进行中的远征（{activeRuns.length}/{EXPEDITION_MAX_SLOTS}）
          </span>
          {readyRunCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-400/50 text-[9px] font-black text-emerald-200 animate-pulse">
              {readyRunCount} 支可领奖
            </span>
          )}
        </div>

        {activeRuns.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-black/30 px-3 py-4 text-center text-[10.5px] text-slate-400">
            当前没有远征队伍出发，请在下方选择路线一键派遣！
          </div>
        ) : (
          activeRuns.map((run) => {
            const route = EXPEDITION_ROUTE_MAP[run.routeId];
            const pct = Math.min(
              100,
              Math.round((run.elapsedMs / Math.max(1, run.durationMs)) * 100)
            );
            const remainingMs = Math.max(0, run.durationMs - run.elapsedMs);
            const mons = run.partyUids
              .map((uid) => monByUid.get(uid))
              .filter((m): m is OwnedPokemon => Boolean(m));
            const matchCount = route
              ? countPreferredTypeMatches(mons, route.preferredTypes)
              : 0;

            return (
              <div
                key={run.id}
                className={`rounded-xl p-2.5 border ${
                  run.completed
                    ? 'border-emerald-400/75 bg-gradient-to-r from-emerald-950/75 via-slate-900/90 to-amber-950/45 shadow-[0_0_18px_rgba(52,211,153,0.22)]'
                    : 'border-cyan-400/35 bg-slate-950/65'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-base leading-none">{route?.icon ?? '🧭'}</span>
                    <span className="text-xs font-black text-white truncate">
                      {route?.name ?? run.routeId}
                    </span>
                    {matchCount > 0 && (
                      <span className="px-1.5 py-[0.5px] rounded-full bg-amber-400/20 border border-amber-400/45 text-[9px] font-black text-amber-200 shrink-0">
                        +{matchCount * 25}%
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[10px] font-black tabular-nums shrink-0 ${
                      run.completed ? 'text-emerald-300' : 'text-cyan-200'
                    }`}
                  >
                    {run.completed ? '✓ 已归来' : `剩 ${formatCountdown(remainingMs)}`}
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {mons.map((mon) => (
                      <div
                        key={mon.uid}
                        className="w-10 h-10 rounded-lg bg-black/45 border border-white/12 flex items-center justify-center relative"
                      >
                        <PokemonSprite
                          speciesId={mon.speciesId}
                          megaId={mon.megaId}
                          formId={mon.formId}
                          shiny={Boolean(mon.shiny && !mon.useNormalVisual)}
                          size={36}
                        />
                        <span className="absolute -bottom-1 right-0 text-[8px] font-black text-amber-200 tabular-nums drop-shadow">
                          Lv.{mon.level}
                        </span>
                      </div>
                    ))}
                  </div>

                  {run.completed ? (
                    <button
                      type="button"
                      onClick={() => handleClaim(run.id)}
                      disabled={!onClaimExpedition}
                      className="shrink-0 px-3 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950 text-[11px] font-black shadow-[0_4px_14px_rgba(52,211,153,0.35)] active:scale-95 transition disabled:opacity-50"
                    >
                      🎁 领取战利品
                    </button>
                  ) : (
                    <span className="text-[10px] font-bold text-slate-400 tabular-nums shrink-0">
                      {pct}%
                    </span>
                  )}
                </div>

                <div className="mt-2 h-2 rounded-full bg-black/60 overflow-hidden border border-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${pct}%`,
                      background: run.completed
                        ? 'linear-gradient(90deg, #10b981, #fde047)'
                        : 'linear-gradient(90deg, #06b6d4, #34d399)',
                    }}
                  />
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* Expedition Routes */}
      <section className="poke-card rounded-2xl p-2.5 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-black text-amber-100">🗺️ 远征路线列表</span>
          <span className="text-[9.5px] font-bold text-slate-400">
            当前第 {layer} 层收益加成中
          </span>
        </div>

        {idleCount === 0 && (
          <div className="rounded-xl border border-amber-400/40 bg-amber-500/12 px-2.5 py-2 text-[10.5px] font-bold text-amber-200">
            暂无空闲宝可梦（需不在出战队伍和培育屋）
          </div>
        )}

        {EXPEDITION_ROUTES.map((route) => {
          const recommended = pickIdleExpeditionTeam(state, route.id, 3);
          const recMatchCount = countPreferredTypeMatches(recommended, route.preferredTypes);
          const recPower = recommended.reduce(
            (sum, m) => sum + computePokemonStats(m).power,
            0
          );
          const meetsPower = recPower >= route.minPower;
          const slotsFull = activeRuns.length >= EXPEDITION_MAX_SLOTS;
          const canDispatch =
            Boolean(onStartExpedition) && !slotsFull && recommended.length > 0;

          return (
            <div
              key={route.id}
              className="rounded-xl p-2.5 border border-white/12 bg-slate-950/60 flex flex-col gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-base leading-none">{route.icon}</span>
                    <span className="text-xs font-black text-white">{route.name}</span>
                    <span className="px-1.5 py-[0.5px] rounded-full bg-white/10 text-[9px] font-bold text-slate-200 tabular-nums">
                      {Math.round(route.durationMs / 60_000)} 分钟
                    </span>
                  </div>
                  <div className="mt-1 text-[10px] font-bold text-amber-200/90">
                    {route.rewardPreview}
                  </div>
                </div>
                <span
                  className={`shrink-0 text-[9px] font-bold tabular-nums px-1.5 py-0.5 rounded-md border ${
                    meetsPower && recommended.length > 0
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                      : 'bg-white/5 border-white/10 text-slate-400'
                  }`}
                >
                  建议战力 {route.minPower}
                </span>
              </div>

                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="text-[9px] font-bold text-slate-400">推荐属性:</span>
                    {route.preferredTypes.map((t) => (
                      <span
                        key={t}
                        className="px-1.5 py-[1px] rounded text-[8.5px] font-black"
                        style={{
                          color: TYPE_META[t].color,
                          backgroundColor: TYPE_META[t].bg,
                        }}
                      >
                        {TYPE_META[t].name}
                      </span>
                    ))}
                    {recommended.length > 0 && recMatchCount > 0 && (
                      <span className="ml-auto text-[9px] font-black text-emerald-300 tabular-nums">
                        匹配 {recMatchCount} 只 (+{recMatchCount * 25}%)
                      </span>
                    )}
                  </div>

                  {/* v0.6.42 Recommended Idle Band + Borrow Main Party Hint */}
                  {(() => {
                    const topCandidates = getRecommendedUndergroundCandidates(state, route.id, 8);
                    const mainCmp = compareMainPartyForRoute(state, route.id);
                    return (
                      <>
                        {topCandidates.length > 0 && (
                          <div className="flex items-center gap-1 overflow-x-auto poke-scroll py-0.5">
                            <span className="text-[8.5px] font-bold text-slate-400 shrink-0">推荐:</span>
                            {topCandidates.map(({ mon, matchesType }) => (
                              <div
                                key={mon.uid}
                                title={`${POKEDEX[mon.speciesId]?.name ?? mon.speciesId} Lv.${mon.level}`}
                                className={`shrink-0 px-1 py-0.5 rounded-lg border flex items-center gap-0.5 ${
                                  matchesType
                                    ? 'bg-emerald-500/15 border-emerald-400/45'
                                    : 'bg-black/35 border-white/10'
                                }`}
                              >
                                <PokemonSprite
                                  speciesId={mon.speciesId}
                                  megaId={mon.megaId}
                                  formId={mon.formId}
                                  shiny={Boolean(mon.shiny && !mon.useNormalVisual)}
                                  size={20}
                                />
                                <span className="text-[8px] font-bold text-slate-200 tabular-nums">
                                  L{mon.level}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                        {mainCmp.estDepthGain >= 5 && mainCmp.mainPartyUids.length > 0 && !slotsFull && onStartExpedition && (
                          <div className="rounded-lg px-2 py-1 bg-amber-400/12 border border-amber-300/40 flex items-center justify-between gap-2 text-[9px]">
                            <span className="text-amber-100 font-bold">
                              {`💡 冒险主力预计可多推 +${mainCmp.estDepthGain} 层`}
                            </span>
                            <button
                              type="button"
                              onClick={() => onStartExpedition(route.id, mainCmp.mainPartyUids)}
                              className="shrink-0 px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 font-black active:scale-95"
                            >
                              借调主力
                            </button>
                          </div>
                        )}
                      </>
                    );
                  })()}

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 min-w-0">
                  {recommended.length === 0 ? (
                    <span className="text-[9.5px] text-slate-500">无空闲队员</span>
                  ) : (
                    <>
                      {recommended.map((mon) => (
                        <div
                          key={mon.uid}
                          className="w-8 h-8 rounded-lg bg-black/45 border border-white/10 flex items-center justify-center shrink-0"
                        >
                          <PokemonSprite
                            speciesId={mon.speciesId}
                            megaId={mon.megaId}
                            formId={mon.formId}
                            shiny={Boolean(mon.shiny && !mon.useNormalVisual)}
                            size={28}
                          />
                        </div>
                      ))}
                      <span className="ml-1 text-[9px] font-bold text-slate-300 tabular-nums truncate">
                        战力 {recPower}
                      </span>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  disabled={!canDispatch}
                  onClick={() => {
                    if (!onStartExpedition || recommended.length === 0) return;
                    onStartExpedition(
                      route.id,
                      recommended.map((m) => m.uid)
                    );
                  }}
                  className={`shrink-0 px-2.5 py-2 rounded-xl text-[10.5px] font-black transition active:scale-95 ${
                    canDispatch
                      ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 shadow'
                      : 'bg-slate-800/80 border border-white/10 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {slotsFull ? '槽位已满' : '⚡ 一键派闲置队出发'}
                </button>
              </div>
            </div>
          );
        })}
      </section>

      {/* 2. Compact Gem Workshop Strip */}
      <section className="rounded-2xl px-2.5 py-2 border border-cyan-500/35 bg-gradient-to-r from-slate-950/90 via-indigo-950/65 to-slate-950/90 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-black text-cyan-100 flex items-center gap-1">
            <span>💎 宝石工坊</span>
          </span>
          <div className="flex items-center gap-2 text-[10px] font-black tabular-nums">
            <span className="text-fuchsia-200">传说宝石 ×{legendaryGems}</span>
            <span className="text-cyan-200">宝石碎片 ×{gemShards}</span>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            disabled={!onCraftSupremeGem || legendaryGems < 3}
            onClick={onCraftSupremeGem}
            className={`py-1.5 px-1 rounded-xl text-[9.5px] font-black leading-tight border transition active:scale-95 ${
              onCraftSupremeGem && legendaryGems >= 3
                ? 'bg-gradient-to-r from-fuchsia-500 to-cyan-400 text-slate-950 border-white/25 shadow'
                : 'bg-slate-900/80 border-white/10 text-slate-500 cursor-not-allowed'
            }`}
          >
            3宝石→1💠至尊
          </button>
          <button
            type="button"
            disabled={!onShatterGem || legendaryGems < 1}
            onClick={onShatterGem}
            className={`py-1.5 px-1 rounded-xl text-[9.5px] font-black leading-tight border transition active:scale-95 ${
              onShatterGem && legendaryGems >= 1
                ? 'bg-gradient-to-r from-violet-500 to-sky-400 text-slate-950 border-white/25 shadow'
                : 'bg-slate-900/80 border-white/10 text-slate-500 cursor-not-allowed'
            }`}
          >
            1宝石→50碎片+120尘
          </button>
          <button
            type="button"
            disabled={!onCraftShardsCandy || gemShards < 40}
            onClick={onCraftShardsCandy}
            className={`py-1.5 px-1 rounded-xl text-[9.5px] font-black leading-tight border transition active:scale-95 ${
              onCraftShardsCandy && gemShards >= 40
                ? 'bg-gradient-to-r from-pink-400 to-amber-300 text-slate-950 border-white/25 shadow'
                : 'bg-slate-900/80 border-white/10 text-slate-500 cursor-not-allowed'
            }`}
          >
            40碎片→2神奇糖果
          </button>
        </div>
      </section>

      {/* Fossil Revival Reveal Banner */}
      {reviveBanner && (
        <section
          className={`rounded-2xl p-2.5 border flex items-center gap-2.5 relative ${
            reviveBanner.shiny
              ? 'border-amber-400/80 bg-gradient-to-r from-amber-500/25 via-yellow-900/45 to-slate-900/95 shadow-[0_0_24px_rgba(250,204,21,0.3)]'
              : reviveBanner.wasNewDex
                ? 'border-emerald-400/65 bg-gradient-to-r from-emerald-500/22 via-slate-900/92 to-slate-900/95'
                : 'border-indigo-400/60 bg-gradient-to-r from-indigo-500/22 via-slate-900/92 to-slate-900/95'
          }`}
        >
          <div className="shrink-0 relative">
            <PokemonSprite
              speciesId={reviveBanner.speciesId}
              shiny={reviveBanner.shiny}
              size={60}
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-black text-white">
                {reviveBanner.shiny ? '✨ ' : '🧬 '}
                复活成功：{bannerSpecies?.name ?? `#${reviveBanner.speciesId}`}
              </span>
              {reviveBanner.shiny && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[8.5px] font-black">
                  闪光!
                </span>
              )}
              {reviveBanner.wasNewDex && (
                <span className="px-1.5 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[8.5px] font-black">
                  NEW 图鉴
                </span>
              )}
              {reviveBanner.wasFusion && (
                <span className="px-1.5 py-0.5 rounded-full bg-indigo-400/30 border border-indigo-300/50 text-indigo-100 text-[8.5px] font-black">
                  ✓ 重复融合 +20星尘
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center gap-1 flex-wrap">
              {(bannerSpecies?.types ?? []).map((t) => (
                <span
                  key={t}
                  className="px-1.5 py-0.5 rounded text-[8.5px] font-bold"
                  style={{
                    color: TYPE_META[t].color,
                    backgroundColor: TYPE_META[t].bg,
                  }}
                >
                  {TYPE_META[t].name}
                </span>
              ))}
              <span className="text-[9px] text-slate-300">
                来自 {FOSSIL_MAP[reviveBanner.fossilId]?.name ?? '化石'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReviveBanner(null)}
            className="shrink-0 p-1 rounded-lg text-slate-400 hover:text-white"
            aria-label="关闭复活提示"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </section>
      )}

      {/* 3. Collapsible Fossil Revival Lab */}
      <section className="poke-card rounded-2xl p-2.5">
        <button
          type="button"
          onClick={() => setFossilsExpanded((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-left"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-black text-amber-100">🦴 化石复活实验室</span>
              <span className="px-1.5 py-0.5 rounded-full bg-amber-500/18 border border-amber-400/35 text-[9px] font-black text-amber-200 tabular-nums">
                库存 {totalFossilStock}
              </span>
            </div>
            <div className="mt-0.5 text-[9px] text-slate-400 flex items-center gap-1">
              <span>化石来自「浅层化石脉」远征</span>
              <span>·</span>
              <span className="inline-flex items-center gap-0.5 text-amber-300/90 font-bold">
                <Sparkles className="w-2.5 h-2.5" />
                闪光率 1/20
              </span>
            </div>
          </div>
          <span className="shrink-0 px-2 py-1 rounded-lg bg-white/8 border border-white/10 text-[9.5px] font-black text-slate-200">
            {fossilsExpanded ? '收起 ▴' : '展开 ▾'}
          </span>
        </button>

        {fossilsExpanded && (
          <div className="mt-2 flex flex-col gap-1.5">
            {FOSSIL_DEFS.map((def) => {
              const sp = POKEDEX[def.speciesId];
              const count = Math.max(0, fossils[def.id] ?? 0);
              const dexRec = state.pokedex[def.speciesId];
              const isUncaught = !dexRec?.caught;
              const hasShiny = Boolean(dexRec?.shinyCaught);

              return (
                <div
                  key={def.id}
                  className={`rounded-xl px-2 py-1.5 border flex items-center gap-2 transition ${
                    count > 0 ? 'poke-card-active' : 'bg-black/35 border-white/8'
                  }`}
                >
                  <div className="relative shrink-0 w-11 h-11 rounded-lg bg-black/45 border border-white/10 flex items-center justify-center">
                    <PokemonSprite
                      speciesId={def.speciesId}
                      size={40}
                      silhouette={isUncaught && count === 0}
                    />
                    <span
                      className="absolute -bottom-1 -right-1 text-[11px] leading-none drop-shadow"
                      aria-hidden="true"
                    >
                      {def.icon}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1 flex-wrap">
                      <span className="text-[11px] font-black text-white leading-tight">
                        {def.name}
                      </span>
                      <span className="text-[9.5px] font-bold text-slate-300 leading-tight">
                        → {sp?.name ?? `#${def.speciesId}`}
                      </span>
                      {isUncaught ? (
                        <span className="px-1 py-[1px] rounded bg-amber-400 text-slate-950 text-[7.5px] font-black leading-none">
                          NEW
                        </span>
                      ) : hasShiny ? (
                        <span className="text-[9.5px] leading-none" title="已收录闪光">
                          ✨
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-1 flex items-center gap-1 flex-wrap">
                      {(sp?.types ?? []).map((t) => (
                        <span
                          key={t}
                          className="px-1 py-[1px] rounded text-[8px] font-bold leading-tight"
                          style={{
                            color: TYPE_META[t].color,
                            backgroundColor: TYPE_META[t].bg,
                          }}
                        >
                          {TYPE_META[t].name}
                        </span>
                      ))}
                      <span
                        className={`ml-auto text-[10px] font-black tabular-nums ${
                          count > 0 ? 'text-amber-300' : 'text-slate-500'
                        }`}
                      >
                        ×{count}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={count <= 0}
                    onClick={() => handleRevive(def.id)}
                    className={`shrink-0 px-2.5 py-2 rounded-xl text-[10.5px] font-black flex items-center justify-center transition active:scale-95 ${
                      count > 0
                        ? 'bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950 shadow'
                        : 'bg-slate-800/80 border border-white/10 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <span>🧬 复活</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
