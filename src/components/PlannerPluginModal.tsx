import { Calculator, Check, Sparkles, Swords, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { POKEDEX } from '../data/pokedex';
import { TYPE_META } from '../data/types';
import {
  findOptimalPartyForTarget,
  listAdvisorTargets,
  simulateMatchupWinRate,
} from '../engine/advisor';
import { EXP_CANDY_TIERS } from '../engine/candyFactory';
import {
  computeBattleBaseExp,
  computePokemonStats,
  expForLevel,
  MAX_LEVEL,
} from '../engine/stats';
import { estimateWorldBossTeamDamage, pickRecommendedWorldBossTeam } from '../engine/worldBoss';
import type { GameState, OwnedPokemon } from '../types/game';
import { ItemIcon } from './AssetIcons';
import { PokemonSprite } from './PokemonSprite';

interface PlannerPluginModalProps {
  state: GameState;
  onClose: () => void;
  onApplyParty: (uids: string[]) => void;
  onGoShop?: () => void;
  onGoBestExpRoute?: () => void;
}

type PlannerTab = 'sim' | 'level';

export function PlannerPluginModal({
  state,
  onClose,
  onApplyParty,
  onGoShop,
  onGoBestExpRoute,
}: PlannerPluginModalProps) {
  const [tab, setTab] = useState<PlannerTab>('sim');

  // === Tab 1: Free Team Simulator ===
  const targets = useMemo(() => listAdvisorTargets(state), [state]);
  const [selectedTargetId, setSelectedTargetId] = useState<string>(
    () => targets[0]?.id ?? 'wb_phase1'
  );
  const [sandboxUids, setSandboxUids] = useState<string[]>(() => state.partyUids.slice(0, 6));
  const [hypLv100, setHypLv100] = useState(false);
  const [hypRank5, setHypRank5] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const byUid = useMemo(
    () => new Map(state.collection.map((p) => [p.uid, p])),
    [state.collection]
  );

  const simState = useMemo<GameState>(() => {
    if (!hypLv100 && !hypRank5) return state;
    const set = new Set(sandboxUids);
    return {
      ...state,
      collection: state.collection.map((m) =>
        set.has(m.uid)
          ? {
              ...m,
              level: hypLv100 ? MAX_LEVEL : m.level,
              gemRank: hypRank5 ? 5 : (m.gemRank ?? 0),
            }
          : m
      ),
    };
  }, [state, sandboxUids, hypLv100, hypRank5]);

  const isWorldBossTarget = selectedTargetId === 'wb_phase1' || selectedTargetId === 'wb_phase2';
  const activeTarget = targets.find((t) => t.id === selectedTargetId) ?? null;

  const simResult = useMemo(() => {
    const simByUid = new Map(simState.collection.map((p) => [p.uid, p]));
    const validMons = sandboxUids
      .map((id) => simByUid.get(id))
      .filter((m): m is OwnedPokemon => Boolean(m))
      .slice(0, 6);
    if (validMons.length === 0) return null;
    if (isWorldBossTarget) {
      const phase: 1 | 2 = selectedTargetId === 'wb_phase2' ? 2 : 1;
      const dmg = estimateWorldBossTeamDamage(
        simState,
        validMons.map((m) => m.uid),
        Date.now(),
        phase
      );
      return { kind: 'wb' as const, dmg };
    }
    if (!activeTarget) return null;
    const win = simulateMatchupWinRate(simState, validMons, activeTarget, 40);
    return { kind: 'match' as const, win };
  }, [simState, sandboxUids, isWorldBossTarget, selectedTargetId, activeTarget]);

  const handleAutoOptimal = () => {
    if (isWorldBossTarget) {
      const phase: 1 | 2 = selectedTargetId === 'wb_phase2' ? 2 : 1;
      setSandboxUids(pickRecommendedWorldBossTeam(simState, Date.now(), phase));
      return;
    }
    if (!activeTarget) return;
    const plan = findOptimalPartyForTarget(simState, activeTarget);
    if (plan.optimalPartyUids.length > 0) {
      setSandboxUids(plan.optimalPartyUids);
    }
  };

  // === Tab 2: Leveling Calculator ===
  const [calcScope, setCalcScope] = useState<'party' | 'single'>('party');
  const [singleUid, setSingleUid] = useState<string>(() => state.partyUids[0] ?? state.collection[0]?.uid ?? '');
  const [targetLv, setTargetLv] = useState<number>(100);
  const [forceRank5, setForceRank5] = useState(false);

  const calcResult = useMemo(() => {
    const mons: OwnedPokemon[] =
      calcScope === 'party'
        ? state.partyUids
            .map((uid) => byUid.get(uid))
            .filter((m): m is OwnedPokemon => Boolean(m))
        : byUid.get(singleUid)
          ? [byUid.get(singleUid)!]
          : [];
    let totalExp = 0;
    let totalRare = 0;
    let totalSavedByRareAtRank = 0;
    for (const m of mons) {
      const rank = forceRank5 ? 5 : Math.max(0, Math.min(5, Math.floor(m.gemRank ?? 0)));
      const fromLv = Math.min(targetLv, Math.max(1, m.level));
      for (let lv = fromLv; lv < targetLv; lv += 1) {
        const need = expForLevel(lv, rank);
        const r0 = expForLevel(lv, 0);
        totalExp += need;
        totalRare += 1;
        totalSavedByRareAtRank += Math.max(0, need - r0);
      }
      if (fromLv < targetLv) {
        totalExp = Math.max(0, totalExp - Math.min(m.exp, expForLevel(fromLv, rank)));
      }
    }

    // Greedy candy decomposition: BIG (600k), XL (150k), M (9k), S (600)
    let rem = totalExp;
    const big = Math.floor(rem / EXP_CANDY_TIERS.big.exp);
    rem -= big * EXP_CANDY_TIERS.big.exp;
    const xl = Math.floor(rem / EXP_CANDY_TIERS.xl.exp);
    rem -= xl * EXP_CANDY_TIERS.xl.exp;
    const mCount = Math.floor(rem / EXP_CANDY_TIERS.m.exp);
    rem -= mCount * EXP_CANDY_TIERS.m.exp;
    const sCount = Math.ceil(rem / EXP_CANDY_TIERS.s.exp);
    const totalCoins =
      big * EXP_CANDY_TIERS.big.price +
      xl * EXP_CANDY_TIERS.xl.price +
      mCount * EXP_CANDY_TIERS.m.price +
      sCount * EXP_CANDY_TIERS.s.price;

    // Grinding hours estimate (Lv.90 wild route ~1,000 battles/h at 1x, full EXP to all 6!)
    const maxSingleMonExp = mons.reduce((mx, mon) => {
      const rank = forceRank5 ? 5 : Math.max(0, Math.min(5, Math.floor(mon.gemRank ?? 0)));
      let e = 0;
      for (let lv = Math.min(targetLv, mon.level); lv < targetLv; lv += 1) {
        e += expForLevel(lv, rank);
      }
      return Math.max(mx, e);
    }, 0);
    const wildExpPerKo = computeBattleBaseExp(90, false);
    const expPerHour = wildExpPerKo * 950 * (state.gameSpeed === 2 ? 2 : 1);
    const grindHours = expPerHour > 0 ? maxSingleMonExp / expPerHour : 0;

    return {
      mons,
      totalExp,
      totalRare,
      totalSavedByRareAtRank,
      big,
      xl,
      mCount,
      sCount,
      totalCoins,
      grindHours,
      offlineRuns: Math.ceil(grindHours / 8),
    };
  }, [calcScope, singleUid, targetLv, forceRank5, state.partyUids, state.gameSpeed, byUid]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 backdrop-blur-sm p-2.5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[392px] max-h-[88vh] rounded-2xl border border-sky-400/45 bg-gradient-to-b from-[#131d33] to-[#0a0f1a] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 px-3 py-2.5 border-b border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Calculator className="w-4 h-4 text-sky-300 shrink-0" />
            <h3 className="text-xs font-black text-sky-100 truncate">
              自由配队模拟 & 练级计算器
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/8 text-slate-300 hover:text-white active:scale-95"
            aria-label="关闭助手"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 2-Tab Switcher */}
        <div className="shrink-0 grid grid-cols-2 gap-1 p-2 pb-0">
          <button
            type="button"
            onClick={() => setTab('sim')}
            className={`py-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 transition ${
              tab === 'sim'
                ? 'bg-sky-500/25 border border-sky-400/60 text-sky-100'
                : 'bg-black/35 border border-white/8 text-slate-400'
            }`}
          >
            <Swords className="w-3.5 h-3.5" />
            自由配队模拟
          </button>
          <button
            type="button"
            onClick={() => setTab('level')}
            className={`py-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 transition ${
              tab === 'level'
                ? 'bg-emerald-500/25 border border-emerald-400/60 text-emerald-100'
                : 'bg-black/35 border border-white/8 text-slate-400'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            练级计算器
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto poke-scroll p-2.5 flex flex-col gap-2.5">
          {tab === 'sim' ? (
            <>
              {/* Target Selector */}
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-300">选择挑战目标</label>
                <select
                  value={selectedTargetId}
                  onChange={(e) => setSelectedTargetId(e.target.value)}
                  className="w-full rounded-xl bg-slate-900 border border-white/15 px-2.5 py-2 text-[11px] font-bold text-white"
                >
                  <option value="wb_phase1">👑 世界Boss 阿尔宙斯 · 一阶段护盾</option>
                  <option value="wb_phase2">👑 世界Boss 阿尔宙斯 · 二阶段护盾</option>
                  {targets.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Hypothetical Toggles */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setHypLv100((v) => !v)}
                  className={`px-2 py-1 rounded-lg border text-[10px] font-black transition active:scale-95 ${
                    hypLv100
                      ? 'bg-amber-400/25 border-amber-300/65 text-amber-100'
                      : 'bg-black/35 border-white/10 text-slate-300'
                  }`}
                >
                  假设全队 Lv.100: {hypLv100 ? '开' : '关'}
                </button>
                <button
                  type="button"
                  onClick={() => setHypRank5((v) => !v)}
                  className={`px-2 py-1 rounded-lg border text-[10px] font-black transition active:scale-95 ${
                    hypRank5
                      ? 'bg-purple-500/25 border-purple-300/65 text-purple-100'
                      : 'bg-black/35 border-white/10 text-slate-300'
                  }`}
                >
                  假设宝石阶 V: {hypRank5 ? '开' : '关'}
                </button>
              </div>

              {/* Sandbox 6 Slots */}
              <section className="poke-card rounded-2xl p-2 flex flex-col gap-2">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-black text-slate-200">
                    沙盒队伍 ({sandboxUids.length}/6)
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPickerOpen((v) => !v)}
                      className="px-2 py-0.5 rounded-lg bg-white/10 text-[9.5px] font-bold text-slate-200 active:scale-95"
                    >
                      {pickerOpen ? '收起箱子' : '+ 从箱子选人'}
                    </button>
                    <button
                      type="button"
                      onClick={handleAutoOptimal}
                      className="px-2 py-0.5 rounded-lg bg-sky-500/25 border border-sky-400/55 text-[9.5px] font-black text-sky-100 active:scale-95"
                    >
                      ⚡ 一键最优
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-6 gap-1">
                  {Array.from({ length: 6 }).map((_, idx) => {
                    const uid = sandboxUids[idx];
                    const mon = uid ? byUid.get(uid) : undefined;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          if (uid) {
                            setSandboxUids((prev) => prev.filter((id) => id !== uid));
                          } else {
                            setPickerOpen(true);
                          }
                        }}
                        className="aspect-square rounded-xl border border-white/10 bg-black/40 flex flex-col items-center justify-center relative active:scale-95"
                      >
                        {mon ? (
                          <>
                            <PokemonSprite
                              speciesId={mon.speciesId}
                              megaId={mon.megaId}
                              formId={mon.formId}
                              shiny={mon.shiny && !mon.useNormalVisual}
                              size={34}
                            />
                            <span className="text-[7.5px] font-black text-amber-200 tabular-nums leading-none">
                              {hypLv100 ? 'Lv100' : `L${mon.level}`}
                            </span>
                          </>
                        ) : (
                          <span className="text-slate-600 text-xs font-black">+</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {pickerOpen && (
                  <div className="max-h-36 overflow-y-auto poke-scroll grid grid-cols-4 gap-1 pt-1 border-t border-white/10">
                    {state.collection
                      .slice()
                      .sort((a, b) => computePokemonStats(b).power - computePokemonStats(a).power)
                      .slice(0, 48)
                      .map((mon) => {
                        const selected = sandboxUids.includes(mon.uid);
                        return (
                          <button
                            key={mon.uid}
                            type="button"
                            onClick={() => {
                              setSandboxUids((prev) => {
                                if (prev.includes(mon.uid)) return prev.filter((x) => x !== mon.uid);
                                if (prev.length >= 6) return prev;
                                return [...prev, mon.uid];
                              });
                            }}
                            className={`rounded-lg p-1 border flex flex-col items-center text-center transition ${
                              selected
                                ? 'bg-sky-500/25 border-sky-400/70'
                                : 'bg-black/35 border-white/8'
                            }`}
                          >
                            <PokemonSprite
                              speciesId={mon.speciesId}
                              megaId={mon.megaId}
                              formId={mon.formId}
                              shiny={mon.shiny && !mon.useNormalVisual}
                              size={28}
                            />
                            <span className="text-[8px] font-bold text-slate-200 truncate w-full">
                              {POKEDEX[mon.speciesId]?.name ?? mon.speciesId}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                )}
              </section>

              {/* Simulation Result */}
              {simResult && (
                <section className="rounded-2xl p-2.5 border border-sky-400/40 bg-sky-950/35 flex flex-col gap-2">
                  {simResult.kind === 'wb' ? (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-black text-amber-200">
                          {`预估单次伤害（${TYPE_META[simResult.dmg.activePlate]?.name ?? ''}石板）`}
                        </span>
                        <span className="text-sm font-black text-amber-300 tabular-nums">
                          ~{simResult.dmg.totalDamage.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex flex-col gap-1">
                        {simResult.dmg.perMon.map((m) => {
                          const share =
                            simResult.dmg.totalDamage > 0
                              ? Math.round((m.damage / simResult.dmg.totalDamage) * 100)
                              : 0;
                          return (
                            <div key={m.uid} className="text-[9.5px] tabular-nums">
                              <div className="flex justify-between">
                                <span className="font-bold text-slate-200">
                                  {m.name} {m.eff >= 2 ? '·绝佳' : m.eff <= 0.5 ? '·微弱' : ''}
                                </span>
                                <span className="text-sky-200 font-black">
                                  {m.damage.toLocaleString()} ({share}%)
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full bg-black/50 overflow-hidden mt-0.5">
                                <div
                                  className="h-full bg-gradient-to-r from-sky-400 to-amber-300"
                                  style={{ width: `${share}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-black text-slate-200">
                          40场实时模拟胜率
                        </span>
                        <span
                          className={`text-base font-black tabular-nums ${
                            simResult.win.winRatePct >= 75
                              ? 'text-emerald-300'
                              : simResult.win.winRatePct >= 45
                                ? 'text-amber-300'
                                : 'text-rose-300'
                          }`}
                        >
                          {simResult.win.winRatePct}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-black/50 overflow-hidden">
                        <div
                          className="h-full transition-all"
                          style={{
                            width: `${simResult.win.winRatePct}%`,
                            background:
                              simResult.win.winRatePct >= 75
                                ? '#34d399'
                                : simResult.win.winRatePct >= 45
                                  ? '#fbbf24'
                                  : '#fb7185',
                          }}
                        />
                      </div>
                      <div className="text-[9.5px] text-slate-300 tabular-nums">
                        平均剩余血量约 {simResult.win.avgHpLeftPct}% · 推荐实际队伍后再出战
                      </div>
                    </>
                  )}

                  <button
                    type="button"
                    disabled={sandboxUids.length === 0}
                    onClick={() => {
                      onApplyParty(sandboxUids);
                      onClose();
                    }}
                    className="w-full py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-sky-400 text-slate-950 text-[11px] font-black flex items-center justify-center gap-1 active:scale-[0.98] disabled:opacity-40"
                  >
                    <Check className="w-3.5 h-3.5" />
                    应用到出战队伍
                  </button>
                </section>
              )}
            </>
          ) : (
            <>
              {/* Scope & Target Level */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setCalcScope('party')}
                  className={`py-1.5 rounded-xl border text-[10.5px] font-black ${
                    calcScope === 'party'
                      ? 'bg-emerald-500/22 border-emerald-400/60 text-emerald-100'
                      : 'bg-black/35 border-white/10 text-slate-400'
                  }`}
                >
                  整支 6 人队
                </button>
                <button
                  type="button"
                  onClick={() => setCalcScope('single')}
                  className={`py-1.5 rounded-xl border text-[10.5px] font-black ${
                    calcScope === 'single'
                      ? 'bg-emerald-500/22 border-emerald-400/60 text-emerald-100'
                      : 'bg-black/35 border-white/10 text-slate-400'
                  }`}
                >
                  指定单只
                </button>
              </div>

              {calcScope === 'single' && (
                <select
                  value={singleUid}
                  onChange={(e) => setSingleUid(e.target.value)}
                  className="w-full rounded-xl bg-slate-900 border border-white/15 px-2.5 py-2 text-[11px] font-bold text-white"
                >
                  {state.collection.slice(0, 80).map((m) => (
                    <option key={m.uid} value={m.uid}>
                      {`${m.shiny ? '✨' : ''}${POKEDEX[m.speciesId]?.name ?? m.speciesId} · Lv.${m.level} · 阶${m.gemRank ?? 0}`}
                    </option>
                  ))}
                </select>
              )}

              <section className="poke-card rounded-2xl p-2.5 flex flex-col gap-2">
                <div className="flex items-center justify-between text-[10.5px] tabular-nums">
                  <span className="font-bold text-slate-200">目标等级：Lv.{targetLv}</span>
                  <div className="flex gap-1">
                    {[50, 80, 100].map((lv) => (
                      <button
                        key={lv}
                        type="button"
                        onClick={() => setTargetLv(lv)}
                        className={`px-2 py-0.5 rounded-lg border text-[9.5px] font-black ${
                          targetLv === lv
                            ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                            : 'bg-white/5 border-white/10 text-slate-300'
                        }`}
                      >
                        {lv}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={targetLv}
                  onChange={(e) => setTargetLv(Number(e.target.value))}
                  className="w-full accent-emerald-400"
                />
                <button
                  type="button"
                  onClick={() => setForceRank5((v) => !v)}
                  className={`self-start px-2 py-1 rounded-lg border text-[9.5px] font-black ${
                    forceRank5
                      ? 'bg-purple-500/25 border-purple-300/65 text-purple-100'
                      : 'bg-black/35 border-white/10 text-slate-300'
                  }`}
                >
                  按宝石阶 V 计算 (7.59× 经验): {forceRank5 ? '开' : '关'}
                </button>
              </section>

              {/* Results */}
              <section className="rounded-2xl p-2.5 border border-emerald-400/35 bg-emerald-950/25 flex flex-col gap-2 text-[10.5px] tabular-nums">
                <div className="flex justify-between">
                  <span className="text-slate-300">所需总经验</span>
                  <span className="font-black text-emerald-200">
                    {calcResult.totalExp.toLocaleString()} EXP
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div className="rounded-xl bg-black/40 border border-white/8 p-2 flex items-center gap-1.5">
                    <ItemIcon itemKey="exp-candy-big" fallback="🍭" size={20} />
                    <div>
                      <div className="text-[9px] text-slate-400">BIG (60万)</div>
                      <div className="font-black text-white">×{calcResult.big}</div>
                    </div>
                  </div>
                  <div className="rounded-xl bg-black/40 border border-white/8 p-2 flex items-center gap-1.5">
                    <ItemIcon itemKey="exp-candy-xl" fallback="🍭" size={20} />
                    <div>
                      <div className="text-[9px] text-slate-400">XL (15万)</div>
                      <div className="font-black text-white">×{calcResult.xl}</div>
                    </div>
                  </div>
                  <div className="rounded-xl bg-black/40 border border-white/8 p-2 flex items-center gap-1.5">
                    <ItemIcon itemKey="exp-candy-m" fallback="🍭" size={20} />
                    <div>
                      <div className="text-[9px] text-slate-400">M (9千)</div>
                      <div className="font-black text-white">×{calcResult.mCount}</div>
                    </div>
                  </div>
                  <div className="rounded-xl bg-black/40 border border-white/8 p-2 flex items-center gap-1.5">
                    <ItemIcon itemKey="exp-candy-s" fallback="🍭" size={20} />
                    <div>
                      <div className="text-[9px] text-slate-400">S (600)</div>
                      <div className="font-black text-white">×{calcResult.sCount}</div>
                    </div>
                  </div>
                </div>

                <div className="flex justify-between pt-1 border-t border-white/10">
                  <span className="text-slate-300">商店买糖预估总花费</span>
                  <span className="font-black text-amber-300">
                    {calcResult.totalCoins.toLocaleString()} 金
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-300 flex items-center gap-1">
                    <ItemIcon itemKey="rare-candy" fallback="🍬" size={14} />
                    或直接喂神奇糖果
                  </span>
                  <span className="font-black text-fuchsia-200">×{calcResult.totalRare}</span>
                </div>
                {calcResult.totalSavedByRareAtRank > 0 && (
                  <div className="text-[9.5px] text-purple-200 bg-purple-500/15 border border-purple-400/35 rounded-lg px-2 py-1">
                    💡 高阶宠用神奇糖果可跳过约 {calcResult.totalSavedByRareAtRank.toLocaleString()} 额外经验惩罚！
                  </div>
                )}
                <div className="flex justify-between pt-1 border-t border-white/10">
                  <span className="text-slate-300">纯挂机 Lv.90 野怪预估</span>
                  <span className="font-black text-sky-200">
                    约 {calcResult.grindHours.toFixed(1)}h（{calcResult.offlineRuns} 次8h离线）
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  {onGoShop && (
                    <button
                      type="button"
                      onClick={() => {
                        onGoShop();
                        onClose();
                      }}
                      className="py-1.5 rounded-xl bg-amber-400/22 border border-amber-300/60 text-[10px] font-black text-amber-100 active:scale-95"
                    >
                      去商店买糖 →
                    </button>
                  )}
                  {onGoBestExpRoute && (
                    <button
                      type="button"
                      onClick={() => {
                        onGoBestExpRoute();
                        onClose();
                      }}
                      className="py-1.5 rounded-xl bg-sky-500/22 border border-sky-400/60 text-[10px] font-black text-sky-100 active:scale-95"
                    >
                      去高经验路线 →
                    </button>
                  )}
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
