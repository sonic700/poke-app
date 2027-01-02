import { getPokemonAbility, STATUS_META } from '../data/abilities';
import { ALL_WEATHERS, BALLS, BERRIES, WEATHER_META } from '../data/items';
import { MEGA_FORMS, POKEDEX } from '../data/pokedex';
import { LEGENDARY_RAIDS, WEATHER_MEGA_RAIDS } from '../data/raids';
import { GYM_MAP, REGION_MAP, REGIONS, ROUTE_MAP } from '../data/regions';
import { SPECIAL_FORMS } from '../data/specialForms';
import { TYPE_META, typeEffectiveness } from '../data/types';
import { getShinyDexBonus, tickCandyFactory } from './candyFactory';
import { getCelebrityBonuses, grantPassiveShowcaseAffinity } from './celebrities';
import { advanceDaycareProgress, getDaycareHelperBonuses, tickDaycareCandies } from './daycare';
import { completeEliteChallenge, getEliteBonuses } from './eliteTiers';
import { awardBattleEvs, mergeIvs, rollIvs, rollNature } from './genetics';
import { ensureTodayDailyProgress, getRaidDailyBonuses } from './missions';
import { getMoonPhaseState } from './moonCycle';
import { SHINY_RAID_POOL } from './shinyRaids';
import {
  advanceUndergroundExpeditions,
  getArceusPlateBonusPct,
  UNDERGROUND_MAX_ENERGY,
  UNDERGROUND_REGEN_MS,
} from './underground';
import {
  advanceBuddyKoProgress,
  getActiveRoamingEncounter,
  getNightTypeDamageMult,
  rollRegionalCollectibleDrop,
} from './worldEvents';
import {
  WONDER_TRADE_MAX_CHARGES,
  WONDER_TRADE_REGEN_MS,
} from './wonderTrade';
import type {
  ActiveBattle,
  BallId,
  BattleKind,
  BattleTelemetryState,
  EnemyUnit,
  GameState,
  LogEntry,
  OfflineReport,
  OwnedPokemon,
  PokemonType,
  RegionId,
  StatusCondition,
  StatTuple,
} from '../types/game';
import {
  applyPrimalAbilityMult,
  calculateDamage,
  COMBAT_DIFFICULTY,
  computeBattleBaseExp,
  computeCaptureChancePct,
  computeEffectiveRaidHpMult,
  computePokemonStats,
  computeShinyChance,
  expForLevel,
  getCurrentLevelCap,
  getNextUndefeatedGym,
  getPokedexMilestoneBonus,
  getRegionBadges,
  getRouteMasteryBonus,
  isRegionUnlocked,
  MAX_LEVEL,
  RAID_TIER_CONFIG,
  REGION_DIFFICULTY_SCALE,
  validateBossParty,
  weatherDamageMult,
} from './stats';

const ALL_POKEMON_TYPES = Object.keys(TYPE_META) as PokemonType[];

function combineAdditiveMult(...mults: number[]): number {
  return Math.max(1, 1 + mults.reduce((s, m) => s + (m - 1), 0));
}

const MAX_LOGS = 60;
export const WEATHER_DURATION_MS = 30 * 60 * 1000; // 30 min dynamic region weather cycle
const RAID_TICKET_REGEN_MS = 90_000; // 1 ticket every 90s up to 5 max

export const RAID_MASTER_GAUGE_MAX = 100;
export const RAID_MASTER_GAUGE_PER_MISS = 5;
export const RAID_TICKET_COST = 450;

/**
 * Pass-through kept for API compatibility — all raids are free entry & free auto-loop.
 */
export function ensureRaidTickets(
  state: GameState,
  _needed: number,
  _now: number = Date.now()
): GameState {
  return state;
}

function tryContinueRaidLoop(
  state: GameState,
  finishedKind: BattleKind,
  rng: () => number,
  now: number
): GameState {
  const loop = state.farmLoopRaid;
  if (!loop || loop.kind !== finishedKind) {
    return { ...state, battle: spawnWildBattle(state, rng, now) };
  }
  const prevBattleId = state.battle?.id;
  let next: GameState = state;
  if (loop.kind === 'raid_legendary') {
    const curTier = Math.max(0, Math.min(5, loop.tier ?? 0));
    const cleared = state.raidTierCleared?.[loop.raidId] ?? -1;
    if (loop.autoClimbTier && cleared >= curTier && curTier < 5) {
      const nextTier = Math.min(5, cleared + 1);
      const climbedState: GameState = {
        ...state,
        farmLoopRaid: { ...loop, tier: nextTier },
        logs: pushLog(
          state.logs,
          'raid',
          `⬆️ 自动升阶连刷：突破进入【${RAID_TIER_CONFIG[nextTier].label}】！`,
          now
        ),
      };
      next = startLegendaryRaid(climbedState, loop.raidId, rng, now, nextTier);
    } else {
      next = startLegendaryRaid(state, loop.raidId, rng, now, curTier);
    }
  } else if (loop.kind === 'raid_mega') {
    next = startWeatherMegaRaid(state, loop.raidId);
  } else if (loop.kind === 'raid_shiny') {
    next = startShinyRaid(state, loop.raidId, rng, now);
  }
  if (next.battle && next.battle.kind === loop.kind && next.battle.id !== prevBattleId) {
    return next;
  }
  const stopped: GameState = {
    ...state,
    farmLoopRaid: null,
    logs: pushLog(
      state.logs,
      'raid',
      '⏹ 团战连刷已自动停止（天气/队伍条件变更），已返回野外路线。',
      now
    ),
  };
  return { ...stopped, battle: spawnWildBattle(stopped, rng, now) };
}

export function getHuntingChainBonus(chain: number): {
  shinyMult: number;
  minPerfectIvs: number;
  tierLabel: string;
} {
  if (chain >= 100) return { shinyMult: 6, minPerfectIvs: 5, tierLabel: '✨×6 满连锁' };
  if (chain >= 50) return { shinyMult: 4, minPerfectIvs: 4, tierLabel: '✨×4 极高连锁' };
  if (chain >= 25) return { shinyMult: 2.5, minPerfectIvs: 3, tierLabel: '✨×2.5 高连锁' };
  if (chain >= 10) return { shinyMult: 1.5, minPerfectIvs: 2, tierLabel: '✨×1.5 连锁中' };
  return { shinyMult: 1, minPerfectIvs: 0, tierLabel: '连锁预热中' };
}

export function createEmptyTelemetry(now = Date.now()): BattleTelemetryState {
  return {
    startedAt: now,
    battlesWon: 0,
    catches: 0,
    shinies: 0,
    coinsEarned: 0,
    expEarned: 0,
    damageByUid: {},
    recentCatches: [],
  };
}

export function resetBattleTelemetry(state: GameState, now = Date.now()): GameState {
  return {
    ...state,
    telemetry: createEmptyTelemetry(now),
  };
}

function ensureTelemetry(t: BattleTelemetryState | undefined, now: number): BattleTelemetryState {
  if (!t) return createEmptyTelemetry(now);
  return {
    ...t,
    damageByUid: { ...t.damageByUid },
    recentCatches: [...t.recentCatches],
  };
}

let uidSeq = 1;
export function nextUid(prefix = 'pk'): string {
  uidSeq += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidSeq}`;
}

function recordBossBattleHistory(
  state: GameState,
  battle: ActiveBattle,
  won: boolean,
  now: number
): GameState {
  if (battle.kind === 'wild') return state;
  const party = getPartyPokemon(state);
  const damageByUid = state.telemetry?.damageByUid ?? {};
  let mvpMon: OwnedPokemon | undefined = party[0];
  let mvpDamage = mvpMon ? (damageByUid[mvpMon.uid] ?? 0) : 0;
  for (const mon of party) {
    const dmg = damageByUid[mon.uid] ?? 0;
    if (dmg > mvpDamage) {
      mvpMon = mon;
      mvpDamage = dmg;
    }
  }
  const mvpName = mvpMon ? (POKEDEX[mvpMon.speciesId]?.name ?? `#${mvpMon.speciesId}`) : undefined;
  const record = {
    id: nextUid('bh'),
    ts: now,
    kind: battle.kind,
    title: battle.title,
    won,
    durationMs: Math.max(0, Math.round(battle.elapsedMs)),
    mvpName,
    mvpSpeciesId: mvpMon?.speciesId,
    mvpDamage,
  };
  return {
    ...state,
    bossHistory: [record, ...(state.bossHistory ?? [])].slice(0, 12),
  };
}

export function pushLog(
  logs: LogEntry[],
  kind: LogEntry['kind'],
  text: string,
  now = Date.now()
): LogEntry[] {
  const next = [{ id: nextUid('log'), ts: now, kind, text }, ...logs];
  return next.length > MAX_LOGS ? next.slice(0, MAX_LOGS) : next;
}

export function getPartyPokemon(state: GameState): OwnedPokemon[] {
  const byId = new Map(state.collection.map((p) => [p.uid, p]));
  return state.partyUids
    .map((id) => byId.get(id))
    .filter((p): p is OwnedPokemon => Boolean(p))
    .slice(0, 6);
}

export function buildEnemyUnit(
  speciesId: number,
  level: number,
  tag: string,
  options: {
    shiny?: boolean;
    megaId?: string | null;
    formId?: string | null;
    hpMult?: number;
    ivs?: StatTuple;
  } = {}
): EnemyUnit {
  const sp = POKEDEX[speciesId] ?? POKEDEX[25];
  const mega = options.megaId ? MEGA_FORMS[options.megaId] : null;
  const specialForm = !mega && options.formId ? SPECIAL_FORMS[options.formId] : null;
  const fakeOwned: OwnedPokemon = {
    uid: 'enemy',
    speciesId,
    level,
    exp: 0,
    shiny: Boolean(options.shiny),
    stars: 1,
    megaId: options.megaId ?? null,
    formId: options.formId ?? null,
    supremeRank: 0,
    caughtAt: 0,
    caughtRegion: 'kanto',
    locked: false,
    ivs: options.ivs ?? (tag.includes('野生') ? [15, 15, 15, 15, 15, 15] : [24, 24, 24, 24, 24, 24]),
  };
  const st = computePokemonStats(fakeOwned);
  const maxHp = Math.max(20, Math.round(st.maxHp * (options.hpMult ?? 1)));
  return {
    speciesId,
    name: mega ? mega.name : specialForm ? specialForm.name : sp.name,
    types: mega ? mega.types : specialForm ? specialForm.types : sp.types,
    level,
    hp: maxHp,
    maxHp,
    attack: st.attack,
    defense: st.defense,
    spAttack: st.spAttack,
    spDefense: st.spDefense,
    speed: st.speed,
    shiny: Boolean(options.shiny),
    megaId: options.megaId ?? null,
    formId: options.formId ?? null,
    isLegendary: sp.isLegendary,
    isMythical: sp.isMythical,
    catchRate: sp.catchRate,
    tag,
  };
}

function rollInflictStatus(
  moveType: string,
  targetTypes: string[],
  rng: () => number
): StatusCondition | null {
  if (rng() >= 0.08) return null;
  if (moveType === 'fire' && !targetTypes.includes('fire')) return 'burn';
  if (moveType === 'electric' && !targetTypes.includes('electric')) return 'paralyze';
  if (moveType === 'poison' && !targetTypes.includes('poison') && !targetTypes.includes('steel')) {
    return 'poison';
  }
  if (moveType === 'ice' && !targetTypes.includes('ice')) return 'freeze';
  if (moveType === 'psychic' || moveType === 'grass') return 'sleep';
  return null;
}

function makeBattleShell(
  state: GameState,
  kind: ActiveBattle['kind'],
  title: string,
  enemyQueue: EnemyUnit[],
  extra: Partial<
    Pick<
      ActiveBattle,
      | 'routeId'
      | 'gymId'
      | 'raidId'
      | 'shinyRaidId'
      | 'timeLimitMs'
      | 'raidTier'
      | 'bossRage'
      | 'bossRageMoveName'
      | 'isHorde'
    >
  > = {}
): ActiveBattle {
  const party = getPartyPokemon(state);
  const eliteTier = state.elite?.highestTierCleared ?? 0;
  const shinyDexMult = getShinyDexBonus(state).statMult;
  const statsList = party.map((p) => computePokemonStats(p, eliteTier, shinyDexMult));
  const partyMaxHp = statsList.map((s) => s.maxHp);
  return {
    id: nextUid('btl'),
    kind,
    title,
    enemyQueue,
    enemyIndex: 0,
    partyHp: [...partyMaxHp],
    partyMaxHp,
    activeSlot: 0,
    elapsedMs: 0,
    timeLimitMs: extra.timeLimitMs ?? (kind === 'wild' ? 28_000 : kind.startsWith('raid') ? 65_000 : 90_000),
    nextPlayerAttackMs: 420,
    nextEnemyAttackMs: 880,
    capturePhase: null,
    routeId: extra.routeId,
    gymId: extra.gymId,
    raidId: extra.raidId,
    shinyRaidId: extra.shinyRaidId,
    playerStatus: null,
    enemyStatus: null,
    raidTier: extra.raidTier,
    bossRage: extra.bossRage,
    bossRageMoveName: extra.bossRageMoveName,
    isHorde: extra.isHorde,
  };
}

