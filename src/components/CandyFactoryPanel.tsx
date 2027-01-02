import { BarChart3, Candy, Sparkles, TrendingUp, Warehouse, Zap } from 'lucide-react';
import { useMemo, useState } from 'react';
import { MEGA_FORMS, POKEDEX } from '../data/pokedex';
import { ROUTE_MAP } from '../data/regions';
import { SPECIAL_FORMS } from '../data/specialForms';
import {
  CANDY_MAX_LEVEL,
  SHINY_DEX_TIERS,
  estimateFarmingRates,
  getCandyProductionIntervalMs,
  getCandyStorageCap,
  getCandyUpgradeCost,
  getExpCandyGain,
  getShinyDexBonus,
} from '../engine/candyFactory';
import {
  BLOC_BOSS_MAX_CLEARS_PER_DAY,
  CANDY_RUN_MAX_FLOOR,
  challengeBlocBoss,
  climbCandyRunBatch,
  fightCandyRunFloor,
  getTodayBlocBoss,
  isCandyRunUnlocked,
  pickRecommendedBlocBossTeam,
} from '../engine/candyRun';
import { getTodayDateKey } from '../engine/missions';
import { expForLevel, getCurrentLevelCap } from '../engine/stats';
import type { GameState, OwnedPokemon } from '../types/game';
import { MaxCandyFeedModal } from './MaxCandyFeedModal';
import { PokemonSprite } from './PokemonSprite';

interface CandyFactoryPanelProps {
  state: GameState;
  onUpgradeFactory: (kind: 'speed' | 'storage') => void;
  onFeedCandy: (uid: string, candyType: 'rare' | 'exp') => void;
  onFeedCandyBulk?: (uid: string, candyType: 'rare' | 'exp') => void;
  onUpdateState?: (nextState: GameState) => void;
}

function formatRate(value: number): string {
  if (value >= 1_000_000) return `${(value / 10_000).toFixed(0)}万`;
  if (value >= 100_000) return `${(value / 10_000).toFixed(1)}万`;
  return value.toLocaleString('zh-CN');
}

function formatCoins(value: number): string {
  if (value >= 100_000) return `${(value / 10_000).toFixed(1)}万`;
  return value.toLocaleString('zh-CN');
}

function getPokemonDisplayName(mon: OwnedPokemon): string {
  if (mon.formId && SPECIAL_FORMS[mon.formId]) return SPECIAL_FORMS[mon.formId].name;
  if (mon.megaId && MEGA_FORMS[mon.megaId]) return MEGA_FORMS[mon.megaId].name;
  return POKEDEX[mon.speciesId]?.name ?? `#${mon.speciesId}`;
}

