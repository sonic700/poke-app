import type { AbilityId } from '../data/abilities';
import { pickBestMoveForTarget } from '../data/moves';
import { MEGA_FORMS, POKEDEX } from '../data/pokedex';
import { SPECIAL_FORMS } from '../data/specialForms';
import { ALL_GYMS, REGION_MAP, REGIONS } from '../data/regions';
import { bestAttackType, typeEffectiveness } from '../data/types';
import type {
  BallId,
  GameState,
  NatureId,
  OwnedPokemon,
  PokemonType,
  RegionId,
  StatusCondition,
  WeatherType,
} from '../types/game';

/** Official 25-nature modifiers: [upStatIdx, downStatIdx], 1=atk, 2=def, 3=spa, 4=spd, 5=spe */
const NATURE_MODS: Record<NatureId, [number | null, number | null]> = {
  hardy: [null, null],
  lonely: [1, 2],
  brave: [1, 5],
  adamant: [1, 3],
  naughty: [1, 4],
  bold: [2, 1],
  docile: [null, null],
  relaxed: [2, 5],
  impish: [2, 3],
  lax: [2, 4],
  timid: [5, 1],
  hasty: [5, 2],
  serious: [null, null],
  jolly: [5, 3],
  naive: [5, 4],
  modest: [3, 1],
  mild: [3, 2],
  quiet: [3, 5],
  bashful: [null, null],
  rash: [3, 4],
  calm: [4, 1],
  gentle: [4, 2],
  sassy: [4, 5],
  careful: [4, 3],
  quirky: [null, null],
};

function natureMod(nature: NatureId | undefined, statIdx: 1 | 2 | 3 | 4 | 5): number {
  if (!nature) return 1.0;
  const mod = NATURE_MODS[nature];
  if (!mod) return 1.0;
  if (mod[0] === statIdx) return 1.1;
  if (mod[1] === statIdx) return 0.9;
  return 1.0;
}

export const MAX_LEVEL = 100;

export const COMBAT_DIFFICULTY = {
  wildHpMult: 1.0,
  gymHpMult: 1.3,
  leagueHpMult: 1.5,
  raidHpScale: 4.5,
  wildEnemyDmg: 0.85,
  gymEnemyDmg: 1.3,
  leagueEnemyDmg: 1.3,
  raidEnemyDmg: 1.0,
  eliteEnemyDmg: 1.0,
  raidAllyAssistPct: 0.08,
  enemyBaseCdMs: 650,
} as const;

export const REGION_DIFFICULTY_SCALE: Record<RegionId, { hpMult: number; dmgMult: number }> = {
  kanto: { hpMult: 1.0, dmgMult: 1.0 },
  johto: { hpMult: 1.0, dmgMult: 1.0 },
  hoenn: { hpMult: 1.0, dmgMult: 1.0 },
  sinnoh: { hpMult: 1.0, dmgMult: 1.0 },
  unova: { hpMult: 1.0, dmgMult: 1.0 },
  kalos: { hpMult: 1.0, dmgMult: 1.0 },
  alola: { hpMult: 1.0, dmgMult: 1.0 },
};

export const RAID_TIER_CONFIG = [
  { tier: 0, label: '普通', shortLabel: '普通', hpMult: 1.0, dmgMult: 1.0, lvBonus: 0, gemBonus: 0, coinMult: 1.0, unlocksShiny: false },
  { tier: 1, label: '精英 I', shortLabel: 'E-I', hpMult: 1.35, dmgMult: 1.12, lvBonus: 0, gemBonus: 1, coinMult: 1.4, unlocksShiny: false },
  { tier: 2, label: '精英 II', shortLabel: 'E-II', hpMult: 1.8, dmgMult: 1.25, lvBonus: 0, gemBonus: 1, coinMult: 1.9, unlocksShiny: false },
  { tier: 3, label: '精英 III', shortLabel: 'E-III', hpMult: 2.4, dmgMult: 1.4, lvBonus: 0, gemBonus: 2, coinMult: 2.6, unlocksShiny: false },
  { tier: 4, label: '精英 IV', shortLabel: 'E-IV', hpMult: 3.2, dmgMult: 1.58, lvBonus: 0, gemBonus: 2, coinMult: 3.5, unlocksShiny: false },
  { tier: 5, label: '精英 V · ✨闪光', shortLabel: 'E-V✨', hpMult: 4.2, dmgMult: 1.78, lvBonus: 0, gemBonus: 4, coinMult: 5.0, unlocksShiny: true },
] as const;

