import { ELITE_CHALLENGES } from '../data/eliteTiers';
import { HELD_ITEMS } from '../data/heldItems';
import { MEGA_FORMS, POKEDEX } from '../data/pokedex';
import { LEGENDARY_RAIDS, WEATHER_MEGA_RAIDS } from '../data/raids';
import { REGION_MAP, REGIONS } from '../data/regions';
import { bestAttackType, typeEffectiveness } from '../data/types';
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
import { getDailyFeaturedRaids } from './missions';
import {
  calculateDamage,
  computePokemonStats,
  getCurrentLevelCap,
  getNextUndefeatedGym,
  getRegionBadges,
  isRegionUnlocked,
} from './stats';

const MAX_LOGS = 60;
const MAX_PARTY_SIZE = 6;
const DEFAULT_SIM_RUNS = 12;

export interface AdvisorTarget {
  id: string;
  kind: 'gym' | 'raid_legendary' | 'raid_mega' | 'elite';
  label: string;
  sublabel: string;
  regionId: RegionId;
  enemies: EnemyUnit[];
  timeLimitMs: number;
  isRaid: boolean;
}

export interface SimulationResult {
  winRatePct: number; // 0..100 integer
  avgSurviving: number; // 0..6 rounded to 1 decimal
  avgHpLeftPct: number; // 0..100 integer
  avgDurationSec: number; // rounded to 1 decimal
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
}

