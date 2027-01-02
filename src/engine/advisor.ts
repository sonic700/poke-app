import { getPokemonAbility } from '../data/abilities';
import { ELITE_CHALLENGES } from '../data/eliteTiers';
import { HELD_ITEMS } from '../data/heldItems';
import { pickBestMoveForTarget } from '../data/moves';
import { MEGA_FORMS, POKEDEX } from '../data/pokedex';
import { SPECIAL_FORMS } from '../data/specialForms';
import { LEGENDARY_RAIDS, WEATHER_MEGA_RAIDS } from '../data/raids';
import { ALL_GYMS, REGION_MAP, REGIONS } from '../data/regions';
import { typeEffectiveness } from '../data/types';
import type {
  EnemyUnit,
  GameState,
  HeldItemId,
  LogEntry,
  OwnedPokemon,
  PokemonType,
  RegionId,
} from '../types/game';
import { getShinyDexBonus } from './candyFactory';
import { getCelebrityBonuses } from './celebrities';
import { getEliteBonuses } from './eliteTiers';
import { getDailyFeaturedRaids } from './missions';
import {
  COMBAT_DIFFICULTY,
  RAID_TIER_CONFIG,
  REGION_DIFFICULTY_SCALE,
  applyPrimalAbilityMult,
  calculateDamage,
  computeBattleBaseExp,
  computeEffectiveRaidHpMult,
  computePokemonStats,
  getCurrentLevelCap,
  getNextUndefeatedGym,
  getPokedexMilestoneBonus,
  getRegionBadges,
  getRouteMasteryBonus,
  isRegionUnlocked,
  isSpeciesAllowedByRegionLock,
  validateBossParty,
} from './stats';

const MAX_LOGS = 60;
const MAX_PARTY_SIZE = 6;
const DEFAULT_SIM_RUNS = 12;

export interface AdvisorTarget {
  id: string;
  kind: 'gym' | 'raid_legendary' | 'raid_mega' | 'elite' | 'tower';
  label: string;
  sublabel: string;
  regionId: RegionId;
  enemies: EnemyUnit[];
  timeLimitMs: number;
  isRaid: boolean;
  unlocked: boolean;
  bossLevel: number;
  raidTier?: number;
  primalAbility?: 'desolate_land' | 'primordial_sea' | 'delta_stream';
  rageMoveName?: string;
}

export interface SimulationResult {
  winRatePct: number; // 0..100 integer
  avgSurviving: number; // 0..6 rounded to 1 decimal
  avgHpLeftPct: number; // 0..100 integer
  avgDurationSec: number; // rounded to 1 decimal
  avgEnemyHpDealtPct?: number; // 0..100 rounded to 1 decimal
  avgEnemiesDefeated?: number; // 0..enemies.length rounded to 2 decimals
}

export interface OptimalPartyReport {
  target: AdvisorTarget;
  currentSim: SimulationResult;
  optimalPartyUids: string[];
  optimalSim: SimulationResult;
  isAlreadyOptimal: boolean;
  diagnoses: string[];
}

export interface TrainRecommendation {
  uid: string;
  speciesId: number;
  currentLevel: number;
  targetLevel: number;
  projectedSpeciesId: number; // evolved form if reaching targetLevel triggers evolution
  bestEffMult: number; // best type multiplier against target enemies (e.g. 4, 2, 1)
  currentWinRatePct: number;
  projectedWinRatePct: number;
  winRateGain: number;
  reason: string;
  actionKind?: 'level' | 'gem_rank';
  currentGemRank?: number;
  targetGemRank?: number;
}

export interface CatchRecommendation {
  speciesId: number;
  routeId: string;
  routeName: string;
  regionName: string;
  bestEffMult: number;
  reason: string;
}

export interface TrainedTeamMemberPlan {
  uid: string;
  speciesId: number;
  projectedSpeciesId: number;
  currentLevel: number;
  targetLevel: number;
  levelsNeeded: number;
  bestEffMult: number;
  inCurrentParty: boolean;
}

export interface TrainedTeamPlan {
  id: string;
  title: string;
  subtitle: string;
  members: TrainedTeamMemberPlan[];
  partyUids: string[];
  currentWinRatePct: number;
  trainedWinRatePct: number;
  winRateGain: number;
  totalLevelsToTrain: number;
  avgSurvivingAfter: number;
  avgDurationAfterSec: number;
}

let advisorLogSeq = 1;

function appendLog(
  logs: LogEntry[],
  kind: LogEntry['kind'],
  text: string,
  now = Date.now()
): LogEntry[] {
  advisorLogSeq += 1;
  const entry: LogEntry = {
    id: `adv_${now.toString(36)}_${advisorLogSeq.toString(36)}`,
    ts: now,
    kind,
    text,
  };
  const next = [entry, ...logs];
  return next.length > MAX_LOGS ? next.slice(0, MAX_LOGS) : next;
}

