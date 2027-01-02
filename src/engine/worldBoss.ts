import { getPokemonAbility } from '../data/abilities';
import { SPECIAL_FORMS } from '../data/specialForms';
import type { GameState, PokemonType, WorldBossState } from '../types/game';
import { getShinyDexBonus } from './candyFactory';
import { rollIvs } from './genetics';
import { getTodayDateKey } from './missions';
import { buildEnemyUnit, pushLog, registerCapture } from './simulation';
import { calculateDamage, computePokemonStats } from './stats';

export const WORLD_BOSS_MAX_ATTACKS = 3;
export const WORLD_BOSS_PITY_THROWS = 20;

export interface ArceusEliteTierDef {
  tier: 1 | 2 | 3 | 4 | 5;
  label: string;
  bossLevel: number;
  recPower: number;
  gemReward: number;
  coinReward: number;
  stardustReward: number;
  guaranteedShinyFirstClear?: boolean;
}

export const ARCEUS_ELITE_TIERS: readonly ArceusEliteTierDef[] = [
  {
    tier: 1,
    label: 'E-I',
    bossLevel: 85,
    recPower: 4500,
    gemReward: 2,
    coinReward: 30000,
    stardustReward: 300,
  },
  {
    tier: 2,
    label: 'E-II',
    bossLevel: 90,
    recPower: 6800,
    gemReward: 3,
    coinReward: 50000,
    stardustReward: 450,
  },
  {
    tier: 3,
    label: 'E-III',
    bossLevel: 95,
    recPower: 9500,
    gemReward: 4,
    coinReward: 80000,
    stardustReward: 650,
  },
  {
    tier: 4,
    label: 'E-IV',
    bossLevel: 100,
    recPower: 12500,
    gemReward: 5,
    coinReward: 120000,
    stardustReward: 900,
  },
  {
    tier: 5,
    label: 'E-V✨',
    bossLevel: 100,
    recPower: 16000,
    gemReward: 8,
    coinReward: 200000,
    stardustReward: 1400,
    guaranteedShinyFirstClear: true,
  },
];

const ARCEUS_PLATES: readonly PokemonType[] = [
  'fire',
  'water',
  'electric',
  'grass',
  'ice',
  'fighting',
  'poison',
  'ground',
  'flying',
  'psychic',
  'bug',
  'rock',
  'ghost',
  'dragon',
  'dark',
  'steel',
  'fairy',
];

function pickDailyPlateIndex(dateKey: string): number {
  const parts = dateKey.split('-').map((n) => Number(n));
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    const days = Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86_400_000);
    return ((days % ARCEUS_PLATES.length) + ARCEUS_PLATES.length) % ARCEUS_PLATES.length;
  }
  let hash = 0;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return hash % ARCEUS_PLATES.length;
}

function pickDailyPlate(dateKey: string): PokemonType {
  return ARCEUS_PLATES[pickDailyPlateIndex(dateKey)];
}

function pickSecondDailyPlate(dateKey: string, firstPlate: PokemonType): PokemonType {
  const firstIdx = ARCEUS_PLATES.indexOf(firstPlate);
  const baseIdx = firstIdx >= 0 ? firstIdx : pickDailyPlateIndex(dateKey);
  return ARCEUS_PLATES[(baseIdx + 7) % ARCEUS_PLATES.length];
}

function computeTop6Power(state: GameState): number {
  const eliteTier = state.elite?.highestTierCleared ?? 0;
  const shinyDexMult = getShinyDexBonus(state).statMult;
  const powers = state.collection
    .map((p) => computePokemonStats(p, eliteTier, shinyDexMult).power)
    .sort((a, b) => b - a);
  let sum = 0;
  for (let i = 0; i < Math.min(6, powers.length); i += 1) {
    sum += powers[i];
  }
  return sum;
}