/** Convert per-raid base hpMult (4.4..14.5) into authentic Lv.1-100 raid multiplier (~3.4x..7.0x at Tier 0). */
export function computeEffectiveRaidHpMult(baseHpMult: number, tierHpMult = 1): number {
  const rel = 0.75 + Math.max(0, baseHpMult - 4.4) * 0.08;
  return Math.max(1.5, Math.round(COMBAT_DIFFICULTY.raidHpScale * rel * tierHpMult * 10) / 10);
}

export function applyPrimalAbilityMult(
  attackType: PokemonType,
  defenderTypes: PokemonType[],
  defenderMegaId?: string | null
): { mult: number; blockedText?: string } {
  if (defenderMegaId === 'primal_groudon' && attackType === 'water') {
    return { mult: 0, blockedText: '🌋 终结之地蒸发了水招!' };
  }
  if (defenderMegaId === 'primal_kyogre' && attackType === 'fire') {
    return { mult: 0, blockedText: '🌊 始源之海熄灭了火招!' };
  }
  if (
    defenderMegaId === 'mega_rayquaza' &&
    (attackType === 'electric' || attackType === 'ice' || attackType === 'rock') &&
    defenderTypes.includes('flying')
  ) {
    return { mult: 0.5 };
  }
  return { mult: 1 };
}

export function isSpeciesAllowedByRegionLock(state: GameState, speciesId: number): boolean {
  if (!state.hardcoreRegionLock || state.clearedRegions.includes('kalos')) return true;
  const reg = REGION_MAP[state.activeRegionId];
  if (!reg) return true;
  return speciesId >= reg.dexStart && speciesId <= reg.dexEnd;
}

export function validateBossParty(state: GameState): {
  ok: boolean;
  legendaryCount: number;
  megaCount: number;
  reason?: string;
} {
  const byId = new Map(state.collection.map((p) => [p.uid, p]));
  const party = state.partyUids
    .map((id) => byId.get(id))
    .filter((p): p is OwnedPokemon => Boolean(p))
    .slice(0, 6);
  let legendaryCount = 0;
  let megaCount = 0;
  for (const p of party) {
    const sp = POKEDEX[p.speciesId];
    if (sp?.isLegendary || sp?.isMythical) legendaryCount += 1;
    if (p.megaId) megaCount += 1;
  }
  if (legendaryCount > 1) {
    return {
      ok: false,
      legendaryCount,
      megaCount,
      reason: `传说/幻兽超出上限（${legendaryCount}/1），请仅保留 1 只再战!`,
    };
  }
  if (megaCount > 1) {
    return {
      ok: false,
      legendaryCount,
      megaCount,
      reason: `Mega/原始超出上限（${megaCount}/1），请仅保留 1 只再战!`,
    };
  }
  if (state.hardcoreRegionLock && !state.clearedRegions.includes('kalos')) {
    const hasForeign = party.some((p) => !isSpeciesAllowedByRegionLock(state, p.speciesId));
    if (hasForeign) {
      return {
        ok: false,
        legendaryCount,
        megaCount,
        reason: '硬核地区锁宠已开启，请仅使用当前地区宝可梦出战！',
      };
    }
  }
  return { ok: true, legendaryCount, megaCount };
}

export interface ComputedPokemonStats {
  name: string;
  types: PokemonType[];
  maxHp: number;
  attack: number;
  defense: number;
  spAttack: number;
  spDefense: number;
  speed: number;
  power: number;
  isMega: boolean;
}

/**
 * Exact pokecatch-online.app v0.6.421 EXP curve:
 * xpForNext(L, rank) = floor(floor(0.8 * L^2.4 + 10) * g(L) * 3 * 1.5^rank)
 */
export function expForLevel(level: number, rank = 0): number {
  const L = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  const base = Math.floor(0.8 * Math.pow(L, 2.4) + 10);
  const g = L <= 10 ? 1 : Math.pow(40, (L - 10) / 104);
  const safeRank = Math.max(0, Math.min(5, Math.floor(rank || 0)));
  return Math.max(30, Math.floor(base * g * 3 * Math.pow(1.5, safeRank)));
}

