import { Check, CloudLightning, Flame, Gem, Lock } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { WEATHER_META } from '../data/items';
import { MEGA_FORMS, POKEDEX } from '../data/pokedex';
import { LEGENDARY_RAIDS, WEATHER_MEGA_RAIDS } from '../data/raids';
import { REGION_MAP } from '../data/regions';
import { SPECIAL_FORMS } from '../data/specialForms';
import { TYPE_META } from '../data/types';
import {
  listAdvisorTargets,
  scaleAdvisorTargetForTier,
  simulateMatchupWinRate,
  type AdvisorTarget,
} from '../engine/advisor';
import { getShinyDexBonus } from '../engine/candyFactory';
import { getDailyFeaturedRaids } from '../engine/missions';
import { getDailyShinyRaids } from '../engine/shinyRaids';
import { getPartyPokemon } from '../engine/simulation';
import {
  computeCaptureChancePct,
  getRegionBadges,
  isRegionUnlocked,
  RAID_TIER_CONFIG,
  validateBossParty,
} from '../engine/stats';
import type { FarmLoopRaid, GameState, RaidJumpTarget, RegionId, WeatherType } from '../types/game';
import { BattleTowerPanel } from './BattleTowerPanel';
import { EliteTiersPanel } from './EliteTiersPanel';
import { PokemonSprite } from './PokemonSprite';
import { WorldBossPanel } from './WorldBossPanel';

interface RaidsTabProps {
  state: GameState;
  selectedTierByRaid?: Record<string, number>;
  onSelectRaidTier?: (raidId: string, tier: number) => void;
  onStartLegendaryRaid: (raidId: string, tier?: number) => void;
  onStartMegaRaid: (raidId: string) => void;
  onStartShinyRaid?: (raidId: string) => void;
  onBuyRaidTicket?: () => void;
  onSetFarmLoopRaid?: (loop: FarmLoopRaid | null) => void;
  onSummonWeather: (regionId: RegionId) => void;
  onSummonExactWeather?: (regionId: RegionId, weather: WeatherType) => void;
  jumpTarget?: RaidJumpTarget | null;
  onConsumeJumpTarget?: () => void;
  onStartTower: () => void;
  onFightTowerFloor: () => void;
  onClimbTowerBatch: () => void;
  onEmergencyHealTower: () => void;
  onBuyBpItem: (itemId: string) => void;
  onStartEliteChallenge: (challengeId: string) => void;
  onAttackWorldBoss?: (teamUids: string[]) => void;
  onThrowWorldBossBall?: () => void;
  onChallengeArceusElite?: (tier: 1 | 2 | 3 | 4 | 5) => void;
  onQuickOptimizeForRaid?: (targetId: string, tier?: number) => void;
}

function getWinRateBadgeCls(pct: number): string {
  if (pct >= 75) return 'bg-emerald-500/20 border-emerald-400/55 text-emerald-200';
  if (pct >= 45) return 'bg-amber-500/20 border-amber-400/55 text-amber-200';
  return 'bg-rose-500/20 border-rose-400/55 text-rose-200';
}

const PRIMAL_BADGE_MAP: Record<string, { label: string; cls: string }> = {
  desolate_land: {
    label: '终结之地·水无效',
    cls: 'bg-orange-500/22 border-orange-400/55 text-orange-200',
  },
  primordial_sea: {
    label: '始源之海·火无效',
    cls: 'bg-sky-500/22 border-sky-400/55 text-sky-200',
  },
  delta_stream: {
    label: '德尔塔气流·消飞弱',
    cls: 'bg-emerald-500/22 border-emerald-400/55 text-emerald-200',
  },
};

const REGION_FILTERS: Array<{ id: RegionId; label: string }> = [
  { id: 'kanto', label: '关都' },
  { id: 'johto', label: '城都' },
  { id: 'hoenn', label: '丰缘' },
  { id: 'sinnoh', label: '神奥' },
  { id: 'unova', label: '合众' },
  { id: 'kalos', label: '卡洛斯' },
  { id: 'alola', label: '阿罗拉' },
];

