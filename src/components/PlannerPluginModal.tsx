import { Calculator, Check, ChevronDown, Search, Sparkles, Swords, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { POKEDEX } from '../data/pokedex';
import { TYPE_META } from '../data/types';
import {
  buildTrainedTeamPlans,
  buildTrainingRecommendations,
  findOptimalPartyForTarget,
  findOptimalRoadParty,
  listAdvisorTargets,
  simulateMatchupWinRate,
} from '../engine/advisor';
import { EXP_CANDY_TIERS } from '../engine/candyFactory';
import { applyOptimalPokeblockPlan, computeOptimalPokeblockPlan } from '../engine/genetics';
import {
  computeBattleBaseExp,
  computePokemonStats,
  expForLevel,
  MAX_LEVEL,
} from '../engine/stats';
import { EXPEDITION_ROUTES, findOptimalUndergroundDepthTeam } from '../engine/underground';
import { estimateWorldBossTeamDamage, pickRecommendedWorldBossTeam } from '../engine/worldBoss';
import type { GameState, OwnedPokemon, RegionId } from '../types/game';
import { ItemIcon } from './AssetIcons';
import { BottomSheetPicker, type BottomSheetOption } from './BottomSheetPicker';
import { PokemonSprite } from './PokemonSprite';

interface PlannerPluginModalProps {
  state: GameState;
  onClose: () => void;
  onApplyParty: (uids: string[]) => void;
  onUpdateState?: (nextState: GameState) => void;
  onStartExpedition?: (routeId: string, partyUids: string[]) => void;
  onGoShop?: () => void;
  onGoBestExpRoute?: () => void;
  onFocusTrain?: (uid: string) => void;
  onTravelRoute?: (routeId: string) => void;
}

type PlannerTab = 'sim' | 'road' | 'depth' | 'level';

export function PlannerPluginModal({
  state,
  onClose,
  onApplyParty,
  onUpdateState,
  onStartExpedition,
  onGoShop,
  onGoBestExpRoute,
  onFocusTrain,
  onTravelRoute,
}: PlannerPluginModalProps) {
  const [tab, setTab] = useState<PlannerTab>('sim');
  const [roadMode, setRoadMode] = useState<'league' | 'candy_run'>('league');
  const [roadRegionId, setRoadRegionId] = useState<RegionId>(state.activeRegionId);

  // === Tab 1: Free Team Simulator ===
  const targets = useMemo(() => listAdvisorTargets(state), [state]);
  const [selectedTargetId, setSelectedTargetId] = useState<string>(
    () => targets[0]?.id ?? 'wb_phase1'
  );
  const [sandboxUids, setSandboxUids] = useState<string[]>(() => state.partyUids.slice(0, 6));
  const [hypLv100, setHypLv100] = useState(false);
  const [hypRank5, setHypRank5] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [targetSheetOpen, setTargetSheetOpen] = useState(false);
  const [singleSheetOpen, setSingleSheetOpen] = useState(false);
  const [boxQuery, setBoxQuery] = useState('');

  const byUid = useMemo(
    () => new Map(state.collection.map((p) => [p.uid, p])),
    [state.collection]
  );

  const simState = useMemo<GameState>(() => {
    if (!hypLv100 && !hypRank5) return state;
    return {
      ...state,
      collection: state.collection.map((m) => ({
        ...m,
        level: hypLv100 ? MAX_LEVEL : m.level,
        gemRank: hypRank5 ? 5 : (m.gemRank ?? 0),
      })),
    };
  }, [state, hypLv100, hypRank5]);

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

  const lowWinAdvice = useMemo(() => {
    if (
      tab !== 'sim' ||
      isWorldBossTarget ||
      !activeTarget ||
      !simResult ||
      simResult.kind !== 'match' ||
      simResult.win.winRatePct >= 80
    ) {
      return null;
    }
    const recs = buildTrainingRecommendations(state, activeTarget, {
      referencePartyUids: sandboxUids,
    });
    const topPlan = buildTrainedTeamPlans(state, activeTarget, 'cap')[0] ?? null;
    return { recs, topPlan };
  }, [tab, isWorldBossTarget, activeTarget, simResult, state, sandboxUids]);

  const handleAutoOptimal = () => {
    if (isWorldBossTarget) {
      const phase: 1 | 2 = selectedTargetId === 'wb_phase2' ? 2 : 1;
      setSandboxUids(pickRecommendedWorldBossTeam(simState, Date.now(), phase));
      return;
    }
    if (!activeTarget) return;
    const plan = findOptimalPartyForTarget(simState, activeTarget, {
      baselinePartyUids: sandboxUids,
    });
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

  const targetCategories = useMemo(
    () => [
      { id: 'all', label: '全部' },
      { id: 'wb', label: '👑 世界Boss' },
      { id: 'gym', label: '🏛 道馆' },
      { id: 'raid_legendary', label: '🔥 传说战' },
      { id: 'raid_mega', label: '💎 Mega' },
      { id: 'elite', label: '⚔️ 精英' },
      { id: 'tower', label: '🗼 对战塔' },
    ],
    []
  );

  const targetSheetItems = useMemo<BottomSheetOption[]>(() => {
    const items: BottomSheetOption[] = [
      {
        id: 'wb_phase1',
        category: 'wb',
        label: '世界Boss 阿尔宙斯 · 一阶段护盾',
        sublabel: '单次伤害与队伍贡献占比预估',
        badge: '一阶段',
        badgeCls: 'bg-amber-400/20 border-amber-300/60 text-amber-100',
        keywords: '世界boss 阿尔宙斯 一阶段 arceus',
        leftNode: <PokemonSprite speciesId={493} size={36} />,
      },
      {
        id: 'wb_phase2',
        category: 'wb',
        label: '世界Boss 阿尔宙斯 · 二阶段护盾',
        sublabel: '二阶段石板克制与伤害占比预估',
        badge: '二阶段',
        badgeCls: 'bg-fuchsia-500/22 border-fuchsia-300/60 text-fuchsia-100',
        keywords: '世界boss 阿尔宙斯 二阶段 arceus',
        leftNode: <PokemonSprite speciesId={493} size={36} />,
      },
    ];
    for (const t of targets) {
      const lead = t.enemies[0];
      items.push({
        id: t.id,
        category: t.kind,
        label: t.label,
        sublabel: t.sublabel,
        badge: t.unlocked ? `Lv.${t.bossLevel}` : '未解锁',
        badgeCls: t.unlocked
          ? 'bg-sky-500/20 border-sky-400/45 text-sky-200'
          : 'bg-white/8 border-white/15 text-slate-400',
        keywords: `${t.label} ${t.sublabel} ${lead?.name ?? ''} ${(lead?.types ?? []).join(' ')}`,
        leftNode: lead ? (
          <PokemonSprite
            speciesId={lead.speciesId}
            megaId={lead.megaId}
            formId={lead.formId}
            shiny={lead.shiny}
            size={36}
          />
        ) : undefined,
      });
    }
    return items;
  }, [targets]);

  const sortedCollection = useMemo(() => {
    return state.collection
      .slice()
      .sort((a, b) => computePokemonStats(b).power - computePokemonStats(a).power);
  }, [state.collection]);

  const filteredBoxMons = useMemo(() => {
    const q = boxQuery.trim().toLowerCase();
    const list = q
      ? sortedCollection.filter((m) => {
          const sp = POKEDEX[m.speciesId];
          const hay = `${sp?.name ?? ''} ${sp?.enName ?? ''} ${m.speciesId} ${(sp?.types ?? []).join(' ')}`.toLowerCase();
          return hay.includes(q);
        })
      : sortedCollection;
    return list.slice(0, 60);
  }, [sortedCollection, boxQuery]);

  const singleMonOptions = useMemo<BottomSheetOption[]>(() => {
    return sortedCollection.slice(0, 120).map((m) => {
      const sp = POKEDEX[m.speciesId];
      const name = sp?.name ?? `#${m.speciesId}`;
      const rank = m.gemRank ?? 0;
      return {
        id: m.uid,
        label: `${m.shiny ? '✨ ' : ''}${name}`,
        sublabel: `Lv.${m.level} · 宝石阶 ${rank}${m.shiny ? ' · 闪光' : ''}`,
        badge: rank > 0 ? `R${rank}` : undefined,
        badgeCls: 'bg-cyan-500/22 border-cyan-300/60 text-cyan-100',
        keywords: `${name} ${sp?.enName ?? ''} ${m.speciesId}`,
        leftNode: (
          <PokemonSprite
            speciesId={m.speciesId}
            megaId={m.megaId}
            formId={m.formId}
            shiny={Boolean(m.shiny && !m.useNormalVisual)}
            size={36}
          />
        ),
      };
    });
  }, [sortedCollection]);

  const selectedSingleMon = byUid.get(singleUid) ?? sortedCollection[0] ?? null;

  const roadReport = useMemo(
    () => (tab === 'road' ? findOptimalRoadParty(state, roadMode, roadRegionId) : null),
    [state, tab, roadMode, roadRegionId]
  );

  const depthReports = useMemo(
    () =>
      tab === 'depth'
        ? EXPEDITION_ROUTES.map((route) => ({
            route,
            report: findOptimalUndergroundDepthTeam(state, route.id),
          }))
        : [],
    [state, tab]
  );

  const tastePlan = useMemo(
    () => (tab === 'level' && selectedSingleMon ? computeOptimalPokeblockPlan(state, selectedSingleMon.uid) : null),
    [state, tab, selectedSingleMon]
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/78 backdrop-blur-sm sm:p-2.5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[412px] max-h-[90dvh] rounded-t-3xl sm:rounded-2xl border border-sky-400/45 bg-gradient-to-b from-[#131d33] to-[#0a0f1a] shadow-2xl animate-sheet-up flex flex-col overflow-hidden"
        style={{ paddingBottom: 'max(var(--safe-bottom), 6px)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle for mobile */}
        <div className="shrink-0 flex justify-center pt-2 pb-0.5 sm:hidden">
          <div className="w-10 h-1 rounded-full bg-white/20" />
        </div>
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

        {/* 4-Tab Switcher (Single Sim / RoadSearch / DepthSearch / Level & Taste) */}
        <div className="shrink-0 grid grid-cols-4 gap-1 px-2.5 pt-2.5 pb-1">
          {(
            [
              { id: 'sim' as const, label: '单场模拟', icon: Swords, cls: 'bg-sky-500/25 border-sky-400/60 text-sky-100' },
              { id: 'road' as const, label: '连战优化', icon: Calculator, cls: 'bg-purple-500/25 border-purple-400/60 text-purple-100' },
              { id: 'depth' as const, label: '地下深度', icon: Search, cls: 'bg-cyan-500/25 border-cyan-400/60 text-cyan-100' },
              { id: 'level' as const, label: '练级配点', icon: Sparkles, cls: 'bg-emerald-500/25 border-emerald-400/60 text-emerald-100' },
            ]
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`py-2 px-0.5 rounded-2xl text-[10.5px] font-black flex flex-col items-center justify-center gap-0.5 transition active:scale-[0.98] border ${
                  active ? item.cls : 'bg-black/35 border-white/8 text-slate-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto poke-scroll p-3 flex flex-col gap-3">
          {tab === 'road' && roadReport ? (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setRoadMode('league')}
                  className={`py-2 rounded-xl border text-[11px] font-black ${
                    roadMode === 'league'
                      ? 'bg-purple-500/25 border-purple-400/60 text-purple-100'
                      : 'bg-black/35 border-white/10 text-slate-400'
                  }`}
                >
                  🏆 地区联盟 5 连战
                </button>
                <button
                  type="button"
                  onClick={() => setRoadMode('candy_run')}
                  className={`py-2 rounded-xl border text-[11px] font-black ${
                    roadMode === 'candy_run'
                      ? 'bg-amber-400/25 border-amber-300/60 text-amber-100'
                      : 'bg-black/35 border-white/10 text-slate-400'
                  }`}
                >
                  🍬 糖果工厂 10 层
                </button>
              </div>

              {roadMode === 'league' && (
                <div className="flex items-center gap-1 overflow-x-auto poke-scroll pb-0.5">
                  {(['kanto', 'johto', 'hoenn', 'sinnoh', 'unova', 'kalos', 'alola'] as RegionId[]).map((rid) => (
                    <button
                      key={rid}
                      type="button"
                      onClick={() => setRoadRegionId(rid)}
                      className={`px-2.5 py-1 rounded-lg border text-[10px] font-black shrink-0 ${
                        roadRegionId === rid
                          ? 'bg-amber-400/25 border-amber-300/60 text-amber-100'
                          : 'bg-black/35 border-white/10 text-slate-400'
                      }`}
                    >
                      {({ kanto: '关都', johto: '城都', hoenn: '丰缘', sinnoh: '神奥', unova: '合众', kalos: '卡洛斯', alola: '阿罗拉' })[rid]}
                    </button>
                  ))}
                </div>
              )}

              <section className="rounded-2xl p-3 border border-purple-400/40 bg-purple-950/25 flex flex-col gap-2.5">
                <div className="text-[11px] font-black text-purple-100">{roadReport.summary}</div>
                <div className="grid grid-cols-3 gap-1.5 text-center tabular-nums">
                  <div className="rounded-xl bg-black/40 p-2">
                    <div className="text-[9px] text-slate-400">全通率</div>
                    <div className="text-sm font-black text-emerald-300">{roadReport.winRatePct}%</div>
                  </div>
                  <div className="rounded-xl bg-black/40 p-2">
                    <div className="text-[9px] text-slate-400">均通场数</div>
                    <div className="text-sm font-black text-amber-200">
                      {roadReport.expectedStagesCleared}/{roadReport.totalStages}
                    </div>
                  </div>
                  <div className="rounded-xl bg-black/40 p-2">
                    <div className="text-[9px] text-slate-400">均存活</div>
                    <div className="text-sm font-black text-sky-200">{roadReport.avgSurvivors}只</div>
                  </div>
                </div>

                <div className="grid grid-cols-6 gap-1">
                  {roadReport.optimalPartyUids.map((uid) => {
                    const m = byUid.get(uid);
                    if (!m) return null;
                    return (
                      <div
                        key={uid}
                        className="rounded-xl bg-black/45 border border-white/10 p-1 flex flex-col items-center"
                      >
                        <PokemonSprite
                          speciesId={m.speciesId}
                          megaId={m.megaId}
                          formId={m.formId}
                          shiny={Boolean(m.shiny && !m.useNormalVisual)}
                          size={34}
                        />
                        <span className="text-[7.5px] text-slate-300 tabular-nums">L{m.level}</span>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={roadReport.optimalPartyUids.length === 0}
                  onClick={() => {
                    onApplyParty(roadReport.optimalPartyUids);
                    onClose();
                  }}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-400 to-sky-400 text-slate-950 text-[11px] font-black active:scale-[0.98]"
                >
                  ✅ 应用连战最优队伍
                </button>
              </section>
            </div>
          ) : tab === 'depth' ? (
            <div className="flex flex-col gap-2.5">
              <div className="text-[10.5px] text-slate-300 px-1">
                根据当前闲置池与路线推荐属性，自动预测各路线可推进深度（DepthSearch）：
              </div>
              {depthReports.map(({ route, report }) => (
                <section
                  key={route.id}
                  className="poke-card rounded-2xl p-2.5 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[12px] font-black text-white">
                        {route.icon} {route.name}
                      </div>
                      <div className="text-[9.5px] text-cyan-200 tabular-nums">
                        {`预测推进：F${report.estStartLayer} → F${report.estEndLayer} (+${report.estDepthGain}层) · 晶洞概率 ${report.estGeodeChancePct}%`}
                      </div>
                    </div>
                    <span className="text-[9.5px] font-black text-amber-200 tabular-nums shrink-0">
                      克制 {report.typeMatches}/3
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      {report.partyUids.map((uid) => {
                        const m = byUid.get(uid);
                        if (!m) return null;
                        return (
                          <div
                            key={uid}
                            className="w-9 h-9 rounded-lg bg-black/45 border border-white/10 flex items-center justify-center"
                          >
                            <PokemonSprite
                              speciesId={m.speciesId}
                              megaId={m.megaId}
                              formId={m.formId}
                              shiny={Boolean(m.shiny && !m.useNormalVisual)}
                              size={32}
                            />
                          </div>
                        );
                      })}
                    </div>
                    {onStartExpedition && (
                      <button
                        type="button"
                        disabled={report.partyUids.length === 0}
                        onClick={() => {
                          onStartExpedition(route.id, report.partyUids);
                          onClose();
                        }}
                        className="px-3 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 disabled:opacity-40 text-slate-950 text-[10.5px] font-black shrink-0 active:scale-95"
                      >
                        一键派出
                      </button>
                    )}
                  </div>
                </section>
              ))}
            </div>
          ) : tab === 'sim' ? (
            <>
              {/* Target Selector Card (replaces native select) */}
              <div className="flex flex-col gap-1.5">
                <div className="text-[10.5px] font-bold text-slate-300">选择挑战目标</div>
                <button
                  type="button"
                  onClick={() => setTargetSheetOpen(true)}
                  className="w-full min-h-[58px] rounded-2xl bg-slate-900/85 border border-sky-400/40 hover:border-amber-300/60 px-3 py-2 flex items-center gap-2.5 text-left transition active:scale-[0.99]"
                >
                  <div className="w-11 h-11 rounded-xl bg-black/50 border border-white/10 flex items-center justify-center shrink-0">
                    {isWorldBossTarget ? (
                      <PokemonSprite speciesId={493} size={38} />
                    ) : activeTarget?.enemies[0] ? (
                      <PokemonSprite
                        speciesId={activeTarget.enemies[0].speciesId}
                        megaId={activeTarget.enemies[0].megaId}
                        formId={activeTarget.enemies[0].formId}
                        shiny={activeTarget.enemies[0].shiny}
                        size={38}
                      />
                    ) : (
                      <Swords className="w-4 h-4 text-sky-300" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[12.5px] font-black text-white truncate">
                      {selectedTargetId === 'wb_phase1'
                        ? '👑 世界Boss 阿尔宙斯 · 一阶段护盾'
                        : selectedTargetId === 'wb_phase2'
                          ? '👑 世界Boss 阿尔宙斯 · 二阶段护盾'
                          : (activeTarget?.label ?? '请选择目标')}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">
                      {isWorldBossTarget
                        ? '点击切换道馆 / 传说战 / Mega / 精英 / 对战塔'
                        : (activeTarget?.sublabel ?? '')}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-sky-500/20 border border-sky-400/50 text-[10px] font-black text-sky-100 flex items-center gap-0.5 shrink-0">
                    切换
                    <ChevronDown className="w-3 h-3" />
                  </span>
                </button>
              </div>

              {/* Hypothetical Toggles */}
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setHypLv100((v) => !v)}
                  className={`px-2.5 py-1.5 rounded-xl border text-[10.5px] font-black transition active:scale-95 ${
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
                  className={`px-2.5 py-1.5 rounded-xl border text-[10.5px] font-black transition active:scale-95 ${
                    hypRank5
                      ? 'bg-purple-500/25 border-purple-300/65 text-purple-100'
                      : 'bg-black/35 border-white/10 text-slate-300'
                  }`}
                >
                  假设宝石阶 V: {hypRank5 ? '开' : '关'}
                </button>
              </div>

              {/* Sandbox 6 Slots */}
              <section className="poke-card rounded-2xl p-2.5 flex flex-col gap-2">
                <div className="flex items-center justify-between text-[10.5px]">
                  <span className="font-black text-slate-200">
                    沙盒队伍 ({sandboxUids.length}/6)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPickerOpen((v) => !v)}
                      className="px-2.5 py-1 rounded-xl bg-white/10 text-[10px] font-bold text-slate-200 active:scale-95"
                    >
                      {pickerOpen ? '收起箱子' : '+ 从箱子选人'}
                    </button>
                    <button
                      type="button"
                      onClick={handleAutoOptimal}
                      className="px-2.5 py-1 rounded-xl bg-sky-500/25 border border-sky-400/55 text-[10px] font-black text-sky-100 active:scale-95"
                    >
                      ⚡ 一键最优
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-6 gap-1.5">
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
                        className="min-h-[58px] rounded-xl border border-white/10 bg-black/40 flex flex-col items-center justify-center relative active:scale-95"
                      >
                        {mon ? (
                          <>
                            <PokemonSprite
                              speciesId={mon.speciesId}
                              megaId={mon.megaId}
                              formId={mon.formId}
                              shiny={mon.shiny && !mon.useNormalVisual}
                              size={36}
                            />
                            <span className="text-[8px] font-black text-amber-200 tabular-nums leading-none">
                              {hypLv100 ? 'Lv100' : `L${mon.level}`}
                            </span>
                          </>
                        ) : (
                          <span className="text-slate-600 text-sm font-black">+</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {pickerOpen && (
                  <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={boxQuery}
                        onChange={(e) => setBoxQuery(e.target.value)}
                        placeholder="搜索箱内宝可梦..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-black/45 border border-white/12 text-[11px] text-white placeholder:text-slate-500 outline-none focus:border-sky-400/60"
                      />
                    </div>
                    <div className="max-h-44 overflow-y-auto poke-scroll grid grid-cols-4 gap-1.5">
                      {filteredBoxMons.map((mon) => {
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
                            className={`rounded-xl p-1.5 border flex flex-col items-center text-center transition active:scale-95 ${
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
                              size={32}
                            />
                            <span className="text-[8.5px] font-bold text-slate-200 truncate w-full">
                              {POKEDEX[mon.speciesId]?.name ?? mon.speciesId}
                            </span>
                            <span className="text-[7.5px] text-slate-400 tabular-nums">
                              L{mon.level}
                            </span>
                          </button>
                        );
                      })}
                    </div>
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

              {/* Inline Low-Win Guidance */}
              {lowWinAdvice && (
                <section className="rounded-2xl p-2.5 border border-amber-400/40 bg-amber-950/25 flex flex-col gap-2">
                  <div className="text-[11px] font-black text-amber-200 flex items-center justify-between gap-2">
                    <span>📈 打不过？推荐优先培养 / 抓取</span>
                    <span className="text-[9px] font-bold text-amber-300/80 shrink-0">
                      练满后再试
                    </span>
                  </div>

                  {lowWinAdvice.recs.trainTop.length > 0 && (
                    <div className="flex flex-col gap-1.5">
                      {lowWinAdvice.recs.trainTop.map((rec) => {
                        const mon = byUid.get(rec.uid);
                        const baseName = POKEDEX[rec.speciesId]?.name ?? `#${rec.speciesId}`;
                        const evoName =
                          rec.projectedSpeciesId !== rec.speciesId
                            ? POKEDEX[rec.projectedSpeciesId]?.name
                            : null;
                        const isGem = rec.actionKind === 'gem_rank';
                        const chip = isGem
                          ? `💎 R${rec.currentGemRank ?? 0}→R${rec.targetGemRank ?? 1}`
                          : `Lv.${rec.currentLevel}→${rec.targetLevel}`;
                        return (
                          <div
                            key={`low-train-${rec.uid}`}
                            className="rounded-xl border border-white/10 bg-black/40 p-2 flex items-center gap-2"
                          >
                            <PokemonSprite
                              speciesId={rec.projectedSpeciesId}
                              megaId={mon && rec.projectedSpeciesId === mon.speciesId ? mon.megaId : undefined}
                              formId={mon && rec.projectedSpeciesId === mon.speciesId ? mon.formId : undefined}
                              shiny={Boolean(mon?.shiny && !mon?.useNormalVisual)}
                              size={36}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1 flex-wrap">
                                <span className="text-[10.5px] font-black text-white truncate">
                                  {baseName}
                                  {evoName ? `→${evoName}` : ''}
                                </span>
                                <span
                                  className={`px-1.5 py-[0.5px] rounded border text-[8.5px] font-black tabular-nums ${
                                    isGem
                                      ? 'bg-purple-500/25 border-purple-400/50 text-purple-200'
                                      : 'bg-sky-500/20 border-sky-400/45 text-sky-200'
                                  }`}
                                >
                                  {chip}
                                </span>
                              </div>
                              <div className="mt-0.5 text-[9.5px] text-slate-300 tabular-nums flex items-center gap-1 flex-wrap">
                                <span>
                                  胜率 {rec.currentWinRatePct}% →{' '}
                                  <strong className="text-emerald-300">
                                    {rec.projectedWinRatePct}%
                                  </strong>
                                </span>
                                {rec.winRateGain > 0 && (
                                  <span className="px-1 rounded bg-emerald-500/22 text-emerald-200 text-[8.5px] font-black">
                                    +{rec.winRateGain}%
                                  </span>
                                )}
                              </div>
                            </div>
                            {onFocusTrain && (
                              <button
                                type="button"
                                onClick={() => onFocusTrain(rec.uid)}
                                className="px-2 py-1.5 rounded-xl bg-amber-400/20 border border-amber-400/55 text-[9.5px] font-black text-amber-200 shrink-0 active:scale-95"
                              >
                                ⭐ 设为搭档
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {lowWinAdvice.topPlan && (
                    <div className="rounded-xl border border-emerald-400/35 bg-slate-950/60 p-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[10.5px] font-black text-emerald-200 truncate">
                            {lowWinAdvice.topPlan.title}
                          </div>
                          <div className="text-[9.5px] text-slate-300 tabular-nums">
                            {`当前 ${lowWinAdvice.topPlan.currentWinRatePct}% → 练满 ${lowWinAdvice.topPlan.trainedWinRatePct}%（需升 ${lowWinAdvice.topPlan.totalLevelsToTrain} 级）`}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSandboxUids(lowWinAdvice.topPlan!.partyUids)}
                          className="px-2 py-1.5 rounded-xl bg-emerald-500/25 border border-emerald-400/55 text-[9.5px] font-black text-emerald-100 shrink-0 active:scale-95"
                        >
                          载入沙盒
                        </button>
                      </div>
                      <div className="mt-1.5 grid grid-cols-6 gap-1">
                        {lowWinAdvice.topPlan.members.slice(0, 6).map((m) => {
                          const mon = byUid.get(m.uid);
                          return (
                            <div
                              key={`lp-${m.uid}`}
                              className="rounded-lg bg-black/45 border border-white/10 p-0.5 flex flex-col items-center"
                            >
                              <PokemonSprite
                                speciesId={m.projectedSpeciesId}
                                megaId={mon?.megaId}
                                formId={mon?.formId}
                                shiny={Boolean(mon?.shiny && !mon?.useNormalVisual)}
                                size={28}
                              />
                              <span className="text-[7.5px] font-bold text-amber-200 tabular-nums leading-none">
                                {m.levelsNeeded === 0 ? '满级' : `${m.currentLevel}→${m.targetLevel}`}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {lowWinAdvice.recs.catchTop.length > 0 && (
                    <div className="flex flex-col gap-1.5">
                      {lowWinAdvice.recs.catchTop.map((c) => (
                        <div
                          key={`low-catch-${c.speciesId}`}
                          className="rounded-xl border border-sky-400/25 bg-black/35 p-2 flex items-center gap-2"
                        >
                          <PokemonSprite speciesId={c.speciesId} size={32} />
                          <div className="min-w-0 flex-1">
                            <div className="text-[10.5px] font-black text-sky-200 truncate">
                              {`抓 ${POKEDEX[c.speciesId]?.name ?? c.speciesId}（${c.bestEffMult >= 4 ? '4×' : '2×'}克制）`}
                            </div>
                            <div className="text-[9.5px] text-slate-400 truncate">
                              {`${c.regionName} · ${c.routeName}`}
                            </div>
                          </div>
                          {onTravelRoute && (
                            <button
                              type="button"
                              onClick={() => {
                                onTravelRoute(c.routeId);
                                onClose();
                              }}
                              className="px-2 py-1.5 rounded-xl bg-sky-500/25 border border-sky-400/55 text-[9.5px] font-black text-sky-100 shrink-0 active:scale-95"
                            >
                              🗺 去抓
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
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

              {calcScope === 'single' && selectedSingleMon && (
                <button
                  type="button"
                  onClick={() => setSingleSheetOpen(true)}
                  className="w-full min-h-[54px] rounded-2xl bg-slate-900/85 border border-emerald-400/40 hover:border-amber-300/60 px-3 py-2 flex items-center gap-2.5 text-left transition active:scale-[0.99]"
                >
                  <div className="w-10 h-10 rounded-xl bg-black/50 border border-white/10 flex items-center justify-center shrink-0">
                    <PokemonSprite
                      speciesId={selectedSingleMon.speciesId}
                      megaId={selectedSingleMon.megaId}
                      formId={selectedSingleMon.formId}
                      shiny={Boolean(selectedSingleMon.shiny && !selectedSingleMon.useNormalVisual)}
                      size={36}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[12.5px] font-black text-white truncate">
                      {`${selectedSingleMon.shiny ? '✨ ' : ''}${POKEDEX[selectedSingleMon.speciesId]?.name ?? selectedSingleMon.speciesId}`}
                    </div>
                    <div className="text-[10px] text-slate-400 tabular-nums">
                      {`Lv.${selectedSingleMon.level} · 宝石阶 ${selectedSingleMon.gemRank ?? 0}`}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-black text-emerald-100 flex items-center gap-0.5 shrink-0">
                    更换
                    <ChevronDown className="w-3 h-3" />
                  </span>
                </button>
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
                      className="py-2.5 rounded-xl bg-amber-400/22 border border-amber-300/60 text-[10.5px] font-black text-amber-100 active:scale-95"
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
                      className="py-2.5 rounded-xl bg-sky-500/22 border border-sky-400/60 text-[10.5px] font-black text-sky-100 active:scale-95"
                    >
                      去高经验路线 →
                    </button>
                  )}
                </div>
              </section>

              {/* Taste Optimizer Card */}
              {tastePlan && selectedSingleMon && (
                <section className="rounded-2xl p-2.5 border border-pink-400/40 bg-pink-950/20 flex flex-col gap-2 text-[10.5px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-pink-200">
                      🍬 能量方块推荐配点 · {POKEDEX[selectedSingleMon.speciesId]?.name ?? selectedSingleMon.speciesId}
                    </span>
                    <span className="font-black text-emerald-300 tabular-nums">
                      +{tastePlan.gainPct}% 战力
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-300">
                    {`推荐强化：${tastePlan.statLabels[0]} + ${tastePlan.statLabels[1]}（${tastePlan.reason}）· 预估花费 ${tastePlan.totalCoinCost.toLocaleString()} 金`}
                  </div>
                  {onUpdateState && (
                    <button
                      type="button"
                      disabled={tastePlan.pointsNeeded[0] + tastePlan.pointsNeeded[1] <= 0}
                      onClick={() => onUpdateState(applyOptimalPokeblockPlan(state, selectedSingleMon.uid))}
                      className="w-full py-2 rounded-xl bg-gradient-to-r from-pink-400 to-amber-300 disabled:opacity-40 text-slate-950 text-[10.5px] font-black active:scale-[0.98]"
                    >
                      {tastePlan.pointsNeeded[0] + tastePlan.pointsNeeded[1] <= 0
                        ? '✓ 已达最优配点'
                        : '⚡ 一键按推荐喂能量方块'}
                    </button>
                  )}
                </section>
              )}
            </>
          )}
        </div>
      </div>

      <BottomSheetPicker
        open={targetSheetOpen}
        title="选择模拟挑战目标"
        subtitle="支持按类型筛选与关键词搜索"
        items={targetSheetItems}
        categories={targetCategories}
        selectedId={selectedTargetId}
        searchable
        searchPlaceholder="搜索 Boss / 道馆 / 地区..."
        onSelect={(id) => setSelectedTargetId(id)}
        onClose={() => setTargetSheetOpen(false)}
      />

      <BottomSheetPicker
        open={singleSheetOpen}
        title="选择要计算的宝可梦"
        subtitle="按综合战力排序 · 支持名称搜索"
        items={singleMonOptions}
        selectedId={singleUid}
        searchable
        searchPlaceholder="搜索宝可梦名称..."
        onSelect={(id) => setSingleUid(id)}
        onClose={() => setSingleSheetOpen(false)}
      />
    </div>
  );
}
