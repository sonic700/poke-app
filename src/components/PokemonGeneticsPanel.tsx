import { ChevronDown } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  computeOptimalPokeblockPlan,
  getRecommendedBuild,
  POKEBLOCK_COIN_COST,
  TASTE_MAX_POINTS,
  TASTE_MAX_RAISED_STATS,
} from '../engine/genetics';
import { computeTasteMult } from '../engine/stats';
import type { NatureId, OwnedPokemon } from '../types/game';
import { BottomSheetPicker, type BottomSheetOption } from './BottomSheetPicker';

export interface PokemonGeneticsPanelProps {
  mon: OwnedPokemon;
  coins: number;
  stardust: number;
  onUseMint: (uid: string, nature: NatureId) => void;
  onUseRainbowPokeblock?: (uid: string, nature: NatureId) => void;
  onFeedTaste?: (uid: string, statIdx: 1 | 2 | 3 | 4 | 5) => void;
  onResetTaste?: (uid: string) => void;
  onApplyOptimalTaste?: (uid: string) => void;
  rainbowPokeblocks?: number;
  stateForTastePlan?: import('../types/game').GameState;
  // Legacy IV/EV props kept optional for compatibility
  onUseBottleCap?: (uid: string) => void;
  onUseVitamin?: (uid: string, statIdx: 0 | 1 | 2 | 3 | 4 | 5) => void;
  onMaxEvStat?: (uid: string, statIdx: 0 | 1 | 2 | 3 | 4 | 5) => void;
  onApplyRecommendedEvs?: (uid: string) => void;
  onResetEvs?: (uid: string) => void;
  onToggleEvLock?: (uid: string) => void;
}

type TasteStatIdx = 1 | 2 | 3 | 4 | 5;

interface NatureEntry {
  id: NatureId;
  name: string;
  up: TasteStatIdx | null;
  down: TasteStatIdx | null;
  summary: string;
}

const TASTE_STAT_LABELS: Record<TasteStatIdx, string> = {
  1: '物攻',
  2: '物防',
  3: '特攻',
  4: '特防',
  5: '速度',
};

const TASTE_INDICES: readonly TasteStatIdx[] = [1, 2, 3, 4, 5];
const MINT_COST = 300;

const NATURE_LIST: readonly NatureEntry[] = [
  { id: 'hardy', name: '勤奋', up: null, down: null, summary: '平衡' },
  { id: 'lonely', name: '怕寂寞', up: 1, down: 2, summary: '+物攻/-物防' },
  { id: 'brave', name: '勇敢', up: 1, down: 5, summary: '+物攻/-速度' },
  { id: 'adamant', name: '固执', up: 1, down: 3, summary: '+物攻/-特攻' },
  { id: 'naughty', name: '顽皮', up: 1, down: 4, summary: '+物攻/-特防' },
  { id: 'bold', name: '大胆', up: 2, down: 1, summary: '+物防/-物攻' },
  { id: 'docile', name: '坦率', up: null, down: null, summary: '平衡' },
  { id: 'relaxed', name: '悠闲', up: 2, down: 5, summary: '+物防/-速度' },
  { id: 'impish', name: '淘气', up: 2, down: 3, summary: '+物防/-特攻' },
  { id: 'lax', name: '乐天', up: 2, down: 4, summary: '+物防/-特防' },
  { id: 'timid', name: '胆小', up: 5, down: 1, summary: '+速度/-物攻' },
  { id: 'hasty', name: '急躁', up: 5, down: 2, summary: '+速度/-物防' },
  { id: 'serious', name: '认真', up: null, down: null, summary: '平衡' },
  { id: 'jolly', name: '爽朗', up: 5, down: 3, summary: '+速度/-特攻' },
  { id: 'naive', name: '天真', up: 5, down: 4, summary: '+速度/-特防' },
  { id: 'modest', name: '内敛', up: 3, down: 1, summary: '+特攻/-物攻' },
  { id: 'mild', name: '慢吞吞', up: 3, down: 2, summary: '+特攻/-物防' },
  { id: 'quiet', name: '冷静', up: 3, down: 5, summary: '+特攻/-速度' },
  { id: 'bashful', name: '害羞', up: null, down: null, summary: '平衡' },
  { id: 'rash', name: '马虎', up: 3, down: 4, summary: '+特攻/-特防' },
  { id: 'calm', name: '温和', up: 4, down: 1, summary: '+特防/-物攻' },
  { id: 'gentle', name: '温顺', up: 4, down: 2, summary: '+特防/-物防' },
  { id: 'sassy', name: '自大', up: 4, down: 5, summary: '+特防/-速度' },
  { id: 'careful', name: '慎重', up: 4, down: 3, summary: '+特防/-特攻' },
  { id: 'quirky', name: '浮躁', up: null, down: null, summary: '平衡' },
];

