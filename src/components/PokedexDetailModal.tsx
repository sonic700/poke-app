import { ArrowRight, Lock, MapPin, Sparkles, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { getPokemonAbility } from '../data/abilities';
import { WEATHER_META } from '../data/items';
import { MEGA_BY_SPECIES, POKEDEX } from '../data/pokedex';
import { LEGENDARY_RAIDS } from '../data/raids';
import { REGION_MAP, REGIONS } from '../data/regions';
import { SPECIAL_FORMS_BY_SPECIES } from '../data/specialForms';
import { TYPE_META } from '../data/types';
import { getDailyShinyRaids, SHINY_RAID_POOL } from '../engine/shinyRaids';
import { getRegionBadges, isRegionUnlocked } from '../engine/stats';
import { FOSSIL_DEFS } from '../engine/underground';
import type { GameState, OwnedPokemon, RaidJumpTarget, WeatherType } from '../types/game';
import { PokemonSprite } from './PokemonSprite';

export interface PokedexDetailModalProps {
  state: GameState;
  speciesId: number;
  onClose: () => void;
  onTravelRoute?: (routeId: string) => void;
  onTrackPokemon?: (routeId: string, speciesId: number, requiredWeather?: WeatherType) => void;
  onOpenRaids?: (target?: RaidJumpTarget) => void;
}

const STAT_META = [
  { label: 'HP', color: '#4ade80' },
  { label: '物攻', color: '#fb923c' },
  { label: '物防', color: '#facc15' },
  { label: '特攻', color: '#60a5fa' },
  { label: '特防', color: '#34d399' },
  { label: '速度', color: '#f472b6' },
] as const;

const ALL_WEATHERS: WeatherType[] = [
  'clear',
  'rain',
  'thunderstorm',
  'gale',
  'blizzard',
  'sandstorm',
];

interface EvoEdge {
  from: number;
  to: number;
  level: number;
}

interface EvoNode {
  id: number;
  depth: number;
  fromLevel: number | null;
}

interface RouteSource {
  routeId: string;
  regionName: string;
  routeName: string;
  minLevel: number;
  maxLevel: number;
  unlocked: boolean;
  requiredBadges: number;
  regionUnlocked: boolean;
  tags: string[];
  requiredWeather?: WeatherType;
}

function pickBestOwned(collection: OwnedPokemon[], speciesId: number): OwnedPokemon | null {
  const matches = collection.filter((m) => m.speciesId === speciesId);
  if (matches.length === 0) return null;
  matches.sort((a, b) => {
    if (a.shiny !== b.shiny) return a.shiny ? -1 : 1;
    if (a.stars !== b.stars) return b.stars - a.stars;
    return b.level - a.level;
  });
  return matches[0];
}

function buildEvolutionChain(speciesId: number): { stages: EvoNode[][]; edges: EvoEdge[] } {
  const visitedUp = new Set<number>();
  let rootId = speciesId;
  while (POKEDEX[rootId]?.evolvesFrom != null) {
    const parentId = POKEDEX[rootId].evolvesFrom;
    if (parentId == null || !POKEDEX[parentId] || visitedUp.has(parentId)) break;
    visitedUp.add(parentId);
    rootId = parentId;
  }

  const visited = new Set<number>([rootId]);
  const stages: EvoNode[][] = [];
  const edges: EvoEdge[] = [];
  const queue: EvoNode[] = [{ id: rootId, depth: 0, fromLevel: null }];

  while (queue.length > 0) {
    const node = queue.shift()!;
    if (!stages[node.depth]) stages[node.depth] = [];
    stages[node.depth].push(node);

    const sp = POKEDEX[node.id];
    if (!sp) continue;
    for (const evo of sp.evolvesTo) {
      if (!POKEDEX[evo.to] || visited.has(evo.to)) continue;
      visited.add(evo.to);
      edges.push({ from: node.id, to: evo.to, level: evo.level });
      queue.push({ id: evo.to, depth: node.depth + 1, fromLevel: evo.level });
    }
  }

  return { stages, edges };
}

export function PokedexDetailModal({
  state,
  speciesId,
  onClose,
  onTravelRoute,
  onTrackPokemon,
  onOpenRaids,
}: PokedexDetailModalProps) {
  const [activeId, setActiveId] = useState(speciesId);
  const sp = POKEDEX[activeId] ?? POKEDEX[speciesId];

  const ability = useMemo(
    () => (sp ? getPokemonAbility(sp.id, sp.types) : null),
    [sp]
  );

  const ownedList = useMemo(
    () => state.collection.filter((m) => m.speciesId === activeId),
    [state.collection, activeId]
  );
  const bestOwned = useMemo(
    () => pickBestOwned(state.collection, activeId),
    [state.collection, activeId]
  );

  const evoChain = useMemo(() => buildEvolutionChain(activeId), [activeId]);

  const routeSources = useMemo<RouteSource[]>(() => {
    const out: RouteSource[] = [];
    for (const region of REGIONS) {
      const regUnlocked = isRegionUnlocked(state, region.id);
      const badges = getRegionBadges(state, region.id);
      const curWeather = state.weatherByRegion[region.id] ?? 'clear';
      for (const route of region.routes) {
        const tags: string[] = [];
        const inNormal = route.spawns.includes(activeId);
        const inRare = route.rareSpawns.includes(activeId);
        const matchedWeathers: WeatherType[] = [];
        if (inNormal) tags.push('常见');
        if (inRare) tags.push('稀有');
        if (route.weatherSpawns) {
          for (const w of ALL_WEATHERS) {
            const list = route.weatherSpawns[w];
            if (list && list.includes(activeId)) {
              matchedWeathers.push(w);
              tags.push(`${WEATHER_META[w].icon}${WEATHER_META[w].name}`);
            }
          }
        }
        if (tags.length > 0) {
          const requiredWeather =
            !inNormal && !inRare && matchedWeathers.length > 0
              ? matchedWeathers.includes(curWeather)
                ? curWeather
                : matchedWeathers[0]
              : undefined;
          out.push({
            routeId: route.id,
            regionName: region.name,
            routeName: route.name,
            minLevel: route.minLevel,
            maxLevel: route.maxLevel,
            unlocked: regUnlocked && badges >= route.requiredBadges,
            requiredBadges: route.requiredBadges,
            regionUnlocked: regUnlocked,
            tags,
            requiredWeather,
          });
        }
      }
    }
    return out;
  }, [activeId, state]);

  const legendarySources = useMemo(
    () => LEGENDARY_RAIDS.filter((r) => r.speciesId === activeId),
    [activeId]
  );

  const shinyRaidSources = useMemo(
    () => SHINY_RAID_POOL.filter((r) => r.speciesId === activeId),
    [activeId]
  );

  const dailyShinyIds = useMemo(
    () => new Set(getDailyShinyRaids().map((r) => r.id)),
    []
  );

  const fossilSources = useMemo(
    () => FOSSIL_DEFS.filter((f) => f.speciesId === activeId),
    [activeId]
  );

  const megaForms = useMemo(() => MEGA_BY_SPECIES[activeId] ?? [], [activeId]);
  const specialForms = useMemo(() => SPECIAL_FORMS_BY_SPECIES[activeId] ?? [], [activeId]);

  if (!sp) return null;

  const hasAnyDirectSource =
    routeSources.length > 0 ||
    legendarySources.length > 0 ||
    shinyRaidSources.length > 0 ||
    fossilSources.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-2.5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pokedex-detail-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[392px] max-h-[90vh] flex flex-col rounded-2xl bg-[#0e1729] border border-sky-400/40 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-white/10 bg-gradient-to-r from-sky-950/75 via-slate-900 to-indigo-950/70">
          <div className="min-w-0">
            <div
              id="pokedex-detail-title"
              className="text-sm font-black text-white flex items-center gap-1.5 flex-wrap"
            >
              <span className="text-sky-300 tabular-nums">#{String(sp.id).padStart(3, '0')}</span>
              <span>{sp.name}</span>
              <span className="text-[10.5px] font-semibold text-slate-400">{sp.enName}</span>
            </div>
            <div className="mt-1 flex items-center gap-1 flex-wrap">
              {sp.types.map((t) => (
                <span
                  key={t}
                  className="px-1.5 py-[1px] rounded text-[9px] font-bold"
                  style={{ color: TYPE_META[t].color, backgroundColor: TYPE_META[t].bg }}
                >
                  {TYPE_META[t].name}
                </span>
              ))}
              {sp.isLegendary && (
                <span className="px-1.5 py-[1px] rounded bg-amber-400/20 border border-amber-400/50 text-[8.5px] font-black text-amber-200">
                  传说
                </span>
              )}
              {sp.isMythical && (
                <span className="px-1.5 py-[1px] rounded bg-fuchsia-400/20 border border-fuchsia-400/50 text-[8.5px] font-black text-fuchsia-200">
                  幻之
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭图鉴详情"
            className="w-7 h-7 rounded-xl bg-white/8 border border-white/10 text-slate-300 flex items-center justify-center shrink-0 active:scale-95"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto poke-scroll p-3 flex flex-col gap-2.5 text-xs">
          {/* Normal & Shiny Sprites Side-by-side */}
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-black/40 border border-white/10 p-2 flex flex-col items-center">
              <PokemonSprite speciesId={sp.id} size={76} />
              <span className="mt-1 text-[10px] font-bold text-slate-300">普通形态</span>
            </div>
            <div className="rounded-xl bg-amber-950/25 border border-amber-400/40 p-2 flex flex-col items-center">
              <PokemonSprite speciesId={sp.id} shiny size={76} />
              <span className="mt-1 text-[10px] font-bold text-amber-200 flex items-center gap-0.5">
                <Sparkles className="w-3 h-3" />
                闪光形态
              </span>
            </div>
          </div>

          {/* Owned Status Card */}
          <div className="rounded-xl bg-slate-900/80 border border-white/10 px-2.5 py-2 flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-bold text-slate-400">当前持有情况</span>
            {bestOwned ? (
              <span className="text-[11px] font-black text-emerald-300 tabular-nums">
                Lv.{bestOwned.level}{(bestOwned.gemRank ?? 0) > 0 ? ` · R${bestOwned.gemRank}` : ''}
                {bestOwned.shiny ? ' · ✨闪光' : ''}
                {ownedList.length > 1 ? `（共${ownedList.length}只）` : ''}
              </span>
            ) : (
              <span className="text-[11px] font-bold text-slate-500">未收录</span>
            )}
          </div>

          {/* Ability Card */}
          {ability && (
            <div className="rounded-xl bg-sky-950/35 border border-sky-400/35 px-2.5 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold text-sky-300">特性（Ability）</span>
                <span className="text-[11px] font-black text-white">{ability.name}</span>
              </div>
              <div className="mt-0.5 text-[10px] text-slate-300">{ability.desc}</div>
            </div>
          )}

          {/* 6 Base Stats + BST + Catch Rate */}
          <div className="rounded-xl bg-black/35 border border-white/10 p-2.5 flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="font-black text-amber-200">种族值分布</span>
              <span className="font-bold text-slate-300 tabular-nums">
                总和(BST) <strong className="text-white">{sp.bst}</strong> · 捕获率{' '}
                <strong className="text-emerald-300">{sp.catchRate}</strong>
              </span>
            </div>
            <div className="flex flex-col gap-1">
              {STAT_META.map((meta, idx) => {
                const val = sp.stats[idx];
                const pct = Math.max(4, Math.min(100, Math.round((val / 180) * 100)));
                return (
                  <div key={meta.label} className="flex items-center gap-2 text-[10px]">
                    <span className="w-7 text-slate-400 font-bold shrink-0">{meta.label}</span>
                    <span className="w-7 text-right font-black text-white tabular-nums shrink-0">
                      {val}
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-slate-800/90 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: meta.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mega / Primal & Special Forms Section */}
          {(megaForms.length > 0 || specialForms.length > 0) && (
            <div className="rounded-xl bg-black/35 border border-white/10 p-2.5 flex flex-col gap-2">
              {megaForms.length > 0 && (
                <div>
                  <div className="text-[10.5px] font-black text-purple-200 mb-1.5">
                    💎 Mega / 原始回归形态（{megaForms.length}）
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {megaForms.map((m) => (
                      <div
                        key={m.id}
                        className="p-1.5 rounded-xl bg-purple-950/30 border border-purple-400/35 flex items-center gap-2"
                      >
                        <PokemonSprite speciesId={sp.id} megaId={m.id} size={42} />
                        <div className="min-w-0 flex-1">
                          <div className="text-[10.5px] font-black text-white truncate">
                            {m.name}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1 flex-wrap">
                            {m.types.map((t) => (
                              <span
                                key={t}
                                className="px-1.5 py-[0.5px] rounded text-[8.5px] font-bold"
                                style={{ color: TYPE_META[t].color, backgroundColor: TYPE_META[t].bg }}
                              >
                                {TYPE_META[t].name}
                              </span>
                            ))}
                            <span className="text-[9px] text-purple-200/90 truncate">
                              {m.stoneName}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {specialForms.length > 0 && (
                <div>
                  <div className="text-[10.5px] font-black text-cyan-200 mb-1.5">
                    🌀 可切换特殊形态（{specialForms.length}）
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {specialForms.map((f) => (
                      <div
                        key={f.id}
                        title={f.desc}
                        className="px-1.5 py-1 rounded-xl bg-cyan-950/35 border border-cyan-400/35 flex items-center gap-1.5 min-w-0"
                      >
                        <PokemonSprite speciesId={sp.id} formId={f.id} size={34} />
                        <div className="min-w-0">
                          <div className="text-[9.5px] font-black text-white truncate max-w-[110px]">
                            {f.name}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1 flex-wrap">
                            {f.types.map((t) => (
                              <span
                                key={t}
                                className="px-1 py-[0.5px] rounded text-[7.5px] font-bold"
                                style={{ color: TYPE_META[t].color, backgroundColor: TYPE_META[t].bg }}
                              >
                                {TYPE_META[t].name}
                              </span>
                            ))}
                            <span className="text-[8px] text-cyan-200/85 truncate max-w-[70px]">
                              {f.itemName}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Complete Evolution Chain */}
          <div className="rounded-xl bg-black/35 border border-white/10 p-2.5">
            <div className="text-[10.5px] font-black text-purple-200 mb-2">
              完整进化链（点击可切换查看）
            </div>
            {evoChain.stages.length === 1 && evoChain.edges.length === 0 ? (
              <div className="text-[10px] text-slate-400">该宝可梦无进化关系</div>
            ) : (
              <div className="flex items-center gap-1.5 overflow-x-auto poke-scroll pb-1">
                {evoChain.stages.map((stage, stageIdx) => (
                  <div key={stageIdx} className="flex items-center gap-1.5 shrink-0">
                    {stageIdx > 0 && (
                      <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    )}
                    <div className="flex flex-col gap-1">
                      {stage.map((node) => {
                        const nodeSp = POKEDEX[node.id];
                        if (!nodeSp) return null;
                        const isCur = node.id === activeId;
                        const nodeCaught = Boolean(state.pokedex[node.id]?.caught);
                        return (
                          <button
                            key={node.id}
                            type="button"
                            onClick={() => setActiveId(node.id)}
                            className={`px-1.5 py-1 rounded-xl border flex flex-col items-center min-w-[62px] transition active:scale-95 ${
                              isCur
                                ? 'bg-sky-500/25 border-sky-400 text-white'
                                : 'bg-slate-900/75 border-white/10 text-slate-300'
                            }`}
                          >
                            {node.fromLevel != null && (
                              <span className="text-[8px] font-black text-amber-300 leading-none mb-0.5 tabular-nums">
                                Lv.{node.fromLevel} →
                              </span>
                            )}
                            <PokemonSprite
                              speciesId={node.id}
                              silhouette={!nodeCaught && !isCur}
                              size={38}
                            />
                            <span className="text-[8.5px] font-bold truncate max-w-[58px]">
                              {nodeSp.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* All Obtain Methods & One-Tap Travel */}
          <div className="rounded-xl bg-black/35 border border-white/10 p-2.5 flex flex-col gap-1.5">
            <div className="text-[10.5px] font-black text-emerald-200">
              全部获取途径 / 一键前往
            </div>

            {!hasAnyDirectSource ? (
              <div className="px-2.5 py-2 rounded-lg bg-slate-900/80 border border-white/8 text-[10.5px] text-amber-200 font-bold">
                通过前置形态进化获得
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                {routeSources.map((src) => (
                  <div
                    key={src.routeId}
                    className={`p-2 rounded-xl border flex items-center justify-between gap-2 ${
                      src.unlocked
                        ? 'bg-slate-900/85 border-emerald-400/30'
                        : 'bg-black/40 border-white/8 opacity-70'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[10.5px] font-extrabold text-white flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3 text-emerald-300 shrink-0" />
                        <span className="truncate">
                          {src.regionName} · {src.routeName}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 flex-wrap text-[9px]">
                        <span className="text-slate-400 tabular-nums">
                          Lv.{src.minLevel}~{src.maxLevel}
                        </span>
                        {src.tags.map((tag) => (
                          <span
                            key={tag}
                            className={`px-1 py-[0.5px] rounded font-bold ${
                              tag === '稀有'
                                ? 'bg-amber-400/20 text-amber-200'
                                : tag === '常见'
                                  ? 'bg-emerald-500/20 text-emerald-200'
                                  : 'bg-sky-500/20 text-sky-200'
                            }`}
                          >
                            {tag}
                          </span>
                        ))}
                        {!src.unlocked && (
                          <span className="text-rose-300 font-bold">
                            {src.regionUnlocked ? `需${src.requiredBadges}徽章` : '地区未解锁'}
                          </span>
                        )}
                      </div>
                    </div>
                    {(onTrackPokemon || onTravelRoute) && (
                      <button
                        type="button"
                        disabled={!src.unlocked}
                        title={
                          src.unlocked && src.requiredWeather
                            ? `自动前往并召唤${WEATHER_META[src.requiredWeather].name}追踪`
                            : undefined
                        }
                        onClick={() => {
                          if (onTrackPokemon) {
                            onTrackPokemon(src.routeId, activeId, src.requiredWeather);
                          } else {
                            onTravelRoute?.(src.routeId);
                          }
                          onClose();
                        }}
                        className={`px-2 py-1 rounded-lg text-[9.5px] font-black shrink-0 flex items-center gap-0.5 active:scale-95 ${
                          src.unlocked
                            ? 'bg-emerald-500/25 border border-emerald-400/60 text-emerald-100'
                            : 'bg-white/5 border border-white/10 text-slate-500'
                        }`}
                      >
                        {src.unlocked ? (
                          '🗺 前往'
                        ) : (
                          <>
                            <Lock className="w-2.5 h-2.5" />
                            未解锁
                          </>
                        )}
                      </button>
                    )}
                  </div>
                ))}

                {legendarySources.map((raid) => (
                  <div
                    key={raid.id}
                    className="p-2 rounded-xl bg-purple-950/35 border border-purple-400/40 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-black text-purple-100 truncate">
                        🔥 传说团体战 · {REGION_MAP[raid.regionId].name}
                      </div>
                      <div className="text-[9px] text-slate-300 tabular-nums">
                        Lv.{raid.level} · {raid.ticketCost}券
                        {raid.requiresKalosLeague
                          ? ' · 需通卡洛斯联盟'
                          : ` · 需${raid.requiredBadges ?? 0}徽章`}
                      </div>
                    </div>
                    {onOpenRaids ? (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenRaids({ tab: 'legendary', raidId: raid.id });
                          onClose();
                        }}
                        className="px-2 py-1 rounded-lg bg-purple-500/30 hover:bg-purple-500/45 border border-purple-300/60 text-[9.5px] font-black text-purple-100 shrink-0 active:scale-95"
                      >
                        去团战
                      </button>
                    ) : (
                      <span className="px-1.5 py-0.5 rounded bg-purple-500/25 border border-purple-400/50 text-[9px] font-black text-purple-200 shrink-0">
                        团体战
                      </span>
                    )}
                  </div>
                ))}

                {shinyRaidSources.map((raid) => {
                  const isToday = dailyShinyIds.has(raid.id);
                  return (
                    <div
                      key={raid.id}
                      className="p-2 rounded-xl bg-amber-950/30 border border-amber-400/40 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-[10.5px] font-black text-amber-100 truncate">
                          ✨ 高闪主题团战 · {REGION_MAP[raid.regionId].name}
                        </div>
                        <div className="text-[9px] text-amber-200/90 tabular-nums">
                          Lv.{raid.level} · 25% 闪光率 · {raid.ticketCost}券
                        </div>
                      </div>
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[9px] font-black shrink-0 ${
                          isToday
                            ? 'bg-amber-400 text-slate-950 border-amber-300'
                            : 'bg-amber-500/20 text-amber-200 border-amber-400/45'
                        }`}
                      >
                        {isToday ? '今日轮换' : '轮换池'}
                      </span>
                    </div>
                  );
                })}

                {fossilSources.map((fossil) => (
                  <div
                    key={fossil.id}
                    className="p-2 rounded-xl bg-orange-950/30 border border-orange-400/35 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-black text-orange-100 truncate">
                        {fossil.icon} 地下探险「浅层化石脉」化石复活 · {fossil.name}
                      </div>
                      <div className="text-[9px] text-slate-300">
                        当前库存：{state.underground.fossils[fossil.id] ?? 0} 个
                      </div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-orange-500/20 border border-orange-400/45 text-[9px] font-black text-orange-200 shrink-0">
                      化石
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