/**
 * Battle base EXP aligned to pokecatch-online.app L^2.4 power-law scaling.
 * Wild foes give ~1x, trainer/gym/league foes give 1.5x.
 */
export function computeBattleBaseExp(enemyLevel: number, isTrainerOrGym = false): number {
  const safeLv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(enemyLevel)));
  const lowBoost = safeLv < 10 ? 1 + 2 * Math.min(1, (10 - safeLv) / 8) : 1;
  const levelXp = Math.floor(0.8 * Math.pow(safeLv, 2.4) + 10);
  const raw = ((lowBoost * levelXp) / 15) * 1.5 * (isTrainerOrGym ? 1.5 : 1.0);
  return Math.max(12, Math.round(raw));
}

/**
 * Exact pokecatch-online.app Taste / Nature modifier (Es.TASTES):
 * - Liked stat starts at +10%, scales via Pokéblock points (0..25) up to +20%.
 * - Hated stat is -10% unmodified or -20% when Taste points are applied.
 * - Neutral stats with Taste points scale 0 -> +20%.
 */
export function computeTasteMult(p: OwnedPokemon, statIdx: 1 | 2 | 3 | 4 | 5): number {
  const pts = Math.max(0, Math.min(25, Math.floor(p.tastePoints?.[statIdx - 1] ?? 0)));
  const hasAnyTastePts = Boolean(p.tastePoints && p.tastePoints.some((v) => v > 0));
  const eff = (val: number) => {
    const t = Math.max(0, Math.min(1, val / 25));
    return 0.2 * (0.6 * (1 - (1 - t) * (1 - t)) + 0.4 * t);
  };
  const mod = p.nature ? NATURE_MODS[p.nature] : [null, null];
  const isUp = mod[0] === statIdx;
  const isDown = mod[1] === statIdx;
  if (hasAnyTastePts) {
    const boost = pts > 0 ? Math.max(isUp ? 0.1 : 0, eff(pts)) : isUp ? 0.1 : 0;
    const penalty = isDown ? 0.2 : 0;
    return Math.max(0.75, 1 + boost - penalty);
  }
  return natureMod(p.nature, statIdx);
}

/**
 * Exact pokecatch-online.app v0.6.421 Pokémon stat formula (Game.statsOf & Game.maxHp).
 * No IVs, no EVs, no Stars, no Supreme Rank, no Elite or Pokérus inflation!
 */
export function computePokemonStats(
  p: OwnedPokemon,
  _eliteTier = 0,
  shinyDexMult = 1,
  arceusBonusPct = 0
): ComputedPokemonStats {
  const sp = POKEDEX[p.speciesId] ?? POKEDEX[25];
  const mega = p.megaId ? MEGA_FORMS[p.megaId] : null;
  const specialForm = !mega && p.formId ? SPECIAL_FORMS[p.formId] : null;
  const base = mega ? mega.stats : specialForm ? specialForm.stats : sp.stats;
  const types = mega ? mega.types : specialForm ? specialForm.types : sp.types;
  const name = mega ? mega.name : specialForm ? specialForm.name : sp.name;

  const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(p.level)));
  const rank = Math.max(0, Math.min(5, Math.floor(p.gemRank ?? 0)));
  const rankMult = Math.pow(1.15, rank);
  const shinyIndividualMult = p.shiny ? 1.1 : 1.0;
  const shinyAuraMult = Math.max(1, shinyDexMult);
  const T =
    shinyIndividualMult *
    shinyAuraMult *
    (1 + Math.max(0, Math.min(0.2, arceusBonusPct))) *
    rankMult;

  const hpBase = Math.floor((Math.floor((2 * base[0] * lv) / 100) + lv + 10) * T);
  const tt = Math.min(2.5, 1 + 1.5 * (lv / 100));
  const maxHp = Math.max(20, Math.floor(hpBase * tt * 1.1));

  const calcOther = (idx: 1 | 2 | 3 | 4 | 5) =>
    Math.max(
      5,
      Math.floor((Math.floor((2 * base[idx] * lv) / 100) + 5) * T * computeTasteMult(p, idx))
    );

  const attack = calcOther(1);
  const defense = calcOther(2);
  const spAttack = calcOther(3);
  const spDefense = calcOther(4);
  const speed = calcOther(5);
  const power = Math.round(
    maxHp * 0.42 + Math.max(attack, spAttack) * 2.0 + (defense + spDefense) * 0.65 + speed * 0.65
  );

  return {
    name,
    types,
    maxHp,
    attack,
    defense,
    spAttack,
    spDefense,
    speed,
    power,
    isMega: Boolean(mega),
  };
}

