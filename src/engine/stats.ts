import { BALLS } from '../data/items';
import { pickBestMoveForTarget } from '../data/moves';
import { MEGA_FORMS, POKEDEX } from '../data/pokedex';
import { ALL_GYMS, REGION_MAP, REGIONS } from '../data/regions';
import { bestAttackType, typeEffectiveness } from '../data/types';
import { getEliteBonuses } from './eliteTiers';
import type {
  BallId,
  GameState,
  OwnedPokemon,
  PokemonType,
  RegionId,
  WeatherType,
} from '../types/game';

export interface ComputedPokemonStats {
  name: string;
  types: PokemonType[];
  maxHp: number;
  attack: number;
  defense: number;
  speed: number;
  power: number;
  isMega: boolean;
}

export function expForLevel(level: number): number {
  return Math.max(20, Math.round(18 * Math.pow(level, 2.05)));
}

export function computePokemonStats(
  p: OwnedPokemon,
  eliteTier = 0,
  shinyDexMult = 1
): ComputedPokemonStats {
  const sp = POKEDEX[p.speciesId] ?? POKEDEX[25];
  const mega = p.megaId ? MEGA_FORMS[p.megaId] : null;
  const base = mega ? mega.stats : sp.stats;
  const types = mega ? mega.types : sp.types;
  const name = mega ? mega.name : sp.name;

  // Shiny +25% retained through Evolution & Mega! Fusion stars +8% each, Supreme Gem +10% each, Elite Tier +8% each, Shiny Dex aura!
  const shinyMult = p.shiny ? 1.25 : 1.0;
  const starMult = 1 + Math.max(0, p.stars - 1) * 0.08;
  const supremeMult = 1 + (p.supremeRank ?? 0) * 0.1;
  const eliteMult = 1 + Math.max(0, Math.min(5, eliteTier)) * 0.08;
  const totalMult = shinyMult * starMult * supremeMult * eliteMult * shinyDexMult;

  const pokerusMult = p.pokerus ? 1.06 : 1.0;
  const choiceBandMult = p.heldItem === 'choice_band' ? 1.22 : 1.0;

  const lv = Math.max(1, p.level);
  const offBase = Math.max(base[1], base[3]) * 0.72 + Math.min(base[1], base[3]) * 0.28;
  const defBase = (base[2] + base[4]) * 0.5;

  const maxHp = Math.max(22, Math.round(((base[0] * 2.1 * lv) / 50 + lv + 16) * totalMult));
  const attack = Math.max(
    10,
    Math.round(((offBase * 1.85 * lv) / 50 + 8) * totalMult * pokerusMult * choiceBandMult)
  );
  const defense = Math.max(
    8,
    Math.round(((defBase * 1.55 * lv) / 50 + 6) * totalMult * pokerusMult)
  );
  const speed = Math.max(10, Math.round(((base[5] * 1.6 * lv) / 50 + 8) * totalMult));
  const power = Math.round(maxHp * 0.75 + attack * 1.85 + defense * 1.15 + speed * 0.65);

  return { name, types, maxHp, attack, defense, speed, power, isMega: Boolean(mega) };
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

export function computeShinyChance(state: GameState, regionId: RegionId): number {
  // Base 1/110 (~0.91%) so idle sessions give exciting shiny hits regularly!
  let chance = 1 / 110;
  const charmLv = state.upgrades.shiny_charm ?? 0;
  chance *= 1 + charmLv * 0.45;
  if (state.activeBerry === 'starf' && state.activeBerryRemaining > 0) {
    chance *= 2.5;
  }
  if (countRegionDex(state, regionId).complete) {
    chance *= 2.0;
  }
  chance *= getEliteBonuses(state).shinyMult;
  return Math.min(0.32, chance);
}

export function weatherDamageMult(attackType: PokemonType, weather: WeatherType): number {
  if (weather === 'clear' && (attackType === 'fire' || attackType === 'grass')) return 1.1;
  if (weather === 'rain' && attackType === 'water') return 1.15;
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
  options: { isRaid?: boolean; weather?: WeatherType; shiny?: boolean } = {}
): number {
  if (ballId === 'master') return 100;
  const sp = POKEDEX[speciesId];
  const ball = BALLS[ballId];
  let ballMult = ball.multiplier;
  if (ballId === 'dusk' && (options.isRaid || (options.weather && options.weather !== 'clear'))) {
    ballMult = 3.2;
  }
  if (ballId === 'timer' && options.isRaid) {
    ballMult = 3.4;
  }

  let berryMult = 1.0;
  if (state.activeBerry === 'razz' && state.activeBerryRemaining > 0) berryMult = 1.45;
  if (state.activeBerry === 'golden_razz' && state.activeBerryRemaining > 0) berryMult = 2.1;

  const charmBonus = (state.upgrades.catch_charm ?? 0) * 4;
  const raidBonus = (state.upgrades.raid_power ?? 0) * 0.8;

  if (sp?.isLegendary || sp?.isMythical || options.isRaid) {
    // Tight authentic Legendary catch feel, meaningfully boosted by Ultra/Dusk/Timer + Golden Razz + Raid Badge!
    const base = sp?.isMythical ? 4.5 : 5.5;
    const pct = (base * Math.pow(ballMult, 0.72) * berryMult) + raidBonus + charmBonus * 0.25;
    return Math.max(3, Math.min(68, Math.round(pct * 10) / 10));
  }

  // Standard wilds: scales cleanly from catchRate (3..255), soft-capped around 68% + Catch Charm up to 94%
  const rawBase = 18 + ((sp?.catchRate ?? 90) / 255) * 44;
  const cap = Math.min(94, 65 + charmBonus * 0.7);
  const pct = rawBase * Math.pow(ballMult, 0.65) * berryMult + charmBonus;
  return Math.max(12, Math.min(cap, Math.round(pct * 10) / 10));
}

export function calculateDamage(
  attacker: { speciesId?: number; types: PokemonType[]; attack: number; level: number },
  defender: { types: PokemonType[]; defense: number },
  weather: WeatherType,
  bonusMult = 1.0,
  rng: () => number = Math.random
): {
  damage: number;
  mult: number;
  moveName: string;
  attackType: PokemonType;
  isCrit: boolean;
  drainPct: number;
} {
  const picked = pickBestMoveForTarget(
    attacker.speciesId ?? 0,
    attacker.types,
    attacker.level,
    defender.types
  );
  const wMult = weatherDamageMult(picked.move.type, weather);
  const levelFactor = 0.65 + attacker.level * 0.018;
  const powerScale = picked.move.power / 80;
  const critChance = 0.06 + (picked.move.critBonus ?? 0);
  const isCrit = rng() < critChance;
  const critMult = isCrit ? 1.45 : 1.0;

  const raw =
    ((attacker.attack * levelFactor) / Math.max(12, defender.defense * 0.68)) *
    12 *
    powerScale *
    picked.stab *
    picked.effectiveness *
    wMult *
    critMult *
    bonusMult;
  return {
    damage: Math.max(2, Math.round(raw)),
    mult: picked.effectiveness,
    moveName: picked.move.name,
    attackType: picked.move.type,
    isCrit,
    drainPct: picked.move.drainPct ?? 0,
  };
}

/** Suggests the optimal 6-Pokémon party from the player's collection to counter a target Gym/Raid team! */
export function buildCounterParty(
  collection: OwnedPokemon[],
  enemyTeams: Array<{ speciesId: number; megaId?: string }>
): string[] {
  const enemyTypesList = enemyTeams.map((e) => {
    if (e.megaId && MEGA_FORMS[e.megaId]) return MEGA_FORMS[e.megaId].types;
    return POKEDEX[e.speciesId]?.types ?? (['normal'] as PokemonType[]);
  });

  const scored = collection.map((p) => {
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

  // Enforce Poke'Catch 1-Mega-per-party rule when selecting top 6!
  const chosen: string[] = [];
  let hasMega = false;
  for (const item of scored) {
    if (chosen.length >= 6) break;
    if (item.p.megaId) {
      if (hasMega) continue;
      hasMega = true;
    }
    chosen.push(item.p.uid);
  }
  // If we still have <6 (e.g. player had many megas), fill remaining from non-chosen
  if (chosen.length < 6) {
    for (const item of scored) {
      if (chosen.length >= 6) break;
      if (!chosen.includes(item.p.uid)) chosen.push(item.p.uid);
    }
  }
  return chosen;
}

export function getAllUnlockedGyms(state: GameState) {
  return ALL_GYMS.filter((g) => isRegionUnlocked(state, g.regionId));
}