const NATURE_BY_ID: Record<NatureId, NatureEntry> = Object.fromEntries(
  NATURE_LIST.map((entry) => [entry.id, entry])
) as Record<NatureId, NatureEntry>;

export function PokemonGeneticsPanel({
  mon,
  coins,
  stardust,
  onUseMint,
  onUseRainbowPokeblock,
  onFeedTaste,
  onResetTaste,
  onApplyOptimalTaste,
  rainbowPokeblocks = 0,
  stateForTastePlan,
}: PokemonGeneticsPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [mintSheetOpen, setMintSheetOpen] = useState(false);

  const currentNatureId: NatureId = mon.nature ?? 'hardy';
  const nature = NATURE_BY_ID[currentNatureId] ?? NATURE_LIST[0];
  const [mintDraft, setMintDraft] = useState<{ uid: string; nature: NatureId }>({
    uid: mon.uid,
    nature: currentNatureId,
  });
  const selectedNature: NatureId = mintDraft.uid === mon.uid ? mintDraft.nature : currentNatureId;

  const tastePts = mon.tastePoints ?? [0, 0, 0, 0, 0];
  const raisedStatsCount = tastePts.filter((v) => v > 0).length;
  const totalTastePts = tastePts.reduce((sum, v) => sum + v, 0);
  const canUseMint = stardust >= MINT_COST && selectedNature !== currentNatureId;

  const rec = getRecommendedBuild(mon);
  const recNature = NATURE_BY_ID[rec.primaryNature] ?? NATURE_LIST[0];
  const altNature = NATURE_BY_ID[rec.altNature] ?? NATURE_LIST[0];
  const isRecommendedNature =
    currentNatureId === rec.primaryNature || currentNatureId === rec.altNature;
  const canApplyRecMint = currentNatureId !== rec.primaryNature && stardust >= MINT_COST;
  const selectedNatureEntry = NATURE_BY_ID[selectedNature] ?? NATURE_LIST[0];
  const optimalTastePlan = useMemo(
    () => (stateForTastePlan ? computeOptimalPokeblockPlan(stateForTastePlan, mon.uid) : null),
    [stateForTastePlan, mon.uid]
  );

  const natureOptions = useMemo<BottomSheetOption[]>(() => {
    const sorted = [...NATURE_LIST].sort((a, b) => {
      const aRec = a.id === rec.primaryNature ? 2 : a.id === rec.altNature ? 1 : 0;
      const bRec = b.id === rec.primaryNature ? 2 : b.id === rec.altNature ? 1 : 0;
      return bRec - aRec;
    });
    return sorted.map((entry) => {
      const isPrimary = entry.id === rec.primaryNature;
      const isAlt = entry.id === rec.altNature;
      return {
        id: entry.id,
        label: entry.name,
        sublabel: entry.summary,
        badge: isPrimary ? '✨ 推荐' : isAlt ? '备选' : entry.id === currentNatureId ? '当前' : undefined,
        badgeCls: isPrimary
          ? 'bg-amber-400/22 border-amber-300/60 text-amber-100'
          : isAlt
            ? 'bg-sky-500/22 border-sky-400/55 text-sky-100'
            : 'bg-white/10 border-white/15 text-slate-300',
        keywords: `${entry.name} ${entry.summary} ${entry.id}`,
      };
    });
  }, [rec.primaryNature, rec.altNature, currentNatureId]);

  return (
    <div className="rounded-xl bg-slate-950/65 border border-white/10 overflow-hidden">
      {/* Compact summary header */}
      <div className="flex items-center justify-between gap-1.5 px-2 py-1.5">
        <div className="flex items-center gap-1 min-w-0 flex-wrap">
          <span className="px-1.5 py-0.5 rounded-md bg-slate-800/90 border border-white/10 text-[9.5px] font-bold text-slate-100 truncate">
            性格：{nature.name}({nature.summary})
          </span>
          <span
            className={`px-1.5 py-0.5 rounded-md text-[9px] font-black border shrink-0 ${
              isRecommendedNature
                ? 'bg-emerald-500/18 border-emerald-400/45 text-emerald-200'
                : 'bg-amber-400/18 border-amber-400/45 text-amber-200'
            }`}
          >
            {isRecommendedNature ? '✓推荐性格' : `荐:${recNature.name}`}
          </span>
          <span className="px-1.5 py-0.5 rounded-md bg-pink-500/15 border border-pink-400/35 text-[9.5px] font-bold text-pink-200 tabular-nums shrink-0">
            🍬 方块 {raisedStatsCount}/{TASTE_MAX_RAISED_STATS}项 ({totalTastePts}/50)
          </span>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="px-2 py-1 rounded-lg bg-white/8 hover:bg-white/12 border border-white/12 text-[9.5px] font-black text-amber-200 shrink-0 transition"
        >
          {expanded ? '收起 ▴' : '口味 ▾'}
        </button>
      </div>

      {/* Expanded Pokéblock Taste & Nature Mint controls */}
      {expanded && (
        <div className="border-t border-white/10 px-2 py-2 flex flex-col gap-2">
          {/* Recommended Nature Card */}
          <div className="rounded-lg p-2 bg-gradient-to-r from-amber-500/12 via-slate-900/90 to-pink-500/12 border border-amber-400/35 flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-1.5 flex-wrap">
              <span className="text-[9.5px] font-black text-amber-200 flex items-center gap-1">
                <span>✨ 口味推荐</span>
                <span className="px-1.5 py-[0.5px] rounded bg-amber-400/20 border border-amber-400/45 text-[8.5px] text-amber-100">
                  {rec.role}
                </span>
              </span>
              <span className="text-[8.5px] text-slate-300 leading-tight">
                能量方块：最多强化 {TASTE_MAX_RAISED_STATS} 项（最高 +20% / 弱项 -20%）
              </span>
            </div>

            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[9px] text-slate-200 min-w-0 truncate">
                {`推荐性格：${recNature.name}(${recNature.summary}) / 备选 ${altNature.name}`}
              </span>
              {currentNatureId !== rec.primaryNature ? (
                <button
                  type="button"
                  disabled={!canApplyRecMint}
                  onClick={() => onUseMint(mon.uid, rec.primaryNature)}
                  className={`px-1.5 py-1 rounded-md text-[8px] font-black border shrink-0 whitespace-nowrap transition active:scale-95 ${
                    canApplyRecMint
                      ? 'bg-fuchsia-500/25 border-fuchsia-400/55 text-fuchsia-100'
                      : 'bg-slate-800/60 border-white/10 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  推荐薄荷(300尘)
                </button>
              ) : (
                <span className="text-[8.5px] font-black text-emerald-300 shrink-0">✓已匹配</span>
              )}
            </div>

            {optimalTastePlan && onApplyOptimalTaste && (
              <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-white/10">
                <span className="text-[9px] text-pink-200 min-w-0 truncate">
                  {`推荐配点：${optimalTastePlan.statLabels[0]} + ${optimalTastePlan.statLabels[1]}（+${optimalTastePlan.gainPct}% 战力）`}
                </span>
                <button
                  type="button"
                  disabled={
                    optimalTastePlan.pointsNeeded[0] + optimalTastePlan.pointsNeeded[1] <= 0 ||
                    coins < POKEBLOCK_COIN_COST
                  }
                  onClick={() => onApplyOptimalTaste(mon.uid)}
                  className="px-2 py-1 rounded-md bg-pink-500/25 border border-pink-400/55 disabled:opacity-40 text-[8.5px] font-black text-pink-100 shrink-0 active:scale-95"
                >
                  {optimalTastePlan.pointsNeeded[0] + optimalTastePlan.pointsNeeded[1] <= 0
                    ? '✓已满点'
                    : '⚡ 一键最优配点'}
                </button>
              </div>
            )}
          </div>

          {/* 5-row Pokéblock Taste Table */}
          <div className="flex flex-col gap-1">
            <div className="grid grid-cols-[46px_42px_1fr_auto] items-center gap-1.5 px-1 text-[8.5px] font-bold text-slate-400">
              <span>能力</span>
              <span className="text-center">倍率</span>
              <span>能量方块 (0–25)</span>
              <span className="text-right">投喂</span>
            </div>

            {TASTE_INDICES.map((statIdx) => {
              const pts = Math.max(0, Math.min(TASTE_MAX_POINTS, tastePts[statIdx - 1] ?? 0));
              const mult = computeTasteMult(mon, statIdx);
              const pctDiff = Math.round((mult - 1) * 100);
              const pctText = pctDiff > 0 ? `+${pctDiff}%` : pctDiff < 0 ? `${pctDiff}%` : '0%';
              const barPct = Math.round((pts / TASTE_MAX_POINTS) * 100);
              const isUp = nature.up === statIdx;
              const isDown = nature.down === statIdx;
              const blockedByMaxStats = pts === 0 && raisedStatsCount >= TASTE_MAX_RAISED_STATS;
              const feedDisabled =
                !onFeedTaste || coins < POKEBLOCK_COIN_COST || pts >= TASTE_MAX_POINTS || blockedByMaxStats;

              return (
                <div
                  key={statIdx}
                  className="grid grid-cols-[46px_42px_1fr_auto] items-center gap-1.5 px-1.5 py-1 rounded-lg bg-slate-900/75 border border-white/6"
                >
                  <div className="flex items-center gap-0.5 text-[9.5px] font-bold text-slate-100 leading-none">
                    <span>{TASTE_STAT_LABELS[statIdx]}</span>
                    {isUp ? (
                      <span className="text-[8px] text-emerald-400 font-black">▲</span>
                    ) : isDown ? (
                      <span className="text-[8px] text-rose-400 font-black">▼</span>
                    ) : null}
                  </div>

                  <span
                    className={`text-center text-[9.5px] font-black tabular-nums leading-none ${
                      pctDiff > 0
                        ? 'text-emerald-300'
                        : pctDiff < 0
                          ? 'text-rose-300'
                          : 'text-slate-400'
                    }`}
                  >
                    {pctText}
                  </span>

                  <div className="flex items-center gap-1 min-w-0">
                    <span className="w-8 text-right text-[9px] font-bold text-pink-200 tabular-nums leading-none shrink-0">
                      {pts}/25
                    </span>
                    <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          pts >= TASTE_MAX_POINTS ? 'bg-amber-400' : 'bg-pink-400'
                        }`}
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={feedDisabled}
                    onClick={() => onFeedTaste?.(mon.uid, statIdx)}
                    className={`px-1.5 py-1 rounded-md text-[8px] font-black leading-none tabular-nums border transition whitespace-nowrap ${
                      feedDisabled
                        ? 'bg-slate-800/60 border-white/6 text-slate-500 cursor-not-allowed'
                        : 'bg-pink-500/20 hover:bg-pink-500/30 border-pink-400/45 text-pink-100 active:scale-95'
                    }`}
                    title={
                      pts >= TASTE_MAX_POINTS
                        ? '该项方块已满'
                        : blockedByMaxStats
                          ? `最多只能同时强化 ${TASTE_MAX_RAISED_STATS} 项能力`
                          : coins < POKEBLOCK_COIN_COST
                            ? '金币不足'
                            : `消耗 ${POKEBLOCK_COIN_COST.toLocaleString()} 金币提升 +5`
                    }
                  >
                    +5 (5,000金)
                  </button>
                </div>
              );
            })}
          </div>

          {/* Nature Mint bottom-sheet picker */}
          <div className="flex items-center gap-1.5 pt-1 border-t border-white/8">
            <button
              type="button"
              onClick={() => setMintSheetOpen(true)}
              aria-label="选择薄荷性格"
              className="flex-1 min-w-0 min-h-[36px] px-2.5 py-1.5 rounded-xl bg-slate-900/90 border border-white/15 hover:border-amber-300/45 flex items-center justify-between gap-2 text-left active:scale-[0.99] transition"
            >
              <span className="text-[10.5px] font-bold text-slate-100 truncate">
                薄荷目标：{selectedNatureEntry.name}
                <span className="ml-1 text-[9.5px] text-slate-400 font-semibold">
                  ({selectedNatureEntry.summary})
                </span>
              </span>
              <span className="flex items-center gap-0.5 text-[9.5px] font-black text-amber-200 shrink-0">
                选择
                <ChevronDown className="w-3.5 h-3.5" />
              </span>
            </button>
            <button
              type="button"
              disabled={!canUseMint}
              onClick={() => onUseMint(mon.uid, selectedNature)}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-[9.5px] font-black shrink-0 border transition active:scale-95 ${
                canUseMint
                  ? 'bg-fuchsia-500/22 hover:bg-fuchsia-500/32 border-fuchsia-400/50 text-fuchsia-100'
                  : 'bg-slate-800/60 border-white/6 text-slate-500 cursor-not-allowed'
              }`}
            >
              薄荷(300尘)
            </button>
          </div>

          {onUseRainbowPokeblock && rainbowPokeblocks > 0 && selectedNature !== currentNatureId && (
            <button
              type="button"
              onClick={() => onUseRainbowPokeblock(mon.uid, selectedNature)}
              className="w-full py-1.5 px-2 rounded-xl bg-gradient-to-r from-pink-500/25 via-amber-400/25 to-sky-500/25 border border-amber-300/55 text-[10px] font-black text-amber-100 active:scale-95"
            >
              {`🌈 消耗彩虹方块免费改性格为【${selectedNatureEntry.name}】（存 ${rainbowPokeblocks}）`}
            </button>
          )}

          <BottomSheetPicker
            open={mintSheetOpen}
            title="选择性格薄荷"
            subtitle={`推荐 ${recNature.name}（${recNature.summary}）· 备选 ${altNature.name}`}
            items={natureOptions}
            selectedId={selectedNature}
            searchable
            searchPlaceholder="搜索性格或属性（如 固执 / 物攻 / 速度）"
            onSelect={(id) => setMintDraft({ uid: mon.uid, nature: id as NatureId })}
            onClose={() => setMintSheetOpen(false)}
          />

          {/* Reset Pokéblock Taste button */}
          <button
            type="button"
            disabled={!onResetTaste || totalTastePts <= 0}
            onClick={() => onResetTaste?.(mon.uid)}
            className={`w-full py-1.5 px-2 rounded-lg text-[9.5px] font-black border transition ${
              onResetTaste && totalTastePts > 0
                ? 'bg-rose-500/20 hover:bg-rose-500/30 border-rose-400/45 text-rose-100 active:scale-95'
                : 'bg-slate-800/60 border-white/6 text-slate-500 cursor-not-allowed'
            }`}
          >
            🔄 重置能量方块（免费恢复性格基准）
          </button>
        </div>
      )}
    </div>
  );
}