export function getRegionBadges(state: GameState, regionId: RegionId): number {
  const reg = REGION_MAP[regionId];
  return reg.gyms.filter((g) => !g.isLeague && state.defeatedGymIds.includes(g.id)).length;
}

export function isRegionUnlocked(state: GameState, regionId: RegionId): boolean {
  const reg = REGION_MAP[regionId];
  if (!reg.unlockRequirement) return true;
  return state.clearedRegions.includes(reg.unlockRequirement);
}

/**
 * Iconic Poke'Catch Level Cap mechanic:
 * Your party cannot level past the next undefeated Gym Leader / Champion!
 * Defeating that Leader immediately lifts the level cap!
 */
export function getNextUndefeatedGym(state: GameState) {
  for (const reg of REGIONS) {
    if (!isRegionUnlocked(state, reg.id)) break;
    for (const gym of reg.gyms) {
      if (!state.defeatedGymIds.includes(gym.id)) {
        return gym;
      }
    }
  }
  return null;
}

export function getCurrentLevelCap(state: GameState): number {
  const activeReg = REGION_MAP[state.activeRegionId];
  if (activeReg && isRegionUnlocked(state, activeReg.id)) {
    const regGym = activeReg.gyms.find((g) => !state.defeatedGymIds.includes(g.id));
    if (regGym) {
      return Math.min(MAX_LEVEL, regGym.levelCapBefore);
    }
  }
  const nextGym = getNextUndefeatedGym(state);
  if (!nextGym) return MAX_LEVEL;
  return Math.min(MAX_LEVEL, nextGym.levelCapBefore);
}

export function countRegionDex(
  state: GameState,
  regionId: RegionId
): { caught: number; shiny: number; total: number; complete: boolean } {
  const reg = REGION_MAP[regionId];
  let caught = 0;
  let shiny = 0;
  const total = reg.dexEnd - reg.dexStart + 1;
  for (let id = reg.dexStart; id <= reg.dexEnd; id++) {
    const rec = state.pokedex[id];
    if (rec?.caught) caught += 1;
    if (rec?.shinyCaught) shiny += 1;
  }
  return { caught, shiny, total, complete: caught >= total };
}

export function countTotalDex(state: GameState): { caught: number; shiny: number; total: number } {
  let caught = 0;
  let shiny = 0;
  for (let id = 1; id <= 721; id++) {
    const rec = state.pokedex[id];
    if (rec?.caught) caught += 1;
    if (rec?.shinyCaught) shiny += 1;
  }
  return { caught, shiny, total: 721 };
}

export interface RouteMasteryBonus {
  masteredRouteIds: string[];
  masteredCount: number;
  totalRoutes: number;
  coinMult: number;
  expMult: number;
}

export function getRouteMasteryBonus(state: GameState): RouteMasteryBonus {
  const masteredRouteIds: string[] = [];
  let totalRoutes = 0;

  for (const reg of REGIONS) {
    for (const route of reg.routes) {
      totalRoutes += 1;
      if (
        route.spawns.length > 0 &&
        route.spawns.every((speciesId) => Boolean(state.pokedex[speciesId]?.caught))
      ) {
        masteredRouteIds.push(route.id);
      }
    }
  }

  const masteredCount = masteredRouteIds.length;
  const mult = 1 + Math.min(0.6, masteredCount * 0.015);
  return {
    masteredRouteIds,
    masteredCount,
    totalRoutes,
    coinMult: mult,
    expMult: mult,
  };
}

export interface PokedexMilestoneTier {
  count: number;
  label: string;
  rewardDesc: string;
  coinExpBonus: number;
  catchBonusPct: number;
  shinyMult: number;
  unlocked: boolean;
}

export interface PokedexMilestoneInfo {
  caught: number;
  currentTierLabel: string;
  nextThreshold: number | null;
  coinExpMult: number;
  catchBonusPct: number;
  shinyMult: number;
  hasShinyCharm: boolean;
  tiers: PokedexMilestoneTier[];
}

