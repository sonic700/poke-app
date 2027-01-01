import { useState } from 'react';
import { getRecommendedBuild } from '../engine/genetics';
import type { NatureId, OwnedPokemon, StatTuple } from '../types/game';

export interface PokemonGeneticsPanelProps {
  mon: OwnedPokemon;
  coins: number;
  stardust: number;
  onUseMint: (uid: string, nature: NatureId) => void;
  onUseBottleCap: (uid: string) => void;
  onUseVitamin: (uid: string, statIdx: 0 | 1 | 2 | 3 | 4 | 5) => void;
  onMaxEvStat?: (uid: string, statIdx: 0 | 1 | 2 | 3 | 4 | 5) => void;
  onApplyRecommendedEvs?: (uid: string) => void;
  onResetEvs: (uid: string) => void;
  onToggleEvLock?: (uid: string) => void;
}

type StatIdx = 0 | 1 | 2 | 3 | 4 | 5;

interface NatureEntry {
  id: NatureId;
  name: string;
  up: StatIdx | null;
  down: StatIdx | null;
  summary: string;
}

const STAT_LABELS: readonly string[] = ['HP', '物攻', '物防', '特攻', '特防', '速度'];
const STAT_INDICES: readonly StatIdx[] = [0, 1, 2, 3, 4, 5];

const DEFAULT_IVS: StatTuple = [0, 0, 0, 0, 0, 0];
const DEFAULT_EVS: StatTuple = [0, 0, 0, 0, 0, 0];

const MAX_IV = 31;
const MAX_EV_PER_STAT = 252;
const MAX_TOTAL_EV = 510;
const VITAMIN_EV_GAIN = 10;
const VITAMIN_COST = 400;
const MINT_COST = 300;
const BOTTLE_CAP_COST = 450;
const RESET_EV_COST = 200;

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
  NATURE_LIST.map((entry) => [entry.id, entry]),
) as Record<NatureId, NatureEntry>;