export function RaidsTab({
  state,
  selectedTierByRaid,
  onSelectRaidTier,
  onStartLegendaryRaid,
  onStartMegaRaid,
  onStartShinyRaid,
  onSetFarmLoopRaid,
  onSummonWeather,
  onSummonExactWeather,
  jumpTarget,
  onConsumeJumpTarget,
  onStartTower,
  onFightTowerFloor,
  onClimbTowerBatch,
  onEmergencyHealTower,
  onBuyBpItem,
  onStartEliteChallenge,
  onAttackWorldBoss,
  onThrowWorldBossBall,
  onChallengeArceusElite,
  onQuickOptimizeForRaid,
}: RaidsTabProps) {
  const [tab, setTab] = useState<'legendary' | 'mega' | 'world_boss' | 'tower' | 'elite'>('legendary');
  const [legFilter, setLegFilter] = useState<'leg_mega' | 'special_form' | 'all' | RegionId>('all');
  const [megaFilter, setMegaFilter] = useState<'all' | 'ready' | 'missing'>('all');
  const [localTierByRaid, setLocalTierByRaid] = useState<Record<string, number>>({});
  const tierMap = selectedTierByRaid ?? localTierByRaid;
  const handleSelectTier = (raidId: string, tier: number) => {
    if (onSelectRaidTier) {
      onSelectRaidTier(raidId, tier);
    } else {
      setLocalTierByRaid((prev) => ({ ...prev, [raidId]: tier }));
    }
  };
  const [highlightedRaidId, setHighlightedRaidId] = useState<string | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const scrollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current);
      if (scrollTimerRef.current !== null) window.clearTimeout(scrollTimerRef.current);
    };
  }, []);

  const jumpToLegendaryRaid = (raid: (typeof LEGENDARY_RAIDS)[number]) => {
    setTab('legendary');
    setLegFilter(
      raid.tier === 'legendary_mega' ? 'leg_mega' : raid.formId ? 'special_form' : raid.regionId
    );
    setHighlightedRaidId(raid.id);
    if (scrollTimerRef.current !== null) window.clearTimeout(scrollTimerRef.current);
    if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current);
    scrollTimerRef.current = window.setTimeout(() => {
      document.getElementById(`raid-card-${raid.id}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 60);
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedRaidId((cur) => (cur === raid.id ? null : cur));
    }, 2600);
  };

  useEffect(() => {
    if (!jumpTarget) return;
    if (jumpTarget.tab === 'mega') {
      setTab('mega');
      setMegaFilter('all');
      const found = WEATHER_MEGA_RAIDS.find(
        (r) =>
          (jumpTarget.raidId && r.id === jumpTarget.raidId) ||
          (jumpTarget.megaId && r.megaId === jumpTarget.megaId)
      );
      if (found) {
        setHighlightedRaidId(found.id);
        if (scrollTimerRef.current !== null) window.clearTimeout(scrollTimerRef.current);
        if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current);
        scrollTimerRef.current = window.setTimeout(() => {
          document.getElementById(`mega-raid-card-${found.id}`)?.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          });
        }, 80);
        highlightTimerRef.current = window.setTimeout(() => {
          setHighlightedRaidId((cur) => (cur === found.id ? null : cur));
        }, 2600);
      }
      onConsumeJumpTarget?.();
    } else if (jumpTarget.tab === 'world_boss') {
      setTab('world_boss');
      onConsumeJumpTarget?.();
    } else if (jumpTarget.tab === 'legendary') {
      setTab('legendary');
      const found = LEGENDARY_RAIDS.find(
        (r) =>
          (jumpTarget.raidId && r.id === jumpTarget.raidId) ||
          (jumpTarget.megaId && r.megaId === jumpTarget.megaId)
      );
      if (found) {
        jumpToLegendaryRaid(found);
      }
      onConsumeJumpTarget?.();
    } else if (jumpTarget.tab === 'elite' || jumpTarget.tab === 'tower') {
      setTab(jumpTarget.tab);
      onConsumeJumpTarget?.();
    }
  }, [jumpTarget, onConsumeJumpTarget]);

  const activeLoop = state.farmLoopRaid ?? null;
  const kalosCleared = state.clearedRegions.includes('kalos');
  const party = getPartyPokemon(state);
  const eliteTier = state.elite?.highestTierCleared ?? 0;
  const shinyDexMult = getShinyDexBonus(state).statMult;
  const raidPowerLv = state.upgrades.raid_power ?? 0;
  const partySignature = party
    .map(
      (m) =>
        `${m.uid}:${m.speciesId}:${m.level}:${m.gemRank ?? 0}:${(m.tastePoints ?? []).join(',')}:${m.megaId ?? ''}:${m.formId ?? ''}:${m.shiny ? 1 : 0}`
    )
    .join('|');
  const weatherSig = Object.entries(state.weatherByRegion)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}:${v}`)
    .join(',');
  const targetMapKey = `${state.clearedRegions.join(',')}|${state.defeatedGymIds.length}|${state.ownedMegaStones.length}`;
  const simKey = `${partySignature}::e${eliteTier}::s${shinyDexMult}::r${raidPowerLv}::w${weatherSig}`;

  const latestStateRef = useRef(state);
  latestStateRef.current = state;

  const advisorTargetMap = useMemo(() => {
    const map = new Map<string, AdvisorTarget>();
    for (const t of listAdvisorTargets(latestStateRef.current)) {
      map.set(t.id, t);
    }
    return map;
  }, [targetMapKey]);

  const winRateCacheRef = useRef<{ simKey: string; values: Map<string, number> }>({
    simKey: '',
    values: new Map(),
  });

  const getCachedWinRate = (target: AdvisorTarget, tier?: number): number => {
    if (winRateCacheRef.current.simKey !== simKey) {
      winRateCacheRef.current = { simKey, values: new Map() };
    }
    const cacheKey = tier !== undefined ? `${target.id}::t${tier}` : target.id;
    const hit = winRateCacheRef.current.values.get(cacheKey);
    if (hit !== undefined) return hit;
    const scaled =
      tier !== undefined ? scaleAdvisorTargetForTier(target, tier) : target;
    const curState = latestStateRef.current;
    const curParty = getPartyPokemon(curState);
    const pct =
      curParty.length === 0
        ? 0
        : simulateMatchupWinRate(curState, curParty, scaled, 8).winRatePct;
    winRateCacheRef.current.values.set(cacheKey, pct);
    return pct;
  };
  const dailyFeatured = getDailyFeaturedRaids();
  const dailyShinyRaids = getDailyShinyRaids();
  const rewardBoostRaid = LEGENDARY_RAIDS.find((r) => r.id === dailyFeatured.legendaryRaidId);
  const shinyBoostRaid = LEGENDARY_RAIDS.find((r) => r.id === dailyFeatured.shinyBoostRaidId);
  const partyRule = validateBossParty(state);
  const masterGauge = Math.max(0, Math.min(100, Math.round(state.raidMasterGauge ?? 0)));

  const legMegaCount = LEGENDARY_RAIDS.filter((r) => r.tier === 'legendary_mega').length;
  const specialFormRaidCount = LEGENDARY_RAIDS.filter((r) => Boolean(r.formId)).length;
  const filteredLegendaryRaids = LEGENDARY_RAIDS.filter((raid) => {
    if (legFilter === 'leg_mega') return raid.tier === 'legendary_mega';
    if (legFilter === 'special_form') return Boolean(raid.formId);
    if (legFilter === 'all') return true;
    return raid.regionId === legFilter;
  });

  const filteredMegaRaids = WEATHER_MEGA_RAIDS.filter((raid) => {
    if (megaFilter === 'ready') {
      return isRegionUnlocked(state, raid.regionId) && state.weatherByRegion[raid.regionId] === raid.weather;
    }
    if (megaFilter === 'missing') {
      return !state.ownedMegaStones.includes(raid.megaId);
    }
    return true;
  });

  return (
    <div className="flex flex-col gap-3 p-3 pb-4">
      {/* Header: Free Raid Entry & Supreme Gems */}
      <section className="poke-card-active rounded-2xl p-3 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="min-w-0">
            <div className="text-sm font-black text-amber-200 flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-orange-400 shrink-0" />
              传说神兽 & 天气 Mega 团体战
            </div>
            <div className="mt-0.5 text-[10px] text-slate-300 tabular-nums flex items-center gap-2 flex-wrap">
              <span className="text-purple-300 font-bold">💠 至尊宝石 {state.supremeGems}</span>
              <span>胜场 {state.stats.totalRaidsWon}</span>
            </div>
          </div>
          <div className="px-2.5 py-1.5 rounded-xl bg-emerald-500/18 border border-emerald-400/55 text-[10px] font-black text-emerald-200 shrink-0 whitespace-nowrap">
            ⚔️ 支持连刷
          </div>
        </div>

        {/* Master Ball Pity Gauge */}
        <div className="rounded-xl bg-black/35 border border-purple-400/35 px-2.5 py-1.5">
          <div className="flex items-center justify-between text-[9.5px] font-black mb-1">
            <span className="text-purple-200">🟣 大师球保底槽</span>
            <span
              className={
                masterGauge >= 100
                  ? 'text-amber-300 animate-pulse tabular-nums'
                  : 'text-slate-300 tabular-nums'
              }
            >
              {masterGauge}/100
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-900 border border-purple-400/30 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                masterGauge >= 100
                  ? 'bg-gradient-to-r from-purple-400 via-fuchsia-400 to-amber-300 animate-pulse shadow-[0_0_10px_rgba(251,191,36,0.75)]'
                  : 'bg-gradient-to-r from-purple-600 to-fuchsia-400'
              }`}
              style={{ width: `${masterGauge}%` }}
            />
          </div>
          {masterGauge >= 100 ? (
            <div className="mt-1 text-[9.5px] font-black text-amber-300 animate-pulse">
              已满格！下次传说/闪光团战 100% 必中捕获！
            </div>
          ) : (
            <div className="mt-0.5 text-[8.5px] text-slate-400">
              团战捕获失败每次 +5，满 100 必中捕获
            </div>
          )}
        </div>
      </section>

      {/* Daily Featured Legendary Raid Rotation */}
      <section className="rounded-2xl p-2.5 bg-gradient-to-r from-amber-950/60 via-slate-900 to-fuchsia-950/55 border border-amber-400/40">
        <div className="text-[10.5px] font-black text-amber-200 mb-1.5">
          🌟 今日限定传说轮换（每日 00:00 自动刷新）
        </div>
        <div className="grid grid-cols-2 gap-1.5 text-[9.5px]">
          {rewardBoostRaid && (
            <button
              type="button"
              onClick={() => jumpToLegendaryRaid(rewardBoostRaid)}
              className="p-1.5 rounded-xl bg-black/40 border border-amber-400/35 hover:border-amber-300/80 flex items-center gap-1.5 min-w-0 text-left transition active:scale-[0.98]"
            >
              <PokemonSprite speciesId={rewardBoostRaid.speciesId} megaId={rewardBoostRaid.megaId} formId={rewardBoostRaid.formId} size={32} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-amber-300 font-black truncate">🔥 今日 2× 奖励</span>
                  <span className="px-1 py-[0.5px] rounded bg-amber-400/20 border border-amber-300/45 text-[7.5px] font-black text-amber-100 shrink-0">
                    定位 →
                  </span>
                </div>
                <div className="text-white font-bold truncate">
                  {rewardBoostRaid.megaId
                    ? MEGA_FORMS[rewardBoostRaid.megaId].name
                    : rewardBoostRaid.formId
                      ? (SPECIAL_FORMS[rewardBoostRaid.formId]?.name ?? POKEDEX[rewardBoostRaid.speciesId]?.name)
                      : POKEDEX[rewardBoostRaid.speciesId]?.name}
                </div>
              </div>
            </button>
          )}
          {shinyBoostRaid && (
            <button
              type="button"
              onClick={() => jumpToLegendaryRaid(shinyBoostRaid)}
              className="p-1.5 rounded-xl bg-black/40 border border-fuchsia-400/35 hover:border-fuchsia-300/80 flex items-center gap-1.5 min-w-0 text-left transition active:scale-[0.98]"
            >
              <PokemonSprite speciesId={shinyBoostRaid.speciesId} megaId={shinyBoostRaid.megaId} formId={shinyBoostRaid.formId} size={32} shiny />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-fuchsia-300 font-black truncate">✨ 今日 3× 闪光</span>
                  <span className="px-1 py-[0.5px] rounded bg-fuchsia-400/20 border border-fuchsia-300/45 text-[7.5px] font-black text-fuchsia-100 shrink-0">
                    定位 →
                  </span>
                </div>
                <div className="text-white font-bold truncate">
                  {shinyBoostRaid.megaId
                    ? MEGA_FORMS[shinyBoostRaid.megaId].name
                    : shinyBoostRaid.formId
                      ? (SPECIAL_FORMS[shinyBoostRaid.formId]?.name ?? POKEDEX[shinyBoostRaid.speciesId]?.name)
                      : POKEDEX[shinyBoostRaid.speciesId]?.name}
                </div>
              </div>
            </button>
          )}
        </div>
      </section>

      {/* Daily Shiny Theme Raid Strip */}
      <section className="rounded-2xl p-2.5 bg-gradient-to-r from-fuchsia-950/55 via-slate-900 to-amber-950/55 border border-fuchsia-400/40">
        <div className="text-[10.5px] font-black text-fuchsia-200 mb-1.5">
          ✨ 今日高闪主题团战（25% 闪光率！）
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {dailyShinyRaids.map((raid) => {
            const sp = POKEDEX[raid.speciesId];
            const reg = REGION_MAP[raid.regionId];
            const canFight = partyRule.ok;
            const isLoopingThis =
              activeLoop?.kind === 'raid_shiny' && activeLoop.raidId === raid.id;
            return (
              <div
                key={raid.id}
                className="p-1.5 rounded-xl bg-black/45 border border-fuchsia-400/30 flex flex-col items-center text-center gap-0.5 min-w-0"
              >
                <PokemonSprite speciesId={raid.speciesId} shiny size={42} />
                <div className="text-[10px] font-black text-white truncate max-w-full">
                  {sp?.name}
                </div>
                <div className="text-[8.5px] text-slate-300 tabular-nums leading-tight">
                  Lv.{raid.level} · {reg.name.replace('地区', '')}
                </div>
                <div className="mt-1 flex flex-col gap-1 w-full">
                  <button
                    type="button"
                    disabled={!canFight}
                    onClick={() => onStartShinyRaid?.(raid.id)}
                    className={`w-full py-1 px-1 rounded-lg text-[8.5px] font-black transition active:scale-95 ${
                      canFight
                        ? 'bg-gradient-to-r from-fuchsia-400 to-amber-300 text-slate-950'
                        : 'bg-white/6 text-slate-500'
                    }`}
                  >
                    ✨ 讨伐
                  </button>
                  {onSetFarmLoopRaid &&
                    (isLoopingThis ? (
                      <button
                        type="button"
                        onClick={() => onSetFarmLoopRaid(null)}
                        className="w-full py-0.5 px-1 rounded-lg bg-rose-500/25 border border-rose-400/60 text-[8.5px] font-black text-rose-100 active:scale-95"
                      >
                        ⏹ 停刷
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canFight}
                        onClick={() =>
                          onSetFarmLoopRaid({ kind: 'raid_shiny', raidId: raid.id })
                        }
                        className={`w-full py-0.5 px-1 rounded-lg border text-[8.5px] font-black active:scale-95 ${
                          canFight
                            ? 'bg-amber-400/18 border-amber-400/55 text-amber-200'
                            : 'bg-white/5 border-white/10 text-slate-500'
                        }`}
                      >
                        🔁 连刷
                      </button>
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Boss Party Rule Status Bar */}
      <div
        className={`px-2.5 py-1.5 rounded-xl border text-[10px] font-bold flex items-center justify-between ${
          partyRule.ok
            ? 'bg-emerald-500/14 border-emerald-400/45 text-emerald-200'
            : 'bg-rose-500/16 border-rose-400/55 text-rose-200'
        }`}
      >
        <span>
          {partyRule.ok
            ? `✓ 队伍合规（传说 ${partyRule.legendaryCount}/1 · Mega ${partyRule.megaCount}/1）`
            : `⚠️ ${partyRule.reason}（请回「队伍」调整）`}
        </span>
      </div>

      {/* Sub-tab Switcher (+ Legendary filter row when on Legendary tab) */}
      <div className="sticky top-0 z-20 bg-[#0b101b]/95 backdrop-blur-md py-1 -mx-2.5 px-2.5 flex flex-col gap-1.5">
        <div className="grid grid-cols-5 gap-1 p-1 rounded-2xl bg-slate-900/90 border border-white/10">
          <button
            type="button"
            onClick={() => setTab('legendary')}
            className={`py-2 px-0.5 rounded-xl text-[9.5px] font-black whitespace-nowrap transition ${
              tab === 'legendary'
                ? 'bg-gradient-to-r from-purple-500/35 to-amber-500/30 border border-amber-400/50 text-amber-100'
                : 'text-slate-400'
            }`}
          >
            传说
          </button>
          <button
            type="button"
            onClick={() => setTab('mega')}
            className={`py-2 px-0.5 rounded-xl text-[9.5px] font-black whitespace-nowrap transition ${
              tab === 'mega'
                ? 'bg-gradient-to-r from-sky-500/30 to-purple-500/35 border border-sky-400/50 text-sky-100'
                : 'text-slate-400'
            }`}
          >
            Mega
          </button>
          <button
            type="button"
            onClick={() => setTab('world_boss')}
            className={`py-2 px-0.5 rounded-xl text-[9.5px] font-black whitespace-nowrap transition ${
              tab === 'world_boss'
                ? 'bg-gradient-to-r from-amber-500/40 via-yellow-400/30 to-orange-500/35 border border-amber-300/70 text-amber-100 shadow-[0_0_10px_rgba(251,191,36,0.25)]'
                : 'text-slate-400'
            }`}
          >
            世界Boss
          </button>
          <button
            type="button"
            onClick={() => setTab('tower')}
            className={`py-2 px-0.5 rounded-xl text-[9.5px] font-black whitespace-nowrap transition ${
              tab === 'tower'
                ? 'bg-gradient-to-r from-emerald-500/30 to-teal-500/30 border border-emerald-400/50 text-emerald-100'
                : 'text-slate-400'
            }`}
          >
            对战塔
          </button>
          <button
            type="button"
            onClick={() => setTab('elite')}
            className={`py-2 px-0.5 rounded-xl text-[9.5px] font-black whitespace-nowrap transition ${
              tab === 'elite'
                ? 'bg-gradient-to-r from-amber-500/35 to-rose-500/30 border border-rose-400/50 text-rose-100'
                : 'text-slate-400'
            }`}
          >
            终局
          </button>
        </div>

        {/* Region / Tier Filter Pills */}
        {tab === 'legendary' && (
          <div className="flex items-center gap-1 overflow-x-auto poke-scroll pb-0.5">
            <button
              type="button"
              onClick={() => setLegFilter('leg_mega')}
              className={`px-2 py-1 rounded-xl border text-[9.5px] font-black shrink-0 transition active:scale-95 ${
                legFilter === 'leg_mega'
                  ? 'bg-gradient-to-r from-orange-500/35 to-purple-500/35 border-amber-400/65 text-amber-100'
                  : 'bg-black/35 border-white/10 text-slate-300'
              }`}
            >
              🔥原始/Mega({legMegaCount})
            </button>
            <button
              type="button"
              onClick={() => setLegFilter('special_form')}
              className={`px-2 py-1 rounded-xl border text-[9.5px] font-black shrink-0 transition active:scale-95 ${
                legFilter === 'special_form'
                  ? 'bg-gradient-to-r from-cyan-500/35 to-fuchsia-500/35 border-cyan-300/65 text-cyan-100'
                  : 'bg-black/35 border-white/10 text-slate-300'
              }`}
            >
              🌀特殊形态({specialFormRaidCount})
            </button>
            <button
              type="button"
              onClick={() => setLegFilter('all')}
              className={`px-2 py-1 rounded-xl border text-[9.5px] font-black shrink-0 transition active:scale-95 ${
                legFilter === 'all'
                  ? 'bg-amber-400/22 border-amber-400/60 text-amber-100'
                  : 'bg-black/35 border-white/10 text-slate-400'
              }`}
            >
              全部({LEGENDARY_RAIDS.length})
            </button>
            {REGION_FILTERS.map((rf) => (
              <button
                key={rf.id}
                type="button"
                onClick={() => setLegFilter(rf.id)}
                className={`px-2 py-1 rounded-xl border text-[9.5px] font-bold shrink-0 transition active:scale-95 ${
                  legFilter === rf.id
                    ? 'bg-sky-500/25 border-sky-400/60 text-sky-100'
                    : 'bg-black/35 border-white/10 text-slate-400'
                }`}
              >
                {rf.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* LEGENDARY / MYTHICAL / ENDGAME MEGA RAIDS */}
      {tab === 'legendary' && (
        <div className="flex flex-col gap-2">

          {filteredLegendaryRaids.map((raid) => {
            const sp = POKEDEX[raid.speciesId];
            const mega = raid.megaId ? MEGA_FORMS[raid.megaId] : null;
            const specialForm = raid.formId ? SPECIAL_FORMS[raid.formId] : null;
            const reg = REGION_MAP[raid.regionId];
            const unlocked = raid.requiresKalosLeague
              ? kalosCleared
              : isRegionUnlocked(state, raid.regionId) &&
                getRegionBadges(state, raid.regionId) >= (raid.requiredBadges ?? 0);
            const caught = Boolean(state.pokedex[raid.speciesId]?.caught);
            const estCatch = computeCaptureChancePct(
              state,
              raid.speciesId,
              state.autoCatch.rareBall,
              { isRaid: true }
            );
            const cleared = state.raidTierCleared?.[raid.id] ?? -1;
            const selectedTier = tierMap[raid.id] ?? Math.min(5, Math.max(0, cleared + 1));
            const canFight = unlocked && partyRule.ok;
            const isLoopingThis =
              activeLoop?.kind === 'raid_legendary' &&
              activeLoop.raidId === raid.id &&
              ((activeLoop.tier ?? 0) === selectedTier || Boolean(activeLoop.autoClimbTier));
            const types = mega ? mega.types : specialForm ? specialForm.types : sp.types;
            const isDailyReward = raid.id === dailyFeatured.legendaryRaidId;
            const isDailyShiny = raid.id === dailyFeatured.shinyBoostRaidId;
            const primalBadge = raid.primalAbility ? PRIMAL_BADGE_MAP[raid.primalAbility] : null;
            const displayName = mega
              ? mega.name
              : raid.formId
                ? (SPECIAL_FORMS[raid.formId]?.name ?? sp.name)
                : sp.name;
            const advisorTarget = unlocked ? advisorTargetMap.get(`raid:${raid.id}`) : undefined;
            const winRatePct = advisorTarget ? getCachedWinRate(advisorTarget, selectedTier) : null;

            return (
              <div
                key={raid.id}
                id={`raid-card-${raid.id}`}
                className={`rounded-2xl p-2.5 border transition ${
                  raid.tier === 'legendary_mega'
                    ? 'bg-gradient-to-r from-purple-950/60 via-slate-900 to-amber-950/45 border-amber-400/55'
                    : raid.formId
                      ? 'bg-gradient-to-r from-cyan-950/55 via-slate-900 to-fuchsia-950/40 border-cyan-400/50'
                      : isDailyReward || isDailyShiny
                        ? 'bg-gradient-to-r from-amber-950/45 via-slate-900 to-fuchsia-950/35 border-amber-400/50'
                        : 'poke-card'
                } ${!unlocked ? 'opacity-55' : ''} ${
                  highlightedRaidId === raid.id
                    ? 'ring-2 ring-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.55)]'
                    : ''
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div className="p-1 rounded-xl bg-black/45 border border-white/10 shrink-0">
                    <PokemonSprite
                      speciesId={raid.speciesId}
                      megaId={raid.megaId}
                      formId={raid.formId}
                      shiny={isDailyShiny || selectedTier === 5}
                      size={56}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1 min-w-0 flex-wrap">
                        <span className="text-xs font-black text-white truncate">
                          {displayName}
                        </span>
                        <span className="text-[10px] font-bold text-amber-300 tabular-nums shrink-0">
                          Lv.{raid.level}
                        </span>
                        {raid.formId && (
                          <span className="px-1 py-[0.5px] rounded bg-cyan-500/25 border border-cyan-300/60 text-cyan-100 text-[8px] font-black shrink-0">
                            🌀 特殊形态
                          </span>
                        )}
                        {isDailyReward && (
                          <span className="px-1 py-[0.5px] rounded bg-amber-400 text-slate-950 text-[8px] font-black shrink-0">
                            今日2×奖
                          </span>
                        )}
                        {isDailyShiny && (
                          <span className="px-1 py-[0.5px] rounded bg-fuchsia-400 text-slate-950 text-[8px] font-black shrink-0">
                            ✨3×闪光
                          </span>
                        )}
                        {caught && (
                          <span className="px-1 py-[0.5px] rounded bg-emerald-500/20 text-emerald-300 text-[8px] font-bold shrink-0">
                            已收服
                          </span>
                        )}
                      </div>
                      <span className="text-[9.5px] text-slate-400 shrink-0">{reg.name}</span>
                    </div>

                    <div className="mt-1 flex items-center gap-1 flex-wrap">
                      {types.map((t) => (
                        <span
                          key={t}
                          className="px-1.5 py-[0.5px] rounded text-[8.5px] font-bold"
                          style={{ color: TYPE_META[t].color, backgroundColor: TYPE_META[t].bg }}
                        >
                          {TYPE_META[t].name}
                        </span>
                      ))}
                      {primalBadge && (
                        <span className={`px-1.5 py-[0.5px] rounded border text-[8px] font-black ${primalBadge.cls}`}>
                          {primalBadge.label}
                        </span>
                      )}
                      {raid.rageMoveName && (
                        <span className="px-1.5 py-[0.5px] rounded bg-rose-500/18 border border-rose-400/45 text-rose-200 text-[8px] font-bold">
                          狂暴技:{raid.rageMoveName}
                        </span>
                      )}
                      <span className="text-[9px] text-purple-300 font-semibold tabular-nums ml-auto">
                        预估捕获 {estCatch}%
                      </span>
                      {winRatePct !== null && (
                        <span
                          className={`px-1.5 py-[0.5px] rounded-full border text-[8.5px] font-black tabular-nums shrink-0 ${getWinRateBadgeCls(winRatePct)}`}
                        >
                          {`胜率 ${winRatePct}%`}
                        </span>
                      )}
                    </div>

                    <div className="mt-1 text-[9.5px] text-slate-300 leading-snug">
                      {raid.flavor}
                    </div>

                    {/* 6-Tier Elite I-V Selector */}
                    <div className="mt-1.5 grid grid-cols-6 gap-0.5">
                      {RAID_TIER_CONFIG.map((t) => {
                        const tierLocked = t.tier > 0 && cleared < t.tier - 1;
                        const tierCleared = t.tier <= cleared;
                        const isSel = selectedTier === t.tier;
                        return (
                          <button
                            key={t.tier}
                            type="button"
                            disabled={tierLocked}
                            onClick={() => handleSelectTier(raid.id, t.tier)}
                            className={`py-1 px-0.5 rounded-lg border text-[8.5px] font-black flex items-center justify-center gap-0.5 transition tabular-nums ${
                              isSel
                                ? t.tier === 5
                                  ? 'bg-amber-400/30 border-amber-300 text-amber-100'
                                  : 'bg-purple-500/32 border-purple-300 text-purple-100'
                                : tierCleared
                                  ? 'bg-emerald-500/14 border-emerald-400/45 text-emerald-200'
                                  : tierLocked
                                    ? 'bg-black/25 border-white/6 text-slate-600'
                                    : 'bg-black/35 border-white/12 text-slate-300'
                            }`}
                          >
                            <span className="truncate">{t.shortLabel}</span>
                            {tierCleared && !tierLocked && (
                              <Check className="w-2.5 h-2.5 shrink-0 text-emerald-300" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {selectedTier === 5 && (
                      <div className="mt-1 text-[9px] font-black text-amber-300">
                        ✨ E-V 首通必出闪光 {displayName} 捕获！
                      </div>
                    )}

                    <div className="mt-1.5 flex items-center justify-between gap-2 flex-wrap">
                      <div className="text-[9px] text-amber-200/90 tabular-nums">
                        +{raid.rewardCoins}金 · +{raid.rewardStardust}星尘
                        {raid.rewardSupremeGems > 0 && ` · +${raid.rewardSupremeGems}💠`}
                      </div>
                      <div className="flex items-center gap-1 flex-wrap justify-end shrink-0 ml-auto">
                        {unlocked && (
                          <button
                            type="button"
                            onClick={() => onQuickOptimizeForRaid?.(`raid:${raid.id}`, selectedTier)}
                            className="min-h-[34px] px-2.5 py-1.5 rounded-xl bg-sky-500/22 border border-sky-400/55 text-[10.5px] font-black text-sky-100 shrink-0 active:scale-95"
                          >
                            ⚡ 优化队
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!canFight}
                          onClick={() => onStartLegendaryRaid(raid.id, selectedTier)}
                          className={`min-h-[34px] px-3 py-1.5 rounded-xl text-[10.5px] font-black flex items-center gap-1 shrink-0 active:scale-95 ${
                            canFight
                              ? 'bg-gradient-to-r from-amber-400 to-rose-400 text-slate-950'
                              : 'bg-white/6 text-slate-500'
                          }`}
                        >
                          {!partyRule.ok ? (
                            <>限队超限</>
                          ) : !unlocked ? (
                            <>
                              <Lock className="w-3 h-3" />
                              {raid.requiresKalosLeague ? '通卡洛斯联盟' : `${raid.requiredBadges}徽章`}
                            </>
                          ) : (
                            <>🔥 讨伐</>
                          )}
                        </button>
                        {onSetFarmLoopRaid &&
                          (isLoopingThis ? (
                            <button
                              type="button"
                              onClick={() => onSetFarmLoopRaid(null)}
                              className="min-h-[34px] px-2.5 py-1.5 rounded-xl bg-rose-500/25 border border-rose-400/60 text-[10.5px] font-black text-rose-100 shrink-0 active:scale-95"
                            >
                              ⏹ 停刷
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={!canFight}
                                onClick={() =>
                                  onSetFarmLoopRaid({
                                    kind: 'raid_legendary',
                                    raidId: raid.id,
                                    tier: selectedTier,
                                  })
                                }
                                className={`min-h-[34px] px-2.5 py-1.5 rounded-xl border text-[10.5px] font-black shrink-0 active:scale-95 ${
                                  canFight
                                    ? 'bg-amber-400/18 border-amber-400/55 text-amber-200'
                                    : 'bg-white/5 border-white/10 text-slate-500'
                                }`}
                              >
                                🔁 连刷
                              </button>
                              {cleared < 5 && (
                                <button
                                  type="button"
                                  disabled={!canFight}
                                  onClick={() =>
                                    onSetFarmLoopRaid({
                                      kind: 'raid_legendary',
                                      raidId: raid.id,
                                      tier: selectedTier,
                                      autoClimbTier: true,
                                    })
                                  }
                                  className={`px-2 py-1.5 rounded-xl border text-[9.5px] font-black shrink-0 active:scale-95 ${
                                    canFight
                                      ? 'bg-purple-500/24 border-purple-400/60 text-purple-100'
                                      : 'bg-white/5 border-white/10 text-slate-500'
                                  }`}
                                >
                                  ⬆ 升阶连刷
                                </button>
                              )}
                            </>
                          ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CHAPTER WEATHER MEGA STONE RAIDS */}
      {tab === 'mega' && (
        <div className="flex flex-col gap-2">
          <div className="px-2.5 py-2 rounded-xl bg-sky-950/40 border border-sky-400/35 text-[10px] text-sky-100 leading-snug">
            💎 当对应地区的实时天气与下方要求一致时即可开启 Mega 石团体战！击败直接获得进化石（不消耗精灵球），可给队伍中对应宝可梦激活超级进化！
          </div>
          <div className="flex items-center gap-1">
            {(
              [
                ['all', `全部(${WEATHER_MEGA_RAIDS.length})`],
                ['ready', '当前天气可打'],
                ['missing', '未拥有石'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setMegaFilter(k)}
                className={`px-2.5 py-1 rounded-xl border text-[9.5px] font-black transition active:scale-95 ${
                  megaFilter === k
                    ? 'bg-sky-500/25 border-sky-400/60 text-sky-100'
                    : 'bg-black/35 border-white/10 text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {filteredMegaRaids.length === 0 ? (
            <div className="poke-card rounded-2xl p-4 text-center text-[11px] text-slate-400">
              当前筛选下暂无 Mega 石团体战
            </div>
          ) : filteredMegaRaids.map((raid) => {
            const mega = MEGA_FORMS[raid.megaId];
            const reg = REGION_MAP[raid.regionId];
            const regUnlocked = isRegionUnlocked(state, raid.regionId);
            const curWeather = state.weatherByRegion[raid.regionId];
            const weatherMatches = curWeather === raid.weather;
            const owned = state.ownedMegaStones.includes(raid.megaId);
            const reqMeta = WEATHER_META[raid.weather];
            const canFight = partyRule.ok && regUnlocked && weatherMatches;
            const isLoopingThis =
              activeLoop?.kind === 'raid_mega' && activeLoop.raidId === raid.id;
            const advisorTarget = advisorTargetMap.get(`mega_raid:${raid.id}`);
            const winRatePct = advisorTarget ? getCachedWinRate(advisorTarget) : null;

            return (
              <div
                key={raid.id}
                id={`mega-raid-card-${raid.id}`}
                className={`rounded-2xl p-2.5 border transition ${
                  weatherMatches && regUnlocked
                    ? 'poke-card-active'
                    : 'poke-card opacity-80'
                } ${
                  highlightedRaidId === raid.id
                    ? 'ring-2 ring-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.55)]'
                    : ''
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="p-1 rounded-xl bg-black/45 border border-white/10 shrink-0">
                    <PokemonSprite speciesId={raid.speciesId} megaId={raid.megaId} size={52} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-black text-white truncate">
                        {mega.name} <span className="text-amber-300 text-[10px]">Lv.{raid.level}</span>
                      </span>
                      {owned && (
                        <span className="px-1.5 py-[0.5px] rounded bg-emerald-500/20 text-emerald-300 text-[8.5px] font-bold flex items-center gap-0.5 shrink-0">
                          <Check className="w-2.5 h-2.5" />
                          已获石
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[9.5px] text-purple-200 font-bold flex items-center gap-1.5 flex-wrap">
                      <span className="flex items-center gap-1">
                        <Gem className="w-3 h-3" />
                        掉落：{mega.stoneName}
                      </span>
                      {winRatePct !== null && (
                        <span
                          className={`px-1.5 py-[0.5px] rounded-full border text-[8.5px] font-black tabular-nums shrink-0 ${getWinRateBadgeCls(winRatePct)}`}
                        >
                          {`胜率 ${winRatePct}%`}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-1.5 flex-wrap">
                      <span className="text-[9.5px]" style={{ color: reqMeta.color }}>
                        {reg.name} · 需 {reqMeta.icon} {reqMeta.name}
                        {weatherMatches ? ' ✓已就绪' : `（当前${WEATHER_META[curWeather].name}）`}
                      </span>
                      <div className="flex items-center gap-1 flex-wrap justify-end shrink-0 ml-auto">
                        {advisorTarget && (
                          <button
                            type="button"
                            onClick={() => onQuickOptimizeForRaid?.(`mega:${raid.id}`)}
                            className="px-2 py-1 rounded-lg bg-sky-500/20 border border-sky-400/55 text-[9px] font-black text-sky-200 active:scale-95"
                          >
                            ⚡ 优化队
                          </button>
                        )}
                        {regUnlocked && !weatherMatches && (
                          <button
                            type="button"
                            disabled={state.stardust < 35}
                            onClick={() =>
                              onSummonExactWeather
                                ? onSummonExactWeather(raid.regionId, raid.weather)
                                : onSummonWeather(raid.regionId)
                            }
                            className="px-2 py-1 rounded-lg bg-sky-500/20 border border-sky-400/45 disabled:opacity-40 text-[9px] font-bold text-sky-200 flex items-center gap-0.5"
                          >
                            <CloudLightning className="w-2.5 h-2.5" />
                            召唤{reqMeta.name}(35星尘)
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!canFight}
                          onClick={() => onStartMegaRaid(raid.id)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-black active:scale-95 ${
                            canFight
                              ? 'bg-gradient-to-r from-sky-400 to-purple-400 text-slate-950'
                              : 'bg-white/6 text-slate-500'
                          }`}
                        >
                          {!partyRule.ok ? '限队超限' : !regUnlocked ? '未解锁地区' : weatherMatches ? '💎 挑战' : '等天气'}
                        </button>
                        {onSetFarmLoopRaid &&
                          (isLoopingThis ? (
                            <button
                              type="button"
                              onClick={() => onSetFarmLoopRaid(null)}
                              className="px-2 py-1 rounded-lg bg-rose-500/25 border border-rose-400/60 text-[9.5px] font-black text-rose-100 active:scale-95"
                            >
                              ⏹ 停刷
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!canFight}
                              onClick={() =>
                                onSetFarmLoopRaid({ kind: 'raid_mega', raidId: raid.id })
                              }
                              className={`px-2 py-1 rounded-lg border text-[9.5px] font-black active:scale-95 ${
                                canFight
                                  ? 'bg-amber-400/18 border-amber-400/55 text-amber-200'
                                  : 'bg-white/5 border-white/10 text-slate-500'
                              }`}
                            >
                              🔁 连刷
                            </button>
                          ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* WORLD BOSS: ARCEUS */}
      {tab === 'world_boss' && (
        <WorldBossPanel
          state={state}
          onAttackWorldBoss={onAttackWorldBoss}
          onThrowWorldBossBall={onThrowWorldBossBall}
          onChallengeArceusElite={onChallengeArceusElite}
        />
      )}

      {/* BATTLE TOWER */}
      {tab === 'tower' && (
        <BattleTowerPanel
          state={state}
          onStartTower={onStartTower}
          onFightFloor={onFightTowerFloor}
          onClimbBatch={onClimbTowerBatch}
          onEmergencyHeal={onEmergencyHealTower}
          onBuyBpItem={onBuyBpItem}
        />
      )}

      {/* POST-KALOS ELITE TIERS */}
      {tab === 'elite' && (
        <EliteTiersPanel
          state={state}
          onStartEliteChallenge={onStartEliteChallenge}
        />
      )}
    </div>
  );
}
