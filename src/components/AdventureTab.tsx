import { Award, BookOpen, Check, FastForward, Gift, Globe, MapPin, Shield, Sparkles, Swords, X, Zap } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildTrainingRecommendations,
  listAdvisorTargets,
  simulateMatchupWinRate,
} from '../engine/advisor';
import { getPokemonAbility, STATUS_META } from '../data/abilities';
import { CELEBRITIES, CELEBRITY_MAP } from '../data/celebrities';
import { ELITE_CHALLENGES } from '../data/eliteTiers';
import { BERRIES, BERRY_ORDER, WEATHER_META } from '../data/items';
import { POKEDEX, POKEDEX_LIST } from '../data/pokedex';
import { LEGENDARY_RAIDS } from '../data/raids';
import { REGION_MAP, ROUTE_MAP } from '../data/regions';
import { TYPE_META } from '../data/types';
import { getActionableEvolutionUids, getClaimableLeagueShinyEggRegions } from '../engine/actions';
import { estimateFarmingRates, getShinyDexBonus } from '../engine/candyFactory';
import {
  getCelebrityActivePortrait,
} from '../engine/celebrities';
import { getTodayDateKey } from '../engine/missions';
import { getMoonPhaseState } from '../engine/moonCycle';
import {
  getActiveRoamingEncounter,
  getBuddyKoThreshold,
  getTimeOfDayState,
  SPIRITOMB_SOULS_TARGET,
  ZYGARDE_CELLS_TARGET,
} from '../engine/worldEvents';
import {
  getActiveBerryLabel,
  getHuntingChainBonus,
  getPartyPokemon,
  RAID_MASTER_GAUGE_MAX,
} from '../engine/simulation';
import {
  computeCaptureChancePct,
  computePokemonStats,
  computeShinyChance,
  expForLevel,
  getCurrentLevelCap,
  getNextUndefeatedGym,
  getRegionBadges,
  getRouteMasteryBonus,
  RAID_TIER_CONFIG,
} from '../engine/stats';
import type { BerryId, FarmLoopRaid, GameState, RegionId } from '../types/game';
import { BattleFxCanvas } from './BattleFxCanvas';
import { BattleStageBackdrop } from './BattleStageBackdrop';
import { PokeballIcon, PokemonSprite } from './PokemonSprite';

interface AdventureTabProps {
  state: GameState;
  claimableMissionsCount?: number;
  onOpenMissions?: () => void;
  onOpenAdvisor?: () => void;
  onOpenAdvisorTrain?: () => void;
  onOpenPlanner?: () => void;
  onClaimLeagueShinyEgg?: (regionId: RegionId) => void;
  onStartRoaming?: () => void;
  onClaimZygarde?: () => void;
  onClaimSpiritomb?: () => void;
  onOpenWonderTrade?: () => void;
  onOpenMegaStudio?: () => void;
  onOpenTeamEvolve?: () => void;
  onBuyBerry?: (berryId: BerryId, qty: number) => void;
  onChallengeGym: (gymId: string) => void;
  onAutoCounterTeam: (gymId?: string) => void;
  onActivateBerry: (berryId: BerryId, qty?: number) => void;
  onBuyAndActivateBerry?: (berryId: BerryId) => void;
  onToggleAutoRefillBerry?: () => void;
  onToggleAutoBuyBerry?: () => void;
  canClaimJirachiWish?: boolean;
  onClaimJirachiWish?: () => void;
  onToggleSpeed: () => void;
  onOpenMap: () => void;
  onOpenRaids: () => void;
  onTravelRoute?: (routeId: string) => void;
  onDismissVictoryPhase?: () => void;
  onSetHuntingTarget?: (speciesId: number | null) => void;
  onResetTelemetry?: () => void;
  onToggleAutoDexCruise?: () => void;
  onToggleFarmLoopGym?: (gymId: string | null) => void;
  onSetFarmLoopRaid?: (loop: FarmLoopRaid | null) => void;
  onSwitchLegendaryRaidTier?: (raidId: string, tier: number) => void;
  onToggleAutoClimbRaid?: () => void;
  onOpenLastOfflineReport?: () => void;
  onOpenBatterySaver?: () => void;
  onOpenEndgameTarget?: (target: 'legendary' | 'elite' | 'world_boss' | 'tower' | 'dex' | 'team') => void;
  onTapBattleAssist?: () => void;
}

const LOG_COLOR: Record<string, string> = {
  shiny: 'text-amber-300 font-bold',
  gym: 'text-emerald-300 font-bold',
  raid: 'text-purple-300 font-bold',
  evolve: 'text-sky-300 font-semibold',
  catch: 'text-slate-200',
  battle: 'text-rose-300',
  system: 'text-slate-400',
};

function formatCompactRate(n: number): string {
  return n >= 10_000 ? `${(n / 10_000).toFixed(1)}万` : n.toLocaleString();
}