export interface CatchRecommendation {
  speciesId: number;
  routeId: string;
  routeName: string;
  regionName: string;
  bestEffMult: number;
  reason: string;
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

function getActivePartyMons(state: GameState): OwnedPokemon[] {
  const byUid = new Map(state.collection.map((p) => [p.uid, p]));
  return state.partyUids
    .map((uid) => byUid.get(uid))
    .filter((p): p is OwnedPokemon => Boolean(p))
    .slice(0, MAX_PARTY_SIZE);
}

function getDisplayName(mon: OwnedPokemon): string {
  if (mon.megaId && MEGA_FORMS[mon.megaId]) return MEGA_FORMS[mon.megaId].name;
  return POKEDEX[mon.speciesId]?.name ?? `#${mon.speciesId}`;
}

function buildEnemyUnitLocal(
  speciesId: number,
  level: number,
  tag: string,
  options: { shiny?: boolean; megaId?: string | null; hpMult?: number } = {}
): EnemyUnit {
  const sp = POKEDEX[speciesId] ?? POKEDEX[25];
  const mega = options.megaId ? MEGA_FORMS[options.megaId] : null;
  const fakeOwned: OwnedPokemon = {
    uid: 'advisor_enemy',
    speciesId,
    level,
    exp: 0,
    shiny: Boolean(options.shiny),
    stars: 1,
    megaId: options.megaId ?? null,
    supremeRank: 0,
    caughtAt: 0,
    caughtRegion: 'kanto',
    locked: false,
  };
  const st = computePokemonStats(fakeOwned);
  const maxHp = Math.max(20, Math.round(st.maxHp * (options.hpMult ?? 1)));
  return {
    speciesId,
    name: mega ? mega.name : sp.name,
    types: mega ? mega.types : sp.types,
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

function bestEffAgainstEnemies(attackerTypes: PokemonType[], enemies: EnemyUnit[]): number {
  let best = 0;
  for (const enemy of enemies) {
    const mult = bestAttackType(attackerTypes, enemy.types).mult;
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

  let offMultSum = 0;
  let defResistSum = 0;
  for (const enemy of enemies) {
    offMultSum += bestAttackType(st.types, enemy.types).mult;
    let incoming = 1;
    for (const et of enemy.types) {
      incoming = Math.max(incoming, typeEffectiveness(et, st.types));
    }
    defResistSum += 1 / Math.max(0.5, Math.sqrt(Math.max(0.25, incoming)));
  }

  const avgOffMult = offMultSum / enemies.length;
  const avgDefResist = defResistSum / enemies.length;
  const offStat = Math.max(st.attack, st.spAttack);
  const bulk = st.maxHp * 0.55 + (st.defense + st.spDefense) * 0.45;
  const speedFactor = 0.92 + Math.min(0.25, st.speed / 1200);
  return (avgOffMult * offStat * 1.45 + avgDefResist * bulk * 0.65) * speedFactor;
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

  // 1. Next undefeated Gym / League (first = default target)
  const nextGym = getNextUndefeatedGym(state);
  if (nextGym) {
    const region = REGION_MAP[nextGym.regionId];
    const enemies = nextGym.team.map((m) =>
      buildEnemyUnitLocal(
        m.speciesId,
        m.level,
        nextGym.isLeague ? `冠军·${nextGym.leaderName}` : `馆主·${nextGym.leaderName}`,
        { megaId: m.megaId ?? null, hpMult: nextGym.isLeague ? 1.45 : 1.25 }
      )
    );
    targets.push({
      id: `gym:${nextGym.id}`,
      kind: 'gym',
      label: `${nextGym.isLeague ? '🏆 ' : '🏟️ '}${nextGym.leaderName} · ${nextGym.badgeName}`,
      sublabel: `${region.name} · ${nextGym.team.length}只 · 上限Lv.${nextGym.levelCapBefore}`,
      regionId: nextGym.regionId,
      enemies,
      timeLimitMs: 95_000,
      isRaid: false,
    });
  }

  // 2. Unlocked Legendary Raids (up to 6 most relevant: daily featured -> uncaught -> tier/level)
  const kalosCleared = state.clearedRegions.includes('kalos');
  const featured = getDailyFeaturedRaids();
  const featuredIds = new Set([featured.legendaryRaidId, featured.shinyBoostRaidId]);

  const unlockedRaids = LEGENDARY_RAIDS.filter((r) =>
    r.requiresKalosLeague
      ? kalosCleared
      : isRegionUnlocked(state, r.regionId) && getRegionBadges(state, r.regionId) >= (r.requiredBadges ?? 0)
  );

  unlockedRaids.sort((a, b) => {
    const aFeat = featuredIds.has(a.id) ? 1 : 0;
    const bFeat = featuredIds.has(b.id) ? 1 : 0;
    if (aFeat !== bFeat) return bFeat - aFeat;

    const aUncaught = !state.pokedex[a.speciesId]?.caught ? 1 : 0;
    const bUncaught = !state.pokedex[b.speciesId]?.caught ? 1 : 0;
    if (aUncaught !== bUncaught) return bUncaught - aUncaught;

    const tierRank = (t: string) => (t === 'legendary_mega' ? 3 : t === 'mythical' ? 2 : 1);
    const tDiff = tierRank(b.tier) - tierRank(a.tier);
    if (tDiff !== 0) return tDiff;
    return b.level - a.level;
  });

  for (const raid of unlockedRaids.slice(0, 6)) {
    const enemy = buildEnemyUnitLocal(
      raid.speciesId,
      raid.level,
      raid.tier === 'legendary_mega' ? '👑 传说Mega团体战' : '🔥 传说团体战',
      { megaId: raid.megaId ?? null, hpMult: raid.hpMult }
    );
    const region = REGION_MAP[raid.regionId];
    const badges: string[] = [];
    if (raid.id === featured.legendaryRaidId) badges.push('今日双倍');
    else if (raid.id === featured.shinyBoostRaidId) badges.push('今日闪光×3');
    if (!state.pokedex[raid.speciesId]?.caught) badges.push('未捕获');

    targets.push({
      id: `raid:${raid.id}`,
      kind: 'raid_legendary',
      label: `${raid.tier === 'legendary_mega' ? '👑 ' : '🔥 '}${enemy.name}`,
      sublabel: `${region.name} · Lv.${raid.level}${badges.length > 0 ? ` · ${badges.join('/')}` : ''}`,
      regionId: raid.regionId,
      enemies: [enemy],
      timeLimitMs: 75_000,
      isRaid: true,
    });
  }

  // 3. Available Weather Mega Raids (region unlocked & current weather matches)
  const ownedStones = new Set(state.ownedMegaStones ?? []);
  const weatherRaids = WEATHER_MEGA_RAIDS.filter(
    (r) =>
      isRegionUnlocked(state, r.regionId) &&
      (state.weatherByRegion[r.regionId] ?? 'clear') === r.weather
  );
  weatherRaids.sort((a, b) => {
    const aNeed = ownedStones.has(a.megaId) ? 0 : 1;
    const bNeed = ownedStones.has(b.megaId) ? 0 : 1;
    if (aNeed !== bNeed) return bNeed - aNeed;
    return b.level - a.level;
  });

  for (const raid of weatherRaids) {
    const enemy = buildEnemyUnitLocal(raid.speciesId, raid.level, '💎 天气Mega石讨伐', {
      megaId: raid.megaId,
      hpMult: raid.hpMult,
    });
    const region = REGION_MAP[raid.regionId];
    const ownedTag = ownedStones.has(raid.megaId) ? '已拥有' : '待解锁';
    targets.push({
      id: `mega_raid:${raid.id}`,
      kind: 'raid_mega',
      label: `💎 ${enemy.name}`,
      sublabel: `${region.name} · 天气石战 · Lv.${raid.level} · ${ownedTag}`,
      regionId: raid.regionId,
      enemies: [enemy],
      timeLimitMs: 70_000,
      isRaid: true,
    });
  }

  // 4. Next 3 undefeated Elite Tier challenges if Kalos League cleared
  if (kalosCleared) {
    const clearedSet = new Set(state.elite?.clearedChallengeIds ?? []);
    const highestTier = state.elite?.highestTierCleared ?? 0;
    const upcoming = ELITE_CHALLENGES.filter(
      (c) => !clearedSet.has(c.id) && c.tier <= highestTier + 1
    ).slice(0, 3);

    for (const ch of upcoming) {
      const hpMult = 1.55 + ch.tier * 0.15;
      const tag = `精英${ch.tier}阶·${ch.title}`;
      const enemies = ch.team.map((member) =>
        buildEliteEnemyUnitLocal(member.speciesId, member.level, tag, hpMult, {
          megaId: member.megaId,
          shiny: member.shiny,
        })
      );
      targets.push({
        id: `elite:${ch.id}`,
        kind: 'elite',
        label: `⚔️ 精英${ch.tier}阶 · ${ch.title}`,
        sublabel: `${ch.team.length}只 · Lv.${ch.level} · ${ch.subtitle}`,
        regionId: 'kalos',
        enemies,
        timeLimitMs: 120_000,
        isRaid: false,
      });
    }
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
    return { winRatePct: 0, avgSurviving: 0, avgHpLeftPct: 0, avgDurationSec: 0 };
  }
  if (target.enemies.length === 0) {
    return { winRatePct: 100, avgSurviving: party.length, avgHpLeftPct: 100, avgDurationSec: 0 };
  }

  const eliteTier = state.elite?.highestTierCleared ?? 0;
  const shinyDexMult = getShinyDexBonus(state).statMult;
  const weather = state.weatherByRegion[target.regionId] ?? 'clear';
  const raidPowerMult = target.isRaid ? 1 + (state.upgrades.raid_power ?? 0) * 0.12 : 1.0;
  const enemyDmgScale = target.kind === 'elite' ? 0.92 : target.isRaid ? 0.88 : 0.78;

  const partyStats = party.map((p) => computePokemonStats(p, eliteTier, shinyDexMult));
  const partyMaxHp = partyStats.map((s) => s.maxHp);
  const totalPartyMaxHp = partyMaxHp.reduce((s, v) => s + v, 0);

  const partyKey = party
    .map(
      (p) =>
        `${p.uid}:${p.speciesId}:${p.level}:${p.megaId ?? ''}:${p.heldItem ?? ''}:${p.stars}:${p.supremeRank ?? 0}`
    )
    .join('|');
  const baseKey = `${target.id}::${weather}::${eliteTier}::${state.upgrades.raid_power ?? 0}::${partyKey}`;

  let wins = 0;
  let totalSurviving = 0;
  let totalHpPct = 0;
  let totalDurationMs = 0;

  for (let runIdx = 0; runIdx < safeRuns; runIdx += 1) {
    const rng = mulberry32(hashSeed(`${baseKey}::${runIdx}`));
    const enemyHp = target.enemies.map((e) => e.maxHp);
    let enemyIndex = 0;

    const partyHp = [...partyMaxHp];
    let activeSlot = 0;
    let elapsedMs = 0;
    let nextPlayerAttackMs = 420;
    let nextEnemyAttackMs = 880;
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
        const teamAssistMult = target.isRaid ? 1 + Math.max(0, aliveAllies - 1) * 0.28 : 1.0;
        const lifeOrbMult = activeMon.heldItem === 'life_orb' ? 1.3 : 1.0;

        const hit = calculateDamage(
          {
            speciesId: activeMon.speciesId,
            types: pStats.types,
            attack: pStats.attack,
            spAttack: pStats.spAttack,
            level: activeMon.level,
          },
          {
            types: activeEnemy.types,
            defense: activeEnemy.defense,
            spDefense: activeEnemy.spDefense,
          },
          weather,
          raidPowerMult * teamAssistMult * lifeOrbMult,
          rng
        );
        const finalDmg =
          activeMon.heldItem === 'expert_belt' && hit.mult >= 2
            ? Math.round(hit.damage * 1.2)
            : hit.damage;
        enemyHp[enemyIndex] = Math.max(0, enemyHp[enemyIndex] - finalDmg);

        const maxHpCur = partyMaxHp[activeSlot];
        if (hit.drainPct > 0) {
          const heal = Math.max(2, Math.round(finalDmg * hit.drainPct));
          partyHp[activeSlot] = Math.min(maxHpCur, partyHp[activeSlot] + heal);
        }
        if (activeMon.heldItem === 'leftovers') {
          const heal = Math.max(1, Math.round(maxHpCur * 0.0625));
          partyHp[activeSlot] = Math.min(maxHpCur, partyHp[activeSlot] + heal);
        }
        if (activeMon.heldItem === 'life_orb' && partyHp[activeSlot] > 1) {
          const recoil = Math.max(1, Math.round(maxHpCur * 0.1));
          partyHp[activeSlot] = Math.max(1, partyHp[activeSlot] - recoil);
        }

        const baseCd = Math.max(380, 760 - Math.min(260, pStats.speed * 0.7));
        nextPlayerAttackMs =
          activeMon.heldItem === 'quick_claw' ? Math.max(280, Math.round(baseCd * 0.8)) : baseCd;

        if (enemyHp[enemyIndex] <= 0) {
          if (enemyIndex + 1 < target.enemies.length) {
            enemyIndex += 1;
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
        const hit = calculateDamage(
          {
            speciesId: activeEnemy.speciesId,
            types: activeEnemy.types,
            attack: activeEnemy.attack,
            spAttack: activeEnemy.spAttack,
            level: activeEnemy.level,
          },
          { types: pStats.types, defense: pStats.defense, spDefense: pStats.spDefense },
          weather,
          enemyDmgScale,
          rng
        );

        const curHp = partyHp[activeSlot];
        const maxHpCur = partyMaxHp[activeSlot];
        let nextHp = Math.max(0, curHp - hit.damage);
        if (activeMon.heldItem === 'focus_sash' && curHp >= maxHpCur && nextHp <= 0) {
          nextHp = 1;
        }
        partyHp[activeSlot] = nextHp;
        nextEnemyAttackMs = Math.max(520, 960 - Math.min(240, activeEnemy.speed * 0.6));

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
  }

  return {
    winRatePct: Math.round((wins / safeRuns) * 100),
    avgSurviving: Math.round((totalSurviving / safeRuns) * 10) / 10,
    avgHpLeftPct: Math.round((totalHpPct / safeRuns) * 100),
    avgDurationSec: Math.round((totalDurationMs / safeRuns / 1000) * 10) / 10,
  };
}

export function findOptimalPartyForTarget(
  state: GameState,
  target: AdvisorTarget
): OptimalPartyReport {
  const eliteTier = state.elite?.highestTierCleared ?? 0;
  const shinyDexMult = getShinyDexBonus(state).statMult;
  const levelCap = getCurrentLevelCap(state);

  const currentParty = getActivePartyMons(state);
  const currentSim = simulateMatchupWinRate(state, currentParty, target, DEFAULT_SIM_RUNS);

  const scored = state.collection
    .map((p) => ({
      p,
      score: scorePokemonAgainstTarget(p, target.enemies, eliteTier, shinyDexMult),
    }))
    .sort((a, b) => b.score - a.score);

  const optimalParty: OwnedPokemon[] = [];
  let hasMega = false;
  for (const item of scored) {
    if (optimalParty.length >= MAX_PARTY_SIZE) break;
    if (item.p.megaId) {
      if (hasMega) continue;
      hasMega = true;
    }
    optimalParty.push(item.p);
  }
  const optimalPartyUids = optimalParty.map((p) => p.uid);
  const optimalSim = simulateMatchupWinRate(state, optimalParty, target, DEFAULT_SIM_RUNS);

  const currentUidSet = new Set(currentParty.map((p) => p.uid));
  const sameMembers =
    currentParty.length === optimalParty.length &&
    optimalPartyUids.every((uid) => currentUidSet.has(uid));
  const isAlreadyOptimal = sameMembers && optimalSim.winRatePct <= currentSim.winRatePct;

  const diagnoses: string[] = [];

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
    diagnoses: diagnoses.slice(0, 3),
  };
}

export function buildTrainingRecommendations(
  state: GameState,
  target: AdvisorTarget
): { trainTop: TrainRecommendation[]; catchTop: CatchRecommendation[] } {
  const levelCap = getCurrentLevelCap(state);
  const currentParty = getActivePartyMons(state);
  const currentPartyUids = new Set(currentParty.map((p) => p.uid));
  const eliteTier = state.elite?.highestTierCleared ?? 0;
  const shinyDexMult = getShinyDexBonus(state).statMult;

  const baseSim = simulateMatchupWinRate(state, currentParty, target, DEFAULT_SIM_RUNS);

  const candidates = state.collection
    .filter((p) => p.level < levelCap)
    .map((p) => {
      const projectedSpeciesId = projectSpeciesAtLevel(p.speciesId, levelCap);
      const projTypes: PokemonType[] =
        p.megaId && MEGA_FORMS[p.megaId]
          ? MEGA_FORMS[p.megaId].types
          : (POKEDEX[projectedSpeciesId]?.types ?? POKEDEX[p.speciesId]?.types ?? ['normal']);
      const bestEffMult = bestEffAgainstEnemies(projTypes, target.enemies);
      const projBst = POKEDEX[projectedSpeciesId]?.bst ?? 0;
      return { p, projectedSpeciesId, bestEffMult, projBst };
    });

  candidates.sort((a, b) => {
    const aCounter = a.bestEffMult >= 2 ? 1 : 0;
    const bCounter = b.bestEffMult >= 2 ? 1 : 0;
    if (aCounter !== bCounter) return bCounter - aCounter;
    if (a.bestEffMult !== b.bestEffMult) return b.bestEffMult - a.bestEffMult;
    if (a.projBst !== b.projBst) return b.projBst - a.projBst;
    return b.p.level - a.p.level;
  });

  const trainScored: TrainRecommendation[] = [];
  for (const cand of candidates.slice(0, 10)) {
    const projectedMon: OwnedPokemon = {
      ...cand.p,
      level: levelCap,
      speciesId: cand.projectedSpeciesId,
    };

    let testParty: OwnedPokemon[];
    if (currentPartyUids.has(cand.p.uid)) {
      testParty = currentParty.map((m) => (m.uid === cand.p.uid ? projectedMon : m));
    } else if (currentParty.length < MAX_PARTY_SIZE) {
      testParty = [...currentParty, projectedMon];
    } else {
      testParty = [...currentParty];
      const existingMegaIdx = projectedMon.megaId
        ? testParty.findIndex((m) => Boolean(m.megaId))
        : -1;
      let replaceIdx = existingMegaIdx;
      if (replaceIdx < 0) {
        let lowestScore = Infinity;
        for (let i = 0; i < testParty.length; i += 1) {
          const s = scorePokemonAgainstTarget(testParty[i], target.enemies, eliteTier, shinyDexMult);
          if (s < lowestScore) {
            lowestScore = s;
            replaceIdx = i;
          }
        }
      }
      if (replaceIdx >= 0) testParty[replaceIdx] = projectedMon;
    }

    const projSim = simulateMatchupWinRate(state, testParty, target, DEFAULT_SIM_RUNS);
    const winRateGain = projSim.winRatePct - baseSim.winRatePct;
    const evolved = cand.projectedSpeciesId !== cand.p.speciesId;
    const evolvedName = POKEDEX[cand.projectedSpeciesId]?.name ?? `#${cand.projectedSpeciesId}`;
    const effText = formatEffTag(cand.bestEffMult);
    const locationTag = currentPartyUids.has(cand.p.uid) ? '在队' : '箱中';
    const reason = evolved
      ? `升至Lv.${levelCap}进化为${evolvedName} · ${effText}（${locationTag}）`
      : `升至Lv.${levelCap} · ${effText}（${locationTag}）`;

    trainScored.push({
      uid: cand.p.uid,
      speciesId: cand.p.speciesId,
      currentLevel: cand.p.level,
      targetLevel: levelCap,
      projectedSpeciesId: cand.projectedSpeciesId,
      bestEffMult: cand.bestEffMult,
      currentWinRatePct: baseSim.winRatePct,
      projectedWinRatePct: projSim.winRatePct,
      winRateGain,
      reason,
    });
  }

  trainScored.sort((a, b) => {
    if (a.winRateGain !== b.winRateGain) return b.winRateGain - a.winRateGain;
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
    reason: `${c.unowned ? '未收录' : '可升星'} · ${formatEffTag(c.bestEffMult)} · 种族值${c.bst}`,
  }));

  return {
    trainTop: trainScored.slice(0, 3),
    catchTop,
  };
}

export function applyOptimalParty(state: GameState, partyUids: string[]): GameState {
  const byUid = new Map(state.collection.map((p) => [p.uid, p]));
  const seen = new Set<string>();
  const valid: string[] = [];
  let hasMega = false;

  for (const uid of partyUids) {
    if (valid.length >= MAX_PARTY_SIZE) break;
    if (seen.has(uid)) continue;
    const mon = byUid.get(uid);
    if (!mon) continue;
    if (mon.megaId) {
      if (hasMega) continue;
      hasMega = true;
    }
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

  const byUid = new Map(state.collection.map((p) => [p.uid, p]));
  const nextParty = state.partyUids.filter((id) => byUid.has(id)).slice(0, MAX_PARTY_SIZE);

  if (!nextParty.includes(uid)) {
    const existingMegaIdx = targetMon.megaId
      ? nextParty.findIndex((id) => Boolean(byUid.get(id)?.megaId))
      : -1;

    if (existingMegaIdx >= 0) {
      nextParty[existingMegaIdx] = uid;
    } else if (nextParty.length < MAX_PARTY_SIZE) {
      nextParty.push(uid);
    } else {
      let replaceIdx = -1;
      let lowestLv = Infinity;
      for (let i = 0; i < nextParty.length; i += 1) {
        const id = nextParty[i];
        if (id === state.buddyUid) continue;
        const lv = byUid.get(id)?.level ?? 999;
        if (lv < lowestLv) {
          lowestLv = lv;
          replaceIdx = i;
        }
      }
      if (replaceIdx < 0) {
        for (let i = 0; i < nextParty.length; i += 1) {
          const lv = byUid.get(nextParty[i])?.level ?? 999;
          if (lv < lowestLv) {
            lowestLv = lv;
            replaceIdx = i;
          }
        }
      }
      if (replaceIdx >= 0) nextParty[replaceIdx] = uid;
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
