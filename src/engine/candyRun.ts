import { getPokemonAbility } from '../data/abilities';
import { POKEDEX } from '../data/pokedex';
import { TYPE_META } from '../data/types';
import type { GameState, LogEntry, OwnedPokemon, PokemonType } from '../types/game';
import { getShinyDexBonus } from './candyFactory';
import { getTodayDateKey } from './missions';
import { calculateDamage, computePokemonStats } from './stats';

const MAX_LOGS = 60;
export const CANDY_RUN_MAX_FLOOR = 400;
export const BLOC_BOSS_MAX_CLEARS_PER_DAY = 3;

let crSeq = 1;
function nextUid(prefix = 'cr'): string {
  crSeq += 1;
  return `${prefix}_${Date.now().toString(36)}_${crSeq}`;
}

function appendLog(
  logs: LogEntry[],
  kind: LogEntry['kind'],
  text: string,
  now: number
): LogEntry[] {
  return [{ id: nextUid('log'), ts: now, kind, text }, ...logs].slice(0, MAX_LOGS);
}

export function isCandyRunUnlocked(state: GameState): boolean {
  return state.clearedRegions.includes('hoenn') || state.defeatedGymIds.length >= 24;
}

const CANDY_ENEMY_POOL = [
  143, 149, 248, 373, 376, 445, 448, 609, 635, 658, 681, 700, 706, 713, 66, 94, 130, 134, 212, 214,
  230, 260, 282, 306, 330, 350, 392, 407, 462, 468, 473, 530, 553, 571, 598, 612, 625, 637,
];