export function getWorldBossState(state: GameState, now = Date.now()): WorldBossState {
  const today = getTodayDateKey(now);
  if (state.worldBoss?.dateKey === today) {
    const existing = state.worldBoss;
    const secondPlateType =
      existing.secondPlateType && existing.secondPlateType !== existing.plateType
        ? existing.secondPlateType
        : pickSecondDailyPlate(today, existing.plateType);
    const secondShieldMax =
      typeof existing.secondShieldMax === 'number' && existing.secondShieldMax > 0
        ? existing.secondShieldMax
        : Math.round(existing.shieldMax * 1.45);
    const secondShieldHp =
      typeof existing.secondShieldHp === 'number' && Number.isFinite(existing.secondShieldHp)
        ? Math.max(0, existing.secondShieldHp)
        : secondShieldMax;
    const secondShieldBroken = Boolean(existing.secondShieldBroken);
    const phase: 1 | 2 = existing.phase === 2 || existing.shieldBroken ? 2 : 1;
    return {
      ...existing,
      phase,
      secondPlateType,
      secondShieldMax,
      secondShieldHp,
      secondShieldBroken,
      arceusEliteCleared: existing.arceusEliteCleared ?? 0,
    };
  }
  const plateType = pickDailyPlate(today);
  const secondPlateType = pickSecondDailyPlate(today, plateType);
  const top6Power = computeTop6Power(state);
  const shieldMax = Math.max(9000, Math.min(45000, Math.round(top6Power * 2.2)));
  const secondShieldMax = Math.round(shieldMax * 1.45);
  return {
    dateKey: today,
    plateType,
    shieldMax,
    shieldHp: shieldMax,
    attacksUsedToday: 0,
    usedPokemonUidsToday: [],
    shieldBroken: false,
    caughtToday: false,
    captureThrowsToday: 0,
    totalShieldsBroken: state.worldBoss?.totalShieldsBroken ?? 0,
    phase: 1,
    secondPlateType,
    secondShieldMax,
    secondShieldHp: secondShieldMax,
    secondShieldBroken: false,
    arceusEliteCleared: state.worldBoss?.arceusEliteCleared ?? 0,
  };
}

export function estimateWorldBossTeamDamage(
  state: GameState,
  teamUids: string[],
  now = Date.now(),
  shieldPhaseOverride?: 1 | 2
): {
  totalDamage: number;
  activePlate: PokemonType;
  perMon: Array<{ uid: string; name: string; damage: number; eff: number }>;
} {
  const wb = getWorldBossState(state, now);
  const attackingPhase2 =
    shieldPhaseOverride !== undefined
      ? shieldPhaseOverride === 2
      : Boolean(wb.shieldBroken && !wb.secondShieldBroken);
  const activePlate = attackingPhase2 ? (wb.secondPlateType ?? wb.plateType) : wb.plateType;
  const formId = `arceus_${activePlate}`;
  const bossLevel = 100;
  const boss = buildEnemyUnit(493, bossLevel, '世界Boss', {
    formId,
    hpMult: 1,
  });
  const bossAbility = getPokemonAbility(493, boss.types, null, formId).id;
  const byUid = new Map(state.collection.map((p) => [p.uid, p]));
  const shinyDexMult = getShinyDexBonus(state).statMult;
  const perMon: Array<{ uid: string; name: string; damage: number; eff: number }> = [];
  let totalDamage = 0;

  for (const uid of teamUids.slice(0, 6)) {
    const mon = byUid.get(uid);
    if (!mon) continue;
    const pStats = computePokemonStats(mon, 0, shinyDexMult);
    const hit = calculateDamage(
      {
        speciesId: mon.speciesId,
        types: pStats.types,
        attack: pStats.attack,
        spAttack: pStats.spAttack,
        level: mon.level,
        abilityId: getPokemonAbility(mon.speciesId, pStats.types, mon.megaId, mon.formId).id,
      },
      {
        level: bossLevel,
        types: boss.types,
        defense: boss.defense,
        spDefense: boss.spDefense,
        abilityId: bossAbility,
      },
      'clear',
      1,
      () => 0.5
    );
    const monDmg = Math.max(0, Math.round(hit.damage * 4.2));
    totalDamage += monDmg;
    perMon.push({ uid, name: pStats.name, damage: monDmg, eff: hit.mult });
  }

  return { totalDamage, activePlate, perMon };
}

