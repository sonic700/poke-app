import type { AbilityId } from '../data/abilities';
import { BALLS } from '../data/items';
import { pickBestMoveForTarget } from '../data/moves';
import { MEGA_FORMS, POKEDEX } from '../data/pokedex';
import { SPECIAL_FORMS } from '../data/specialForms';
import { ALL_GYMS, REGION_MAP, REGIONS } from '../data/regions';
import { bestAttackType, typeEffectiveness } from '../data/types';
import { getCelebrityBonuses } from './celebrities';
import { getEliteBonuses } from './eliteTiers';
import { getMoonPhaseState } from './moonCycle';
import type {
  BallId,
  GameState,
  NatureId,
  OwnedPokemon,
  PokemonType,
  RegionId,
  StatusCondition,
  StatTuple,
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

const DEFAULT_IVS: StatTuple = [15, 15, 15, 15, 15, 15];
const DEFAULT_EVS: StatTuple = [0, 0, 0, 0, 0, 0];

const CALIBRATED_BALL_MULT: Partial<Record<BallId, number>> = {
  poke: 1.0,
  great: 1.5,
  ultra: 2.0,
  dusk: 2.5,
  timer: 2.7,
};

export const COMBAT_DIFFICULTY = {
  wildHpMult: 1.0,
  gymHpMult: 2.05,
  leagueHpMult: 2.65,
  raidHpScale: 1.85,
  wildEnemyDmg: 0.85,
  gymEnemyDmg: 1.18,
  leagueEnemyDmg: 1.32,
  raidEnemyDmg: 1.42,
  eliteEnemyDmg: 1.45,
  raidAllyAssistPct: 0.08,
  enemyBaseCdMs: 760,
} as const;

export const REGION_DIFFICULTY_SCALE: Record<RegionId, { hpMult: number; dmgMult: number }> = {
  kanto: { hpMult: 1.0, dmgMult: 1.0 },
  johto: { hpMult: 1.2, dmgMult: 1.08 },
  hoenn: { hpMult: 1.45, dmgMult: 1.16 },
  sinnoh: { hpMult: 1.75, dmgMult: 1.26 },
  unova: { hpMult: 2.05, dmgMult: 1.36 },
  kalos: { hpMult: 2.35, dmgMult: 1.46 },
  alola: { hpMult: 2.75, dmgMult: 1.58 },
};

export const RAID_TIER_CONFIG = [
  { tier: 0, label: '普通', shortLabel: '普通', hpMult: 1.0, dmgMult: 1.0, lvBonus: 0, gemBonus: 0, coinMult: 1.0, unlocksShiny: false },
  { tier: 1, label: '精英 I', shortLabel: 'E-I', hpMult: 1.4, dmgMult: 1.16, lvBonus: 8, gemBonus: 1, coinMult: 1.4, unlocksShiny: false },
  { tier: 2, label: '精英 II', shortLabel: 'E-II', hpMult: 1.9, dmgMult: 1.32, lvBonus: 16, gemBonus: 1, coinMult: 1.9, unlocksShiny: false },
  { tier: 3, label: '精英 III', shortLabel: 'E-III', hpMult: 2.6, dmgMult: 1.5, lvBonus: 24, gemBonus: 2, coinMult: 2.6, unlocksShiny: false },
  { tier: 4, label: '精英 IV', shortLabel: 'E-IV', hpMult: 3.5, dmgMult: 1.72, lvBonus: 32, gemBonus: 2, coinMult: 3.5, unlocksShiny: false },
  { tier: 5, label: '精英 V · ✨闪光', shortLabel: 'E-V✨', hpMult: 4.8, dmgMult: 1.98, lvBonus: 42, gemBonus: 4, coinMult: 5.0, unlocksShiny: true },
] as const;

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

export function expForLevel(level: number): number {
  const base = 12 * Math.pow(level, 2.2) + 50 * level;
  const midSlow = Math.max(0, level - 30) * 0.055;
  const lateSlow = Math.max(0, level - 60) * 0.09;
  return Math.max(45, Math.round(base * (1 + midSlow + lateSlow)));
}

/**
 * Battle base EXP aligned to pokecatch-online.app L^2.4 power-law scaling.
 * Wild foes give ~1x, trainer/gym/league foes give 1.5x.
 */
export function computeBattleBaseExp(enemyLevel: number, isTrainerOrGym = false): number {
  const safeLv = Math.max(1, Math.floor(enemyLevel));
  const lowBoost = safeLv < 10 ? 1 + 2 * Math.min(1, (10 - safeLv) / 8) : 1;
  const levelXp = Math.floor(0.8 * Math.pow(safeLv, 2.4) + 10);
  const raw = ((lowBoost * levelXp) / 15) * 1.45 * (isTrainerOrGym ? 1.5 : 1.0);
  return Math.max(12, Math.round(raw));
}

export function computePokemonStats(
  p: OwnedPokemon,
  eliteTier = 0,
  shinyDexMult = 1
): ComputedPokemonStats {
  const sp = POKEDEX[p.speciesId] ?? POKEDEX[25];
  const mega = p.megaId ? MEGA_FORMS[p.megaId] : null;
  const specialForm = !mega && p.formId ? SPECIAL_FORMS[p.formId] : null;
  const base = mega ? mega.stats : specialForm ? specialForm.stats : sp.stats;
  const types = mega ? mega.types : specialForm ? specialForm.types : sp.types;
  const name = mega ? mega.name : specialForm ? specialForm.name : sp.name;

  const lv = Math.max(1, p.level);
  const iv = p.ivs ?? DEFAULT_IVS;
  const ev = p.evs ?? DEFAULT_EVS;

  // Exact official Gen 6 6-stat formulas
  const hpBase = Math.floor(((2 * base[0] + iv[0] + Math.floor(ev[0] / 4)) * lv) / 100) + lv + 10;
  const calcOther = (idx: 1 | 2 | 3 | 4 | 5) =>
    Math.floor(
      (Math.floor(((2 * base[idx] + iv[idx] + Math.floor(ev[idx] / 4)) * lv) / 100) + 5) *
        natureMod(p.nature, idx)
    );

  const atkRaw = calcOther(1);
  const defRaw = calcOther(2);
  const spaRaw = calcOther(3);
  const spdRaw = calcOther(4);
  const speRaw = calcOther(5);

  // Calibrated additive bonus pool (eliminates exponential multiplicative explosion; max ~2.575x):
  // Shiny +10%, Fusion stars +2.5%/star, Gem Rank +6%/rank, Supreme +10%/rank, Elite +5%/tier, Shiny Dex aura
  const bonusPct =
    (p.shiny ? 0.1 : 0) +
    Math.max(0, p.stars - 1) * 0.025 +
    Math.max(0, Math.min(5, p.gemRank ?? 0)) * 0.06 +
    Math.max(0, Math.min(5, p.supremeRank ?? 0)) * 0.1 +
    Math.max(0, Math.min(5, eliteTier)) * 0.05 +
    Math.max(0, shinyDexMult - 1);
  const globalMult = 1 + bonusPct;

  const pokerusMult = p.pokerus ? 1.06 : 1.0;

  const maxHp = Math.max(20, Math.round(hpBase * globalMult));
  const attack = Math.max(8, Math.round(atkRaw * globalMult * pokerusMult));
  const defense = Math.max(8, Math.round(defRaw * globalMult * pokerusMult));
  const spAttack = Math.max(8, Math.round(spaRaw * globalMult * pokerusMult));
  const spDefense = Math.max(8, Math.round(spdRaw * globalMult * pokerusMult));
  const speed = Math.max(8, Math.round(speRaw * globalMult));
  const power = Math.round(
    maxHp * 0.75 + Math.max(attack, spAttack) * 1.9 + (defense + spDefense) * 0.65 + speed * 0.65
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
  const nextGym = getNextUndefeatedGym(state);
  if (!nextGym) return 250; // All 6 Leagues cleared!
  return nextGym.levelCapBefore;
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
  options?: { moonNow?: number }
): number {
  // Authentic base 1/2048 shiny odds!
  let chance = 1 / 2048;
  const charmLv = state.upgrades.shiny_charm ?? 0;
  chance *= 1 + charmLv * 0.45;
  if (state.activeBerry === 'starf' && state.activeBerryRemaining > 0) {
    chance *= 2.0;
  }
  if (countRegionDex(state, regionId).complete) {
    chance *= 2.0;
  }
  chance *= getEliteBonuses(state).shinyMult;
  chance *= getCelebrityBonuses(state).shinyMult;
  chance *= getPokedexMilestoneBonus(state).shinyMult;
  if (options?.moonNow !== undefined) {
    chance *= getMoonPhaseState(options.moonNow).shinyMult;
  }
  if (state.hardcoreRegionLock) {
    chance *= 1.25;
  }
  return Math.min(0.32, chance);
}

export function weatherDamageMult(attackType: PokemonType, weather: WeatherType): number {
  if (weather === 'clear' && attackType === 'fire') return 1.5;
  if (weather === 'clear' && attackType === 'grass') return 1.15;
  if (weather === 'rain' && attackType === 'water') return 1.5;
  if (weather === 'thunderstorm' && attackType === 'electric') return 1.15;
  if (weather === 'gale' && (attackType === 'flying' || attackType === 'dragon')) return 1.15;
  if (weather === 'blizzard' && attackType === 'ice') return 1.15;
  if (weather === 'sandstorm' && (attackType === 'rock' || attackType === 'ground' || attackType === 'steel')) return 1.15;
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
  let ballMult = CALIBRATED_BALL_MULT[ballId] ?? BALLS[ballId].multiplier;
  if (
    ballId === 'dusk' &&
    (options.isRaid || options.isNight || (options.weather && options.weather !== 'clear'))
  ) {
    ballMult = 3.0;
  }
  if (ballId === 'timer' && options.isRaid) {
    ballMult = 3.0;
  }

  let berryMult = 1.0;
  if (state.activeBerry === 'razz' && state.activeBerryRemaining > 0) berryMult = 1.25;
  if (state.activeBerry === 'golden_razz' && state.activeBerryRemaining > 0) berryMult = 1.5;

  const charmLv = state.upgrades.catch_charm ?? 0;
  const raidBonus = (state.upgrades.raid_power ?? 0) * 0.8;
  const celebCatchBonus = getCelebrityBonuses(state).catchBonusPct;
  const dexCatchBonus = getPokedexMilestoneBonus(state).catchBonusPct;

  if (sp?.isLegendary || sp?.isMythical || options.isRaid) {
    const base = sp?.isMythical ? 1.2 : 1.5;
    const pct =
      base * Math.pow(ballMult, 0.85) * berryMult * 2.2 +
      raidBonus +
      charmLv * 0.4 +
      celebCatchBonus +
      dexCatchBonus;
    return Math.max(1, Math.min(55, Math.round(pct * 10) / 10));
  }

  // Exact Poke'Catch Online wild catch scaling (Pidgey 60%, Squirtle ~10.6%, Snorlax ~5.9%)
  const catchRate = sp?.catchRate ?? 90;
  const base = Math.min(60, (catchRate / 255) * 100 * 0.6);
  const pct = base * ballMult * berryMult + charmLv * 3 + celebCatchBonus + dexCatchBonus;
  return Math.max(1, Math.min(92, Math.round(pct * 10) / 10));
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
  const critChance = 0.0625 + (picked.move.critBonus ?? 0);
  const isCrit = rng() < critChance;
  const critMult = isCrit ? 1.5 : 1.0;
  const primalRes = picked.ignoreImmunity
    ? { mult: 1, blockedText: undefined }
    : applyPrimalAbilityMult(picked.move.type, defender.types, defender.megaId);
  const eff = picked.ignoreImmunity ? 1 : picked.effectiveness * primalRes.mult;
  const wMult = weatherDamageMult(picked.move.type, weather);
  const rand = 0.85 + rng() * 0.15;

  const damage =
    !picked.ignoreImmunity && eff === 0
      ? 0
      : Math.max(1, Math.round(base * stab * critMult * eff * wMult * rand * modExtraMult));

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
  enemyTeams: Array<{ speciesId: number; megaId?: string }>,
  options?: { maxLegendaries?: number; pinnedUids?: string[]; excludedUids?: string[] }
): string[] {
  const maxLegendaries = options?.maxLegendaries ?? 1;
  const excludedSet = new Set(options?.excludedUids ?? []);
  const byUid = new Map(collection.map((p) => [p.uid, p]));

  const enemyTypesList = enemyTeams.map((e) => {
    if (e.megaId && MEGA_FORMS[e.megaId]) return MEGA_FORMS[e.megaId].types;
    return POKEDEX[e.speciesId]?.types ?? (['normal'] as PokemonType[]);
  });

  const eligibleCollection = collection.filter((p) => !excludedSet.has(p.uid));
  const scored = eligibleCollection.map((p) => {
    const st = computePokemonStats(p);
    let matchupScore = 0;
    for (const defTypes of enemyTypesList) {
      const off = bestAttackType(st.types, defTypes).mult;
      // Defensive resistance against enemy STAB
      let incoming = 1;
      for (const et of defTypes) {
        incoming = Math.max(incoming, typeEffectiveness(et, st.types));
      }
      matchupScore += off / Math.max(0.5, Math.sqrt(incoming));
    }
    const avgMatchup = matchupScore / Math.max(1, enemyTypesList.length);
    return { p, score: st.power * (0.65 + avgMatchup * 0.55) };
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
