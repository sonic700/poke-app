import { POKEDEX } from '../data/pokedex';
import { ROUTE_MAP } from '../data/regions';
import type { CandyFactoryState, GameState, LogEntry, OwnedPokemon } from '../types/game';
import { getCelebrityBonuses } from './celebrities';
import { computeBattleBaseExp, expForLevel, getCurrentLevelCap } from './stats';

export const CANDY_MAX_LEVEL = 10;
export const EXP_CANDY_COIN_PRICE = 48_000;

export const SHINY_DEX_TIERS: Array<{ threshold: number; bonusPct: number; statMult: number }> = [
  { threshold: 1, bonusPct: 2, statMult: 1.02 },
  { threshold: 5, bonusPct: 4, statMult: 1.04 },
  { threshold: 12, bonusPct: 6, statMult: 1.06 },
  { threshold: 25, bonusPct: 8, statMult: 1.08 },
  { threshold: 45, bonusPct: 10, statMult: 1.1 },
  { threshold: 75, bonusPct: 12, statMult: 1.12 },
  { threshold: 115, bonusPct: 14, statMult: 1.14 },
  { threshold: 165, bonusPct: 16, statMult: 1.16 },
  { threshold: 230, bonusPct: 18, statMult: 1.18 },
  { threshold: 320, bonusPct: 20, statMult: 1.2 },
];

const MAX_LOGS = 60;
const RARE_CANDY_CHANCE = 0.12;

export const EXP_CANDY_TIERS = {
  s: { id: 's' as const, name: '经验糖果 S', price: 1_200, exp: 600, requiredBadges: 0, iconKey: 'exp-candy-s' },
  m: { id: 'm' as const, name: '经验糖果 M', price: 7_200, exp: 9_000, requiredBadges: 3, iconKey: 'exp-candy-m' },
  xl: { id: 'xl' as const, name: '经验糖果 XL', price: 48_000, exp: 150_000, requiredBadges: 6, iconKey: 'exp-candy-xl' },
  big: { id: 'big' as const, name: '大经验糖果 BIG', price: 96_000, exp: 600_000, requiredBadges: 8, iconKey: 'exp-candy-big' },
} as const;
export type ExpCandyTierId = keyof typeof EXP_CANDY_TIERS;

export function getExpCandyGain(levelCap: number): number {
  return Math.max(500, Math.round(expForLevel(Math.min(Math.max(10, levelCap), 100)) * 0.08));
}

let logSeq = 1;
function makeLogId(now: number): string {
  logSeq += 1;
  return `cf_log_${now.toString(36)}_${logSeq.toString(36)}`;
}

function appendLog(
  logs: LogEntry[],
  kind: LogEntry['kind'],
  text: string,
  now: number
): LogEntry[] {
  const next = [{ id: makeLogId(now), ts: now, kind, text }, ...logs];
  return next.length > MAX_LOGS ? next.slice(0, MAX_LOGS) : next;
}

function normalizeCandyFactory(cf?: Partial<CandyFactoryState>): CandyFactoryState {
  return {
    ...(cf ?? {}),
    speedLevel: Math.min(CANDY_MAX_LEVEL, Math.max(0, Math.floor(cf?.speedLevel ?? 0))),
    storageLevel: Math.min(CANDY_MAX_LEVEL, Math.max(0, Math.floor(cf?.storageLevel ?? 0))),
    rareCandies: Math.max(0, Math.floor(cf?.rareCandies ?? 0)),
    expCandies: Math.max(0, Math.floor(cf?.expCandies ?? 0)),
    expCandiesS: Math.max(0, Math.floor(cf?.expCandiesS ?? 0)),
    expCandiesM: Math.max(0, Math.floor(cf?.expCandiesM ?? 0)),
    expCandiesXL: Math.max(0, Math.floor(cf?.expCandiesXL ?? 0)),
    expCandiesBig: Math.max(0, Math.floor(cf?.expCandiesBig ?? 0)),
    progressMs:
      typeof cf?.progressMs === 'number' && Number.isFinite(cf.progressMs)
        ? Math.max(0, cf.progressMs)
        : 0,
    totalProduced: Math.max(0, Math.floor(cf?.totalProduced ?? 0)),
  };
}

