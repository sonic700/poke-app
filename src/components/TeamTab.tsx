import { ArrowUpCircle, Crown, Gem, Globe, Shield, Star } from 'lucide-react';
import { useMemo, useState } from 'react';
import { getPokemonMovePool, SIGNATURE_MOVES } from '../data/moves';
import { MEGA_BY_SPECIES, MEGA_FORMS, POKEDEX } from '../data/pokedex';
import { SPECIAL_FORMS_BY_SPECIES } from '../data/specialForms';
import { TYPE_META } from '../data/types';
import {
  countConsolidatableDuplicates,
  getActionableEvolutionUids,
  getGemRankUpgradeCost,
} from '../engine/actions';
import { getShinyDexBonus } from '../engine/candyFactory';
import { getPartyPokemon } from '../engine/simulation';
import { computePokemonStats, getCurrentLevelCap, getNextUndefeatedGym } from '../engine/stats';
import { getSpecialEvolutionHint } from '../engine/worldEvents';
import { WONDER_TRADE_MAX_CHARGES } from '../engine/wonderTrade';
import type { GameState, NatureId, OwnedPokemon, RaidJumpTarget, WonderTradeRecord } from '../types/game';
import { BranchEvolutionModal } from './BranchEvolutionModal';
import { MaxCandyFeedModal } from './MaxCandyFeedModal';
import { PokemonGeneticsPanel } from './PokemonGeneticsPanel';
import { PokemonSprite } from './PokemonSprite';
import { DaycarePanel } from './DaycarePanel';
import { MegaStudioPanel } from './MegaStudioPanel';
import { WonderTradePanel } from './WonderTradePanel';

interface TeamTabProps {
  state: GameState;
  subTab: 'team' | 'mega' | 'daycare' | 'trade';
  onChangeSubTab: (tab: 'team' | 'mega' | 'daycare' | 'trade') => void;
  boxFilter?: BoxFilter;
  onChangeBoxFilter?: (f: BoxFilter) => void;
  onToggleParty: (uid: string) => void;
  onReorderParty?: (fromIndex: number, toIndex: number) => void;
  onMovePartyToLead?: (uid: string) => void;
  onSetBuddy: (uid: string) => void;
  onEquipMega: (uid: string, megaId: string | null) => void;
  onSwitchForm?: (uid: string, formId: string | null) => void;
  onManualEvolve: (uid: string, targetId?: number) => void;
  onUpgradeSupreme?: (uid: string) => void;
  onUpgradeSupremeRank?: (uid: string) => void;
  onUpgradeGemRank?: (uid: string) => void;
  onUnlockDaycareSlot?: () => void;
  onAutoCounterTeam: () => void;
  onSavePreset?: (slotIndex: number) => void;
  onApplyPreset?: (slotIndex: number) => void;
  onDeletePreset?: (slotIndex: number) => void;
  onOpenAdvisor?: () => void;
  onOpenRaids?: (target?: RaidJumpTarget) => void;
  onToggleLock: (uid: string) => void;
  onToggleShinyVisual?: (uid: string) => void;
  onTogglePartyPin?: (uid: string) => void;
  onEvolveAllReady?: () => void;
  onConsolidateDuplicates?: () => void;
  onWonderTradeSpecies: (
    speciesId: number,
    tier: 'normal' | 'premium',
    useShinySpare?: boolean
  ) => WonderTradeRecord | null;
  onToggleDaycareSlot: (uid: string) => void;
  onSetDaycareDitto?: (uid: string | null) => void;
  onToggleDaycareHelper?: (uid: string) => void;
  onPetDaycare?: () => void;
  onClaimManaphyQuest?: () => void;
  onBuyEgg: (kind: 'baby' | 'rare' | 'shiny') => void;
  onHatchEgg: (eggId: string) => { speciesId: number; shiny: boolean; wasNewDex: boolean; wasFusion: boolean } | null;
  onAutoFillDaycare?: () => void;
  onToggleDaycareAutoHatch?: () => void;
  onToggleDaycareAutoFill?: () => void;
  onCycleDaycareRotateMode?: () => void;
  onToggleDaycareQueue?: (uid: string) => void;
  onMoveDaycareQueueItem?: (uid: string, dir: -1 | 1) => void;
  onSmartFillDaycareQueue?: () => void;
  onClearDaycareQueue?: () => void;
  onHatchAllReadyEggs?: () => void;
  onUseMint: (uid: string, nature: NatureId) => void;
  onUseRainbowPokeblock?: (uid: string, nature: NatureId) => void;
  onFeedTaste?: (uid: string, statIdx: 1 | 2 | 3 | 4 | 5) => void;
  onResetTaste?: (uid: string) => void;
  onApplyOptimalTaste?: (uid: string) => void;
  onUpdateState?: (nextState: GameState) => void;
  onUseBottleCap?: (uid: string) => void;
  onUseVitamin?: (uid: string, statIdx: 0 | 1 | 2 | 3 | 4 | 5) => void;
  onMaxEvStat?: (uid: string, statIdx: 0 | 1 | 2 | 3 | 4 | 5) => void;
  onApplyRecommendedEvs?: (uid: string) => void;
  onResetEvs?: (uid: string) => void;
  onToggleEvLock?: (uid: string) => void;
}

export type BoxFilter = 'all' | 'locked' | 'evolve' | 'shiny' | 'legendary' | 'mega' | 'form';
type BoxSort = 'power' | 'level' | 'dex';

const SUPREME_ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V'] as const;