export function spawnWildBattle(
  state: GameState,
  rng: () => number = Math.random,
  now: number = Date.now()
): ActiveBattle {
  const route = ROUTE_MAP[state.activeRouteId] ?? ROUTE_MAP.kanto_r1;
  const weather = state.weatherByRegion[route.regionId] ?? 'clear';

  // Weighted spawn table: common (weight 10), rare (weight 2.6), weather exclusives (weight 4.5)
  // Enigma Berry triples weights of UNCAUGHT Pokédex species! Nanab Berry doubles rare spawns!
  const enigmaActive = state.activeBerry === 'enigma' && state.activeBerryRemaining > 0;
  const nanabActive = state.activeBerry === 'nanab' && state.activeBerryRemaining > 0;
  const huntSpeciesId = state.hunting?.speciesId ?? null;
  const pool: Array<{ id: number; weight: number }> = [];

  for (const id of route.spawns) {
    const uncaught = !state.pokedex[id]?.caught;
    const huntMult = huntSpeciesId === id ? 2.4 : 1;
    pool.push({ id, weight: 10 * (enigmaActive && uncaught ? 3 : 1) * huntMult });
  }
  for (const id of route.rareSpawns) {
    const uncaught = !state.pokedex[id]?.caught;
    const huntMult = huntSpeciesId === id ? 2.4 : 1;
    pool.push({ id, weight: 2.6 * (nanabActive ? 2 : 1) * (enigmaActive && uncaught ? 3 : 1) * huntMult });
  }
  const wSpawns = route.weatherSpawns?.[weather] ?? [];
  for (const id of wSpawns) {
    const uncaught = !state.pokedex[id]?.caught;
    const huntMult = huntSpeciesId === id ? 2.4 : 1;
    pool.push({ id, weight: 4.5 * (enigmaActive && uncaught ? 3 : 1) * huntMult });
  }

  const totalW = pool.reduce((s, x) => s + x.weight, 0);
  let roll = rng() * totalW;
  let pickedId = route.spawns[0] ?? 16;
  for (const entry of pool) {
    roll -= entry.weight;
    if (roll <= 0) {
      pickedId = entry.id;
      break;
    }
  }

  const level =
    route.minLevel + Math.floor(rng() * Math.max(1, route.maxLevel - route.minLevel + 1));
  const chainBonus =
    huntSpeciesId === pickedId ? getHuntingChainBonus(state.hunting?.chain ?? 0).shinyMult : 1;
  const hordeChance = nanabActive ? 0.16 : 0.08;
  const isHorde = rng() < hordeChance;
  if (isHorde) {
    const queue: EnemyUnit[] = [];
    for (let i = 0; i < 5; i += 1) {
      const hLevel =
        route.minLevel + Math.floor(rng() * Math.max(1, route.maxLevel - route.minLevel + 1));
      const hShiny =
        rng() <
        Math.min(1, computeShinyChance(state, route.regionId, { moonNow: now }) * chainBonus * 1.5);
      const hTag = hShiny ? '✨ 群战闪光' : '群战';
      queue.push(
        buildEnemyUnit(pickedId, hLevel, hTag, {
          shiny: hShiny,
          hpMult: COMBAT_DIFFICULTY.wildHpMult,
        })
      );
    }
    return makeBattleShell(state, 'wild', `${route.name} · 群战波次 (×5)`, queue, {
      routeId: route.id,
      isHorde: true,
    });
  }
  const shiny = rng() < Math.min(1, computeShinyChance(state, route.regionId, { moonNow: now }) * chainBonus);
  const tag = shiny ? '✨ 野生闪光' : wSpawns.includes(pickedId) ? `${WEATHER_META[weather].icon} 天气限定` : '野生';

  const enemy = buildEnemyUnit(pickedId, level, tag, { shiny, hpMult: COMBAT_DIFFICULTY.wildHpMult });
  return makeBattleShell(state, 'wild', `${route.name}`, [enemy], { routeId: route.id });
}

export function autoRestockBalls(state: GameState, now = Date.now()): GameState {
  if (!state.autoCatch.autoBuyBalls) return state;
  const reserve = Math.max(0, state.autoCatch.autoBuyReserveCoins ?? 0);
  let coins = state.coins;
  let totalSpent = 0;
  const nextBalls = { ...state.balls };
  const parts: string[] = [];

  const tryBuy = (bid: BallId, minThreshold: number, batchQty: number) => {
    if (bid === 'poke' || bid === 'master') return;
    const unitPrice = BALLS[bid]?.price ?? 0;
    if (unitPrice <= 0) return;
    if ((nextBalls[bid] ?? 0) >= minThreshold) return;
    const spendable = Math.max(0, coins - reserve);
    const affordable = Math.min(batchQty, Math.floor(spendable / unitPrice));
    if (affordable <= 0) return;
    const cost = affordable * unitPrice;
    coins -= cost;
    totalSpent += cost;
    nextBalls[bid] = (nextBalls[bid] ?? 0) + affordable;
    parts.push(`${BALLS[bid].name}×${affordable}`);
  };

  tryBuy(state.autoCatch.preferredBall, 10, 10);
  if (state.autoCatch.rareBall !== state.autoCatch.preferredBall) {
    tryBuy(state.autoCatch.rareBall, 3, 5);
  }

  if (parts.length === 0) return state;
  return {
    ...state,
    coins,
    balls: nextBalls,
    logs: pushLog(state.logs, 'system', `🤖 自动补球：${parts.join('、')}（-${totalSpent} 金币）`, now),
  };
}

function chooseBallForEnemy(state: GameState, enemy: EnemyUnit): BallId | null {
  if (
    enemy.shiny &&
    state.autoCatch.alwaysCatchShiny &&
    (enemy.isLegendary || enemy.isMythical) &&
    (state.balls.master ?? 0) > 0
  ) {
    return 'master';
  }
  const isUncaught = !state.pokedex[enemy.speciesId]?.caught;

  if (!state.autoCatch.enabled && !enemy.isLegendary && !enemy.isMythical) return null;
  if (enemy.shiny && !state.autoCatch.alwaysCatchShiny) return null;
  if (!enemy.shiny && !enemy.isLegendary && !enemy.isMythical) {
    if (isUncaught && !state.autoCatch.catchUncaught) return null;
    if (!isUncaught && !state.autoCatch.catchDuplicates) return null;
  }

  return 'poke';
}

function isLegendaryMegaId(megaId?: string | null): boolean {
  return Boolean(megaId && MEGA_FORMS[megaId]?.isLegendaryMega);
}

export function findLinearEvolutionFamilyTargetIndex(
  collection: OwnedPokemon[],
  speciesId: number,
  partyUids: string[] = []
): number {
  const exactIdx = collection.findIndex(
    (p) => p.speciesId === speciesId && !isLegendaryMegaId(p.megaId)
  );
  if (exactIdx >= 0) return exactIdx;

  // Follow single-path evolutions forward up to 3 hops (stops before branches like Eevee / Kirlia!)
  const descendants = new Map<number, number>();
  let curId = speciesId;
  for (let depth = 1; depth <= 3; depth += 1) {
    const sp = POKEDEX[curId];
    if (!sp || sp.evolvesTo.length !== 1) break;
    const nextId = sp.evolvesTo[0].to;
    if (descendants.has(nextId) || !POKEDEX[nextId]) break;
    descendants.set(nextId, depth);
    curId = nextId;
  }
  if (descendants.size === 0) return -1;

  const partySet = new Set(partyUids);
  let bestIdx = -1;
  let bestRank = -1;
  let bestParty = -1;
  let bestLv = -1;
  let bestStars = -1;
  for (let i = 0; i < collection.length; i += 1) {
    const mon = collection[i];
    if (isLegendaryMegaId(mon.megaId)) continue;
    const depth = descendants.get(mon.speciesId);
    if (depth === undefined) continue;
    const inParty = partySet.has(mon.uid) ? 1 : 0;
    if (
      depth > bestRank ||
      (depth === bestRank && inParty > bestParty) ||
      (depth === bestRank && inParty === bestParty && mon.level > bestLv) ||
      (depth === bestRank && inParty === bestParty && mon.level === bestLv && mon.stars > bestStars)
    ) {
      bestIdx = i;
      bestRank = depth;
      bestParty = inParty;
      bestLv = mon.level;
      bestStars = mon.stars;
    }
  }
  return bestIdx;
}

export function findCompletedBranchedFamilyTargetIndex(
  collection: OwnedPokemon[],
  speciesId: number,
  pokedex: GameState['pokedex'],
  partyUids: string[] = []
): number {
  const sp = POKEDEX[speciesId];
  if (!sp?.evolvesTo || sp.evolvesTo.length <= 1) return -1;

  // BFS all reachable descendants up to 3 hops
  const visited = new Set<number>([speciesId]);
  const descDepth = new Map<number, number>();
  const queue: Array<{ id: number; depth: number }> = [{ id: speciesId, depth: 0 }];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.depth >= 3) continue;
    const node = POKEDEX[cur.id];
    if (!node?.evolvesTo) continue;
    for (const evo of node.evolvesTo) {
      if (visited.has(evo.to) || !POKEDEX[evo.to]) continue;
      visited.add(evo.to);
      descDepth.set(evo.to, cur.depth + 1);
      queue.push({ id: evo.to, depth: cur.depth + 1 });
    }
  }
  if (descDepth.size === 0) return -1;

  // Only fold if EVERY terminal descendant is already caught in Pokédex
  for (const id of descDepth.keys()) {
    if ((POKEDEX[id]?.evolvesTo?.length ?? 0) === 0 && !pokedex[id]?.caught) {
      return -1;
    }
  }

  const partySet = new Set(partyUids);
  let bestIdx = -1;
  let bestParty = -1;
  let bestLv = -1;
  let bestStars = -1;
  for (let i = 0; i < collection.length; i += 1) {
    const mon = collection[i];
    if (isLegendaryMegaId(mon.megaId)) continue;
    if (!descDepth.has(mon.speciesId)) continue;
    const inParty = partySet.has(mon.uid) ? 1 : 0;
    if (
      inParty > bestParty ||
      (inParty === bestParty && mon.level > bestLv) ||
      (inParty === bestParty && mon.level === bestLv && mon.stars > bestStars)
    ) {
      bestIdx = i;
      bestParty = inParty;
      bestLv = mon.level;
      bestStars = mon.stars;
    }
  }
  return bestIdx;
}

export function registerCapture(
  state: GameState,
  enemy: EnemyUnit,
  now: number
): { state: GameState; wasNewDex: boolean; wasFusion: boolean } {
  const sp = POKEDEX[enemy.speciesId];
  const prevDex = state.pokedex[enemy.speciesId];
  const wasNewDex = !prevDex?.caught;

  const nextPokedex = {
    ...state.pokedex,
    [enemy.speciesId]: {
      seen: true,
      caught: true,
      shinyCaught: Boolean(prevDex?.shinyCaught || enemy.shiny),
      count: (prevDex?.count ?? 0) + 1,
    },
  };

  // Legendary Mega / Primal bosses (e.g. Mega Mewtwo X/Y, Primal Groudon/Kyogre) are independent box instances!
  // Base Mewtwo, Mega Mewtwo X, and Mega Mewtwo Y coexist separately with their own Nature/IV/EV/stars.
  const enemyIsLegMega = isLegendaryMegaId(enemy.megaId);
  const linearIdx = findLinearEvolutionFamilyTargetIndex(
    state.collection,
    enemy.speciesId,
    state.partyUids
  );
  const existingIdx = enemyIsLegMega
    ? state.collection.findIndex(
        (p) => p.speciesId === enemy.speciesId && p.megaId === enemy.megaId
      )
    : linearIdx >= 0
      ? linearIdx
      : findCompletedBranchedFamilyTargetIndex(
          state.collection,
          enemy.speciesId,
          state.pokedex,
          state.partyUids
        );
  let nextCollection = [...state.collection];
  let nextParty = [...state.partyUids];
  const nextTradeCopies = { ...(state.tradeCopies ?? {}) };
  const nextTradeShinyCopies = { ...(state.tradeShinyCopies ?? {}) };
  let nextCandyFactory = state.candyFactory;
  let wasFusion = false;
  let bonusStardust = enemy.shiny ? 25 : enemy.isLegendary ? 40 : 4;
  let nextLogs = state.logs;

  const baseMinIvs = enemy.shiny || enemy.isLegendary || enemy.isMythical ? 3 : 0;
  const huntMinIvs =
    !enemy.isLegendary && !enemy.isMythical && state.hunting?.speciesId === enemy.speciesId
      ? getHuntingChainBonus(state.hunting.chain).minPerfectIvs
      : 0;
  const incomingIvs = rollIvs(Math.max(baseMinIvs, huntMinIvs));
  const incomingNature = rollNature();

  if (existingIdx >= 0) {
    wasFusion = true;
    const old = nextCollection[existingIdx];
    const upgradedShiny = !old.shiny && enemy.shiny;
    const nextStars = Math.min(10, old.stars + 1);
    const capNow = getCurrentLevelCap(state);
    let fedLevel = old.level;
    let fedExp = old.exp;
    let overflowFeedNote = '';
    // Authentic pokecatch-online.app rule: catching a higher-level duplicate upgrades a Rank-0 mon directly!
    if ((old.gemRank ?? 0) === 0 && enemy.level > fedLevel) {
      fedLevel = Math.min(capNow, enemy.level);
      fedExp = 0;
      overflowFeedNote = `（高等级同种直升 Lv.${fedLevel}）`;
    }
    const targetSpName = POKEDEX[old.speciesId]?.name ?? sp.name;
    if (!sp.isLegendary && !sp.isMythical) {
      if ((nextTradeCopies[enemy.speciesId] ?? 0) < 1) {
        nextTradeCopies[enemy.speciesId] = 1;
      } else {
        const cap = getCurrentLevelCap(state);
        const feedExp = Math.max(60, Math.round((25 + enemy.level * 12) * 1.4));
        if (fedLevel < cap) {
          fedExp += feedExp;
          while (fedLevel < cap && fedExp >= expForLevel(fedLevel)) {
            fedExp -= expForLevel(fedLevel);
            fedLevel += 1;
          }
          if (fedLevel >= cap) fedExp = 0;
          overflowFeedNote = `（多余体转化为经验 +${feedExp}）`;
        } else {
          nextCandyFactory = {
            ...(nextCandyFactory ?? {}),
            speedLevel: nextCandyFactory?.speedLevel ?? 0,
            storageLevel: nextCandyFactory?.storageLevel ?? 0,
            rareCandies: nextCandyFactory?.rareCandies ?? 0,
            expCandies: (nextCandyFactory?.expCandies ?? 0) + 1,
            progressMs: nextCandyFactory?.progressMs ?? 0,
            totalProduced: nextCandyFactory?.totalProduced ?? 0,
          };
          overflowFeedNote = '（满级多余体转化为经验糖果 +1）';
        }
      }
      if (enemy.shiny && old.shiny) {
        nextTradeShinyCopies[enemy.speciesId] = Math.min(
          10,
          (nextTradeShinyCopies[enemy.speciesId] ?? 0) + 1
        );
      }
    }
    const oldInParty = state.partyUids.includes(old.uid);
    const otherPartyHasMega =
      oldInParty &&
      state.partyUids.some(
        (pid) => pid !== old.uid && Boolean(nextCollection.find((p) => p.uid === pid)?.megaId)
      );
    const nextMegaId =
      old.megaId ?? (enemy.megaId && !otherPartyHasMega ? enemy.megaId : null);
    const updated: OwnedPokemon = {
      ...old,
      level: fedLevel,
      exp: fedExp,
      shiny: old.shiny || enemy.shiny,
      stars: nextStars,
      megaId: nextMegaId,
      ivs: mergeIvs(old.ivs, incomingIvs),
    };
    nextCollection[existingIdx] = updated;
    bonusStardust += 8;
    const isFamilyFusion = old.speciesId !== enemy.speciesId;
    if (upgradedShiny) {
      nextLogs = pushLog(
        nextLogs,
        'shiny',
        isFamilyFusion
          ? `✨ 捕获【闪光 ${sp.name}】！已自动升华【${targetSpName}】为 ✨闪光形态（全属性永久+10%）！`
          : `✨ 捕获【闪光 ${sp.name}】！已将你的 ${sp.name} 升华为 ✨闪光形态（全属性永久+10%）！`,
        now
      );
    } else if (overflowFeedNote) {
      nextLogs = pushLog(
        nextLogs,
        'catch',
        `🍖 捕获【${sp.name}】喂养给【${targetSpName}】${overflowFeedNote}`,
        now
      );
    } else if (wasNewDex || isFamilyFusion) {
      nextLogs = pushLog(
        nextLogs,
        'catch',
        isFamilyFusion
          ? `🔴 捕获【${sp.name}】自动融合至【${targetSpName}】（+${bonusStardust} 星尘）！`
          : `🔴 重复捕获【${sp.name}】融合（+${bonusStardust} 星尘）！`,
        now
      );
    }
  } else {
    const fresh: OwnedPokemon = {
      uid: nextUid('mon'),
      speciesId: enemy.speciesId,
      level: enemy.level,
      exp: 0,
      shiny: enemy.shiny,
      stars: 1,
      megaId: enemy.megaId ?? null,
      formId: enemy.formId ?? null,
      supremeRank: 0,
      caughtAt: now,
      caughtRegion: state.activeRegionId,
      locked: enemy.shiny || enemy.isLegendary || enemy.isMythical,
      nature: incomingNature,
      ivs: incomingIvs,
      evs: [0, 0, 0, 0, 0, 0],
    };
    nextCollection.push(fresh);
    if (nextParty.length < 6) {
      const byUid = new Map(nextCollection.map((p) => [p.uid, p]));
      const curPartyMons = nextParty
        .map((uid) => byUid.get(uid))
        .filter((p): p is OwnedPokemon => Boolean(p));
      const partyHasMega = curPartyMons.some((p) => Boolean(p.megaId));
      const partyHasLeg = curPartyMons.some((p) => {
        const pSp = POKEDEX[p.speciesId];
        return Boolean(pSp?.isLegendary || pSp?.isMythical);
      });
      const freshIsMega = Boolean(fresh.megaId);
      const freshIsLeg = Boolean(enemy.isLegendary || enemy.isMythical);
      if (!(freshIsMega && partyHasMega) && !(freshIsLeg && partyHasLeg)) {
        nextParty.push(fresh.uid);
      }
    }
    if (enemy.shiny) {
      nextLogs = pushLog(
        nextLogs,
        'shiny',
        `✨ 奇迹出货！成功捕获【闪光 ${enemy.name}】Lv.${enemy.level}（全属性永久 +10%）！`,
        now
      );
    } else if (enemy.isLegendary || enemy.isMythical) {
      nextLogs = pushLog(
        nextLogs,
        'raid',
        `👑 传说降临！成功收服【${enemy.name}】Lv.${enemy.level} 加入你的队伍/宝可梦箱！`,
        now
      );
    } else if (wasNewDex) {
      nextLogs = pushLog(
        nextLogs,
        'catch',
        `📖 新图鉴点亮！捕获【${sp.name}】Lv.${enemy.level}！`,
        now
      );
    }
  }

  const nextDaily = ensureTodayDailyProgress(state.daily, now);
  const nextTelemetry = ensureTelemetry(state.telemetry, now);
  nextTelemetry.catches += 1;
  if (enemy.shiny) nextTelemetry.shinies += 1;
  nextTelemetry.recentCatches = [
    {
      speciesId: enemy.speciesId,
      shiny: enemy.shiny,
      formId: enemy.formId ?? null,
      megaId: enemy.megaId ?? null,
      wasNewDex,
      wasFusion,
      ts: now,
    },
    ...nextTelemetry.recentCatches,
  ].slice(0, 12);

  return {
    wasNewDex,
    wasFusion,
    state: {
      ...state,
      collection: nextCollection,
      partyUids: nextParty,
      pokedex: nextPokedex,
      tradeCopies: nextTradeCopies,
      tradeShinyCopies: nextTradeShinyCopies,
      candyFactory: nextCandyFactory,
      stardust: state.stardust + bonusStardust,
      daily: { ...nextDaily, catches: nextDaily.catches + 1 },
      telemetry: nextTelemetry,
      stats: {
        ...state.stats,
        totalCaught: state.stats.totalCaught + 1,
        totalShinies: state.stats.totalShinies + (enemy.shiny ? 1 : 0),
      },
      logs: nextLogs,
    },
  };
}