const POKEDEX_MILESTONE_DEFS: ReadonlyArray<Omit<PokedexMilestoneTier, 'unlocked'>> = [
  { count: 25, label: '初识图鉴', rewardDesc: '金币/经验+5% · 捕获+2%', coinExpBonus: 0.05, catchBonusPct: 2, shinyMult: 1.0 },
  { count: 60, label: '探索先锋', rewardDesc: '金币/经验+10% · 捕获+4% · 闪光×1.05', coinExpBonus: 0.1, catchBonusPct: 4, shinyMult: 1.05 },
  { count: 120, label: '图鉴学者', rewardDesc: '金币/经验+18% · 捕获+6% · 闪光×1.15', coinExpBonus: 0.18, catchBonusPct: 6, shinyMult: 1.15 },
  { count: 200, label: '生态专家', rewardDesc: '金币/经验+25% · 捕获+8% · 闪光×1.25', coinExpBonus: 0.25, catchBonusPct: 8, shinyMult: 1.25 },
  { count: 320, label: '地区博士', rewardDesc: '金币/经验+35% · 捕获+10% · 闪光×1.4', coinExpBonus: 0.35, catchBonusPct: 10, shinyMult: 1.4 },
  { count: 450, label: '✨闪耀护符', rewardDesc: '闪耀护符激活！金币/经验+45% · 捕获+12% · 闪光×1.6', coinExpBonus: 0.45, catchBonusPct: 12, shinyMult: 1.6 },
  { count: 600, label: '大师学者', rewardDesc: '金币/经验+55% · 捕获+15% · 闪光×1.75', coinExpBonus: 0.55, catchBonusPct: 15, shinyMult: 1.75 },
  { count: 721, label: '全国制霸', rewardDesc: '全国图鉴圆满！金币/经验+70% · 捕获+18% · 闪光×1.8', coinExpBonus: 0.7, catchBonusPct: 18, shinyMult: 1.8 },
];

export function getPokedexMilestoneBonus(state: GameState): PokedexMilestoneInfo {
  const { caught } = countTotalDex(state);
  const tiers: PokedexMilestoneTier[] = POKEDEX_MILESTONE_DEFS.map((def) => ({
    ...def,
    unlocked: caught >= def.count,
  }));

  let activeTier: PokedexMilestoneTier | null = null;
  let nextThreshold: number | null = null;
  for (const tier of tiers) {
    if (tier.unlocked) {
      activeTier = tier;
    } else if (nextThreshold === null) {
      nextThreshold = tier.count;
    }
  }

  return {
    caught,
    currentTierLabel: activeTier ? activeTier.label : '未达成',
    nextThreshold,
    coinExpMult: 1 + (activeTier?.coinExpBonus ?? 0),
    catchBonusPct: activeTier?.catchBonusPct ?? 0,
    shinyMult: activeTier?.shinyMult ?? 1.0,
    hasShinyCharm: caught >= 450,
    tiers,
  };
}

export function computeShinyChance(
  state: GameState,
  regionId: RegionId,
  _options?: { moonNow?: number }
): number {
  // Exact pokecatch-online.app shiny rate: 1/2048 base, x2 regional dex complete, x2 Starf Berry
  let chance = 1 / 2048;
  if (countRegionDex(state, regionId).complete) {
    chance *= 2.0;
  }
  if (state.activeBerry === 'starf' && state.activeBerryRemaining > 0) {
    chance *= 2.0;
  }
  return Math.min(0.25, chance);
}

export function weatherDamageMult(attackType: PokemonType, weather: WeatherType): number {
  if (weather === 'clear' && attackType === 'fire') return 1.1;
  if (weather === 'clear' && attackType === 'water') return 0.9;
  if (weather === 'rain' && attackType === 'water') return 1.1;
  if (weather === 'rain' && attackType === 'fire') return 0.9;
  if (weather === 'thunderstorm' && (attackType === 'electric' || attackType === 'water')) return 1.1;
  if (weather === 'thunderstorm' && attackType === 'fire') return 0.9;
  if (weather === 'gale' && (attackType === 'flying' || attackType === 'dragon')) return 1.1;
  if (weather === 'blizzard' && attackType === 'ice') return 1.1;
  if (weather === 'sandstorm' && (attackType === 'rock' || attackType === 'ground' || attackType === 'steel')) return 1.1;
  return 1.0;
}

