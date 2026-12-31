import { Check, Gem, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { WEATHER_META } from '../data/items';
import { MEGA_LIST, POKEDEX, type MegaFormDef } from '../data/pokedex';
import { WEATHER_MEGA_RAIDS } from '../data/raids';
import { REGION_MAP } from '../data/regions';
import { TYPE_META } from '../data/types';
import type { GameState, OwnedPokemon } from '../types/game';
import { PokemonSprite } from './PokemonSprite';

interface MegaStudioPanelProps {
  state: GameState;
  onEquipMega: (uid: string, megaId: string | null) => void;
  onToggleShinyVisual?: (uid: string) => void;
  onOpenRaids?: () => void;
}

type MegaFilter = 'all' | 'legendary' | 'owned' | 'missing';

const MILESTONE_NOTE_BY_SPECIES: Record<number, string> = {
  3: ' · 关都道馆里程碑亦赠',
  6: ' · 关都道馆里程碑亦赠',
  9: ' · 关都道馆里程碑亦赠',
  181: ' · 城都道馆里程碑亦赠',
  254: ' · 丰缘道馆里程碑亦赠',
  257: ' · 丰缘道馆里程碑亦赠',
  260: ' · 丰缘道馆里程碑亦赠',
  448: ' · 卡洛斯道馆里程碑亦赠',
};

function getAbilityBadgeClass(primalAbility?: MegaFormDef['primalAbility']): string {
  if (primalAbility === 'desolate_land') {
    return 'bg-orange-500/20 border-orange-400/55 text-orange-200';
  }
  if (primalAbility === 'primordial_sea') {
    return 'bg-sky-500/20 border-sky-400/55 text-sky-200';
  }
  if (primalAbility === 'delta_stream') {
    return 'bg-emerald-500/20 border-emerald-400/55 text-emerald-200';
  }
  return 'bg-purple-500/18 border-purple-400/45 text-purple-200';
}

function pickBestOwnedBase(
  collection: OwnedPokemon[],
  partySet: Set<string>,
  speciesId: number,
  megaId: string
): OwnedPokemon | null {
  const candidates = collection.filter((p) => p.speciesId === speciesId);
  if (candidates.length === 0) return null;
  return [...candidates].sort((a, b) => {
    const aEq = a.megaId === megaId ? 1 : 0;
    const bEq = b.megaId === megaId ? 1 : 0;
    if (aEq !== bEq) return bEq - aEq;
    const aParty = partySet.has(a.uid) ? 1 : 0;
    const bParty = partySet.has(b.uid) ? 1 : 0;
    if (aParty !== bParty) return bParty - aParty;
    const aShiny = a.shiny ? 1 : 0;
    const bShiny = b.shiny ? 1 : 0;
    if (aShiny !== bShiny) return bShiny - aShiny;
    return b.level - a.level || b.stars - a.stars;
  })[0];
}

function findOwnedPreEvo(
  collection: OwnedPokemon[],
  targetSpeciesId: number
): OwnedPokemon | null {
  for (const mon of collection) {
    if (mon.speciesId === targetSpeciesId) continue;
    const sp = POKEDEX[mon.speciesId];
    if (!sp) continue;
    for (const hop1 of sp.evolvesTo) {
      if (hop1.to === targetSpeciesId) return mon;
      const sp1 = POKEDEX[hop1.to];
      if (!sp1) continue;
      if (sp1.evolvesTo.some((hop2) => hop2.to === targetSpeciesId)) {
        return mon;
      }
    }
  }
  return null;
}

export function MegaStudioPanel({
  state,
  onEquipMega,
  onToggleShinyVisual,
  onOpenRaids,
}: MegaStudioPanelProps) {
  const [filter, setFilter] = useState<MegaFilter>('all');

  const partySet = useMemo(() => new Set(state.partyUids), [state.partyUids]);
  const ownedStoneSet = useMemo(() => new Set(state.ownedMegaStones), [state.ownedMegaStones]);
  const weatherRaidByMegaId = useMemo(() => {
    const map = new Map<string, (typeof WEATHER_MEGA_RAIDS)[number]>();
    for (const r of WEATHER_MEGA_RAIDS) {
      map.set(r.megaId, r);
    }
    return map;
  }, []);

  const regularMegas = useMemo(() => MEGA_LIST.filter((m) => !m.isLegendaryMega), []);
  const legMegas = useMemo(() => MEGA_LIST.filter((m) => m.isLegendaryMega), []);

  const totalRegular = regularMegas.length;
  const totalLegMegas = legMegas.length;
  const ownedRegular = regularMegas.filter((m) => ownedStoneSet.has(m.id)).length;
  const ownedLegMegas = legMegas.filter(
    (m) =>
      state.collection.some((p) => p.speciesId === m.baseSpeciesId) || ownedStoneSet.has(m.id)
  ).length;

  const activeMegaMon = useMemo(
    () => state.collection.find((p) => partySet.has(p.uid) && p.megaId) ?? null,
    [state.collection, partySet]
  );

  const filteredMegas = useMemo(() => {
    return MEGA_LIST.filter((m) => {
      const hasBase = state.collection.some((p) => p.speciesId === m.baseSpeciesId);
      const isOwned = m.isLegendaryMega ? hasBase : ownedStoneSet.has(m.id);
      if (filter === 'legendary') return m.isLegendaryMega;
      if (filter === 'owned') return isOwned;
      if (filter === 'missing') return !isOwned;
      return true;
    });
  }, [filter, state.collection, ownedStoneSet]);

  return (
    <div className="flex flex-col gap-2.5">
      {/* Top Summary Card */}
      <section className="poke-card-active rounded-2xl p-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-sm font-black text-amber-200 flex items-center gap-1.5">
              <Gem className="w-4 h-4 text-purple-300" />
              Mega & 原始回归工坊
            </div>
            <div className="mt-1 text-[10px] text-slate-200 tabular-nums">
              普通 Mega 石 <span className="text-sky-300 font-black">{ownedRegular}/{totalRegular}</span>
              {' · '}
              原始/传说 Mega <span className="text-amber-300 font-black">{ownedLegMegas}/{totalLegMegas}</span>
            </div>
            <div className="mt-0.5 text-[9.5px] text-slate-400">
              全队最多激活 1 只 Mega/原始核心
            </div>
          </div>
          {activeMegaMon && (
            <div className="px-2 py-1 rounded-xl bg-purple-500/20 border border-purple-400/50 text-[9px] font-bold text-purple-100 shrink-0 text-right">
              <div className="text-purple-300">当前核心</div>
              <div>{POKEDEX[activeMegaMon.speciesId]?.name}</div>
            </div>
          )}
        </div>
      </section>

      {/* Filter Pills */}
      <div className="flex items-center gap-1 overflow-x-auto poke-scroll pb-0.5">
        {(
          [
            ['all', `全部(${MEGA_LIST.length})`],
            ['legendary', `原始/传说(${totalLegMegas})`],
            ['owned', '已拥有'],
            ['missing', '待获取'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`px-2.5 py-1 rounded-xl border text-[10px] font-black shrink-0 transition active:scale-95 ${
              filter === key
                ? 'bg-purple-500/28 border-purple-400/65 text-purple-100'
                : 'bg-black/35 border-white/10 text-slate-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Mega Form List */}
      <div className="flex flex-col gap-2">
        {filteredMegas.length === 0 ? (
          <div className="poke-card rounded-2xl p-4 text-center text-[11px] text-slate-400">
            当前筛选下暂无条目
          </div>
        ) : (
          filteredMegas.map((m) => {
            const baseSp = POKEDEX[m.baseSpeciesId];
            const ownedBase = pickBestOwnedBase(state.collection, partySet, m.baseSpeciesId, m.id);
            const ownedPreEvo = ownedBase ? null : findOwnedPreEvo(state.collection, m.baseSpeciesId);
            const hasStone = m.isLegendaryMega || ownedStoneSet.has(m.id);
            const isEquipped = Boolean(ownedBase && ownedBase.megaId === m.id);
            const canActivate = Boolean(ownedBase && hasStone);
            const weatherRaid = weatherRaidByMegaId.get(m.id);
            const milestoneNote = MILESTONE_NOTE_BY_SPECIES[m.baseSpeciesId] ?? '';

            let sourceText = '天气 Mega 团体战掉落';
            if (m.isLegendaryMega) {
              sourceText = '👑 传说 Mega/原始团战（通卡洛斯后解锁，通关 E-V✨ 必出闪光）';
            } else if (weatherRaid) {
              const reg = REGION_MAP[weatherRaid.regionId];
              const wMeta = WEATHER_META[weatherRaid.weather];
              sourceText = `${reg.name} · ${wMeta.icon}${wMeta.name} Mega战${milestoneNote}`;
            }

            return (
              <div
                key={m.id}
                className={`rounded-2xl p-2.5 border transition ${
                  isEquipped
                    ? 'bg-gradient-to-r from-purple-950/65 via-slate-900 to-amber-950/45 border-amber-400/65'
                    : m.isLegendaryMega
                      ? 'bg-gradient-to-r from-slate-900 via-purple-950/35 to-amber-950/25 border-purple-400/40'
                      : 'poke-card'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div className="p-1 rounded-xl bg-black/45 border border-white/10 shrink-0">
                    <PokemonSprite
                      speciesId={m.baseSpeciesId}
                      megaId={m.id}
                      shiny={Boolean(ownedBase?.shiny && !ownedBase?.useNormalVisual)}
                      size={48}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1 min-w-0 flex-wrap">
                        <span className="text-xs font-black text-white truncate">{m.name}</span>
                        {m.isPrimal && (
                          <span className="px-1 py-[0.5px] rounded bg-orange-500/25 border border-orange-400/55 text-[8px] font-black text-orange-200 shrink-0">
                            原始
                          </span>
                        )}
                        {m.isLegendaryMega && !m.isPrimal && (
                          <span className="px-1 py-[0.5px] rounded bg-amber-400/20 border border-amber-400/50 text-[8px] font-black text-amber-200 shrink-0">
                            传说
                          </span>
                        )}
                      </div>
                      <span className="text-[9.5px] font-black text-sky-300 tabular-nums shrink-0">
                        BST {m.bst}
                      </span>
                    </div>

                    <div className="mt-1 flex items-center gap-1 flex-wrap">
                      {m.types.map((t) => (
                        <span
                          key={t}
                          className="px-1.5 py-[0.5px] rounded text-[8.5px] font-bold"
                          style={{ color: TYPE_META[t].color, backgroundColor: TYPE_META[t].bg }}
                        >
                          {TYPE_META[t].name}
                        </span>
                      ))}
                      {m.abilityName && (
                        <span
                          className={`px-1.5 py-[0.5px] rounded border text-[8.5px] font-bold ${getAbilityBadgeClass(
                            m.primalAbility
                          )}`}
                        >
                          {m.abilityName}
                          {m.abilityDesc ? `（${m.abilityDesc}）` : ''}
                        </span>
                      )}
                    </div>

                    <div className="mt-1 text-[9.5px] text-purple-200 font-bold flex items-center gap-1">
                      <Sparkles className="w-2.5 h-2.5 shrink-0 text-amber-300" />
                      <span className="truncate">{m.stoneName}</span>
                    </div>

                    <div className="mt-0.5 text-[9px] text-slate-400 leading-snug">
                      {sourceText}
                    </div>

                    <div className="mt-1.5 flex items-center justify-end gap-1.5 flex-wrap">
                      {ownedBase?.shiny && onToggleShinyVisual && (
                        <button
                          type="button"
                          onClick={() => onToggleShinyVisual(ownedBase.uid)}
                          className={`px-2 py-1 rounded-xl border text-[9.5px] font-black active:scale-95 ${
                            ownedBase.useNormalVisual
                              ? 'bg-sky-500/20 border-sky-400/55 text-sky-200'
                              : 'bg-amber-400/20 border-amber-400/55 text-amber-200'
                          }`}
                        >
                          {ownedBase.useNormalVisual ? '🎨 通常外观(✨+10%)' : '✨ 闪光外观'}
                        </button>
                      )}
                      {canActivate && ownedBase ? (
                        <button
                          type="button"
                          onClick={() => onEquipMega(ownedBase.uid, isEquipped ? null : m.id)}
                          className={`px-2.5 py-1 rounded-xl text-[10px] font-black flex items-center gap-1 active:scale-95 ${
                            isEquipped
                              ? 'bg-emerald-500/22 border border-emerald-400/60 text-emerald-200'
                              : 'bg-gradient-to-r from-purple-400 to-amber-300 text-slate-950'
                          }`}
                        >
                          {isEquipped ? (
                            <>
                              <Check className="w-3 h-3" />
                              已激活（点击卸下）
                            </>
                          ) : (
                            <>💎 立即激活</>
                          )}
                        </button>
                      ) : ownedPreEvo ? (
                        <span className="px-2 py-1 rounded-xl bg-sky-500/15 border border-sky-400/40 text-[9.5px] font-bold text-sky-200">
                          需进化为 {baseSp?.name ?? `#${m.baseSpeciesId}`}
                        </span>
                      ) : !hasStone || (m.isLegendaryMega && !ownedBase) ? (
                        <button
                          type="button"
                          onClick={() => onOpenRaids?.()}
                          className="px-2.5 py-1 rounded-xl bg-amber-400/20 border border-amber-400/55 text-[10px] font-black text-amber-200 active:scale-95"
                        >
                          去获取
                        </button>
                      ) : (
                        <span className="px-2 py-1 rounded-xl bg-white/6 border border-white/12 text-[9.5px] font-bold text-slate-400">
                          待收服 {baseSp?.name ?? `#${m.baseSpeciesId}`}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