function awardPartyExp(
  state: GameState,
  baseExp: number,
  now: number
): GameState {
  const cap = getCurrentLevelCap(state);
  const luckyEggMult =
    state.activeBerry === 'lucky_egg' && state.activeBerryRemaining > 0 ? 1.5 : 1.0;

  let nextLogs = state.logs;
  const nextPokedex = { ...state.pokedex };
  const partySet = new Set(state.partyUids);

  const nextCollection = state.collection.map((mon) => {
    if (!partySet.has(mon.uid)) return mon;
    let level = mon.level;
    let exp = mon.exp;
    let speciesId = mon.speciesId;
    const rank = Math.max(0, Math.min(5, Math.floor(mon.gemRank ?? 0)));

    if (level < cap) {
      const buddyMult = state.buddyUid === mon.uid ? 1.3 : 1.0;
      exp =
        mon.exp +
        Math.max(4, Math.round(baseExp * luckyEggMult * buddyMult));

      while (level < cap && exp >= expForLevel(level, rank)) {
        exp -= expForLevel(level, rank);
        level += 1;
      }
    }
    if (level >= cap) exp = 0;

    if (state.autoCatch.autoEvolve) {
      const visited = new Set<number>([speciesId]);
      while (true) {
        const sp = POKEDEX[speciesId];
        if (!sp || sp.evolvesTo.length !== 1) break;
        const evo = sp.evolvesTo.find((e) => level >= e.level && !visited.has(e.to));
        if (!evo || !POKEDEX[evo.to]) break;
        const oldName = sp.name;
        speciesId = evo.to;
        visited.add(speciesId);
        const newSp = POKEDEX[speciesId];
        const prevDex = nextPokedex[speciesId];
        nextPokedex[speciesId] = {
          seen: true,
          caught: true,
          shinyCaught: Boolean(prevDex?.shinyCaught || mon.shiny),
          count: (prevDex?.count ?? 0) + 1,
        };
        nextLogs = pushLog(
          nextLogs,
          'evolve',
          `🌟 进化成功！【${mon.shiny ? '✨' : ''}${oldName}】进化为了【${newSp.name}】(Lv.${level})！`,
          now
        );
      }
    }
    return { ...mon, level, exp, speciesId };
  });

  return { ...state, collection: nextCollection, pokedex: nextPokedex, logs: nextLogs };
}

function consumeBerryCharge(state: GameState, now: number = Date.now()): GameState {
  if (!state.activeBerry || state.activeBerryRemaining <= 0) return state;
  const prevBerry = state.activeBerry;
  const rem = state.activeBerryRemaining - 1;
  if (rem > 0) {
    return {
      ...state,
      activeBerry: prevBerry,
      activeBerryRemaining: rem,
    };
  }
  const helperBonuses = getDaycareHelperBonuses(state);
  const owned = state.berries[prevBerry] ?? 0;
  if (state.autoRefillBerry || state.autoBuyBerry || helperBonuses.autoFeedBerry) {
    const def = BERRIES[prevBerry];
    const perBerry = Math.max(1, Math.round(def.charges * helperBonuses.berryChargeMult));
    const d = ensureTodayDailyProgress(state.daily, now);
    if (owned > 0) {
      return {
        ...state,
        berries: { ...state.berries, [prevBerry]: owned - 1 },
        activeBerry: prevBerry,
        activeBerryRemaining: perBerry,
        daily: { ...d, berriesUsed: d.berriesUsed + 1 },
        logs: pushLog(
          state.logs,
          'system',
          `${def.icon} 自动续喂 1 个【${def.name}】（剩余 ${perBerry} 场 · 库存 ${owned - 1}）`,
          now
        ),
      };
    }
    if (state.autoBuyBerry && state.coins >= def.price) {
      return {
        ...state,
        coins: state.coins - def.price,
        activeBerry: prevBerry,
        activeBerryRemaining: perBerry,
        daily: { ...d, berriesUsed: d.berriesUsed + 1 },
        logs: pushLog(
          state.logs,
          'system',
          `${def.icon} 自动购入并续吃 1 个【${def.name}】（-${def.price}金 · 剩余 ${perBerry} 场）`,
          now
        ),
      };
    }
  }
  return {
    ...state,
    activeBerry: null,
    activeBerryRemaining: 0,
  };
}

function consumeCelebrityAssist(state: GameState): GameState {
  const assist = state.celebrities?.activeAssist;
  if (!state.celebrities || !assist || assist.remainingBattles <= 0) return state;
  const rem = assist.remainingBattles - 1;
  return {
    ...state,
    celebrities: {
      ...state.celebrities,
      activeAssist: rem > 0 ? { ...assist, remainingBattles: rem } : null,
    },
  };
}

function maybeAdvanceAutoDexCruise(state: GameState, now: number): GameState {
  if (!state.autoCatch.autoDexCruise) return state;
  const curRoute = ROUTE_MAP[state.activeRouteId];
  if (!curRoute) return state;
  const curSpecies = [...curRoute.spawns, ...(curRoute.rareSpawns ?? [])];
  if (curSpecies.some((sid) => !state.pokedex[sid]?.caught)) return state;

  for (const reg of REGIONS) {
    if (!isRegionUnlocked(state, reg.id)) continue;
    const badges = getRegionBadges(state, reg.id);
    for (const r of reg.routes) {
      if (r.id === curRoute.id) continue;
      if (badges < r.requiredBadges) continue;
      const routeSpecies = [...r.spawns, ...(r.rareSpawns ?? [])];
      if (routeSpecies.some((sid) => !state.pokedex[sid]?.caught)) {
        return {
          ...state,
          activeRegionId: r.regionId,
          activeRouteId: r.id,
          logs: pushLog(
            state.logs,
            'system',
            `🧭 自动清图鉴巡航：当前路线全图鉴已齐，自动前往【${REGION_MAP[r.regionId].name} · ${r.name}】！`,
            now
          ),
        };
      }
    }
  }
  return state;
}

export function abandonPausedShiny(
  state: GameState,
  rng: () => number = Math.random,
  now: number = Date.now()
): GameState {
  const activeEnemy = state.battle?.enemyQueue[state.battle.enemyIndex];
  const name = activeEnemy?.name ?? '闪光宝可梦';
  return {
    ...state,
    battle: spawnWildBattle(state, rng, now),
    logs: pushLog(state.logs, 'system', `💨 已放弃【闪光 ${name}】，继续野外巡逻。`, now),
  };
}

export function tapBattleAssist(
  state: GameState,
  now = Date.now()
): { state: GameState; damage: number } {
  const curBattle = state.battle;
  if (!curBattle) return { state, damage: 0 };

  if (curBattle.capturePhase) {
    if (curBattle.capturePhase.result !== 'shaking') {
      return { state, damage: 0 };
    }
    const nextTimerMs = Math.max(20, curBattle.capturePhase.timerMs - 180);
    return {
      state: {
        ...state,
        battle: {
          ...curBattle,
          capturePhase: { ...curBattle.capturePhase, timerMs: nextTimerMs },
        },
      },
      damage: 0,
    };
  }

  if (curBattle.pausedForShiny) return { state, damage: 0 };

  const activeEnemy = curBattle.enemyQueue[curBattle.enemyIndex];
  const party = getPartyPokemon(state);
  const activeMon = party[curBattle.activeSlot] ?? party[0];
  if (!activeEnemy || !activeMon || activeEnemy.hp <= 0) {
    return { state, damage: 0 };
  }

  const eliteTier = state.elite?.highestTierCleared ?? 0;
  const shinyDexMult = getShinyDexBonus(state).statMult;
  const pStats = computePokemonStats(activeMon, eliteTier, shinyDexMult);
  const rawDamage = Math.max(8, Math.round(Math.max(pStats.attack, pStats.spAttack) * 0.12));
  const nextHp = Math.max(1, activeEnemy.hp - rawDamage);
  const dealt = Math.max(0, activeEnemy.hp - nextHp);
  if (dealt <= 0) {
    return { state, damage: 0 };
  }

  const nextEnemyQueue = curBattle.enemyQueue.map((e, idx) =>
    idx === curBattle.enemyIndex ? { ...e, hp: nextHp } : e
  );
  const nextTelemetry = ensureTelemetry(state.telemetry, now);
  nextTelemetry.damageByUid[activeMon.uid] = (nextTelemetry.damageByUid[activeMon.uid] ?? 0) + dealt;

  return {
    damage: dealt,
    state: {
      ...state,
      telemetry: nextTelemetry,
      battle: {
        ...curBattle,
        enemyQueue: nextEnemyQueue,
        lastPlayerHitAt: now,
        lastEffectText: `⚡应援 -${dealt}`,
        lastEffectColor: '#fde047',
      },
    },
  };
}