export function pickRecommendedWorldBossTeam(
  state: GameState,
  now = Date.now(),
  shieldPhaseOverride?: 1 | 2
): string[] {
  const wb = getWorldBossState(state, now);
  const usedSet = new Set(wb.usedPokemonUidsToday);
  const daycareSet = new Set<string>([
    ...(state.daycare?.slotUids ?? []),
    ...(state.daycare?.helperUids ?? []),
    ...(state.daycare?.dittoUid ? [state.daycare.dittoUid] : []),
  ]);
  const expSet = new Set<string>(
    (state.underground?.expeditions ?? []).flatMap((r) => r.partyUids)
  );

  const attackingPhase2 =
    shieldPhaseOverride !== undefined
      ? shieldPhaseOverride === 2
      : Boolean(wb.shieldBroken && !wb.secondShieldBroken);
  const activePlate = attackingPhase2 ? (wb.secondPlateType ?? wb.plateType) : wb.plateType;
  const formId = `arceus_${activePlate}`;
  const boss = buildEnemyUnit(493, 100, '世界Boss', { formId, hpMult: 1 });
  const bossAbility = getPokemonAbility(493, boss.types, null, formId).id;
  const shinyDexMult = getShinyDexBonus(state).statMult;

  const scored = state.collection
    .filter((p) => !usedSet.has(p.uid) && !daycareSet.has(p.uid) && !expSet.has(p.uid))
    .map((p) => {
      const pStats = computePokemonStats(p, 0, shinyDexMult);
      const hit = calculateDamage(
        {
          speciesId: p.speciesId,
          types: pStats.types,
          attack: pStats.attack,
          spAttack: pStats.spAttack,
          level: p.level,
          abilityId: getPokemonAbility(p.speciesId, pStats.types, p.megaId, p.formId).id,
        },
        {
          level: 100,
          types: boss.types,
          defense: boss.defense,
          spDefense: boss.spDefense,
          abilityId: bossAbility,
        },
        'clear',
        1,
        () => 0.5
      );
      return {
        uid: p.uid,
        isMega: Boolean(p.megaId),
        isLegend: Boolean(p.speciesId && (p.speciesId === 150 || p.speciesId === 151 || p.speciesId >= 243 && p.speciesId <= 251 || p.speciesId >= 377 && p.speciesId <= 386 || p.speciesId >= 480 && p.speciesId <= 494 || p.speciesId >= 638 && p.speciesId <= 649 || p.speciesId >= 716 && p.speciesId <= 721 || p.speciesId >= 785)),
        dmg: hit.damage,
      };
    })
    .sort((a, b) => b.dmg - a.dmg);

  const picked: string[] = [];
  let hasMega = false;
  let hasLegend = false;
  for (const item of scored) {
    if (picked.length >= 6) break;
    if (item.isMega && hasMega) continue;
    if (item.isLegend && hasLegend) continue;
    if (item.isMega) hasMega = true;
    if (item.isLegend) hasLegend = true;
    picked.push(item.uid);
  }
  return picked;
}