export function getShinyDexBonus(state: GameState): {
  shinyCount: number;
  tierIndex: number;
  bonusPct: number;
  statMult: number;
  nextTarget: number | null;
} {
  let shinyCount = 0;
  if (state.pokedex) {
    for (const rec of Object.values(state.pokedex)) {
      if (rec?.shinyCaught === true) shinyCount += 1;
    }
  }

  let tierIndex = -1;
  for (let i = 0; i < SHINY_DEX_TIERS.length; i += 1) {
    if (shinyCount >= SHINY_DEX_TIERS[i].threshold) {
      tierIndex = i;
    } else {
      break;
    }
  }

  const activeTier = tierIndex >= 0 ? SHINY_DEX_TIERS[tierIndex] : null;
  const nextTier = SHINY_DEX_TIERS[tierIndex + 1] ?? null;

  return {
    shinyCount,
    tierIndex,
    bonusPct: activeTier ? activeTier.bonusPct : 0,
    statMult: activeTier ? activeTier.statMult : 1,
    nextTarget: nextTier ? nextTier.threshold : null,
  };
}

export function estimateFarmingRates(state: GameState): {
  coinsPerHour: number;
  expPerHour: number;
  battlesPerHour: number;
} {
  const route = ROUTE_MAP[state.activeRouteId] ?? ROUTE_MAP.kanto_r1;
  const speedMult = state.gameSpeed * (1 + (state.upgrades.battle_speed ?? 0) * 0.1);
  const battlesPerHour = Math.round((3600 / 3.4) * speedMult);
  const avgLv = Math.round((route.minLevel + route.maxLevel) / 2);

  const eliteCoinMult = 1 + Math.min(5, Math.max(0, state.elite?.highestTierCleared ?? 0)) * 0.2;
  const partySet = new Set(state.partyUids);
  const amuletMult = state.collection.some(
    (p) => partySet.has(p.uid) && p.heldItem === 'amulet_coin'
  )
    ? 2.0
    : 1;
  const celebBonuses = getCelebrityBonuses(state);
  const coinsPerHour = Math.round(
    battlesPerHour * (14 + avgLv * 3.8) * eliteCoinMult * amuletMult * celebBonuses.coinMult
  );

  const luckyEggMult =
    state.activeBerry === 'lucky_egg' && state.activeBerryRemaining > 0 ? 1.5 : 1;
  const expPerHour = Math.round(
    battlesPerHour * computeBattleBaseExp(avgLv) * luckyEggMult
  );

  return { coinsPerHour, expPerHour, battlesPerHour };
}

export function getCandyProductionIntervalMs(speedLevel: number): number {
  return Math.max(30_000, 90_000 - Math.max(0, speedLevel) * 6_000);
}

export function getCandyStorageCap(storageLevel: number): number {
  return 600 + Math.max(0, storageLevel) * 240;
}

export function getCandyUpgradeCost(kind: 'speed' | 'storage', level: number): number {
  const base = kind === 'speed' ? 850 : 650;
  return Math.round(base * Math.pow(1.65, Math.max(0, level)));
}

export function tickCandyFactory(
  state: GameState,
  deltaMs: number,
  rng: () => number = Math.random
): GameState {
  const safeDelta = Number.isFinite(deltaMs) ? Math.max(0, deltaMs) : 0;
  const cf = normalizeCandyFactory(state.candyFactory);
  if (safeDelta === 0) {
    return state.candyFactory ? state : { ...state, candyFactory: cf };
  }

  const cap = getCandyStorageCap(cf.storageLevel);
  const shinySpeedMult = getShinyDexBonus(state).statMult;
  const intervalMs = Math.max(
    15_000,
    Math.round(getCandyProductionIntervalMs(cf.speedLevel) / shinySpeedMult)
  );

  let { rareCandies, expCandies, progressMs, totalProduced } = cf;
  let stock = rareCandies + expCandies;

  if (stock >= cap) {
    const nextProgress = Math.min(progressMs, intervalMs);
    if (state.candyFactory && nextProgress === state.candyFactory.progressMs) {
      return state;
    }
    return {
      ...state,
      candyFactory: { ...cf, progressMs: nextProgress },
    };
  }

  progressMs += safeDelta;
  while (progressMs >= intervalMs && stock < cap) {
    progressMs -= intervalMs;
    expCandies += 1;
    stock += 1;
    totalProduced += 1;
    if (stock < cap && rng() < RARE_CANDY_CHANCE) {
      rareCandies += 1;
      stock += 1;
      totalProduced += 1;
    }
  }

  if (stock >= cap) {
    progressMs = 0;
  }

  return {
    ...state,
    candyFactory: {
      ...cf,
      rareCandies,
      expCandies,
      progressMs,
      totalProduced,
    },
  };
}