export function stepGameState(
  prev: GameState,
  rawDeltaMs: number,
  rng: () => number = Math.random,
  now: number = Date.now()
): GameState {
  const speedBoost = 1 + (prev.upgrades.battle_speed ?? 0) * 0.1;
  const clampedDtMs = Math.min(800, Math.max(16, rawDeltaMs));
  const deltaMs = clampedDtMs * prev.gameSpeed * speedBoost;

  let state: GameState = { ...prev, lastTickAt: now };
  state = tickDaycareCandies(state, clampedDtMs, now);

  if (state.battle?.victoryPhase) {
    const nextTimerMs = state.battle.victoryPhase.timerMs - rawDeltaMs;
    if (nextTimerMs > 0) {
      state.battle = {
        ...state.battle,
        victoryPhase: {
          ...state.battle.victoryPhase,
          timerMs: nextTimerMs,
        },
      };
      return state;
    }
    return { ...state, battle: spawnWildBattle(state, rng, now) };
  }

  // 1. Dynamic Weather Rotation across all 6 regions
  state.weatherTimerMs -= rawDeltaMs;
  if (state.weatherTimerMs <= 0) {
    state.weatherTimerMs = WEATHER_DURATION_MS;
    const nextWeather = { ...state.weatherByRegion };
    for (const r of Object.keys(nextWeather) as RegionId[]) {
      nextWeather[r] = ALL_WEATHERS[Math.floor(rng() * ALL_WEATHERS.length)];
    }
    state.weatherByRegion = nextWeather;
  }

  // 2. Raid Ticket passive regeneration (up to 5 tickets)
  if (state.raidTickets < 5) {
    state.raidCooldownMs -= rawDeltaMs;
    if (state.raidCooldownMs <= 0) {
      state.raidTickets = Math.min(5, state.raidTickets + 1);
      state.raidCooldownMs = RAID_TICKET_REGEN_MS;
    }
  } else {
    state.raidCooldownMs = RAID_TICKET_REGEN_MS;
  }

  // 2b. Wonder Trade passive charge regeneration (up to 5 charges)
  const curWtCharges = state.wonderTradeCharges ?? WONDER_TRADE_MAX_CHARGES;
  if (curWtCharges < WONDER_TRADE_MAX_CHARGES) {
    const nextWtCooldown = (state.wonderTradeCooldownMs ?? WONDER_TRADE_REGEN_MS) - rawDeltaMs;
    if (nextWtCooldown <= 0) {
      state.wonderTradeCharges = Math.min(WONDER_TRADE_MAX_CHARGES, curWtCharges + 1);
      state.wonderTradeCooldownMs = WONDER_TRADE_REGEN_MS;
    } else {
      state.wonderTradeCooldownMs = nextWtCooldown;
    }
  } else {
    state.wonderTradeCharges = curWtCharges;
    state.wonderTradeCooldownMs = WONDER_TRADE_REGEN_MS;
  }

  // 2c. Underground mining energy regeneration & Candy Factory passive production
  if (state.underground) {
    const curEnergy = state.underground.energy ?? UNDERGROUND_MAX_ENERGY;
    if (curEnergy < UNDERGROUND_MAX_ENERGY) {
      const nextCd = (state.underground.energyCooldownMs ?? UNDERGROUND_REGEN_MS) - rawDeltaMs;
      if (nextCd <= 0) {
        state.underground = {
          ...state.underground,
          energy: Math.min(UNDERGROUND_MAX_ENERGY, curEnergy + 1),
          energyCooldownMs: UNDERGROUND_REGEN_MS,
        };
      } else {
        state.underground = { ...state.underground, energyCooldownMs: nextCd };
      }
    } else {
      state.underground = {
        ...state.underground,
        energy: curEnergy,
        energyCooldownMs: UNDERGROUND_REGEN_MS,
      };
    }
  }
  state = tickCandyFactory(state, rawDeltaMs, rng);
  state = advanceUndergroundExpeditions(state, rawDeltaMs, rng, now);

  // 2d. If paused for a wild Shiny due to 0 balls, auto-restock/resume capture once a ball is available!
  if (state.battle?.pausedForShiny) {
    const frozenBattle: ActiveBattle = {
      ...state.battle,
      enemyQueue: state.battle.enemyQueue.map((e) => ({ ...e })),
      partyHp: [...state.battle.partyHp],
      partyMaxHp: [...state.battle.partyMaxHp],
    };
    const activeEnemy = frozenBattle.enemyQueue[frozenBattle.enemyIndex];
    if (activeEnemy) {
      state = autoRestockBalls(state, now);
      const ballId = chooseBallForEnemy(state, activeEnemy) ?? 'poke';
      const weather = state.weatherByRegion[state.activeRegionId] ?? 'clear';
      if (ballId !== 'poke' && (state.balls[ballId] ?? 0) > 0) {
        state.balls = { ...state.balls, [ballId]: state.balls[ballId] - 1 };
      }
      const chancePct = computeCaptureChancePct(state, activeEnemy.speciesId, ballId, {
        weather,
        isNight: getMoonPhaseState(now).isNight,
        shiny: activeEnemy.shiny,
      });
      frozenBattle.pausedForShiny = false;
      frozenBattle.capturePhase = {
        ballId,
        chancePct,
        shakesLeft: 3,
        timerMs: 560,
        result: 'shaking',
        wasNewDex: !state.pokedex[activeEnemy.speciesId]?.caught,
        wasFusion: state.collection.some((p) => p.speciesId === activeEnemy.speciesId),
      };
      state.battle = frozenBattle;
      return state;
    }
    return state;
  }

  // Ensure an active battle exists
  const party = getPartyPokemon(state);
  if (party.length === 0) return state;
  if (!state.battle) {
    state.battle = spawnWildBattle(state, rng, now);
    const enemy = state.battle.enemyQueue[0];
    if (enemy && !state.pokedex[enemy.speciesId]?.seen) {
      state.pokedex = {
        ...state.pokedex,
        [enemy.speciesId]: { seen: true, caught: false, shinyCaught: false, count: 0 },
      };
    }
    return state;
  }

  const battle: ActiveBattle = {
    ...state.battle,
    enemyQueue: state.battle.enemyQueue.map((e) => ({ ...e })),
    partyHp: [...state.battle.partyHp],
    partyMaxHp: [...state.battle.partyMaxHp],
  };

  // 3. Handle Capture Shake Animation Phase (wild or legendary raid capture!)
  if (battle.capturePhase) {
    const cp = { ...battle.capturePhase, timerMs: battle.capturePhase.timerMs - deltaMs };
    battle.capturePhase = cp;
    if (cp.timerMs <= 0) {
      if (cp.result === 'shaking') {
        const enemy = battle.enemyQueue[battle.enemyIndex];
        const caught = rng() * 100 < cp.chancePct;
        if (caught) {
          const capRes = registerCapture(state, enemy, now);
          state = capRes.state;
          if (battle.kind === 'wild') {
            state = maybeAdvanceAutoDexCruise(state, now);
          }
          cp.result = 'caught';
          cp.wasNewDex = capRes.wasNewDex;
          cp.wasFusion = capRes.wasFusion;
          cp.timerMs = 520;
        } else {
          // Ball Saver refund check
          const saverChance = (state.upgrades.ball_saver ?? 0) * 0.08;
          if (cp.ballId !== 'poke' && cp.ballId !== 'master' && rng() < saverChance) {
            state.balls = { ...state.balls, [cp.ballId]: (state.balls[cp.ballId] ?? 0) + 1 };
          }
          cp.result = 'escaped';
          cp.timerMs = 450;
          const isRaidCapture =
            battle.kind === 'raid_legendary' || battle.kind === 'raid_shiny';
          if (isRaidCapture) {
            const nextGauge = Math.min(
              RAID_MASTER_GAUGE_MAX,
              (state.raidMasterGauge ?? 0) + RAID_MASTER_GAUGE_PER_MISS
            );
            state.raidMasterGauge = nextGauge;
            state.logs = pushLog(
              state.logs,
              'battle',
              `💨 【${enemy.shiny ? '✨闪光 ' : ''}${enemy.name}】挣脱了 ${BALLS[cp.ballId].name} 逃走了！（保底槽 ${nextGauge}/${RAID_MASTER_GAUGE_MAX}）`,
              now
            );
          } else if (enemy.shiny || enemy.isLegendary) {
            state.logs = pushLog(
              state.logs,
              'battle',
              `💨 【${enemy.shiny ? '✨闪光 ' : ''}${enemy.name}】挣脱了 ${BALLS[cp.ballId].name} 逃走了！`,
              now
            );
          }
        }
        battle.capturePhase = cp;
      } else {
        // Done with capture celebration/escape -> continue raid loop if active, otherwise spawn next wild encounter!
        const nextState =
          battle.kind === 'raid_legendary' || battle.kind === 'raid_shiny'
            ? tryContinueRaidLoop({ ...state, battle }, battle.kind, rng, now)
            : { ...state, battle: spawnWildBattle(state, rng, now) };
        const nextEnemy =
          nextState.battle?.kind === 'wild' ? nextState.battle.enemyQueue[0] : undefined;
        if (nextEnemy && !nextState.pokedex[nextEnemy.speciesId]?.seen) {
          nextState.pokedex = {
            ...nextState.pokedex,
            [nextEnemy.speciesId]: { seen: true, caught: false, shinyCaught: false, count: 0 },
          };
        }
        return nextState;
      }
    }
    state.battle = battle;
    return state;
  }

  // 4. Active Combat Tick
  const celebBonuses = getCelebrityBonuses(state);
  const assistMult = 1.0;

  const effectiveDeltaMs =
    battle.kind === 'gym' || battle.kind === 'league' || battle.kind === 'elite'
      ? Math.min(clampedDtMs * 1.15, deltaMs)
      : deltaMs;

  battle.elapsedMs += effectiveDeltaMs;
  battle.nextPlayerAttackMs -= effectiveDeltaMs;
  battle.nextEnemyAttackMs -= effectiveDeltaMs;

  const activeEnemy = battle.enemyQueue[battle.enemyIndex];
  const weather = state.weatherByRegion[state.activeRegionId] ?? 'clear';

  // Ensure activeSlot points to an alive party member
  if ((battle.partyHp[battle.activeSlot] ?? 0) <= 0) {
    const nextAlive = battle.partyHp.findIndex((hp) => hp > 0);
    if (nextAlive >= 0) {
      battle.activeSlot = nextAlive;
      battle.playerStatus = null;
    }
  }

  // Player Attack Turn
  const eliteTier = state.elite?.highestTierCleared ?? 0;
  const shinyDexMult = getShinyDexBonus(state).statMult;
  if (battle.nextPlayerAttackMs <= 0 && activeEnemy && activeEnemy.hp > 0) {
    const activeMon = party[battle.activeSlot] ?? party[0];
    const pStats = computePokemonStats(activeMon, eliteTier, shinyDexMult);
    const maxHpCur = battle.partyMaxHp[battle.activeSlot] ?? pStats.maxHp;
    const nextPlayerCd = Math.max(380, 760 - Math.min(260, pStats.speed * 0.7));

    const pStatus = battle.playerStatus;
    let playerSkipped = false;
    if (pStatus === 'freeze' || pStatus === 'sleep') {
      battle.playerStatus = null;
      battle.nextPlayerAttackMs = nextPlayerCd;
      battle.lastEffectText = `${STATUS_META[pStatus].icon} 解除${STATUS_META[pStatus].name}，本回合跳过攻击!`;
      battle.lastEffectColor = STATUS_META[pStatus].color;
      playerSkipped = true;
    } else if (pStatus === 'paralyze' && rng() < 0.18) {
      battle.nextPlayerAttackMs = nextPlayerCd;
      battle.lastEffectText = '⚡ 麻痹无法动弹!';
      battle.lastEffectColor = STATUS_META.paralyze.color;
      playerSkipped = true;
    }

    if (!playerSkipped) {
      const isRaid =
        battle.kind === 'raid_legendary' ||
        battle.kind === 'raid_mega' ||
        battle.kind === 'raid_shiny';
      const raidMult = isRaid ? 1 + (state.upgrades.raid_power ?? 0) * 0.06 : 1.0;
      // In Raids, all alive teammates contribute 8% assist damage alongside the active attacker!
      const aliveAllies = battle.partyHp.filter((hp) => hp > 0).length;
      const teamAssistMult = isRaid ? 1 + Math.max(0, aliveAllies - 1) * COMBAT_DIFFICULTY.raidAllyAssistPct : 1.0;
      const playerAbility = getPokemonAbility(
        activeMon.speciesId,
        pStats.types,
        activeMon.megaId,
        activeMon.formId
      ).id;
      const enemyAbility = getPokemonAbility(
        activeEnemy.speciesId,
        activeEnemy.types,
        activeEnemy.megaId,
        activeEnemy.formId
      ).id;

      const totalExtraMult =
        raidMult *
        teamAssistMult *
        celebBonuses.powerMult *
        (isRaid ? celebBonuses.raidMult : 1.0) *
        assistMult;

      let hit: ReturnType<typeof calculateDamage>;
      if (activeMon.speciesId === 493) {
        let bestType: PokemonType = 'normal';
        let bestEff = -1;
        for (const t of ALL_POKEMON_TYPES) {
          if (enemyAbility === 'levitate' && t === 'ground') continue;
          if (enemyAbility === 'water_absorb' && t === 'water') continue;
          if (enemyAbility === 'flash_fire' && t === 'fire') continue;
          if (enemyAbility === 'volt_absorb' && t === 'electric') continue;
          const eff =
            typeEffectiveness(t, activeEnemy.types) *
            applyPrimalAbilityMult(t, activeEnemy.types, activeEnemy.megaId).mult;
          if (eff > bestEff) {
            bestEff = eff;
            bestType = t;
          }
        }
        const safeEff = Math.max(0, bestEff);
        const useSpecial = pStats.spAttack >= pStats.attack;
        const offStat = useSpecial ? pStats.spAttack : pStats.attack;
        let defStat = useSpecial
          ? (activeEnemy.spDefense ?? activeEnemy.defense)
          : activeEnemy.defense;
        let modExtraMult =
          totalExtraMult * (1 + (state.worldBoss?.arceusEliteCleared ?? 0) * 0.02);
        if (enemyAbility === 'thick_fat' && (bestType === 'fire' || bestType === 'ice')) {
          modExtraMult *= 0.5;
        }
        if (enemyAbility === 'intimidate' && !useSpecial) {
          modExtraMult *= 0.85;
        }
        if (enemyAbility === 'marvel_scale' && battle.enemyStatus) {
          defStat *= 1.25;
        }
        const lv = Math.max(1, activeMon.level);
        const base = (((2 * lv) / 5 + 2) * 100 * (offStat / Math.max(1, defStat))) / 50 + 2;
        const isCrit = rng() < 0.0625;
        const critMult = isCrit ? 1.5 : 1.0;
        const wMult = weatherDamageMult(bestType, weather);
        const rand = 0.85 + rng() * 0.15;
        const damage =
          safeEff === 0
            ? 0
            : Math.max(1, Math.round(base * 1.5 * critMult * safeEff * wMult * rand * modExtraMult));
        hit = {
          damage,
          mult: safeEff,
          moveId: 'sig_judgment',
          moveName: '制裁光砾',
          movePower: 150,
          attackType: bestType,
          isCrit,
          drainPct: 0,
        };
      } else {
        hit = calculateDamage(
          {
            speciesId: activeMon.speciesId,
            types: pStats.types,
            attack: pStats.attack,
            spAttack: pStats.spAttack,
            level: activeMon.level,
            abilityId: playerAbility,
            status: battle.playerStatus,
          },
          {
            level: activeEnemy.level,
            types: activeEnemy.types,
            defense: activeEnemy.defense,
            spDefense: activeEnemy.spDefense,
            megaId: activeEnemy.megaId,
            abilityId: enemyAbility,
            status: battle.enemyStatus,
          },
          weather,
          totalExtraMult,
          rng
        );
      }
      const arceusBonusPct = activeMon.speciesId === 493 ? getArceusPlateBonusPct(state) : 0;
      const pStatsWithPlate =
        arceusBonusPct > 0
          ? computePokemonStats(activeMon, eliteTier, shinyDexMult, arceusBonusPct)
          : pStats;
      if (hit.damage > 0) {
        const nightMult = getNightTypeDamageMult(hit.attackType, now);
        const plateMult = arceusBonusPct > 0 ? pStatsWithPlate.attack / Math.max(1, pStats.attack) : 1;
        hit.damage = Math.max(1, Math.round(hit.damage * nightMult * plateMult));
      }
      const finalDmg = hit.damage;
      activeEnemy.hp = Math.max(0, activeEnemy.hp - finalDmg);
      if (finalDmg > 0) {
        const nextTelemetry = ensureTelemetry(state.telemetry, now);
        nextTelemetry.damageByUid[activeMon.uid] =
          (nextTelemetry.damageByUid[activeMon.uid] ?? 0) + finalDmg;
        state.telemetry = nextTelemetry;
      }
      let healAmount = 0;
      if (hit.drainPct > 0) {
        healAmount = Math.max(2, Math.round(finalDmg * hit.drainPct));
        battle.partyHp[battle.activeSlot] = Math.min(
          maxHpCur,
          (battle.partyHp[battle.activeSlot] ?? 0) + healAmount
        );
      }
      battle.lastMoveType = hit.attackType;
      battle.lastMoveId = hit.moveId;
      battle.lastMoveName = hit.moveName;
      battle.lastMovePower = hit.movePower;
      battle.lastMoveDamage = finalDmg;
      battle.lastMoveEff = hit.mult;
      battle.lastMoveCrit = hit.isCrit;
      battle.lastMoveHeal = healAmount;
      battle.lastMoveRage = false;
      battle.lastMoveTarget = 'enemy';
      battle.lastMoveSeq = (battle.lastMoveSeq ?? 0) + 1;
      battle.lastPlayerHitAt = now;
      battle.nextPlayerAttackMs = nextPlayerCd;

      const critTag = hit.isCrit ? '💥暴击 ' : '';
      if (hit.blockedText) {
        battle.lastEffectText = hit.blockedText;
        battle.lastEffectColor = '#fb923c';
      } else if (hit.mult >= 4) {
        battle.lastEffectText = `${critTag}${hit.moveName} · 4× 超级绝佳! -${finalDmg}`;
        battle.lastEffectColor = '#fde047';
      } else if (hit.mult >= 2) {
        battle.lastEffectText = `${critTag}${hit.moveName} · 效果绝佳! -${finalDmg}`;
        battle.lastEffectColor = '#4ade80';
      } else if (hit.mult <= 0.5) {
        battle.lastEffectText = `${critTag}${hit.moveName} · 效果微弱 -${finalDmg}`;
        battle.lastEffectColor = '#94a3b8';
      } else {
        battle.lastEffectText = `${critTag}${hit.moveName} -${finalDmg}`;
        battle.lastEffectColor = hit.isCrit ? '#fde047' : '#f8fafc';
      }

      if (finalDmg > 0) {
        battle.zeroDamageStreak = 0;
      } else {
        battle.zeroDamageStreak = (battle.zeroDamageStreak ?? 0) + 1;
        if (battle.zeroDamageStreak >= 6) {
          const struggleDmg = Math.max(10, Math.round(activeEnemy.maxHp * 0.12));
          activeEnemy.hp = Math.max(0, activeEnemy.hp - struggleDmg);
          battle.zeroDamageStreak = 0;
          battle.lastEffectText = `💥 挣扎破局 -${struggleDmg}`;
          battle.lastEffectColor = '#fde047';
        }
      }

      if (finalDmg > 0 && activeEnemy.hp > 0 && !battle.enemyStatus) {
        const inflicted = rollInflictStatus(hit.attackType, activeEnemy.types, rng);
        if (inflicted) {
          battle.enemyStatus = inflicted;
          battle.lastEffectText = `${battle.lastEffectText} · ${STATUS_META[inflicted].icon}${STATUS_META[inflicted].name}!`;
        }
      }
    }

    // Player DoT after player turn
    if (
      (battle.partyHp[battle.activeSlot] ?? 0) > 0 &&
      (battle.playerStatus === 'burn' || battle.playerStatus === 'poison')
    ) {
      const dotDmg =
        battle.playerStatus === 'burn'
          ? Math.max(1, Math.round(maxHpCur / 16))
          : Math.max(1, Math.round(maxHpCur / 12));
      battle.partyHp[battle.activeSlot] = Math.max(0, (battle.partyHp[battle.activeSlot] ?? 0) - dotDmg);
      if (battle.partyHp[battle.activeSlot] <= 0) {
        const nextAlive = battle.partyHp.findIndex((hp) => hp > 0);
        if (nextAlive >= 0) {
          battle.activeSlot = nextAlive;
          battle.playerStatus = null;
        }
      }
    }
  }

  // Enemy Attack Turn (if still alive)
  if (battle.nextEnemyAttackMs <= 0 && activeEnemy && activeEnemy.hp > 0) {
    const activeMon = party[battle.activeSlot] ?? party[0];
    const pStats = computePokemonStats(activeMon, eliteTier, shinyDexMult);
    const nextEnemyCd = Math.max(
      440,
      COMBAT_DIFFICULTY.enemyBaseCdMs - Math.min(220, activeEnemy.speed * 0.6)
    );
    const eStatus = battle.enemyStatus;
    let enemySkipped = false;
    if (eStatus === 'freeze' || eStatus === 'sleep') {
      battle.enemyStatus = null;
      battle.nextEnemyAttackMs = nextEnemyCd;
      battle.lastEffectText = `敌方 ${STATUS_META[eStatus].icon} 解除${STATUS_META[eStatus].name}!`;
      battle.lastEffectColor = STATUS_META[eStatus].color;
      enemySkipped = true;
    } else if (eStatus === 'paralyze' && rng() < 0.18) {
      battle.nextEnemyAttackMs = nextEnemyCd;
      battle.lastEffectText = '敌方 ⚡ 麻痹无法动弹!';
      battle.lastEffectColor = STATUS_META.paralyze.color;
      enemySkipped = true;
    }

    if (!enemySkipped) {
      const baseEnemyDmgScale =
        battle.kind === 'wild'
          ? COMBAT_DIFFICULTY.wildEnemyDmg
          : battle.kind === 'elite'
            ? COMBAT_DIFFICULTY.eliteEnemyDmg
            : battle.kind.startsWith('raid')
              ? COMBAT_DIFFICULTY.raidEnemyDmg
              : battle.kind === 'league'
                ? COMBAT_DIFFICULTY.leagueEnemyDmg
                : COMBAT_DIFFICULTY.gymEnemyDmg;
      const gymRegion = battle.gymId ? GYM_MAP[battle.gymId]?.regionId : undefined;
      const regionDmgMult =
        (battle.kind === 'gym' || battle.kind === 'league') && gymRegion
          ? (REGION_DIFFICULTY_SCALE[gymRegion]?.dmgMult ?? 1)
          : 1;
      const enemyDmgScale =
        (battle.kind === 'raid_legendary'
          ? baseEnemyDmgScale *
            RAID_TIER_CONFIG[Math.max(0, Math.min(5, battle.raidTier ?? 0))].dmgMult
          : baseEnemyDmgScale) * regionDmgMult;
      const enemyAbility = getPokemonAbility(
        activeEnemy.speciesId,
        activeEnemy.types,
        activeEnemy.megaId,
        activeEnemy.formId
      ).id;
      const playerAbility = getPokemonAbility(
        activeMon.speciesId,
        pStats.types,
        activeMon.megaId,
        activeMon.formId
      ).id;
      const hit = calculateDamage(
        {
          speciesId: activeEnemy.speciesId,
          types: activeEnemy.types,
          attack: activeEnemy.attack,
          spAttack: activeEnemy.spAttack,
          level: activeEnemy.level,
          abilityId: enemyAbility,
          status: battle.enemyStatus,
        },
        {
          level: activeMon.level,
          types: pStats.types,
          defense: pStats.defense,
          spDefense: pStats.spDefense,
          megaId: activeMon.megaId,
          abilityId: playerAbility,
          status: battle.playerStatus,
        },
        weather,
        enemyDmgScale,
        rng
      );
      let finalEnemyDmg = hit.damage;
      let isRageAttack = false;
      if (hit.blockedText) {
        finalEnemyDmg = 0;
        battle.lastEffectText = hit.blockedText;
        battle.lastEffectColor = '#fb923c';
      }
      if (
        battle.kind === 'raid_legendary' ||
        battle.kind === 'raid_mega' ||
        battle.kind === 'raid_shiny' ||
        battle.kind === 'elite'
      ) {
        const nextRage = Math.min(
          100,
          (battle.bossRage ?? 0) + ((battle.raidTier ?? 0) >= 3 ? 26 : 22)
        );
        if (nextRage >= 100) {
          battle.bossRage = 0;
          if (!hit.blockedText) {
            isRageAttack = true;
            finalEnemyDmg = Math.round(finalEnemyDmg * 1.95);
            battle.lastEffectText = `🔥 狂暴大招【${battle.bossRageMoveName || '毁灭冲击'}】! -${finalEnemyDmg}`;
            battle.lastEffectColor = '#fb7185';
          }
        } else {
          battle.bossRage = nextRage;
        }
      }
      const curHp = battle.partyHp[battle.activeSlot] ?? 0;
      const maxHpCur = battle.partyMaxHp[battle.activeSlot] ?? pStats.maxHp;
      const nextHp = Math.max(0, curHp - finalEnemyDmg);
      battle.partyHp[battle.activeSlot] = nextHp;
      battle.lastMoveType = hit.attackType;
      battle.lastMoveId = isRageAttack ? 'boss_rage' : hit.moveId;
      battle.lastMoveName = isRageAttack
        ? battle.bossRageMoveName || '毁灭冲击'
        : hit.moveName;
      battle.lastMovePower = isRageAttack ? 150 : hit.movePower;
      battle.lastMoveDamage = finalEnemyDmg;
      battle.lastMoveEff = hit.mult;
      battle.lastMoveCrit = hit.isCrit;
      battle.lastMoveHeal = 0;
      battle.lastMoveRage = isRageAttack;
      battle.lastMoveTarget = 'player';
      battle.lastMoveSeq = (battle.lastMoveSeq ?? 0) + 1;
      battle.lastEnemyHitAt = now;
      battle.nextEnemyAttackMs = nextEnemyCd;

      if (finalEnemyDmg > 0) {
        battle.zeroDamageStreak = 0;
      } else {
        battle.zeroDamageStreak = (battle.zeroDamageStreak ?? 0) + 1;
        if (battle.zeroDamageStreak >= 6) {
          const struggleDmg = Math.max(10, Math.round(maxHpCur * 0.12));
          battle.partyHp[battle.activeSlot] = Math.max(
            0,
            (battle.partyHp[battle.activeSlot] ?? 0) - struggleDmg
          );
          battle.zeroDamageStreak = 0;
          battle.lastEffectText = `💥 挣扎破局 -${struggleDmg}`;
          battle.lastEffectColor = '#fde047';
        }
      }

      if (finalEnemyDmg > 0 && battle.partyHp[battle.activeSlot] > 0 && !battle.playerStatus) {
        const inflicted = rollInflictStatus(hit.attackType, pStats.types, rng);
        if (inflicted) {
          battle.playerStatus = inflicted;
          battle.lastEffectText = `${battle.lastEffectText ? `${battle.lastEffectText} · ` : ''}我方${STATUS_META[inflicted].icon}${STATUS_META[inflicted].name}!`;
        }
      }

      // Switch to next alive party member if active fainted
      if (battle.partyHp[battle.activeSlot] <= 0) {
        const nextAlive = battle.partyHp.findIndex((hp) => hp > 0);
        if (nextAlive >= 0) {
          battle.activeSlot = nextAlive;
          battle.playerStatus = null;
        }
      }
    }

    // Enemy DoT after enemy turn
    if (
      activeEnemy.hp > 0 &&
      (battle.enemyStatus === 'burn' || battle.enemyStatus === 'poison')
    ) {
      const dotDmg =
        battle.enemyStatus === 'burn'
          ? Math.max(1, Math.round(activeEnemy.maxHp / 16))
          : Math.max(1, Math.round(activeEnemy.maxHp / 12));
      activeEnemy.hp = Math.max(0, activeEnemy.hp - dotDmg);
    }
  }

  // Check Party Wipe or Raid Timeout
  const allFainted = battle.partyHp.every((hp) => hp <= 0);
  const timedOut = battle.elapsedMs >= battle.timeLimitMs;
  if (allFainted || timedOut) {
    if (battle.kind === 'gym' || battle.kind === 'league') {
      if (state.farmLoopGymId && battle.gymId && state.farmLoopGymId === battle.gymId) {
        const gym = GYM_MAP[battle.gymId];
        state.farmLoopGymId = null;
        state.logs = pushLog(
          state.logs,
          'gym',
          `⚠️ 挑战【${gym?.leaderName ?? battle.title}】失利，已自动停止刷馆循环并回到野外路线。`,
          now
        );
      } else {
        state.logs = pushLog(
          state.logs,
          'gym',
          `💀 【${battle.title}】挑战失败！建议调整克制属性配队、把主力升到当前等级上限或装备 Mega 石再战！`,
          now
        );
      }
    } else if (battle.kind.startsWith('raid')) {
      if (state.farmLoopRaid?.kind === battle.kind) {
        state.farmLoopRaid = null;
        state.logs = pushLog(
          state.logs,
          'raid',
          '⚠️ 团战挑战失利，已自动停止连刷并回到野外路线。',
          now
        );
      } else {
        state.logs = pushLog(
          state.logs,
          'raid',
          `💀 【${battle.title}】${timedOut ? '团体战超时' : '全队阵亡'}！建议升级「传说讨伐徽章」或换克制 6 人队再战！`,
          now
        );
      }
    } else if (battle.kind === 'elite') {
      state.logs = pushLog(
        state.logs,
        'gym',
        `💀 【二周目精英·${battle.title}】${timedOut ? '挑战超时' : '全队阵亡'}！建议提升宝石阶、能量方块或刷取糖果工厂后再战！`,
        now
      );
    }
    state = recordBossBattleHistory(state, battle, false, now);
    state.battle = spawnWildBattle(state, rng, now);
    return state;
  }

  // Check Enemy Defeated
  if (activeEnemy && activeEnemy.hp <= 0) {
    // Wild Horde non-final enemy KO: award x1.25 coins/EXP, roll instant auto-capture, advance queue
    if (battle.kind === 'wild' && battle.isHorde && battle.enemyIndex + 1 < battle.enemyQueue.length) {
      const hHelperBonuses = getDaycareHelperBonuses(state);
      const hHardcoreCoinMult = state.hardcoreRegionLock ? 1.3 : 1.0;
      const hRouteMastery = getRouteMasteryBonus(state);
      const hDexMilestone = getPokedexMilestoneBonus(state);
      const hCoinProgressMult = hRouteMastery.coinMult * hDexMilestone.coinExpMult;
      const hExpProgressMult = combineAdditiveMult(
        hRouteMastery.expMult,
        hDexMilestone.coinExpMult,
        celebBonuses.expMult
      );
      const coinGain = Math.round(
        (14 + activeEnemy.level * 3.8) *
          1.25 *
          getEliteBonuses(state).coinMult *
          celebBonuses.coinMult *
          hCoinProgressMult *
          hHardcoreCoinMult *
          hHelperBonuses.rewardMult
      );
      const expGain = Math.round(computeBattleBaseExp(activeEnemy.level) * 1.25 * hExpProgressMult);
      state.coins += coinGain;
      const nextTelemetry = ensureTelemetry(state.telemetry, now);
      nextTelemetry.coinsEarned += coinGain;
      nextTelemetry.expEarned += expGain;
      nextTelemetry.battlesWon += 1;
      state.telemetry = nextTelemetry;
      state.stats = { ...state.stats, totalBattles: state.stats.totalBattles + 1 };
      const dNow = ensureTodayDailyProgress(state.daily, now);
      state.daily = { ...dNow, battlesWon: dNow.battlesWon + 1 };
      state = awardPartyExp(state, expGain, now);
      if (state.hunting?.speciesId === activeEnemy.speciesId) {
        const nextChain = state.hunting.chain + 1;
        state.hunting = {
          speciesId: state.hunting.speciesId,
          chain: nextChain,
          bestChain: Math.max(state.hunting.bestChain, nextChain),
        };
      }
      const ballId = chooseBallForEnemy(state, activeEnemy);
      if (ballId) {
        if (ballId === 'master' && (state.balls.master ?? 0) > 0) {
          state.balls = { ...state.balls, master: state.balls.master - 1 };
        }
        const chancePct = computeCaptureChancePct(state, activeEnemy.speciesId, ballId, {
          weather,
          isNight: getMoonPhaseState(now).isNight,
          shiny: activeEnemy.shiny,
        });
        if (rng() * 100 < chancePct) {
          state = registerCapture(state, activeEnemy, now).state;
        }
      }
      battle.enemyIndex += 1;
      battle.enemyStatus = null;
      battle.nextEnemyAttackMs = 750;
      battle.lastEffectText = `👥 群战击破 (${battle.enemyIndex}/${battle.enemyQueue.length}) +${coinGain}金`;
      battle.lastEffectColor = '#fde047';
      state.battle = battle;
      return state;
    }

    // Advance multi-Pokémon queue (Gym / League)
    if (battle.enemyIndex + 1 < battle.enemyQueue.length) {
      battle.enemyIndex += 1;
      battle.enemyStatus = null;
      battle.nextPlayerAttackMs = 700;
      battle.nextEnemyAttackMs = 950;
      state.battle = battle;
      return state;
    }

    // Whole encounter / Gym / Raid / Elite WON!
    const dailyCur = ensureTodayDailyProgress(state.daily, now);
    state.daily = { ...dailyCur, battlesWon: dailyCur.battlesWon + 1 };
    state.stats = { ...state.stats, totalBattles: state.stats.totalBattles + 1 };
    const winTelemetry = ensureTelemetry(state.telemetry, now);
    winTelemetry.battlesWon += 1;
    state.telemetry = winTelemetry;
    state = advanceDaycareProgress(state, 1, rng, now);
    state = awardBattleEvs(state, activeEnemy.speciesId);
    state = consumeCelebrityAssist(state);
    const helperBonuses = getDaycareHelperBonuses(state);
    const hardcoreCoinMult = state.hardcoreRegionLock ? 1.3 : 1.0;
    const rewardExtraMult = hardcoreCoinMult * helperBonuses.rewardMult;
    const routeMastery = getRouteMasteryBonus(state);
    const dexMilestone = getPokedexMilestoneBonus(state);
    const coinProgressMult = routeMastery.coinMult * dexMilestone.coinExpMult;
    const expProgressMult = combineAdditiveMult(
      routeMastery.expMult,
      dexMilestone.coinExpMult,
      celebBonuses.expMult
    );

    if (battle.kind === 'wild') {
      const hordeMult = battle.isHorde ? 1.25 : 1.0;
      const coinGain = Math.round(
        (14 + activeEnemy.level * 3.8) *
          hordeMult *
          getEliteBonuses(state).coinMult *
          celebBonuses.coinMult *
          coinProgressMult *
          rewardExtraMult
      );
      const expGain = Math.round(computeBattleBaseExp(activeEnemy.level) * hordeMult * expProgressMult);
      state.coins += coinGain;
      const nextTelemetry = ensureTelemetry(state.telemetry, now);
      nextTelemetry.coinsEarned += coinGain;
      nextTelemetry.expEarned += expGain;
      state.telemetry = nextTelemetry;
      if (state.hunting?.speciesId === activeEnemy.speciesId) {
        const nextChain = state.hunting.chain + 1;
        state.hunting = {
          speciesId: state.hunting.speciesId,
          chain: nextChain,
          bestChain: Math.max(state.hunting.bestChain, nextChain),
        };
      }
      state = awardPartyExp(state, expGain, now);
      state = advanceBuddyKoProgress(state, now);
      state = rollRegionalCollectibleDrop(state, state.activeRegionId, rng, now);
      state = consumeBerryCharge(state, now);
      const partyTypes = Array.from(
        new Set<PokemonType>(
          party.flatMap((mon) => computePokemonStats(mon, eliteTier, shinyDexMult).types)
        )
      );
      state = grantPassiveShowcaseAffinity(state, partyTypes, now);

      state = autoRestockBalls(state, now);
      const ballId = chooseBallForEnemy(state, activeEnemy);
      if (ballId && (ballId === 'poke' || (state.balls[ballId] ?? 0) > 0)) {
        if (ballId !== 'poke') {
          state.balls = { ...state.balls, [ballId]: state.balls[ballId] - 1 };
        }
        const chancePct = computeCaptureChancePct(state, activeEnemy.speciesId, ballId, {
          weather,
          isNight: getMoonPhaseState(now).isNight,
          shiny: activeEnemy.shiny,
        });
        battle.capturePhase = {
          ballId,
          chancePct,
          shakesLeft: 3,
          timerMs: 560,
          result: 'shaking',
          wasNewDex: !state.pokedex[activeEnemy.speciesId]?.caught,
          wasFusion: state.collection.some((p) => p.speciesId === activeEnemy.speciesId),
        };
        state.battle = battle;
        return state;
      }

      // Protect wild Shiny when out of balls instead of silently despawning it!
      if (activeEnemy.shiny) {
        battle.pausedForShiny = true;
        activeEnemy.hp = 1;
        state.battle = battle;
        state.logs = pushLog(
          state.logs,
          'shiny',
          `✨ 紧急保护！遇到【闪光 ${activeEnemy.name}】但当前精灵球不足，已自动暂停为你留住它！补球后自动开抓！`,
          now
        );
        return state;
      }

      // No ball thrown -> next wild right away
      state.battle = spawnWildBattle(state, rng, now);
      return state;
    }

    if (battle.kind === 'gym' || battle.kind === 'league') {
      const gym = battle.gymId ? GYM_MAP[battle.gymId] : null;
      let gymVictoryPhase: ActiveBattle['victoryPhase'] = null;
      if (gym) {
        const firstClear = !state.defeatedGymIds.includes(gym.id);
        const alreadyWon = !firstClear;
        const nextGyms = firstClear ? [...state.defeatedGymIds, gym.id] : state.defeatedGymIds;
        let nextCleared = state.clearedRegions;
        let nextMegaStones = state.ownedMegaStones;
        let extraMsg = '';
        if (gym.isLeague && !nextCleared.includes(gym.regionId)) {
          nextCleared = [...nextCleared, gym.regionId];
          extraMsg = ' 🎉 已解禁下一大地区冒险！';
        }
        const totalCoinMult = celebBonuses.coinMult * coinProgressMult * rewardExtraMult;
        const gymCoins = alreadyWon
          ? Math.max(150, Math.round(gym.rewardCoins * 0.35 * totalCoinMult))
          : Math.round(gym.rewardCoins * totalCoinMult);
        const prevCap = getCurrentLevelCap(state);
        const nextCap = Math.min(MAX_LEVEL, Math.max(prevCap, gym.levelCapAfter));
        const capIncreased = nextCap > prevCap;
        const shardReward = firstClear ? (gym.order >= 4 ? 30 : 15) : 0;
        let nextLogs = alreadyWon
          ? pushLog(
              state.logs,
              'gym',
              `🔁 重刷【${gym.leaderName}】胜利！获得重战赏金 +${gymCoins} 金币`,
              now
            )
          : pushLog(
              state.logs,
              'gym',
              capIncreased
                ? `🏆 击败【${gym.leaderName}】赢得【${gym.badgeName}】！队伍等级上限提升至 Lv.${nextCap}！+${gymCoins}金币 +${gym.rewardStardust}星尘 +${shardReward}碎片${
                    firstClear && gym.isLeague ? ' +1大师球' : ''
                  }${extraMsg}`
                : `🏆 击败【${gym.leaderName}】赢得【${gym.badgeName}】！+${gymCoins}金币 +${gym.rewardStardust}星尘 +${shardReward}碎片${
                    firstClear && gym.isLeague ? ' +1大师球' : ''
                  }${extraMsg}`,
              now
            );
        if (firstClear) {
          const milestoneGifts: Record<string, { stones: string[]; msg: string }> = {
            kanto_g3: {
              stones: ['mega_venusaur', 'mega_charizard_y', 'mega_blastoise'],
              msg: '🎁 关都里程碑：获赠初代御三家 Mega 进化石！',
            },
            johto_g5: {
              stones: ['mega_ampharos'],
              msg: '🎁 城都里程碑：获赠电龙进化石！',
            },
            hoenn_g5: {
              stones: ['mega_sceptile', 'mega_blaziken', 'mega_swampert'],
              msg: '🎁 丰缘里程碑：获赠丰缘御三家 Mega 进化石！',
            },
            kalos_g3: {
              stones: ['mega_lucario'],
              msg: '🎁 卡洛斯里程碑：获赠路卡利欧进化石！',
            },
          };
          const gift = milestoneGifts[gym.id];
          if (gift) {
            const added = gift.stones.filter((s) => !nextMegaStones.includes(s));
            if (added.length > 0) {
              nextMegaStones = [...nextMegaStones, ...added];
            }
            nextLogs = pushLog(nextLogs, 'evolve', gift.msg, now);
          }
        }
        const dNow = ensureTodayDailyProgress(state.daily, now);
        state = {
          ...state,
          defeatedGymIds: nextGyms,
          clearedRegions: nextCleared,
          ownedMegaStones: nextMegaStones,
          daily: { ...dNow, gymsWon: dNow.gymsWon + 1 },
          coins: state.coins + gymCoins,
          stardust: state.stardust + gym.rewardStardust,
          underground: {
            ...state.underground,
            gemShards: (state.underground?.gemShards ?? 0) + shardReward,
          },
          balls: {
            ...state.balls,
            master: state.balls.master + (firstClear && gym.isLeague ? 1 : 0),
          },
          logs: nextLogs,
        };
        const gymExpGain = Math.round(
          computeBattleBaseExp(gym.levelCapBefore, true) * Math.max(1, gym.team.length) * expProgressMult
        );
        const nextTelemetry = ensureTelemetry(state.telemetry, now);
        nextTelemetry.coinsEarned += gymCoins;
        nextTelemetry.expEarned += gymExpGain;
        state.telemetry = nextTelemetry;
        state = awardPartyExp(state, gymExpGain, now);
        const nextGym = getNextUndefeatedGym(state);
        gymVictoryPhase = {
          title: `🏆 击败【${gym.leaderName}】！`,
          subtitle: capIncreased
            ? `赢得【${gym.badgeName}】 · 等级上限 Lv.${prevCap} → Lv.${nextCap}`
            : gym.isLeague
              ? `赢得【${gym.badgeName}】 · 地区联盟制霸！`
              : `赢得【${gym.badgeName}】 · 解锁新路线与地区进度`,
          rewardLine: `+${gymCoins.toLocaleString()}金币 · +${gym.rewardStardust}星尘${shardReward > 0 ? ` · +${shardReward}碎片` : ''}${firstClear && gym.isLeague ? ' · +1大师球' : ''}`,
          timerMs: 3200,
          nextGymId: nextGym?.id ?? null,
        };
      }
      state = recordBossBattleHistory(state, battle, true, now);
      if (state.farmLoopGymId && battle.gymId && state.farmLoopGymId === battle.gymId) {
        const loopGym = GYM_MAP[battle.gymId];
        const partyCheck = validateBossParty(state);
        if (loopGym && partyCheck.ok) {
          state.battle = buildGymBattleShell(state, loopGym);
          return state;
        }
        state.farmLoopGymId = null;
        if (!partyCheck.ok && partyCheck.reason) {
          state.logs = pushLog(
            state.logs,
            'system',
            `⚠️ ${partyCheck.reason} 已自动停止刷馆循环。`,
            now
          );
        }
      }
      if (gymVictoryPhase) {
        battle.victoryPhase = gymVictoryPhase;
        state.battle = battle;
        return state;
      }
      state.battle = spawnWildBattle(state, rng, now);
      return state;
    }

    if (battle.kind === 'elite') {
      if (battle.eliteChallengeId) {
        const coinsBefore = state.coins;
        state = completeEliteChallenge(state, battle.eliteChallengeId, now);
        const coinsEarned = Math.max(0, state.coins - coinsBefore);
        if (coinsEarned > 0) {
          const nextTelemetry = ensureTelemetry(state.telemetry, now);
          nextTelemetry.coinsEarned += coinsEarned;
          state.telemetry = nextTelemetry;
        }
      }
      state = recordBossBattleHistory(state, battle, true, now);
      battle.victoryPhase = {
        title: '👑 终局精英通关！',
        subtitle: battle.title,
        rewardLine: '丰厚星尘与至尊奖励已发放！',
        timerMs: 3200,
        nextGymId: null,
      };
      state.battle = battle;
      return state;
    }

    if (battle.kind === 'raid_mega') {
      const raid = WEATHER_MEGA_RAIDS.find((r) => r.id === battle.raidId);
      if (raid) {
        const megaDef = MEGA_FORMS[raid.megaId];
        const newStone = !state.ownedMegaStones.includes(raid.megaId);
        const dNow = ensureTodayDailyProgress(state.daily, now);
        const raidCoins = Math.round(
          raid.rewardCoins * celebBonuses.coinMult * coinProgressMult * rewardExtraMult
        );
        const raidShards = Math.round(10 + (battle.raidTier ?? 0) * 4);
        const raidExpGain = Math.round(raid.level * 6 * expProgressMult);
        const nextTelemetry = ensureTelemetry(state.telemetry, now);
        nextTelemetry.coinsEarned += raidCoins;
        nextTelemetry.expEarned += raidExpGain;
        state = {
          ...state,
          ownedMegaStones: newStone ? [...state.ownedMegaStones, raid.megaId] : state.ownedMegaStones,
          coins: state.coins + raidCoins,
          stardust: state.stardust + raid.rewardStardust,
          underground: {
            ...state.underground,
            gemShards: (state.underground?.gemShards ?? 0) + raidShards,
          },
          daily: { ...dNow, raidsWon: dNow.raidsWon + 1 },
          telemetry: nextTelemetry,
          stats: { ...state.stats, totalRaidsWon: state.stats.totalRaidsWon + 1 },
          logs: pushLog(
            state.logs,
            'raid',
            `💎 【天气 Mega 团体战胜利】击破【${megaDef.name}】！${
              newStone ? `获得【${megaDef.stoneName}】（可在队伍中装备）！` : '已拥有该进化石，折算额外星尘！'
            } +${raidCoins}金币 +${raid.rewardStardust}星尘 +${raidShards}宝石碎片`,
            now
          ),
        };
        state = awardPartyExp(state, raidExpGain, now);
      }
      state = recordBossBattleHistory(state, battle, true, now);
      return tryContinueRaidLoop({ ...state, battle }, 'raid_mega', rng, now);
    }

    if (battle.kind === 'raid_shiny') {
      const raid = SHINY_RAID_POOL.find((r) => r.id === battle.shinyRaidId);
      if (raid) {
        const dNow = ensureTodayDailyProgress(state.daily, now);
        const raidCoins = Math.round(
          raid.rewardCoins * celebBonuses.coinMult * coinProgressMult * rewardExtraMult
        );
        const raidShards = Math.round(10 + (battle.raidTier ?? 0) * 4);
        const raidExpGain = Math.round(raid.level * 6 * expProgressMult);
        const nextTelemetry = ensureTelemetry(state.telemetry, now);
        nextTelemetry.coinsEarned += raidCoins;
        nextTelemetry.expEarned += raidExpGain;
        state = {
          ...state,
          coins: state.coins + raidCoins,
          stardust: state.stardust + raid.rewardStardust,
          underground: {
            ...state.underground,
            gemShards: (state.underground?.gemShards ?? 0) + raidShards,
          },
          daily: { ...dNow, raidsWon: dNow.raidsWon + 1 },
          telemetry: nextTelemetry,
          stats: { ...state.stats, totalRaidsWon: state.stats.totalRaidsWon + 1 },
          logs: pushLog(
            state.logs,
            'raid',
            `✨ 【闪光团体战胜利】击破【${activeEnemy.shiny ? '✨闪光 ' : ''}${activeEnemy.name}】！+${raidCoins}金币 +${raid.rewardStardust}星尘 +${raidShards}宝石碎片，正在投球收服！`,
            now
          ),
        };
        state = awardPartyExp(state, raidExpGain, now);
        state = consumeBerryCharge(state, now);
        state = recordBossBattleHistory(state, battle, true, now);

        let chosenBall: BallId;
        let chancePct: number;
        if ((state.raidMasterGauge ?? 0) >= RAID_MASTER_GAUGE_MAX) {
          chosenBall = 'master';
          chancePct = 100;
          state.raidMasterGauge = 0;
          state.logs = pushLog(
            state.logs,
            'raid',
            `🟣 大师球保底槽满格触发！100% 必中捕获【${activeEnemy.name}】！`,
            now
          );
        } else if (
          activeEnemy.shiny &&
          state.autoCatch.alwaysCatchShiny &&
          (activeEnemy.isLegendary || activeEnemy.isMythical) &&
          (state.balls.master ?? 0) > 0
        ) {
          chosenBall = 'master';
          state.balls = { ...state.balls, master: state.balls.master - 1 };
          chancePct = 100;
          state.logs = pushLog(
            state.logs,
            'shiny',
            `🟣 自动投掷【大师球】！100% 必中捕获【✨闪光 ${activeEnemy.name}】！`,
            now
          );
        } else {
          chosenBall = 'poke';
          chancePct = computeCaptureChancePct(state, activeEnemy.speciesId, 'poke', {
            isRaid: true,
            weather,
            isNight: getMoonPhaseState(now).isNight,
            shiny: activeEnemy.shiny,
          });
        }
        battle.capturePhase = {
          ballId: chosenBall,
          chancePct,
          shakesLeft: 3,
          timerMs: 640,
          result: 'shaking',
          wasNewDex: !state.pokedex[activeEnemy.speciesId]?.caught,
          wasFusion: state.collection.some((p) => p.speciesId === activeEnemy.speciesId),
        };
        state.battle = battle;
        return state;
      }
      state = recordBossBattleHistory(state, battle, true, now);
      return tryContinueRaidLoop({ ...state, battle }, 'raid_shiny', rng, now);
    }

    if (battle.kind === 'raid_legendary') {
      const raid = LEGENDARY_RAIDS.find((r) => r.id === battle.raidId);
      if (raid) {
        const cfg = RAID_TIER_CONFIG[Math.max(0, Math.min(5, battle.raidTier ?? 0))];
        const dailyBonus = getRaidDailyBonuses(raid.id, now);
        const rCoins = Math.round(
          raid.rewardCoins *
            dailyBonus.rewardMult *
            cfg.coinMult *
            celebBonuses.coinMult *
            coinProgressMult *
            rewardExtraMult
        );
        const rDust = Math.round(
          raid.rewardStardust * dailyBonus.rewardMult * (1 + cfg.tier * 0.25)
        );
        const rGems = raid.rewardSupremeGems + cfg.gemBonus;
        const raidShards = Math.round(10 + (battle.raidTier ?? 0) * 4);
        const bonusLegendaryGems = (battle.raidTier ?? 0) >= 2 ? 1 : 0;
        const raidExpGain = Math.round(raid.level * 7 * expProgressMult);
        const nextTierCleared = {
          ...(state.raidTierCleared ?? {}),
          [raid.id]: Math.max(state.raidTierCleared?.[raid.id] ?? -1, cfg.tier),
        };
        const nextMegaStones =
          raid.megaId && !state.ownedMegaStones.includes(raid.megaId)
            ? [...state.ownedMegaStones, raid.megaId]
            : state.ownedMegaStones;
        const dNow = ensureTodayDailyProgress(state.daily, now);
        const nextTelemetry = ensureTelemetry(state.telemetry, now);
        nextTelemetry.coinsEarned += rCoins;
        nextTelemetry.expEarned += raidExpGain;
        state = {
          ...state,
          coins: state.coins + rCoins,
          stardust: state.stardust + rDust,
          supremeGems: state.supremeGems + rGems,
          underground: {
            ...state.underground,
            gemShards: (state.underground?.gemShards ?? 0) + raidShards,
            legendaryGems: (state.underground?.legendaryGems ?? 0) + bonusLegendaryGems,
          },
          raidTierCleared: nextTierCleared,
          ownedMegaStones: nextMegaStones,
          daily: { ...dNow, raidsWon: dNow.raidsWon + 1 },
          telemetry: nextTelemetry,
          stats: { ...state.stats, totalRaidsWon: state.stats.totalRaidsWon + 1 },
          logs: pushLog(
            state.logs,
            'raid',
            `🔥 【传说团体战·${cfg.label} 胜利${dailyBonus.isRewardBoost ? '·今日2×奖励' : ''}】击破【${activeEnemy.name}】！+${rCoins}金币 +${rDust}星尘 +${raidShards}宝石碎片${
              bonusLegendaryGems > 0 ? ` +${bonusLegendaryGems} 传说宝石` : ''
            }${rGems > 0 ? ` +${rGems} 至尊宝石` : ''}，正在投球收服！`,
            now
          ),
        };
        state = awardPartyExp(state, raidExpGain, now);
        state = consumeBerryCharge(state, now);
        state = recordBossBattleHistory(state, battle, true, now);

        let chosenBall: BallId;
        let chancePct: number;
        if ((state.raidMasterGauge ?? 0) >= RAID_MASTER_GAUGE_MAX) {
          chosenBall = 'master';
          chancePct = 100;
          state.raidMasterGauge = 0;
          state.logs = pushLog(
            state.logs,
            'raid',
            `🟣 大师球保底槽满格触发！100% 必中捕获【${activeEnemy.name}】！`,
            now
          );
        } else if (
          activeEnemy.shiny &&
          state.autoCatch.alwaysCatchShiny &&
          (activeEnemy.isLegendary || activeEnemy.isMythical) &&
          (state.balls.master ?? 0) > 0
        ) {
          chosenBall = 'master';
          state.balls = { ...state.balls, master: state.balls.master - 1 };
          chancePct = 100;
          state.logs = pushLog(
            state.logs,
            'shiny',
            `🟣 自动投掷【大师球】！100% 必中捕获【✨闪光 ${activeEnemy.name}】！`,
            now
          );
        } else {
          chosenBall = 'poke';
          chancePct = computeCaptureChancePct(state, activeEnemy.speciesId, 'poke', {
            isRaid: true,
            weather,
            isNight: getMoonPhaseState(now).isNight,
            shiny: activeEnemy.shiny,
          });
        }
        battle.capturePhase = {
          ballId: chosenBall,
          chancePct,
          shakesLeft: 3,
          timerMs: 640,
          result: 'shaking',
          wasNewDex: !state.pokedex[activeEnemy.speciesId]?.caught,
          wasFusion: state.collection.some((p) => p.speciesId === activeEnemy.speciesId),
        };
        state.battle = battle;
        return state;
      }
      state = recordBossBattleHistory(state, battle, true, now);
      return tryContinueRaidLoop({ ...state, battle }, 'raid_legendary', rng, now);
    }
  }

  state.battle = battle;
  return state;
}