function deterministicRand(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

export interface CandyRunFloorResult {
  state: GameState;
  won: boolean;
  floor: number;
  xlGained: number;
  bigGained: number;
  coinsGained: number;
}

function buildCandyRunEnemy(floor: number, slot: number) {
  const rng = deterministicRand(floor * 997 + slot * 131 + 17);
  const speciesId = CANDY_ENEMY_POOL[Math.floor(rng() * CANDY_ENEMY_POOL.length)];
  const sp = POKEDEX[speciesId] ?? POKEDEX[143];
  const level = Math.min(100, 80 + Math.floor((floor - 1) / 4));
  const enemyRank = floor >= 60 ? Math.min(5, Math.floor((floor - 60) / 35) + 1) : 0;
  const fake: OwnedPokemon = {
    uid: `cr_e_${floor}_${slot}`,
    speciesId,
    level,
    exp: 0,
    shiny: floor % 25 === 0 && slot === 0,
    stars: 1,
    megaId: null,
    supremeRank: 0,
    gemRank: enemyRank,
    caughtAt: 0,
    caughtRegion: 'hoenn',
    locked: false,
  };
  const st = computePokemonStats(fake);
  const hpScale = 0.85 + Math.min(1.6, floor * 0.004);
  return {
    speciesId,
    name: sp.name,
    types: sp.types,
    level,
    rank: enemyRank,
    maxHp: Math.max(40, Math.round(st.maxHp * hpScale)),
    attack: st.attack,
    spAttack: st.spAttack,
    defense: st.defense,
    spDefense: st.spDefense,
    speed: st.speed,
    abilityId: getPokemonAbility(speciesId, sp.types, null, null).id,
  };
}

/** Fight 1 floor of Candy Run (6-mon party vs 6 enemies, scaling Lv.80-100 + enemy Ranks past F60). */
export function fightCandyRunFloor(
  state: GameState,
  rng: () => number = Math.random,
  now: number = Date.now()
): CandyRunFloorResult {
  const cf = state.candyFactory;
  const floor = Math.max(1, Math.min(CANDY_RUN_MAX_FLOOR, cf.candyRunCurrentFloor ?? 1));
  const byUid = new Map(state.collection.map((p) => [p.uid, p]));
  const party = state.partyUids
    .map((id) => byUid.get(id))
    .filter((p): p is OwnedPokemon => Boolean(p))
    .slice(0, 6);

  if (party.length === 0) {
    return { state, won: false, floor, xlGained: 0, bigGained: 0, coinsGained: 0 };
  }

  const shinyDexMult = getShinyDexBonus(state).statMult;
  const pUnits = party.map((mon) => {
    const st = computePokemonStats(mon, 0, shinyDexMult);
    return {
      mon,
      st,
      abilityId: getPokemonAbility(mon.speciesId, st.types, mon.megaId, mon.formId).id,
      hp: st.maxHp,
    };
  });

  const enemies = Array.from({ length: 6 }, (_, i) => buildCandyRunEnemy(floor, i));
  let pIdx = 0;
  let eIdx = 0;
  let eHp = enemies[0].maxHp;
  let rounds = 0;

  while (pIdx < pUnits.length && eIdx < enemies.length && rounds < 240) {
    rounds += 1;
    const pu = pUnits[pIdx];
    const eu = enemies[eIdx];
    const pFirst = pu.st.speed >= eu.speed;

    const pStrike = () => {
      const hit = calculateDamage(
        {
          speciesId: pu.mon.speciesId,
          types: pu.st.types,
          attack: pu.st.attack,
          spAttack: pu.st.spAttack,
          level: pu.mon.level,
          abilityId: pu.abilityId,
        },
        {
          level: eu.level,
          types: eu.types,
          defense: eu.defense,
          spDefense: eu.spDefense,
          abilityId: eu.abilityId,
        },
        'clear',
        1.0,
        rng
      );
      eHp = Math.max(0, eHp - hit.damage);
      if (hit.drainPct > 0) {
        pu.hp = Math.min(pu.st.maxHp, pu.hp + Math.round(hit.damage * hit.drainPct));
      }
    };

    const eStrike = () => {
      const hit = calculateDamage(
        {
          speciesId: eu.speciesId,
          types: eu.types,
          attack: eu.attack,
          spAttack: eu.spAttack,
          level: eu.level,
          abilityId: eu.abilityId,
        },
        {
          level: pu.mon.level,
          types: pu.st.types,
          defense: pu.st.defense,
          spDefense: pu.st.spDefense,
          megaId: pu.mon.megaId,
          abilityId: pu.abilityId,
        },
        'clear',
        0.92,
        rng
      );
      pu.hp = Math.max(0, pu.hp - hit.damage);
    };

    if (pFirst) {
      pStrike();
      if (eHp > 0) eStrike();
    } else {
      eStrike();
      if (pu.hp > 0) pStrike();
    }

    if (eHp <= 0) {
      eIdx += 1;
      if (eIdx < enemies.length) {
        eHp = enemies[eIdx].maxHp;
      }
    }
    if (pu.hp <= 0) {
      pIdx += 1;
    }
  }

  const won = eIdx >= enemies.length;
  if (!won) {
    return {
      won: false,
      floor,
      xlGained: 0,
      bigGained: 0,
      coinsGained: 0,
      state: {
        ...state,
        logs: appendLog(
          state.logs,
          'battle',
          `🍬 糖果工厂第 ${floor} 层挑战失利（击败 ${eIdx}/6），调整阵容或升阶后再战！`,
          now
        ),
      },
    };
  }

  const xlGained = floor >= 20 ? 2 : 1;
  const bigGained = floor % 10 === 0 ? 2 : floor % 5 === 0 ? 1 : 0;
  const coinsGained = 15_000 + floor * 2_500;
  const nextFloor = Math.min(CANDY_RUN_MAX_FLOOR, floor + 1);
  const nextBest = Math.max(cf.candyRunBestFloor ?? 0, floor);

  return {
    won: true,
    floor,
    xlGained,
    bigGained,
    coinsGained,
    state: {
      ...state,
      coins: state.coins + coinsGained,
      candyFactory: {
        ...cf,
        candyRunCurrentFloor: nextFloor,
        candyRunBestFloor: nextBest,
        expCandiesXL: (cf.expCandiesXL ?? 0) + xlGained,
        expCandiesBig: (cf.expCandiesBig ?? 0) + bigGained,
      },
      logs: appendLog(
        state.logs,
        'system',
        `🍬 糖果工厂通关第 ${floor} 层！获得 XL糖果×${xlGained}${bigGained > 0 ? ` · BIG糖果×${bigGained}` : ''} · +${coinsGained.toLocaleString()}金`,
        now
      ),
    },
  };
}

/** Blitz up to `floors` consecutive Candy Run floors until first loss. */
export function climbCandyRunBatch(
  state: GameState,
  floors = 10,
  rng: () => number = Math.random,
  now: number = Date.now()
): { state: GameState; cleared: number; xlGained: number; bigGained: number } {
  let cur = state;
  let cleared = 0;
  let xlGained = 0;
  let bigGained = 0;
  for (let i = 0; i < Math.max(1, Math.min(20, Math.floor(floors))); i += 1) {
    const res = fightCandyRunFloor(cur, rng, now + i * 10);
    cur = res.state;
    if (!res.won) break;
    cleared += 1;
    xlGained += res.xlGained;
    bigGained += res.bigGained;
  }
  return { state: cur, cleared, xlGained, bigGained };
}

export interface BlocBossDef {
  dateKey: string;
  name: string;
  flavorLabel: string;
  favoredStatIdx: 1 | 2 | 3 | 4 | 5;
  bossType: PokemonType;
  speciesIds: number[];
}

const BLOC_BOSS_ROTATION: Array<{
  name: string;
  flavorLabel: string;
  favoredStatIdx: 1 | 2 | 3 | 4 | 5;
  bossType: PokemonType;
  speciesIds: number[];
}> = [
  { name: '麻辣糖霜领主', flavorLabel: '辣味 · 物攻+20%', favoredStatIdx: 1, bossType: 'fire', speciesIds: [143, 317, 685] },
  { name: '酸柠檬果冻王', flavorLabel: '酸味 · 物防+20%', favoredStatIdx: 2, bossType: 'electric', speciesIds: [584, 685, 242] },
  { name: '清涩蓝莓大亨', flavorLabel: '涩味 · 特攻+20%', favoredStatIdx: 3, bossType: 'ice', speciesIds: [584, 468, 700] },
  { name: '黑巧苦味巨匠', flavorLabel: '苦味 · 特防+20%', favoredStatIdx: 4, bossType: 'dark', speciesIds: [143, 598, 685] },
  { name: '蜜糖棉花公爵', flavorLabel: '甜味 · 速度+20%', favoredStatIdx: 5, bossType: 'fairy', speciesIds: [685, 36, 700] },
];

export function getTodayBlocBoss(now: number = Date.now()): BlocBossDef {
  const dateKey = getTodayDateKey(now);
  let hash = 0;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  const tpl = BLOC_BOSS_ROTATION[hash % BLOC_BOSS_ROTATION.length];
  return { dateKey, ...tpl };
}

export function pickRecommendedBlocBossTeam(
  state: GameState,
  now: number = Date.now()
): string[] {
  const boss = getTodayBlocBoss(now);
  const shinyDexMult = getShinyDexBonus(state).statMult;
  return [...state.collection]
    .sort((a, b) => {
      const sa = computePokemonStats(a, 0, shinyDexMult);
      const sb = computePokemonStats(b, 0, shinyDexMult);
      const boostA = (a.tastePoints?.[boss.favoredStatIdx - 1] ?? 0) > 0 ? 1.2 : 1.0;
      const boostB = (b.tastePoints?.[boss.favoredStatIdx - 1] ?? 0) > 0 ? 1.2 : 1.0;
      return sb.power * boostB - sa.power * boostA;
    })
    .slice(0, 10)
    .map((m) => m.uid);
}

/** 10-mon Confectionery Boss battle (max 3 clears/day): drops coins + Rainbow Pokéblock + MVP taste pts. */
export function challengeBlocBoss(
  state: GameState,
  teamUids?: string[],
  rng: () => number = Math.random,
  now: number = Date.now()
): { state: GameState; won: boolean; clearsLeft: number; rainbowGained: number; mvpName: string } {
  const boss = getTodayBlocBoss(now);
  const cf = state.candyFactory;
  const usedToday = cf.blocBossDateKey === boss.dateKey ? (cf.blocBossClearsToday ?? 0) : 0;
  if (usedToday >= BLOC_BOSS_MAX_CLEARS_PER_DAY) {
    return { state, won: false, clearsLeft: 0, rainbowGained: 0, mvpName: '' };
  }

  const uids = (teamUids && teamUids.length > 0 ? teamUids : pickRecommendedBlocBossTeam(state, now)).slice(0, 10);
  const byUid = new Map(state.collection.map((p) => [p.uid, p]));
  const team = uids
    .map((id) => byUid.get(id))
    .filter((p): p is OwnedPokemon => Boolean(p));
  if (team.length === 0) {
    return { state, won: false, clearsLeft: BLOC_BOSS_MAX_CLEARS_PER_DAY - usedToday, rainbowGained: 0, mvpName: '' };
  }

  const shinyDexMult = getShinyDexBonus(state).statMult;
  let totalDmg = 0;
  let mvp = team[0];
  let mvpDmg = 0;
  for (const mon of team) {
    const st = computePokemonStats(mon, 0, shinyDexMult);
    const hasTaste = (mon.tastePoints?.[boss.favoredStatIdx - 1] ?? 0) > 0;
    const dmg = Math.round(st.power * (hasTaste ? 1.2 : 1.0) * (0.9 + rng() * 0.2));
    totalDmg += dmg;
    if (dmg > mvpDmg) {
      mvpDmg = dmg;
      mvp = mon;
    }
  }

  const bossHp = 10_000;
  const won = totalDmg >= bossHp;
  const mvpName = POKEDEX[mvp.speciesId]?.name ?? `#${mvp.speciesId}`;
  const nextUsed = usedToday + 1;
  const clearsLeft = Math.max(0, BLOC_BOSS_MAX_CLEARS_PER_DAY - nextUsed);

  if (!won) {
    return {
      won: false,
      clearsLeft,
      rainbowGained: 0,
      mvpName,
      state: {
        ...state,
        candyFactory: {
          ...cf,
          blocBossDateKey: boss.dateKey,
          blocBossClearsToday: nextUsed,
        },
        logs: appendLog(
          state.logs,
          'battle',
          `🧁 【${boss.name}】总伤害 ${totalDmg.toLocaleString()}/${bossHp.toLocaleString()}，未击破（今日剩 ${clearsLeft} 次）`,
          now
        ),
      },
    };
  }

  const coinsReward = 65_000;
  const rainbowGained = 1;
  // Also grant MVP +5 free taste points on boss favored stat if under cap & < 2 raised stats
  const nextCollection = state.collection.map((p) => {
    if (p.uid !== mvp.uid) return p;
    const tp: [number, number, number, number, number] = [
      p.tastePoints?.[0] ?? 0,
      p.tastePoints?.[1] ?? 0,
      p.tastePoints?.[2] ?? 0,
      p.tastePoints?.[3] ?? 0,
      p.tastePoints?.[4] ?? 0,
    ];
    const idx = boss.favoredStatIdx - 1;
    const othersRaised = tp.filter((v, i) => v > 0 && i !== idx).length;
    if (tp[idx] < 25 && (tp[idx] > 0 || othersRaised < 2)) {
      tp[idx] = Math.min(25, tp[idx] + 5);
    }
    return { ...p, tastePoints: tp };
  });

  return {
    won: true,
    clearsLeft,
    rainbowGained,
    mvpName,
    state: {
      ...state,
      coins: state.coins + coinsReward,
      collection: nextCollection,
      candyFactory: {
        ...cf,
        blocBossDateKey: boss.dateKey,
        blocBossClearsToday: nextUsed,
        rainbowPokeblocks: (cf.rainbowPokeblocks ?? 0) + rainbowGained,
      },
      logs: appendLog(
        state.logs,
        'raid',
        `🧁 击败甜点 Boss【${boss.name}】（${TYPE_META[boss.bossType].name}系）！获得 🌈彩虹方块×1 · +${coinsReward.toLocaleString()}金 · MVP【${mvpName}】口味提升`,
        now
      ),
    },
  };
}