export function upgradeCandyFactory(
  state: GameState,
  kind: 'speed' | 'storage'
): GameState {
  const cf = normalizeCandyFactory(state.candyFactory);
  const currentLevel = kind === 'speed' ? cf.speedLevel : cf.storageLevel;
  if (currentLevel >= CANDY_MAX_LEVEL) return state;

  const cost = getCandyUpgradeCost(kind, currentLevel);
  if (state.coins < cost) return state;

  const nextLevel = currentLevel + 1;
  const nextFactory: CandyFactoryState =
    kind === 'speed' ? { ...cf, speedLevel: nextLevel } : { ...cf, storageLevel: nextLevel };

  const now = Date.now();
  const logText =
    kind === 'speed'
      ? `🍬 糖果工坊【产速】升至 Lv.${nextLevel}（每 ${(getCandyProductionIntervalMs(nextLevel) / 1000).toFixed(1)} 秒产糖）！`
      : `🍬 糖果工坊【仓库】升至 Lv.${nextLevel}（容量提升至 ${getCandyStorageCap(nextLevel)}）！`;

  return {
    ...state,
    coins: state.coins - cost,
    candyFactory: nextFactory,
    logs: appendLog(state.logs, 'system', logText, now),
  };
}

function tryEvolveOnce(
  mon: OwnedPokemon,
  speciesId: number,
  level: number,
  pokedex: GameState['pokedex'],
  logs: LogEntry[],
  now: number
): { speciesId: number; pokedex: GameState['pokedex']; logs: LogEntry[]; evolved: boolean } {
  const sp = POKEDEX[speciesId];
  if (!sp || sp.evolvesTo.length !== 1) {
    return { speciesId, pokedex, logs, evolved: false };
  }
  const evo = sp.evolvesTo.find((e) => level >= e.level);
  if (!evo || !POKEDEX[evo.to]) {
    return { speciesId, pokedex, logs, evolved: false };
  }

  const oldName = sp.name;
  const nextSpeciesId = evo.to;
  const newSp = POKEDEX[nextSpeciesId];
  const prevDex = pokedex[nextSpeciesId];
  const nextPokedex: GameState['pokedex'] = {
    ...pokedex,
    [nextSpeciesId]: {
      seen: true,
      caught: true,
      shinyCaught: Boolean(prevDex?.shinyCaught || mon.shiny),
      count: (prevDex?.count ?? 0) + 1,
    },
  };
  const nextLogs = appendLog(
    logs,
    'evolve',
    `🌟 糖果进化！【${mon.shiny ? '✨' : ''}${oldName}】进化为了【${newSp.name}】(Lv.${level})！`,
    now
  );

  return {
    speciesId: nextSpeciesId,
    pokedex: nextPokedex,
    logs: nextLogs,
    evolved: true,
  };
}