/** 8-Hour Offline Farming Calculator (authentic Poke'Catch 8h idle window!) */
export function computeOfflineProgress(
  state: GameState,
  rawElapsedSec: number,
  rng: () => number = Math.random,
  now: number = Date.now()
): { nextState: GameState; report: OfflineReport } | null {
  const helperBonuses = getDaycareHelperBonuses(state);
  const cappedSec = Math.min(helperBonuses.offlineCapHours * 3600, Math.floor(rawElapsedSec));
  if (cappedSec < 30) return null;

  const route = ROUTE_MAP[state.activeRouteId] ?? ROUTE_MAP.kanto_r1;
  let modeLabel = `${REGION_MAP[route.regionId].name} · ${route.name}`;
  if (state.farmLoopRaid) {
    const loop = state.farmLoopRaid;
    if (loop.kind === 'raid_legendary') {
      const raid = LEGENDARY_RAIDS.find((r) => r.id === loop.raidId);
      const raidName =
        (raid?.formId && SPECIAL_FORMS[raid.formId]?.name) ||
        (raid ? POKEDEX[raid.speciesId]?.name : undefined) ||
        loop.raidId;
      const tier = Math.max(0, Math.min(5, Math.floor(loop.tier ?? 0)));
      modeLabel = `传说连刷 · ${raidName} ${RAID_TIER_CONFIG[tier].shortLabel}`;
    } else if (loop.kind === 'raid_mega') {
      const raid = WEATHER_MEGA_RAIDS.find((r) => r.id === loop.raidId);
      const raidName =
        (raid && (MEGA_FORMS[raid.megaId]?.name || POKEDEX[raid.speciesId]?.name)) ||
        loop.raidId;
      modeLabel = `Mega连刷 · ${raidName}`;
    } else if (loop.kind === 'raid_shiny') {
      const raid = SHINY_RAID_POOL.find((r) => r.id === loop.raidId);
      const raidName = (raid && POKEDEX[raid.speciesId]?.name) || loop.raidId;
      modeLabel = `闪光团战连刷 · ${raidName}`;
    }
  } else if (state.farmLoopGymId && GYM_MAP[state.farmLoopGymId]) {
    modeLabel = `刷馆循环 · ${GYM_MAP[state.farmLoopGymId].leaderName}`;
  }

  const speedMult = (state.gameSpeed ?? 1) * (1 + (state.upgrades.battle_speed ?? 0) * 0.1);
  const battlesWon = Math.min(24000, Math.max(1, Math.floor((cappedSec / 3.4) * speedMult)));

  let cur = { ...state, lastTickAt: now };
  const partyBefore = getPartyPokemon(cur).map((m) => ({
    uid: m.uid,
    speciesId: m.speciesId,
    level: m.level,
  }));
  const eggsCount = cur.daycare.eggs.length;

  const wtRecover = Math.floor((cappedSec * 1000) / WONDER_TRADE_REGEN_MS);
  if (wtRecover > 0) {
    cur.wonderTradeCharges = Math.min(
      WONDER_TRADE_MAX_CHARGES,
      (cur.wonderTradeCharges ?? 0) + wtRecover
    );
    if (cur.wonderTradeCharges >= WONDER_TRADE_MAX_CHARGES) {
      cur.wonderTradeCooldownMs = WONDER_TRADE_REGEN_MS;
    }
  }
  const avgLv = Math.round((route.minLevel + route.maxLevel) / 2);
  const celebBonuses = getCelebrityBonuses(cur);
  const routeMastery = getRouteMasteryBonus(cur);
  const dexMilestone = getPokedexMilestoneBonus(cur);
  const hardcoreCoinMult = cur.hardcoreRegionLock ? 1.3 : 1.0;
  const rewardExtraMult = hardcoreCoinMult * helperBonuses.rewardMult;
  const expProgressMult = combineAdditiveMult(
    routeMastery.expMult,
    dexMilestone.coinExpMult,
    celebBonuses.expMult
  );
  const coinsGained = Math.round(
    battlesWon *
      (14 + avgLv * 3.8) *
      getEliteBonuses(cur).coinMult *
      celebBonuses.coinMult *
      routeMastery.coinMult *
      dexMilestone.coinExpMult *
      rewardExtraMult
  );
  cur.coins += coinsGained;

  const expPerParty = Math.round(battlesWon * computeBattleBaseExp(avgLv) * 1.0 * expProgressMult);
  cur = awardPartyExp(cur, expPerParty, now);
  const partyAfterByUid = new Map(cur.collection.map((m) => [m.uid, m]));
  const partyLevelUps: NonNullable<OfflineReport['partyLevelUps']> = [];
  for (const before of partyBefore) {
    const after = partyAfterByUid.get(before.uid);
    if (after && after.level > before.level) {
      partyLevelUps.push({
        speciesId: after.speciesId,
        name: POKEDEX[after.speciesId]?.name ?? `#${after.speciesId}`,
        fromLv: before.level,
        toLv: after.level,
      });
    }
  }

  cur = advanceDaycareProgress(cur, battlesWon, rng, now);
  const eggsGained = Math.max(0, cur.daycare.eggs.length - eggsCount);

  if (cur.underground) {
    const energyRecover = Math.floor((cappedSec * 1000) / UNDERGROUND_REGEN_MS);
    if (energyRecover > 0) {
      cur.underground = {
        ...cur.underground,
        energy: Math.min(UNDERGROUND_MAX_ENERGY, (cur.underground.energy ?? 0) + energyRecover),
      };
    }
  }

  const getTotalCandies = (s: GameState) =>
    (s.candyFactory?.rareCandies ?? 0) + (s.candyFactory?.expCandies ?? 0);
  const beforeFactoryTotal = getTotalCandies(cur);
  cur = tickCandyFactory(cur, cappedSec * 1000, rng);
  const factoryCandies = Math.max(0, getTotalCandies(cur) - beforeFactoryTotal);

  const beforeDaycareTotal = getTotalCandies(cur);
  cur = tickDaycareCandies(cur, cappedSec * 1000, now);
  const daycareCandies = Math.max(0, getTotalCandies(cur) - beforeDaycareTotal);

  cur = advanceUndergroundExpeditions(cur, cappedSec * 1000, rng, now);
  const expeditionsReady = (cur.underground?.expeditions ?? []).filter((e) => e.completed).length;

  // Sample up to 160 catch rolls to keep offline compute fast & authentic
  const sampleRolls = Math.min(battlesWon, 160);
  const scaleFactor = battlesWon / Math.max(1, sampleRolls);
  let caughtCount = 0;
  let newDexCount = 0;
  let shiniesFound = 0;
  const notableNames: string[] = [];
  const caughtMap = new Map<
    number,
    { speciesId: number; name: string; count: number; shinyCount: number; isNew: boolean }
  >();
  const shinyChance = computeShinyChance(cur, route.regionId);
  const allSpawns = [...route.spawns, ...route.rareSpawns];

  const startDust = cur.stardust;
  for (let i = 0; i < sampleRolls; i++) {
    const sid = allSpawns[Math.floor(rng() * allSpawns.length)];
    const isShiny = rng() < shinyChance * Math.min(4, scaleFactor * 0.35);
    const enemy = buildEnemyUnit(sid, avgLv, '野生', { shiny: isShiny });
    cur = autoRestockBalls(cur, now);
    const bid = chooseBallForEnemy(cur, enemy);
    if (!bid || (bid !== 'poke' && (cur.balls[bid] ?? 0) <= 0)) continue;
    if (bid !== 'poke') {
      cur.balls = { ...cur.balls, [bid]: cur.balls[bid] - 1 };
    }
    const pct = computeCaptureChancePct(cur, sid, bid, { shiny: isShiny });
    if (rng() * 100 < pct) {
      const res = registerCapture(cur, enemy, now);
      cur = res.state;
      caughtCount += 1;
      const existing = caughtMap.get(sid) ?? {
        speciesId: sid,
        name: POKEDEX[sid]?.name ?? `#${sid}`,
        count: 0,
        shinyCount: 0,
        isNew: false,
      };
      existing.count += 1;
      if (isShiny) existing.shinyCount += 1;
      if (res.wasNewDex) existing.isNew = true;
      caughtMap.set(sid, existing);
      if (res.wasNewDex) {
        newDexCount += 1;
        if (notableNames.length < 6) notableNames.push(POKEDEX[sid].name);
      }
      if (isShiny) {
        shiniesFound += 1;
        notableNames.unshift(`✨${POKEDEX[sid].name}`);
      }
    }
  }

  const caughtSpecies = Array.from(caughtMap.values())
    .sort((a, b) => {
      const aShiny = a.shinyCount > 0 ? 1 : 0;
      const bShiny = b.shinyCount > 0 ? 1 : 0;
      if (aShiny !== bShiny) return bShiny - aShiny;
      if (a.isNew !== b.isNew) return a.isNew ? -1 : 1;
      return b.count - a.count;
    })
    .slice(0, 12);

  cur.stats = {
    ...cur.stats,
    totalBattles: cur.stats.totalBattles + battlesWon,
  };

  const report: OfflineReport = {
    elapsedSec: cappedSec,
    battlesWon,
    caughtCount,
    newDexCount,
    shiniesFound,
    coinsGained,
    stardustGained: Math.max(0, cur.stardust - startDust),
    expPerParty,
    notableNames: notableNames.slice(0, 6),
    modeLabel,
    caughtSpecies,
    partyLevelUps,
    daycareCandies,
    factoryCandies,
    eggsGained,
    expeditionsReady,
    settledAt: now,
  };

  cur.pendingOfflineReport = report;
  cur.lastOfflineReport = report;
  cur.logs = pushLog(
    cur.logs,
    'system',
    `🌙 离线挂机 ${Math.floor(cappedSec / 60)} 分钟：连胜 ${battlesWon} 场 · 捕获 ${caughtCount} 只${
      shiniesFound > 0 ? `（含 ✨闪光×${shiniesFound}！）` : ''
    } · +${coinsGained}金币！`,
    now
  );

  return { nextState: cur, report };
}