export function PokemonGeneticsPanel({
  mon,
  coins,
  stardust,
  onUseMint,
  onUseBottleCap,
  onUseVitamin,
  onMaxEvStat,
  onApplyRecommendedEvs,
  onResetEvs,
  onToggleEvLock,
}: PokemonGeneticsPanelProps) {
  const [expanded, setExpanded] = useState(false);

  const currentNatureId: NatureId = mon.nature ?? 'hardy';
  const nature = NATURE_BY_ID[currentNatureId] ?? NATURE_LIST[0];
  const [mintDraft, setMintDraft] = useState<{ uid: string; nature: NatureId }>({
    uid: mon.uid,
    nature: currentNatureId,
  });
  const selectedNature: NatureId = mintDraft.uid === mon.uid ? mintDraft.nature : currentNatureId;

  const ivs: StatTuple = mon.ivs ?? DEFAULT_IVS;
  const evs: StatTuple = mon.evs ?? DEFAULT_EVS;

  const ivTotal = ivs[0] + ivs[1] + ivs[2] + ivs[3] + ivs[4] + ivs[5];
  const vCount = ivs.filter((v) => v >= MAX_IV).length;
  const isSixV = vCount === 6;
  const ivPercent = Math.round((ivTotal / (MAX_IV * 6)) * 100);
  const totalEv = evs[0] + evs[1] + evs[2] + evs[3] + evs[4] + evs[5];

  const canUseMint = stardust >= MINT_COST && selectedNature !== currentNatureId;
  const canUseBottleCap = !isSixV && stardust >= BOTTLE_CAP_COST;
  const canResetEvs = totalEv > 0 && coins >= RESET_EV_COST;

  const rec = getRecommendedBuild(mon);
  const recNature = NATURE_BY_ID[rec.primaryNature] ?? NATURE_LIST[0];
  const altNature = NATURE_BY_ID[rec.altNature] ?? NATURE_LIST[0];
  const isRecommendedNature =
    currentNatureId === rec.primaryNature || currentNatureId === rec.altNature;
  const recPrimaryStatSet = new Set<StatIdx>(
    rec.evTargets.slice(0, 2).map((t) => t.statIdx)
  );
  const hasRecEvRoom =
    totalEv < MAX_TOTAL_EV &&
    rec.evTargets.some((t) => evs[t.statIdx] < t.target);
  const matchesRecEv = rec.evTargets.every((t) => evs[t.statIdx] >= t.target);
  const canApplyRecMint = currentNatureId !== rec.primaryNature && stardust >= MINT_COST;
  const canApplyRecEvs = Boolean(onApplyRecommendedEvs) && hasRecEvRoom && coins >= VITAMIN_COST;

  return (
    <div className="rounded-xl bg-slate-950/65 border border-white/10 overflow-hidden">
      {/* Always-visible summary row */}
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
          <span
            title={`个体值 ${ivTotal}/${MAX_IV * 6} (${vCount}V)`}
            className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-black tabular-nums border shrink-0 ${
              isSixV
                ? 'bg-amber-400/20 border-amber-400/55 text-amber-200'
                : 'bg-sky-500/15 border-sky-400/35 text-sky-200'
            }`}
          >
            {isSixV ? '6V 完美' : `${ivPercent}%`}
          </span>
          <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/30 text-[9.5px] font-bold text-emerald-200 tabular-nums shrink-0">
            EV {totalEv}/{MAX_TOTAL_EV}
          </span>
          {mon.evLocked && (
            <span
              title="已锁定野生战斗EV获取（手动喂药正常）"
              className="px-1 py-0.5 rounded-md bg-amber-400/20 border border-amber-400/55 text-[8.5px] font-black text-amber-200 shrink-0 leading-none"
            >
              🔒EV
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="px-2 py-1 rounded-lg bg-white/8 hover:bg-white/12 border border-white/12 text-[9.5px] font-black text-amber-200 shrink-0 transition"
        >
          {expanded ? '收起 ▴' : '特训 ▾'}
        </button>
      </div>

      {/* Expanded genetics & training view */}
      {expanded && (
        <div className="border-t border-white/10 px-2 py-2 flex flex-col gap-2">
          {/* Recommended Nature & EV Box */}
          <div className="rounded-lg p-2 bg-gradient-to-r from-amber-500/12 via-slate-900/90 to-sky-500/12 border border-amber-400/35 flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-1.5 flex-wrap">
              <span className="text-[9.5px] font-black text-amber-200 flex items-center gap-1">
                <span>✨ 培养推荐</span>
                <span className="px-1.5 py-[0.5px] rounded bg-amber-400/20 border border-amber-400/45 text-[8.5px] text-amber-100">
                  {rec.role}
                </span>
              </span>
              <span className="text-[8.5px] text-slate-300 leading-tight">{rec.reason}</span>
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
                  一键推荐薄荷(300尘)
                </button>
              ) : (
                <span className="text-[8.5px] font-black text-emerald-300 shrink-0">✓已匹配</span>
              )}
            </div>

            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[9px] text-slate-200 min-w-0 truncate">
                {`推荐EV：${rec.evSummary}`}
              </span>
              {matchesRecEv ? (
                <span className="text-[8.5px] font-black text-emerald-300 shrink-0">✓已达标</span>
              ) : totalEv >= MAX_TOTAL_EV ? (
                <span className="text-[8px] font-bold text-amber-200 shrink-0">
                  EV已满510，可先重置EV
                </span>
              ) : (
                <button
                  type="button"
                  disabled={!canApplyRecEvs}
                  onClick={() => onApplyRecommendedEvs?.(mon.uid)}
                  className={`px-1.5 py-1 rounded-md text-[8px] font-black border shrink-0 whitespace-nowrap transition active:scale-95 ${
                    canApplyRecEvs
                      ? 'bg-amber-400/25 border-amber-400/60 text-amber-100'
                      : 'bg-slate-800/60 border-white/10 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  ⚡ 一键按推荐喂EV
                </button>
              )}
            </div>
          </div>

          {/* 1-tap Wild EV lock toggle */}
          <button
            type="button"
            disabled={!onToggleEvLock}
            onClick={() => onToggleEvLock?.(mon.uid)}
            className={`w-full py-1.5 px-2.5 rounded-lg border text-[9.5px] font-black flex items-center justify-center gap-1 transition active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed ${
              mon.evLocked
                ? 'bg-amber-400/18 hover:bg-amber-400/28 border-amber-400/60 text-amber-100'
                : 'bg-slate-900/80 hover:bg-slate-800/90 border-white/15 text-slate-200'
            }`}
          >
            {mon.evLocked ? '🔒 已锁野生EV（喂药正常）' : '🔓 野生EV开启（点此锁定）'}
          </button>

          {/* 6-row compact IV / EV table */}
          <div className="flex flex-col gap-1">
            <div className="grid grid-cols-[40px_24px_1fr_auto] items-center gap-1 px-1 text-[8.5px] font-bold text-slate-400">
              <span>能力</span>
              <span className="text-center">IV</span>
              <span>努力EV</span>
              <span className="text-right">强化</span>
            </div>

            {STAT_INDICES.map((statIdx) => {
              const iv = ivs[statIdx];
              const ev = evs[statIdx];
              const isPerfectIv = iv >= MAX_IV;
              const isUp = nature.up === statIdx;
              const isDown = nature.down === statIdx;
              const evPct = Math.min(100, Math.round((ev / MAX_EV_PER_STAT) * 100));
              const vitaminDisabled =
                coins < VITAMIN_COST || ev >= MAX_EV_PER_STAT || totalEv >= MAX_TOTAL_EV;

              return (
                <div
                  key={statIdx}
                  className="grid grid-cols-[40px_24px_1fr_auto] items-center gap-1 px-1 py-1 rounded-lg bg-slate-900/75 border border-white/6"
                >
                  {/* Stat name + nature arrow + recommended badge */}
                  <div className="flex items-center gap-0.5 text-[9.5px] font-bold text-slate-100 leading-none">
                    <span>{STAT_LABELS[statIdx]}</span>
                    {isUp ? (
                      <span className="text-[8px] text-emerald-400 font-black">▲</span>
                    ) : isDown ? (
                      <span className="text-[8px] text-rose-400 font-black">▼</span>
                    ) : null}
                    {recPrimaryStatSet.has(statIdx) && (
                      <span
                        title="推荐主拉努力值"
                        className="px-0.5 rounded bg-amber-400/25 text-amber-200 text-[7px] font-black leading-tight"
                      >
                        荐
                      </span>
                    )}
                  </div>

                  {/* IV value or gold V pill */}
                  <div className="flex items-center justify-center">
                    {isPerfectIv ? (
                      <span className="px-1.5 py-0.5 rounded bg-amber-400/22 border border-amber-400/60 text-[8.5px] font-black text-amber-200 leading-none tabular-nums">
                        V
                      </span>
                    ) : (
                      <span className="text-[9.5px] font-bold text-slate-300 tabular-nums leading-none">
                        {iv}
                      </span>
                    )}
                  </div>

                  {/* EV value + tiny progress bar */}
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="w-6 text-right text-[9px] font-bold text-emerald-200 tabular-nums leading-none shrink-0">
                      {ev}
                    </span>
                    <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          ev >= MAX_EV_PER_STAT ? 'bg-amber-400' : 'bg-emerald-400'
                        }`}
                        style={{ width: `${evPct}%` }}
                      />
                    </div>
                  </div>

                  {/* +10EV vitamin & max-out buttons */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={vitaminDisabled}
                      onClick={() => onUseVitamin(mon.uid, statIdx)}
                      className={`px-1.5 py-1 rounded-md text-[8px] font-black leading-none tabular-nums border transition whitespace-nowrap ${
                        vitaminDisabled
                          ? 'bg-slate-800/60 border-white/6 text-slate-500 cursor-not-allowed'
                          : 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/45 text-emerald-100'
                      }`}
                      title={
                        ev >= MAX_EV_PER_STAT
                          ? '该项努力值已满'
                          : totalEv >= MAX_TOTAL_EV
                            ? '总努力值已达 510 上限'
                            : coins < VITAMIN_COST
                              ? '金币不足'
                              : `增加 ${VITAMIN_EV_GAIN} 点${STAT_LABELS[statIdx]}努力值`
                      }
                    >
                      +10EV (400金)
                    </button>
                    {onMaxEvStat && (
                      <button
                        type="button"
                        disabled={vitaminDisabled}
                        onClick={() => onMaxEvStat(mon.uid, statIdx)}
                        className={`px-1.5 py-1 rounded-md text-[8px] font-black leading-none border transition whitespace-nowrap ${
                          vitaminDisabled
                            ? 'bg-slate-800/60 border-white/6 text-slate-500 cursor-not-allowed'
                            : 'bg-amber-400/22 hover:bg-amber-400/32 border-amber-400/55 text-amber-100'
                        }`}
                        title={
                          vitaminDisabled
                            ? '无法继续拉满该项努力值'
                            : `消耗金币一键拉满${STAT_LABELS[statIdx]}努力值（受限于252/总510与当前金币）`
                        }
                      >
                        拉满
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Nature Mint row */}
          <div className="flex items-center gap-1.5 pt-1 border-t border-white/8">
            <select
              aria-label="选择薄荷性格"
              value={selectedNature}
              onChange={(e) =>
                setMintDraft({ uid: mon.uid, nature: e.target.value as NatureId })
              }
              className="flex-1 min-w-0 px-2 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-[10px] font-bold text-slate-100 focus:outline-none focus:border-amber-400/60"
            >
              {NATURE_LIST.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name} ({entry.summary})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!canUseMint}
              onClick={() => onUseMint(mon.uid, selectedNature)}
              className={`px-2 py-1.5 rounded-lg text-[9.5px] font-black shrink-0 border transition ${
                canUseMint
                  ? 'bg-fuchsia-500/22 hover:bg-fuchsia-500/32 border-fuchsia-400/50 text-fuchsia-100'
                  : 'bg-slate-800/60 border-white/6 text-slate-500 cursor-not-allowed'
              }`}
            >
              薄荷(300星尘)
            </button>
          </div>

          {/* Action row: Gold Bottle Cap & Reset EVs */}
          <div className="grid grid-cols-[1fr_auto] gap-1.5">
            <button
              type="button"
              disabled={!canUseBottleCap}
              onClick={() => onUseBottleCap(mon.uid)}
              className={`py-1.5 px-2 rounded-lg text-[9.5px] font-black border transition ${
                canUseBottleCap
                  ? 'bg-amber-400/22 hover:bg-amber-400/32 border-amber-400/55 text-amber-100'
                  : 'bg-slate-800/60 border-white/6 text-slate-500 cursor-not-allowed'
              }`}
            >
              👑 金色王冠→6V (450星尘)
            </button>
            <button
              type="button"
              disabled={!canResetEvs}
              onClick={() => onResetEvs(mon.uid)}
              title="清空全部努力值（重置后将自动锁定野生EV获取，防止误刷）"
              className={`py-1.5 px-2 rounded-lg text-[9.5px] font-black border transition shrink-0 ${
                canResetEvs
                  ? 'bg-rose-500/20 hover:bg-rose-500/30 border-rose-400/45 text-rose-100'
                  : 'bg-slate-800/60 border-white/6 text-slate-500 cursor-not-allowed'
              }`}
            >
              洗努力值(200金)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