export function feedCandyToPokemon(
  state: GameState,
  uid: string,
  candyType: 'rare' | 'exp',
  now: number = Date.now()
): GameState {
  const cf = normalizeCandyFactory(state.candyFactory);
  const monIndex = state.collection.findIndex((p) => p.uid === uid);
  if (monIndex === -1) return state;

  const mon = state.collection[monIndex];
  const cap = getCurrentLevelCap(state);
  if (mon.level >= cap) return state;

  if (candyType === 'rare' && cf.rareCandies <= 0) return state;
  if (candyType === 'exp' && cf.expCandies <= 0) return state;

  let speciesId = mon.speciesId;
  let level = mon.level;
  let exp = mon.exp;
  let nextPokedex = state.pokedex;
  let nextLogs = state.logs;
  const initName = POKEDEX[mon.speciesId]?.name ?? `#${mon.speciesId}`;
  const shinyMark = mon.shiny ? '✨' : '';

  const nextFactory: CandyFactoryState =
    candyType === 'rare'
      ? { ...cf, rareCandies: cf.rareCandies - 1 }
      : { ...cf, expCandies: cf.expCandies - 1 };

  if (candyType === 'rare') {
    level = Math.min(cap, mon.level + 1);
    exp = 0;
    nextLogs = appendLog(
      nextLogs,
      'system',
      `🍬 投喂神奇糖果，【${shinyMark}${initName}】升至 Lv.${level}！`,
      now
    );
    if (state.autoCatch.autoEvolve) {
      const evoRes = tryEvolveOnce(mon, speciesId, level, nextPokedex, nextLogs, now);
      speciesId = evoRes.speciesId;
      nextPokedex = evoRes.pokedex;
      nextLogs = evoRes.logs;
    }
  } else {
    const startLevel = level;
    const expGain = getExpCandyGain(cap);
    const rank = Math.max(0, Math.min(5, Math.floor(mon.gemRank ?? 0)));
    exp += expGain;
    while (level < cap && exp >= expForLevel(level, rank)) {
      exp -= expForLevel(level, rank);
      level += 1;
      if (state.autoCatch.autoEvolve) {
        const evoRes = tryEvolveOnce(mon, speciesId, level, nextPokedex, nextLogs, now);
        speciesId = evoRes.speciesId;
        nextPokedex = evoRes.pokedex;
        nextLogs = evoRes.logs;
      }
    }
    if (level >= cap) exp = 0;

    const gainedLevels = level - startLevel;
    const summary =
      gainedLevels > 0
        ? `🍭 投喂经验糖果给【${shinyMark}${initName}】，+${expGain} EXP（连升 ${gainedLevels} 级 → Lv.${level}）！`
        : `🍭 投喂经验糖果给【${shinyMark}${initName}】，获得 +${expGain} EXP！`;
    nextLogs = appendLog(nextLogs, 'system', summary, now);
  }

  const nextCollection = state.collection.slice();
  nextCollection[monIndex] = {
    ...mon,
    speciesId,
    level,
    exp,
  };

  return {
    ...state,
    collection: nextCollection,
    pokedex: nextPokedex,
    candyFactory: nextFactory,
    logs: nextLogs,
  };
}

export function feedCandyBulk(
  state: GameState,
  uid: string,
  candyType: 'rare' | 'exp',
  now: number = Date.now()
): GameState {
  const initMon = state.collection.find((p) => p.uid === uid);
  if (!initMon) return state;

  const startLv = initMon.level;
  const initName = POKEDEX[initMon.speciesId]?.name ?? `#${initMon.speciesId}`;
  const shinyMark = initMon.shiny ? '✨' : '';

  let cur: GameState = state;
  let used = 0;
  const evolveLogs: LogEntry[] = [];
  const MAX_STEPS = 250;

  for (let i = 0; i < MAX_STEPS; i += 1) {
    const stepInput: GameState = { ...cur, logs: [] };
    const stepNext = feedCandyToPokemon(stepInput, uid, candyType, now);
    if (stepNext === stepInput) break;

    for (let j = stepNext.logs.length - 1; j >= 0; j -= 1) {
      const entry = stepNext.logs[j];
      if (entry.kind === 'evolve') {
        evolveLogs.push(entry);
      }
    }

    cur = stepNext;
    used += 1;
  }

  if (used === 0) return state;

  const endMon = cur.collection.find((p) => p.uid === uid);
  const endLv = endMon?.level ?? startLv;
  const summary =
    candyType === 'rare'
      ? `🍬 批量投喂 ${used} 颗神奇糖果，【${shinyMark}${initName}】Lv.${startLv} → Lv.${endLv}！`
      : `🍭 批量投喂 ${used} 颗经验糖果，【${shinyMark}${initName}】Lv.${startLv} → Lv.${endLv}！`;

  let finalLogs = state.logs;
  for (const evo of evolveLogs) {
    finalLogs = [evo, ...finalLogs];
  }
  finalLogs = appendLog(finalLogs, 'system', summary, now);

  return {
    ...cur,
    logs: finalLogs,
  };
}