export function attackWorldBoss(
  state: GameState,
  teamUids: string[],
  rng: () => number = Math.random,
  now = Date.now()
): { state: GameState; damageDealt: number; shieldBrokenNow: boolean; summary: string } {
  const wb = getWorldBossState(state, now);

  if (wb.shieldBroken && wb.secondShieldBroken) {
    return {
      state: state.worldBoss?.dateKey === wb.dateKey ? state : { ...state, worldBoss: wb },
      damageDealt: 0,
      shieldBrokenNow: false,
      summary: '今日创世神双阶段护盾已全部击破，请直接投球收服！',
    };
  }
  if (wb.attacksUsedToday >= WORLD_BOSS_MAX_ATTACKS) {
    return {
      state: state.worldBoss?.dateKey === wb.dateKey ? state : { ...state, worldBoss: wb },
      damageDealt: 0,
      shieldBrokenNow: false,
      summary: '今日挑战次数已用完（3/3）。',
    };
  }

  const dedupedUids = Array.from(new Set(teamUids)).slice(0, 6);
  if (dedupedUids.length < 1) {
    return {
      state: state.worldBoss?.dateKey === wb.dateKey ? state : { ...state, worldBoss: wb },
      damageDealt: 0,
      shieldBrokenNow: false,
      summary: '请至少选择 1 只宝可梦出战。',
    };
  }

  const usedSet = new Set(wb.usedPokemonUidsToday);
  const byUid = new Map(state.collection.map((p) => [p.uid, p]));
  const team = [];
  for (const uid of dedupedUids) {
    const mon = byUid.get(uid);
    if (!mon) {
      return {
        state: state.worldBoss?.dateKey === wb.dateKey ? state : { ...state, worldBoss: wb },
        damageDealt: 0,
        shieldBrokenNow: false,
        summary: '所选队伍中存在无效的宝可梦。',
      };
    }
    if (usedSet.has(uid)) {
      return {
        state: state.worldBoss?.dateKey === wb.dateKey ? state : { ...state, worldBoss: wb },
        damageDealt: 0,
        shieldBrokenNow: false,
        summary: '同一只宝可梦今日不可重复出战世界 Boss！',
      };
    }
    team.push(mon);
  }

  const attackingPhase2 = Boolean(wb.shieldBroken && !wb.secondShieldBroken);
  const activePlate = attackingPhase2 ? (wb.secondPlateType ?? wb.plateType) : wb.plateType;
  const formId = `arceus_${activePlate}`;
  const bossLevel = 100;
  const boss = buildEnemyUnit(493, bossLevel, attackingPhase2 ? '世界Boss·二阶段' : '世界Boss', {
    formId,
  });
  const bossAbility = getPokemonAbility(boss.speciesId, boss.types, boss.megaId, boss.formId).id;
  const bossDisplayName = SPECIAL_FORMS[formId]?.name ?? boss.name;
  const weather = state.weatherByRegion[state.activeRegionId] ?? 'clear';

  const eliteTier = state.elite?.highestTierCleared ?? 0;
  const shinyDexMult = getShinyDexBonus(state).statMult;

  let rawTotal = 0;
  let sumAtk = 0;
  const teamStats = team.map((mon) => {
    const st = computePokemonStats(mon, eliteTier, shinyDexMult);
    sumAtk += Math.max(st.attack, st.spAttack);
    const abilityId = getPokemonAbility(mon.speciesId, st.types, mon.megaId, mon.formId).id;
    return { mon, st, abilityId };
  });

  // Simulate 3 crisp rounds of clash against daily-plate Arceus
  for (let round = 0; round < 3; round += 1) {
    for (const { mon, st, abilityId } of teamStats) {
      const hit = calculateDamage(
        {
          speciesId: mon.speciesId,
          types: st.types,
          attack: st.attack,
          spAttack: st.spAttack,
          level: mon.level,
          abilityId,
        },
        {
          level: boss.level,
          types: boss.types,
          defense: boss.defense,
          spDefense: boss.spDefense,
          megaId: boss.megaId,
          abilityId: bossAbility,
        },
        weather,
        1.0,
        rng
      );
      rawTotal += hit.damage;
    }
  }

  const floorDmg = Math.max(100, Math.round(sumAtk * 1.5));
  const damageDealt = Math.max(rawTotal, floorDmg);
  const nextAttacksUsed = wb.attacksUsedToday + 1;

  let nextShieldHp = wb.shieldHp;
  let nextShieldBroken = wb.shieldBroken;
  let nextSecondShieldHp = wb.secondShieldHp ?? Math.round(wb.shieldMax * 1.45);
  const secondShieldMax = wb.secondShieldMax ?? Math.round(wb.shieldMax * 1.45);
  let nextSecondShieldBroken = Boolean(wb.secondShieldBroken);
  let nextPhase: 1 | 2 = wb.phase === 2 || wb.shieldBroken ? 2 : 1;
  let shieldBrokenNow = false;
  let phase2BrokenNow = false;
  let bonusGems = 0;
  let bonusStardust = 0;
  let bonusMasterBall = 0;
  let summary: string;

  if (!attackingPhase2) {
    nextShieldHp = Math.max(0, wb.shieldHp - damageDealt);
    shieldBrokenNow = nextShieldHp <= 0 && !wb.shieldBroken;
    if (shieldBrokenNow) {
      nextShieldBroken = true;
      nextPhase = 2;
      bonusGems = 3;
      bonusStardust = 500;
      bonusMasterBall = 1;
      summary = `💥 3 回合总计造成 ${damageDealt.toLocaleString()} 伤害，击破一阶段【${bossDisplayName}】护盾！获得破盾大奖：至尊宝石+3、星尘+500、大师球+1！已进入二阶段石板护盾！`;
    } else {
      summary = `⚔️ 3 回合总计造成 ${damageDealt.toLocaleString()} 伤害（一阶段护盾剩余 ${nextShieldHp.toLocaleString()}/${wb.shieldMax.toLocaleString()}）！获得参与奖：金币+8000、星尘+120、至尊宝石+1。`;
    }
  } else {
    nextSecondShieldHp = Math.max(0, nextSecondShieldHp - damageDealt);
    phase2BrokenNow = nextSecondShieldHp <= 0 && !nextSecondShieldBroken;
    shieldBrokenNow = phase2BrokenNow;
    if (phase2BrokenNow) {
      nextSecondShieldBroken = true;
      bonusGems = 5;
      bonusStardust = 800;
      summary = `💥💥 二阶段突破！3 回合总计造成 ${damageDealt.toLocaleString()} 伤害，击破【${bossDisplayName}】二阶段护盾！获得超级大奖：至尊宝石+5、星尘+800！`;
    } else {
      summary = `⚔️ 二阶段 3 回合总计造成 ${damageDealt.toLocaleString()} 伤害（二阶段护盾剩余 ${nextSecondShieldHp.toLocaleString()}/${secondShieldMax.toLocaleString()}）！获得参与奖：金币+8000、星尘+120、至尊宝石+1。`;
    }
  }

  const nextWb: WorldBossState = {
    ...wb,
    shieldHp: nextShieldHp,
    shieldBroken: nextShieldBroken,
    phase: nextPhase,
    secondShieldMax,
    secondShieldHp: nextSecondShieldHp,
    secondShieldBroken: nextSecondShieldBroken,
    attacksUsedToday: nextAttacksUsed,
    usedPokemonUidsToday: [...wb.usedPokemonUidsToday, ...dedupedUids],
    totalShieldsBroken: wb.totalShieldsBroken + (shieldBrokenNow ? 1 : 0),
    lastBattleLog: summary,
  };

  let nextLogs = pushLog(
    state.logs,
    'raid',
    `🌍 世界Boss（${nextAttacksUsed}/${WORLD_BOSS_MAX_ATTACKS}）：${summary}`,
    now
  );
  if (!attackingPhase2 && shieldBrokenNow) {
    nextLogs = pushLog(
      nextLogs,
      'raid',
      `🎉 创世神降临！【${bossDisplayName}】一阶段护盾破碎，现可投球收服（${WORLD_BOSS_PITY_THROWS}投必中），也可继续挑战二阶段护盾！`,
      now
    );
  } else if (phase2BrokenNow) {
    nextLogs = pushLog(
      nextLogs,
      'raid',
      `👑 双阶段制霸！【${bossDisplayName}】终极护盾已彻底瓦解！`,
      now
    );
  }

  const nextState: GameState = {
    ...state,
    coins: state.coins + 8000,
    stardust: state.stardust + 120 + bonusStardust,
    supremeGems: state.supremeGems + 1 + bonusGems,
    balls:
      bonusMasterBall > 0
        ? { ...state.balls, master: (state.balls.master ?? 0) + bonusMasterBall }
        : state.balls,
    worldBoss: nextWb,
    logs: nextLogs,
  };

  return { state: nextState, damageDealt, shieldBrokenNow, summary };
}