export function AdventureTab({
  state,
  claimableMissionsCount = 0,
  onOpenMissions,
  onOpenAdvisor,
  onOpenAdvisorTrain,
  onOpenPlanner,
  onClaimLeagueShinyEgg,
  onStartRoaming,
  onClaimZygarde,
  onClaimSpiritomb,
  onOpenWonderTrade,
  onOpenMegaStudio,
  onOpenTeamEvolve,
  onBuyBerry,
  onChallengeGym,
  onAutoCounterTeam,
  onActivateBerry,
  onBuyAndActivateBerry,
  onToggleAutoRefillBerry,
  onToggleAutoBuyBerry,
  canClaimJirachiWish,
  onClaimJirachiWish,
  onToggleSpeed,
  onOpenMap,
  onOpenRaids,
  onTravelRoute,
  onDismissVictoryPhase,
  onSetHuntingTarget,
  onResetTelemetry,
  onToggleAutoDexCruise,
  onToggleFarmLoopGym,
  onSetFarmLoopRaid,
  onSwitchLegendaryRaidTier,
  onToggleAutoClimbRaid,
  onOpenLastOfflineReport,
  onOpenBatterySaver,
  onOpenEndgameTarget,
  onTapBattleAssist,
}: AdventureTabProps) {
  const [berryGuideOpen, setBerryGuideOpen] = useState(false);
  const [huntPickerOpen, setHuntPickerOpen] = useState(false);
  const [telemetryOpen, setTelemetryOpen] = useState(false);
  const [routePickerOpen, setRoutePickerOpen] = useState(false);
  const [logsExpanded, setLogsExpanded] = useState(false);
  const [bossHistoryOpen, setBossHistoryOpen] = useState(false);
  const [failedLeaderSrc, setFailedLeaderSrc] = useState<string | null>(null);
  const [tapPulse, setTapPulse] = useState(false);
  const lastTapAssistRef = useRef(0);
  const tapPulseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (tapPulseTimerRef.current !== null) {
        window.clearTimeout(tapPulseTimerRef.current);
      }
    };
  }, []);

  const handleTapAssist = () => {
    if (!onTapBattleAssist || !battle || battle.capturePhase) return;
    const ts = Date.now();
    if (ts - lastTapAssistRef.current < 220) return;
    lastTapAssistRef.current = ts;
    onTapBattleAssist();
    setTapPulse(true);
    if (tapPulseTimerRef.current !== null) {
      window.clearTimeout(tapPulseTimerRef.current);
    }
    tapPulseTimerRef.current = window.setTimeout(() => setTapPulse(false), 180);
  };
  const battle = state.battle;
  const party = getPartyPokemon(state);
  const activeSlot = Math.min(battle?.activeSlot ?? 0, Math.max(0, party.length - 1));
  const activeMon = party[activeSlot] ?? party[0];
  const eliteTier = state.elite?.highestTierCleared ?? 0;
  const shinyAura = getShinyDexBonus(state);
  const activeStats = activeMon
    ? computePokemonStats(activeMon, eliteTier, shinyAura.statMult)
    : null;
  const enemy = battle ? battle.enemyQueue[battle.enemyIndex] : null;

  const route = ROUTE_MAP[state.activeRouteId] ?? ROUTE_MAP.kanto_r1;
  const routeMastery = getRouteMasteryBonus(state);
  const isRouteMastered = routeMastery.masteredRouteIds.includes(route.id);
  const region = REGION_MAP[state.activeRegionId];
  const regionBadges = getRegionBadges(state, state.activeRegionId);
  const unlockedRegionRoutes = region.routes.filter((r) => regionBadges >= r.requiredBadges);
  const weather = state.weatherByRegion[state.activeRegionId] ?? 'clear';
  const weatherMeta = WEATHER_META[weather];
  const weatherMinLeft = Math.max(1, Math.ceil((state.weatherTimerMs ?? 1_800_000) / 60_000));
  const levelCap = getCurrentLevelCap(state);
  const nextGym = getNextUndefeatedGym(state);
  const nextGymPartyKey = party
    .map(
      (m) =>
        `${m.uid}:${m.speciesId}:${m.level}:${m.gemRank ?? 0}:${(m.tastePoints ?? []).join(',')}:${m.megaId ?? ''}:${m.formId ?? ''}:${m.shiny ? 1 : 0}`
    )
    .join('|');
  const nextGymWeather = nextGym ? (state.weatherByRegion[nextGym.regionId] ?? 'clear') : 'clear';
  const nextGymSimKey = nextGym
    ? `${nextGym.id}::${nextGymPartyKey}::e${eliteTier}::s${shinyAura.statMult}::w${nextGymWeather}`
    : '';
  const latestStateRef = useRef(state);
  latestStateRef.current = state;
  const nextGymSimMemo = useMemo<{ winRate: number; coachText: string | null } | null>(() => {
    if (!nextGymSimKey) return null;
    const curState = latestStateRef.current;
    const curGym = getNextUndefeatedGym(curState);
    if (!curGym) return null;
    const curParty = getPartyPokemon(curState);
    if (curParty.length === 0) return { winRate: 0, coachText: '当前队伍为空，先编入宝可梦再挑战' };
    const target = listAdvisorTargets(curState).find((t) => t.id === `gym:${curGym.id}`);
    if (!target) return null;
    const winRate = simulateMatchupWinRate(curState, curParty, target, 12).winRatePct;
    if (winRate >= 80) return { winRate, coachText: null };

    const recs = buildTrainingRecommendations(curState, target);
    if (recs.trainTop.length > 0) {
      const top = recs.trainTop.slice(0, 2).map((r) => {
        const name = POKEDEX[r.projectedSpeciesId]?.name ?? POKEDEX[r.speciesId]?.name ?? `#${r.speciesId}`;
        const act =
          r.actionKind === 'gem_rank'
            ? `R${r.currentGemRank ?? 0}→R${r.targetGemRank ?? 1}`
            : `Lv.${r.currentLevel}→${r.targetLevel}`;
        const gain = r.projectedWinRatePct > winRate ? `, →${r.projectedWinRatePct}%` : '';
        return `${name}(${act}${gain})`;
      });
      return { winRate, coachText: `优先练：${top.join(' · ')}` };
    }
    if (recs.catchTop.length > 0) {
      const c = recs.catchTop[0];
      return {
        winRate,
        coachText: `推荐去「${c.routeName}」抓 ${POKEDEX[c.speciesId]?.name ?? c.speciesId} 克制`,
      };
    }
    return { winRate, coachText: null };
  }, [nextGymSimKey]);
  const nextGymWinRate = nextGymSimMemo?.winRate ?? null;
  const nextGymCoachText = nextGymSimMemo?.coachText ?? null;
  const berryLabel = getActiveBerryLabel(state);
  const moon = getMoonPhaseState();
  const shinyPct = (computeShinyChance(state, state.activeRegionId) * moon.shinyMult * 100).toFixed(2);
  const farmRates = estimateFarmingRates(state);
  const readyEvoCount = getActionableEvolutionUids(state).size;
  const enemyAbility = enemy
    ? getPokemonAbility(enemy.speciesId, enemy.types, enemy.megaId, enemy.formId)
    : null;
  const playerAbility =
    activeMon && activeStats
      ? getPokemonAbility(activeMon.speciesId, activeStats.types, activeMon.megaId, activeMon.formId)
      : null;
  const enemyStatus = battle?.enemyStatus ?? null;
  const playerStatus = battle?.playerStatus ?? null;

  const playerHp = battle?.partyHp[activeSlot] ?? activeStats?.maxHp ?? 100;
  const playerMaxHp = battle?.partyMaxHp[activeSlot] ?? activeStats?.maxHp ?? 100;
  const enemyHpPct = enemy ? Math.max(0, Math.min(100, (enemy.hp / Math.max(1, enemy.maxHp)) * 100)) : 0;
  const playerHpPct = Math.max(0, Math.min(100, (playerHp / Math.max(1, playerMaxHp)) * 100));
  const expPct =
    activeMon && activeMon.level < levelCap
      ? Math.min(100, Math.round((activeMon.exp / expForLevel(activeMon.level, activeMon.gemRank ?? 0)) * 100))
      : 100;

  const isEnemyUncaught = enemy ? !state.pokedex[enemy.speciesId]?.caught : false;
  const estCatchPct = enemy
    ? computeCaptureChancePct(state, enemy.speciesId, 'poke', {
        isRaid: battle?.kind === 'raid_legendary',
        weather,
        shiny: enemy.shiny,
      })
    : 0;

  const now = Date.now();
  const playerAttacking = Boolean(battle?.lastPlayerHitAt && now - battle.lastPlayerHitAt < 340);
  const enemyAttacking = Boolean(battle?.lastEnemyHitAt && now - battle.lastEnemyHitAt < 340);
  const arenaRef = useRef<HTMLElement | null>(null);
  const enemyAnchorRef = useRef<HTMLDivElement | null>(null);
  const playerAnchorRef = useRef<HTMLDivElement | null>(null);

  const hunting = state.hunting;
  const huntSpeciesId = hunting?.speciesId ?? null;
  const huntChain = hunting?.chain ?? 0;
  const huntBonus = getHuntingChainBonus(huntChain);
  const huntName = huntSpeciesId !== null ? POKEDEX[huntSpeciesId]?.name ?? `#${huntSpeciesId}` : null;
  const routeWeatherSpawns = route.weatherSpawns?.[weather] ?? [];
  const huntCandidates = Array.from(
    new Set([...route.spawns, ...route.rareSpawns, ...routeWeatherSpawns])
  );

  const telemetry = state.telemetry;
  const tBattlesWon = telemetry?.battlesWon ?? 0;
  const tCatches = telemetry?.catches ?? 0;
  const tShinies = telemetry?.shinies ?? 0;
  const tCoinsEarned = telemetry?.coinsEarned ?? 0;
  const tExpEarned = telemetry?.expEarned ?? 0;
  const tElapsedMin = telemetry
    ? Math.max(0.1, (now - telemetry.startedAt) / 60_000)
    : 0;
  const tDamageMap = telemetry?.damageByUid ?? {};
  const tTotalDamage = party.reduce((sum, m) => sum + (tDamageMap[m.uid] ?? 0), 0);
  const tDpsRows = party
    .map((m) => {
      const dmg = tDamageMap[m.uid] ?? 0;
      const pct = tTotalDamage > 0 ? Math.round((dmg / tTotalDamage) * 100) : 0;
      const st = computePokemonStats(m, eliteTier, shinyAura.statMult);
      return { mon: m, name: st.name, dmg, pct };
    })
    .sort((a, b) => b.dmg - a.dmg);
  const recentCatches = (telemetry?.recentCatches ?? []).slice(0, 12);
  const raidGauge = state.raidMasterGauge ?? 0;
  const raidGaugeFull = raidGauge >= RAID_MASTER_GAUGE_MAX;

  const gymLeaderMatches =
    (battle?.kind === 'gym' || battle?.kind === 'league') && battle.gymId
      ? CELEBRITIES.filter((c) => c.gymId === battle.gymId)
      : [];
  const gymLeaderCeleb =
    gymLeaderMatches.length > 0
      ? gymLeaderMatches.find((c) => battle?.title.includes(c.name)) ?? gymLeaderMatches[0]
      : undefined;
  const gymLeaderPortrait = gymLeaderCeleb
    ? getCelebrityActivePortrait(state, gymLeaderCeleb.id) ?? gymLeaderCeleb.portraitFile
    : undefined;
  const isLoopingThisGym = Boolean(battle?.gymId && state.farmLoopGymId === battle.gymId);

  const claimableEggRegions = getClaimableLeagueShinyEggRegions(state);
  const tod = getTimeOfDayState();
  const roaming = getActiveRoamingEncounter(state);
  const buddyKoCur =
    activeMon && state.buddyUid === activeMon.uid && state.buddyKoUid === activeMon.uid
      ? (state.buddyKoCount ?? 0)
      : 0;
  const buddyKoGoal =
    activeMon && state.buddyUid === activeMon.uid
      ? getBuddyKoThreshold(activeMon.speciesId, activeMon.level)
      : 0;
  const zygCells = state.zygardeCells ?? 0;
  const sptSouls = state.spiritombSouls ?? 0;
  const activeAssist = state.celebrities?.activeAssist;
  const activeAssistCeleb =
    activeAssist && activeAssist.remainingBattles > 0
      ? CELEBRITY_MAP[activeAssist.celebrityId]
      : undefined;

  const evCleared = LEGENDARY_RAIDS.filter((r) => (state.raidTierCleared?.[r.id] ?? -1) >= 5).length;
  const todayKey = getTodayDateKey();
  const wbToday = state.worldBoss?.dateKey === todayKey ? state.worldBoss : null;
  const worldBossStatus = wbToday
    ? wbToday.caughtToday
      ? '今日已收服'
      : wbToday.shieldBroken
        ? '破盾可抓!'
        : `剩余${Math.max(0, 3 - wbToday.attacksUsedToday)}队`
    : '剩余3队';
  const towerBestFloor = state.battleTower.bestFloor;
  const towerWeeklyBest = state.battleTower.weeklyBestFloor ?? 0;
  const dexEntries = Object.values(state.pokedex);
  const totalDexCount = dexEntries.filter((e) => e.caught).length;
  const shinyDexCount = dexEntries.filter((e) => e.shinyCaught).length;
  const supremeCount = state.collection.filter((m) => (m.supremeRank ?? 0) > 0).length;

  return (
    <div className="flex flex-col gap-1.5 p-2.5 pb-3">
      {/* 1. Location + Weather + Speed Strip */}
      <section className="poke-card rounded-2xl p-2.5">
        <div className="flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (onTravelRoute) {
                setRoutePickerOpen((v) => !v);
              } else {
                onOpenMap();
              }
            }}
            className="min-w-0 flex-1 flex items-center gap-1 text-xs font-extrabold text-slate-100 text-left active:scale-[0.99]"
          >
            <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: region.accent }} />
            <span className="truncate">
              {region.name} · {route.name}
            </span>
            {onTravelRoute && (
              <span className="text-[10px] text-slate-400 shrink-0 leading-none">
                {routePickerOpen ? '▴' : '▾'}
              </span>
            )}
            {isRouteMastered && (
              <span className="px-1.5 py-[0.5px] rounded-full bg-amber-400/22 border border-amber-300/70 text-[8.5px] font-black text-amber-200 shrink-0 whitespace-nowrap">
                ⭐制霸
              </span>
            )}
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleSpeed}
              className={`px-2 py-1 rounded-xl border text-[10px] font-black flex items-center gap-0.5 active:scale-95 ${
                state.gameSpeed === 2
                  ? 'bg-amber-400/22 border-amber-400/60 text-amber-200'
                  : 'bg-white/5 border-white/10 text-slate-300'
              }`}
            >
              <FastForward className="w-3 h-3" />
              {state.gameSpeed}x
            </button>
            <button
              type="button"
              onClick={onOpenRaids}
              className="px-2 py-1 rounded-xl bg-purple-500/20 border border-purple-400/50 text-[10px] font-black text-purple-200 active:scale-95"
            >
              🔥传说战
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenMap}
          className="mt-1 w-full flex items-center justify-between gap-1.5 flex-wrap text-[10px] text-slate-400 tabular-nums text-left"
        >
          <span style={{ color: weatherMeta.color }} className="font-bold">
            {weatherMeta.icon} {weatherMeta.name}·剩{weatherMinLeft}分
          </span>
          <span
            title={moon.bonusText}
            className={`px-1 py-[0.5px] rounded border font-bold ${
              moon.shinyMult > 1
                ? 'bg-amber-400/20 border-amber-400/50 text-amber-200'
                : 'bg-white/5 border-white/10 text-slate-300'
            }`}
          >
            {moon.icon} {moon.phaseName}{moon.shinyMult > 1 ? '·✨×1.5' : ''}
          </span>
          <span
            className={`px-1 py-[0.5px] rounded border font-bold ${
              tod.nightBoostActive
                ? 'bg-indigo-500/25 border-indigo-400/55 text-indigo-100'
                : 'bg-white/5 border-white/10 text-slate-300'
            }`}
          >
            {tod.icon} {tod.label}{tod.nightBoostActive ? '·幽灵恶+10%' : ''}
          </span>
          <span>野怪 Lv.{route.minLevel}~{route.maxLevel}</span>
          <span className="text-amber-300">✨{shinyPct}%</span>
        </button>

        {routePickerOpen && onTravelRoute && (
          <div className="mt-2 pt-2 border-t border-white/10 flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2 text-[9.5px]">
              <span className="font-black text-slate-200">
                {`🗺 ${region.name} 已解锁路线（${unlockedRegionRoutes.length}/${region.routes.length}）`}
              </span>
              <button
                type="button"
                onClick={() => {
                  setRoutePickerOpen(false);
                  onOpenMap();
                }}
                className="px-1.5 py-0.5 rounded-md bg-white/8 border border-white/12 text-[9px] font-bold text-sky-200 active:scale-95"
              >
                切换地区 →
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1 max-h-44 overflow-y-auto poke-scroll">
              {unlockedRegionRoutes.map((r) => {
                const isActive = r.id === state.activeRouteId;
                const rWeatherSpawns = r.weatherSpawns?.[weather] ?? [];
                const uniqueSpecies = Array.from(
                  new Set([...r.spawns, ...r.rareSpawns, ...rWeatherSpawns])
                );
                const uncaughtCount = uniqueSpecies.filter(
                  (sid) => !state.pokedex[sid]?.caught
                ).length;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      onTravelRoute(r.id);
                      setRoutePickerOpen(false);
                    }}
                    className={`px-2 py-1.5 rounded-xl border text-left flex flex-col gap-0.5 transition active:scale-[0.98] ${
                      isActive
                        ? 'bg-amber-400/20 border-amber-300/75 text-amber-100'
                        : 'bg-black/35 border-white/10 text-slate-200 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-extrabold truncate">{r.name}</span>
                      {uncaughtCount > 0 && (
                        <span className="px-1 py-[0.5px] rounded bg-sky-500/25 border border-sky-400/50 text-[8px] font-black text-sky-200 tabular-nums shrink-0">
                          {uncaughtCount}未抓
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-1 text-[8.5px] text-slate-400 tabular-nums">
                      <span>{`Lv.${r.minLevel}~${r.maxLevel}`}</span>
                      {isActive && <span className="text-amber-300 font-black">当前</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 1b. Live Farming Efficiency, Shiny Dex Aura & Quick Shortcuts */}
      <div className="px-2.5 py-1.5 rounded-xl bg-slate-900/80 border border-white/8 flex flex-col gap-1.5 text-[9.5px] tabular-nums">
        <div className="w-full text-slate-300 font-bold">
          📊 <span className="text-amber-300">{formatCompactRate(farmRates.coinsPerHour)}金/时</span> ·{' '}
          <span className="text-sky-300">{formatCompactRate(farmRates.expPerHour)}EXP/时</span> ·{' '}
          <span className="text-purple-200">闪光光环 +{shinyAura.bonusPct}%</span>
        </div>
        <div className="flex items-center gap-1 flex-wrap">
          {onOpenAdvisor && (
            <button
              type="button"
              onClick={onOpenAdvisor}
              className="px-2 py-0.5 rounded-lg bg-sky-500/20 border border-sky-400/50 text-sky-200 font-black active:scale-95"
            >
              🧠助手
            </button>
          )}
          {onOpenPlanner && (
            <button
              type="button"
              onClick={onOpenPlanner}
              className="px-2 py-0.5 rounded-lg bg-indigo-500/22 border border-indigo-400/55 text-indigo-200 font-black active:scale-95"
            >
              🧮计算器
            </button>
          )}
          {onOpenMissions && (
            <button
              type="button"
              onClick={onOpenMissions}
              className="relative px-2 py-0.5 rounded-lg bg-amber-400/18 border border-amber-400/45 text-amber-200 font-black flex items-center gap-0.5 active:scale-95"
            >
              <Gift className="w-2.5 h-2.5" />
              任务
              {claimableMissionsCount > 0 && (
                <span className="min-w-[14px] h-3.5 px-1 rounded-full bg-rose-500 text-white text-[8.5px] font-black flex items-center justify-center tabular-nums">
                  {claimableMissionsCount}
                </span>
              )}
            </button>
          )}
          {onOpenTeamEvolve && readyEvoCount > 0 && (
            <button
              type="button"
              onClick={onOpenTeamEvolve}
              className="px-2 py-0.5 rounded-lg bg-emerald-500/25 border border-emerald-400/60 text-emerald-200 font-black active:scale-95 animate-pulse"
            >
              🌟进化({readyEvoCount})
            </button>
          )}
          {onOpenMegaStudio && (
            <button
              type="button"
              onClick={onOpenMegaStudio}
              className="px-2 py-0.5 rounded-lg bg-purple-500/25 border border-purple-400/55 text-purple-200 font-black active:scale-95"
            >
              💎Mega({state.ownedMegaStones.length})
            </button>
          )}
          {onOpenWonderTrade && (
            <button
              type="button"
              onClick={onOpenWonderTrade}
              className="px-2 py-0.5 rounded-lg bg-sky-500/20 border border-sky-400/50 text-sky-200 font-black flex items-center gap-0.5 active:scale-95"
            >
              <Globe className="w-2.5 h-2.5" />
              交换({state.wonderTradeCharges ?? 5})
            </button>
          )}
          {state.lastOfflineReport && onOpenLastOfflineReport && (
            <button
              type="button"
              onClick={onOpenLastOfflineReport}
              className="px-2 py-0.5 rounded-lg bg-indigo-500/20 border border-indigo-400/50 text-indigo-200 font-black active:scale-95"
            >
              📜 离线
            </button>
          )}
          {onOpenBatterySaver && (
            <button
              type="button"
              onClick={onOpenBatterySaver}
              className="px-2 py-0.5 rounded-lg bg-slate-800/90 border border-slate-500/45 text-slate-200 font-black active:scale-95"
            >
              🌙 省电
            </button>
          )}
          {(state.bossHistory?.length ?? 0) > 0 && (
            <button
              type="button"
              onClick={() => setBossHistoryOpen(true)}
              className="px-2 py-0.5 rounded-lg bg-fuchsia-500/20 border border-fuchsia-400/50 text-fuchsia-200 font-black active:scale-95"
            >
              📊 战报
            </button>
          )}
        </div>
      </div>

      {/* 1c. Claimable League Clear Guaranteed Shiny Egg Banner */}
      {claimableEggRegions.length > 0 && onClaimLeagueShinyEgg && (
        <button
          type="button"
          onClick={() => onClaimLeagueShinyEgg(claimableEggRegions[0])}
          className="w-full rounded-xl px-3 py-1.5 border border-amber-300/75 bg-gradient-to-r from-amber-500/25 via-yellow-400/20 to-rose-500/20 text-[10.5px] font-black text-amber-100 flex items-center justify-between gap-2 active:scale-[0.98]"
        >
          <span className="truncate">
            🎉 联盟必闪蛋可领 ({claimableEggRegions.length}) · 点击领取 {REGION_MAP[claimableEggRegions[0]]?.name}
          </span>
          <span className="px-1.5 py-0.5 rounded-lg bg-amber-300 text-slate-950 text-[9px] font-black shrink-0">
            领取
          </span>
        </button>
      )}

      {/* 1c-2. Roaming Legendary 15-min encounter banner */}
      {roaming && onStartRoaming && (
        <button
          type="button"
          onClick={onStartRoaming}
          className="w-full rounded-xl px-3 py-1.5 border border-cyan-300/70 bg-gradient-to-r from-cyan-500/22 via-indigo-500/20 to-purple-500/22 text-[10.5px] font-black text-cyan-100 flex items-center justify-between gap-2 active:scale-[0.98]"
        >
          <span className="truncate">
            {`⚡ 游走神兽出现：【${roaming.name}】Lv.${roaming.level}（${roaming.regionName} · 剩${Math.ceil(roaming.remainingMs / 60_000)}分）`}
          </span>
          <span className="px-1.5 py-0.5 rounded-lg bg-cyan-300 text-slate-950 text-[9px] font-black shrink-0">
            拦截
          </span>
        </button>
      )}

      {/* 1c-3. Regional Collectible Bar (Kalos Zygarde Cells / Sinnoh Spiritomb Souls) */}
      {(state.activeRegionId === 'kalos' || zygCells >= ZYGARDE_CELLS_TARGET) && (
        <div className="px-2.5 py-1.5 rounded-xl bg-emerald-950/35 border border-emerald-400/35 flex items-center justify-between gap-2 text-[9.5px] tabular-nums">
          <span className="font-bold text-emerald-200 truncate">
            {`🧬 基格尔德细胞 ${zygCells}/${ZYGARDE_CELLS_TARGET}`}
          </span>
          {zygCells >= ZYGARDE_CELLS_TARGET && onClaimZygarde ? (
            <button
              type="button"
              onClick={onClaimZygarde}
              className="px-2 py-0.5 rounded-lg bg-emerald-400 text-slate-950 font-black active:scale-95"
            >
              召唤基格尔德
            </button>
          ) : (
            <div className="w-24 h-1.5 rounded-full bg-black/50 overflow-hidden shrink-0">
              <div
                className="h-full bg-emerald-400"
                style={{ width: `${Math.min(100, (zygCells / ZYGARDE_CELLS_TARGET) * 100)}%` }}
              />
            </div>
          )}
        </div>
      )}
      {(state.activeRegionId === 'sinnoh' || sptSouls >= SPIRITOMB_SOULS_TARGET) && (
        <div className="px-2.5 py-1.5 rounded-xl bg-purple-950/35 border border-purple-400/35 flex items-center justify-between gap-2 text-[9.5px] tabular-nums">
          <span className="font-bold text-purple-200 truncate">
            {`👻 花岩怪灵魂 ${sptSouls}/${SPIRITOMB_SOULS_TARGET}`}
          </span>
          {sptSouls >= SPIRITOMB_SOULS_TARGET && onClaimSpiritomb ? (
            <button
              type="button"
              onClick={onClaimSpiritomb}
              className="px-2 py-0.5 rounded-lg bg-purple-300 text-slate-950 font-black active:scale-95"
            >
              召唤花岩怪
            </button>
          ) : (
            <div className="w-24 h-1.5 rounded-full bg-black/50 overflow-hidden shrink-0">
              <div
                className="h-full bg-purple-400"
                style={{ width: `${Math.min(100, (sptSouls / SPIRITOMB_SOULS_TARGET) * 100)}%` }}
              />
            </div>
          )}
        </div>
      )}

      {/* 1d. Jirachi Daily Wish Floating CTA */}
      {canClaimJirachiWish && (
        <button
          type="button"
          onClick={() => onClaimJirachiWish?.()}
          className="w-full min-h-[38px] rounded-2xl px-3 py-2 border border-amber-300/85 text-[11.5px] font-black text-slate-950 shadow-[0_0_20px_rgba(251,191,36,0.42)] flex items-center justify-center gap-1.5 active:scale-[0.98] transition jirachi-shimmer"
          style={{
            backgroundImage:
              'linear-gradient(95deg, #f59e0b 0%, #fde047 32%, #fef9c3 50%, #fbbf24 72%, #f59e0b 100%)',
          }}
        >
          <span>🌠 基拉祈飞过天空！点击实现今日心愿 ✨</span>
        </button>
      )}

      {/* 2. Live Animated Pixel Battle & Capture Stage */}
      <section
        ref={arenaRef}
        className="relative rounded-2xl overflow-hidden border border-slate-700/70 bg-gradient-to-b from-[#131d33] via-[#192842] to-[#0f1726] p-3 shadow-lg"
      >
        <BattleStageBackdrop
          weather={weather}
          regionId={state.activeRegionId}
          isBoss={Boolean(battle && battle.kind !== 'wild')}
          isShiny={Boolean(enemy?.shiny)}
        />
        {!battle?.capturePhase && battle?.lastMoveSeq !== undefined && battle.lastMoveTarget && (
          <BattleFxCanvas
            seq={battle.lastMoveSeq}
            moveId={battle.lastMoveId}
            moveName={battle.lastMoveName}
            moveType={battle.lastMoveType}
            movePower={battle.lastMovePower}
            target={battle.lastMoveTarget}
            damage={battle.lastMoveDamage}
            eff={battle.lastMoveEff}
            isCrit={battle.lastMoveCrit}
            heal={battle.lastMoveHeal}
            isRage={battle.lastMoveRage}
            reducedVfx={state.reducedBattleVfx}
            arenaRef={arenaRef}
            enemyAnchorRef={enemyAnchorRef}
            playerAnchorRef={playerAnchorRef}
          />
        )}
        <div className="relative z-10">
        {/* Stage Header */}
        <div className="flex items-center justify-between gap-2 text-[10px]">
          <div className="flex items-center gap-1 min-w-0 flex-wrap">
            <span className="px-2 py-0.5 rounded-full bg-black/45 border border-white/10 font-bold text-slate-200 truncate">
              {battle?.kind === 'wild'
                ? `🌿 野外自动巡逻`
                : battle?.kind === 'gym' || battle?.kind === 'league'
                  ? `🏆 ${battle.title} (${(battle.enemyIndex ?? 0) + 1}/${battle.enemyQueue.length})`
                  : `🔥 ${battle?.title}`}
            </span>
            {battle?.isHorde && (
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/24 border border-emerald-300/65 text-emerald-100 text-[9px] font-black shrink-0 tabular-nums">
                {`🌿 群战波次 ${(battle.enemyIndex ?? 0) + 1}/${battle.enemyQueue.length}`}
              </span>
            )}
            {battle?.kind === 'raid_legendary' && (battle.raidTier ?? 0) > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full border text-[9px] font-black shrink-0 ${
                  (battle.raidTier ?? 0) === 5
                    ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                    : 'bg-purple-500/25 border-purple-300/70 text-purple-100'
                }`}
              >
                {RAID_TIER_CONFIG[battle.raidTier ?? 0]?.shortLabel}
              </span>
            )}
            {(battle?.kind === 'raid_legendary' || battle?.kind === 'raid_shiny') && (
              <span
                title="团体战捕捉失败 +5，满 100 下次团体战必定 100% 捕获！"
                className={`px-1.5 py-0.5 rounded-full border text-[9px] font-black shrink-0 tabular-nums ${
                  raidGaugeFull
                    ? 'bg-amber-400/30 border-amber-300 text-amber-100 animate-pulse'
                    : 'bg-purple-500/20 border-purple-400/50 text-purple-200'
                }`}
              >
                🟣 保底 {raidGauge}/{RAID_MASTER_GAUGE_MAX}
              </span>
            )}
            {activeAssist && activeAssist.remainingBattles > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-500/22 border border-rose-300/60 text-rose-100 text-[9px] font-black shrink-0 tabular-nums">
                {`⚔️ ${activeAssistCeleb?.name ?? '名人'}助战(剩${activeAssist.remainingBattles}场)`}
              </span>
            )}
          </div>
          {berryLabel && (
            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/45 text-amber-200 font-bold shrink-0">
              {berryLabel}
            </span>
          )}
        </div>

        {/* Inline Legendary Raid Difficulty Strip */}
        {battle?.kind === 'raid_legendary' && battle.raidId && (() => {
          const raidId = battle.raidId;
          const cleared = state.raidTierCleared?.[raidId] ?? -1;
          const activeTier = battle.raidTier ?? 0;
          const autoClimbOn = Boolean(state.farmLoopRaid?.autoClimbTier);
          return (
            <div className="mt-1.5 rounded-xl px-2 py-1.5 bg-black/45 border border-purple-400/35 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2 text-[9px]">
                <span className="font-black text-purple-200 truncate">
                  ⚡ 阶位切换（普通 → E-V✨）
                </span>
                <button
                  type="button"
                  onClick={() => onToggleAutoClimbRaid?.()}
                  disabled={!onToggleAutoClimbRaid}
                  className={`px-1.5 py-0.5 rounded-md border text-[8.5px] font-black shrink-0 whitespace-nowrap active:scale-95 disabled:opacity-50 ${
                    autoClimbOn
                      ? 'bg-amber-400/25 border-amber-300/80 text-amber-100'
                      : 'bg-slate-800/80 border-white/15 text-slate-300'
                  }`}
                >
                  {`⬆ 自动升阶:${autoClimbOn ? '开' : '关'}`}
                </button>
              </div>
              <div className="grid grid-cols-6 gap-1">
                {RAID_TIER_CONFIG.map((t) => {
                  const unlocked = t.tier === 0 || cleared >= t.tier - 1;
                  const isCleared = t.tier <= cleared;
                  const isActive = activeTier === t.tier;
                  return (
                    <button
                      key={t.tier}
                      type="button"
                      disabled={!unlocked || !onSwitchLegendaryRaidTier}
                      onClick={() => onSwitchLegendaryRaidTier?.(raidId, t.tier)}
                      title={
                        !unlocked
                          ? `需先通关 ${RAID_TIER_CONFIG[t.tier - 1]?.label ?? '上一阶'}`
                          : `切换至 ${t.label}`
                      }
                      className={`px-0.5 py-1 rounded-lg border text-[8.5px] font-black flex items-center justify-center gap-0.5 whitespace-nowrap leading-none transition active:scale-95 ${
                        isActive
                          ? t.tier === 5
                            ? 'bg-amber-400/30 border-amber-300 text-amber-100 shadow-[0_0_8px_rgba(251,191,36,0.3)]'
                            : 'bg-purple-500/35 border-purple-300 text-purple-50 shadow-[0_0_8px_rgba(168,85,247,0.3)]'
                          : unlocked
                            ? 'bg-slate-900/75 border-white/15 text-slate-200 hover:border-purple-300/50'
                            : 'bg-slate-950/60 border-white/5 text-slate-500 opacity-40 cursor-not-allowed'
                      }`}
                    >
                      <span>{t.shortLabel}</span>
                      {isCleared && (
                        <Check className="w-2.5 h-2.5 text-emerald-300 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* Active Raid Farm Loop Pill */}
        {state.farmLoopRaid && (
          <button
            type="button"
            onClick={() => onSetFarmLoopRaid?.(null)}
            className="mt-1.5 w-full px-2 py-1 rounded-xl bg-gradient-to-r from-amber-500/20 via-purple-500/20 to-rose-500/20 border border-amber-300/55 text-[9.5px] font-black text-amber-100 flex items-center justify-center gap-1 active:scale-[0.99]"
          >
            <span className="truncate">
              {state.farmLoopRaid.autoClimbTier
                ? '🔁 团战连刷中（自动升阶）· 停止'
                : '🔁 团战连刷中 · 停止'}
            </span>
          </button>
        )}

        {/* In-Battle Gym Leader Portrait Banner */}
        {(battle?.kind === 'gym' || battle?.kind === 'league') &&
          battle.gymId &&
          (gymLeaderCeleb || isLoopingThisGym) && (
            <div className="mt-2 rounded-xl px-2 py-1.5 bg-gradient-to-r from-[#2c1f10]/90 via-[#1f1b33]/90 to-[#142038]/90 border border-amber-400/40 flex items-center justify-between gap-2">
              {gymLeaderCeleb ? (
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-full overflow-hidden border border-amber-300/75 bg-slate-900 shrink-0 shadow-[0_0_10px_rgba(251,191,36,0.28)] flex items-center justify-center">
                    {gymLeaderPortrait && failedLeaderSrc !== gymLeaderPortrait ? (
                      <img
                        src={gymLeaderPortrait}
                        alt={gymLeaderCeleb.name}
                        onError={() => setFailedLeaderSrc(gymLeaderPortrait)}
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <PokemonSprite
                        speciesId={gymLeaderCeleb.aceSpeciesId}
                        megaId={gymLeaderCeleb.aceMegaId}
                        size={34}
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-black text-amber-100 truncate">
                      {gymLeaderCeleb.name}
                    </div>
                    <div className="text-[9px] text-slate-300 truncate">
                      {gymLeaderCeleb.title}
                    </div>
                  </div>
                </div>
              ) : (
                <span className="text-[10px] font-black text-amber-100 truncate">
                  {battle.title}
                </span>
              )}
              {isLoopingThisGym && (
                <button
                  type="button"
                  onClick={() => onToggleFarmLoopGym?.(null)}
                  className="px-2 py-1 rounded-lg bg-rose-500/25 border border-rose-400/60 text-[9.5px] font-black text-rose-100 shrink-0 whitespace-nowrap active:scale-95"
                >
                  🔁 刷馆循环 · 停止
                </button>
              )}
            </div>
          )}

        {/* Enemy Row (Top Right) - Tappable for Active Tap Assist */}
        {enemy && (
          <div
            role={onTapBattleAssist && !battle?.capturePhase ? 'button' : undefined}
            tabIndex={onTapBattleAssist && !battle?.capturePhase ? 0 : undefined}
            onClick={handleTapAssist}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleTapAssist();
              }
            }}
            className={`mt-2.5 flex items-center justify-between gap-2 rounded-xl transition select-none ${
              onTapBattleAssist && !battle?.capturePhase
                ? 'cursor-pointer active:scale-[0.99]'
                : ''
            } ${tapPulse ? 'ring-1 ring-amber-300/70 bg-amber-400/10' : ''}`}
          >
            <div className="min-w-0 flex-1 bg-black/40 border border-white/10 rounded-xl p-2">
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1 min-w-0">
                  <span className="text-xs font-black text-white truncate">
                    {enemy.shiny ? '✨' : ''}
                    {enemy.name}
                  </span>
                  {isEnemyUncaught && battle?.kind === 'wild' && (
                    <span className="px-1 py-[0.5px] rounded bg-amber-400 text-[#1a1004] text-[8px] font-black shrink-0">
                      NEW
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-bold text-amber-300 tabular-nums shrink-0">
                  Lv.{enemy.level}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1 flex-wrap">
                {enemy.types.map((t) => (
                  <span
                    key={t}
                    className="px-1.5 py-[0.5px] rounded text-[8.5px] font-bold"
                    style={{ color: TYPE_META[t].color, backgroundColor: TYPE_META[t].bg }}
                  >
                    {TYPE_META[t].name}
                  </span>
                ))}
                {enemyAbility && (
                  <span
                    title={enemyAbility.desc}
                    className="px-1 py-[0.5px] rounded bg-sky-500/18 border border-sky-400/40 text-sky-200 text-[8px] font-bold"
                  >
                    特性:{enemyAbility.name}
                  </span>
                )}
                {enemyStatus && (
                  <span
                    title={STATUS_META[enemyStatus].desc}
                    className="px-1 py-[0.5px] rounded border text-[8px] font-black"
                    style={{
                      color: STATUS_META[enemyStatus].color,
                      borderColor: `${STATUS_META[enemyStatus].color}80`,
                      backgroundColor: `${STATUS_META[enemyStatus].color}24`,
                    }}
                  >
                    {STATUS_META[enemyStatus].icon}{STATUS_META[enemyStatus].name}
                  </span>
                )}
                <span className="text-[8.5px] text-slate-400 ml-auto">{enemy.tag}</span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-slate-900/90 overflow-hidden border border-white/10">
                <div
                  className="h-full transition-all duration-200"
                  style={{
                    width: `${enemyHpPct}%`,
                    background:
                      enemyHpPct > 50
                        ? 'linear-gradient(90deg,#22c55e,#4ade80)'
                        : enemyHpPct > 22
                          ? 'linear-gradient(90deg,#eab308,#facc15)'
                          : 'linear-gradient(90deg,#ef4444,#fb7185)',
                  }}
                />
              </div>
              <div className="mt-0.5 flex justify-between text-[9px] text-slate-400 tabular-nums">
                <span>
                  HP {enemy.hp}/{enemy.maxHp}
                </span>
                {battle?.kind === 'wild' && <span>预估捕获 {estCatchPct}%</span>}
              </div>
              {battle &&
                (battle.kind === 'raid_legendary' ||
                  battle.kind === 'raid_mega' ||
                  battle.kind === 'elite') && (() => {
                  const ragePct = Math.max(0, Math.min(100, battle.bossRage ?? 0));
                  return (
                    <div className="mt-1.5">
                      <div className="h-1.5 rounded-full bg-slate-900/90 overflow-hidden border border-orange-400/30">
                        <div
                          className="h-full transition-all duration-200"
                          style={{
                            width: `${ragePct}%`,
                            background:
                              ragePct >= 80
                                ? 'linear-gradient(90deg,#ef4444,#f97316,#facc15)'
                                : 'linear-gradient(90deg,#f97316,#fb923c)',
                          }}
                        />
                      </div>
                      <div className="mt-0.5 text-[8.5px] font-bold text-orange-200 tabular-nums truncate">
                        🔥 狂暴 {ragePct}%{battle.bossRageMoveName ? ` · ${battle.bossRageMoveName}` : ''}
                      </div>
                    </div>
                  );
                })()}
            </div>

            {/* Enemy Sprite or Wobbling Pokéball Capture Animation */}
            <div ref={enemyAnchorRef} className="relative w-24 h-24 flex items-center justify-center shrink-0">
              <div className="absolute bottom-2 w-18 h-4 rounded-full bg-black/45 blur-[2px]" />
              {battle?.capturePhase ? (
                <div className="flex flex-col items-center gap-1">
                  <PokeballIcon
                    ballId={battle.capturePhase.ballId}
                    size={42}
                    className={
                      battle.capturePhase.result === 'shaking' ? 'animate-ball-wobble' : ''
                    }
                  />
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-black whitespace-nowrap ${
                      battle.capturePhase.result === 'caught'
                        ? 'bg-emerald-500 text-slate-950'
                        : battle.capturePhase.result === 'escaped'
                          ? 'bg-rose-500 text-white'
                          : 'bg-black/65 text-amber-200'
                    }`}
                  >
                    {battle.capturePhase.result === 'shaking'
                      ? `摇晃中 ${battle.capturePhase.chancePct}%`
                      : battle.capturePhase.result === 'caught'
                        ? battle.capturePhase.wasNewDex
                          ? '✨ 新图鉴捕获!'
                          : battle.capturePhase.wasFusion
                            ? '✓ 捕获融合!'
                            : '✓ 捕获成功!'
                        : '💨 挣脱逃跑!'}
                  </span>
                </div>
              ) : (
                <div
                  className={
                    playerAttacking
                      ? 'animate-poke-hit'
                      : enemyAttacking
                        ? 'animate-poke-lunge-left'
                        : 'animate-poke-bob'
                  }
                >
                  <PokemonSprite
                    speciesId={enemy.speciesId}
                    megaId={enemy.megaId}
                    formId={enemy.formId}
                    shiny={enemy.shiny}
                    size={88}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Center Combat Move Toast + Active Tap Assist Pill */}
        <div className="my-1 min-h-[18px] flex items-center justify-center gap-1.5 flex-wrap">
          {battle?.lastEffectText && (
            <span
              className="px-2.5 py-0.5 rounded-full bg-black/55 border border-white/10 text-[10px] font-extrabold tabular-nums inline-flex items-center gap-1"
              style={{ color: battle.lastEffectColor ?? '#f8fafc' }}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{
                  backgroundColor:
                    (battle.lastMoveType ? TYPE_META[battle.lastMoveType]?.color : undefined) ??
                    battle.lastEffectColor ??
                    '#f8fafc',
                }}
              />
              {battle.lastEffectText}
            </span>
          )}
          {onTapBattleAssist && enemy && !battle?.capturePhase && (
            <button
              type="button"
              onClick={handleTapAssist}
              className={`px-2 py-0.5 rounded-full border text-[9px] font-bold transition active:scale-95 ${
                tapPulse
                  ? 'bg-amber-400/30 border-amber-300 text-amber-100'
                  : 'bg-sky-500/15 border-sky-300/35 text-sky-200/90'
              }`}
            >
              👆 轻触应援合击
            </button>
          )}
        </div>

        {/* Player Active Pokémon Row (Bottom Left) */}
        {activeMon && activeStats && (
          <div className="flex items-center justify-between gap-2">
            <div ref={playerAnchorRef} className="relative w-24 h-24 flex items-center justify-center shrink-0">
              <div className="absolute bottom-2 w-18 h-4 rounded-full bg-black/45 blur-[2px]" />
              <div
                className={
                  playerAttacking
                    ? 'animate-poke-lunge-right'
                    : enemyAttacking
                      ? 'animate-poke-hit'
                      : 'animate-poke-bob'
                }
              >
                <PokemonSprite
                  speciesId={activeMon.speciesId}
                  megaId={activeMon.megaId}
                  formId={activeMon.formId}
                  shiny={Boolean(activeMon.shiny && !activeMon.useNormalVisual)}
                  size={88}
                  flip
                />
              </div>
            </div>

            <div className="min-w-0 flex-1 bg-black/45 border border-white/10 rounded-xl p-2">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-black text-white truncate">
                  {activeMon.shiny ? '✨' : ''}
                  {activeStats.name}
                  {(activeMon.gemRank ?? 0) > 0 ? (
                    <span className="ml-1 text-[9.5px] text-cyan-300">R{activeMon.gemRank}</span>
                  ) : null}
                </span>
                <span className="text-[10px] font-bold text-sky-300 tabular-nums shrink-0">
                  Lv.{activeMon.level}
                  {activeMon.level >= levelCap && (
                    <span className="ml-1 text-amber-300">MAX</span>
                  )}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1 flex-wrap">
                {activeStats.types.map((t) => (
                  <span
                    key={t}
                    className="px-1.5 py-[0.5px] rounded text-[8.5px] font-bold"
                    style={{ color: TYPE_META[t].color, backgroundColor: TYPE_META[t].bg }}
                  >
                    {TYPE_META[t].name}
                  </span>
                ))}
                {playerAbility && (
                  <span
                    title={playerAbility.desc}
                    className="px-1 py-[0.5px] rounded bg-sky-500/18 border border-sky-400/40 text-sky-200 text-[8px] font-bold"
                  >
                    特性:{playerAbility.name}
                  </span>
                )}
                {playerStatus && (
                  <span
                    title={STATUS_META[playerStatus].desc}
                    className="px-1 py-[0.5px] rounded border text-[8px] font-black"
                    style={{
                      color: STATUS_META[playerStatus].color,
                      borderColor: `${STATUS_META[playerStatus].color}80`,
                      backgroundColor: `${STATUS_META[playerStatus].color}24`,
                    }}
                  >
                    {STATUS_META[playerStatus].icon}{STATUS_META[playerStatus].name}
                  </span>
                )}
                {state.buddyUid === activeMon.uid && (
                  <span className="px-1 py-[0.5px] rounded bg-amber-400/20 text-amber-200 text-[8px] font-bold tabular-nums">
                    {`⭐搭档+30%EXP · KO ${buddyKoCur}/${buddyKoGoal}`}
                  </span>
                )}
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-slate-900/90 overflow-hidden border border-white/10">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-teal-300 transition-all duration-200"
                  style={{ width: `${playerHpPct}%` }}
                />
              </div>
              <div className="mt-1 h-1 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-all duration-300"
                  style={{ width: `${expPct}%` }}
                />
              </div>
              <div className="mt-0.5 flex justify-between text-[9px] text-slate-400 tabular-nums">
                <span>
                  HP {playerHp}/{playerMaxHp}
                </span>
                <span>
                  {activeMon.level >= levelCap
                    ? `道馆等级锁 Lv.${levelCap}`
                    : `EXP ${expPct}%`}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Active 6-Pokémon Party Mini Strip */}
        <div className="mt-2.5 grid grid-cols-6 gap-1">
          {Array.from({ length: 6 }).map((_, idx) => {
            const mon = party[idx];
            if (!mon) {
              return (
                <div
                  key={idx}
                  className="h-12 rounded-xl bg-black/30 border border-dashed border-white/10 flex items-center justify-center text-[9px] text-slate-600"
                >
                  空位
                </div>
              );
            }
            const hp = battle?.partyHp[idx] ?? 1;
            const maxHp = battle?.partyMaxHp[idx] ?? 1;
            const pct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
            const isActive = idx === activeSlot;
            return (
              <div
                key={mon.uid}
                className={`relative rounded-xl p-1 flex flex-col items-center border transition ${
                  isActive
                    ? 'bg-amber-400/18 border-amber-400/75'
                    : hp <= 0
                      ? 'bg-black/45 border-rose-500/30 opacity-45'
                      : 'bg-black/35 border-white/10'
                }`}
              >
                <PokemonSprite
                  speciesId={mon.speciesId}
                  megaId={mon.megaId}
                  formId={mon.formId}
                  shiny={Boolean(mon.shiny && !mon.useNormalVisual)}
                  size={30}
                />
                <div className="w-full h-1 rounded-full bg-slate-800 overflow-hidden mt-0.5">
                  <div
                    className="h-full bg-emerald-400"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="text-[7.5px] text-slate-300 font-bold tabular-nums leading-none mt-0.5">
                  {state.buddyUid === mon.uid ? '⭐' : ''}Lv.{mon.level}
                </span>
              </div>
            );
          })}
        </div>
        </div>

        {/* Victory Celebration Overlay */}
        {battle?.victoryPhase && (() => {
          const vp = battle.victoryPhase;
          const secsLeft = Math.max(1, Math.ceil(vp.timerMs / 1000));
          return (
            <div className="absolute inset-0 z-30 flex items-center justify-center p-3 bg-slate-950/72 backdrop-blur-[2px]">
              <div className="w-full max-w-[320px] rounded-2xl border border-amber-300/75 bg-gradient-to-b from-[#2b200d]/95 via-[#17202b]/95 to-[#0f241f]/95 p-3.5 text-center shadow-[0_0_28px_rgba(251,191,36,0.32)]">
                <div className="text-sm font-black text-amber-200 leading-snug">
                  {vp.title}
                </div>
                <div className="mt-1 text-[10.5px] font-bold text-slate-100 leading-snug">
                  {vp.subtitle}
                </div>
                <div className="mt-1.5 inline-block px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-black text-emerald-200 tabular-nums">
                  {vp.rewardLine}
                </div>
                <div className="mt-2 text-[9.5px] font-bold text-amber-100/80 tabular-nums">
                  {`${secsLeft}s 后返回野外`}
                </div>
                <div className="mt-2.5 flex items-center justify-center gap-2">
                  {vp.nextGymId && (
                    <button
                      type="button"
                      onClick={() => onChallengeGym(vp.nextGymId!)}
                      className="flex-1 py-2 px-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 text-[10.5px] font-black whitespace-nowrap active:scale-95"
                    >
                      ⚔️ 挑战下一道馆
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDismissVictoryPhase?.()}
                    className={`${vp.nextGymId ? 'flex-1' : 'w-full'} py-2 px-2.5 rounded-xl bg-emerald-500/25 border border-emerald-400/60 text-emerald-100 text-[10.5px] font-black whitespace-nowrap active:scale-95`}
                  >
                    继续野外巡逻
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      </section>

      {/* 3. Next Gym / League Progression Banner (Level Cap Gate!) */}
      {nextGym && (
        <section className="poke-card-active rounded-2xl p-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-black text-amber-200 flex-wrap">
                <Award className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="truncate">
                  {nextGym.isLeague ? '👑 地区联盟：' : '🏛 下一道馆：'}
                  {nextGym.leaderName}（{nextGym.badgeName}）
                </span>
                {nextGymWinRate !== null && (
                  <span
                    className={`px-1.5 py-[0.5px] rounded-full border text-[9px] font-black tabular-nums shrink-0 whitespace-nowrap ${
                      nextGymWinRate >= 75
                        ? 'bg-emerald-500/22 border-emerald-400/55 text-emerald-200'
                        : nextGymWinRate >= 45
                          ? 'bg-amber-500/22 border-amber-400/55 text-amber-200'
                          : 'bg-rose-500/22 border-rose-400/55 text-rose-200'
                    }`}
                  >
                    {`胜率 ${nextGymWinRate}%`}
                  </span>
                )}
              </div>
              <div className="mt-0.5 text-[10px] text-slate-300 flex items-center gap-1.5 flex-wrap">
                <span>
                  专精：
                  <strong
                    style={{
                      color:
                        nextGym.specialty === 'mixed'
                          ? '#facc15'
                          : TYPE_META[nextGym.specialty].color,
                    }}
                  >
                    {nextGym.specialty === 'mixed' ? '全属性冠军队' : `${TYPE_META[nextGym.specialty].name}系`}
                  </strong>
                </span>
                <span>·</span>
                <span className="text-amber-300 font-bold tabular-nums">
                  击败后等级上限 Lv.{nextGym.levelCapBefore} → Lv.{nextGym.levelCapAfter}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onAutoCounterTeam(nextGym.id)}
                title="自动选出克制此道馆的最强 6 人队"
                className="px-2 py-1.5 rounded-xl bg-sky-500/20 border border-sky-400/50 text-[10px] font-bold text-sky-200 active:scale-95"
              >
                <Shield className="w-3 h-3 inline mr-0.5" />
                克制配队
              </button>
              <button
                type="button"
                disabled={battle?.kind !== 'wild'}
                onClick={() => onChallengeGym(nextGym.id)}
                className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 disabled:opacity-40 text-slate-950 text-[10.5px] font-black flex items-center gap-0.5 active:scale-95"
              >
                <Swords className="w-3 h-3" />
                挑战
              </button>
            </div>
          </div>

          {nextGymWinRate !== null && nextGymWinRate < 80 && (
            <div className="mt-2 pt-1.5 border-t border-white/10 flex items-center justify-between gap-2">
              <span className="text-[9.5px] font-bold text-amber-100/90 truncate">
                {`💡 ${nextGymCoachText ?? '胜率偏低，查看推荐培养方案'}`}
              </span>
              <button
                type="button"
                onClick={() => (onOpenAdvisorTrain ? onOpenAdvisorTrain() : onOpenAdvisor?.())}
                className="px-2 py-0.5 rounded-lg bg-emerald-500/22 border border-emerald-400/50 text-[9.5px] font-black text-emerald-100 shrink-0 whitespace-nowrap active:scale-95"
              >
                该练谁 →
              </button>
            </div>
          )}
        </section>
      )}

      {/* 3b. Endgame Progress Hub (after all Gyms & Leagues are conquered) */}
      {!nextGym && (
        <section className="poke-card-active rounded-2xl p-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-black text-amber-200">
              <Award className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>🏆 全联盟制霸 · 终局进度指南</span>
            </div>
            <span className="text-[9px] text-amber-100/75 font-bold shrink-0">点击直达</span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onOpenEndgameTarget?.('legendary')}
              className="rounded-xl px-2 py-1.5 bg-black/35 border border-purple-400/30 hover:border-purple-300/60 text-left flex flex-col gap-0.5 active:scale-[0.98] transition"
            >
              <span className="text-[9.5px] font-bold text-slate-300 truncate">✨ 传说 E-V 闪光</span>
              <span className="text-[10.5px] font-black text-purple-200 tabular-nums truncate">
                {evCleared}/{LEGENDARY_RAIDS.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onOpenEndgameTarget?.('elite')}
              className="rounded-xl px-2 py-1.5 bg-black/35 border border-amber-400/30 hover:border-amber-300/60 text-left flex flex-col gap-0.5 active:scale-[0.98] transition"
            >
              <span className="text-[9.5px] font-bold text-slate-300 truncate">👑 终局精英试炼</span>
              <span className="text-[10.5px] font-black text-amber-200 tabular-nums truncate">
                {state.elite.clearedChallengeIds.length}/{ELITE_CHALLENGES.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onOpenEndgameTarget?.('world_boss')}
              className="rounded-xl px-2 py-1.5 bg-black/35 border border-indigo-400/30 hover:border-indigo-300/60 text-left flex flex-col gap-0.5 active:scale-[0.98] transition"
            >
              <span className="text-[9.5px] font-bold text-slate-300 truncate">🌌 每日世界Boss</span>
              <span
                className={`text-[10.5px] font-black tabular-nums truncate ${
                  wbToday?.shieldBroken && !wbToday.caughtToday
                    ? 'text-amber-300'
                    : wbToday?.caughtToday
                      ? 'text-emerald-300'
                      : 'text-indigo-200'
                }`}
              >
                {worldBossStatus}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onOpenEndgameTarget?.('tower')}
              className="rounded-xl px-2 py-1.5 bg-black/35 border border-sky-400/30 hover:border-sky-300/60 text-left flex flex-col gap-0.5 active:scale-[0.98] transition"
            >
              <span className="text-[9.5px] font-bold text-slate-300 truncate">🗼 每周对战塔</span>
              <span className="text-[10px] font-black text-sky-200 tabular-nums truncate">
                本周{towerWeeklyBest}/200 · 最高{towerBestFloor}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onOpenEndgameTarget?.('dex')}
              className="rounded-xl px-2 py-1.5 bg-black/35 border border-emerald-400/30 hover:border-emerald-300/60 text-left flex flex-col gap-0.5 active:scale-[0.98] transition"
            >
              <span className="text-[9.5px] font-bold text-slate-300 truncate">📖 全国图鉴</span>
              <span className="text-[10px] font-black text-emerald-200 tabular-nums truncate">
                {totalDexCount}/{POKEDEX_LIST.length} (✨{shinyDexCount})
              </span>
            </button>
            <button
              type="button"
              onClick={() => onOpenEndgameTarget?.('team')}
              className="rounded-xl px-2 py-1.5 bg-black/35 border border-cyan-400/30 hover:border-cyan-300/60 text-left flex flex-col gap-0.5 active:scale-[0.98] transition"
            >
              <span className="text-[9.5px] font-bold text-slate-300 truncate">💠 至尊 Lv.100</span>
              <span className="text-[10px] font-black text-cyan-200 tabular-nums truncate">
                {supremeCount}只已突破 ({state.supremeGems}💠)
              </span>
            </button>
          </div>
        </section>
      )}

      {/* 4. Streamlined Auto-Throw & Multi-Berry Bar */}
      <section className="poke-card rounded-2xl p-2.5 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-1.5 flex-wrap text-[10px]">
          <span className="font-bold text-slate-100 flex items-center gap-1 tabular-nums">
            <Zap className="w-3 h-3 text-amber-300 shrink-0" />
            {`🔴 自动投球 · 🔮大师球 ×${state.balls.master ?? 0}`}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            {onToggleAutoDexCruise && (
              <button
                type="button"
                onClick={onToggleAutoDexCruise}
                title="自动图鉴巡航：自动前往未收录宝可梦出没的路线"
                className={`px-2 py-1 min-h-[30px] rounded-lg border text-[9.5px] font-black active:scale-95 whitespace-nowrap ${
                  state.autoCatch.autoDexCruise
                    ? 'bg-amber-400/22 border-amber-300/65 text-amber-100'
                    : 'bg-slate-800/80 border-white/15 text-slate-300'
                }`}
              >
                {`🧭巡航:${state.autoCatch.autoDexCruise ? '开' : '关'}`}
              </button>
            )}
            {onToggleAutoRefillBerry && (
              <button
                type="button"
                onClick={onToggleAutoRefillBerry}
                title="当前树果耗尽时，自动续吃背包内同类树果"
                className={`px-2 py-1 min-h-[30px] rounded-lg border text-[9.5px] font-black active:scale-95 whitespace-nowrap ${
                  state.autoRefillBerry
                    ? 'bg-emerald-500/22 border-emerald-400/60 text-emerald-100'
                    : 'bg-slate-800/80 border-white/15 text-slate-300'
                }`}
              >
                {`🔁自动续吃:${state.autoRefillBerry ? '开' : '关'}`}
              </button>
            )}
            {onToggleAutoBuyBerry && (
              <button
                type="button"
                onClick={onToggleAutoBuyBerry}
                title="当前树果耗尽且无库存时，自动用金币购入1个并续吃（开启时同步启用自动续吃）"
                className={`px-2 py-1 min-h-[30px] rounded-lg border text-[9.5px] font-black active:scale-95 whitespace-nowrap ${
                  state.autoBuyBerry
                    ? 'bg-amber-400/25 border-amber-300/65 text-amber-100'
                    : 'bg-slate-800/80 border-white/15 text-slate-300'
                }`}
              >
                {`🛒自动买果:${state.autoBuyBerry ? '开' : '关'}`}
              </button>
            )}
          </div>
        </div>

        {/* Active Berry Row + Inline Stack Buttons */}
        <div className="flex items-center justify-between gap-1.5 flex-wrap pt-1.5 border-t border-white/8 text-[9.5px]">
          <span className="text-emerald-200 font-bold truncate">
            {state.activeBerry && state.activeBerryRemaining > 0
              ? `生效中：${BERRIES[state.activeBerry].icon}${BERRIES[state.activeBerry].name}（剩 ${state.activeBerryRemaining} 场）`
              : '🍓 快捷树果（点击叠吃或查作用）'}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            {state.activeBerry && (state.berries[state.activeBerry] ?? 0) > 0 && (() => {
              const bid = state.activeBerry;
              const stock = state.berries[bid] ?? 0;
              return (
                <>
                  <button
                    type="button"
                    onClick={() => onActivateBerry(bid, 1)}
                    className="px-2 py-1 min-h-[30px] rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-[9.5px] font-black text-emerald-200 active:scale-95"
                  >
                    +1
                  </button>
                  <button
                    type="button"
                    onClick={() => onActivateBerry(bid, Math.min(5, stock))}
                    className="px-2 py-1 min-h-[30px] rounded-lg bg-sky-500/20 border border-sky-400/50 text-[9.5px] font-black text-sky-200 active:scale-95"
                  >
                    ×5
                  </button>
                  <button
                    type="button"
                    onClick={() => onActivateBerry(bid, stock)}
                    className="px-2 py-1 min-h-[30px] rounded-lg bg-amber-400/22 border border-amber-400/55 text-[9.5px] font-black text-amber-100 active:scale-95"
                  >
                    全吃
                  </button>
                </>
              );
            })()}
            <button
              type="button"
              onClick={() => setBerryGuideOpen((v) => !v)}
              className={`px-2 py-1 min-h-[30px] rounded-lg border text-[9.5px] font-black flex items-center gap-0.5 shrink-0 active:scale-95 ${
                berryGuideOpen
                  ? 'bg-amber-400/25 border-amber-400/65 text-amber-100'
                  : 'bg-white/6 border-white/12 text-slate-200'
              }`}
            >
              <BookOpen className="w-3 h-3" />
              {berryGuideOpen ? '收起说明' : '果实作用说明'}
            </button>
          </div>
        </div>

        {/* Quick Berry Pills (Tap to stack +1) */}
        <div className="flex items-center gap-1.5 overflow-x-auto poke-scroll pt-0.5">
          {BERRY_ORDER.map((bid) => {
            const b = BERRIES[bid];
            const qty = state.berries[bid] ?? 0;
            const active = state.activeBerry === bid && state.activeBerryRemaining > 0;
            return (
              <button
                key={bid}
                type="button"
                title={b.desc}
                onClick={() => {
                  if (qty > 0) {
                    onActivateBerry(bid, 1);
                  } else if (state.autoBuyBerry && onBuyAndActivateBerry && state.coins >= b.price) {
                    onBuyAndActivateBerry(bid);
                  } else {
                    setBerryGuideOpen(true);
                  }
                }}
                className={`px-2.5 py-1 min-h-[30px] rounded-xl border text-[10px] font-bold shrink-0 flex items-center gap-1 transition active:scale-95 ${
                  active
                    ? 'bg-amber-400/25 border-amber-400 text-amber-100'
                    : qty > 0
                      ? 'bg-white/6 border-white/12 text-slate-200'
                      : 'bg-black/25 border-white/5 text-slate-500 opacity-75'
                }`}
              >
                <span>{b.icon}</span>
                <span>{b.name}</span>
                <span className="tabular-nums text-[9px] opacity-85">×{qty}</span>
              </button>
            );
          })}
        </div>

        {/* Expandable Berry Effects Encyclopedia + Multi-Eat & Quick Buy */}
        {berryGuideOpen && (
          <div className="rounded-xl border border-amber-400/30 bg-[#0d1424]/95 p-2 flex flex-col gap-1.5">
            <div className="text-[9.5px] font-black text-amber-200">
              📖 全部树果作用一览（支持叠吃 1/5/全吃 与快捷购买）
            </div>
            {BERRY_ORDER.map((bid) => {
              const b = BERRIES[bid];
              const qty = state.berries[bid] ?? 0;
              const isAct = state.activeBerry === bid && state.activeBerryRemaining > 0;
              return (
                <div
                  key={bid}
                  className={`p-2 rounded-lg border flex flex-col gap-1.5 ${
                    isAct
                      ? 'bg-amber-400/12 border-amber-400/50'
                      : 'bg-black/35 border-white/8'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[10.5px] font-extrabold text-white flex items-center gap-1">
                      <span>{b.icon}</span>
                      <span>{b.name}</span>
                      <span className="text-[9.5px] text-sky-300 tabular-nums">持有 {qty}</span>
                    </div>
                    <div className="text-[9.5px] text-slate-300 leading-snug">{b.desc}</div>
                  </div>
                  <div className="flex items-center justify-between gap-1 flex-wrap">
                    <div className="flex items-center gap-1">
                      {qty > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => onActivateBerry(bid, 1)}
                            className="px-2 py-1 min-h-[30px] rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-[9.5px] font-bold text-emerald-200 active:scale-95"
                          >
                            吃1
                          </button>
                          <button
                            type="button"
                            onClick={() => onActivateBerry(bid, Math.min(5, qty))}
                            className="px-2 py-1 min-h-[30px] rounded-lg bg-sky-500/20 border border-sky-400/50 text-[9.5px] font-bold text-sky-200 active:scale-95"
                          >
                            ×5
                          </button>
                          <button
                            type="button"
                            onClick={() => onActivateBerry(bid, qty)}
                            className="px-2 py-1 min-h-[30px] rounded-lg bg-amber-400/22 border border-amber-400/55 text-[9.5px] font-bold text-amber-100 active:scale-95"
                          >
                            全吃
                          </button>
                        </>
                      )}
                    </div>
                    {onBuyBerry && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={state.coins < b.price}
                          onClick={() => onBuyBerry(bid, 1)}
                          className="px-2 py-1 min-h-[30px] rounded-lg bg-amber-400/20 border border-amber-400/50 disabled:opacity-35 text-[9.5px] font-bold text-amber-200 tabular-nums active:scale-95"
                        >
                          买1({b.price})
                        </button>
                        <button
                          type="button"
                          disabled={state.coins < b.price * 5}
                          onClick={() => onBuyBerry(bid, 5)}
                          className="px-2 py-1 min-h-[30px] rounded-lg bg-amber-400 disabled:opacity-35 text-[9.5px] font-black text-slate-950 tabular-nums active:scale-95"
                        >
                          买5
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 4b. Targeted Wild Hunting & Shiny Chain Bar */}
      <section className="poke-card rounded-2xl p-2">
        <div className="flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={() => setHuntPickerOpen((v) => !v)}
            className="min-w-0 flex-1 text-left flex items-center gap-1.5 text-[10px] font-bold"
          >
            {huntSpeciesId !== null && huntName ? (
              <>
                <PokemonSprite speciesId={huntSpeciesId} size={22} />
                <span className="text-amber-200 font-black truncate">
                  {`🎯 狩猎【${huntName}】 · 连锁 ×${huntChain} · ${huntBonus.tierLabel}`}
                </span>
              </>
            ) : (
              <span className="text-slate-200 truncate">
                🎯 定向狩猎 · 闪光连锁（点击选择本路线目标）
              </span>
            )}
          </button>
          <div className="flex items-center gap-1 shrink-0">
            {huntSpeciesId !== null && (
              <>
                <button
                  type="button"
                  onClick={() => setHuntPickerOpen((v) => !v)}
                  className="px-1.5 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/45 text-[9px] font-black text-sky-200 active:scale-95"
                >
                  {huntPickerOpen ? '收起' : '换'}
                </button>
                {onSetHuntingTarget && (
                  <button
                    type="button"
                    onClick={() => {
                      onSetHuntingTarget(null);
                      setHuntPickerOpen(false);
                    }}
                    className="px-1.5 py-0.5 rounded-md bg-rose-500/20 border border-rose-400/45 text-[9px] font-black text-rose-200 active:scale-95"
                  >
                    清除
                  </button>
                )}
              </>
            )}
            {huntSpeciesId === null && (
              <button
                type="button"
                onClick={() => setHuntPickerOpen((v) => !v)}
                className="px-1.5 py-0.5 rounded-md bg-white/8 border border-white/12 text-[9px] font-black text-slate-200 active:scale-95"
              >
                {huntPickerOpen ? '收起' : '选目标'}
              </button>
            )}
          </div>
        </div>

        {huntPickerOpen && (
          <div className="mt-2 pt-2 border-t border-white/10">
            <div className="flex items-center justify-between text-[9px] text-slate-400 mb-1.5">
              <span>{`本路线可狩猎（${route.name} · 最高连锁 ×${hunting?.bestChain ?? 0}）`}</span>
              {huntSpeciesId !== null && (
                <span className="text-amber-300 font-bold tabular-nums">
                  {`✨×${huntBonus.shinyMult}`}
                  {huntBonus.minPerfectIvs > 0 ? ` · 保底${huntBonus.minPerfectIvs}V` : ''}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1">
              {huntCandidates.map((sid) => {
                const isTarget = huntSpeciesId === sid;
                const isWeather = routeWeatherSpawns.includes(sid);
                const spName = POKEDEX[sid]?.name ?? `#${sid}`;
                return (
                  <button
                    key={sid}
                    type="button"
                    disabled={!onSetHuntingTarget}
                    onClick={() => {
                      onSetHuntingTarget?.(isTarget ? null : sid);
                      setHuntPickerOpen(false);
                    }}
                    className={`px-1.5 py-0.5 rounded-xl border flex items-center gap-1 text-[9.5px] font-bold transition active:scale-95 ${
                      isTarget
                        ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                        : isWeather
                          ? 'bg-sky-500/15 border-sky-400/45 text-sky-100'
                          : 'bg-black/35 border-white/10 text-slate-200'
                    }`}
                  >
                    <PokemonSprite speciesId={sid} size={22} />
                    <span>{spName}</span>
                    {isWeather && !isTarget && (
                      <span className="text-[8px] text-sky-300">{weatherMeta.icon}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 4c. Collapsible Battle Telemetry & DPS Share Panel */}
      <section className="poke-card rounded-2xl p-2">
        <button
          type="button"
          onClick={() => setTelemetryOpen((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-[10px] font-bold text-slate-200"
        >
          <span className="tabular-nums truncate">
            {`📊 实况 · ${tBattlesWon}胜 · ${tCatches}抓 · ✨${tShinies}`}
          </span>
          <span className="text-[9px] text-slate-400 shrink-0">
            {telemetryOpen ? '收起 ▴' : '展开DPS ▾'}
          </span>
        </button>

        {telemetryOpen && (
          <div className="mt-2 pt-2 border-t border-white/10 flex flex-col gap-2">
            {/* Session Summary Strip */}
            <div className="flex items-center justify-between gap-1.5 flex-wrap rounded-xl bg-black/35 border border-white/8 px-2 py-1.5 text-[9.5px] tabular-nums">
              <div className="text-slate-300 flex items-center gap-1.5 flex-wrap">
                <span>{`⏱ ${tElapsedMin.toFixed(1)}分`}</span>
                <span className="text-emerald-300">{`${tBattlesWon}胜`}</span>
                <span className="text-sky-300">{`${tCatches}抓`}</span>
                <span className="text-amber-300">{`✨${tShinies}`}</span>
                <span className="text-amber-200">{`+${formatCompactRate(tCoinsEarned)}金`}</span>
                <span className="text-cyan-200">{`+${formatCompactRate(tExpEarned)}EXP`}</span>
              </div>
              {onResetTelemetry && (
                <button
                  type="button"
                  onClick={onResetTelemetry}
                  className="px-1.5 py-0.5 rounded-md bg-rose-500/20 border border-rose-400/45 text-[8.5px] font-black text-rose-200 active:scale-95 shrink-0"
                >
                  重置
                </button>
              )}
            </div>

            {/* Per-Party-Mon DPS Share Bars */}
            <div className="flex flex-col gap-1">
              {tDpsRows.map((row) => (
                <div
                  key={row.mon.uid}
                  className="flex items-center gap-1.5 rounded-lg bg-slate-900/70 border border-white/6 px-1.5 py-1 text-[9.5px] tabular-nums"
                >
                  <PokemonSprite
                    speciesId={row.mon.speciesId}
                    megaId={row.mon.megaId}
                    formId={row.mon.formId}
                    shiny={Boolean(row.mon.shiny && !row.mon.useNormalVisual)}
                    size={22}
                  />
                  <span className="w-14 truncate font-bold text-slate-200 shrink-0">
                    {row.name}
                  </span>
                  <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-sky-400 to-amber-300 transition-all duration-300"
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                  <span className="w-12 text-right font-bold text-amber-200 shrink-0">
                    {formatCompactRate(row.dmg)}
                  </span>
                  <span className="w-8 text-right text-slate-400 shrink-0">{`${row.pct}%`}</span>
                </div>
              ))}
            </div>

            {/* Recent Catches Horizontal Strip */}
            {recentCatches.length > 0 && (
              <div>
                <div className="text-[9px] font-bold text-slate-400 mb-1">
                  {`最近捕获（${recentCatches.length}/12）`}
                </div>
                <div className="flex items-center gap-1 overflow-x-auto poke-scroll pb-0.5">
                  {recentCatches.map((rec, i) => (
                    <div
                      key={`${rec.ts}_${rec.speciesId}_${i}`}
                      title={`${POKEDEX[rec.speciesId]?.name ?? `#${rec.speciesId}`}${rec.shiny ? '（闪光）' : ''}${rec.wasNewDex ? ' · 新图鉴' : rec.wasFusion ? ' · 重复融合' : ''}`}
                      className={`relative p-1 rounded-lg border shrink-0 flex flex-col items-center ${
                        rec.shiny
                          ? 'bg-amber-400/18 border-amber-400/65'
                          : rec.wasNewDex
                            ? 'bg-sky-500/15 border-sky-400/55'
                            : 'bg-black/35 border-white/10'
                      }`}
                    >
                      <PokemonSprite
                        speciesId={rec.speciesId}
                        megaId={rec.megaId}
                        formId={rec.formId}
                        shiny={rec.shiny}
                        size={28}
                      />
                      {rec.shiny && (
                        <span className="absolute -top-1 -left-1 text-[8px] leading-none">
                          ✨
                        </span>
                      )}
                      {rec.wasNewDex ? (
                        <span className="absolute -bottom-0.5 -right-0.5 px-0.5 rounded bg-amber-400 text-[#1a1004] text-[6.5px] font-black leading-tight">
                          NEW
                        </span>
                      ) : rec.wasFusion ? (
                        <span className="absolute -bottom-0.5 -right-0.5 text-[8px] text-amber-300 leading-none font-black">
                          ✓
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 5. Collapsible 1-Line Live Catch / Shiny / Gym Adventure Feed */}
      <section className="poke-card rounded-2xl px-2.5 py-2">
        <button
          type="button"
          onClick={() => setLogsExpanded((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-left text-[10px]"
        >
          <div className="min-w-0 flex-1 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
            {state.logs[0] ? (
              <span
                className={`truncate ${LOG_COLOR[state.logs[0].kind] ?? 'text-slate-300'}`}
              >
                {state.logs[0].text}
              </span>
            ) : (
              <span className="text-slate-400 truncate">暂无冒险日志</span>
            )}
          </div>
          <span className="text-[9px] text-slate-400 shrink-0 tabular-nums whitespace-nowrap">
            {logsExpanded
              ? '收起 ▴'
              : `抓${state.stats.totalCaught}·✨${state.stats.totalShinies} ▾`}
          </span>
        </button>
        {logsExpanded && (
          <div className="mt-1.5 pt-1.5 border-t border-white/10 max-h-36 overflow-y-auto poke-scroll flex flex-col gap-1">
            <div className="text-[9px] text-slate-400 tabular-nums mb-0.5">
              {`冒险实况日志 · 已抓 ${state.stats.totalCaught} · ✨闪光 ${state.stats.totalShinies}`}
            </div>
            {state.logs.slice(0, 14).map((l) => (
              <div
                key={l.id}
                className={`text-[10px] leading-snug ${LOG_COLOR[l.kind] ?? 'text-slate-300'}`}
              >
                {l.text}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Boss Battle History Modal */}
      {bossHistoryOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3"
          onClick={() => setBossHistoryOpen(false)}
        >
          <div
            className="w-full max-w-[380px] max-h-[80vh] rounded-2xl bg-[#101828] border border-fuchsia-400/45 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-3 py-2.5 border-b border-white/10 flex items-center justify-between gap-2 bg-gradient-to-r from-fuchsia-950/60 via-slate-900 to-indigo-950/50">
              <div className="text-xs font-black text-fuchsia-100">
                📊 Boss 战报历史（最近 12 场）
              </div>
              <button
                type="button"
                onClick={() => setBossHistoryOpen(false)}
                className="p-1 rounded-lg bg-white/8 hover:bg-white/15 text-slate-300 active:scale-95"
                aria-label="关闭战报"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-2.5 overflow-y-auto poke-scroll flex flex-col gap-1.5">
              {(state.bossHistory ?? []).slice(0, 12).map((rec) => (
                <div
                  key={rec.id}
                  className={`rounded-xl px-2.5 py-2 border flex items-center justify-between gap-2 ${
                    rec.won
                      ? 'bg-emerald-950/35 border-emerald-400/30'
                      : 'bg-rose-950/35 border-rose-400/30'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span
                      className={`w-6 h-6 rounded-lg text-[10px] font-black flex items-center justify-center shrink-0 border ${
                        rec.won
                          ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                          : 'bg-rose-500/25 border-rose-400/60 text-rose-200'
                      }`}
                    >
                      {rec.won ? '胜' : '败'}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-extrabold text-slate-100 truncate">
                        {rec.title}
                      </div>
                      <div className="text-[9.5px] text-slate-400 tabular-nums flex items-center gap-1.5">
                        <span>{`${(rec.durationMs / 1000).toFixed(1)}s`}</span>
                        {rec.mvpName && (
                          <span className="text-amber-200/90 truncate">
                            {`MVP · ${rec.mvpName}`}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  {rec.mvpSpeciesId && (
                    <div className="flex items-center gap-1 shrink-0">
                      <PokemonSprite speciesId={rec.mvpSpeciesId} size={28} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