export function buyExpCandiesWithCoins(
  state: GameState,
  qty: number,
  now: number = Date.now()
): GameState {
  if ((state.defeatedGymIds?.length ?? 0) < 6) return state;
  const count = Math.max(0, Math.floor(Number.isFinite(qty) ? qty : 0));
  if (count <= 0) return state;
  const totalCost = EXP_CANDY_COIN_PRICE * count;
  if (state.coins < totalCost) return state;
  const cf = normalizeCandyFactory(state.candyFactory);
  return {
    ...state,
    coins: state.coins - totalCost,
    candyFactory: {
      ...cf,
      expCandies: cf.expCandies + count,
    },
    logs: appendLog(
      state.logs,
      'system',
      `🍭 金币直购了 ${count} 颗【经验糖果】（-${totalCost.toLocaleString()}金）`,
      now
    ),
  };
}

function getTierField(tier: ExpCandyTierId): 'expCandiesS' | 'expCandiesM' | 'expCandiesXL' | 'expCandiesBig' {
  switch (tier) {
    case 's': return 'expCandiesS';
    case 'm': return 'expCandiesM';
    case 'xl': return 'expCandiesXL';
    case 'big': return 'expCandiesBig';
  }
}

export function buyTieredExpCandy(
  state: GameState,
  tier: ExpCandyTierId,
  qty: number,
  now: number = Date.now()
): GameState {
  const def = EXP_CANDY_TIERS[tier];
  if ((state.defeatedGymIds?.length ?? 0) < def.requiredBadges) return state;
  const count = Math.max(0, Math.floor(Number.isFinite(qty) ? qty : 0));
  if (count <= 0) return state;
  const totalCost = def.price * count;
  if (state.coins < totalCost) return state;
  const cf = normalizeCandyFactory(state.candyFactory);
  const field = getTierField(tier);
  return {
    ...state,
    coins: state.coins - totalCost,
    candyFactory: {
      ...cf,
      [field]: (cf[field] ?? 0) + count,
    },
    logs: appendLog(
      state.logs,
      'system',
      `🍭 购入了 ${count} 颗【${def.name}】（+${(def.exp * count).toLocaleString()} EXP · -${totalCost.toLocaleString()}金）`,
      now
    ),
  };
}

export function feedTieredExpCandy(
  state: GameState,
  uid: string,
  tier: ExpCandyTierId,
  qty = 1,
  now: number = Date.now()
): GameState {
  const def = EXP_CANDY_TIERS[tier];
  const field = getTierField(tier);
  const cf = normalizeCandyFactory(state.candyFactory);
  const stock = cf[field] ?? 0;
  const count = Math.min(stock, Math.max(1, Math.floor(Number.isFinite(qty) ? qty : 1)));
  if (count <= 0) return state;

  const monIndex = state.collection.findIndex((p) => p.uid === uid);
  if (monIndex === -1) return state;
  const mon = state.collection[monIndex];
  const cap = Math.min(100, getCurrentLevelCap(state));
  if (mon.level >= cap) return state;

  const rank = Math.max(0, Math.min(5, Math.floor(mon.gemRank ?? 0)));
  let level = mon.level;
  let exp = mon.exp;
  let used = 0;
  let speciesId = mon.speciesId;
  let nextPokedex = state.pokedex;
  let nextLogs = state.logs;

  for (let i = 0; i < count && level < cap; i += 1) {
    exp += def.exp;
    used += 1;
    while (level < cap && exp >= expForLevel(level, rank)) {
      exp -= expForLevel(level, rank);
      level += 1;
      if (state.autoCatch.autoEvolve) {
        const evoRes = tryEvolveOnce(mon, speciesId, level, nextPokedex, nextLogs, now);
        speciesId = evoRes.speciesId;
        nextPokedex = evoRes.pokedex;
        nextLogs = evoRes.logs;
      }
    }
  }
  if (level >= cap) exp = 0;
  if (used <= 0) return state;

  const nextCollection = state.collection.slice();
  nextCollection[monIndex] = { ...mon, speciesId, level, exp };
  const initName = POKEDEX[mon.speciesId]?.name ?? `#${mon.speciesId}`;
  return {
    ...state,
    collection: nextCollection,
    pokedex: nextPokedex,
    candyFactory: { ...cf, [field]: Math.max(0, stock - used) },
    logs: appendLog(
      nextLogs,
      'system',
      `🍭 投喂 ${used} 颗【${def.name}】给【${mon.shiny ? '✨' : ''}${initName}】，Lv.${mon.level} → Lv.${level}！`,
      now
    ),
  };
}