export function TeamTab({
  state,
  subTab,
  onChangeSubTab,
  boxFilter,
  onChangeBoxFilter,
  onToggleParty,
  onReorderParty,
  onMovePartyToLead,
  onSetBuddy,
  onEquipMega,
  onSwitchForm,
  onManualEvolve,
  onUpgradeGemRank,
  onUnlockDaycareSlot,
  onAutoCounterTeam,
  onSavePreset,
  onApplyPreset,
  onDeletePreset,
  onOpenAdvisor,
  onOpenRaids,
  onToggleLock,
  onToggleShinyVisual,
  onTogglePartyPin,
  onEvolveAllReady,
  onConsolidateDuplicates,
  onWonderTradeSpecies,
  onToggleDaycareSlot,
  onSetDaycareDitto,
  onToggleDaycareHelper,
  onPetDaycare,
  onClaimManaphyQuest,
  onBuyEgg,
  onHatchEgg,
  onAutoFillDaycare,
  onToggleDaycareAutoHatch,
  onToggleDaycareAutoFill,
  onCycleDaycareRotateMode,
  onToggleDaycareQueue,
  onMoveDaycareQueueItem,
  onSmartFillDaycareQueue,
  onClearDaycareQueue,
  onHatchAllReadyEggs,
  onUseMint,
  onUseRainbowPokeblock,
  onFeedTaste,
  onResetTaste,
  onApplyOptimalTaste,
  onUpdateState,
  onUseBottleCap,
  onUseVitamin,
  onMaxEvStat,
  onApplyRecommendedEvs,
  onResetEvs,
  onToggleEvLock,
}: TeamTabProps) {
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [internalFilter, setInternalFilter] = useState<BoxFilter>('all');
  const [sortBy, setSortBy] = useState<BoxSort>('power');
  const [presetManageOpen, setPresetManageOpen] = useState(false);
  const [swapMode, setSwapMode] = useState(false);
  const [swapFromIdx, setSwapFromIdx] = useState<number | null>(null);
  const [branchEvoUid, setBranchEvoUid] = useState<string | null>(null);
  const [maxCandyMonUid, setMaxCandyMonUid] = useState<string | null>(null);
  const filter = boxFilter ?? internalFilter;
  const setFilter = (next: BoxFilter) => {
    setInternalFilter(next);
    onChangeBoxFilter?.(next);
  };

  const party = getPartyPokemon(state);
  const partySet = new Set(state.partyUids);
  const daycareSet = new Set(state.daycare?.slotUids ?? []);
  const pinnedSet = new Set(state.pinnedPartyUids ?? []);
  const actionableEvoUids = useMemo(() => getActionableEvolutionUids(state), [state]);
  const readySingleEvoCount = state.collection.filter((p) => {
    const evos = POKEDEX[p.speciesId]?.evolvesTo;
    return Boolean(evos && evos.length === 1 && actionableEvoUids.has(p.uid));
  }).length;
  const consolidatableCount = useMemo(
    () => (onConsolidateDuplicates ? countConsolidatableDuplicates(state) : 0),
    [state, onConsolidateDuplicates]
  );
  const levelCap = getCurrentLevelCap(state);
  const nextGym = getNextUndefeatedGym(state);

  const selectedMon: OwnedPokemon | null =
    selectedUid ? (state.collection.find((p) => p.uid === selectedUid) ?? null) : null;
  const partyIdx = selectedMon ? party.findIndex((p) => p.uid === selectedMon.uid) : -1;
  const eliteTier = state.elite?.highestTierCleared ?? 0;
  const shinyDexMult = getShinyDexBonus(state).statMult;
  const selectedStats = selectedMon ? computePokemonStats(selectedMon, eliteTier, shinyDexMult) : null;
  const selectedSp = selectedMon ? POKEDEX[selectedMon.speciesId] : null;
  const availableMegas = selectedMon ? MEGA_BY_SPECIES[selectedMon.speciesId] ?? [] : [];
  const availableForms = selectedMon ? SPECIAL_FORMS_BY_SPECIES[selectedMon.speciesId] ?? [] : [];
  const descendantMegaHints = useMemo(() => {
    if (!selectedMon || availableMegas.length > 0) return [];
    const seen = new Set<number>();
    const results: Array<{ speciesId: number; name: string; count: number }> = [];
    const visit = (id: number, depth: number) => {
      if (depth >= 2) return;
      const sp = POKEDEX[id];
      if (!sp) return;
      for (const evo of sp.evolvesTo) {
        if (seen.has(evo.to)) continue;
        seen.add(evo.to);
        const megas = MEGA_BY_SPECIES[evo.to];
        if (megas?.length) {
          results.push({
            speciesId: evo.to,
            name: POKEDEX[evo.to]?.name ?? `#${evo.to}`,
            count: megas.length,
          });
        }
        visit(evo.to, depth + 1);
      }
    };
    visit(selectedMon.speciesId, 0);
    return results;
  }, [selectedMon, availableMegas.length]);

  const filteredBox = useMemo(() => {
    const list = state.collection.filter((p) => {
      const sp = POKEDEX[p.speciesId];
      if (filter === 'locked') return Boolean(p.locked);
      if (filter === 'evolve') return actionableEvoUids.has(p.uid);
      if (filter === 'shiny') return p.shiny;
      if (filter === 'legendary') return Boolean(sp?.isLegendary || sp?.isMythical);
      if (filter === 'mega') return Boolean(MEGA_BY_SPECIES[p.speciesId]?.length);
      if (filter === 'form') return Boolean(SPECIAL_FORMS_BY_SPECIES[p.speciesId]?.length);
      return true;
    });
    return [...list].sort((a, b) => {
      const lockDiff = Number(Boolean(b.locked)) - Number(Boolean(a.locked));
      if (lockDiff !== 0) return lockDiff;
      if (sortBy === 'level') {
        return (
          b.level - a.level ||
          computePokemonStats(b, eliteTier, shinyDexMult).power -
            computePokemonStats(a, eliteTier, shinyDexMult).power
        );
      }
      if (sortBy === 'dex') return a.speciesId - b.speciesId;
      return (
        computePokemonStats(b, eliteTier, shinyDexMult).power -
        computePokemonStats(a, eliteTier, shinyDexMult).power
      );
    });
  }, [state.collection, filter, sortBy, eliteTier, shinyDexMult, actionableEvoUids]);

  const readyEggs = (state.daycare?.eggs ?? []).filter((e) => e.steps >= e.stepsRequired).length;

  return (
    <div className="flex flex-col gap-3 p-3 pb-4">
      {/* Sub-tab Switcher: Party/Box vs Mega Studio vs Daycare vs Wonder Trade */}
      <div className="sticky top-0 z-20 bg-[#0b101b]/95 backdrop-blur-md py-1 -mx-2.5 px-2.5">
        <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-900/90 border border-white/10">
          <button
            type="button"
            onClick={() => onChangeSubTab('team')}
            className={`py-2 px-0.5 rounded-xl text-[10px] font-black flex items-center justify-center gap-0.5 transition ${
              subTab === 'team'
                ? 'bg-amber-400/22 border border-amber-400/55 text-amber-100'
                : 'text-slate-400'
            }`}
          >
            ⚔️ 队伍
          </button>
          <button
            type="button"
            onClick={() => onChangeSubTab('mega')}
            className={`py-2 px-0.5 rounded-xl text-[10px] font-black flex items-center justify-center gap-0.5 transition ${
              subTab === 'mega'
                ? 'bg-purple-500/25 border border-purple-400/60 text-purple-100'
                : 'text-slate-400'
            }`}
          >
            💎 Mega
          </button>
          <button
            type="button"
            onClick={() => onChangeSubTab('daycare')}
            className={`relative py-2 px-0.5 rounded-xl text-[10px] font-black flex items-center justify-center gap-0.5 transition ${
              subTab === 'daycare'
                ? 'bg-emerald-500/22 border border-emerald-400/55 text-emerald-100'
                : 'text-slate-400'
            }`}
          >
            🥚 孵蛋
            {readyEggs > 0 && (
              <span className="px-1 rounded-full bg-amber-400 text-slate-950 text-[8px] font-black tabular-nums">
                {readyEggs}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => onChangeSubTab('trade')}
            className={`relative py-2 px-0.5 rounded-xl text-[10px] font-black flex items-center justify-center gap-0.5 transition ${
              subTab === 'trade'
                ? 'bg-sky-500/22 border border-sky-400/55 text-sky-100'
                : 'text-slate-400'
            }`}
          >
            <Globe className="w-3 h-3" />
            交换
            <span className="px-1 rounded-full bg-sky-400/25 text-sky-100 text-[8px] font-black tabular-nums">
              {state.wonderTradeCharges ?? WONDER_TRADE_MAX_CHARGES}
            </span>
          </button>
        </div>
      </div>

      {subTab === 'trade' ? (
        <WonderTradePanel
          state={state}
          onWonderTradeSpecies={onWonderTradeSpecies}
        />
      ) : subTab === 'mega' ? (
        <MegaStudioPanel
          state={state}
          onEquipMega={onEquipMega}
          onSwitchForm={onSwitchForm}
          onToggleShinyVisual={onToggleShinyVisual}
          onOpenRaids={onOpenRaids}
        />
      ) : subTab === 'daycare' ? (
        <DaycarePanel
          state={state}
          onToggleDaycareSlot={onToggleDaycareSlot}
          onUnlockDaycareSlot={onUnlockDaycareSlot}
          onSetDaycareDitto={onSetDaycareDitto}
          onToggleDaycareHelper={onToggleDaycareHelper}
          onPetDaycare={onPetDaycare}
          onClaimManaphyQuest={onClaimManaphyQuest}
          onBuyEgg={onBuyEgg}
          onHatchEgg={onHatchEgg}
          onAutoFillDaycare={onAutoFillDaycare}
          onToggleDaycareAutoHatch={onToggleDaycareAutoHatch}
          onToggleDaycareAutoFill={onToggleDaycareAutoFill}
          onCycleDaycareRotateMode={onCycleDaycareRotateMode}
          onToggleDaycareQueue={onToggleDaycareQueue}
          onMoveDaycareQueueItem={onMoveDaycareQueueItem}
          onSmartFillDaycareQueue={onSmartFillDaycareQueue}
          onClearDaycareQueue={onClearDaycareQueue}
          onHatchAllReadyEggs={onHatchAllReadyEggs}
        />
      ) : (
        <>
          {/* 1. Active 6-Pokémon Party Showcase */}
      <section className="poke-card-active rounded-2xl p-2.5">
        <div className="flex flex-col gap-1.5 mb-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-black text-amber-200 flex items-center gap-1 flex-wrap">
                <Crown className="w-3.5 h-3.5 shrink-0" />
                <span>出战主力小队 ({party.length}/6)</span>
                <span className="px-1.5 py-[0.5px] rounded-full bg-black/40 border border-white/15 text-[8.5px] font-bold text-slate-200 tabular-nums">
                  传说 {party.filter((m) => POKEDEX[m.speciesId]?.isLegendary || POKEDEX[m.speciesId]?.isMythical).length}/1 · Mega {party.filter((m) => Boolean(m.megaId)).length}/1
                </span>
              </div>
              <div className="text-[9.5px] text-slate-400">
                等级上限 Lv.{levelCap} · 支持同种 Mega+普通同队 · 📌可锁定固定出战位
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 flex-wrap">
            {onOpenAdvisor && (
              <button
                type="button"
                onClick={onOpenAdvisor}
                className="px-2 py-1 rounded-xl bg-amber-400/20 border border-amber-400/50 text-[10px] font-black text-amber-200 flex items-center gap-0.5 active:scale-95"
              >
                🧠 胜率/推荐
              </button>
            )}
            {nextGym && (
              <button
                type="button"
                onClick={onAutoCounterTeam}
                className="px-2.5 py-1 rounded-xl bg-sky-500/20 border border-sky-400/55 text-[10px] font-black text-sky-200 flex items-center gap-1 active:scale-95 shrink-0"
              >
                <Shield className="w-3 h-3" />
                克制{nextGym.leaderName}
              </button>
            )}
            {onReorderParty && party.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  setSwapMode((v) => !v);
                  setSwapFromIdx(null);
                }}
                className={`px-2 py-1 rounded-xl border text-[10px] font-black flex items-center gap-0.5 active:scale-95 shrink-0 ${
                  swapMode
                    ? 'bg-cyan-400/25 border-cyan-300 text-cyan-100'
                    : 'bg-white/6 border-white/15 text-slate-200'
                }`}
              >
                {swapMode ? '✓ 完成换位' : '🔀 换位'}
              </button>
            )}
          </div>
        </div>

        {swapMode && (
          <div className="mb-1.5 px-2 py-1 rounded-xl bg-cyan-500/15 border border-cyan-400/45 text-[9.5px] font-bold text-cyan-100 text-center">
            {swapFromIdx !== null
              ? `已选 #${swapFromIdx + 1}，点另一只互换位置`
              : '点击任意一只宝可梦开始互换出战顺序'}
          </div>
        )}

        <div className="grid grid-cols-3 gap-1.5">
          {Array.from({ length: 6 }).map((_, idx) => {
            const mon = party[idx];
            if (!mon) {
              return (
                <div
                  key={idx}
                  className="h-20 rounded-xl bg-black/30 border border-dashed border-white/10 flex items-center justify-center text-[10px] text-slate-500"
                >
                  空槽位
                </div>
              );
            }
            const st = computePokemonStats(mon, eliteTier, shinyDexMult);
            const active = selectedMon?.uid === mon.uid;
            const pinned = pinnedSet.has(mon.uid);
            const isSwapSource = swapMode && swapFromIdx === idx;
            const isSwapTargetHint = swapMode && swapFromIdx !== null && swapFromIdx !== idx;
            return (
              <button
                key={mon.uid}
                type="button"
                onClick={() => {
                  if (swapMode) {
                    if (swapFromIdx === null) {
                      setSwapFromIdx(idx);
                    } else if (swapFromIdx === idx) {
                      setSwapFromIdx(null);
                    } else {
                      onReorderParty?.(swapFromIdx, idx);
                      setSwapFromIdx(null);
                    }
                    return;
                  }
                  setSelectedUid(mon.uid);
                }}
                className={`relative p-1.5 rounded-xl border text-left transition active:scale-95 flex flex-col items-center ${
                  isSwapSource
                    ? 'bg-cyan-500/22 border-cyan-300 ring-2 ring-cyan-300 animate-pulse'
                    : isSwapTargetHint
                      ? 'bg-amber-400/12 border-cyan-300/60 border-dashed'
                      : active
                        ? 'bg-amber-400/20 border-amber-400'
                        : pinned
                          ? 'border-amber-300/90 bg-amber-400/20'
                          : 'bg-black/40 border-white/10'
                }`}
              >
                {(state.buddyUid === mon.uid || pinned) && (
                  <span className="absolute top-1 left-1 flex items-center gap-0.5 leading-none pointer-events-none">
                    {state.buddyUid === mon.uid && (
                      <span className="text-[9px]" title="搭档 +30% EXP">
                        ⭐
                      </span>
                    )}
                    {pinned && (
                      <span className="text-[9px]" title="已锁定固定出战位">
                        📌
                      </span>
                    )}
                  </span>
                )}
                {mon.megaId ? (
                  <span className="absolute top-1 right-1 text-[9px] leading-none pointer-events-none" title="Mega 激活">
                    💎
                  </span>
                ) : mon.formId ? (
                  <span className="absolute top-1 right-1 text-[9px] leading-none pointer-events-none" title="特殊形态激活">
                    🌀
                  </span>
                ) : null}
                <PokemonSprite
                  speciesId={mon.speciesId}
                  megaId={mon.megaId}
                  formId={mon.formId}
                  shiny={Boolean(mon.shiny && !mon.useNormalVisual)}
                  size={44}
                />
                <div className="text-[10px] font-extrabold text-white truncate max-w-full leading-tight">
                  {mon.shiny && mon.useNormalVisual ? '✨' : ''}
                  {st.name}
                </div>
                <div className="flex items-center justify-center gap-1 max-w-full mt-0.5 flex-wrap">
                  <span
                    className={`px-1 rounded text-[7.5px] font-black leading-tight tabular-nums shrink-0 ${
                      idx === 0
                        ? 'bg-amber-400/25 border border-amber-300/60 text-amber-200'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {idx === 0 ? '#1首发' : `#${idx + 1}`}
                  </span>
                  <span className="text-[8.5px] text-slate-300 tabular-nums truncate">
                    Lv.{mon.level}
                  </span>
                  {(mon.gemRank ?? 0) > 0 && (
                    <span className="px-1 rounded bg-cyan-500/25 border border-cyan-300/60 text-cyan-200 text-[7.5px] font-black leading-tight tabular-nums shrink-0">
                      R{mon.gemRank}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {(onSavePreset || onApplyPreset || onDeletePreset) && (
          <div className="mt-2 pt-2 border-t border-white/10">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-[9.5px] font-bold text-slate-300">
                📋 队伍预设 (5 槽){presetManageOpen ? ' · 可覆盖保存或清除' : ' · 点空槽存 / 点已存切换'}
              </span>
              {(onSavePreset || onDeletePreset) && (
                <button
                  type="button"
                  onClick={() => setPresetManageOpen((v) => !v)}
                  className={`px-1.5 py-0.5 rounded-md border text-[8.5px] font-black active:scale-95 ${
                    presetManageOpen
                      ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                      : 'bg-white/6 border-white/12 text-slate-300'
                  }`}
                >
                  {presetManageOpen ? '完成' : '存/删'}
                </button>
              )}
            </div>
            <div className="grid grid-cols-5 gap-1">
              {[0, 1, 2, 3, 4].map((slotIdx) => {
                const preset = (state.teamPresets ?? []).find((p) => p.id === `preset_${slotIdx}`);
                const hasPreset = Boolean(preset);
                return (
                  <div key={slotIdx} className="flex flex-col gap-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (hasPreset) {
                          onApplyPreset?.(slotIdx);
                        } else {
                          onSavePreset?.(slotIdx);
                        }
                      }}
                      title={
                        preset
                          ? `${preset.name}（${preset.partyUids.length}只）· 点击切换`
                          : `空预设槽 ${slotIdx + 1} · 点击保存当前队伍`
                      }
                      className={`py-1 px-0.5 rounded-lg border text-center transition active:scale-95 ${
                        hasPreset
                          ? 'bg-sky-500/18 border-sky-400/50 text-sky-100'
                          : 'bg-black/30 border-dashed border-white/15 text-slate-400 hover:border-amber-400/45'
                      }`}
                    >
                      <div className="text-[9px] font-black leading-none tabular-nums">
                        {`预设${slotIdx + 1}`}
                      </div>
                      <div className="text-[7.5px] leading-tight mt-0.5 opacity-85 tabular-nums truncate">
                        {preset ? `${preset.partyUids.length}只` : '空'}
                      </div>
                    </button>
                    {presetManageOpen && (
                      <div className="grid grid-cols-2 gap-0.5">
                        {onSavePreset && (
                          <button
                            type="button"
                            onClick={() => onSavePreset(slotIdx)}
                            title={`覆盖保存当前队伍到预设${slotIdx + 1}`}
                            className={`py-0.5 rounded bg-emerald-500/20 border border-emerald-400/45 text-[8px] font-black text-emerald-200 leading-none active:scale-95 ${
                              !hasPreset || !onDeletePreset ? 'col-span-2' : ''
                            }`}
                          >
                            存
                          </button>
                        )}
                        {hasPreset && onDeletePreset && (
                          <button
                            type="button"
                            onClick={() => onDeletePreset(slotIdx)}
                            title={`删除预设${slotIdx + 1}`}
                            className="py-0.5 rounded bg-rose-500/20 border border-rose-400/45 text-[8px] font-black text-rose-200 leading-none active:scale-95"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 2. Selected Pokémon Inspector Bottom-Sheet Drawer */}
      {selectedMon && selectedStats && selectedSp && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 p-2"
          onClick={() => setSelectedUid(null)}
        >
          <section
            className="w-full max-w-[410px] max-h-[80vh] overflow-y-auto poke-scroll rounded-2xl border border-amber-400/50 bg-[#0f1624] p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky -top-3 z-10 -mx-3 -mt-3 mb-2.5 flex items-center justify-between gap-2 border-b border-white/10 bg-[#0f1624]/95 px-3 pt-2.5 pb-2 backdrop-blur-md">
              <div className="min-w-0 flex items-center gap-1.5">
                <span className="text-xs font-black text-amber-200 truncate">
                  {selectedMon.shiny ? '✨ ' : ''}
                  {selectedStats.name}
                </span>
                <span className="text-[10px] font-bold text-slate-300 tabular-nums shrink-0">
                  Lv.{selectedMon.level}{(selectedMon.gemRank ?? 0) > 0 ? ` · R${selectedMon.gemRank}` : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUid(null)}
                className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-[10px] font-black text-slate-100 shrink-0 active:scale-95"
              >
                × 关闭
              </button>
            </div>
            <div className="flex items-start gap-2.5">
            <div className="flex flex-col items-center gap-1 shrink-0">
              <div className="p-1.5 rounded-2xl bg-black/45 border border-white/10">
                <PokemonSprite
                  speciesId={selectedMon.speciesId}
                  megaId={selectedMon.megaId}
                  formId={selectedMon.formId}
                  shiny={Boolean(selectedMon.shiny && !selectedMon.useNormalVisual)}
                  size={68}
                />
              </div>
              {selectedMon.shiny && onToggleShinyVisual && (
                <div className="grid grid-cols-2 gap-0.5 p-0.5 rounded-lg bg-slate-950/90 border border-amber-400/35 w-full">
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedMon.useNormalVisual) onToggleShinyVisual(selectedMon.uid);
                    }}
                    className={`py-0.5 px-1 rounded text-[8.5px] font-black transition active:scale-95 ${
                      !selectedMon.useNormalVisual
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-400 hover:text-amber-200'
                    }`}
                  >
                    ✨闪光
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!selectedMon.useNormalVisual) onToggleShinyVisual(selectedMon.uid);
                    }}
                    className={`py-0.5 px-1 rounded text-[8.5px] font-black transition active:scale-95 ${
                      selectedMon.useNormalVisual
                        ? 'bg-sky-400 text-slate-950'
                        : 'text-slate-400 hover:text-sky-200'
                    }`}
                  >
                    通常
                  </button>
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <div className="text-sm font-black text-white truncate">
                  {selectedMon.shiny ? '✨ ' : ''}
                  {selectedStats.name}
                  {(selectedMon.gemRank ?? 0) > 0 && (
                    <span className="ml-1 text-[10px] text-cyan-300">R{selectedMon.gemRank}</span>
                  )}
                </div>
                <span className="text-xs font-black text-sky-300 tabular-nums shrink-0">
                  战力 {selectedStats.power}
                </span>
              </div>

              <div className="mt-1 flex items-center gap-1 flex-wrap">
                {selectedStats.types.map((t) => (
                  <span
                    key={t}
                    className="px-1.5 py-[0.5px] rounded text-[9px] font-bold"
                    style={{ color: TYPE_META[t].color, backgroundColor: TYPE_META[t].bg }}
                  >
                    {TYPE_META[t].name}
                  </span>
                ))}
                {selectedMon.shiny && (
                  <span className="px-1.5 py-[0.5px] rounded bg-amber-400/20 text-amber-200 text-[8.5px] font-bold">
                    ✨ 闪光全属性+10%{selectedMon.useNormalVisual ? ' · 通常外观' : ''}
                  </span>
                )}
                {selectedMon.pokerus && (
                  <span className="px-1.5 py-[0.5px] rounded bg-fuchsia-500/25 border border-fuchsia-400/45 text-fuchsia-200 text-[8.5px] font-bold">
                    🦠 病毒(EXP+50%/攻防+6%)
                  </span>
                )}
                {(selectedSp.isLegendary || selectedSp.isMythical) && (
                  <span className="px-1.5 py-[0.5px] rounded bg-purple-500/25 text-purple-200 text-[8.5px] font-bold">
                    👑 传说
                  </span>
                )}
              </div>

              <div className="mt-1.5 grid grid-cols-3 gap-1 text-center text-[9.5px] tabular-nums">
                <div className="py-1 rounded-lg bg-black/40">
                  <div className="text-slate-400 text-[8px]">HP</div>
                  <div className="font-bold text-emerald-300">{selectedStats.maxHp}</div>
                </div>
                <div className="py-1 rounded-lg bg-black/40">
                  <div className="text-slate-400 text-[8px]">物攻</div>
                  <div className="font-bold text-amber-200">{selectedStats.attack}</div>
                </div>
                <div className="py-1 rounded-lg bg-black/40">
                  <div className="text-slate-400 text-[8px]">物防</div>
                  <div className="font-bold text-sky-300">{selectedStats.defense}</div>
                </div>
                <div className="py-1 rounded-lg bg-black/40">
                  <div className="text-slate-400 text-[8px]">特攻</div>
                  <div className="font-bold text-fuchsia-300">{selectedStats.spAttack}</div>
                </div>
                <div className="py-1 rounded-lg bg-black/40">
                  <div className="text-slate-400 text-[8px]">特防</div>
                  <div className="font-bold text-cyan-300">{selectedStats.spDefense}</div>
                </div>
                <div className="py-1 rounded-lg bg-black/40">
                  <div className="text-slate-400 text-[8px]">速度</div>
                  <div className="font-bold text-purple-300">{selectedStats.speed}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Unlocked Signature & Type Moves */}
          <div className="mt-2 flex flex-wrap gap-1">
            {getPokemonMovePool(selectedMon.speciesId, selectedStats.types, selectedMon.level).map(
              (mv) => {
                const isSig = SIGNATURE_MOVES[selectedMon.speciesId]?.id === mv.id;
                const tMeta = TYPE_META[mv.type];
                return (
                  <span
                    key={mv.id}
                    title={mv.desc}
                    className="px-1.5 py-0.5 rounded-lg border text-[9px] font-bold flex items-center gap-1 tabular-nums"
                    style={{
                      color: tMeta.color,
                      backgroundColor: tMeta.bg,
                      borderColor: isSig ? '#facc15' : `${tMeta.color}45`,
                    }}
                  >
                    <span>
                      {isSig ? '★' : ''}
                      {mv.name}
                    </span>
                    <span className="opacity-80">威力{mv.power}</span>
                    {mv.drainPct ? <span className="text-emerald-300">吸</span> : null}
                    {mv.critBonus ? <span className="text-amber-300">暴</span> : null}
                  </span>
                );
              }
            )}
          </div>

          {/* Party Position Controls */}
          {partyIdx >= 0 && (onReorderParty || onMovePartyToLead) && (
            <div className="mt-2 flex items-center gap-1.5 flex-wrap">
              <span className="text-[9.5px] font-bold text-slate-400 tabular-nums">
                {partyIdx === 0 ? '当前位置：#1 首发' : `当前位置：#${partyIdx + 1}`}
              </span>
              {onReorderParty && (
                <>
                  <button
                    type="button"
                    disabled={partyIdx <= 0}
                    onClick={() => onReorderParty(partyIdx, partyIdx - 1)}
                    className="px-2 py-1 rounded-lg bg-slate-800/80 border border-white/15 disabled:opacity-35 text-[9.5px] font-black text-slate-200 active:scale-95"
                  >
                    ⬅ 前移
                  </button>
                  <button
                    type="button"
                    disabled={partyIdx >= party.length - 1}
                    onClick={() => onReorderParty(partyIdx, partyIdx + 1)}
                    className="px-2 py-1 rounded-lg bg-slate-800/80 border border-white/15 disabled:opacity-35 text-[9.5px] font-black text-slate-200 active:scale-95"
                  >
                    ➡ 后移
                  </button>
                </>
              )}
              {onMovePartyToLead && (
                <button
                  type="button"
                  disabled={partyIdx <= 0}
                  onClick={() => onMovePartyToLead(selectedMon.uid)}
                  className="px-2 py-1 rounded-lg bg-amber-400/20 border border-amber-400/55 disabled:opacity-35 text-[9.5px] font-black text-amber-200 active:scale-95"
                >
                  🚩 设为首发
                </button>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {daycareSet.has(selectedMon.uid) ? (
              <>
                <span className="px-2.5 py-1.5 rounded-xl bg-emerald-500/18 border border-emerald-400/50 text-[10.5px] font-black text-emerald-200 flex items-center gap-1">
                  🥚 培育屋寄养中
                </span>
                <button
                  type="button"
                  onClick={() => onToggleDaycareSlot(selectedMon.uid)}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 text-[10.5px] font-black active:scale-95"
                >
                  从培育屋接回
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onToggleParty(selectedMon.uid)}
                  className={`px-3 py-1.5 rounded-xl text-[10.5px] font-black active:scale-95 ${
                    partySet.has(selectedMon.uid)
                      ? 'bg-rose-500/20 border border-rose-400/50 text-rose-200'
                      : 'bg-emerald-500 text-slate-950'
                  }`}
                >
                  {partySet.has(selectedMon.uid) ? '移回宝可梦箱' : '加入出战队伍'}
                </button>
                {onTogglePartyPin && (
                  <button
                    type="button"
                    onClick={() => onTogglePartyPin(selectedMon.uid)}
                    className={`px-2.5 py-1.5 rounded-xl border text-[10.5px] font-bold flex items-center gap-1 active:scale-95 ${
                      pinnedSet.has(selectedMon.uid)
                        ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                        : 'bg-slate-800/70 border-amber-400/35 text-amber-200/90'
                    }`}
                  >
                    {pinnedSet.has(selectedMon.uid) ? '📌 已锁出战位' : '📌 锁定出战位'}
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => onToggleLock(selectedMon.uid)}
              className={`px-2.5 py-1.5 rounded-xl border text-[10.5px] font-bold flex items-center gap-1 active:scale-95 ${
                selectedMon.locked
                  ? 'bg-amber-400/20 border-amber-400/55 text-amber-200'
                  : 'bg-slate-800/70 border-white/15 text-slate-300'
              }`}
            >
              {selectedMon.locked ? '🔒 已锁置顶' : '🔓 锁宠置顶'}
            </button>

            {partySet.has(selectedMon.uid) && (
              <button
                type="button"
                disabled={state.buddyUid === selectedMon.uid}
                onClick={() => onSetBuddy(selectedMon.uid)}
                className="px-2.5 py-1.5 rounded-xl bg-amber-400/20 border border-amber-400/50 disabled:opacity-45 text-[10.5px] font-bold text-amber-200 flex items-center gap-1 active:scale-95"
              >
                <Star className="w-3 h-3" />
                {state.buddyUid === selectedMon.uid ? '当前搭档' : '设为搭档(+30%EXP)'}
              </button>
            )}

            {onUpdateState && selectedMon.level < levelCap && (
              <button
                type="button"
                onClick={() => setMaxCandyMonUid(selectedMon.uid)}
                className="px-2.5 py-1.5 rounded-xl bg-amber-400/22 border border-amber-300/60 text-[10.5px] font-black text-amber-100 active:scale-95"
              >
                ⚡ Max喂糖
              </button>
            )}
            {selectedSp.evolvesTo.length > 1 ? (
              <button
                type="button"
                onClick={() => setBranchEvoUid(selectedMon.uid)}
                className={`px-2.5 py-1.5 rounded-xl border text-[10.5px] font-bold flex items-center gap-1 active:scale-95 ${
                  selectedSp.evolvesTo.some((e) => selectedMon.level >= e.level)
                    ? 'bg-emerald-500/28 border-emerald-400 text-emerald-100 shadow-[0_0_12px_rgba(16,185,129,0.28)]'
                    : 'bg-sky-500/15 border-sky-400/35 text-sky-200/80'
                }`}
              >
                <ArrowUpCircle className="w-3 h-3" />
                {`🌿 选择进化分支 (${selectedSp.evolvesTo.length})`}
              </button>
            ) : (
              selectedSp.evolvesTo.map((evo) => {
                const ready = selectedMon.level >= evo.level;
                return (
                  <button
                    key={evo.to}
                    type="button"
                    disabled={!ready}
                    onClick={() => onManualEvolve(selectedMon.uid, evo.to)}
                    className={`px-2.5 py-1.5 rounded-xl border text-[10.5px] font-bold flex items-center gap-1 active:scale-95 ${
                      ready
                        ? 'bg-emerald-500/28 border-emerald-400 text-emerald-100 shadow-[0_0_12px_rgba(16,185,129,0.28)]'
                        : 'bg-sky-500/15 border-sky-400/35 text-sky-200/60 opacity-50'
                    }`}
                  >
                    <ArrowUpCircle className="w-3 h-3" />
                    {ready
                      ? `✨ 立即进化→${POKEDEX[evo.to]?.name}`
                      : `Lv.${evo.level}进化→${POKEDEX[evo.to]?.name}`}
                  </button>
                );
              })
            )}
          </div>

          {/* Gem Rank Upgrade (Rank I-V, any level, authentic 1.15^rank) */}
          {(() => {
            const gemRank = Math.max(0, Math.min(5, selectedMon.gemRank ?? 0));
            const gemRoman = SUPREME_ROMAN[gemRank] ?? String(gemRank);
            const gemCost = getGemRankUpgradeCost(state, selectedMon);
            const canAfford = gemCost !== null && gemCost.owned >= gemCost.amount;
            return (
              <div className="mt-2 rounded-xl bg-cyan-500/10 border border-cyan-400/45 p-2 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="font-black text-cyan-200">
                    💎 宝石升阶 · ×1.15/阶（满阶 ×2.01）
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[10px] tabular-nums">
                  <span className="font-bold text-slate-200">
                    当前 Rank {gemRoman} ({gemRank}/5)
                  </span>
                  <span className="font-black text-cyan-300">
                    ×{Math.pow(1.15, gemRank).toFixed(2)} 全属性
                  </span>
                </div>
                {gemCost === null ? (
                  <div className="px-2.5 py-1.5 rounded-xl bg-cyan-500/20 border border-cyan-300/65 text-[10px] font-black text-cyan-100 text-center">
                    ✓ 已达 Rank V 满阶（×2.01）
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-bold tabular-nums ${
                        canAfford ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {gemCost.icon} {gemCost.label} {gemCost.owned}/{gemCost.amount}
                    </span>
                    <button
                      type="button"
                      disabled={!onUpgradeGemRank || !canAfford}
                      onClick={() => onUpgradeGemRank?.(selectedMon.uid)}
                      className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 disabled:opacity-40 text-slate-950 text-[10px] font-black shrink-0 active:scale-95"
                    >
                      💎 升阶
                    </button>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Mega Stone Equipment Row */}
          {selectedMon.megaId && MEGA_FORMS[selectedMon.megaId]?.isLegendaryMega ? (
            <div className="mt-2 pt-2 border-t border-white/10">
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-purple-500/20 border border-purple-400/50 text-[10px] font-bold text-purple-100 leading-snug">
                👑 独立传说 Mega/原始个体（与普通形态独立共存，可单独配性格与EV）
              </span>
            </div>
          ) : availableMegas.length > 0 ? (
            (() => {
              const stoneMegas = availableMegas.filter((m) => !m.isLegendaryMega);
              const legMegas = availableMegas.filter((m) => m.isLegendaryMega);
              return (
                <div className="mt-2 pt-2 border-t border-white/10 flex flex-col gap-1.5">
                  {stoneMegas.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold text-purple-300 flex items-center gap-1">
                        <Gem className="w-3 h-3" />
                        超级进化：
                      </span>
                      {stoneMegas.map((m) => {
                        const equipped = selectedMon.megaId === m.id;
                        const unlocked = state.ownedMegaStones.includes(m.id);
                        return (
                          <button
                            key={m.id}
                            type="button"
                            disabled={!unlocked}
                            onClick={() => onEquipMega(selectedMon.uid, equipped ? null : m.id)}
                            className={`px-2 py-1 rounded-lg border text-[10px] font-bold active:scale-95 ${
                              equipped
                                ? 'bg-purple-500 text-white border-purple-300'
                                : unlocked
                                  ? 'bg-purple-500/18 border-purple-400/50 text-purple-200'
                                  : 'bg-black/30 border-white/10 text-slate-500'
                            }`}
                          >
                            {equipped ? `✓ ${m.name}(点击卸下)` : unlocked ? `装备 ${m.stoneName}` : `🔒 ${m.stoneName}(天气战掉落)`}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {legMegas.length > 0 && (
                    <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-amber-400/10 border border-amber-400/35 text-[9.5px] text-amber-100">
                      <span className="min-w-0 leading-snug">
                        {`👑 传说 Mega/原始形态（${legMegas.map((m) => m.name).join(' / ')}）需在「传说战」作为独立个体收服，可与普通形态同箱共存`}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenRaids?.({ tab: 'legendary', megaId: legMegas[0].id })}
                        className="px-2 py-1 rounded-md bg-amber-400/25 border border-amber-300/60 text-[9px] font-black text-amber-100 shrink-0 active:scale-95"
                      >
                        前往团战
                      </button>
                    </div>
                  )}
                </div>
              );
            })()
          ) : descendantMegaHints.length > 0 ? (
            <div className="mt-2 pt-2 border-t border-white/10 flex flex-wrap gap-1.5">
              {descendantMegaHints.map((h) => (
                <span
                  key={h.speciesId}
                  className="px-2 py-1 rounded-full bg-purple-500/18 border border-purple-400/50 text-[10px] font-bold text-purple-200"
                >
                  💎 进化为【{h.name}】后可解锁 {h.count} 种 Mega/原始形态！
                </span>
              ))}
            </div>
          ) : null}
          {/* Special Form Switching Row (does NOT occupy Mega slot) */}
          {availableForms.length > 0 && onSwitchForm && (
            <div className="mt-2 pt-2 border-t border-white/10 flex flex-col gap-1.5">
              <div className="text-[10px] font-bold text-cyan-300 flex items-center gap-1">
                <span>🌀 特殊形态切换（不占 Mega 位 · 共 {availableForms.length} 种形态）：</span>
              </div>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => onSwitchForm(selectedMon.uid, null)}
                  className={`px-2 py-1 rounded-lg border text-[9.5px] font-bold active:scale-95 ${
                    !selectedMon.formId
                      ? 'bg-cyan-500 text-slate-950 border-cyan-200'
                      : 'bg-black/30 border-white/12 text-slate-300'
                  }`}
                >
                  {!selectedMon.formId ? '✓ 通常形态' : '通常形态'}
                </button>
                {availableForms.map((f) => {
                  const active = selectedMon.formId === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      title={`${f.name}（${f.itemName}）：${f.desc}`}
                      onClick={() => onSwitchForm(selectedMon.uid, active ? null : f.id)}
                      className={`px-2 py-1 rounded-lg border text-[9.5px] font-bold active:scale-95 ${
                        active
                          ? 'bg-cyan-500 text-slate-950 border-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.35)]'
                          : 'bg-cyan-500/14 border-cyan-400/40 text-cyan-100'
                      }`}
                    >
                      {active ? `✓ ${f.shortLabel}` : `${f.shortLabel}`}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {/* Special Evolution Hint (Weather / Day-Night / Party) */}
          {(() => {
            const hint = getSpecialEvolutionHint(selectedMon.speciesId, state);
            if (!hint) return null;
            return (
              <div className="mt-2 px-2.5 py-1.5 rounded-xl bg-indigo-500/15 border border-indigo-400/40 text-[10px] font-bold text-indigo-100">
                {hint}
              </div>
            );
          })()}

          {/* Pokéblock Taste & Nature Panel */}
          <div className="mt-2 pt-2 border-t border-white/10">
            <PokemonGeneticsPanel
              mon={selectedMon}
              coins={state.coins}
              stardust={state.stardust}
              onUseMint={onUseMint}
              onUseRainbowPokeblock={onUseRainbowPokeblock}
              onFeedTaste={onFeedTaste}
              onResetTaste={onResetTaste}
              onApplyOptimalTaste={onApplyOptimalTaste}
              rainbowPokeblocks={state.candyFactory.rainbowPokeblocks ?? 0}
              stateForTastePlan={state}
              onUseBottleCap={onUseBottleCap}
              onUseVitamin={onUseVitamin}
              onMaxEvStat={onMaxEvStat}
              onApplyRecommendedEvs={onApplyRecommendedEvs}
              onResetEvs={onResetEvs}
              onToggleEvLock={onToggleEvLock}
            />
          </div>
          </section>
        </div>
      )}

      {/* 3. Unlimited PC Box */}
      <section className="poke-card rounded-2xl p-2.5">
        <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-extrabold text-white">
              📦 宝可梦箱 ({state.collection.length} 只)
            </span>
            {readySingleEvoCount > 0 && onEvolveAllReady && (
              <button
                type="button"
                onClick={onEvolveAllReady}
                className="px-2 py-0.5 rounded-lg bg-emerald-500/28 border border-emerald-400 text-[9.5px] font-black text-emerald-100 active:scale-95 shadow-[0_0_10px_rgba(16,185,129,0.25)]"
              >
                🌟 一键进化({readySingleEvoCount})
              </button>
            )}
            {consolidatableCount > 0 && onConsolidateDuplicates && (
              <button
                type="button"
                onClick={onConsolidateDuplicates}
                className="px-2 py-0.5 rounded-lg bg-amber-500/25 border border-amber-400/70 text-[9.5px] font-black text-amber-100 active:scale-95"
              >
                🧹 合并重复({consolidatableCount})
              </button>
            )}
          </div>
          <div className="flex items-center gap-1 text-[9.5px]">
            {(
              [
                ['power', '战力'],
                ['level', '等级'],
                ['dex', '图鉴'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setSortBy(k)}
                className={`px-1.5 py-0.5 rounded border font-bold ${
                  sortBy === k
                    ? 'bg-amber-400/20 border-amber-400/60 text-amber-200'
                    : 'bg-black/30 border-white/10 text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1 mb-2">
          {(
            [
              ['all', '全部'],
              ['locked', '🔒已锁'],
              ['evolve', '🌟可进化'],
              ['shiny', '✨闪光'],
              ['legendary', '👑传说'],
              ['mega', '💎可Mega'],
              ['form', '🌀形态'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={`px-2 py-1 rounded-lg border text-[10px] font-bold ${
                filter === k
                  ? 'bg-sky-500/22 border-sky-400/60 text-sky-200'
                  : 'bg-black/30 border-white/8 text-slate-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-4 gap-1.5 max-h-[340px] overflow-y-auto poke-scroll">
          {filteredBox.map((mon) => {
            const st = computePokemonStats(mon, eliteTier, shinyDexMult);
            const inParty = partySet.has(mon.uid);
            const inDaycare = daycareSet.has(mon.uid);
            const isPinned = pinnedSet.has(mon.uid);
            const canEvolve = actionableEvoUids.has(mon.uid);
            const selected = selectedMon?.uid === mon.uid;
            return (
              <button
                key={mon.uid}
                type="button"
                onClick={() => setSelectedUid(mon.uid)}
                className={`relative p-1.5 rounded-xl border flex flex-col items-center transition active:scale-95 ${
                  selected
                    ? 'bg-amber-400/20 border-amber-400'
                    : inDaycare
                      ? 'border-emerald-400/50 bg-emerald-500/10'
                      : inParty
                        ? 'bg-emerald-500/12 border-emerald-400/45'
                        : 'bg-black/35 border-white/8'
                }`}
              >
                {(inParty || inDaycare || isPinned) && (
                  <span className="absolute top-0.5 left-1 flex items-center gap-0.5 leading-none pointer-events-none">
                    {inDaycare && (
                      <span className="text-[7.5px] font-black text-emerald-300" title="培育屋寄养中">
                        育
                      </span>
                    )}
                    {!inDaycare && inParty && (
                      <span className="text-[7.5px] font-black text-emerald-300">
                        队
                      </span>
                    )}
                    {isPinned && (
                      <span className="text-[7.5px]" title="已锁定固定出战位">
                        📌
                      </span>
                    )}
                  </span>
                )}
                {mon.megaId ? (
                  <span className="absolute top-0.5 right-1 text-[8px] leading-none pointer-events-none">💎</span>
                ) : mon.formId ? (
                  <span className="absolute top-0.5 right-1 text-[8px] leading-none pointer-events-none">🌀</span>
                ) : null}
                {canEvolve && (
                  <span className="absolute bottom-0.5 left-0.5 text-[8.5px] font-black text-emerald-300 leading-none pointer-events-none" title="可进化">
                    ⬆
                  </span>
                )}
                {mon.locked && (
                  <span className="absolute bottom-0.5 right-0.5 text-[8px] leading-none pointer-events-none" title="已锁定置顶保护">
                    🔒
                  </span>
                )}
                <PokemonSprite
                  speciesId={mon.speciesId}
                  megaId={mon.megaId}
                  formId={mon.formId}
                  shiny={Boolean(mon.shiny && !mon.useNormalVisual)}
                  size={40}
                />
                <span className="text-[9px] font-bold text-slate-100 truncate max-w-full leading-tight">
                  {mon.shiny && mon.useNormalVisual ? '✨' : ''}
                  {st.name}
                </span>
                <span className="text-[8px] text-slate-400 tabular-nums flex items-center justify-center gap-0.5 max-w-full">
                  <span className="truncate">
                    Lv.{mon.level}
                  </span>
                  {(mon.gemRank ?? 0) > 0 && (
                    <span className="px-1 rounded bg-cyan-500/25 border border-cyan-300/60 text-cyan-200 text-[7px] font-black leading-tight tabular-nums shrink-0">
                      R{mon.gemRank}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </section>
        </>
      )}

      {branchEvoUid && (() => {
        const mon = state.collection.find((p) => p.uid === branchEvoUid);
        if (!mon) return null;
        return (
          <BranchEvolutionModal
            state={state}
            mon={mon}
            onSelectEvolution={(targetId) => onManualEvolve(mon.uid, targetId)}
            onClose={() => setBranchEvoUid(null)}
          />
        );
      })()}

      {maxCandyMonUid && onUpdateState && (() => {
        const mon = state.collection.find((p) => p.uid === maxCandyMonUid);
        if (!mon) return null;
        return (
          <MaxCandyFeedModal
            state={state}
            mon={mon}
            onConfirm={(next) => onUpdateState(next)}
            onClose={() => setMaxCandyMonUid(null)}
          />
        );
      })()}
    </div>
  );
}