function buildGymBattleShell(state: GameState, gym: NonNullable<(typeof GYM_MAP)[string]>): ActiveBattle {
  const regionScale = REGION_DIFFICULTY_SCALE[gym.regionId] ?? { hpMult: 1, dmgMult: 1 };
  const hpMult =
    (gym.isLeague ? COMBAT_DIFFICULTY.leagueHpMult : COMBAT_DIFFICULTY.gymHpMult) *
    regionScale.hpMult;
  const queue = gym.team.map((m) =>
    buildEnemyUnit(
      m.speciesId,
      m.level,
      gym.isLeague ? `冠军·${gym.leaderName}` : `馆主·${gym.leaderName}`,
      {
        megaId: m.megaId ?? null,
        hpMult,
      }
    )
  );
  return makeBattleShell(
    state,
    gym.isLeague ? 'league' : 'gym',
    `${gym.leaderName} · ${gym.badgeName}`,
    queue,
    { gymId: gym.id, timeLimitMs: 95_000 }
  );
}

export function startGymBattle(state: GameState, gymId: string): GameState {
  const gym = GYM_MAP[gymId];
  if (!gym) return state;
  const reg = REGION_MAP[gym.regionId];
  const prevGym = reg.gyms.find((g) => g.order === gym.order - 1);
  if (prevGym && !state.defeatedGymIds.includes(prevGym.id)) return state;
  const partyCheck = validateBossParty(state);
  if (!partyCheck.ok) {
    return {
      ...state,
      logs: pushLog(state.logs, 'system', `⚠️ ${partyCheck.reason}`),
    };
  }

  return {
    ...state,
    activeRegionId: gym.regionId,
    battle: buildGymBattleShell(state, gym),
    logs: pushLog(state.logs, 'gym', `⚔ 正式向【${gym.leaderName}】发起道馆挑战！`),
  };
}