export interface MaxCandyPlan {
  fromLv: number;
  toLv: number;
  expNeeded: number;
  counts: {
    s: number;
    legacy: number;
    m: number;
    xl: number;
    big: number;
    rare: number;
  };
  totalCandiesUsed: number;
  canReachTarget: boolean;
}

/** Plan bulk candy feeding to reach `targetLevel` (clamped to level cap). */
export function planMaxCandyFeed(
  state: GameState,
  uid: string,
  targetLevel: number,
  strategy: 'small_first' | 'big_first' = 'big_first',
  allowRareCandy = false
): MaxCandyPlan {
  const empty: MaxCandyPlan = {
    fromLv: 1,
    toLv: 1,
    expNeeded: 0,
    counts: { s: 0, legacy: 0, m: 0, xl: 0, big: 0, rare: 0 },
    totalCandiesUsed: 0,
    canReachTarget: false,
  };
  const mon = state.collection.find((p) => p.uid === uid);
  if (!mon) return empty;

  const cap = Math.min(100, getCurrentLevelCap(state));
  const goalLv = Math.max(mon.level, Math.min(cap, Math.floor(targetLevel)));
  if (goalLv <= mon.level) {
    return { ...empty, fromLv: mon.level, toLv: mon.level, canReachTarget: true };
  }

  const rank = Math.max(0, Math.min(5, Math.floor(mon.gemRank ?? 0)));
  let expNeeded = Math.max(0, expForLevel(mon.level, rank) - mon.exp);
  for (let lv = mon.level + 1; lv < goalLv; lv += 1) {
    expNeeded += expForLevel(lv, rank);
  }

  const cf = normalizeCandyFactory(state.candyFactory);
  const stocks = {
    s: Math.max(0, cf.expCandiesS ?? 0),
    legacy: Math.max(0, cf.expCandies ?? 0),
    m: Math.max(0, cf.expCandiesM ?? 0),
    xl: Math.max(0, cf.expCandiesXL ?? 0),
    big: Math.max(0, cf.expCandiesBig ?? 0),
    rare: Math.max(0, cf.rareCandies ?? 0),
  };

  const legacyGain = getExpCandyGain(cap);
  const expBuckets: Array<{ key: 's' | 'legacy' | 'm' | 'xl' | 'big'; gain: number }> = [
    { key: 's', gain: EXP_CANDY_TIERS.s.exp },
    { key: 'm', gain: EXP_CANDY_TIERS.m.exp },
    { key: 'legacy', gain: legacyGain },
    { key: 'xl', gain: EXP_CANDY_TIERS.xl.exp },
    { key: 'big', gain: EXP_CANDY_TIERS.big.exp },
  ];
  expBuckets.sort((a, b) => (strategy === 'big_first' ? b.gain - a.gain : a.gain - b.gain));

  const counts = { s: 0, legacy: 0, m: 0, xl: 0, big: 0, rare: 0 };
  let remaining = expNeeded;
  for (const bucket of expBuckets) {
    if (remaining <= 0) break;
    const avail = stocks[bucket.key];
    if (avail <= 0) continue;
    const take = Math.min(avail, Math.ceil(remaining / bucket.gain));
    counts[bucket.key] = take;
    remaining = Math.max(0, remaining - take * bucket.gain);
  }

  // Simulate exact level reached with selected EXP candies
  let simLv = mon.level;
  let simExp =
    mon.exp +
    counts.s * EXP_CANDY_TIERS.s.exp +
    counts.m * EXP_CANDY_TIERS.m.exp +
    counts.legacy * legacyGain +
    counts.xl * EXP_CANDY_TIERS.xl.exp +
    counts.big * EXP_CANDY_TIERS.big.exp;
  while (simLv < goalLv && simExp >= expForLevel(simLv, rank)) {
    simExp -= expForLevel(simLv, rank);
    simLv += 1;
  }

  if (allowRareCandy && simLv < goalLv && stocks.rare > 0) {
    const needRare = Math.min(stocks.rare, goalLv - simLv);
    counts.rare = needRare;
    simLv += needRare;
  }

  const totalCandiesUsed =
    counts.s + counts.legacy + counts.m + counts.xl + counts.big + counts.rare;
  return {
    fromLv: mon.level,
    toLv: simLv,
    expNeeded,
    counts,
    totalCandiesUsed,
    canReachTarget: simLv >= goalLv,
  };
}