export function throwWorldBossBall(
  state: GameState,
  rng: () => number = Math.random,
  now = Date.now()
): { state: GameState; caught: boolean; shiny: boolean } {
  const wb = getWorldBossState(state, now);
  if (!wb.shieldBroken || wb.caughtToday) {
    return {
      state: state.worldBoss?.dateKey === wb.dateKey ? state : { ...state, worldBoss: wb },
      caught: false,
      shiny: false,
    };
  }

  const nextThrows = wb.captureThrowsToday + 1;
  const isPity = nextThrows >= WORLD_BOSS_PITY_THROWS;
  const catchChance = isPity
    ? 1
    : Math.min(1, 0.06 + (state.upgrades.catch_charm ?? 0) * 0.01);
  const caught = isPity || rng() < catchChance;

  const formId = `arceus_${wb.plateType}`;
  const bossDisplayName = SPECIAL_FORMS[formId]?.name ?? '阿尔宙斯';

  if (caught) {
    const shiny = rng() < 0.05;
    const arceus = buildEnemyUnit(493, 100, '世界Boss', {
      shiny,
      formId,
      ivs: rollIvs(3),
    });
    const cap = registerCapture(state, arceus, now);
    const msg = `🎊 第 ${nextThrows} 投成功收服【${shiny ? '✨闪光 ' : ''}${bossDisplayName}】Lv.100（保底3V+）！`;
    const nextWb: WorldBossState = {
      ...wb,
      caughtToday: true,
      captureThrowsToday: nextThrows,
      lastBattleLog: msg,
    };
    const nextState: GameState = {
      ...cap.state,
      worldBoss: nextWb,
      logs: pushLog(cap.state.logs, shiny ? 'shiny' : 'raid', msg, now),
    };
    return { state: nextState, caught: true, shiny };
  }

  const msg = `💨 【${bossDisplayName}】挣脱了！（今日投球 ${nextThrows}/${WORLD_BOSS_PITY_THROWS}${nextThrows === WORLD_BOSS_PITY_THROWS - 1 ? '，下一投必中！' : ''}）`;
  const nextWb: WorldBossState = {
    ...wb,
    captureThrowsToday: nextThrows,
    lastBattleLog: msg,
  };
  return {
    state: {
      ...state,
      worldBoss: nextWb,
      logs: pushLog(state.logs, 'battle', msg, now),
    },
    caught: false,
    shiny: false,
  };
}