export function startLegendaryRaid(
  state: GameState,
  raidId: string,
  rng: () => number = Math.random,
  now: number = Date.now(),
  raidTier = 0
): GameState {
  const raid = LEGENDARY_RAIDS.find((r) => r.id === raidId);
  if (!raid) return state;
  const tier = Math.max(0, Math.min(5, Math.floor(raidTier)));
  if (tier > 0 && (state.raidTierCleared?.[raidId] ?? -1) < tier - 1) {
    return {
      ...state,
      logs: pushLog(
        state.logs,
        'system',
        `⚠️ 请先通关【${RAID_TIER_CONFIG[tier - 1].label}】再挑战【${RAID_TIER_CONFIG[tier].label}】！`,
        now
      ),
    };
  }
  const partyCheck = validateBossParty(state);
  if (!partyCheck.ok) {
    return {
      ...state,
      logs: pushLog(state.logs, 'system', `⚠️ ${partyCheck.reason}`, now),
    };
  }
  const cfg = RAID_TIER_CONFIG[tier];
  const dailyBonus = getRaidDailyBonuses(raid.id, now);
  const level = Math.min(100, raid.level + cfg.lvBonus);
  const hpMult = computeEffectiveRaidHpMult(raid.hpMult, cfg.hpMult);
  const shiny = cfg.unlocksShiny
    ? true
    : rng() <
      computeShinyChance(state, raid.regionId, { moonNow: now }) * 2.5 * dailyBonus.shinyMult;
  const enemy = buildEnemyUnit(
    raid.speciesId,
    level,
    raid.tier === 'legendary_mega' ? `👑 传说Mega团体战·${cfg.shortLabel}` : `🔥 传说团体战·${cfg.shortLabel}`,
    { shiny, megaId: raid.megaId ?? null, formId: raid.formId ?? null, hpMult }
  );
  const displayName = (raid.formId && SPECIAL_FORMS[raid.formId]?.name) || enemy.name;
  return {
    ...state,
    farmLoopGymId: null,
    battle: makeBattleShell(
      state,
      'raid_legendary',
      `${displayName} 团体战 · ${cfg.label}`,
      [enemy],
      {
        raidId: raid.id,
        timeLimitMs: 75_000,
        raidTier: tier,
        bossRage: 0,
        bossRageMoveName: raid.rageMoveName ?? '毁灭冲击',
      }
    ),
    logs: pushLog(
      state.logs,
      'raid',
      `🔥 全队 6 人讨伐【${cfg.label}·${shiny ? '✨闪光 ' : ''}${displayName}】Lv.${level}！`,
      now
    ),
  };
}