export function executeMaxCandyFeed(
  state: GameState,
  uid: string,
  targetLevel: number,
  strategy: 'small_first' | 'big_first' = 'big_first',
  allowRareCandy = false,
  now: number = Date.now()
): GameState {
  const plan = planMaxCandyFeed(state, uid, targetLevel, strategy, allowRareCandy);
  if (plan.totalCandiesUsed <= 0) return state;

  const monIdx = state.collection.findIndex((p) => p.uid === uid);
  if (monIdx === -1) return state;
  const mon = state.collection[monIdx];
  const cf = normalizeCandyFactory(state.candyFactory);
  const cap = Math.min(100, getCurrentLevelCap(state));
  const legacyGain = getExpCandyGain(cap);
  const rank = Math.max(0, Math.min(5, Math.floor(mon.gemRank ?? 0)));

  let level = mon.level;
  let exp =
    mon.exp +
    plan.counts.s * EXP_CANDY_TIERS.s.exp +
    plan.counts.m * EXP_CANDY_TIERS.m.exp +
    plan.counts.legacy * legacyGain +
    plan.counts.xl * EXP_CANDY_TIERS.xl.exp +
    plan.counts.big * EXP_CANDY_TIERS.big.exp;
  let speciesId = mon.speciesId;
  let nextPokedex = state.pokedex;
  let nextLogs = state.logs;

  while (level < cap && exp >= expForLevel(level, rank)) {
    exp -= expForLevel(level, rank);
    level += 1;
    if (state.autoCatch.autoEvolve) {
      const evoRes = tryEvolveOnce(mon, speciesId, level, nextPokedex, nextLogs, now);
      speciesId = evoRes.speciesId;
      nextPokedex = evoRes.pokedex;
      nextLogs = evoRes.logs;
    }
  }
  if (plan.counts.rare > 0) {
    for (let i = 0; i < plan.counts.rare && level < cap; i += 1) {
      level += 1;
      if (state.autoCatch.autoEvolve) {
        const evoRes = tryEvolveOnce(mon, speciesId, level, nextPokedex, nextLogs, now);
        speciesId = evoRes.speciesId;
        nextPokedex = evoRes.pokedex;
        nextLogs = evoRes.logs;
      }
    }
  }
  if (level >= cap) exp = 0;

  const nextCollection = state.collection.slice();
  nextCollection[monIdx] = { ...mon, speciesId, level, exp };
  const name = POKEDEX[mon.speciesId]?.name ?? `#${mon.speciesId}`;

  return {
    ...state,
    collection: nextCollection,
    pokedex: nextPokedex,
    candyFactory: {
      ...cf,
      expCandiesS: Math.max(0, (cf.expCandiesS ?? 0) - plan.counts.s),
      expCandies: Math.max(0, cf.expCandies - plan.counts.legacy),
      expCandiesM: Math.max(0, (cf.expCandiesM ?? 0) - plan.counts.m),
      expCandiesXL: Math.max(0, (cf.expCandiesXL ?? 0) - plan.counts.xl),
      expCandiesBig: Math.max(0, (cf.expCandiesBig ?? 0) - plan.counts.big),
      rareCandies: Math.max(0, cf.rareCandies - plan.counts.rare),
    },
    logs: appendLog(
      nextLogs,
      'system',
      `⚡ 一键喂糖完成！【${mon.shiny ? '✨' : ''}${name}】Lv.${mon.level} → Lv.${level}（消耗 ${plan.totalCandiesUsed} 颗）`,
      now
    ),
  };
}
