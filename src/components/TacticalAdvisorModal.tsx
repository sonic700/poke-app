import {
  ArrowRight,
  BookOpen,
  Brain,
  Check,
  ChevronDown,
  Coins,
  Compass,
  Lightbulb,
  MapPin,
  Star,
  Swords,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { HELD_ITEMS } from '../data/heldItems';
import { MEGA_FORMS, POKEDEX } from '../data/pokedex';
import { SPECIAL_FORMS } from '../data/specialForms';
import {
  type AdvisorTarget,
  type CatchRecommendation,
  type OptimalPartyReport,
  type SimulationResult,
  type TrainRecommendation,
  type TrainedTeamPlan,
  buildTrainedTeamPlans,
  buildTrainingRecommendations,
  findOptimalPartyForTarget,
  getOptimalFarmingRecommendations,
  listAdvisorTargets,
  scaleAdvisorTargetForTier,
} from '../engine/advisor';
import { RAID_TIER_CONFIG, getCurrentLevelCap } from '../engine/stats';
import {
  findBestFarmingRoutes,
  findBestMissingDexRoutes,
  findWeatherExclusiveAlerts,
} from '../engine/routeRadar';
import type { GameState, OwnedPokemon } from '../types/game';
import { BottomSheetPicker, type BottomSheetOption } from './BottomSheetPicker';
import { PokemonSprite } from './PokemonSprite';

export interface TacticalAdvisorModalProps {
  state: GameState;
  onClose: () => void;
  onApplyOptimalParty: (partyUids: string[]) => void;
  onAutoEquipItems?: () => void;
  onFocusTrain: (uid: string) => void;
  onFeedRareCandy: (uid: string) => void;
  onTravelRoute: (routeId: string) => void;
  onToggleFarmLoopGym?: (gymId: string | null) => void;
  onChallengeTarget: (target: AdvisorTarget) => void;
  initialTab?: AdvisorTab;
}

type AdvisorTab = 'party' | 'train' | 'radar';

function getWinRateTone(pct: number): {
  text: string;
  bar: string;
  border: string;
  bg: string;
  label: string;
} {
  if (pct >= 80) {
    return {
      text: 'text-emerald-300',
      bar: 'linear-gradient(90deg, #10b981, #34d399)',
      border: 'border-emerald-400/35',
      bg: 'bg-emerald-500/10',
      label: '稳胜',
    };
  }
  if (pct >= 50) {
    return {
      text: 'text-amber-300',
      bar: 'linear-gradient(90deg, #f59e0b, #fde047)',
      border: 'border-amber-400/35',
      bg: 'bg-amber-500/10',
      label: '胶着',
    };
  }
  return {
    text: 'text-rose-300',
    bar: 'linear-gradient(90deg, #e11d48, #fb7185)',
    border: 'border-rose-400/35',
    bg: 'bg-rose-500/10',
    label: '危险',
  };
}

function getEffBadge(mult: number): { text: string; className: string } | null {
  if (mult >= 3.9) {
    return {
      text: '4×超级克制',
      className: 'bg-fuchsia-500/24 border-fuchsia-400/55 text-fuchsia-200',
    };
  }
  if (mult >= 1.9) {
    return {
      text: '2×克制',
      className: 'bg-emerald-500/22 border-emerald-400/50 text-emerald-200',
    };
  }
  return null;
}

function formatHourlyRate(value: number): string {
  if (value >= 1_000_000) return `${(value / 10_000).toFixed(0)}万/时`;
  if (value >= 10_000) return `${(value / 10_000).toFixed(1)}万/时`;
  return `${value.toLocaleString()}/时`;
}

function getMonDisplayName(mon: OwnedPokemon | undefined, fallbackSpeciesId: number): string {
  if (mon?.formId && SPECIAL_FORMS[mon.formId]) return SPECIAL_FORMS[mon.formId].name;
  if (mon?.megaId && MEGA_FORMS[mon.megaId]) return MEGA_FORMS[mon.megaId].name;
  return POKEDEX[fallbackSpeciesId]?.name ?? `#${fallbackSpeciesId}`;
}

function renderTargetKindBadge(kind: AdvisorTarget['kind']): string {
  if (kind === 'gym') return '道馆/联盟';
  if (kind === 'raid_legendary') return '传说团战';
  if (kind === 'raid_mega') return 'Mega团战';
  if (kind === 'tower') return '对战塔';
  return '巅峰挑战';
}

function WinRateCard({
  title,
  sim,
  highlightDelta,
  accent,
}: {
  title: string;
  sim: SimulationResult;
  highlightDelta?: number;
  accent?: boolean;
}) {
  const tone = getWinRateTone(sim.winRatePct);
  const clampedPct = Math.max(0, Math.min(100, sim.winRatePct));

  return (
    <div
      className={`rounded-2xl p-2.5 border ${
        accent ? `${tone.border} ${tone.bg}` : 'border-white/10 bg-slate-950/55'
      }`}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="text-[10px] font-bold text-slate-300 truncate">{title}</span>
        {typeof highlightDelta === 'number' && highlightDelta > 0 ? (
          <span className="px-1.5 py-[0.5px] rounded-full bg-emerald-400/20 border border-emerald-400/45 text-emerald-200 text-[9px] font-black tabular-nums shrink-0">
            +{highlightDelta}%
          </span>
        ) : (
          <span className={`text-[9px] font-black shrink-0 ${tone.text}`}>{tone.label}</span>
        )}
      </div>

      <div className={`mt-1 flex items-baseline gap-1 ${tone.text}`}>
        <span className="text-2xl font-black leading-none tabular-nums tracking-tight">
          {sim.winRatePct}%
        </span>
      </div>

      <div className="mt-2 h-2 rounded-full bg-slate-950/90 border border-white/10 overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${clampedPct}%`, background: tone.bar }}
        />
      </div>

      <div className="mt-1.5 flex items-center justify-between text-[9.5px] font-bold text-slate-400 tabular-nums">
        <span>存活 {sim.avgSurviving} 人</span>
        <span>约 {sim.avgDurationSec} 秒</span>
      </div>
    </div>
  );
}

export function TacticalAdvisorModal({
  state,
  onClose,
  onApplyOptimalParty,
  onFocusTrain,
  onFeedRareCandy,
  onTravelRoute,
  onToggleFarmLoopGym,
  onChallengeTarget,
  initialTab,
}: TacticalAdvisorModalProps) {
  const [activeTab, setActiveTab] = useState<AdvisorTab>(initialTab ?? 'party');
  const [targetSheetOpen, setTargetSheetOpen] = useState(false);

  const targets = useMemo(() => listAdvisorTargets(state), [state]);
  const [targetCategory, setTargetCategory] = useState<AdvisorTarget['kind']>(
    () => targets[0]?.kind ?? 'gym'
  );
  const [trainMode, setTrainMode] = useState<'cap' | 'boss'>('cap');
  const [selectedTargetId, setSelectedTargetId] = useState<string>(() => targets[0]?.id ?? '');
  const [selectedRaidTier, setSelectedRaidTier] = useState<number>(0);

  const categoryTargets = useMemo(() => {
    const filtered = targets.filter((t) => t.kind === targetCategory);
    return filtered.length > 0 ? filtered : targets;
  }, [targets, targetCategory]);

  const selectedTarget: AdvisorTarget | null = useMemo(() => {
    if (categoryTargets.length === 0) return targets[0] ?? null;
    return categoryTargets.find((t) => t.id === selectedTargetId) ?? categoryTargets[0];
  }, [categoryTargets, targets, selectedTargetId]);

  const effectiveTarget: AdvisorTarget | null = useMemo(() => {
    if (!selectedTarget) return null;
    return selectedTarget.kind === 'raid_legendary'
      ? scaleAdvisorTargetForTier(selectedTarget, selectedRaidTier)
      : selectedTarget;
  }, [selectedTarget, selectedRaidTier]);

  const levelCap = getCurrentLevelCap(state);

  const monByUid = useMemo(() => {
    const map = new Map<string, OwnedPokemon>();
    for (const mon of state.collection) {
      map.set(mon.uid, mon);
    }
    return map;
  }, [state.collection]);

  const optimalReport: OptimalPartyReport | null = useMemo(() => {
    if (activeTab !== 'party' || !effectiveTarget) return null;
    return findOptimalPartyForTarget(state, effectiveTarget);
  }, [activeTab, state, effectiveTarget]);

  const quickTrainRecs: {
    trainTop: TrainRecommendation[];
    catchTop: CatchRecommendation[];
  } | null = useMemo(() => {
    if (
      activeTab !== 'party' ||
      !effectiveTarget ||
      !optimalReport ||
      optimalReport.optimalSim.winRatePct >= 80
    ) {
      return null;
    }
    return buildTrainingRecommendations(state, effectiveTarget);
  }, [activeTab, effectiveTarget, optimalReport, state]);

  const trainingRecs: {
    trainTop: TrainRecommendation[];
    catchTop: CatchRecommendation[];
  } = useMemo(() => {
    if (activeTab !== 'train' || !effectiveTarget) {
      return { trainTop: [], catchTop: [] };
    }
    return buildTrainingRecommendations(state, effectiveTarget);
  }, [activeTab, state, effectiveTarget]);

  const trainedPlans: TrainedTeamPlan[] = useMemo(() => {
    if (activeTab !== 'train' || !effectiveTarget) return [];
    return buildTrainedTeamPlans(state, effectiveTarget, trainMode);
  }, [activeTab, state, effectiveTarget, trainMode]);

  const weatherAlerts = useMemo(() => findWeatherExclusiveAlerts(state), [state]);

  const optimalFarmingRecs = useMemo(
    () => getOptimalFarmingRecommendations(state),
    [state]
  );

  const farmingRadar = useMemo(() => {
    if (activeTab !== 'radar') return null;
    return findBestFarmingRoutes(state);
  }, [activeTab, state]);

  const missingDexRoutes = useMemo(() => {
    if (activeTab !== 'radar') return [];
    return findBestMissingDexRoutes(state, 4);
  }, [activeTab, state]);

  const rareCandies = Math.max(0, Math.floor(state.candyFactory?.rareCandies ?? 0));
  const optimalDelta = optimalReport
    ? optimalReport.optimalSim.winRatePct - optimalReport.currentSim.winRatePct
    : 0;

  const partySet = useMemo(() => new Set(state.partyUids), [state.partyUids]);

  const pinnedNames = useMemo(() => {
    return (state.pinnedPartyUids ?? [])
      .map((uid) => {
        const mon = monByUid.get(uid);
        if (!mon) return null;
        return getMonDisplayName(mon, mon.speciesId);
      })
      .filter((n): n is string => Boolean(n));
  }, [state.pinnedPartyUids, monByUid]);

  const regionLockBanner =
    state.hardcoreRegionLock && !state.clearedRegions.includes('kalos') ? (
      <div className="rounded-xl border border-amber-400/50 bg-amber-400/15 px-2.5 py-1.5 text-[10px] font-bold text-amber-200 leading-snug">
        🔒 硬核地区锁宠已开启：当前仅编入本地区宝可梦
      </div>
    ) : null;

  const pinnedBanner =
    (state.pinnedPartyUids ?? []).length > 0 && pinnedNames.length > 0 ? (
      <div className="rounded-xl border border-amber-400/50 bg-amber-400/15 px-2.5 py-1.5 text-[10px] font-bold text-amber-200 leading-snug">
        📌 已固定出战：{pinnedNames.join('、')}（自动配队与方案将始终保留）
      </div>
    ) : null;

  const categoryCounts = useMemo(() => {
    let gym = 0;
    let leg = 0;
    let mega = 0;
    let elite = 0;
    let tower = 0;
    for (const t of targets) {
      if (t.kind === 'gym') gym += 1;
      else if (t.kind === 'raid_legendary') leg += 1;
      else if (t.kind === 'raid_mega') mega += 1;
      else if (t.kind === 'elite') elite += 1;
      else if (t.kind === 'tower') tower += 1;
    }
    return { gym, leg, mega, elite, tower };
  }, [targets]);

  const categoryPills: Array<{ kind: AdvisorTarget['kind']; label: string }> = [
    { kind: 'gym', label: `🏛 道馆(${categoryCounts.gym})` },
    { kind: 'raid_legendary', label: `👑 传说(${categoryCounts.leg})` },
    { kind: 'raid_mega', label: `💎 Mega(${categoryCounts.mega})` },
    { kind: 'elite', label: `🏆 精英(${categoryCounts.elite})` },
    { kind: 'tower', label: `🗼 对战塔(${categoryCounts.tower})` },
  ];

  const handleSelectCategory = (kind: AdvisorTarget['kind']) => {
    setTargetCategory(kind);
    setSelectedRaidTier(0);
    const first = targets.find((t) => t.kind === kind);
    if (first) setSelectedTargetId(first.id);
  };

  const targetSheetOptions = useMemo<BottomSheetOption[]>(() => {
    return categoryTargets.map((t) => {
      const lead = t.enemies[0];
      return {
        id: t.id,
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
      };
    });
  }, [categoryTargets]);

  const targetSelectorBlock =
    targets.length > 0 && selectedTarget && effectiveTarget ? (
      <div className="poke-card rounded-2xl p-2.5">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-[10px] font-black text-sky-300 flex items-center gap-1">
            <Swords className="w-3 h-3" />
            <span>模拟挑战目标</span>
          </span>
          <span className="px-1.5 py-[0.5px] rounded-md bg-white/8 border border-white/10 text-[9px] font-bold text-slate-300">
            {renderTargetKindBadge(effectiveTarget.kind)}
          </span>
        </div>

        <div className="grid grid-cols-5 gap-1 mb-2">
          {categoryPills.map((pill) => {
            const active = targetCategory === pill.kind;
            return (
              <button
                key={pill.kind}
                type="button"
                onClick={() => handleSelectCategory(pill.kind)}
                className={`py-1.5 px-0.5 rounded-xl text-[9px] font-black truncate transition active:scale-95 ${
                  active
                    ? 'bg-sky-500/28 border border-sky-400/60 text-sky-100'
                    : 'bg-slate-950/70 border border-white/10 text-slate-400 hover:text-slate-200'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        <button
          id="advisor-target-select"
          type="button"
          onClick={() => setTargetSheetOpen(true)}
          className="w-full min-h-[54px] rounded-2xl bg-slate-950/90 border border-sky-400/40 hover:border-amber-300/60 px-2.5 py-2 flex items-center gap-2.5 text-left transition active:scale-[0.99]"
        >
          <div className="w-10 h-10 rounded-xl bg-black/50 border border-white/10 flex items-center justify-center shrink-0">
            {effectiveTarget.enemies[0] ? (
              <PokemonSprite
                speciesId={effectiveTarget.enemies[0].speciesId}
                megaId={effectiveTarget.enemies[0].megaId}
                formId={effectiveTarget.enemies[0].formId}
                shiny={effectiveTarget.enemies[0].shiny}
                size={36}
              />
            ) : (
              <Swords className="w-4 h-4 text-sky-300" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[12px] font-black text-white truncate">{selectedTarget.label}</div>
            <div className="text-[10px] text-slate-400 truncate mt-0.5">{selectedTarget.sublabel}</div>
          </div>
          <span className="px-2 py-1 rounded-xl bg-sky-500/20 border border-sky-400/45 text-[9.5px] font-black text-sky-100 flex items-center gap-0.5 shrink-0">
            切换目标
            <ChevronDown className="w-3 h-3" />
          </span>
        </button>

        <BottomSheetPicker
          open={targetSheetOpen}
          title="选择模拟挑战目标"
          subtitle={`当前分类 · 共 ${categoryTargets.length} 个目标`}
          items={targetSheetOptions}
          selectedId={selectedTarget.id}
          searchable
          searchPlaceholder="搜索 Boss / 道馆 / 地区..."
          onSelect={(id) => {
            setSelectedTargetId(id);
            setSelectedRaidTier(0);
          }}
          onClose={() => setTargetSheetOpen(false)}
        />

        {selectedTarget.kind === 'raid_legendary' && (
          <div className="mt-1.5">
            <div className="flex items-center justify-between text-[9px] font-bold text-slate-400 mb-1">
              <span>难度阶梯</span>
              <span className="tabular-nums text-amber-200">
                Lv.{effectiveTarget.bossLevel} · HP×{RAID_TIER_CONFIG[selectedRaidTier]?.hpMult ?? 1}
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1">
              {([0, 1, 2, 3, 4, 5] as const).map((tier) => {
                const cfg = RAID_TIER_CONFIG[tier];
                const active = selectedRaidTier === tier;
                const labels = ['普通', 'E-I', 'E-II', 'E-III', 'E-IV', 'E-V✨'];
                return (
                  <button
                    key={tier}
                    type="button"
                    title={cfg?.shortLabel}
                    onClick={() => setSelectedRaidTier(tier)}
                    className={`py-1 px-0.5 rounded-lg text-[9px] font-black truncate transition active:scale-95 ${
                      active
                        ? tier === 5
                          ? 'bg-gradient-to-r from-fuchsia-500/40 to-amber-400/40 border border-amber-300/75 text-amber-100'
                          : 'bg-amber-400/28 border border-amber-400/65 text-amber-100'
                        : 'bg-slate-950/70 border border-white/10 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {labels[tier]}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {effectiveTarget.primalAbility && (
          <div
            className={`mt-1.5 px-2 py-1 rounded-xl border text-[10px] font-black flex items-center gap-1 ${
              effectiveTarget.primalAbility === 'desolate_land'
                ? 'bg-orange-500/18 border-orange-400/55 text-orange-200'
                : effectiveTarget.primalAbility === 'primordial_sea'
                  ? 'bg-cyan-500/18 border-cyan-400/55 text-cyan-200'
                  : 'bg-emerald-500/18 border-emerald-400/55 text-emerald-200'
            }`}
          >
            <span>
              {effectiveTarget.primalAbility === 'desolate_land'
                ? '🌋 终结之地：水属性招式伤害归零'
                : effectiveTarget.primalAbility === 'primordial_sea'
                  ? '🌊 始源之海：火属性招式伤害归零'
                  : '🌪 德尔塔气流：飞行系弱点减半'}
            </span>
          </div>
        )}

        {effectiveTarget.enemies.length > 0 && (
          <div className="mt-2 flex items-center gap-1.5 overflow-x-auto poke-scroll pb-0.5">
            {effectiveTarget.enemies.slice(0, 6).map((enemy, idx) => (
              <div
                key={`${effectiveTarget.id}-e-${idx}`}
                className="shrink-0 flex items-center gap-1 rounded-lg bg-slate-900/80 border border-white/10 px-1.5 py-0.5"
              >
                <PokemonSprite
                  speciesId={enemy.speciesId}
                  megaId={enemy.megaId}
                  shiny={enemy.shiny}
                  size={24}
                />
                <div className="leading-tight">
                  <div className="text-[9px] font-bold text-slate-200 max-w-[54px] truncate">
                    {enemy.name}
                  </div>
                  <div className="text-[8px] font-bold text-slate-400 tabular-nums">
                    Lv.{enemy.level}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    ) : (
      <div className="poke-card rounded-2xl p-4 text-center text-xs text-slate-400">
        当前暂无可模拟的道馆、团战或巅峰挑战目标
      </div>
    );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm sm:p-2"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tactical-advisor-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[412px] max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-sky-400/35 bg-gradient-to-b from-[#15223d] via-[#10182b] to-[#0a0f1c] shadow-[0_24px_60px_rgba(0,0,0,0.78)] animate-sheet-up overflow-hidden"
        style={{ paddingBottom: 'max(var(--safe-bottom), 6px)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="shrink-0 px-3.5 pt-3.5 pb-2.5 border-b border-white/10 bg-gradient-to-r from-[#16294a] via-[#172342] to-[#211b40]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-sky-400/18 border border-sky-400/45 flex items-center justify-center text-sky-300 shrink-0">
                <Brain className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2
                  id="tactical-advisor-title"
                  className="text-[13.5px] font-black text-white truncate"
                >
                  🧠 战术助手 · 配队与练宠推荐
                </h2>
                <div className="text-[10px] text-slate-400 truncate">
                  胜率模拟 · 最优配装 · 路线雷达
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="关闭战术助手"
              className="w-8 h-8 rounded-xl bg-white/6 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white active:scale-95 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 3-Pill Sub-Tab Bar */}
          <div className="mt-2.5 grid grid-cols-3 gap-1 p-1 rounded-2xl bg-black/35 border border-white/8">
            <button
              type="button"
              onClick={() => setActiveTab('party')}
              className={`py-1.5 px-1 rounded-xl text-[10.5px] font-black flex items-center justify-center gap-1 transition active:scale-95 ${
                activeTab === 'party'
                  ? 'bg-sky-500/25 border border-sky-400/55 text-sky-100'
                  : 'text-slate-400 border border-transparent'
              }`}
            >
              <span>⚔️ 胜率与配队</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('train')}
              className={`py-1.5 px-1 rounded-xl text-[10.5px] font-black flex items-center justify-center gap-1 transition active:scale-95 ${
                activeTab === 'train'
                  ? 'bg-emerald-500/24 border border-emerald-400/55 text-emerald-100'
                  : 'text-slate-400 border border-transparent'
              }`}
            >
              <span>📈 我该练什么</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('radar')}
              className={`relative py-1.5 px-1 rounded-xl text-[10.5px] font-black flex items-center justify-center gap-1 transition active:scale-95 ${
                activeTab === 'radar'
                  ? 'bg-amber-400/24 border border-amber-400/55 text-amber-100'
                  : 'text-slate-400 border border-transparent'
              }`}
            >
              <span>🧭 路线雷达</span>
              {weatherAlerts.length > 0 && (
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
              )}
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto poke-scroll p-3 flex flex-col gap-2.5">
          {/* Optimal Farming Leaderboard (Always Visible at Top) */}
          {optimalFarmingRecs.length > 0 && (
            <div className="rounded-2xl border border-amber-400/35 bg-gradient-to-br from-[#231d12]/90 via-[#151e34]/90 to-[#181730]/90 p-2.5">
              <div className="text-[11px] font-black text-amber-200 flex items-center gap-1 mb-2">
                <Zap className="w-3.5 h-3.5 text-amber-300" />
                <span>⚡ 最优挂机收益排行</span>
              </div>
              <div className="flex flex-col gap-1.5">
                {optimalFarmingRecs.map((rec) => {
                  const badge =
                    rec.kind === 'coins'
                      ? '🪙 刷钱'
                      : rec.kind === 'exp'
                        ? '📘 练级'
                        : '📖 补图鉴';
                  const toneClass =
                    rec.kind === 'coins'
                      ? 'text-amber-200 border-amber-400/35 bg-amber-500/12'
                      : rec.kind === 'exp'
                        ? 'text-sky-200 border-sky-400/35 bg-sky-500/12'
                        : 'text-purple-200 border-purple-400/35 bg-purple-500/12';
                  return (
                    <div
                      key={`${rec.kind}-${rec.targetType}-${rec.targetId}`}
                      className="rounded-xl border border-white/10 bg-black/40 p-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-1.5 py-[0.5px] rounded border text-[9px] font-black shrink-0 ${toneClass}`}
                          >
                            {badge}
                          </span>
                          <span className="text-[10.5px] font-black text-white truncate">
                            {rec.regionName} · {rec.targetName}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[9.5px] font-bold text-amber-300 tabular-nums truncate">
                          {rec.metricText}
                        </div>
                        <div className="text-[9px] text-slate-400 truncate">
                          {rec.detailText}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (rec.targetType === 'gym') {
                            onToggleFarmLoopGym?.(rec.targetId);
                          } else {
                            onTravelRoute(rec.targetId);
                          }
                          onClose();
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 text-[10px] font-black shrink-0 whitespace-nowrap active:scale-95"
                      >
                        🚀 前往
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==================== TAB 1: 胜率与配队 ==================== */}
          {activeTab === 'party' && (
            <>
              {targetSelectorBlock}
              {regionLockBanner}
              {pinnedBanner}

              {optimalReport && effectiveTarget && (
                <>
                  {/* Side-by-Side Win Rate Comparison */}
                  <div className="grid grid-cols-2 gap-2">
                    <WinRateCard title="当前队伍胜率" sim={optimalReport.currentSim} />
                    <WinRateCard
                      title="全箱最优队胜率"
                      sim={optimalReport.optimalSim}
                      highlightDelta={optimalDelta}
                      accent
                    />
                  </div>

                  {/* Optimal 6-Pokemon Sprite Strip */}
                  <div className="poke-card rounded-2xl p-2.5">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[10.5px] font-black text-amber-200 flex items-center gap-1">
                        <Zap className="w-3.5 h-3.5 text-amber-300" />
                        <span>最优出战阵容（{optimalReport.optimalPartyUids.length}/6）</span>
                      </span>
                      {optimalReport.isAlreadyOptimal ? (
                        <span className="px-1.5 py-[0.5px] rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[9px] font-black flex items-center gap-0.5">
                          <Check className="w-2.5 h-2.5" strokeWidth={3} />
                          已是最优
                        </span>
                      ) : (
                        <span className="text-[9.5px] font-bold text-slate-400">
                          按胜率模拟自动选出
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-6 gap-1">
                      {Array.from({ length: 6 }).map((_, idx) => {
                        const uid = optimalReport.optimalPartyUids[idx];
                        const mon = uid ? monByUid.get(uid) : undefined;
                        if (!mon) {
                          return (
                            <div
                              key={`opt-empty-${idx}`}
                              className="rounded-xl border border-dashed border-white/12 bg-slate-950/40 flex flex-col items-center justify-center py-2 text-[9px] text-slate-600"
                            >
                              空位
                            </div>
                          );
                        }
                        const held = mon.heldItem ? HELD_ITEMS[mon.heldItem] : null;
                        return (
                          <div
                            key={mon.uid}
                            className="relative rounded-xl border border-white/12 bg-slate-950/65 p-1 flex flex-col items-center min-w-0"
                          >
                            {held && (
                              <span
                                title={held.name}
                                className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-slate-900 border border-amber-400/50 text-[9px] flex items-center justify-center leading-none z-10"
                              >
                                {held.icon}
                              </span>
                            )}
                            <PokemonSprite
                              speciesId={mon.speciesId}
                              megaId={mon.megaId}
                              formId={mon.formId}
                              shiny={Boolean(mon.shiny && !mon.useNormalVisual)}
                              size={40}
                            />
                            <span className="text-[8.5px] font-black text-amber-200 tabular-nums leading-none mt-0.5">
                              Lv.{mon.level}
                            </span>
                            <span className="text-[8px] font-bold text-slate-400 truncate max-w-full mt-0.5">
                              {getMonDisplayName(mon, mon.speciesId)}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Action Buttons */}
                    <div className="mt-2.5">
                      <button
                        type="button"
                        disabled={
                          optimalReport.isAlreadyOptimal ||
                          optimalReport.optimalPartyUids.length === 0
                        }
                        onClick={() => onApplyOptimalParty(optimalReport.optimalPartyUids)}
                        className={`w-full py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 transition ${
                          optimalReport.isAlreadyOptimal ||
                          optimalReport.optimalPartyUids.length === 0
                            ? 'bg-white/6 border border-white/10 text-slate-500 cursor-not-allowed'
                            : 'bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 shadow-[0_4px_14px_rgba(251,191,36,0.3)] active:scale-95'
                        }`}
                      >
                        <span>⚡ 一键换上最优队</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={!effectiveTarget.unlocked}
                      onClick={() => {
                        if (!effectiveTarget.unlocked) return;
                        onChallengeTarget(effectiveTarget);
                        onClose();
                      }}
                      className={`mt-1.5 w-full py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition ${
                        effectiveTarget.unlocked
                          ? 'bg-gradient-to-r from-rose-500 via-orange-500 to-amber-500 text-white shadow-[0_6px_18px_rgba(244,63,94,0.3)] active:scale-[0.985]'
                          : 'bg-white/6 border border-white/12 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <span>
                        {effectiveTarget.unlocked
                          ? '⚔️ 立即挑战'
                          : '🔒 尚未解锁（可提前规划队伍与练宠）'}
                      </span>
                    </button>
                  </div>

                  {/* Diagnoses Callout Box */}
                  <div className="rounded-2xl border border-amber-400/30 bg-amber-500/8 p-2.5">
                    <div className="text-[10.5px] font-black text-amber-200 flex items-center gap-1 mb-1.5">
                      <Lightbulb className="w-3.5 h-3.5 text-amber-300" />
                      <span>💡 诊断建议</span>
                    </div>
                    {optimalReport.diagnoses.length === 0 ? (
                      <div className="text-[10.5px] text-slate-300">
                        当前阵容整体表现均衡，可以直接发起挑战！
                      </div>
                    ) : (
                      <ul className="space-y-1">
                        {optimalReport.diagnoses.map((line, idx) => (
                          <li
                            key={`diag-${idx}`}
                            className="text-[10.5px] text-slate-200 leading-snug flex items-start gap-1.5"
                          >
                            <span className="text-amber-300 shrink-0 mt-[1px]">•</span>
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Quick "Who to train" guidance directly on Tab 1 when win rate < 80% */}
                  {quickTrainRecs &&
                    (quickTrainRecs.trainTop.length > 0 || quickTrainRecs.catchTop.length > 0) && (
                      <div className="rounded-2xl border border-emerald-400/35 bg-emerald-950/25 p-2.5 flex flex-col gap-2">
                        <div className="text-[10.5px] font-black text-emerald-200 flex items-center gap-1">
                          <TrendingUp className="w-3.5 h-3.5 text-emerald-300" />
                          <span>📈 打不过？优先练这几只</span>
                        </div>

                        {quickTrainRecs.trainTop.map((rec) => {
                          const mon = monByUid.get(rec.uid);
                          const isGem = rec.actionKind === 'gem_rank';
                          const chip = isGem
                            ? `💎 R${rec.currentGemRank ?? 0}→R${rec.targetGemRank ?? 1}`
                            : `Lv.${rec.currentLevel}→${rec.targetLevel}`;
                          return (
                            <div
                              key={`qt-${rec.uid}`}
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
                                    {getMonDisplayName(mon, rec.projectedSpeciesId)}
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
                                <div className="mt-0.5 text-[9.5px] text-slate-300 tabular-nums">
                                  {`胜率 ${rec.currentWinRatePct}% → ${rec.projectedWinRatePct}%`}
                                  {rec.winRateGain > 0 ? ` (+${rec.winRateGain}%)` : ''}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => onFocusTrain(rec.uid)}
                                className="px-2 py-1.5 rounded-xl bg-amber-400/20 border border-amber-400/55 text-[9.5px] font-black text-amber-200 shrink-0 active:scale-95"
                              >
                                ⭐ 练它
                              </button>
                            </div>
                          );
                        })}

                        {quickTrainRecs.catchTop[0] && (
                          <div className="rounded-xl border border-sky-400/25 bg-black/35 p-2 flex items-center gap-2">
                            <PokemonSprite speciesId={quickTrainRecs.catchTop[0].speciesId} size={32} />
                            <div className="min-w-0 flex-1">
                              <div className="text-[10.5px] font-black text-sky-200 truncate">
                                {`去抓 ${POKEDEX[quickTrainRecs.catchTop[0].speciesId]?.name ?? quickTrainRecs.catchTop[0].speciesId}（${quickTrainRecs.catchTop[0].bestEffMult >= 4 ? '4×' : '2×'}克制）`}
                              </div>
                              <div className="text-[9.5px] text-slate-400 truncate">
                                {`${quickTrainRecs.catchTop[0].regionName} · ${quickTrainRecs.catchTop[0].routeName}`}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                onTravelRoute(quickTrainRecs.catchTop[0].routeId);
                                onClose();
                              }}
                              className="px-2 py-1.5 rounded-xl bg-sky-500/25 border border-sky-400/55 text-[9.5px] font-black text-sky-100 shrink-0 active:scale-95"
                            >
                              🗺 去抓
                            </button>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => setActiveTab('train')}
                          className="w-full py-2 rounded-xl bg-emerald-500/25 border border-emerald-400/55 text-[10.5px] font-black text-emerald-100 active:scale-[0.98]"
                        >
                          查看完整养成队伍方案（含练满胜率） →
                        </button>
                      </div>
                    )}
                </>
              )}
            </>
          )}

          {/* ==================== TAB 2: 我该练什么 ==================== */}
          {activeTab === 'train' && (
            <>
              {targetSelectorBlock}
              {regionLockBanner}
              {pinnedBanner}

              {effectiveTarget && (
                <>
                  {/* Trained Team Plans Section */}
                  <div className="poke-card rounded-2xl p-2.5">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[11px] font-black text-amber-200 flex items-center gap-1 min-w-0 truncate">
                        <span>🏆 已有精灵养成队伍方案（含练完后胜率）</span>
                      </span>
                    </div>

                    {/* Target Level Toggle Bar */}
                    <div className="mb-2.5 flex items-center gap-1.5">
                      <span className="text-[9.5px] font-bold text-slate-400 shrink-0">
                        演练目标等级
                      </span>
                      <div className="flex-1 grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-slate-950/80 border border-white/10">
                        <button
                          type="button"
                          onClick={() => setTrainMode('cap')}
                          className={`py-1 px-1.5 rounded-lg text-[10px] font-black transition active:scale-95 tabular-nums ${
                            trainMode === 'cap'
                              ? 'bg-emerald-500/25 border border-emerald-400/55 text-emerald-100'
                              : 'text-slate-400 border border-transparent'
                          }`}
                        >
                          当前上限 Lv.{levelCap}
                        </button>
                        <button
                          type="button"
                          onClick={() => setTrainMode('boss')}
                          className={`py-1 px-1.5 rounded-lg text-[10px] font-black transition active:scale-95 tabular-nums ${
                            trainMode === 'boss'
                              ? 'bg-amber-400/25 border border-amber-400/55 text-amber-100'
                              : 'text-slate-400 border border-transparent'
                          }`}
                        >
                          Boss同级 Lv.{effectiveTarget.bossLevel}
                        </button>
                      </div>
                    </div>

                    {trainedPlans.length === 0 ? (
                      <div className="py-4 text-center text-[10.5px] text-slate-400">
                        暂无可用的养成队伍方案
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2">
                        {trainedPlans.map((plan) => {
                          const tone = getWinRateTone(plan.trainedWinRatePct);
                          return (
                            <div
                              key={plan.id}
                              className={`rounded-xl border p-2 bg-slate-950/65 ${tone.border}`}
                            >
                              <div className="min-w-0">
                                <div className="text-[11px] font-black text-white truncate">
                                  {plan.title}
                                </div>
                                <div className="text-[9.5px] text-slate-400 truncate mt-0.5">
                                  {plan.subtitle}
                                </div>
                              </div>

                              <div className="mt-1.5 flex items-center justify-between gap-1.5 flex-wrap rounded-lg bg-slate-900/90 border border-white/10 px-2 py-1 tabular-nums">
                                <span className="text-[10px] font-bold text-slate-300">
                                  当前 {plan.currentWinRatePct}% → 练完后{' '}
                                  <span className={`text-[11.5px] font-black ${tone.text}`}>
                                    {plan.trainedWinRatePct}%
                                  </span>
                                </span>
                                {plan.winRateGain > 0 && (
                                  <span className="px-1.5 py-[0.5px] rounded bg-emerald-400/22 border border-emerald-400/45 text-emerald-200 text-[9px] font-black">
                                    +{plan.winRateGain}%
                                  </span>
                                )}
                              </div>

                              <div className="mt-1.5 text-[9.5px] font-bold text-slate-300 tabular-nums">
                                需升 {plan.totalLevelsToTrain} 级 · 练后存活{' '}
                                {plan.avgSurvivingAfter} 人 · 约 {plan.avgDurationAfterSec} 秒
                              </div>

                              <div className="mt-2 grid grid-cols-6 gap-1">
                                {Array.from({ length: 6 }).map((_, idx) => {
                                  const m = plan.members[idx];
                                  if (!m) {
                                    return (
                                      <div
                                        key={`${plan.id}-empty-${idx}`}
                                        className="rounded-lg border border-dashed border-white/12 bg-slate-950/40 flex items-center justify-center py-2 text-[8.5px] text-slate-600"
                                      >
                                        空位
                                      </div>
                                    );
                                  }
                                  const mon = monByUid.get(m.uid);
                                  const showEff = m.bestEffMult >= 1.9;
                                  const effText = m.bestEffMult >= 3.9 ? '4×' : '2×';
                                  return (
                                    <div
                                      key={`${plan.id}-${m.uid}`}
                                      className="relative rounded-lg border border-white/12 bg-slate-900/75 p-0.5 flex flex-col items-center min-w-0"
                                    >
                                      {showEff && (
                                        <span
                                          className={`absolute -top-1 -right-1 px-1 rounded-full text-[7.5px] font-black border z-10 leading-tight ${
                                            m.bestEffMult >= 3.9
                                              ? 'bg-fuchsia-500/85 border-fuchsia-300/70 text-white'
                                              : 'bg-emerald-500/85 border-emerald-300/70 text-slate-950'
                                          }`}
                                        >
                                          {effText}
                                        </span>
                                      )}
                                      <PokemonSprite
                                        speciesId={m.projectedSpeciesId}
                                        megaId={mon?.megaId}
                                        formId={mon?.formId}
                                        shiny={Boolean(mon?.shiny && !mon?.useNormalVisual)}
                                        size={36}
                                      />
                                      <span className="text-[7.5px] font-black tabular-nums leading-tight text-center mt-0.5 text-amber-200 whitespace-nowrap">
                                        {m.levelsNeeded === 0
                                          ? '已满级'
                                          : `Lv.${m.currentLevel}→${m.targetLevel}`}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>

                              <button
                                type="button"
                                onClick={() => onApplyOptimalParty(plan.partyUids)}
                                className="mt-2 w-full py-1.5 px-2 rounded-lg bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 text-[10.5px] font-black flex items-center justify-center gap-1 active:scale-95 transition"
                              >
                                <span>⚡ 一键换上这套队开练</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Existing Box Potential Top 3 */}
                  <div className="poke-card rounded-2xl p-2.5">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[11px] font-black text-emerald-200 flex items-center gap-1">
                        <TrendingUp className="w-3.5 h-3.5 text-emerald-300" />
                        <span>已有潜力宠推荐（Top 3）</span>
                      </span>
                      <span className="px-1.5 py-[1px] rounded-full bg-fuchsia-500/20 border border-fuchsia-400/40 text-fuchsia-200 text-[9.5px] font-black tabular-nums">
                        🍬 神奇糖果 ×{rareCandies}
                      </span>
                    </div>

                    {trainingRecs.trainTop.length === 0 ? (
                      <div className="py-4 text-center text-[10.5px] text-slate-400">
                        当前宝可梦都已接近上限，或暂无可显著提升胜率的候选
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2">
                        {trainingRecs.trainTop.map((rec) => {
                          const mon = monByUid.get(rec.uid);
                          const projSp = POKEDEX[rec.projectedSpeciesId];
                          const willEvolve = rec.projectedSpeciesId !== rec.speciesId;
                          const effBadge = getEffBadge(rec.bestEffMult);
                          const cannotFeed = rareCandies <= 0 || rec.currentLevel >= rec.targetLevel;
                          const isFocused =
                            state.buddyUid === rec.uid && partySet.has(rec.uid);

                          return (
                            <div
                              key={rec.uid}
                              className="rounded-xl border border-white/10 bg-slate-950/60 p-2"
                            >
                              <div className="flex items-center gap-2">
                                {/* Current -> Evolved Sprite */}
                                <div className="shrink-0 flex items-center gap-0.5 rounded-xl bg-slate-900/80 border border-white/10 px-1 py-0.5">
                                  <PokemonSprite
                                    speciesId={rec.speciesId}
                                    megaId={mon?.megaId}
                                    formId={mon?.formId}
                                    shiny={Boolean(mon?.shiny && !mon?.useNormalVisual)}
                                    size={40}
                                  />
                                  {willEvolve && (
                                    <>
                                      <ArrowRight className="w-3 h-3 text-amber-300 shrink-0" />
                                      <PokemonSprite
                                        speciesId={rec.projectedSpeciesId}
                                        megaId={mon && rec.projectedSpeciesId === mon.speciesId ? mon.megaId : undefined}
                                        formId={mon && rec.projectedSpeciesId === mon.speciesId ? mon.formId : undefined}
                                        shiny={Boolean(mon?.shiny && !mon?.useNormalVisual)}
                                        size={40}
                                      />
                                    </>
                                  )}
                                </div>

                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1 flex-wrap">
                                    <span className="text-[11.5px] font-black text-white truncate">
                                      {getMonDisplayName(mon, rec.speciesId)}
                                      {willEvolve && projSp ? ` → ${projSp.name}` : ''}
                                    </span>
                                    {effBadge && (
                                      <span
                                        className={`px-1.5 py-[0.5px] rounded border text-[8.5px] font-black shrink-0 ${effBadge.className}`}
                                      >
                                        {effBadge.text}
                                      </span>
                                    )}
                                  </div>

                                  <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-bold tabular-nums flex-wrap">
                                    {rec.actionKind === 'gem_rank' ? (
                                      <span className="px-1.5 py-[0.5px] rounded bg-purple-500/25 border border-purple-400/50 text-purple-200 text-[9px] font-black">
                                        {`💎 宝石升阶 R${rec.currentGemRank ?? 0} → R${rec.targetGemRank ?? 1}`}
                                      </span>
                                    ) : (
                                      <span className="text-sky-300">
                                        Lv.{rec.currentLevel} → Lv.{rec.targetLevel}
                                      </span>
                                    )}
                                    <span className="text-slate-500">|</span>
                                    <span className="text-slate-200">
                                      胜率 {rec.currentWinRatePct}% →{' '}
                                      <span className="text-emerald-300 font-black">
                                        {rec.projectedWinRatePct}%
                                      </span>
                                    </span>
                                    <span className="px-1 rounded bg-emerald-500/20 text-emerald-200 text-[9px] font-black">
                                      {rec.winRateGain >= 0 ? '+' : ''}
                                      {rec.winRateGain}%
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <p className="mt-1.5 text-[10px] text-slate-300 leading-snug">
                                {rec.reason}
                              </p>

                              <div className="mt-2 grid grid-cols-2 gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onFocusTrain(rec.uid)}
                                  className={`py-1.5 px-2 rounded-lg text-[10.5px] font-black flex items-center justify-center gap-1 transition active:scale-95 ${
                                    isFocused
                                      ? 'bg-amber-400/22 border border-amber-400/50 text-amber-200'
                                      : 'bg-white/8 border border-white/15 text-slate-100 hover:bg-white/12'
                                  }`}
                                >
                                  <Star className="w-3 h-3 shrink-0" />
                                  <span>{isFocused ? '已入队设搭档' : '入队设搭档'}</span>
                                </button>

                                {rec.actionKind === 'gem_rank' ? (
                                  <div className="py-1.5 px-2 rounded-lg text-[9.5px] font-black flex items-center justify-center bg-purple-500/18 border border-purple-400/35 text-purple-200 text-center">
                                    前往队伍 → 宝石升阶
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={cannotFeed}
                                    onClick={() => onFeedRareCandy(rec.uid)}
                                    className={`py-1.5 px-2 rounded-lg text-[10.5px] font-black flex items-center justify-center gap-1 transition ${
                                      cannotFeed
                                        ? 'bg-white/5 border border-white/10 text-slate-500 cursor-not-allowed'
                                        : 'bg-gradient-to-r from-fuchsia-500/80 to-pink-500/80 border border-fuchsia-300/40 text-white active:scale-95'
                                    }`}
                                  >
                                    <span>🍬 喂糖+1级</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Missing Counter? Go Catch Top 2 */}
                  <div className="poke-card rounded-2xl p-2.5">
                    <div className="text-[11px] font-black text-sky-200 flex items-center gap-1 mb-2">
                      <MapPin className="w-3.5 h-3.5 text-sky-300" />
                      <span>缺克制？去哪抓（Top 2）</span>
                    </div>

                    {trainingRecs.catchTop.length === 0 ? (
                      <div className="py-3 text-center text-[10.5px] text-slate-400">
                        你已拥有充足的克制属性宝可梦，优先升级已有主力即可！
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2">
                        {trainingRecs.catchTop.map((c, idx) => {
                          const sp = POKEDEX[c.speciesId];
                          const effBadge = getEffBadge(c.bestEffMult);
                          return (
                            <div
                              key={`${c.routeId}-${c.speciesId}-${idx}`}
                              className="rounded-xl border border-white/10 bg-slate-950/60 p-2 flex items-center gap-2"
                            >
                              <div className="shrink-0 rounded-xl bg-slate-900/80 border border-white/10 p-1">
                                <PokemonSprite speciesId={c.speciesId} size={42} />
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1 flex-wrap">
                                  <span className="text-[11.5px] font-black text-white truncate">
                                    {sp?.name ?? `#${c.speciesId}`}
                                  </span>
                                  {effBadge && (
                                    <span
                                      className={`px-1.5 py-[0.5px] rounded border text-[8.5px] font-black shrink-0 ${effBadge.className}`}
                                    >
                                      {effBadge.text}
                                    </span>
                                  )}
                                </div>
                                <div className="mt-0.5 text-[10px] font-bold text-sky-300 truncate">
                                  {c.regionName} · {c.routeName}
                                </div>
                                <p className="mt-0.5 text-[9.5px] text-slate-400 leading-snug">
                                  {c.reason}
                                </p>
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  onTravelRoute(c.routeId);
                                  onClose();
                                }}
                                className="shrink-0 px-2.5 py-2 rounded-xl bg-sky-500/24 border border-sky-400/50 text-sky-100 text-[10px] font-black active:scale-95 transition"
                              >
                                🗺 一键前往
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </>
          )}

          {/* ==================== TAB 3: 路线雷达 ==================== */}
          {activeTab === 'radar' && farmingRadar && (
            <>
              {/* Weather-Exclusive Missing Alerts */}
              {weatherAlerts.length > 0 && (
                <div className="rounded-2xl border border-amber-400/45 bg-gradient-to-br from-amber-500/14 via-orange-500/8 to-slate-950/60 p-2.5">
                  <div className="text-[11px] font-black text-amber-200 flex items-center gap-1 mb-2">
                    <Zap className="w-3.5 h-3.5 text-amber-300" />
                    <span>⚡ 当前天气限定未收录警报</span>
                    <span className="ml-auto px-1.5 py-[0.5px] rounded-full bg-amber-400 text-slate-950 text-[9px] font-black tabular-nums">
                      {weatherAlerts.length} 处
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    {weatherAlerts.map((alert) => (
                      <div
                        key={`wa-${alert.routeId}`}
                        className="rounded-xl border border-amber-400/25 bg-slate-950/65 p-2 flex items-center gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="px-1.5 py-[0.5px] rounded-md bg-amber-400/20 border border-amber-400/40 text-amber-200 text-[9px] font-black shrink-0">
                              {alert.weatherIcon} {alert.weatherName}
                            </span>
                            <span className="text-[10.5px] font-black text-white truncate">
                              {alert.regionName} · {alert.routeName}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-1 overflow-x-auto poke-scroll">
                            {alert.missingSpeciesIds.slice(0, 6).map((id) => (
                              <div
                                key={`wa-sp-${alert.routeId}-${id}`}
                                title={POKEDEX[id]?.name ?? `#${id}`}
                                className="shrink-0 rounded-lg bg-slate-900/90 border border-amber-400/35 p-0.5"
                              >
                                <PokemonSprite speciesId={id} size={30} />
                              </div>
                            ))}
                            {alert.missingSpeciesIds.length > 6 && (
                              <span className="text-[9.5px] font-black text-amber-200 shrink-0 pl-0.5 tabular-nums">
                                +{alert.missingSpeciesIds.length - 6}
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            onTravelRoute(alert.routeId);
                            onClose();
                          }}
                          className="shrink-0 px-2.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 text-[10px] font-black active:scale-95 transition"
                        >
                          前往
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Best Coin & EXP Farming Routes */}
              <div className="grid grid-cols-2 gap-2">
                {/* Best Coin Route */}
                <div className="poke-card rounded-2xl p-2.5 flex flex-col">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-black text-amber-200 flex items-center gap-1">
                      <Coins className="w-3 h-3 text-amber-300" />
                      <span>最佳刷钱路线</span>
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] font-black text-white truncate">
                    {farmingRadar.bestCoinRoute.regionName} · {farmingRadar.bestCoinRoute.routeName}
                  </div>
                  <div className="mt-1 text-base font-black text-amber-300 tabular-nums leading-tight">
                    {formatHourlyRate(farmingRadar.bestCoinRoute.coinsPerHour)}
                  </div>
                  <div className="mt-1">
                    {farmingRadar.currentRoute.routeId === farmingRadar.bestCoinRoute.routeId ? (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-[0.5px] rounded-full bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 text-[9px] font-black">
                        当前最优 ✓
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-1.5 py-[0.5px] rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-200 text-[9px] font-black tabular-nums">
                        +{farmingRadar.coinGainPct}% 收益
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={
                      farmingRadar.currentRoute.routeId === farmingRadar.bestCoinRoute.routeId
                    }
                    onClick={() => {
                      onTravelRoute(farmingRadar.bestCoinRoute.routeId);
                      onClose();
                    }}
                    className={`mt-2 w-full py-1.5 rounded-xl text-[10px] font-black transition ${
                      farmingRadar.currentRoute.routeId === farmingRadar.bestCoinRoute.routeId
                        ? 'bg-white/6 border border-white/10 text-slate-500 cursor-not-allowed'
                        : 'bg-amber-400/22 border border-amber-400/50 text-amber-100 active:scale-95'
                    }`}
                  >
                    传送挂机
                  </button>
                </div>

                {/* Best EXP Route */}
                <div className="poke-card rounded-2xl p-2.5 flex flex-col">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-black text-sky-200 flex items-center gap-1">
                      <Star className="w-3 h-3 text-sky-300" />
                      <span>最佳刷级路线</span>
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] font-black text-white truncate">
                    {farmingRadar.bestExpRoute.regionName} · {farmingRadar.bestExpRoute.routeName}
                  </div>
                  <div className="mt-1 text-base font-black text-sky-300 tabular-nums leading-tight">
                    {formatHourlyRate(farmingRadar.bestExpRoute.expPerHour)}
                  </div>
                  <div className="mt-1">
                    {farmingRadar.currentRoute.routeId === farmingRadar.bestExpRoute.routeId ? (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-[0.5px] rounded-full bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 text-[9px] font-black">
                        当前最优 ✓
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-1.5 py-[0.5px] rounded-full bg-sky-400/20 border border-sky-400/40 text-sky-200 text-[9px] font-black tabular-nums">
                        +{farmingRadar.expGainPct}% 经验
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={
                      farmingRadar.currentRoute.routeId === farmingRadar.bestExpRoute.routeId
                    }
                    onClick={() => {
                      onTravelRoute(farmingRadar.bestExpRoute.routeId);
                      onClose();
                    }}
                    className={`mt-2 w-full py-1.5 rounded-xl text-[10px] font-black transition ${
                      farmingRadar.currentRoute.routeId === farmingRadar.bestExpRoute.routeId
                        ? 'bg-white/6 border border-white/10 text-slate-500 cursor-not-allowed'
                        : 'bg-sky-500/22 border border-sky-400/50 text-sky-100 active:scale-95'
                    }`}
                  >
                    传送挂机
                  </button>
                </div>
              </div>

              <div className="px-2 text-[9.5px] text-slate-400 flex items-center justify-between gap-2 tabular-nums">
                <span className="truncate flex items-center gap-1">
                  <Compass className="w-3 h-3 shrink-0 text-slate-500" />
                  当前：{farmingRadar.currentRoute.regionName} · {farmingRadar.currentRoute.routeName}
                </span>
                <span className="shrink-0">
                  Lv.{farmingRadar.currentRoute.avgLevel}
                </span>
              </div>

              {/* Best Missing Dex Routes Top 4 */}
              <div className="poke-card rounded-2xl p-2.5">
                <div className="text-[11px] font-black text-purple-200 flex items-center gap-1 mb-2">
                  <BookOpen className="w-3.5 h-3.5 text-purple-300" />
                  <span>📖 缺图鉴最肥路线 Top 4</span>
                </div>

                {missingDexRoutes.length === 0 ? (
                  <div className="py-5 text-center text-[11px] font-bold text-emerald-300">
                    🎉 当前所有已解锁路线的图鉴均已收录完毕！
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {missingDexRoutes.map((item) => {
                      const weatherSet = new Set(item.weatherMissingIds);
                      return (
                        <div
                          key={item.routeId}
                          className="rounded-xl border border-white/10 bg-slate-950/60 p-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[11px] font-black text-white truncate">
                                  {item.regionName} · {item.routeName}
                                </span>
                                <span className="px-1.5 py-[0.5px] rounded-md bg-white/8 border border-white/10 text-[9px] font-bold text-slate-200 shrink-0">
                                  {item.currentWeatherIcon} {item.currentWeatherName}
                                </span>
                              </div>
                              <div className="mt-0.5 flex items-center gap-1.5 text-[9.5px] font-bold">
                                <span className="text-purple-300 tabular-nums">
                                  缺 {item.totalMissing} 只未收录
                                </span>
                                {item.weatherMissingIds.length > 0 && (
                                  <span className="px-1 rounded bg-amber-400/20 border border-amber-400/40 text-amber-200 text-[8.5px] font-black tabular-nums">
                                    含天气限定 {item.weatherMissingIds.length}
                                  </span>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                onTravelRoute(item.routeId);
                                onClose();
                              }}
                              className="shrink-0 px-2.5 py-1.5 rounded-xl bg-purple-500/24 border border-purple-400/50 text-purple-100 text-[10px] font-black active:scale-95 transition"
                            >
                              前往补图鉴
                            </button>
                          </div>

                          <div className="mt-1.5 flex items-center gap-1 overflow-x-auto poke-scroll pb-0.5">
                            {item.missingSpeciesIds.slice(0, 6).map((id) => {
                              const isWeatherMon = weatherSet.has(id);
                              return (
                                <div
                                  key={`${item.routeId}-miss-${id}`}
                                  title={`${POKEDEX[id]?.name ?? `#${id}`}${isWeatherMon ? '（天气限定）' : ''}`}
                                  className={`shrink-0 rounded-lg p-0.5 border ${
                                    isWeatherMon
                                      ? 'bg-amber-500/12 border-amber-400/50'
                                      : 'bg-slate-900/85 border-white/10'
                                  }`}
                                >
                                  <PokemonSprite speciesId={id} size={32} />
                                </div>
                              );
                            })}
                            {item.missingSpeciesIds.length > 6 && (
                              <span className="px-1.5 text-[9.5px] font-black text-slate-400 tabular-nums shrink-0">
                                +{item.missingSpeciesIds.length - 6}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