export function startWeatherMegaRaid(state: GameState, raidId: string): GameState {
  const raid = WEATHER_MEGA_RAIDS.find((r) => r.id === raidId);
  if (!raid) return state;
  const partyCheck = validateBossParty(state);
  if (!partyCheck.ok) {
    return {
      ...state,
      logs: pushLog(state.logs, 'system', `⚠️ ${partyCheck.reason}`),
    };
  }
  const enemy = buildEnemyUnit(raid.speciesId, raid.level, '💎 天气Mega石讨伐', {
    megaId: raid.megaId,
    hpMult: computeEffectiveRaidHpMult(raid.hpMult, 1),
  });
  return {
    ...state,
    farmLoopGymId: null,
    battle: makeBattleShell(
      state,
      'raid_mega',
      `${enemy.name} · Mega石战`,
      [enemy],
      {
        raidId: raid.id,
        timeLimitMs: 70_000,
        bossRage: 0,
        bossRageMoveName: '超级冲击',
      }
    ),
    logs: pushLog(
      state.logs,
      'raid',
      `💎 天气共鸣！挑战【${enemy.name}】争夺进化石！`
    ),
  };
}

export function startShinyRaid(
  state: GameState,
  raidId: string,
  rng: () => number = Math.random,
  now: number = Date.now()
): GameState {
  const raid = SHINY_RAID_POOL.find((r) => r.id === raidId);
  if (!raid) return state;
  const partyCheck = validateBossParty(state);
  if (!partyCheck.ok) {
    return {
      ...state,
      logs: pushLog(state.logs, 'system', `⚠️ ${partyCheck.reason}`, now),
    };
  }
  const shiny = rng() < raid.shinyChance;
  const enemy = buildEnemyUnit(
    raid.speciesId,
    raid.level,
    shiny ? '✨ 闪光团体战' : '💎 异色团体战',
    { shiny, hpMult: raid.hpMult }
  );
  return {
    ...state,
    farmLoopGymId: null,
    battle: makeBattleShell(
      state,
      'raid_shiny',
      `${shiny ? '✨闪光 ' : ''}${enemy.name} 闪光团战`,
      [enemy],
      {
        shinyRaidId: raid.id,
        timeLimitMs: 70_000,
        bossRage: 0,
        bossRageMoveName: '闪耀冲击',
      }
    ),
    logs: pushLog(
      state.logs,
      'raid',
      `✨ 开启【${shiny ? '✨闪光 ' : ''}${enemy.name}】Lv.${raid.level} 闪光团战（25% 闪光率）！`,
      now
    ),
  };
}

export function startRoamingBattle(
  state: GameState,
  now: number = Date.now()
): GameState {
  const roam = getActiveRoamingEncounter(state, now);
  if (!roam) return state;
  const partyCheck = validateBossParty(state);
  if (!partyCheck.ok) {
    return {
      ...state,
      logs: pushLog(state.logs, 'system', `⚠️ ${partyCheck.reason}`, now),
    };
  }
  const enemy = buildEnemyUnit(roam.speciesId, roam.level, '⚡ 游走神兽', {
    hpMult: 2.2,
  });
  return {
    ...state,
    farmLoopGymId: null,
    battle: makeBattleShell(
      state,
      'raid_legendary',
      `⚡ 游走拦截 · ${roam.name}`,
      [enemy],
      {
        raidId: `roam_${roam.speciesId}`,
        timeLimitMs: 65_000,
        bossRage: 0,
        bossRageMoveName: '疾风突袭',
      }
    ),
    logs: pushLog(
      state.logs,
      'raid',
      `⚡ 成功拦截游走神兽【${roam.name}】Lv.${roam.level}（${roam.regionName}）！`,
      now
    ),
  };
}

export function dismissVictoryPhase(
  state: GameState,
  rng: () => number = Math.random,
  now: number = Date.now()
): GameState {
  if (state.battle?.victoryPhase) {
    return { ...state, battle: spawnWildBattle(state, rng, now) };
  }
  return state;
}

export function getActiveBerryLabel(state: GameState): string | null {
  if (!state.activeBerry || state.activeBerryRemaining <= 0) return null;
  const b = BERRIES[state.activeBerry];
  return `${b.icon} ${b.name} (${state.activeBerryRemaining})`;
}