function hashSeed(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getDaycareExcludedSet(state: GameState): Set<string> {
  const out = new Set<string>(state.daycare?.slotUids ?? []);
  if (state.daycare?.dittoUid) out.add(state.daycare.dittoUid);
  for (const uid of state.daycare?.helperUids ?? []) {
    out.add(uid);
  }
  return out;
}

function getActivePartyMons(state: GameState): OwnedPokemon[] {
  const byUid = new Map(state.collection.map((p) => [p.uid, p]));
  return state.partyUids
    .map((uid) => byUid.get(uid))
    .filter((p): p is OwnedPokemon => Boolean(p))
    .slice(0, MAX_PARTY_SIZE);
}

function getDisplayName(mon: OwnedPokemon): string {
  if (mon.megaId && MEGA_FORMS[mon.megaId]) return MEGA_FORMS[mon.megaId].name;
  if (mon.formId && SPECIAL_FORMS[mon.formId]) return SPECIAL_FORMS[mon.formId].name;
  return POKEDEX[mon.speciesId]?.name ?? `#${mon.speciesId}`;
}

function buildEnemyUnitLocal(
  speciesId: number,
  level: number,
  tag: string,
  options: { shiny?: boolean; megaId?: string | null; formId?: string | null; hpMult?: number } = {}
): EnemyUnit {
  const sp = POKEDEX[speciesId] ?? POKEDEX[25];
  const mega = options.megaId ? MEGA_FORMS[options.megaId] : null;
  const specialForm = !mega && options.formId ? SPECIAL_FORMS[options.formId] : null;
  const fakeOwned: OwnedPokemon = {
    uid: 'advisor_enemy',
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
    ivs: [24, 24, 24, 24, 24, 24],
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

function buildEliteEnemyUnitLocal(
  speciesId: number,
  level: number,
  tag: string,
  hpMult: number,
  options: { megaId?: string | null; shiny?: boolean } = {}
): EnemyUnit {
  const sp = POKEDEX[speciesId] ?? POKEDEX[25];
  const mega = options.megaId ? MEGA_FORMS[options.megaId] : null;
  const base = mega ? mega.stats : sp.stats;
  const types = mega ? mega.types : sp.types;
  const name = mega ? mega.name : sp.name;

  const shinyMult = options.shiny ? 1.25 : 1.0;
  const lv = Math.max(1, level);
  const offBase = Math.max(base[1], base[3]) * 0.72 + Math.min(base[1], base[3]) * 0.28;
  const defBase = (base[2] + base[4]) * 0.5;

  const rawMaxHp = Math.max(22, Math.round(((base[0] * 2.1 * lv) / 50 + lv + 16) * shinyMult));
  const maxHp = Math.max(20, Math.round(rawMaxHp * hpMult));
  const attack = Math.max(10, Math.round(((offBase * 1.85 * lv) / 50 + 8) * shinyMult));
  const defense = Math.max(8, Math.round(((defBase * 1.55 * lv) / 50 + 6) * shinyMult));
  const speed = Math.max(10, Math.round(((base[5] * 1.6 * lv) / 50 + 8) * shinyMult));

  return {
    speciesId,
    name,
    types,
    level,
    hp: maxHp,
    maxHp,
    attack,
    defense,
    speed,
    shiny: Boolean(options.shiny),
    megaId: options.megaId ?? null,
    isLegendary: sp.isLegendary,
    isMythical: sp.isMythical,
    catchRate: sp.catchRate,
    tag,
  };
}

function isLegendaryOrMythical(mon: OwnedPokemon): boolean {
  const sp = POKEDEX[mon.speciesId];
  return Boolean(sp?.isLegendary || sp?.isMythical);
}

function bestEffAgainstEnemy(attackerTypes: PokemonType[], enemy: EnemyUnit): number {
  let best = 0;
  for (const atkType of attackerTypes) {
    const raw = typeEffectiveness(atkType, enemy.types);
    const primal = applyPrimalAbilityMult(atkType, enemy.types, enemy.megaId);
    const eff = raw * primal.mult;
    if (eff > best) best = eff;
  }
  return best;
}

function bestEffAgainstEnemies(attackerTypes: PokemonType[], enemies: EnemyUnit[]): number {
  let best = 0;
  for (const enemy of enemies) {
    const mult = bestEffAgainstEnemy(attackerTypes, enemy);
    if (mult > best) best = mult;
  }
  return best;
}

function scorePokemonAgainstTarget(
  mon: OwnedPokemon,
  enemies: EnemyUnit[],
  eliteTier: number,
  shinyDexMult: number
): number {
  const st = computePokemonStats(mon, eliteTier, shinyDexMult);
  if (enemies.length === 0) return st.power;

  const abilityId = getPokemonAbility(mon.speciesId, st.types, mon.megaId, mon.formId).id;
  let offMultSum = 0;
  let defResistSum = 0;
  for (const enemy of enemies) {
    const enemyAbilityId = getPokemonAbility(
      enemy.speciesId,
      enemy.types,
      enemy.megaId,
      enemy.formId
    ).id;
    const offLevelGap = Math.pow(1.06, Math.max(-25, Math.min(25, mon.level - enemy.level)));
    const defLevelGap = Math.pow(1.06, Math.max(-25, Math.min(25, enemy.level - mon.level)));
    const picked = pickBestMoveForTarget(
      mon.speciesId,
      st.types,
      mon.level,
      enemy.types,
      {
        attack: st.attack,
        spAttack: st.spAttack,
        defense: enemy.defense,
        spDefense: enemy.spDefense ?? enemy.defense,
      },
      {
        defenderAbilityId: enemyAbilityId,
        defenderMegaId: enemy.megaId,
      }
    );
    const primal = applyPrimalAbilityMult(picked.move.type, enemy.types, enemy.megaId);
    const stabNorm = st.types.includes(picked.move.type) ? 1.0 : 0.72;
    const moveEff = picked.ignoreImmunity ? 0.5 : picked.effectiveness * primal.mult * stabNorm;
    offMultSum += moveEff * offLevelGap;

    let incoming = 0;
    for (const et of enemy.types) {
      if (
        (abilityId === 'levitate' && et === 'ground') ||
        (abilityId === 'water_absorb' && et === 'water') ||
        (abilityId === 'flash_fire' && et === 'fire') ||
        (abilityId === 'volt_absorb' && et === 'electric')
      ) {
        continue;
      }
      incoming = Math.max(incoming, typeEffectiveness(et, st.types));
    }
    if (enemy.types.length === 0) incoming = 1;
    defResistSum += 1 / Math.max(0.45, Math.sqrt(Math.max(0.25, incoming) * defLevelGap));
  }

  const avgOffMult = offMultSum / enemies.length;
  const avgDefResist = defResistSum / enemies.length;
  const offStat = Math.max(st.attack, st.spAttack);
  const bulk = st.maxHp * 0.55 + (st.defense + st.spDefense) * 0.45;
  const speedFactor = 0.92 + Math.min(0.25, st.speed / 1200);

  let abilityMult = 1;
  if (abilityId === 'huge_power') abilityMult = 1.22;
  else if (abilityId === 'adaptability') abilityMult = 1.12;
  else if (
    abilityId === 'thick_fat' ||
    abilityId === 'intimidate' ||
    abilityId === 'levitate' ||
    abilityId === 'water_absorb' ||
    abilityId === 'flash_fire' ||
    abilityId === 'volt_absorb'
  ) {
    abilityMult = 1.08;
  }

  return (avgOffMult * offStat * 1.45 + avgDefResist * bulk * 0.65) * speedFactor * abilityMult;
}

export function scaleAdvisorTargetForTier(target: AdvisorTarget, tier: number): AdvisorTarget {
  const t = Math.max(0, Math.min(5, Math.floor(tier)));
  if (target.kind !== 'raid_legendary' || target.enemies.length === 0) {
    return target;
  }
  const prevTier = Math.max(0, Math.min(5, target.raidTier ?? 0));
  if (prevTier === t) {
    return target;
  }

  const prevCfg = RAID_TIER_CONFIG[prevTier];
  const cfg = RAID_TIER_CONFIG[t];
  const baseLevel = Math.max(1, target.bossLevel - prevCfg.lvBonus);
  const newLevel = Math.min(250, baseLevel + cfg.lvBonus);
  const hpRatio = cfg.hpMult / Math.max(0.01, prevCfg.hpMult);

  const scaledEnemies: EnemyUnit[] = target.enemies.map((e) => {
    const fresh = buildEnemyUnitLocal(e.speciesId, newLevel, e.tag, {
      megaId: e.megaId ?? null,
      formId: e.formId ?? null,
      shiny: cfg.unlocksShiny,
    });
    const scaledMaxHp = Math.max(20, Math.round(e.maxHp * hpRatio));
    return {
      ...e,
      level: newLevel,
      hp: scaledMaxHp,
      maxHp: scaledMaxHp,
      attack: fresh.attack,
      defense: fresh.defense,
      spAttack: fresh.spAttack,
      spDefense: fresh.spDefense,
      speed: fresh.speed,
      shiny: cfg.unlocksShiny,
    };
  });

  const prevSuffix = ` · ${prevCfg.shortLabel}`;
  const baseSublabel =
    prevTier > 0 && target.sublabel.endsWith(prevSuffix)
      ? target.sublabel.slice(0, -prevSuffix.length)
      : target.sublabel;
  const sublabel = t > 0 ? `${baseSublabel} · ${cfg.shortLabel}` : baseSublabel;

  return {
    ...target,
    raidTier: t,
    bossLevel: newLevel,
    enemies: scaledEnemies,
    sublabel,
  };
}

function projectSpeciesAtLevel(speciesId: number, targetLevel: number): number {
  let curId = speciesId;
  const visited = new Set<number>([curId]);
  while (true) {
    const sp = POKEDEX[curId];
    if (!sp || sp.evolvesTo.length === 0) break;
    const eligible = sp.evolvesTo.filter((e) => targetLevel >= e.level && !visited.has(e.to));
    if (eligible.length === 0) break;
    eligible.sort((a, b) => (POKEDEX[b.to]?.bst ?? 0) - (POKEDEX[a.to]?.bst ?? 0));
    curId = eligible[0].to;
    visited.add(curId);
  }
  return curId;
}

function formatEffTag(mult: number): string {
  if (mult >= 4) return '4× 双重克制';
  if (mult >= 2) return '2× 属性克制';
  if (mult > 1) return `${mult}× 克制`;
  if (mult === 1) return '1× 等倍';
  return `${mult}× 微弱`;
}

export function listAdvisorTargets(state: GameState): AdvisorTarget[] {
  const targets: AdvisorTarget[] = [];
  const defeatedSet = new Set(state.defeatedGymIds ?? []);

  // 1. ALL Gyms / Leagues (next undefeated Gym first so targets[0] stays the next Gym!)
  const nextGym = getNextUndefeatedGym(state);
  const remainingGyms = ALL_GYMS.filter((g) => !nextGym || g.id !== nextGym.id);
  remainingGyms.sort((a, b) => {
    const aDef = defeatedSet.has(a.id) ? 1 : 0;
    const bDef = defeatedSet.has(b.id) ? 1 : 0;
    if (aDef !== bDef) return aDef - bDef;
    return 0;
  });
  const orderedGyms = nextGym ? [nextGym, ...remainingGyms] : remainingGyms;

  for (const g of orderedGyms) {
    const region = REGION_MAP[g.regionId];
    const regionScale = REGION_DIFFICULTY_SCALE[g.regionId] ?? { hpMult: 1, dmgMult: 1 };
    const hpMult =
      (g.isLeague ? COMBAT_DIFFICULTY.leagueHpMult : COMBAT_DIFFICULTY.gymHpMult) *
      regionScale.hpMult;
    const enemies = g.team.map((m) =>
      buildEnemyUnitLocal(
        m.speciesId,
        m.level,
        g.isLeague ? `冠军·${g.leaderName}` : `馆主·${g.leaderName}`,
        { megaId: m.megaId ?? null, hpMult }
      )
    );
    const bossLevel = g.team.reduce((maxLv, m) => Math.max(maxLv, m.level), 1);
    const regionUnlocked = isRegionUnlocked(state, g.regionId);
    const prevGym = g.order === 1 ? null : region.gyms.find((pg) => pg.order === g.order - 1);
    const unlocked = regionUnlocked && (g.order === 1 || (prevGym ? defeatedSet.has(prevGym.id) : false));
    const defeated = defeatedSet.has(g.id);
    const statusSuffix = defeated ? ' · ✓已击败' : !unlocked ? ' · 🔒未解锁' : '';

    targets.push({
      id: `gym:${g.id}`,
      kind: 'gym',
      label: `${g.isLeague ? '🏆 ' : '🏟️ '}${g.leaderName} · ${g.badgeName}`,
      sublabel: `${region.name} · ${g.team.length}只 · 上限Lv.${g.levelCapBefore}${statusSuffix}`,
      regionId: g.regionId,
      enemies,
      timeLimitMs: 95_000,
      isRaid: false,
      unlocked,
      bossLevel,
    });
  }

  // 2. ALL 68 Legendary Raids (unlocked AND locked)
  const kalosCleared = state.clearedRegions.includes('kalos');
  const featured = getDailyFeaturedRaids();
  const featuredIds = new Set([featured.legendaryRaidId, featured.shinyBoostRaidId]);

  const legendaryWithMeta = LEGENDARY_RAIDS.map((r) => {
    const unlocked = r.requiresKalosLeague
      ? kalosCleared
      : isRegionUnlocked(state, r.regionId) && getRegionBadges(state, r.regionId) >= (r.requiredBadges ?? 0);
    return { r, unlocked };
  });

  legendaryWithMeta.sort((a, b) => {
    if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;

    const aPriority =
      a.r.tier === 'legendary_mega' || Boolean(a.r.primalAbility) || featuredIds.has(a.r.id) ? 1 : 0;
    const bPriority =
      b.r.tier === 'legendary_mega' || Boolean(b.r.primalAbility) || featuredIds.has(b.r.id) ? 1 : 0;
    if (aPriority !== bPriority) return bPriority - aPriority;

    const aUncaught = !state.pokedex[a.r.speciesId]?.caught ? 1 : 0;
    const bUncaught = !state.pokedex[b.r.speciesId]?.caught ? 1 : 0;
    if (aUncaught !== bUncaught) return bUncaught - aUncaught;

    return a.r.level - b.r.level;
  });

  for (const { r: raid, unlocked } of legendaryWithMeta) {
    const hpMult = computeEffectiveRaidHpMult(raid.hpMult, 1);
    const enemy = buildEnemyUnitLocal(
      raid.speciesId,
      raid.level,
      raid.tier === 'legendary_mega' ? '👑 传说Mega团体战' : '🔥 传说团体战',
      { megaId: raid.megaId ?? null, formId: raid.formId ?? null, hpMult }
    );
    const displayName = (raid.formId && SPECIAL_FORMS[raid.formId]?.name) || enemy.name;
    const region = REGION_MAP[raid.regionId];
    const badges: string[] = [];
    if (raid.id === featured.legendaryRaidId) badges.push('今日双倍');
    else if (raid.id === featured.shinyBoostRaidId) badges.push('今日闪光×3');
    if (!state.pokedex[raid.speciesId]?.caught) badges.push('未捕获');
    if (!unlocked) badges.push('🔒未解锁');

    targets.push({
      id: `raid:${raid.id}`,
      kind: 'raid_legendary',
      label: `${raid.tier === 'legendary_mega' ? '👑 ' : '🔥 '}${displayName}`,
      sublabel: `${region.name} · Lv.${raid.level}${badges.length > 0 ? ` · ${badges.join('/')}` : ''}`,
      regionId: raid.regionId,
      enemies: [enemy],
      timeLimitMs: 75_000,
      isRaid: true,
      unlocked,
      bossLevel: raid.level,
      raidTier: 0,
      primalAbility: raid.primalAbility,
      rageMoveName: raid.rageMoveName,
    });
  }

  // 3. ALL 42 Weather Mega Raids (unlocked AND locked)
  const ownedStones = new Set(state.ownedMegaStones ?? []);
  const weatherMegaWithMeta = WEATHER_MEGA_RAIDS.map((r) => {
    const regionUnlocked = isRegionUnlocked(state, r.regionId);
    const weatherMatches = (state.weatherByRegion[r.regionId] ?? 'clear') === r.weather;
    return { r, regionUnlocked, unlocked: regionUnlocked && weatherMatches };
  });
  weatherMegaWithMeta.sort((a, b) => {
    if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
    const aNeed = ownedStones.has(a.r.megaId) ? 0 : 1;
    const bNeed = ownedStones.has(b.r.megaId) ? 0 : 1;
    if (aNeed !== bNeed) return bNeed - aNeed;
    return a.r.level - b.r.level;
  });

  for (const { r: raid, regionUnlocked, unlocked } of weatherMegaWithMeta) {
    const hpMult = computeEffectiveRaidHpMult(raid.hpMult, 1);
    const enemy = buildEnemyUnitLocal(raid.speciesId, raid.level, '💎 天气Mega石讨伐', {
      megaId: raid.megaId,
      hpMult,
    });
    const region = REGION_MAP[raid.regionId];
    const ownedTag = ownedStones.has(raid.megaId) ? '已拥有' : '待解锁';
    const lockTag = unlocked ? '' : regionUnlocked ? ' · 🔒需对应天气' : ' · 🔒未解锁';
    targets.push({
      id: `mega_raid:${raid.id}`,
      kind: 'raid_mega',
      label: `💎 ${enemy.name}`,
      sublabel: `${region.name} · 天气石战 · Lv.${raid.level} · ${ownedTag}${lockTag}`,
      regionId: raid.regionId,
      enemies: [enemy],
      timeLimitMs: 70_000,
      isRaid: true,
      unlocked,
      bossLevel: raid.level,
    });
  }

  // 4. ALL 15 Elite Challenges (unlocked AND locked)
  const clearedSet = new Set(state.elite?.clearedChallengeIds ?? []);
  const highestTier = state.elite?.highestTierCleared ?? 0;
  const eliteWithMeta = ELITE_CHALLENGES.map((ch) => ({
    ch,
    cleared: clearedSet.has(ch.id),
    unlocked: kalosCleared && ch.tier <= highestTier + 1,
  }));
  eliteWithMeta.sort((a, b) => {
    if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
    if (a.cleared !== b.cleared) return a.cleared ? 1 : -1;
    return a.ch.tier - b.ch.tier;
  });

  for (const { ch, cleared, unlocked } of eliteWithMeta) {
    const hpMult = 1.55 + ch.tier * 0.15;
    const tag = `精英${ch.tier}阶·${ch.title}`;
    const enemies = ch.team.map((member) =>
      buildEliteEnemyUnitLocal(member.speciesId, member.level, tag, hpMult, {
        megaId: member.megaId,
        shiny: member.shiny,
      })
    );
    const statusSuffix = cleared ? ' · ✓已通关' : !unlocked ? ' · 🔒未解锁' : '';
    targets.push({
      id: `elite:${ch.id}`,
      kind: 'elite',
      label: `⚔️ 精英${ch.tier}阶 · ${ch.title}`,
      sublabel: `${ch.team.length}只 · Lv.${ch.level} · ${ch.subtitle}${statusSuffix}`,
      regionId: 'kalos',
      enemies,
      timeLimitMs: 120_000,
      isRaid: false,
      unlocked,
      bossLevel: ch.level,
    });
  }

  // 5. Battle Tower Milestone Targets (f10, f25, f50, f80, f150, f200)
  const towerMilestones: Array<{
    floor: number;
    title: string;
    regionId: RegionId;
    hpMult: number;
    team: Array<{ speciesId: number; megaId?: string }>;
  }> = [
    {
      floor: 10,
      title: '初阶守卫',
      regionId: 'kanto',
      hpMult: 1.15,
      team: [{ speciesId: 18, megaId: 'mega_pidgeot' }, { speciesId: 94 }, { speciesId: 144 }],
    },
    {
      floor: 25,
      title: '进阶试炼',
      regionId: 'kanto',
      hpMult: 1.25,
      team: [{ speciesId: 65, megaId: 'mega_alakazam' }, { speciesId: 145 }, { speciesId: 146 }],
    },
    {
      floor: 50,
      title: '霸主阶梯',
      regionId: 'johto',
      hpMult: 1.35,
      team: [{ speciesId: 248, megaId: 'mega_tyranitar' }, { speciesId: 249 }, { speciesId: 250 }],
    },
    {
      floor: 80,
      title: '传奇关隘',
      regionId: 'sinnoh',
      hpMult: 1.45,
      team: [{ speciesId: 445, megaId: 'mega_garchomp' }, { speciesId: 376 }, { speciesId: 373 }],
    },
    {
      floor: 150,
      title: '神话回廊',
      regionId: 'sinnoh',
      hpMult: 1.55,
      team: [{ speciesId: 150, megaId: 'mega_mewtwo_y' }, { speciesId: 483 }, { speciesId: 484 }],
    },
    {
      floor: 200,
      title: '巅峰王座',
      regionId: 'hoenn',
      hpMult: 1.65,
      team: [{ speciesId: 384, megaId: 'mega_rayquaza' }, { speciesId: 487 }, { speciesId: 718 }],
    },
  ];
  const bestTowerFloor = state.battleTower?.bestFloor ?? 0;
  for (const tm of towerMilestones) {
    const tag = `对战塔·第${tm.floor}层`;
    const enemies = tm.team.map((member) =>
      buildEnemyUnitLocal(member.speciesId, tm.floor, tag, {
        megaId: member.megaId ?? null,
        hpMult: tm.hpMult,
      })
    );
    const clearedSuffix = bestTowerFloor >= tm.floor ? ' · ✓已达成' : '';
    targets.push({
      id: `tower:f${tm.floor}`,
      kind: 'tower',
      label: `🗼 第${tm.floor}层 · ${tm.title}`,
      sublabel: `3只代表首领 · Lv.${tm.floor}${clearedSuffix}`,
      regionId: tm.regionId,
      enemies,
      timeLimitMs: 120_000,
      isRaid: false,
      unlocked: true,
      bossLevel: tm.floor,
    });
  }

  return targets;
}

export function simulateMatchupWinRate(
  state: GameState,
  partyMons: OwnedPokemon[],
  target: AdvisorTarget,
  runs: number = DEFAULT_SIM_RUNS
): SimulationResult {
  const safeRuns = Math.max(1, Math.floor(runs));
  const party = partyMons.slice(0, MAX_PARTY_SIZE);
  if (party.length === 0) {
    return {
      winRatePct: 0,
      avgSurviving: 0,
      avgHpLeftPct: 0,
      avgDurationSec: 0,
      avgEnemyHpDealtPct: 0,
      avgEnemiesDefeated: 0,
    };
  }
  if (target.enemies.length === 0) {
    return {
      winRatePct: 100,
      avgSurviving: party.length,
      avgHpLeftPct: 100,
      avgDurationSec: 0,
      avgEnemyHpDealtPct: 100,
      avgEnemiesDefeated: 0,
    };
  }

  const eliteTier = state.elite?.highestTierCleared ?? 0;
  const shinyDexMult = getShinyDexBonus(state).statMult;
  const weather = state.weatherByRegion[target.regionId] ?? 'clear';
  const raidPowerMult = target.isRaid ? 1 + (state.upgrades.raid_power ?? 0) * 0.06 : 1.0;
  const raidTierIdx = Math.max(0, Math.min(5, target.raidTier ?? 0));
  const raidTierDmgMult =
    target.kind === 'raid_legendary' ? RAID_TIER_CONFIG[raidTierIdx].dmgMult : 1.0;
  const hasBossRage =
    target.kind === 'raid_legendary' || target.kind === 'raid_mega' || target.kind === 'elite';
  const rageGainPerHit = raidTierIdx >= 3 ? 26 : 22;

  const regionDmgMult =
    target.kind === 'gym' ? (REGION_DIFFICULTY_SCALE[target.regionId]?.dmgMult ?? 1) : 1;
  const enemyDmgScale =
    (target.kind === 'elite'
      ? COMBAT_DIFFICULTY.eliteEnemyDmg
      : target.isRaid
        ? COMBAT_DIFFICULTY.raidEnemyDmg
        : target.id.includes('_league')
          ? COMBAT_DIFFICULTY.leagueEnemyDmg
          : COMBAT_DIFFICULTY.gymEnemyDmg) *
    raidTierDmgMult *
    regionDmgMult;

  const partyStats = party.map((p) => computePokemonStats(p, eliteTier, shinyDexMult));
  const partyAbilities = party.map(
    (p, idx) => getPokemonAbility(p.speciesId, partyStats[idx].types, p.megaId, p.formId).id
  );
  const enemyAbilities = target.enemies.map(
    (e) => getPokemonAbility(e.speciesId, e.types, e.megaId, e.formId).id
  );
  const partyMaxHp = partyStats.map((s) => s.maxHp);
  const totalPartyMaxHp = partyMaxHp.reduce((s, v) => s + v, 0);

  const partyKey = party
    .map(
      (p) =>
        `${p.uid}:${p.speciesId}:${p.level}:${p.megaId ?? ''}:${p.formId ?? ''}:${p.gemRank ?? 0}:${(p.tastePoints ?? []).join(',')}:${p.heldItem ?? ''}:${p.stars}:${p.supremeRank ?? 0}`
    )
    .join('|');
  const baseKey = `${target.id}::t${raidTierIdx}::${weather}::${eliteTier}::${state.upgrades.raid_power ?? 0}::${partyKey}`;

  const totalEnemyMaxHp = target.enemies.reduce((s, e) => s + e.maxHp, 0);
  let wins = 0;
  let totalSurviving = 0;
  let totalHpPct = 0;
  let totalDurationMs = 0;
  let totalEnemyHpDealtPct = 0;
  let totalEnemiesDefeated = 0;

  for (let runIdx = 0; runIdx < safeRuns; runIdx += 1) {
    const rng = mulberry32(hashSeed(`${baseKey}::${runIdx}`));
    const enemyHp = target.enemies.map((e) => e.maxHp);
    let enemyIndex = 0;

    const partyHp = [...partyMaxHp];
    let activeSlot = 0;
    let elapsedMs = 0;
    let nextPlayerAttackMs = 420;
    let nextEnemyAttackMs = 880;
    let bossRage = 0;
    let won = false;

    let guard = 0;
    while (guard < 1200) {
      guard += 1;
      const step = Math.max(0, Math.min(nextPlayerAttackMs, nextEnemyAttackMs));
      elapsedMs += step;
      nextPlayerAttackMs -= step;
      nextEnemyAttackMs -= step;

      if (elapsedMs > target.timeLimitMs) {
        elapsedMs = target.timeLimitMs;
        break;
      }

      if ((partyHp[activeSlot] ?? 0) <= 0) {
        const nextAlive = partyHp.findIndex((hp) => hp > 0);
        if (nextAlive < 0) break;
        activeSlot = nextAlive;
      }

      const activeEnemy = target.enemies[enemyIndex];
      if (!activeEnemy) {
        won = true;
        break;
      }

      // Player attack turn
      if (nextPlayerAttackMs <= 0 && enemyHp[enemyIndex] > 0) {
        const activeMon = party[activeSlot];
        const pStats = partyStats[activeSlot];
        const aliveAllies = partyHp.filter((hp) => hp > 0).length;
        const teamAssistMult = target.isRaid
          ? 1 + Math.max(0, aliveAllies - 1) * COMBAT_DIFFICULTY.raidAllyAssistPct
          : 1.0;

        const hit = calculateDamage(
          {
            speciesId: activeMon.speciesId,
            types: pStats.types,
            attack: pStats.attack,
            spAttack: pStats.spAttack,
            level: activeMon.level,
            abilityId: partyAbilities[activeSlot],
          },
          {
            level: activeEnemy.level,
            types: activeEnemy.types,
            defense: activeEnemy.defense,
            spDefense: activeEnemy.spDefense,
            megaId: activeEnemy.megaId,
            abilityId: enemyAbilities[enemyIndex],
          },
          weather,
          raidPowerMult * teamAssistMult,
          rng
        );
        const finalDmg = hit.damage;
        enemyHp[enemyIndex] = Math.max(0, enemyHp[enemyIndex] - finalDmg);

        const maxHpCur = partyMaxHp[activeSlot];
        if (hit.drainPct > 0) {
          const heal = Math.max(2, Math.round(finalDmg * hit.drainPct));
          partyHp[activeSlot] = Math.min(maxHpCur, partyHp[activeSlot] + heal);
        }

        nextPlayerAttackMs = Math.max(380, 760 - Math.min(260, pStats.speed * 0.7));

        if (enemyHp[enemyIndex] <= 0) {
          if (enemyIndex + 1 < target.enemies.length) {
            enemyIndex += 1;
            bossRage = 0;
            nextEnemyAttackMs = 750;
            continue;
          }
          won = true;
          break;
        }
      }

      // Enemy attack turn
      if (nextEnemyAttackMs <= 0 && enemyHp[enemyIndex] > 0) {
        const activeMon = party[activeSlot];
        const pStats = partyStats[activeSlot];
        let rageMult = 1.0;
        if (hasBossRage) {
          bossRage += rageGainPerHit;
          if (bossRage >= 100) {
            bossRage = 0;
            rageMult = 1.95;
          }
        }
        const hit = calculateDamage(
          {
            speciesId: activeEnemy.speciesId,
            types: activeEnemy.types,
            attack: activeEnemy.attack,
            spAttack: activeEnemy.spAttack,
            level: activeEnemy.level,
            abilityId: enemyAbilities[enemyIndex],
          },
          {
            level: activeMon.level,
            types: pStats.types,
            defense: pStats.defense,
            spDefense: pStats.spDefense,
            megaId: activeMon.megaId,
            abilityId: partyAbilities[activeSlot],
          },
          weather,
          enemyDmgScale * rageMult,
          rng
        );

        const curHp = partyHp[activeSlot];
        const nextHp = Math.max(0, curHp - hit.damage);
        partyHp[activeSlot] = nextHp;
        nextEnemyAttackMs = Math.max(
          440,
          COMBAT_DIFFICULTY.enemyBaseCdMs - Math.min(220, activeEnemy.speed * 0.6)
        );

        if (partyHp[activeSlot] <= 0) {
          const nextAlive = partyHp.findIndex((hp) => hp > 0);
          if (nextAlive >= 0) {
            activeSlot = nextAlive;
          } else {
            break;
          }
        }
      }

      if (elapsedMs >= target.timeLimitMs) break;
    }

    if (won) wins += 1;
    totalSurviving += partyHp.filter((hp) => hp > 0).length;
    totalHpPct += totalPartyMaxHp > 0 ? partyHp.reduce((s, hp) => s + Math.max(0, hp), 0) / totalPartyMaxHp : 0;
    totalDurationMs += elapsedMs;
    const remEnemyHp = enemyHp.reduce((s, hp) => s + Math.max(0, hp), 0);
    totalEnemyHpDealtPct +=
      totalEnemyMaxHp > 0 ? Math.max(0, totalEnemyMaxHp - remEnemyHp) / totalEnemyMaxHp : 1;
    totalEnemiesDefeated += enemyHp.filter((hp) => hp <= 0).length;
  }

  return {
    winRatePct: Math.round((wins / safeRuns) * 100),
    avgSurviving: Math.round((totalSurviving / safeRuns) * 10) / 10,
    avgHpLeftPct: Math.round((totalHpPct / safeRuns) * 100),
    avgDurationSec: Math.round((totalDurationMs / safeRuns / 1000) * 10) / 10,
    avgEnemyHpDealtPct: Math.round((totalEnemyHpDealtPct / safeRuns) * 1000) / 10,
    avgEnemiesDefeated: Math.round((totalEnemiesDefeated / safeRuns) * 100) / 100,
  };
}

export function findOptimalPartyForTarget(
  state: GameState,
  target: AdvisorTarget,
  options?: { baselinePartyUids?: string[] }
): OptimalPartyReport {
  const eliteTier = state.elite?.highestTierCleared ?? 0;
  const shinyDexMult = getShinyDexBonus(state).statMult;
  const levelCap = getCurrentLevelCap(state);

  const currentParty = getActivePartyMons(state);
  const currentSim = simulateMatchupWinRate(state, currentParty, target, DEFAULT_SIM_RUNS);
  const regionLockActive = Boolean(
    state.hardcoreRegionLock && !state.clearedRegions.includes('kalos')
  );
  const daycareSet = getDaycareExcludedSet(state);
  const pinnedUids = (state.pinnedPartyUids ?? []).filter(
    (id) => state.partyUids.includes(id) && !daycareSet.has(id)
  );
  const pinnedSet = new Set(pinnedUids);

  const fullByUid = new Map(state.collection.map((p) => [p.uid, p]));
  const baselineParty: OwnedPokemon[] = (options?.baselinePartyUids ?? [])
    .map((id) => fullByUid.get(id))
    .filter((m): m is OwnedPokemon => Boolean(m))
    .slice(0, MAX_PARTY_SIZE);

  const eligibleCollection = state.collection.filter(
    (p) =>
      !daycareSet.has(p.uid) &&
      (!regionLockActive || pinnedSet.has(p.uid) || isSpeciesAllowedByRegionLock(state, p.speciesId))
  );
  const byUid = new Map(eligibleCollection.map((p) => [p.uid, p]));

  const scored = eligibleCollection
    .map((p) => ({
      p,
      score: scorePokemonAgainstTarget(p, target.enemies, eliteTier, shinyDexMult),
      power: computePokemonStats(p, eliteTier, shinyDexMult).power,
    }))
    .sort((a, b) => b.score - a.score);

  const isBetterSim = (a: SimulationResult, b: SimulationResult): boolean => {
    if (a.winRatePct !== b.winRatePct) return a.winRatePct > b.winRatePct;
    if (a.winRatePct > 0) {
      if (a.avgSurviving !== b.avgSurviving) return a.avgSurviving > b.avgSurviving;
      if (a.avgHpLeftPct !== b.avgHpLeftPct) return a.avgHpLeftPct > b.avgHpLeftPct;
      return a.avgDurationSec < b.avgDurationSec;
    }
    // When both teams have 0% win rate, prefer dealing MORE damage, killing MORE enemies, and surviving LONGER
    const aDealt = a.avgEnemyHpDealtPct ?? 0;
    const bDealt = b.avgEnemyHpDealtPct ?? 0;
    if (aDealt !== bDealt) return aDealt > bDealt;
    const aDef = a.avgEnemiesDefeated ?? 0;
    const bDef = b.avgEnemiesDefeated ?? 0;
    if (aDef !== bDef) return aDef > bDef;
    return a.avgDurationSec > b.avgDurationSec;
  };

  const isPartyLegal = (party: OwnedPokemon[]): boolean => {
    if (party.length === 0 || party.length > MAX_PARTY_SIZE) return false;
    let megaCnt = 0;
    let legCnt = 0;
    for (const m of party) {
      if (daycareSet.has(m.uid)) return false;
      if (regionLockActive && !pinnedSet.has(m.uid) && !isSpeciesAllowedByRegionLock(state, m.speciesId)) {
        return false;
      }
      if (m.megaId) megaCnt += 1;
      if (isLegendaryOrMythical(m)) legCnt += 1;
    }
    return megaCnt <= 1 && legCnt <= 1;
  };

  const buildPartyFromList = (list: OwnedPokemon[]): OwnedPokemon[] => {
    const out: OwnedPokemon[] = [];
    const outSet = new Set<string>();
    let hasMega = false;
    let legCnt = 0;

    for (const uid of pinnedUids) {
      if (out.length >= MAX_PARTY_SIZE) break;
      if (outSet.has(uid)) continue;
      const mon = byUid.get(uid);
      if (!mon) continue;
      if (mon.megaId && hasMega) continue;
      if (isLegendaryOrMythical(mon) && legCnt >= 1) continue;
      if (mon.megaId) hasMega = true;
      if (isLegendaryOrMythical(mon)) legCnt += 1;
      out.push(mon);
      outSet.add(uid);
    }

    for (const mon of list) {
      if (out.length >= MAX_PARTY_SIZE) break;
      if (outSet.has(mon.uid) || pinnedSet.has(mon.uid)) continue;
      if (mon.megaId && hasMega) continue;
      if (isLegendaryOrMythical(mon) && legCnt >= 1) continue;
      if (mon.megaId) hasMega = true;
      if (isLegendaryOrMythical(mon)) legCnt += 1;
      out.push(mon);
      outSet.add(mon.uid);
    }
    return out;
  };

  const isBossTarget = target.isRaid || target.kind === 'elite';
  const currentPartyLegal = isPartyLegal(currentParty);
  const baselinePartyLegal = baselineParty.length > 0 && isPartyLegal(baselineParty);
  const baselineSameAsCurrent =
    baselineParty.length === currentParty.length &&
    baselineParty.every((m, i) => currentParty[i]?.uid === m.uid);
  const baselineSim = baselinePartyLegal
    ? baselineSameAsCurrent
      ? currentSim
      : simulateMatchupWinRate(state, baselineParty, target, DEFAULT_SIM_RUNS)
    : null;

  const byPower = [...scored].sort((a, b) => b.power - a.power);
  const byLevelPower = [...scored].sort((a, b) =>
    b.p.level !== a.p.level ? b.p.level - a.p.level : b.power - a.power
  );

  const seedHeuristic = buildPartyFromList(scored.map((s) => s.p));
  const seedPower = buildPartyFromList(byPower.map((s) => s.p));
  const seedLevelPower = buildPartyFromList(byLevelPower.map((s) => s.p));
  const seeds: Array<{ party: OwnedPokemon[]; sim: SimulationResult }> = [];
  if (currentPartyLegal) seeds.push({ party: currentParty, sim: currentSim });
  if (baselinePartyLegal && baselineSim && !baselineSameAsCurrent) {
    seeds.push({ party: baselineParty, sim: baselineSim });
  }
  if (seedHeuristic.length > 0) {
    seeds.push({
      party: seedHeuristic,
      sim: simulateMatchupWinRate(state, seedHeuristic, target, DEFAULT_SIM_RUNS),
    });
  }
  if (seedPower.length > 0) {
    seeds.push({
      party: seedPower,
      sim: simulateMatchupWinRate(state, seedPower, target, DEFAULT_SIM_RUNS),
    });
  }
  if (seedLevelPower.length > 0) {
    seeds.push({
      party: seedLevelPower,
      sim: simulateMatchupWinRate(state, seedLevelPower, target, DEFAULT_SIM_RUNS),
    });
  }

  let bestEntry =
    seeds[0] ?? {
      party: seedHeuristic,
      sim: simulateMatchupWinRate(state, seedHeuristic, target, DEFAULT_SIM_RUNS),
    };
  for (let i = 1; i < seeds.length; i += 1) {
    if (isBetterSim(seeds[i].sim, bestEntry.sim)) {
      bestEntry = seeds[i];
    }
  }

  // Build deduplicated candidate pool: top 12 score + top 10 power + top 8 level + current/baseline eligible
  const poolSeen = new Set<string>();
  const topPool: OwnedPokemon[] = [];
  const pushPool = (mon: OwnedPokemon | undefined) => {
    if (!mon || poolSeen.has(mon.uid) || !byUid.has(mon.uid)) return;
    poolSeen.add(mon.uid);
    topPool.push(mon);
  };
  for (const s of scored.slice(0, 12)) pushPool(s.p);
  for (const s of byPower.slice(0, 10)) pushPool(s.p);
  for (const s of byLevelPower.slice(0, 8)) pushPool(s.p);
  for (const m of currentParty) pushPool(m);
  for (const m of baselineParty) pushPool(m);

  // 2-pass greedy single-slot swap hill-climbing
  let bestParty = [...bestEntry.party];
  let bestSim = bestEntry.sim;
  if (bestParty.length > 0 && topPool.length > 0) {
    for (let pass = 0; pass < 2; pass += 1) {
      if (bestSim.winRatePct === 100 && bestSim.avgSurviving >= bestParty.length) break;
      let passImproved = false;
      for (let slot = 0; slot < bestParty.length; slot += 1) {
        if (pinnedSet.has(bestParty[slot].uid)) continue;
        let improvedParty: OwnedPokemon[] | null = null;
        let improvedSim: SimulationResult | null = null;
        for (const cand of topPool) {
          if (bestParty.some((m) => m.uid === cand.uid)) continue;
          const trial = bestParty.slice();
          trial[slot] = cand;
          if (!isPartyLegal(trial)) continue;
          const trialSim = simulateMatchupWinRate(state, trial, target, DEFAULT_SIM_RUNS);
          const refSim = improvedSim ?? bestSim;
          if (isBetterSim(trialSim, refSim)) {
            improvedParty = trial;
            improvedSim = trialSim;
          }
        }
        if (improvedParty && improvedSim) {
          bestParty = improvedParty;
          bestSim = improvedSim;
          passImproved = true;
        }
      }
      if (!passImproved) break;
    }
  }

  // Lead-slot (slot 0) optimization pass (preserves exact member set including pinned mons)
  if (bestParty.length > 1) {
    let leadBestParty = bestParty;
    let leadBestSim = bestSim;
    for (let idx = 1; idx < bestParty.length; idx += 1) {
      const trial = bestParty.slice();
      const tmp = trial[0];
      trial[0] = trial[idx];
      trial[idx] = tmp;
      const trialSim = simulateMatchupWinRate(state, trial, target, DEFAULT_SIM_RUNS);
      if (isBetterSim(trialSim, leadBestSim)) {
        leadBestParty = trial;
        leadBestSim = trialSim;
      }
    }
    bestParty = leadBestParty;
    bestSim = leadBestSim;
  }

  // Strict No-Regression Guarantee against both legal currentParty and legal baselineParty
  if (baselinePartyLegal && baselineSim && isBetterSim(baselineSim, bestSim)) {
    bestParty = baselineParty;
    bestSim = baselineSim;
  }
  if (currentPartyLegal && isBetterSim(currentSim, bestSim)) {
    bestParty = currentParty;
    bestSim = currentSim;
  }

  const optimalParty = bestParty;
  const optimalPartyUids = optimalParty.map((p) => p.uid);
  const optimalSim = bestSim;

  const sameOrder =
    currentParty.length === optimalParty.length &&
    optimalPartyUids.every((uid, i) => currentParty[i]?.uid === uid);
  const isAlreadyOptimal = sameOrder || (currentPartyLegal && !isBetterSim(optimalSim, currentSim));

  const diagnoses: string[] = [];

  if (target.primalAbility === 'desolate_land') {
    diagnoses.push('🌋 原始固拉多「终结之地」蒸发水招（水系伤害归零）！请改用地面系主力！');
  } else if (target.primalAbility === 'primordial_sea') {
    diagnoses.push('🌊 原始盖欧卡「始源之海」熄灭火招（火系伤害归零）！请改用草/电系主力！');
  } else if (target.primalAbility === 'delta_stream') {
    diagnoses.push('🌪 超级烈空坐「德尔塔气流」消除飞行弱点！优先龙/妖精/冰系！');
  }

  if (isBossTarget) {
    const bossPartyCheck = validateBossParty(state);
    if (!bossPartyCheck.ok && bossPartyCheck.reason) {
      diagnoses.push(`⚠️ ${bossPartyCheck.reason}`);
    }
  }

  if (optimalSim.winRatePct > currentSim.winRatePct) {
    diagnoses.push(
      `切换推荐克制阵容可将模拟胜率从 ${currentSim.winRatePct}% 提升至 ${optimalSim.winRatePct}%`
    );
  }

  if (currentParty.length > 0) {
    const avgLv = currentParty.reduce((s, p) => s + p.level, 0) / currentParty.length;
    if (avgLv < levelCap - 2) {
      diagnoses.push(
        `队伍均级 Lv.${Math.round(avgLv)} 低于当前上限 Lv.${levelCap}，先升满等级可显著提胜率`
      );
    }
  }

  const unequippedTotal = Object.values(state.heldItems ?? {}).reduce(
    (sum, cnt) => sum + Math.max(0, cnt ?? 0),
    0
  );
  if (unequippedTotal > 0 && currentParty.some((p) => !p.heldItem)) {
    diagnoses.push('背包还有未装备的携带道具，点击「一键配装」可立即强化主力');
  }

  const partyHasMega = currentParty.some((p) => Boolean(p.megaId));
  if (!partyHasMega && (state.ownedMegaStones ?? []).length > 0) {
    const partySpecies = new Set(currentParty.map((p) => p.speciesId));
    const usableMega = state.ownedMegaStones.find((mid) => {
      const def = MEGA_FORMS[mid];
      return def && partySpecies.has(def.baseSpeciesId);
    });
    if (usableMega && MEGA_FORMS[usableMega]) {
      diagnoses.push(
        `队伍中有宝可梦可装备已拥有的 ${MEGA_FORMS[usableMega].stoneName} 进行 Mega 进化`
      );
    }
  }

  if (pinnedUids.length > 0 && optimalSim.winRatePct < 80) {
    diagnoses.push(
      `📌 当前锁定了 ${pinnedUids.length} 个固定出战位，取消锁定可让优化器换上更强克制宠`
    );
  }

  if (optimalSim.winRatePct < 60) {
    diagnoses.push('建议去「我该练什么」提升克制主力或抓取克制野生宠');
  }

  if (diagnoses.length === 0) {
    diagnoses.push('当前阵容属性克制与配置均已达标，可直接发起挑战');
  }

  return {
    target,
    currentSim,
    optimalPartyUids,
    optimalSim,
    isAlreadyOptimal,
    diagnoses: diagnoses.slice(0, 4),
  };
}

export function buildTrainingRecommendations(
  state: GameState,
  target: AdvisorTarget,
  options?: { referencePartyUids?: string[] }
): { trainTop: TrainRecommendation[]; catchTop: CatchRecommendation[] } {
  const levelCap = getCurrentLevelCap(state);
  const fullByUid = new Map(state.collection.map((p) => [p.uid, p]));
  const refParty: OwnedPokemon[] = options?.referencePartyUids?.length
    ? options.referencePartyUids
        .map((uid) => fullByUid.get(uid))
        .filter((m): m is OwnedPokemon => Boolean(m))
        .slice(0, MAX_PARTY_SIZE)
    : [];
  const baseParty = refParty.length > 0 ? refParty : getActivePartyMons(state);
  const basePartyUids = new Set(baseParty.map((p) => p.uid));
  const eliteTier = state.elite?.highestTierCleared ?? 0;
  const shinyDexMult = getShinyDexBonus(state).statMult;
  const regionLockActive = Boolean(
    state.hardcoreRegionLock && !state.clearedRegions.includes('kalos')
  );

  const baseSim = simulateMatchupWinRate(state, baseParty, target, DEFAULT_SIM_RUNS);
  const baseDealtPct = baseSim.avgEnemyHpDealtPct ?? 0;
  const daycareSet = getDaycareExcludedSet(state);
  const pinnedSet = new Set(
    (state.pinnedPartyUids ?? []).filter(
      (id) => state.partyUids.includes(id) && !daycareSet.has(id)
    )
  );

  const isEligibleMon = (p: OwnedPokemon): boolean =>
    !daycareSet.has(p.uid) &&
    (!regionLockActive || pinnedSet.has(p.uid) || isSpeciesAllowedByRegionLock(state, p.speciesId));

  const simulateReplacingWith = (projectedMon: OwnedPokemon): SimulationResult | null => {
    let testParty: OwnedPokemon[];
    if (basePartyUids.has(projectedMon.uid)) {
      testParty = baseParty.map((m) => (m.uid === projectedMon.uid ? projectedMon : m));
    } else {
      testParty = [...baseParty];
      const existingMegaIdx = projectedMon.megaId
        ? testParty.findIndex((m) => Boolean(m.megaId))
        : -1;
      const existingLegIdx = isLegendaryOrMythical(projectedMon)
        ? testParty.findIndex((m) => isLegendaryOrMythical(m))
        : -1;

      if (
        (existingMegaIdx >= 0 && pinnedSet.has(testParty[existingMegaIdx].uid)) ||
        (existingLegIdx >= 0 && pinnedSet.has(testParty[existingLegIdx].uid))
      ) {
        return null;
      }

      if (existingMegaIdx >= 0 && existingLegIdx >= 0 && existingMegaIdx !== existingLegIdx) {
        const [hi, lo] =
          existingMegaIdx > existingLegIdx
            ? [existingMegaIdx, existingLegIdx]
            : [existingLegIdx, existingMegaIdx];
        testParty.splice(hi, 1);
        testParty.splice(lo, 1);
        testParty.push(projectedMon);
      } else if (existingMegaIdx >= 0) {
        testParty[existingMegaIdx] = projectedMon;
      } else if (existingLegIdx >= 0) {
        testParty[existingLegIdx] = projectedMon;
      } else if (testParty.length < MAX_PARTY_SIZE) {
        testParty.push(projectedMon);
      } else {
        let replaceIdx = -1;
        let lowestScore = Infinity;
        for (let i = 0; i < testParty.length; i += 1) {
          if (pinnedSet.has(testParty[i].uid)) continue;
          const s = scorePokemonAgainstTarget(testParty[i], target.enemies, eliteTier, shinyDexMult);
          if (s < lowestScore) {
            lowestScore = s;
            replaceIdx = i;
          }
        }
        if (replaceIdx >= 0) {
          testParty[replaceIdx] = projectedMon;
        }
      }
    }
    return simulateMatchupWinRate(state, testParty, target, DEFAULT_SIM_RUNS);
  };

  type ScoredTrainRec = TrainRecommendation & { damageGain: number };
  const bestByUid = new Map<string, ScoredTrainRec>();
  const recordRec = (rec: ScoredTrainRec) => {
    const prev = bestByUid.get(rec.uid);
    if (!prev) {
      bestByUid.set(rec.uid, rec);
      return;
    }
    if (rec.winRateGain !== prev.winRateGain) {
      if (rec.winRateGain > prev.winRateGain) bestByUid.set(rec.uid, rec);
      return;
    }
    if (rec.damageGain !== prev.damageGain) {
      if (rec.damageGain > prev.damageGain) bestByUid.set(rec.uid, rec);
      return;
    }
    if (rec.actionKind === 'level' && prev.actionKind === 'gem_rank') {
      bestByUid.set(rec.uid, rec);
    }
  };

  // Path A: Leveling candidates (< levelCap) ranked by projected combat score
  const levelCandidates = state.collection
    .filter((p) => p.level < levelCap && isEligibleMon(p))
    .map((p) => {
      const projectedSpeciesId = projectSpeciesAtLevel(p.speciesId, levelCap);
      const projMon: OwnedPokemon = {
        ...p,
        level: levelCap,
        speciesId: projectedSpeciesId,
      };
      const projTypes: PokemonType[] =
        p.megaId && MEGA_FORMS[p.megaId]
          ? MEGA_FORMS[p.megaId].types
          : p.formId && SPECIAL_FORMS[p.formId]
            ? SPECIAL_FORMS[p.formId].types
            : (POKEDEX[projectedSpeciesId]?.types ?? POKEDEX[p.speciesId]?.types ?? ['normal']);
      const bestEffMult = bestEffAgainstEnemies(projTypes, target.enemies);
      const projScore = scorePokemonAgainstTarget(projMon, target.enemies, eliteTier, shinyDexMult);
      return { p, projMon, projectedSpeciesId, bestEffMult, projScore };
    })
    .sort((a, b) => b.projScore - a.projScore);

  for (const cand of levelCandidates.slice(0, 10)) {
    const projSim = simulateReplacingWith(cand.projMon);
    if (!projSim) continue;
    const winRateGain = projSim.winRatePct - baseSim.winRatePct;
    const damageGain = (projSim.avgEnemyHpDealtPct ?? 0) - baseDealtPct;
    const evolved = cand.projectedSpeciesId !== cand.p.speciesId;
    const evolvedName = POKEDEX[cand.projectedSpeciesId]?.name ?? `#${cand.projectedSpeciesId}`;
    const effText = formatEffTag(cand.bestEffMult);
    const locationTag = basePartyUids.has(cand.p.uid) ? '在队' : '箱中';
    const curRank = Math.max(0, Math.min(5, Math.floor(cand.p.gemRank ?? 0)));
    const reason = evolved
      ? `升至Lv.${levelCap}进化为${evolvedName} · ${effText}（${locationTag}）`
      : `升至Lv.${levelCap} · ${effText}（${locationTag}）`;

    recordRec({
      uid: cand.p.uid,
      speciesId: cand.p.speciesId,
      currentLevel: cand.p.level,
      targetLevel: levelCap,
      projectedSpeciesId: cand.projectedSpeciesId,
      bestEffMult: cand.bestEffMult,
      currentWinRatePct: baseSim.winRatePct,
      projectedWinRatePct: projSim.winRatePct,
      winRateGain,
      damageGain,
      reason,
      actionKind: 'level',
      currentGemRank: curRank,
      targetGemRank: curRank,
    });
  }

  // Path B: Gem Rank upgrade candidates (gemRank < 5), prioritizing maxed-level & active-party mons
  const rankCandidates = state.collection
    .filter((p) => Math.max(0, Math.min(5, Math.floor(p.gemRank ?? 0))) < 5 && isEligibleMon(p))
    .map((p) => {
      const curRank = Math.max(0, Math.min(5, Math.floor(p.gemRank ?? 0)));
      const targetGemRank = Math.min(5, curRank + (curRank <= 2 ? 2 : 1));
      const baseTypes: PokemonType[] =
        p.megaId && MEGA_FORMS[p.megaId]
          ? MEGA_FORMS[p.megaId].types
          : p.formId && SPECIAL_FORMS[p.formId]
            ? SPECIAL_FORMS[p.formId].types
            : (POKEDEX[p.speciesId]?.types ?? ['normal']);
      const bestEffMult = bestEffAgainstEnemies(baseTypes, target.enemies);
      const rawScore = scorePokemonAgainstTarget(p, target.enemies, eliteTier, shinyDexMult);
      const priorityScore =
        rawScore * (p.level >= levelCap ? 1.25 : 1.0) * (basePartyUids.has(p.uid) ? 1.15 : 1.0);
      return { p, curRank, targetGemRank, bestEffMult, priorityScore };
    })
    .sort((a, b) => b.priorityScore - a.priorityScore);

  for (const cand of rankCandidates.slice(0, 8)) {
    const projectedMon: OwnedPokemon = {
      ...cand.p,
      gemRank: cand.targetGemRank,
    };
    const projSim = simulateReplacingWith(projectedMon);
    if (!projSim) continue;
    const winRateGain = projSim.winRatePct - baseSim.winRatePct;
    const damageGain = (projSim.avgEnemyHpDealtPct ?? 0) - baseDealtPct;
    const effText = formatEffTag(cand.bestEffMult);
    const locationTag = basePartyUids.has(cand.p.uid) ? '在队' : '箱中';
    const statPctGain = Math.round(
      (Math.pow(1.15, cand.targetGemRank) / Math.pow(1.15, cand.curRank) - 1) * 100
    );
    const reason = `宝石升阶 R${cand.curRank}→R${cand.targetGemRank}（全属性+${statPctGain}%） · ${effText}（${locationTag}）`;

    recordRec({
      uid: cand.p.uid,
      speciesId: cand.p.speciesId,
      currentLevel: cand.p.level,
      targetLevel: cand.p.level,
      projectedSpeciesId: cand.p.speciesId,
      bestEffMult: cand.bestEffMult,
      currentWinRatePct: baseSim.winRatePct,
      projectedWinRatePct: projSim.winRatePct,
      winRateGain,
      damageGain,
      reason,
      actionKind: 'gem_rank',
      currentGemRank: cand.curRank,
      targetGemRank: cand.targetGemRank,
    });
  }

  const trainScored = Array.from(bestByUid.values());
  trainScored.sort((a, b) => {
    if (a.winRateGain !== b.winRateGain) return b.winRateGain - a.winRateGain;
    if (a.projectedWinRatePct !== b.projectedWinRatePct) {
      return b.projectedWinRatePct - a.projectedWinRatePct;
    }
    if (a.damageGain !== b.damageGain) return b.damageGain - a.damageGain;
    if (a.bestEffMult !== b.bestEffMult) return b.bestEffMult - a.bestEffMult;
    const bstA = POKEDEX[a.projectedSpeciesId]?.bst ?? 0;
    const bstB = POKEDEX[b.projectedSpeciesId]?.bst ?? 0;
    return bstB - bstA;
  });

  // Wild catch recommendations from all unlocked routes
  const ownedSpecies = new Set(state.collection.map((p) => p.speciesId));
  const catchMap = new Map<
    number,
    {
      speciesId: number;
      routeId: string;
      routeName: string;
      regionName: string;
      bestEffMult: number;
      bst: number;
      unowned: boolean;
      routePriority: number;
    }
  >();

  for (const reg of REGIONS) {
    if (!isRegionUnlocked(state, reg.id)) continue;
    const badges = getRegionBadges(state, reg.id);
    const weather = state.weatherByRegion[reg.id] ?? 'clear';

    for (const route of reg.routes) {
      if (badges < route.requiredBadges) continue;
      const pool: Array<{ sid: number; prio: number }> = [
        ...route.spawns.map((sid) => ({ sid, prio: 3 })),
        ...(route.weatherSpawns?.[weather] ?? []).map((sid) => ({ sid, prio: 2 })),
        ...route.rareSpawns.map((sid) => ({ sid, prio: 1 })),
      ];

      for (const entry of pool) {
        const sp = POKEDEX[entry.sid];
        if (!sp) continue;
        const bestEffMult = bestEffAgainstEnemies(sp.types, target.enemies);
        if (bestEffMult < 2) continue;

        const prev = catchMap.get(entry.sid);
        if (!prev || entry.prio > prev.routePriority) {
          catchMap.set(entry.sid, {
            speciesId: entry.sid,
            routeId: route.id,
            routeName: route.name,
            regionName: reg.name,
            bestEffMult,
            bst: sp.bst,
            unowned: !ownedSpecies.has(entry.sid),
            routePriority: entry.prio,
          });
        }
      }
    }
  }

  const catchCandidates = Array.from(catchMap.values());
  catchCandidates.sort((a, b) => {
    if (a.unowned !== b.unowned) return a.unowned ? -1 : 1;
    if (a.bestEffMult !== b.bestEffMult) return b.bestEffMult - a.bestEffMult;
    return b.bst - a.bst;
  });

  const catchTop: CatchRecommendation[] = catchCandidates.slice(0, 2).map((c) => ({
    speciesId: c.speciesId,
    routeId: c.routeId,
    routeName: c.routeName,
    regionName: c.regionName,
    bestEffMult: c.bestEffMult,
    reason: `${c.unowned ? '未收录' : '可融合'} · ${formatEffTag(c.bestEffMult)} · 种族值${c.bst}`,
  }));

  return {
    trainTop: trainScored.slice(0, 3),
    catchTop,
  };
}

export function buildTrainedTeamPlans(
  state: GameState,
  target: AdvisorTarget,
  mode: 'cap' | 'boss' = 'cap'
): TrainedTeamPlan[] {
  if (state.collection.length === 0) return [];

  const eliteTier = state.elite?.highestTierCleared ?? 0;
  const shinyDexMult = getShinyDexBonus(state).statMult;
  const levelCap = getCurrentLevelCap(state);
  const currentPartyUidSet = new Set(state.partyUids);
  const daycareSet = getDaycareExcludedSet(state);
  const pinnedUids = (state.pinnedPartyUids ?? []).filter(
    (id) => state.partyUids.includes(id) && !daycareSet.has(id)
  );
  const pinnedSet = new Set(pinnedUids);

  const targetLevelFor = (mon: OwnedPokemon): number => {
    if (mode === 'boss') {
      return Math.max(mon.level, Math.min(250, target.bossLevel));
    }
    return Math.max(mon.level, levelCap);
  };

  interface ProjectedCandidate {
    mon: OwnedPokemon;
    projMon: OwnedPokemon;
    projectedSpeciesId: number;
    targetLevel: number;
    levelsNeeded: number;
    bestEffMult: number;
    projScore: number;
    inCurrentParty: boolean;
  }

  const regionLockActive = Boolean(
    state.hardcoreRegionLock && !state.clearedRegions.includes('kalos')
  );
  const candidates: ProjectedCandidate[] = state.collection
    .filter(
      (mon) =>
        !daycareSet.has(mon.uid) &&
        (!regionLockActive ||
          pinnedSet.has(mon.uid) ||
          isSpeciesAllowedByRegionLock(state, mon.speciesId))
    )
    .map((mon) => {
    const targetLevel = targetLevelFor(mon);
    const projectedSpeciesId = projectSpeciesAtLevel(mon.speciesId, targetLevel);
    const projMon: OwnedPokemon = {
      ...mon,
      level: targetLevel,
      speciesId: projectedSpeciesId,
    };
    const projTypes: PokemonType[] =
      mon.megaId && MEGA_FORMS[mon.megaId]
        ? MEGA_FORMS[mon.megaId].types
        : mon.formId && SPECIAL_FORMS[mon.formId]
          ? SPECIAL_FORMS[mon.formId].types
          : (POKEDEX[projectedSpeciesId]?.types ?? POKEDEX[mon.speciesId]?.types ?? ['normal']);
    const bestEffMult = bestEffAgainstEnemies(projTypes, target.enemies);
    const projScore = scorePokemonAgainstTarget(projMon, target.enemies, eliteTier, shinyDexMult);
    return {
      mon,
      projMon,
      projectedSpeciesId,
      targetLevel,
      levelsNeeded: Math.max(0, targetLevel - mon.level),
      bestEffMult,
      projScore,
      inCurrentParty: currentPartyUidSet.has(mon.uid),
    };
  });

  const candidateByUid = new Map(candidates.map((c) => [c.mon.uid, c]));
  const pickTeam = (ranked: ProjectedCandidate[]): ProjectedCandidate[] => {
    const picked: ProjectedCandidate[] = [];
    const pickedSet = new Set<string>();
    let hasMega = false;
    let legendaryCount = 0;

    for (const uid of pinnedUids) {
      if (picked.length >= MAX_PARTY_SIZE) break;
      if (pickedSet.has(uid)) continue;
      const pinnedCand = candidateByUid.get(uid);
      if (!pinnedCand) continue;
      if (pinnedCand.mon.megaId && hasMega) continue;
      if (isLegendaryOrMythical(pinnedCand.mon) && legendaryCount >= 1) continue;
      if (pinnedCand.mon.megaId) hasMega = true;
      if (isLegendaryOrMythical(pinnedCand.mon)) legendaryCount += 1;
      picked.push(pinnedCand);
      pickedSet.add(uid);
    }

    for (const item of ranked) {
      if (picked.length >= MAX_PARTY_SIZE) break;
      if (pickedSet.has(item.mon.uid) || pinnedSet.has(item.mon.uid)) continue;
      if (item.mon.megaId && hasMega) continue;
      if (isLegendaryOrMythical(item.mon) && legendaryCount >= 1) continue;
      if (item.mon.megaId) hasMega = true;
      if (isLegendaryOrMythical(item.mon)) legendaryCount += 1;
      picked.push(item);
      pickedSet.add(item.mon.uid);
    }
    return picked;
  };

  const maxRanked = [...candidates].sort((a, b) => b.projScore - a.projScore);
  const maxTeam = pickTeam(maxRanked);

  const fastRanked = [...candidates].sort((a, b) => {
    const scoreA =
      (a.projScore / (1 + a.levelsNeeded * 0.035)) * (a.inCurrentParty ? 1.08 : 1.0);
    const scoreB =
      (b.projScore / (1 + b.levelsNeeded * 0.035)) * (b.inCurrentParty ? 1.08 : 1.0);
    return scoreB - scoreA;
  });
  const fastTeam = pickTeam(fastRanked);

  const anchorUids = new Set(maxTeam.slice(0, 2).map((c) => c.mon.uid));
  const altRanked = [...candidates].sort((a, b) => {
    const scoreA = anchorUids.has(a.mon.uid) ? a.projScore * 0.35 : a.projScore;
    const scoreB = anchorUids.has(b.mon.uid) ? b.projScore * 0.35 : b.projScore;
    return scoreB - scoreA;
  });
  const altTeam = pickTeam(altRanked);

  const specs: Array<{
    id: string;
    title: string;
    subtitle: string;
    team: ProjectedCandidate[];
  }> = [
    {
      id: 'plan_max',
      title: '🏆 极限克制主力队',
      subtitle: '按目标等级下最高克制与战力选出',
      team: maxTeam,
    },
    {
      id: 'plan_fast',
      title: '⚡ 速成低练度队',
      subtitle: '优先复用当前在队/高等级宠，所需升级最少',
      team: fastTeam,
    },
    {
      id: 'plan_alt',
      title: '🔄 备选克制体系队',
      subtitle: '避开主力队前2核，提供另一套可练阵容',
      team: altTeam,
    },
  ];

  const seenTeamKeys = new Set<string>();
  const plans: TrainedTeamPlan[] = [];

  for (const spec of specs) {
    if (spec.team.length === 0) continue;
    const partyUids = spec.team.map((c) => c.mon.uid);
    const dedupKey = [...partyUids].sort().join(',');
    if (seenTeamKeys.has(dedupKey)) continue;
    seenTeamKeys.add(dedupKey);

    const rawMembers = spec.team.map((c) => c.mon);
    const projectedMembers = spec.team.map((c) => c.projMon);
    const beforeSim = simulateMatchupWinRate(state, rawMembers, target, 10);
    const afterSim = simulateMatchupWinRate(state, projectedMembers, target, 10);
    const totalLevelsToTrain = spec.team.reduce((sum, c) => sum + c.levelsNeeded, 0);

    plans.push({
      id: spec.id,
      title: spec.title,
      subtitle: spec.subtitle,
      members: spec.team.map((c) => ({
        uid: c.mon.uid,
        speciesId: c.mon.speciesId,
        projectedSpeciesId: c.projectedSpeciesId,
        currentLevel: c.mon.level,
        targetLevel: c.targetLevel,
        levelsNeeded: c.levelsNeeded,
        bestEffMult: c.bestEffMult,
        inCurrentParty: c.inCurrentParty,
      })),
      partyUids,
      currentWinRatePct: beforeSim.winRatePct,
      trainedWinRatePct: afterSim.winRatePct,
      winRateGain: afterSim.winRatePct - beforeSim.winRatePct,
      totalLevelsToTrain,
      avgSurvivingAfter: afterSim.avgSurviving,
      avgDurationAfterSec: afterSim.avgDurationSec,
    });
  }

  plans.sort((a, b) => {
    if (a.trainedWinRatePct !== b.trainedWinRatePct) {
      return b.trainedWinRatePct - a.trainedWinRatePct;
    }
    return a.totalLevelsToTrain - b.totalLevelsToTrain;
  });

  return plans;
}

export function applyOptimalParty(
  state: GameState,
  partyUids: string[],
  options?: { maxLegendaries?: number }
): GameState {
  const byUid = new Map(state.collection.map((p) => [p.uid, p]));
  const daycareSet = getDaycareExcludedSet(state);
  const pinnedUids = (state.pinnedPartyUids ?? []).filter(
    (id) => state.partyUids.includes(id) && !daycareSet.has(id)
  );
  const seen = new Set<string>();
  const valid: string[] = [];
  let hasMega = false;
  let legendaryCount = 0;
  const maxLegendaries = options?.maxLegendaries ?? 1;

  for (const uid of pinnedUids) {
    if (valid.length >= MAX_PARTY_SIZE) break;
    if (seen.has(uid) || daycareSet.has(uid)) continue;
    const mon = byUid.get(uid);
    if (!mon) continue;
    if (mon.megaId && hasMega) continue;
    if (isLegendaryOrMythical(mon) && legendaryCount >= maxLegendaries) continue;
    if (mon.megaId) hasMega = true;
    if (isLegendaryOrMythical(mon)) legendaryCount += 1;
    seen.add(uid);
    valid.push(uid);
  }

  for (const uid of partyUids) {
    if (valid.length >= MAX_PARTY_SIZE) break;
    if (seen.has(uid) || daycareSet.has(uid)) continue;
    const mon = byUid.get(uid);
    if (!mon) continue;
    if (mon.megaId && hasMega) continue;
    if (isLegendaryOrMythical(mon) && legendaryCount >= maxLegendaries) {
      continue;
    }
    if (mon.megaId) hasMega = true;
    if (isLegendaryOrMythical(mon)) legendaryCount += 1;
    seen.add(uid);
    valid.push(uid);
  }

  if (valid.length === 0) return state;

  const nextBuddyUid =
    state.buddyUid && valid.includes(state.buddyUid) ? state.buddyUid : valid[0];
  const names = valid
    .map((uid) => {
      const m = byUid.get(uid);
      return m ? getDisplayName(m) : uid;
    })
    .join(' / ');

  return {
    ...state,
    partyUids: valid,
    buddyUid: nextBuddyUid,
    logs: appendLog(
      state.logs,
      'system',
      `🧠 已应用战术顾问推荐阵容（${valid.length}只）：${names}`
    ),
  };
}

export function focusTrainPokemon(state: GameState, uid: string): GameState {
  const targetMon = state.collection.find((p) => p.uid === uid);
  if (!targetMon) return state;

  const daycareSet = new Set(state.daycare?.slotUids ?? []);
  if (daycareSet.has(uid)) {
    return {
      ...state,
      logs: appendLog(
        state.logs,
        'system',
        `🥚 【${getDisplayName(targetMon)}】正在培育屋寄养中，请先从培育屋接回再重点培养！`
      ),
    };
  }

  const pinnedSet = new Set(state.pinnedPartyUids ?? []);
  const byUid = new Map(state.collection.map((p) => [p.uid, p]));
  const nextParty = state.partyUids.filter((id) => byUid.has(id)).slice(0, MAX_PARTY_SIZE);

  if (!nextParty.includes(uid)) {
    const anyMegaIdx = targetMon.megaId
      ? nextParty.findIndex((id) => Boolean(byUid.get(id)?.megaId))
      : -1;
    if (anyMegaIdx >= 0 && pinnedSet.has(nextParty[anyMegaIdx])) {
      const pinnedMega = byUid.get(nextParty[anyMegaIdx])!;
      return {
        ...state,
        logs: appendLog(
          state.logs,
          'system',
          `⚠️ 队伍中已锁定 Mega 宝可梦【${getDisplayName(pinnedMega)}】，无法再加入【${getDisplayName(targetMon)}】，请先解锁！`
        ),
      };
    }

    const anyLegIdx = isLegendaryOrMythical(targetMon)
      ? nextParty.findIndex((id) => {
          const m = byUid.get(id);
          return Boolean(m && isLegendaryOrMythical(m));
        })
      : -1;
    if (anyLegIdx >= 0 && pinnedSet.has(nextParty[anyLegIdx])) {
      const pinnedLeg = byUid.get(nextParty[anyLegIdx])!;
      return {
        ...state,
        logs: appendLog(
          state.logs,
          'system',
          `⚠️ 队伍中已锁定传说/幻兽【${getDisplayName(pinnedLeg)}】，无法再加入【${getDisplayName(targetMon)}】，请先解锁！`
        ),
      };
    }

    if (anyMegaIdx >= 0 && anyLegIdx >= 0 && anyMegaIdx !== anyLegIdx) {
      const [hi, lo] = anyMegaIdx > anyLegIdx ? [anyMegaIdx, anyLegIdx] : [anyLegIdx, anyMegaIdx];
      nextParty.splice(hi, 1);
      nextParty.splice(lo, 1);
      nextParty.push(uid);
    } else if (anyMegaIdx >= 0) {
      nextParty[anyMegaIdx] = uid;
    } else if (anyLegIdx >= 0) {
      nextParty[anyLegIdx] = uid;
    } else if (nextParty.length < MAX_PARTY_SIZE) {
      nextParty.push(uid);
    } else {
      let replaceIdx = -1;
      let lowestLv = Infinity;
      for (let i = 0; i < nextParty.length; i += 1) {
        const id = nextParty[i];
        if (id === state.buddyUid || pinnedSet.has(id)) continue;
        const lv = byUid.get(id)?.level ?? 999;
        if (lv < lowestLv) {
          lowestLv = lv;
          replaceIdx = i;
        }
      }
      if (replaceIdx < 0) {
        for (let i = 0; i < nextParty.length; i += 1) {
          const id = nextParty[i];
          if (pinnedSet.has(id)) continue;
          const lv = byUid.get(id)?.level ?? 999;
          if (lv < lowestLv) {
            lowestLv = lv;
            replaceIdx = i;
          }
        }
      }
      if (replaceIdx < 0) {
        return {
          ...state,
          logs: appendLog(
            state.logs,
            'system',
            '⚠️ 出战队伍 6 个位置已全部锁定，请先解锁一个出战位！'
          ),
        };
      }
      nextParty[replaceIdx] = uid;
    }
  }

  return {
    ...state,
    partyUids: nextParty,
    buddyUid: uid,
    logs: appendLog(
      state.logs,
      'system',
      `⭐ 已将【${getDisplayName(targetMon)}】设为重点培养伙伴（出战并享 +30% 经验加成）！`
    ),
  };
}

export function autoEquipBestHeldItems(state: GameState): GameState {
  const activeParty = getActivePartyMons(state);
  if (activeParty.length === 0) return state;

  const partyUidSet = new Set(activeParty.map((p) => p.uid));
  const pool: Partial<Record<HeldItemId, number>> = { ...(state.heldItems ?? {}) };

  // Reclaim currently equipped items from active party only (never steal from PC box)
  for (const mon of activeParty) {
    if (mon.heldItem) {
      pool[mon.heldItem] = Math.max(0, pool[mon.heldItem] ?? 0) + 1;
    }
  }

  const eliteTier = state.elite?.highestTierCleared ?? 0;
  const shinyDexMult = getShinyDexBonus(state).statMult;
  const entries = activeParty.map((mon) => ({
    mon,
    stats: computePokemonStats({ ...mon, heldItem: null }, eliteTier, shinyDexMult),
  }));

  const assigned = new Map<string, HeldItemId>();
  const getUnassigned = () => entries.filter((e) => !assigned.has(e.mon.uid));

  const assignGreedy = (
    itemId: HeldItemId,
    compare: (a: (typeof entries)[number], b: (typeof entries)[number]) => number
  ) => {
    while ((pool[itemId] ?? 0) > 0) {
      const candidates = getUnassigned();
      if (candidates.length === 0) break;
      candidates.sort(compare);
      const winner = candidates[0];
      assigned.set(winner.mon.uid, itemId);
      pool[itemId] = Math.max(0, (pool[itemId] ?? 0) - 1);
    }
  };

  assignGreedy('choice_band', (a, b) => b.stats.attack - a.stats.attack);
  assignGreedy('choice_specs', (a, b) => b.stats.spAttack - a.stats.spAttack);
  assignGreedy(
    'life_orb',
    (a, b) =>
      Math.max(b.stats.attack, b.stats.spAttack) - Math.max(a.stats.attack, a.stats.spAttack)
  );
  assignGreedy(
    'expert_belt',
    (a, b) =>
      Math.max(b.stats.attack, b.stats.spAttack) - Math.max(a.stats.attack, a.stats.spAttack)
  );
  assignGreedy('leftovers', (a, b) => b.stats.maxHp - a.stats.maxHp);
  assignGreedy('focus_sash', (a, b) => a.stats.maxHp - b.stats.maxHp);
  assignGreedy('quick_claw', (a, b) => a.stats.speed - b.stats.speed);
  assignGreedy('lucky_egg_item', (a, b) => a.mon.level - b.mon.level);
  assignGreedy('amulet_coin', (a, b) => b.stats.power - a.stats.power);

  const nextHeldItems: Partial<Record<HeldItemId, number>> = {};
  for (const [key, count] of Object.entries(pool) as Array<[HeldItemId, number | undefined]>) {
    if (count && count > 0) nextHeldItems[key] = count;
  }

  const nextCollection = state.collection.map((mon) =>
    partyUidSet.has(mon.uid) ? { ...mon, heldItem: assigned.get(mon.uid) ?? null } : mon
  );

  const summaryParts: string[] = [];
  for (const e of entries) {
    const itemId = assigned.get(e.mon.uid);
    if (itemId && HELD_ITEMS[itemId]) {
      summaryParts.push(`${getDisplayName(e.mon)}→${HELD_ITEMS[itemId].icon}${HELD_ITEMS[itemId].name}`);
    }
  }

  const logText =
    summaryParts.length > 0
      ? `🎒 一键配装完成（${summaryParts.length}件）：${summaryParts.join(' · ')}`
      : '🎒 当前背包与出战队伍暂无可分配的携带道具。';

  return {
    ...state,
    collection: nextCollection,
    heldItems: nextHeldItems,
    logs: appendLog(state.logs, 'system', logText),
  };
}

export interface FarmingRecommendation {
  kind: 'coins' | 'exp' | 'dex';
  title: string;
  targetType: 'route' | 'gym';
  targetId: string;
  targetName: string;
  regionName: string;
  metricText: string;
  detailText: string;
}

function formatRateCompact(val: number): string {
  if (val >= 100_000_000) return `${(val / 100_000_000).toFixed(2)}亿`;
  if (val >= 10_000) return `${(val / 10_000).toFixed(1)}万`;
  return Math.round(val).toLocaleString();
}

export function getOptimalFarmingRecommendations(state: GameState): FarmingRecommendation[] {
  const speedMult = (state.gameSpeed ?? 1) * (1 + (state.upgrades.battle_speed ?? 0) * 0.1);
  const routeMastery = getRouteMasteryBonus(state);
  const dexMilestone = getPokedexMilestoneBonus(state);
  const eliteCoinMult = getEliteBonuses(state).coinMult;
  const celebBonuses = getCelebrityBonuses(state);
  const expShareMult = 1 + (state.upgrades.exp_share ?? 0) * 0.14;
  const luckyEggMult =
    state.activeBerry === 'lucky_egg' && state.activeBerryRemaining > 0 ? 1.5 : 1.0;

  const coinProgressMult = routeMastery.coinMult * dexMilestone.coinExpMult;
  const expProgressMult = routeMastery.expMult * dexMilestone.coinExpMult;
  const routeCoinMult = eliteCoinMult * celebBonuses.coinMult * coinProgressMult;
  const gymCoinMult = celebBonuses.coinMult * coinProgressMult;
  const totalExpMult = expShareMult * luckyEggMult * celebBonuses.expMult * expProgressMult;

  const eliteTier = state.elite?.highestTierCleared ?? 0;
  const shinyDexMult = getShinyDexBonus(state).statMult;
  const party = getActivePartyMons(state);
  const partyStats = party.map((p) => computePokemonStats(p, eliteTier, shinyDexMult));
  const totalPartyPower = partyStats.reduce((sum, s) => sum + s.power, 0);
  const totalPartyMaxHp = partyStats.reduce((sum, s) => sum + s.maxHp, 0);

  let bestCoins: { score: number; rec: FarmingRecommendation } | null = null;
  let bestExp: { score: number; rec: FarmingRecommendation } | null = null;
  let bestDex: { uncaught: number; tieScore: number; rec: FarmingRecommendation } | null = null;

  const wildBattlesPerHour = (3600 / 3.4) * speedMult;

  for (const reg of REGIONS) {
    if (!isRegionUnlocked(state, reg.id)) continue;
    const badges = getRegionBadges(state, reg.id);

    for (const route of reg.routes) {
      if (badges < route.requiredBadges) continue;
      const avgLv = Math.round((route.minLevel + route.maxLevel) / 2);

      // Fast KO speed modifier based on party power vs typical wild enemy at avgLv
      const typicalEnemyPower = Math.max(80, 70 + avgLv * 11.5);
      const speedRatio = totalPartyPower > 0 ? totalPartyPower / (typicalEnemyPower * 1.15) : 1;
      const koFactor = Math.max(0.55, Math.min(1.35, 0.72 + speedRatio * 0.28));
      const battlesPerHour = Math.round(wildBattlesPerHour * koFactor);

      const coinsPerHour = Math.round(battlesPerHour * (14 + avgLv * 3.8) * routeCoinMult);
      const expPerHour = Math.round(battlesPerHour * computeBattleBaseExp(avgLv) * totalExpMult);

      if (!bestCoins || coinsPerHour > bestCoins.score) {
        bestCoins = {
          score: coinsPerHour,
          rec: {
            kind: 'coins',
            title: '🪙 刷钱最高',
            targetType: 'route',
            targetId: route.id,
            targetName: route.name,
            regionName: reg.name,
            metricText: `约 ${formatRateCompact(coinsPerHour)} 金币/时`,
            detailText: `Lv.${route.minLevel}-${route.maxLevel} · 预计 ${battlesPerHour} 场/时`,
          },
        };
      }

      if (!bestExp || expPerHour > bestExp.score) {
        bestExp = {
          score: expPerHour,
          rec: {
            kind: 'exp',
            title: '📘 练级最高',
            targetType: 'route',
            targetId: route.id,
            targetName: route.name,
            regionName: reg.name,
            metricText: `约 ${formatRateCompact(expPerHour)} EXP/时`,
            detailText: `Lv.${route.minLevel}-${route.maxLevel} · 预计 ${battlesPerHour} 场/时`,
          },
        };
      }

      const uniqueSpawns = Array.from(new Set(route.spawns));
      const uncaught = uniqueSpawns.filter((sid) => !state.pokedex[sid]?.caught).length;
      if (uncaught > 0) {
        const tieScore = coinsPerHour;
        if (
          !bestDex ||
          uncaught > bestDex.uncaught ||
          (uncaught === bestDex.uncaught && tieScore > bestDex.tieScore)
        ) {
          bestDex = {
            uncaught,
            tieScore,
            rec: {
              kind: 'dex',
              title: '📖 补图鉴最优',
              targetType: 'route',
              targetId: route.id,
              targetName: route.name,
              regionName: reg.name,
              metricText: `未收录 ${uncaught}/${uniqueSpawns.length}`,
              detailText: `集齐路线可得金币/经验 +1.5% 精通加成`,
            },
          };
        }
      }
    }
  }

  // Evaluate defeated Gyms / Leagues for rematch farming using a fast deterministic heuristic
  if (party.length > 0) {
    const defeatedSet = new Set(state.defeatedGymIds ?? []);
    for (const gym of ALL_GYMS) {
      if (!defeatedSet.has(gym.id)) continue;
      const reg = REGION_MAP[gym.regionId];
      if (!reg) continue;
      const regionScale = REGION_DIFFICULTY_SCALE[gym.regionId] ?? { hpMult: 1, dmgMult: 1 };
      const hpMult =
        (gym.isLeague ? COMBAT_DIFFICULTY.leagueHpMult : COMBAT_DIFFICULTY.gymHpMult) *
        regionScale.hpMult;

      let totalEnemyHp = 0;
      let totalEnemyPower = 0;
      let offMultSum = 0;
      for (const m of gym.team) {
        const sp = POKEDEX[m.speciesId] ?? POKEDEX[25];
        const enemyTypes =
          m.megaId && MEGA_FORMS[m.megaId] ? MEGA_FORMS[m.megaId].types : sp.types;
        const fakeEnemy: OwnedPokemon = {
          uid: 'rec_enemy',
          speciesId: m.speciesId,
          level: m.level,
          exp: 0,
          shiny: false,
          stars: 1,
          megaId: m.megaId ?? null,
          supremeRank: 0,
          caughtAt: 0,
          caughtRegion: gym.regionId,
          locked: false,
          ivs: [24, 24, 24, 24, 24, 24],
        };
        const st = computePokemonStats(fakeEnemy);
        totalEnemyHp += st.maxHp * hpMult;
        totalEnemyPower += st.power * Math.sqrt(hpMult);

        let bestOff = 1;
        for (const pSt of partyStats) {
          let monBest = 0;
          for (const atkType of pSt.types) {
            const eff =
              typeEffectiveness(atkType, enemyTypes) *
              applyPrimalAbilityMult(atkType, enemyTypes, m.megaId).mult;
            if (eff > monBest) monBest = eff;
          }
          if (monBest > bestOff) bestOff = monBest;
        }
        offMultSum += bestOff;
      }

      const avgOffMult = Math.min(2.2, Math.max(0.7, offMultSum / Math.max(1, gym.team.length)));
      const powerRatio =
        (totalPartyPower * avgOffMult * 0.92 + totalPartyMaxHp * 0.08) /
        Math.max(1, totalEnemyPower);

      // Map power ratio smoothly to win rate % and skip gyms below 70%
      const estWinRatePct = Math.max(0, Math.min(100, Math.round((powerRatio - 0.55) * 145)));
      if (estWinRatePct < 70) continue;

      const avgGymLv =
        gym.team.reduce((s, m) => s + m.level, 0) / Math.max(1, gym.team.length);
      const hpRatio = totalEnemyHp / Math.max(1, totalPartyPower * avgOffMult);
      const estDurationSec = Math.max(
        4.5,
        Math.min(78, 3.2 + gym.team.length * 1.45 + hpRatio * 14)
      );
      const battlesPerHour = Math.round((3600 / (estDurationSec + 1.2)) * speedMult);
      const rematchCoins = Math.max(150, Math.round(gym.rewardCoins * 0.35 * gymCoinMult));
      const rematchExp = Math.round(
        computeBattleBaseExp(Math.max(gym.levelCapBefore, avgGymLv), true) *
          Math.max(1, gym.team.length) *
          totalExpMult
      );
      const coinsPerHour = Math.round(battlesPerHour * rematchCoins * (estWinRatePct / 100));
      const expPerHour = Math.round(battlesPerHour * rematchExp * (estWinRatePct / 100));

      if (!bestCoins || coinsPerHour > bestCoins.score) {
        bestCoins = {
          score: coinsPerHour,
          rec: {
            kind: 'coins',
            title: '🪙 刷钱最高',
            targetType: 'gym',
            targetId: gym.id,
            targetName: `${gym.leaderName} · ${gym.badgeName}`,
            regionName: reg.name,
            metricText: `约 ${formatRateCompact(coinsPerHour)} 金币/时`,
            detailText: `预估胜率 ${estWinRatePct}% · 重战赏金 +${formatRateCompact(rematchCoins)}/场`,
          },
        };
      }

      if (!bestExp || expPerHour > bestExp.score) {
        bestExp = {
          score: expPerHour,
          rec: {
            kind: 'exp',
            title: '📘 练级最高',
            targetType: 'gym',
            targetId: gym.id,
            targetName: `${gym.leaderName} · ${gym.badgeName}`,
            regionName: reg.name,
            metricText: `约 ${formatRateCompact(expPerHour)} EXP/时`,
            detailText: `预估胜率 ${estWinRatePct}% · 约 ${battlesPerHour} 场/时`,
          },
        };
      }
    }
  }

  const out: FarmingRecommendation[] = [];
  if (bestCoins) out.push(bestCoins.rec);
  if (bestExp) out.push(bestExp.rec);
  if (bestDex) out.push(bestDex.rec);
  return out;
}

export interface RoadSearchReport {
  mode: 'league' | 'candy_run';
  regionId?: RegionId;
  optimalPartyUids: string[];
  expectedStagesCleared: number;
  totalStages: number;
  winRatePct: number;
  avgSurvivors: number;
  summary: string;
}

/**
 * RoadSearch: multi-stage sequential combat optimizer for Regional Leagues (5 battles)
 * or Candy Run endurance (10 floors with 35% camp heal between stages).
 */
export function findOptimalRoadParty(
  state: GameState,
  mode: 'league' | 'candy_run',
  regionId?: RegionId
): RoadSearchReport {
  const shinyDexMult = getShinyDexBonus(state).statMult;
  const daycareSet = new Set(state.daycare?.slotUids ?? []);
  const eligible = state.collection.filter((m) => !daycareSet.has(m.uid));
  if (eligible.length === 0) {
    return {
      mode,
      regionId,
      optimalPartyUids: [],
      expectedStagesCleared: 0,
      totalStages: mode === 'league' ? 5 : 10,
      winRatePct: 0,
      avgSurvivors: 0,
      summary: '暂无可用宝可梦',
    };
  }

  const totalStages = mode === 'league' ? 5 : 10;
  const reg = regionId ? REGION_MAP[regionId] : REGION_MAP[state.activeRegionId];
  const leagueGym = reg?.gyms.find((g) => g.isLeague) ?? reg?.gyms[reg.gyms.length - 1];
  const stageEnemies: EnemyUnit[] =
    mode === 'league' && leagueGym
      ? leagueGym.team.slice(0, 5).map((m) =>
          buildEnemyUnitLocal(m.speciesId, m.level, '联盟劲敌', {
            megaId: m.megaId ?? null,
            hpMult: COMBAT_DIFFICULTY.leagueHpMult,
          })
        )
      : Array.from({ length: totalStages }, (_, idx) => {
          const pool = [143, 149, 248, 373, 376, 445, 448, 609, 635, 658];
          const sid = pool[idx % pool.length];
          const lv = Math.min(100, 80 + idx * 2);
          return buildEnemyUnitLocal(sid, lv, '糖果守卫', { hpMult: 1.1 });
        });

  const sortedByPower = [...eligible].sort(
    (a, b) => computePokemonStats(b, 0, shinyDexMult).power - computePokemonStats(a, 0, shinyDexMult).power
  );

  // Build candidate teams: current party, pure top-power, type-balanced counter team
  const pickLegalSix = (list: OwnedPokemon[]): OwnedPokemon[] => {
    const out: OwnedPokemon[] = [];
    let hasMega = false;
    let hasLeg = false;
    for (const mon of list) {
      if (out.length >= 6) break;
      if (mon.megaId && hasMega) continue;
      if (isLegendaryOrMythical(mon) && hasLeg) continue;
      if (mon.megaId) hasMega = true;
      if (isLegendaryOrMythical(mon)) hasLeg = true;
      out.push(mon);
    }
    return out;
  };

  const scoredCounter = [...eligible].sort(
    (a, b) =>
      scorePokemonAgainstTarget(b, stageEnemies, 0, shinyDexMult) -
      scorePokemonAgainstTarget(a, stageEnemies, 0, shinyDexMult)
  );

  const candidates: OwnedPokemon[][] = [
    pickLegalSix(getActivePartyMons(state)),
    pickLegalSix(sortedByPower),
    pickLegalSix(scoredCounter),
  ].filter((c) => c.length > 0);

  const evalTeam = (team: OwnedPokemon[]) => {
    const stats = team.map((m) => computePokemonStats(m, 0, shinyDexMult));
    const abilities = team.map(
      (m, i) => getPokemonAbility(m.speciesId, stats[i].types, m.megaId, m.formId).id
    );
    const maxHp = stats.map((s) => s.maxHp);
    let wins = 0;
    let totalCleared = 0;
    let totalSurv = 0;
    const runs = 6;
    for (let r = 0; r < runs; r += 1) {
      const rng = mulberry32(hashSeed(`road_${mode}_${r}_${team.map((t) => t.uid).join(',')}`));
      const hp = [...maxHp];
      let cleared = 0;
      for (const enemy of stageEnemies) {
        let eHp = enemy.maxHp;
        const eAb = getPokemonAbility(enemy.speciesId, enemy.types, enemy.megaId, enemy.formId).id;
        let slot = hp.findIndex((v) => v > 0);
        let guard = 0;
        while (slot >= 0 && eHp > 0 && guard < 100) {
          guard += 1;
          const pMon = team[slot];
          const pSt = stats[slot];
          const hit = calculateDamage(
            {
              speciesId: pMon.speciesId,
              types: pSt.types,
              attack: pSt.attack,
              spAttack: pSt.spAttack,
              level: pMon.level,
              abilityId: abilities[slot],
            },
            {
              level: enemy.level,
              types: enemy.types,
              defense: enemy.defense,
              spDefense: enemy.spDefense,
              megaId: enemy.megaId,
              abilityId: eAb,
            },
            'clear',
            1,
            rng
          );
          eHp = Math.max(0, eHp - hit.damage);
          if (eHp <= 0) break;
          const eHit = calculateDamage(
            {
              speciesId: enemy.speciesId,
              types: enemy.types,
              attack: enemy.attack,
              spAttack: enemy.spAttack,
              level: enemy.level,
              abilityId: eAb,
            },
            {
              level: pMon.level,
              types: pSt.types,
              defense: pSt.defense,
              spDefense: pSt.spDefense,
              megaId: pMon.megaId,
              abilityId: abilities[slot],
            },
            'clear',
            mode === 'league' ? COMBAT_DIFFICULTY.leagueEnemyDmg : 0.9,
            rng
          );
          hp[slot] = Math.max(0, hp[slot] - eHit.damage);
          if (hp[slot] <= 0) slot = hp.findIndex((v) => v > 0);
        }
        if (eHp <= 0) {
          cleared += 1;
          // 35% camp heal between stages
          for (let i = 0; i < hp.length; i += 1) {
            if (hp[i] > 0) hp[i] = Math.min(maxHp[i], hp[i] + Math.round(maxHp[i] * 0.35));
          }
        } else {
          break;
        }
      }
      totalCleared += cleared;
      const surv = hp.filter((v) => v > 0).length;
      totalSurv += surv;
      if (cleared >= stageEnemies.length) wins += 1;
    }
    return {
      expectedStagesCleared: Math.round((totalCleared / runs) * 10) / 10,
      winRatePct: Math.round((wins / runs) * 100),
      avgSurvivors: Math.round((totalSurv / runs) * 10) / 10,
    };
  };

  let bestTeam = candidates[0];
  let bestEval = evalTeam(bestTeam);
  for (let i = 1; i < candidates.length; i += 1) {
    const res = evalTeam(candidates[i]);
    if (
      res.winRatePct > bestEval.winRatePct ||
      (res.winRatePct === bestEval.winRatePct && res.expectedStagesCleared > bestEval.expectedStagesCleared) ||
      (res.winRatePct === bestEval.winRatePct &&
        res.expectedStagesCleared === bestEval.expectedStagesCleared &&
        res.avgSurvivors > bestEval.avgSurvivors)
    ) {
      bestTeam = candidates[i];
      bestEval = res;
    }
  }

  return {
    mode,
    regionId: mode === 'league' ? reg?.id : undefined,
    optimalPartyUids: bestTeam.map((m) => m.uid),
    expectedStagesCleared: bestEval.expectedStagesCleared,
    totalStages: stageEnemies.length,
    winRatePct: bestEval.winRatePct,
    avgSurvivors: bestEval.avgSurvivors,
    summary:
      mode === 'league'
        ? `${reg?.name ?? ''}联盟连战：预计通关 ${bestEval.expectedStagesCleared}/${stageEnemies.length} 场（全通率 ${bestEval.winRatePct}%）`
        : `糖果工厂10层连爬：预计推进 ${bestEval.expectedStagesCleared}/${stageEnemies.length} 层（全通率 ${bestEval.winRatePct}%）`,
  };
}