export function computeCaptureChancePct(
  state: GameState,
  speciesId: number,
  ballId: BallId,
  options: { isRaid?: boolean; weather?: WeatherType; shiny?: boolean; isNight?: boolean } = {}
): number {
  if (ballId === 'master') return 100;
  const sp = POKEDEX[speciesId];
  let berryMult = 1.0;
  if (state.activeBerry === 'razz' && state.activeBerryRemaining > 0) berryMult = 1.25;
  if (state.activeBerry === 'golden_razz' && state.activeBerryRemaining > 0) berryMult = 1.5;

  if (options.isRaid || sp?.isLegendary || sp?.isMythical) {
    return Math.max(1, Math.min(100, Math.round(1.0 * berryMult * 10) / 10));
  }

  // Exact pokecatch-online.app wild catch formula: min(60%, captureRate * 0.6 / 255) * berryMult
  const catchRate = sp?.catchRate ?? 90;
  const base = Math.min(60, (catchRate / 255) * 100 * 0.6);
  const maxCap = Math.min(90, 60 * berryMult);
  return Math.max(1, Math.min(maxCap, Math.round(base * berryMult * 10) / 10));
}

export function calculateDamage(
  attacker: {
    speciesId?: number;
    types: PokemonType[];
    attack: number;
    spAttack?: number;
    level: number;
    abilityId?: AbilityId;
    status?: StatusCondition | null;
  },
  defender: {
    level?: number;
    types: PokemonType[];
    defense: number;
    spDefense?: number;
    megaId?: string | null;
    abilityId?: AbilityId;
    status?: StatusCondition | null;
  },
  weather: WeatherType,
  extraMult = 1.0,
  rng: () => number = Math.random
): {
  damage: number;
  mult: number;
  moveId: string;
  moveName: string;
  movePower: number;
  attackType: PokemonType;
  isCrit: boolean;
  drainPct: number;
  blockedText?: string;
} {
  const picked = pickBestMoveForTarget(
    attacker.speciesId ?? 0,
    attacker.types,
    attacker.level,
    defender.types,
    {
      attack: attacker.attack,
      spAttack: attacker.spAttack ?? attacker.attack,
      defense: defender.defense,
      spDefense: defender.spDefense ?? defender.defense,
    },
    {
      defenderAbilityId: defender.abilityId,
      defenderMegaId: defender.megaId,
      weather,
    }
  );
  const offStat =
    picked.move.category === 'special'
      ? (attacker.spAttack ?? attacker.attack)
      : attacker.attack;
  let defStat =
    picked.move.category === 'special'
      ? (defender.spDefense ?? defender.defense)
      : defender.defense;

  // Defender ability immunities (bypassed by Struggle / ignoreImmunity)
  if (!picked.ignoreImmunity) {
    if (defender.abilityId === 'levitate' && picked.move.type === 'ground') {
      return {
        damage: 0,
        mult: 0,
        moveId: picked.move.id,
        moveName: picked.move.name,
        movePower: picked.move.power,
        attackType: picked.move.type,
        isCrit: false,
        drainPct: 0,
        blockedText: '🎈 飘浮免疫了地面招式!',
      };
    }
    if (defender.abilityId === 'water_absorb' && picked.move.type === 'water') {
      return {
        damage: 0,
        mult: 0,
        moveId: picked.move.id,
        moveName: picked.move.name,
        movePower: picked.move.power,
        attackType: picked.move.type,
        isCrit: false,
        drainPct: 0,
        blockedText: '💧 储水吸收了水招!',
      };
    }
    if (defender.abilityId === 'flash_fire' && picked.move.type === 'fire') {
      return {
        damage: 0,
        mult: 0,
        moveId: picked.move.id,
        moveName: picked.move.name,
        movePower: picked.move.power,
        attackType: picked.move.type,
        isCrit: false,
        drainPct: 0,
        blockedText: '🔥 引火吸收了火招!',
      };
    }
    if (defender.abilityId === 'volt_absorb' && picked.move.type === 'electric') {
      return {
        damage: 0,
        mult: 0,
        moveId: picked.move.id,
        moveName: picked.move.name,
        movePower: picked.move.power,
        attackType: picked.move.type,
        isCrit: false,
        drainPct: 0,
        blockedText: '⚡ 蓄电吸收了电招!',
      };
    }
  }

  let modExtraMult = extraMult;
  // Defender mitigations
  if (defender.abilityId === 'thick_fat' && (picked.move.type === 'fire' || picked.move.type === 'ice')) {
    modExtraMult *= 0.5;
  }
  if (defender.abilityId === 'intimidate' && picked.move.category === 'physical') {
    modExtraMult *= 0.85;
  }
  if (defender.abilityId === 'marvel_scale' && defender.status) {
    defStat *= 1.25;
  }

  // Attacker boosts / burn penalty
  if (attacker.abilityId === 'huge_power' && picked.move.category === 'physical') {
    modExtraMult *= 1.35;
  }
  if (attacker.abilityId === 'technician' && picked.move.power <= 85) {
    modExtraMult *= 1.25;
  }
  if (attacker.abilityId === 'guts' && attacker.status && picked.move.category === 'physical') {
    modExtraMult *= 1.3;
  }
  if (
    attacker.status === 'burn' &&
    picked.move.category === 'physical' &&
    attacker.abilityId !== 'guts'
  ) {
    modExtraMult *= 0.75;
  }

  // Exact official Gen 6 damage formula
  const lv = Math.max(1, attacker.level);
  const base = (((2 * lv) / 5 + 2) * picked.move.power * (offStat / Math.max(1, defStat))) / 50 + 2;
  const hasStab = attacker.types.includes(picked.move.type);
  const stab = picked.ignoreImmunity
    ? 1.0
    : hasStab
      ? attacker.abilityId === 'adaptability'
        ? 2.0
        : 1.5
      : 1.0;
  const critChance = 1 / 24 + (picked.move.critBonus ?? 0);
  const isCrit = rng() < critChance;
  const critMult = isCrit ? 1.5 : 1.0;
  const defLv = Math.max(1, Math.min(MAX_LEVEL, defender.level ?? lv));
  const levelGapMult = Math.pow(1.06, Math.max(-30, Math.min(30, lv - defLv)));
  const primalRes = picked.ignoreImmunity
    ? { mult: 1, blockedText: undefined }
    : applyPrimalAbilityMult(picked.move.type, defender.types, defender.megaId);
  const eff = picked.ignoreImmunity ? 1 : picked.effectiveness * primalRes.mult;
  const wMult = weatherDamageMult(picked.move.type, weather);
  const rand = 0.85 + rng() * 0.15;

  const damage =
    !picked.ignoreImmunity && eff === 0
      ? 0
      : Math.max(1, Math.round(base * stab * critMult * eff * wMult * levelGapMult * rand * modExtraMult));

  return {
    damage,
    mult: eff,
    moveId: picked.move.id,
    moveName: picked.move.name,
    movePower: picked.move.power,
    attackType: picked.move.type,
    isCrit,
    drainPct: picked.move.drainPct ?? 0,
    blockedText: !picked.ignoreImmunity && eff === 0 ? primalRes.blockedText : undefined,
  };
}