export function CandyFactoryPanel({
  state,
  onUpgradeFactory,
  onFeedCandy,
  onFeedCandyBulk,
  onUpdateState,
}: CandyFactoryPanelProps) {
  const [feedScope, setFeedScope] = useState<'party' | 'all'>('party');
  const [factoryTab, setFactoryTab] = useState<'idle' | 'run' | 'bloc'>('idle');
  const [maxFeedMonUid, setMaxFeedMonUid] = useState<string | null>(null);
  const [runToast, setRunToast] = useState<string | null>(null);

  const shinyBonus = useMemo(() => getShinyDexBonus(state), [state]);
  const rates = useMemo(() => estimateFarmingRates(state), [state]);
  const levelCap = getCurrentLevelCap(state);
  const expGain = getExpCandyGain(levelCap);
  const expGainLabel = expGain >= 10000 ? `${(expGain / 10000).toFixed(1)}万` : String(expGain);

  const cf = state.candyFactory ?? {
    speedLevel: 0,
    storageLevel: 0,
    rareCandies: 0,
    expCandies: 0,
    progressMs: 0,
    totalProduced: 0,
  };

  const intervalMs = Math.max(
    15_000,
    Math.round(getCandyProductionIntervalMs(cf.speedLevel) / shinyBonus.statMult)
  );
  const storageCap = getCandyStorageCap(cf.storageLevel);
  const candiesPerHour = (3_600_000 / intervalMs) * 1.12;
  const storageHours = storageCap / candiesPerHour;
  const totalStock = cf.rareCandies + cf.expCandies;
  const isFull = totalStock >= storageCap;
  const clampedProgressMs = isFull ? intervalMs : Math.min(intervalMs, Math.max(0, cf.progressMs));
  const progressPct = Math.round((clampedProgressMs / intervalMs) * 100);
  const secondsLeft = Math.max(0, (intervalMs - clampedProgressMs) / 1000);

  const speedMaxed = cf.speedLevel >= CANDY_MAX_LEVEL;
  const storageMaxed = cf.storageLevel >= CANDY_MAX_LEVEL;
  const speedCost = getCandyUpgradeCost('speed', cf.speedLevel);
  const storageCost = getCandyUpgradeCost('storage', cf.storageLevel);
  const canUpgradeSpeed = !speedMaxed && state.coins >= speedCost;
  const canUpgradeStorage = !storageMaxed && state.coins >= storageCost;

  const route = ROUTE_MAP[state.activeRouteId] ?? ROUTE_MAP.kanto_r1;
  const partySet = useMemo(() => new Set(state.partyUids), [state.partyUids]);

  const hasLuckyEgg = state.activeBerry === 'lucky_egg' && state.activeBerryRemaining > 0;
  const eliteTier = Math.min(5, Math.max(0, state.elite?.highestTierCleared ?? 0));

  const shinyProgressPct = useMemo(() => {
    if (shinyBonus.nextTarget === null) return 100;
    const prevThreshold =
      shinyBonus.tierIndex >= 0 ? SHINY_DEX_TIERS[shinyBonus.tierIndex].threshold : 0;
    const span = Math.max(1, shinyBonus.nextTarget - prevThreshold);
    return Math.min(100, Math.max(0, Math.round(((shinyBonus.shinyCount - prevThreshold) / span) * 100)));
  }, [shinyBonus]);

  const displayedMons = useMemo(() => {
    if (feedScope === 'party') {
      const map = new Map(state.collection.map((p) => [p.uid, p]));
      return state.partyUids
        .map((uid) => map.get(uid))
        .filter((p): p is OwnedPokemon => Boolean(p));
    }
    return [...state.collection].sort((a, b) => {
      const aParty = partySet.has(a.uid) ? 0 : 1;
      const bParty = partySet.has(b.uid) ? 0 : 1;
      if (aParty !== bParty) return aParty - bParty;
      if (b.level !== a.level) return b.level - a.level;
      return a.speciesId - b.speciesId;
    });
  }, [feedScope, partySet, state.collection, state.partyUids]);

  const nextSpeedSec = (getCandyProductionIntervalMs(Math.min(CANDY_MAX_LEVEL, cf.speedLevel + 1)) / 1000).toFixed(1);
  const nextStorageCap = getCandyStorageCap(Math.min(CANDY_MAX_LEVEL, cf.storageLevel + 1));
  const candyRunUnlocked = isCandyRunUnlocked(state);
  const curRunFloor = Math.max(1, cf.candyRunCurrentFloor ?? 1);
  const bestRunFloor = cf.candyRunBestFloor ?? 0;
  const blocBoss = useMemo(() => getTodayBlocBoss(), []);
  const blocClearsUsed =
    cf.blocBossDateKey === getTodayDateKey() ? (cf.blocBossClearsToday ?? 0) : 0;
  const blocClearsLeft = Math.max(0, BLOC_BOSS_MAX_CLEARS_PER_DAY - blocClearsUsed);
  const blocTeamUids = useMemo(() => pickRecommendedBlocBossTeam(state), [state]);
  const maxFeedMon = maxFeedMonUid
    ? (state.collection.find((p) => p.uid === maxFeedMonUid) ?? null)
    : null;

  return (
    <div className="flex flex-col gap-3">
      {/* 3-Tab Switcher: Idle Factory / Candy Run / Bloc Boss */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-900/90 border border-white/10">
        <button
          type="button"
          onClick={() => setFactoryTab('idle')}
          className={`py-2 rounded-xl text-[10.5px] font-black transition active:scale-95 ${
            factoryTab === 'idle'
              ? 'bg-cyan-500/25 border border-cyan-400/60 text-cyan-100'
              : 'text-slate-400'
          }`}
        >
          🏭 挂机喂糖
        </button>
        <button
          type="button"
          onClick={() => setFactoryTab('run')}
          className={`py-2 rounded-xl text-[10.5px] font-black transition active:scale-95 ${
            factoryTab === 'run'
              ? 'bg-amber-400/25 border border-amber-300/60 text-amber-100'
              : 'text-slate-400'
          }`}
        >
          🍬 糖果闯关
        </button>
        <button
          type="button"
          onClick={() => setFactoryTab('bloc')}
          className={`py-2 rounded-xl text-[10.5px] font-black transition active:scale-95 ${
            factoryTab === 'bloc'
              ? 'bg-pink-500/25 border border-pink-400/60 text-pink-100'
              : 'text-slate-400'
          }`}
        >
          🧁 甜点Boss
        </button>
      </div>

      {runToast && (
        <div className="rounded-xl px-3 py-2 border border-amber-300/50 bg-amber-500/15 text-[10.5px] font-bold text-amber-100">
          {runToast}
        </div>
      )}

      {factoryTab === 'run' && (
        <section className="poke-card rounded-2xl p-3 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-amber-200">🍬 糖果工厂闯关</h3>
              <p className="text-[10px] text-slate-400 mt-0.5">
                6人无尽爬塔（{CANDY_RUN_MAX_FLOOR}层）· 60层起敌人升阶 · 产 XL/BIG 经验糖
              </p>
            </div>
            <span className="px-2 py-1 rounded-xl bg-amber-400/20 border border-amber-300/55 text-[10px] font-black text-amber-100 tabular-nums shrink-0">
              最高 {bestRunFloor} 层
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-center tabular-nums">
            <div className="rounded-xl bg-black/40 border border-white/8 p-2">
              <div className="text-[9px] text-slate-400">当前层</div>
              <div className="text-sm font-black text-white">F{curRunFloor}</div>
            </div>
            <div className="rounded-xl bg-black/40 border border-white/8 p-2">
              <div className="text-[9px] text-slate-400">XL 糖果</div>
              <div className="text-sm font-black text-cyan-200">{cf.expCandiesXL ?? 0}</div>
            </div>
            <div className="rounded-xl bg-black/40 border border-white/8 p-2">
              <div className="text-[9px] text-slate-400">BIG 糖果</div>
              <div className="text-sm font-black text-amber-200">{cf.expCandiesBig ?? 0}</div>
            </div>
          </div>

          {!candyRunUnlocked ? (
            <div className="rounded-xl bg-black/40 border border-white/10 p-3 text-center text-[11px] text-slate-400">
              🔒 通关丰缘联盟或集齐 24 枚徽章后解锁
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  const res = fightCandyRunFloor(state);
                  onUpdateState?.(res.state);
                  setRunToast(
                    res.won
                      ? `✅ 通关第 ${res.floor} 层！XL×${res.xlGained}${res.bigGained ? ` · BIG×${res.bigGained}` : ''}`
                      : `❌ 第 ${res.floor} 层失利，调整阵容后再战`
                  );
                }}
                className="py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 text-[11px] font-black active:scale-95"
              >
                ⚔️ 挑战第 {curRunFloor} 层
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = climbCandyRunBatch(state, 10);
                  onUpdateState?.(res.state);
                  setRunToast(
                    res.cleared > 0
                      ? `⚡ 连爬 ${res.cleared} 层！XL×${res.xlGained}${res.bigGained ? ` · BIG×${res.bigGained}` : ''}`
                      : `❌ 当前层暂未攻破`
                  );
                }}
                className="py-2.5 rounded-xl bg-gradient-to-r from-sky-400 to-cyan-300 text-slate-950 text-[11px] font-black active:scale-95"
              >
                ⚡ 连爬 10 层
              </button>
            </div>
          )}
        </section>
      )}

      {factoryTab === 'bloc' && (
        <section className="poke-card rounded-2xl p-3 flex flex-col gap-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-pink-200">🧁 {blocBoss.name}</h3>
              <p className="text-[10px] text-slate-300 mt-0.5">
                今日偏好：{blocBoss.flavorLabel} · 10人围攻产出🌈彩虹方块（免费改性格）
              </p>
            </div>
            <span className="px-2 py-1 rounded-xl bg-pink-500/20 border border-pink-400/50 text-[10px] font-black text-pink-100 tabular-nums shrink-0">
              剩 {blocClearsLeft}/{BLOC_BOSS_MAX_CLEARS_PER_DAY} 次
            </span>
          </div>

          <div className="flex items-center justify-between px-2.5 py-2 rounded-xl bg-black/35 border border-white/10 text-[10.5px]">
            <span className="text-slate-300">🌈 持有彩虹能量方块</span>
            <span className="font-black text-amber-200 tabular-nums">
              {cf.rainbowPokeblocks ?? 0} 颗
            </span>
          </div>

          <div className="grid grid-cols-5 gap-1">
            {blocTeamUids.map((uid) => {
              const mon = state.collection.find((p) => p.uid === uid);
              if (!mon) return null;
              return (
                <div
                  key={uid}
                  className="rounded-xl p-1 bg-black/40 border border-white/8 flex flex-col items-center"
                >
                  <PokemonSprite
                    speciesId={mon.speciesId}
                    megaId={mon.megaId}
                    formId={mon.formId}
                    shiny={Boolean(mon.shiny && !mon.useNormalVisual)}
                    size={34}
                  />
                  <span className="text-[8px] text-slate-300 tabular-nums">L{mon.level}</span>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            disabled={blocClearsLeft <= 0 || blocTeamUids.length === 0}
            onClick={() => {
              const res = challengeBlocBoss(state, blocTeamUids);
              onUpdateState?.(res.state);
              setRunToast(
                res.won
                  ? `🎉 击败甜点Boss！彩虹方块+1 · MVP【${res.mvpName}】口味+5`
                  : `❌ 伤害不足，提升战力或能量方块后再战`
              );
            }}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-pink-400 via-amber-300 to-sky-400 disabled:opacity-40 text-slate-950 text-[11px] font-black active:scale-[0.98]"
          >
            {blocClearsLeft > 0 ? `⚔️ 10人围攻甜点 Boss（剩 ${blocClearsLeft} 次）` : '今日 3 次已用完'}
          </button>
        </section>
      )}

      {factoryTab === 'idle' && (
        <>
      {/* 1. 闪光图鉴收藏进度（加速糖果工坊，不影响战斗数值） */}
      <section className="poke-card-active rounded-2xl p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
            <h3 className="text-[13px] font-black text-amber-200 truncate">
              ✨ 闪光图鉴收藏进度
            </h3>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/45 text-[11px] font-black text-amber-200 tabular-nums shrink-0">
            糖果产速 +{shinyBonus.bonusPct}%
          </span>
        </div>

        <div className="mt-2 flex items-baseline justify-between text-[11px]">
          <span className="text-slate-300 tabular-nums">
            闪光种类 <strong className="text-amber-300 text-xs">{shinyBonus.shinyCount}</strong>
          </span>
          <span className="text-slate-400 tabular-nums">
            {shinyBonus.nextTarget !== null
              ? `距下一阶 ${shinyBonus.shinyCount}/${shinyBonus.nextTarget}`
              : '已达最高阶收藏！'}
          </span>
        </div>

        <div className="mt-1.5 h-2 rounded-full bg-slate-900/90 border border-slate-700/60 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-300 transition-all duration-300"
            style={{ width: `${shinyProgressPct}%` }}
          />
        </div>

        <div className="mt-2.5 grid grid-cols-5 gap-1">
          {SHINY_DEX_TIERS.map((tier, idx) => {
            const reached = idx <= shinyBonus.tierIndex;
            const isNext = idx === shinyBonus.tierIndex + 1;
            return (
              <div
                key={tier.threshold}
                className={`rounded-lg py-1 px-0.5 text-center border tabular-nums transition-colors ${
                  reached
                    ? 'bg-amber-400/20 border-amber-300/60 text-amber-200'
                    : isNext
                      ? 'bg-slate-800/90 border-sky-400/50 text-sky-200'
                      : 'bg-slate-900/70 border-slate-700/50 text-slate-500'
                }`}
              >
                <div className="text-[10px] font-black leading-tight">{tier.threshold}</div>
                <div className="text-[8.5px] leading-tight opacity-90">+{tier.bonusPct}%</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. 当前路线实时挂机效率 */}
      <section className="poke-card rounded-2xl p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <BarChart3 className="w-4 h-4 text-sky-300 shrink-0" />
            <h3 className="text-[13px] font-black text-slate-100 truncate">
              📊 当前路线实时挂机效率
            </h3>
          </div>
          <span className="text-[10px] font-bold text-sky-300 truncate max-w-[130px]">
            {route.name}
          </span>
        </div>

        <div className="mt-2.5 grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 px-2 py-2 text-center">
            <div className="text-[9.5px] font-bold text-amber-200/80">金币/时</div>
            <div className="mt-0.5 text-sm font-black text-amber-300 tabular-nums">
              {formatRate(rates.coinsPerHour)}
            </div>
          </div>
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/25 px-2 py-2 text-center">
            <div className="text-[9.5px] font-bold text-emerald-200/80">经验/时</div>
            <div className="mt-0.5 text-sm font-black text-emerald-300 tabular-nums">
              {formatRate(rates.expPerHour)}
            </div>
          </div>
          <div className="rounded-xl bg-sky-500/10 border border-sky-400/25 px-2 py-2 text-center">
            <div className="text-[9.5px] font-bold text-sky-200/80">连胜/时</div>
            <div className="mt-0.5 text-sm font-black text-sky-300 tabular-nums">
              {formatRate(rates.battlesPerHour)}
            </div>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap gap-1 text-[9.5px] tabular-nums">
          <span className="px-1.5 py-0.5 rounded-md bg-slate-800/80 border border-slate-700/60 text-slate-300">
            <TrendingUp className="w-2.5 h-2.5 inline mr-0.5 -mt-0.5 text-sky-300" />
            倍速 {state.gameSpeed}×
          </span>
          {eliteTier > 0 && (
            <span className="px-1.5 py-0.5 rounded-md bg-purple-500/15 border border-purple-400/35 text-purple-200">
              精英金币 +{eliteTier * 20}%
            </span>
          )}
          {hasLuckyEgg && (
            <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/35 text-emerald-200">
              幸运蛋 ×1.5
            </span>
          )}
        </div>
      </section>

      {/* 3. 糖果工坊 */}
      <section className="poke-card rounded-2xl p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Candy className="w-4 h-4 text-pink-300 shrink-0" />
            <h3 className="text-[13px] font-black text-pink-200">🍬 糖果工坊</h3>
          </div>
          <span className="text-[10px] text-slate-400 tabular-nums">
            累计产出 {cf.totalProduced}
          </span>
        </div>

        {/* Stock badges */}
        <div className="mt-2 grid grid-cols-3 gap-1.5 text-center tabular-nums">
          <div className="rounded-xl bg-fuchsia-500/12 border border-fuchsia-400/30 py-1.5 px-1">
            <div className="text-[9px] text-fuchsia-200/80 font-bold">🍬 神奇糖果</div>
            <div className="text-sm font-black text-fuchsia-200">{cf.rareCandies}</div>
          </div>
          <div className="rounded-xl bg-cyan-500/12 border border-cyan-400/30 py-1.5 px-1">
            <div className="text-[9px] text-cyan-200/80 font-bold">🍭 经验糖果</div>
            <div className="text-sm font-black text-cyan-200">{cf.expCandies}</div>
          </div>
          <div
            className={`rounded-xl border py-1.5 px-1 ${
              isFull
                ? 'bg-rose-500/15 border-rose-400/45 text-rose-200'
                : 'bg-slate-800/80 border-slate-700/60 text-slate-200'
            }`}
          >
            <div className="text-[9px] opacity-80 font-bold">容量</div>
            <div className="text-sm font-black">
              {totalStock}/{storageCap}
            </div>
          </div>
        </div>

        {/* Production progress bar */}
        <div className="mt-2.5">
          <div className="flex items-center justify-between text-[10px] tabular-nums mb-1">
            <span className="text-slate-300 font-bold">
              {isFull ? '仓库已满 · 暂停生产' : `生产进度 ${progressPct}%`}
            </span>
            <span className={isFull ? 'text-rose-300 font-bold' : 'text-pink-200 font-bold'}>
              {isFull ? '请先投喂' : `${secondsLeft.toFixed(1)}s 后产出`}
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-900/90 border border-slate-700/70 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-200 ${
                isFull
                  ? 'bg-rose-400/80'
                  : 'bg-gradient-to-r from-pink-400 via-fuchsia-400 to-cyan-300'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="mt-1 flex items-center justify-between gap-2 text-[9.5px] text-slate-400 tabular-nums">
            <span>每次产出 1 颗经验糖果，额外 12% 概率产出 1 颗神奇糖果</span>
            <span className="shrink-0 text-cyan-300/90 font-bold">
              {`约 ${storageHours.toFixed(1)} 小时满仓`}
            </span>
          </div>
        </div>

        {/* Upgrades */}
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!canUpgradeSpeed}
            onClick={() => onUpgradeFactory('speed')}
            className={`rounded-xl px-2.5 py-2 border text-left transition-all active:scale-[0.98] ${
              canUpgradeSpeed
                ? 'bg-pink-500/18 border-pink-400/50 text-pink-100 hover:bg-pink-500/25'
                : 'bg-slate-900/70 border-slate-700/50 text-slate-500 cursor-not-allowed'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-black flex items-center gap-1">
                <Zap className="w-3 h-3 text-pink-300" />
                升级产速
              </span>
              <span className="text-[9.5px] tabular-nums opacity-85">
                Lv.{cf.speedLevel}/{CANDY_MAX_LEVEL}
              </span>
            </div>
            <div className="mt-0.5 text-[9.5px] tabular-nums opacity-90">
              {speedMaxed
                ? `${(intervalMs / 1000).toFixed(1)}s · 已满级`
                : `${(intervalMs / 1000).toFixed(1)}s → ${nextSpeedSec}s`}
            </div>
            <div className="mt-0.5 text-[10px] font-bold text-amber-300 tabular-nums">
              {speedMaxed ? 'MAX' : `🪙 ${formatCoins(speedCost)}`}
            </div>
          </button>

          <button
            type="button"
            disabled={!canUpgradeStorage}
            onClick={() => onUpgradeFactory('storage')}
            className={`rounded-xl px-2.5 py-2 border text-left transition-all active:scale-[0.98] ${
              canUpgradeStorage
                ? 'bg-cyan-500/18 border-cyan-400/50 text-cyan-100 hover:bg-cyan-500/25'
                : 'bg-slate-900/70 border-slate-700/50 text-slate-500 cursor-not-allowed'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-black flex items-center gap-1">
                <Warehouse className="w-3 h-3 text-cyan-300" />
                升级仓库
              </span>
              <span className="text-[9.5px] tabular-nums opacity-85">
                Lv.{cf.storageLevel}/{CANDY_MAX_LEVEL}
              </span>
            </div>
            <div className="mt-0.5 text-[9.5px] tabular-nums opacity-90">
              {storageMaxed ? `上限 ${storageCap} · 已满级` : `${storageCap} → ${nextStorageCap}`}
            </div>
            <div className="mt-0.5 text-[10px] font-bold text-amber-300 tabular-nums">
              {storageMaxed ? 'MAX' : `🪙 ${formatCoins(storageCost)}`}
            </div>
          </button>
        </div>
      </section>

      {/* 4. 快捷投喂列表 */}
      <section className="poke-card rounded-2xl p-3">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="min-w-0">
            <h3 className="text-[13px] font-black text-slate-100">快捷投喂列表</h3>
            <div className="text-[9.5px] text-slate-400 tabular-nums">
              当前等级上限 Lv.{levelCap} · 投喂后可自动进化
            </div>
          </div>
          <div className="flex rounded-xl bg-slate-900/90 border border-slate-700/70 p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setFeedScope('party')}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors ${
                feedScope === 'party'
                  ? 'bg-amber-400/20 text-amber-200 border border-amber-300/40'
                  : 'text-slate-400 border border-transparent'
              }`}
            >
              出战队伍
            </button>
            <button
              type="button"
              onClick={() => setFeedScope('all')}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors ${
                feedScope === 'all'
                  ? 'bg-sky-400/20 text-sky-200 border border-sky-300/40'
                  : 'text-slate-400 border border-transparent'
              }`}
            >
              全部宝可梦
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2 max-h-[340px] overflow-y-auto poke-scroll pr-0.5">
          {displayedMons.length === 0 ? (
            <div className="py-6 text-center text-[11px] text-slate-500">暂无可投喂的宝可梦</div>
          ) : (
            displayedMons.map((mon) => {
              const name = getPokemonDisplayName(mon);
              const atCap = mon.level >= levelCap;
              const needExp = expForLevel(mon.level);
              const expPct = atCap
                ? 100
                : Math.min(100, Math.max(0, Math.round((mon.exp / Math.max(1, needExp)) * 100)));
              const canRare = !atCap && cf.rareCandies > 0;
              const canExp = !atCap && cf.expCandies > 0;

              return (
                <div
                  key={mon.uid}
                  className="rounded-xl bg-slate-900/75 border border-slate-700/55 p-2 flex items-center gap-2"
                >
                  <PokemonSprite
                    speciesId={mon.speciesId}
                    megaId={mon.megaId}
                    formId={mon.formId}
                    shiny={Boolean(mon.shiny && !mon.useNormalVisual)}
                    size={40}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="text-[11.5px] font-bold text-slate-100 truncate">
                        {name}
                      </span>
                      {partySet.has(mon.uid) && feedScope === 'all' && (
                        <span className="px-1 py-px rounded bg-amber-400/20 text-amber-200 text-[8.5px] font-bold shrink-0">
                          队
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center justify-between text-[9.5px] tabular-nums">
                      <span className={atCap ? 'text-amber-300 font-bold' : 'text-slate-300'}>
                        Lv.{mon.level} / 上限{levelCap}
                      </span>
                      <span className="text-slate-400">{atCap ? '满级' : `${expPct}%`}</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${
                          atCap ? 'bg-amber-400' : 'bg-sky-400'
                        }`}
                        style={{ width: `${expPct}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={!canRare}
                        onClick={() => onFeedCandy(mon.uid, 'rare')}
                        className={`px-2 py-1 rounded-lg text-[10px] font-black border whitespace-nowrap active:scale-95 transition-all flex-1 ${
                          canRare
                            ? 'bg-fuchsia-500/20 border-fuchsia-400/50 text-fuchsia-100'
                            : 'bg-slate-800/70 border-slate-700/50 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        🍬 +1级
                      </button>
                      {onFeedCandyBulk && (
                        <button
                          type="button"
                          disabled={!canRare}
                          onClick={() => onFeedCandyBulk(mon.uid, 'rare')}
                          title="连续投喂神奇糖果直至达到等级上限或糖果耗尽"
                          className={`px-1.5 py-1 rounded-lg text-[10px] font-black border whitespace-nowrap active:scale-95 transition-all ${
                            canRare
                              ? 'bg-fuchsia-500/35 border-fuchsia-300/70 text-fuchsia-50'
                              : 'bg-slate-800/70 border-slate-700/50 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          满
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={!canExp}
                        onClick={() => onFeedCandy(mon.uid, 'exp')}
                        className={`px-2 py-1 rounded-lg text-[10px] font-black border whitespace-nowrap active:scale-95 transition-all flex-1 ${
                          canExp
                            ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-100'
                            : 'bg-slate-800/70 border-slate-700/50 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {`🍭 +${expGainLabel}`}
                      </button>
                      {onFeedCandyBulk && (
                        <button
                          type="button"
                          disabled={!canExp}
                          onClick={() => onFeedCandyBulk(mon.uid, 'exp')}
                          title="连续投喂经验糖果直至达到等级上限或糖果耗尽"
                          className={`px-1.5 py-1 rounded-lg text-[10px] font-black border whitespace-nowrap active:scale-95 transition-all ${
                            canExp
                              ? 'bg-cyan-500/35 border-cyan-300/70 text-cyan-50'
                              : 'bg-slate-800/70 border-slate-700/50 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          满
                        </button>
                      )}
                    </div>
                    {onUpdateState && !atCap && (
                      <button
                        type="button"
                        onClick={() => setMaxFeedMonUid(mon.uid)}
                        className="px-2 py-1 rounded-lg bg-amber-400/22 border border-amber-300/55 text-[9.5px] font-black text-amber-100 active:scale-95"
                      >
                        ⚡ Max喂糖
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
        </>
      )}

      {maxFeedMon && onUpdateState && (
        <MaxCandyFeedModal
          state={state}
          mon={maxFeedMon}
          onConfirm={(next) => onUpdateState(next)}
          onClose={() => setMaxFeedMonUid(null)}
        />
      )}
    </div>
  );
}
