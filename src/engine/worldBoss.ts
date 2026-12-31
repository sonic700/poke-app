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

function pickDailyPlate(dateKey: string): PokemonType {
  const parts = dateKey.split('-').map((n) => Number(n));
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    const days = Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86_400_000);
    const idx = ((days % ARCEUS_PLATES.length) + ARCEUS_PLATES.length) % ARCEUS_PLATES.length;
    return ARCEUS_PLATES[idx];
  }
  let hash = 0;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return ARCEUS_PLATES[hash % ARCEUS_PLATES.length];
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
    return state.worldBoss;
  }
  const plateType = pickDailyPlate(today);
  const top6Power = computeTop6Power(state);
  const shieldMax = Math.max(9000, Math.min(45000, Math.round(top6Power * 2.2)));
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
  };
}

export function pickRecommendedWorldBossTeam(state: GameState, now = Date.now()): string[] {
  const wb = getWorldBossState(state, now);
  const usedSet = new Set(wb.usedPokemonUidsToday);
  const eliteTier = state.elite?.highestTierCleared ?? 0;
  const shinyDexMult = getShinyDexBonus(state).statMult;

  return state.collection
    .filter((p) => !usedSet.has(p.uid))
    .map((p) => ({ uid: p.uid, power: computePokemonStats(p, eliteTier, shinyDexMult).power }))
    .sort((a, b) => b.power - a.power)
    .slice(0, 6)
    .map((entry) => entry.uid);
}

export function attackWorldBoss(
  state: GameState,
  teamUids: string[],
  rng: () => number = Math.random,
  now = Date.now()
): { state: GameState; damageDealt: number; shieldBrokenNow: boolean; summary: string } {
  const wb = getWorldBossState(state, now);

  if (wb.shieldBroken) {
    return {
      state: state.worldBoss?.dateKey === wb.dateKey ? state : { ...state, worldBoss: wb },
      damageDealt: 0,
      shieldBrokenNow: false,
      summary: '今日创世神护盾已击破，请直接投球收服！',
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

  const formId = `arceus_${wb.plateType}`;
  const bossLevel = Math.min(
    150,
    Math.max(100, Math.round(100 + ((wb.shieldMax - 9000) / (45000 - 9000)) * 50))
  );
  const boss = buildEnemyUnit(493, bossLevel, '世界Boss', { formId });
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
  const nextShieldHp = Math.max(0, wb.shieldHp - damageDealt);
  const shieldBrokenNow = nextShieldHp <= 0 && !wb.shieldBroken;
  const nextAttacksUsed = wb.attacksUsedToday + 1;

  const summary = shieldBrokenNow
    ? `💥 3 回合总计造成 ${damageDealt.toLocaleString()} 伤害，彻底击破【${bossDisplayName}】护盾！获得破盾大奖：至尊宝石+3、星尘+500、大师球+1！`
    : `⚔️ 3 回合总计造成 ${damageDealt.toLocaleString()} 伤害（护盾剩余 ${nextShieldHp.toLocaleString()}/${wb.shieldMax.toLocaleString()}）！获得参与奖：金币+8000、星尘+120、至尊宝石+1。`;

  const nextWb: WorldBossState = {
    ...wb,
    shieldHp: nextShieldHp,
    attacksUsedToday: nextAttacksUsed,
    usedPokemonUidsToday: [...wb.usedPokemonUidsToday, ...dedupedUids],
    shieldBroken: wb.shieldBroken || shieldBrokenNow,
    totalShieldsBroken: wb.totalShieldsBroken + (shieldBrokenNow ? 1 : 0),
    lastBattleLog: summary,
  };

  let nextLogs = pushLog(
    state.logs,
    'raid',
    `🌍 世界Boss（${nextAttacksUsed}/${WORLD_BOSS_MAX_ATTACKS}）：${summary}`,
    now
  );
  if (shieldBrokenNow) {
    nextLogs = pushLog(
      nextLogs,
      'raid',
      `🎉 创世神降临！【${bossDisplayName}】护盾破碎，现可无限免费投球收服（${WORLD_BOSS_PITY_THROWS}投必中）！`,
      now
    );
  }

  const nextState: GameState = {
    ...state,
    coins: state.coins + 8000,
    stardust: state.stardust + 120 + (shieldBrokenNow ? 500 : 0),
    supremeGems: state.supremeGems + 1 + (shieldBrokenNow ? 3 : 0),
    balls: shieldBrokenNow
      ? { ...state.balls, master: (state.balls.master ?? 0) + 1 }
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

  const msg = `💨 【${bossDisplayName}】挣脱了！（今日免费投球 ${nextThrows}/${WORLD_BOSS_PITY_THROWS}${nextThrows === WORLD_BOSS_PITY_THROWS - 1 ? '，下一投必中！' : ''}）`;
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