export function challengeArceusElite(
  state: GameState,
  tier: 1 | 2 | 3 | 4 | 5,
  rng: () => number = Math.random,
  now = Date.now()
): { state: GameState; won: boolean; shinyCaught?: boolean; summary: string } {
  const wb = getWorldBossState(state, now);
  const def = ARCEUS_ELITE_TIERS.find((t) => t.tier === tier);
  if (!def) {
    return { state, won: false, summary: '无效的精英阿尔宙斯阶位。' };
  }
  const unlocked = wb.totalShieldsBroken >= 1 || wb.shieldBroken;
  if (!unlocked) {
    return {
      state: state.worldBoss?.dateKey === wb.dateKey ? state : { ...state, worldBoss: wb },
      won: false,
      summary: '需至少击破 1 次世界 Boss 护盾后解锁精英阿尔宙斯挑战！',
    };
  }
  const cleared = wb.arceusEliteCleared ?? 0;
  if (cleared < tier - 1) {
    return {
      state: state.worldBoss?.dateKey === wb.dateKey ? state : { ...state, worldBoss: wb },
      won: false,
      summary: `需先通关【E-${tier - 1}】阶位方可挑战【${def.label}】！`,
    };
  }

  const byUid = new Map(state.collection.map((p) => [p.uid, p]));
  const party = state.partyUids
    .map((id) => byUid.get(id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .slice(0, 6);
  if (party.length === 0) {
    return {
      state: state.worldBoss?.dateKey === wb.dateKey ? state : { ...state, worldBoss: wb },
      won: false,
      summary: '请先编组至少 1 只出战宝可梦！',
    };
  }

  const formId = `arceus_${wb.plateType}`;
  const boss = buildEnemyUnit(493, def.bossLevel, `精英阿尔宙斯·${def.label}`, {
    formId,
    hpMult: 4.0 + tier * 1.4,
    ivs: [31, 31, 31, 31, 31, 31],
  });
  const bossAbility = getPokemonAbility(boss.speciesId, boss.types, boss.megaId, boss.formId).id;
  const bossDisplayName = SPECIAL_FORMS[formId]?.name ?? boss.name;
  const weather = state.weatherByRegion[state.activeRegionId] ?? 'clear';

  const eliteTier = state.elite?.highestTierCleared ?? 0;
  const shinyDexMult = getShinyDexBonus(state).statMult;
  const partyUnits = party.map((mon) => {
    const st = computePokemonStats(mon, eliteTier, shinyDexMult);
    const abilityId = getPokemonAbility(mon.speciesId, st.types, mon.megaId, mon.formId).id;
    return { mon, st, abilityId, hp: st.maxHp };
  });

  let bossHp = boss.maxHp;
  let frontIdx = 0;

  for (let round = 0; round < 25 && bossHp > 0 && frontIdx < partyUnits.length; round += 1) {
    for (const unit of partyUnits) {
      if (unit.hp <= 0 || bossHp <= 0) continue;
      const hit = calculateDamage(
        {
          speciesId: unit.mon.speciesId,
          types: unit.st.types,
          attack: unit.st.attack,
          spAttack: unit.st.spAttack,
          level: unit.mon.level,
          abilityId: unit.abilityId,
        },
        {
          level: boss.level,
          types: boss.types,
          defense: boss.defense,
          spDefense: boss.spDefense,
          megaId: boss.megaId,
          abilityId: bossAbility,
        },
        weather,
        1.0,
        rng
      );
      bossHp = Math.max(0, bossHp - hit.damage);
      if (hit.drainPct > 0) {
        unit.hp = Math.min(unit.st.maxHp, unit.hp + Math.round(hit.damage * hit.drainPct));
      }
    }

    if (bossHp <= 0) break;

    while (frontIdx < partyUnits.length && partyUnits[frontIdx].hp <= 0) {
      frontIdx += 1;
    }
    if (frontIdx >= partyUnits.length) break;

    const target = partyUnits[frontIdx];
    const bossHit = calculateDamage(
      {
        speciesId: boss.speciesId,
        types: boss.types,
        attack: boss.attack,
        spAttack: boss.spAttack,
        level: boss.level,
        abilityId: bossAbility,
      },
      {
        level: target.mon.level,
        types: target.st.types,
        defense: target.st.defense,
        spDefense: target.st.spDefense,
        megaId: target.mon.megaId,
        abilityId: target.abilityId,
      },
      weather,
      1.25 + tier * 0.15,
      rng
    );
    target.hp = Math.max(0, target.hp - bossHit.damage);
    if (tier >= 3 && bossHit.damage > 0) {
      const splash = Math.max(1, Math.round(bossHit.damage * 0.15));
      for (let i = frontIdx + 1; i < partyUnits.length; i += 1) {
        if (partyUnits[i].hp > 0) {
          partyUnits[i].hp = Math.max(0, partyUnits[i].hp - splash);
        }
      }
    }
    if (target.hp <= 0) frontIdx += 1;
  }

  const won = bossHp <= 0;
  if (!won) {
    const pctLeft = Math.max(1, Math.round((bossHp / boss.maxHp) * 100));
    const summary = `💀 精英阿尔宙斯【${def.label}】挑战失利！Boss 剩余 ${pctLeft}% HP（推荐战力 ${def.recPower.toLocaleString()}）。`;
    return {
      state: {
        ...state,
        worldBoss: { ...wb, lastBattleLog: summary },
        logs: pushLog(state.logs, 'battle', summary, now),
      },
      won: false,
      summary,
    };
  }

  const isFirstClear = cleared < tier;
  const nextCleared = Math.max(cleared, tier);
  let nextState: GameState = {
    ...state,
    coins: state.coins + def.coinReward,
    stardust: state.stardust + def.stardustReward,
    supremeGems: state.supremeGems + def.gemReward,
    worldBoss: {
      ...wb,
      arceusEliteCleared: nextCleared,
    },
  };

  let shinyCaught = false;
  if (tier === 5 && ((isFirstClear && def.guaranteedShinyFirstClear) || rng() < 0.05)) {
    const shinyArceus = buildEnemyUnit(493, 100, '精英阿尔宙斯·E-V', {
      shiny: true,
      formId,
      ivs: rollIvs(5, rng),
    });
    const cap = registerCapture(nextState, shinyArceus, now);
    nextState = cap.state;
    shinyCaught = true;
  }

  const summary = `👑 击破精英阿尔宙斯【${def.label}】Lv.${def.bossLevel}！获得 💠+${def.gemReward}、金币+${def.coinReward.toLocaleString()}、星尘+${def.stardustReward}${
    shinyCaught ? `，并捕获【✨闪光 ${bossDisplayName}】（保底5V）！` : '！'
  }`;

  nextState = {
    ...nextState,
    worldBoss: {
      ...(nextState.worldBoss ?? wb),
      arceusEliteCleared: nextCleared,
      lastBattleLog: summary,
    },
    logs: pushLog(nextState.logs, shinyCaught ? 'shiny' : 'raid', summary, now),
  };

  return { state: nextState, won: true, shinyCaught, summary };
}