/** Suggests the optimal 6-Pokémon party from the player's collection to counter a target Gym/Raid team! */
export function buildCounterParty(
  collection: OwnedPokemon[],
  enemyTeams: Array<{ speciesId: number; megaId?: string; level?: number }>,
  options?: {
    maxLegendaries?: number;
    pinnedUids?: string[];
    excludedUids?: string[];
    eliteTier?: number;
    shinyDexMult?: number;
  }
): string[] {
  const maxLegendaries = options?.maxLegendaries ?? 1;
  const excludedSet = new Set(options?.excludedUids ?? []);
  const byUid = new Map(collection.map((p) => [p.uid, p]));
  const eliteTier = options?.eliteTier ?? 0;
  const shinyDexMult = options?.shinyDexMult ?? 1;

  const enemyEntries = enemyTeams.map((e) => {
    const types =
      e.megaId && MEGA_FORMS[e.megaId]
        ? MEGA_FORMS[e.megaId].types
        : (POKEDEX[e.speciesId]?.types ?? (['normal'] as PokemonType[]));
    const sp = POKEDEX[e.speciesId];
    const base = (e.megaId && MEGA_FORMS[e.megaId]?.stats) || sp?.stats || [70, 70, 70, 70, 70, 70];
    const lv = Math.max(1, e.level ?? 50);
    const defense = Math.max(8, Math.round((base[2] * 2 * lv) / 100 + 5));
    const spDefense = Math.max(8, Math.round((base[4] * 2 * lv) / 100 + 5));
    return { types, level: e.level, defense, spDefense };
  });

  const eligibleCollection = collection.filter((p) => !excludedSet.has(p.uid));
  const scored = eligibleCollection.map((p) => {
    const st = computePokemonStats(p, eliteTier, shinyDexMult);
    let matchupScore = 0;
    for (const enemy of enemyEntries) {
      const defTypes = enemy.types;
      const picked = pickBestMoveForTarget(p.speciesId, st.types, p.level, defTypes, {
        attack: st.attack,
        spAttack: st.spAttack,
        defense: enemy.defense,
        spDefense: enemy.spDefense,
      });
      const off = Math.max(
        bestAttackType(st.types, defTypes).mult,
        picked.effectiveness * 0.85
      );
      // Defensive resistance against enemy STAB
      let incoming = 1;
      for (const et of defTypes) {
        incoming = Math.max(incoming, typeEffectiveness(et, st.types));
      }
      if (enemy.level !== undefined) {
        const offGap = Math.pow(1.06, Math.max(-25, Math.min(25, p.level - enemy.level)));
        const defGap = Math.pow(1.06, Math.max(-25, Math.min(25, enemy.level - p.level)));
        matchupScore +=
          (off * offGap) / Math.max(0.5, Math.sqrt(Math.max(0.25, incoming) * defGap));
      } else {
        matchupScore += off / Math.max(0.5, Math.sqrt(incoming));
      }
    }
    const avgMatchup = matchupScore / Math.max(1, enemyEntries.length);
    return { p, score: st.power * (0.4 + avgMatchup * 0.6) };
  });

  scored.sort((a, b) => b.score - a.score);

  // Enforce authentic 1-Legendary + 1-Mega-per-party rule when selecting top 6,
  // while always preserving valid pinned party members FIRST!
  const chosen: string[] = [];
  const chosenSet = new Set<string>();
  let hasMega = false;
  let legCount = 0;

  for (const uid of options?.pinnedUids ?? []) {
    if (chosen.length >= 6) break;
    if (chosenSet.has(uid) || excludedSet.has(uid)) continue;
    const mon = byUid.get(uid);
    if (!mon) continue;
    const sp = POKEDEX[mon.speciesId];
    const isLeg = Boolean(sp?.isLegendary || sp?.isMythical);
    const isMega = Boolean(mon.megaId);
    if (isMega && hasMega) continue;
    if (isLeg && legCount >= maxLegendaries) continue;
    if (isMega) hasMega = true;
    if (isLeg) legCount += 1;
    chosen.push(uid);
    chosenSet.add(uid);
  }

  for (const item of scored) {
    if (chosen.length >= 6) break;
    if (chosenSet.has(item.p.uid)) continue;
    const sp = POKEDEX[item.p.speciesId];
    const isLeg = Boolean(sp?.isLegendary || sp?.isMythical);
    const isMega = Boolean(item.p.megaId);
    if (isMega && hasMega) continue;
    if (isLeg && legCount >= maxLegendaries) continue;
    if (isMega) hasMega = true;
    if (isLeg) legCount += 1;
    chosen.push(item.p.uid);
    chosenSet.add(item.p.uid);
  }
  // If we still have <6 after skipping extras, fill remaining ONLY with non-legendary non-mega mons
  if (chosen.length < 6) {
    for (const item of scored) {
      if (chosen.length >= 6) break;
      if (chosenSet.has(item.p.uid)) continue;
      const sp = POKEDEX[item.p.speciesId];
      const isLeg = Boolean(sp?.isLegendary || sp?.isMythical);
      const isMega = Boolean(item.p.megaId);
      if (isLeg || isMega) continue;
      chosen.push(item.p.uid);
      chosenSet.add(item.p.uid);
    }
  }
  // If still empty (e.g. player only owns legends/megas), allow whatever is owned
  if (chosen.length === 0) {
    for (const item of scored) {
      if (chosen.length >= 6) break;
      if (!chosenSet.has(item.p.uid)) {
        chosen.push(item.p.uid);
        chosenSet.add(item.p.uid);
      }
    }
  }
  return chosen;
}

export function getAllUnlockedGyms(state: GameState) {
  return ALL_GYMS.filter((g) => isRegionUnlocked(state, g.regionId));
}
