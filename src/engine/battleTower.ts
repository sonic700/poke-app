import { getPokemonAbility } from '../data/abilities';
import { MEGA_FORMS, POKEDEX, POKEDEX_LIST, type PokemonSpecies } from '../data/pokedex';
import { getShinyDexBonus } from './candyFactory';
import type {
  BallId,
  BattleTowerRunState,
  BattleTowerState,
  BerryId,
  DaycareState,
  EggItem,
  GameState,
  LogEntry,
  OwnedPokemon,
  PokemonType,
} from '../types/game';
import {
  calculateDamage,
  computePokemonStats,
  getCurrentLevelCap,
  type ComputedPokemonStats,
} from './stats';

const MAX_LOGS = 60;
const MAX_EGGS = 6;
const MAX_TOWER_LEVEL = 250;

const SHINY_EGG_POOL = [1, 4, 7, 147, 246, 371, 374, 443, 447, 633, 656, 704, 133];

export interface TowerMilestone {
  floor: number;
  label: string;
  bp: number;
  stardust: number;
  masterBall?: number;
  supremeGems?: number;
  shinyEgg?: boolean;
}

export const TOWER_MILESTONES: TowerMilestone[] = [
  { floor: 10, label: '+40 BP, +60 星尘', bp: 40, stardust: 60 },
  { floor: 25, label: '+80 BP, +120 星尘, +1 💠', bp: 80, stardust: 120, supremeGems: 1 },
  { floor: 50, label: '+120 BP, +200 星尘, +1 大师球', bp: 120, stardust: 200, masterBall: 1 },
  { floor: 80, label: '+180 BP, +350 星尘, +1 ✨必闪蛋', bp: 180, stardust: 350, shinyEgg: true },
  {
    floor: 150,
    label: '+280 BP, +500 星尘, +2 💠, +1 ✨必闪蛋',
    bp: 280,
    stardust: 500,
    supremeGems: 2,
    shinyEgg: true,
  },
  {
    floor: 200,
    label: '+450 BP, +900 星尘, +3 💠, +1 ✨必闪蛋',
    bp: 450,
    stardust: 900,
    supremeGems: 3,
    shinyEgg: true,
  },
];

export interface BpShopItem {
  id: 'rare_candy' | 'golden_razz_3' | 'starf_3' | 'supreme_gem' | 'master_ball' | 'shiny_egg';
  name: string;
  icon: string;
  cost: number;
  desc: string;
}

export const BP_SHOP_ITEMS: BpShopItem[] = [
  {
    id: 'rare_candy',
    name: '神奇糖果',
    icon: '🍬',
    cost: 30,
    desc: '队伍最低等级宝可梦直接 +1 级（受当前徽章上限限制）',
  },
  {
    id: 'golden_razz_3',
    name: '金蔓莓果 ×3',
    icon: '🍍',
    cost: 40,
    desc: '获得 3 个金蔓莓果，大幅提升捕获率（传说战亦生效）',
  },
  {
    id: 'starf_3',
    name: '星桃果 ×3',
    icon: '⭐',
    cost: 55,
    desc: '获得 3 个星桃果，野生遭遇闪光概率 ×2.0',
  },
  {
    id: 'supreme_gem',
    name: '至尊宝石 ×1',
    icon: '💠',
    cost: 90,
    desc: '强化传说 Mega 宝可梦（每阶全属性 +8%）',
  },
  {
    id: 'master_ball',
    name: '大师球 ×1',
    icon: '🔮',
    cost: 140,
    desc: '100% 必中捕获任意野生或传说宝可梦',
  },
  {
    id: 'shiny_egg',
    name: '✨必闪奇迹蛋 ×1',
    icon: '🥚',
    cost: 180,
    desc: '随机御三家/准神/伊布必闪蛋，直接加入孵蛋箱（满 6 枚不可购）',
  },
];

interface TowerBossDef {
  speciesId: number;
  megaId?: string;
}

const EARLY_BOSSES: TowerBossDef[] = [
  { speciesId: 18, megaId: 'mega_pidgeot' },
  { speciesId: 65, megaId: 'mega_alakazam' },
  { speciesId: 80, megaId: 'mega_slowbro' },
  { speciesId: 94, megaId: 'mega_gengar' },
  { speciesId: 142, megaId: 'mega_aerodactyl' },
  { speciesId: 144 },
  { speciesId: 145 },
  { speciesId: 146 },
];

const MID_BOSSES: TowerBossDef[] = [
  { speciesId: 6, megaId: 'mega_charizard_x' },
  { speciesId: 130, megaId: 'mega_gyarados' },
  { speciesId: 248, megaId: 'mega_tyranitar' },
  { speciesId: 257, megaId: 'mega_blaziken' },
  { speciesId: 373, megaId: 'mega_salamence' },
  { speciesId: 376, megaId: 'mega_metagross' },
  { speciesId: 445, megaId: 'mega_garchomp' },
  { speciesId: 448, megaId: 'mega_lucario' },
  { speciesId: 243 },
  { speciesId: 245 },
  { speciesId: 249 },
  { speciesId: 250 },
];

const HIGH_BOSSES: TowerBossDef[] = [
  { speciesId: 150, megaId: 'mega_mewtwo_x' },
  { speciesId: 150, megaId: 'mega_mewtwo_y' },
  { speciesId: 380, megaId: 'mega_latias' },
  { speciesId: 381, megaId: 'mega_latios' },
  { speciesId: 384, megaId: 'mega_rayquaza' },
  { speciesId: 719, megaId: 'mega_diancie' },
  { speciesId: 382 },
  { speciesId: 383 },
  { speciesId: 483 },
  { speciesId: 484 },
  { speciesId: 487 },
  { speciesId: 493 },
  { speciesId: 643 },
  { speciesId: 644 },
  { speciesId: 646 },
  { speciesId: 716 },
  { speciesId: 717 },
  { speciesId: 718 },
];

interface TowerEnemy {
  speciesId: number;
  name: string;
  types: PokemonType[];
  level: number;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  spAttack: number;
  spDefense: number;
  speed: number;
  megaId?: string | null;
  shiny?: boolean;
  isBoss: boolean;
  bonusMult: number;
}

const statsFn: (
  p: OwnedPokemon,
  eliteTier?: number,
  shinyDexMult?: number
) => ComputedPokemonStats = computePokemonStats;

function getStats(
  p: OwnedPokemon,
  eliteTier: number,
  shinyDexMult = 1
): ComputedPokemonStats {
  return statsFn(p, eliteTier, shinyDexMult);
}

let towerUidSeq = 1;
function makeTowerUid(prefix: string, now: number): string {
  towerUidSeq += 1;
  return `${prefix}_${now.toString(36)}_${towerUidSeq}`;
}

function appendLog(
  logs: LogEntry[],
  kind: LogEntry['kind'],
  text: string,
  now: number
): LogEntry[] {
  const safeLogs = Array.isArray(logs) ? logs : [];
  const next = [{ id: makeTowerUid('btlog', now), ts: now, kind, text }, ...safeLogs];
  return next.length > MAX_LOGS ? next.slice(0, MAX_LOGS) : next;
}

function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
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

export function getCurrentWeekKey(now = Date.now()): string {
  const shifted = new Date(now + 8 * 60 * 60 * 1000);
  const d = new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function ensureBattleTower(state: GameState): BattleTowerState {
  const bt = state.battleTower;
  return {
    bp: bt?.bp ?? 0,
    bestFloor: bt?.bestFloor ?? 0,
    weekKey: bt?.weekKey,
    weeklyBestFloor: bt?.weeklyBestFloor ?? 0,
    claimedMilestones: Array.isArray(bt?.claimedMilestones) ? [...bt.claimedMilestones] : [],
    activeRun: bt?.activeRun
      ? {
          floor: bt.activeRun.floor,
          rosterUids: [...bt.activeRun.rosterUids],
          rosterHp: { ...bt.activeRun.rosterHp },
          emergencyHealUsed: Boolean(bt.activeRun.emergencyHealUsed),
          lastLog: bt.activeRun.lastLog ?? '',
        }
      : null,
  };
}

function ensureDaycare(state: GameState): DaycareState {
  const dc = state.daycare;
  return {
    slotUids: Array.isArray(dc?.slotUids) ? [...dc.slotUids] : [],
    unlockedSlots: dc?.unlockedSlots,
    dittoUid: dc?.dittoUid ?? null,
    helperUids: Array.isArray(dc?.helperUids) ? [...dc.helperUids] : [],
    candyTimersMs: dc?.candyTimersMs ? { ...dc.candyTimersMs } : undefined,
    eggProgressBattles: dc?.eggProgressBattles ?? 0,
    eggs: Array.isArray(dc?.eggs) ? [...dc.eggs] : [],
    totalHatched: dc?.totalHatched ?? 0,
  };
}

function createShinyEgg(rng: () => number, now: number): EggItem {
  const idx = Math.min(
    SHINY_EGG_POOL.length - 1,
    Math.max(0, Math.floor(rng() * SHINY_EGG_POOL.length))
  );
  return {
    id: makeTowerUid('egg', now),
    kind: 'shiny',
    speciesId: SHINY_EGG_POOL[idx],
    steps: 0,
    stepsRequired: 24,
    createdAt: now,
    guaranteedShiny: true,
  };
}

function pickRandom<T>(list: T[], rng: () => number): T {
  const idx = Math.min(list.length - 1, Math.max(0, Math.floor(rng() * list.length)));
  return list[idx];
}

const NON_LEGENDARY_POOL: PokemonSpecies[] = POKEDEX_LIST.filter(
  (sp) => !sp.isLegendary && !sp.isMythical
);
const POOL_EARLY = NON_LEGENDARY_POOL.filter((sp) => sp.bst >= 260 && sp.bst <= 460);
const POOL_MID = NON_LEGENDARY_POOL.filter((sp) => sp.bst >= 380 && sp.bst <= 540);
const POOL_HIGH = NON_LEGENDARY_POOL.filter((sp) => sp.bst >= 450 && sp.bst <= 600);
const POOL_ELITE = NON_LEGENDARY_POOL.filter((sp) => sp.bst >= 490 && sp.bst <= 600);

function buildTowerEnemy(
  speciesId: number,
  level: number,
  options: { megaId?: string; hpMult: number; isBoss: boolean; bonusMult: number; shiny?: boolean }
): TowerEnemy {
  const safeLevel = Math.max(1, Math.min(MAX_TOWER_LEVEL, level));
  const sp = POKEDEX[speciesId] ?? POKEDEX[25];
  const mega = options.megaId ? MEGA_FORMS[options.megaId] : null;
  const isShiny = Boolean(options.shiny);
  const shinyStatMult = isShiny ? 1.15 : 1;
  const fakeMon: OwnedPokemon = {
    uid: 'bt_enemy',
    speciesId,
    level: safeLevel,
    exp: 0,
    shiny: false,
    stars: 1,
    megaId: mega ? mega.id : null,
    supremeRank: 0,
    caughtAt: 0,
    caughtRegion: 'kanto',
    locked: false,
  };
  const st = getStats(fakeMon, 0);
  const maxHp = Math.max(24, Math.round(st.maxHp * options.hpMult * shinyStatMult));
  return {
    speciesId,
    name: mega ? mega.name : sp.name,
    types: mega ? mega.types : sp.types,
    level: safeLevel,
    hp: maxHp,
    maxHp,
    attack: Math.round(st.attack * shinyStatMult),
    defense: Math.round(st.defense * shinyStatMult),
    spAttack: Math.round(st.spAttack * shinyStatMult),
    spDefense: Math.round(st.spDefense * shinyStatMult),
    speed: Math.round(st.speed * shinyStatMult),
    megaId: mega ? mega.id : null,
    shiny: isShiny,
    isBoss: options.isBoss,
    bonusMult: options.bonusMult,
  };
}

function buildFloorEnemies(floor: number, rngOrWeekKey: (() => number) | string): TowerEnemy[] {
  const rng =
    typeof rngOrWeekKey === 'string'
      ? mulberry32(hashSeed(`${rngOrWeekKey}:${floor}`))
      : rngOrWeekKey;
  const isBossFloor = floor % 10 === 0;
  const baseLevel = Math.min(MAX_TOWER_LEVEL, Math.round(12 + floor * 1.15));
  const endlessScale = floor > 200 ? 1 + (floor - 200) * 0.015 : 1;

  const teamSize = floor >= 25 ? 3 : floor >= 8 ? 2 : 1;
  const regularCount = isBossFloor ? Math.max(0, teamSize - 1) : teamSize;
  const shinyTarget =
    floor >= 221 ? 3 : floor >= 211 ? 2 : floor >= 201 ? 1 : 0;
  const totalCount = regularCount + (isBossFloor ? 1 : 0);
  const shinyStartIdx = Math.max(0, totalCount - Math.min(totalCount, shinyTarget));

  const pool =
    floor < 15
      ? POOL_EARLY
      : floor < 40
        ? POOL_MID
        : floor < 80
          ? POOL_HIGH
          : POOL_ELITE;
  const regularHpMult =
    (floor <= 15 ? 0.85 : floor <= 50 ? 0.95 : floor <= 100 ? 1.0 : 1.05) * endlessScale;

  const enemies: TowerEnemy[] = [];
  for (let i = 0; i < regularCount; i += 1) {
    const sp = pickRandom(pool.length > 0 ? pool : POKEDEX_LIST, rng);
    enemies.push(
      buildTowerEnemy(sp.id, baseLevel, {
        hpMult: regularHpMult,
        isBoss: false,
        bonusMult: endlessScale,
        shiny: i >= shinyStartIdx,
      })
    );
  }

  if (isBossFloor) {
    const bossPool = floor <= 30 ? EARLY_BOSSES : floor <= 90 ? MID_BOSSES : HIGH_BOSSES;
    const boss = pickRandom(bossPool, rng);
    const bossLevel = Math.min(MAX_TOWER_LEVEL, baseLevel + (floor >= 50 ? 2 : 0));
    const bossHpMult = (floor <= 30 ? 1.3 : floor <= 90 ? 1.45 : 1.6) * endlessScale;
    enemies.push(
      buildTowerEnemy(boss.speciesId, bossLevel, {
        megaId: boss.megaId,
        hpMult: bossHpMult,
        isBoss: true,
        bonusMult: endlessScale,
        shiny: regularCount >= shinyStartIdx,
      })
    );
  }

  return enemies;
}

function getFloorBpReward(floor: number): number {
  return 5 + Math.floor(floor / 5) * 2 + (floor % 10 === 0 ? 15 : 0);
}

function countAlive(run: BattleTowerRunState): number {
  let alive = 0;
  for (const uid of run.rosterUids) {
    if ((run.rosterHp[uid] ?? 0) > 0) alive += 1;
  }
  return alive;
}

export function startBattleTowerRun(state: GameState, now = Date.now()): GameState {
  const bt = ensureBattleTower(state);
  const weekKey = getCurrentWeekKey(now);
  const weekChanged = bt.weekKey !== weekKey;
  const nextClaimedMilestones = weekChanged ? [] : bt.claimedMilestones;
  const nextWeeklyBestFloor = weekChanged ? 0 : (bt.weeklyBestFloor ?? 0);
  const eliteTier = state.elite?.highestTierCleared ?? 0;
  const shinyDexMult = getShinyDexBonus(state).statMult;

  const sorted = [...state.collection].sort((a, b) => {
    const diff =
      getStats(b, eliteTier, shinyDexMult).power - getStats(a, eliteTier, shinyDexMult).power;
    return diff !== 0 ? diff : a.uid.localeCompare(b.uid);
  });

  const rosterUids: string[] = [];
  const rosterHp: Record<string, number> = {};
  for (const mon of sorted) {
    rosterUids.push(mon.uid);
    rosterHp[mon.uid] = getStats(mon, eliteTier, shinyDexMult).maxHp;
  }

  const lastLog =
    rosterUids.length > 0
      ? `已编组全箱 ${rosterUids.length} 只宝可梦，准备迎战第 1 层！`
      : '暂无可出战宝可梦，请先前往野外捕捉！';

  let logs = state.logs;
  if (weekChanged) {
    logs = appendLog(
      logs,
      'system',
      `📅 对战塔新周轮换（${weekKey}），本周里程碑奖励（含 80/150/200 层✨必闪蛋）已重置！`,
      now
    );
  }
  if (rosterUids.length > 0) {
    logs = appendLog(logs, 'battle', `🗼 开启对战塔车轮战（出战 ${rosterUids.length} 只）`, now);
  }

  return {
    ...state,
    battleTower: {
      ...bt,
      weekKey,
      weeklyBestFloor: nextWeeklyBestFloor,
      claimedMilestones: nextClaimedMilestones,
      activeRun: {
        floor: 1,
        rosterUids,
        rosterHp,
        emergencyHealUsed: false,
        lastLog,
      },
    },
    logs,
  };
}

export function fightBattleTowerFloor(
  state: GameState,
  rng: () => number = Math.random,
  now = Date.now()
): {
  state: GameState;
  won: boolean;
  defeatedAll: boolean;
  bpGained: number;
  floorCleared: number;
} {
  let working = state;
  if (!working.battleTower?.activeRun) {
    working = startBattleTowerRun(working, now);
  }

  const bt = ensureBattleTower(working);
  const run = bt.activeRun;
  if (!run || run.rosterUids.length === 0) {
    return {
      state: {
        ...working,
        battleTower: { ...bt, activeRun: null },
        logs: appendLog(working.logs, 'battle', '🗼 对战塔无可出战宝可梦，挑战结束。', now),
      },
      won: false,
      defeatedAll: true,
      bpGained: 0,
      floorCleared: 0,
    };
  }

  const eliteTier = working.elite?.highestTierCleared ?? 0;
  const shinyDexMult = getShinyDexBonus(working).statMult;
  const monMap = new Map<string, OwnedPokemon>(working.collection.map((p) => [p.uid, p]));
  const rosterHp: Record<string, number> = { ...run.rosterHp };
  const floor = Math.max(1, run.floor);
  const weekKey = bt.weekKey ?? getCurrentWeekKey(now);
  const enemies = buildFloorEnemies(floor, weekKey);
  const bossUnit = enemies.find((e) => e.isBoss) ?? null;
  const hasShinyEnemy = enemies.some((e) => e.shiny);

  let playerIdx = 0;
  while (
    playerIdx < run.rosterUids.length &&
    ((rosterHp[run.rosterUids[playerIdx]] ?? 0) <= 0 || !monMap.has(run.rosterUids[playerIdx]))
  ) {
    playerIdx += 1;
  }

  let enemyIdx = 0;

  while (playerIdx < run.rosterUids.length && enemyIdx < enemies.length) {
    const uid = run.rosterUids[playerIdx];
    const mon = monMap.get(uid);
    if (!mon) {
      rosterHp[uid] = 0;
      playerIdx += 1;
      continue;
    }

    const pStats = getStats(mon, eliteTier, shinyDexMult);
    let pHp = Math.min(pStats.maxHp, rosterHp[uid] ?? 0);
    if (pHp <= 0) {
      playerIdx += 1;
      continue;
    }

    const enemy = enemies[enemyIdx];
    const playerAbility = getPokemonAbility(
      mon.speciesId,
      pStats.types,
      mon.megaId,
      mon.formId
    ).id;
    const enemyAbility = getPokemonAbility(
      enemy.speciesId,
      enemy.types,
      enemy.megaId
    ).id;
    let rounds = 0;
    const maxRounds = 200;

    while (pHp > 0 && enemy.hp > 0 && rounds < maxRounds) {
      rounds += 1;
      const playerFirst = pStats.speed >= enemy.speed;

      const playerStrike = () => {
        const hit = calculateDamage(
          {
            speciesId: mon.speciesId,
            types: pStats.types,
            attack: pStats.attack,
            spAttack: pStats.spAttack,
            level: mon.level,
            abilityId: playerAbility,
          },
          {
            level: enemy.level,
            types: enemy.types,
            defense: enemy.defense,
            spDefense: enemy.spDefense,
            megaId: enemy.megaId,
            abilityId: enemyAbility,
          },
          'clear',
          1.0,
          rng
        );
        enemy.hp = Math.max(0, enemy.hp - hit.damage);
        if (hit.drainPct > 0 && enemy.hp >= 0) {
          pHp = Math.min(pStats.maxHp, pHp + Math.round(hit.damage * hit.drainPct));
        }
      };

      const enemyStrike = () => {
        const hit = calculateDamage(
          {
            speciesId: enemy.speciesId,
            types: enemy.types,
            attack: enemy.attack,
            spAttack: enemy.spAttack,
            level: enemy.level,
            abilityId: enemyAbility,
          },
          {
            level: mon.level,
            types: pStats.types,
            defense: pStats.defense,
            spDefense: pStats.spDefense,
            megaId: mon.megaId,
            abilityId: playerAbility,
          },
          'clear',
          enemy.bonusMult,
          rng
        );
        pHp = Math.max(0, pHp - hit.damage);
      };

      if (playerFirst) {
        playerStrike();
        if (enemy.hp > 0) enemyStrike();
      } else {
        enemyStrike();
        if (pHp > 0) playerStrike();
      }
    }

    if (rounds >= maxRounds && pHp > 0 && enemy.hp > 0) {
      const enemyPower = Math.round(
        enemy.maxHp * 0.75 + enemy.attack * 1.85 + enemy.defense * 1.15 + enemy.speed * 0.65
      );
      if (pStats.power >= enemyPower) {
        enemy.hp = 0;
      } else {
        pHp = 0;
      }
    }

    rosterHp[uid] = pHp;
    if (enemy.hp <= 0) {
      enemyIdx += 1;
    }
    if (pHp <= 0) {
      playerIdx += 1;
      while (
        playerIdx < run.rosterUids.length &&
        ((rosterHp[run.rosterUids[playerIdx]] ?? 0) <= 0 || !monMap.has(run.rosterUids[playerIdx]))
      ) {
        playerIdx += 1;
      }
    }
  }

  // Player cleared all enemies on this floor
  if (enemyIdx >= enemies.length) {
    const floorBp = getFloorBpReward(floor);
    let totalBpGained = floorBp;
    let nextBp = bt.bp + floorBp;
    const nextBest = Math.max(bt.bestFloor, floor);
    const nextWeeklyBest = Math.max(bt.weeklyBestFloor ?? 0, floor);
    let nextStardust = working.stardust ?? 0;
    let nextSupremeGems = working.supremeGems ?? 0;
    const nextBalls: Record<BallId, number> = { ...working.balls };
    const nextClaimed = [...bt.claimedMilestones];
    const nextDaycare = ensureDaycare(working);
    const milestoneNotes: string[] = [];
    let logs = working.logs;

    for (const ms of TOWER_MILESTONES) {
      if (floor >= ms.floor && !nextClaimed.includes(ms.floor)) {
        nextClaimed.push(ms.floor);
        nextBp += ms.bp;
        totalBpGained += ms.bp;
        nextStardust += ms.stardust;
        if (ms.masterBall) {
          nextBalls.master = (nextBalls.master ?? 0) + ms.masterBall;
        }
        if (ms.supremeGems) {
          nextSupremeGems += ms.supremeGems;
        }
        let eggNote = '';
        if (ms.shinyEgg) {
          if (nextDaycare.eggs.length < MAX_EGGS) {
            const egg = createShinyEgg(rng, now);
            nextDaycare.eggs = [...nextDaycare.eggs, egg];
            eggNote = '，+1 ✨必闪蛋';
          } else {
            nextStardust += 200;
            eggNote = '（孵蛋箱已满，必闪蛋折算 +200 星尘）';
          }
        }
        milestoneNotes.push(`${ms.floor}F`);
        logs = appendLog(
          logs,
          ms.shinyEgg ? 'shiny' : 'battle',
          `🏆 对战塔达成第 ${ms.floor} 层里程碑！领取 ${ms.label}${eggNote}`,
          now
        );
      }
    }

    const updatedRun: BattleTowerRunState = {
      floor: floor + 1,
      rosterUids: run.rosterUids,
      rosterHp,
      emergencyHealUsed: run.emergencyHealUsed,
      lastLog: '',
    };
    const aliveAfter = countAlive(updatedRun);
    const shinyTag = hasShinyEnemy ? ' · ✨异色强敌' : '';
    const bossTag = bossUnit ? `（Boss：${bossUnit.name}）` : '';
    const msTag = milestoneNotes.length > 0 ? ` · 里程碑 ${milestoneNotes.join('/')}` : '';
    updatedRun.lastLog = `攻克第 ${floor} 层${bossTag}${shinyTag}！存活 ${aliveAfter}/${run.rosterUids.length}，+${totalBpGained} BP${msTag}`;

    if ((bossUnit || hasShinyEnemy) && milestoneNotes.length === 0) {
      logs = appendLog(
        logs,
        hasShinyEnemy ? 'shiny' : 'battle',
        bossUnit
          ? `🗼 击破对战塔第 ${floor} 层 Boss「${bossUnit.name}」${shinyTag}！+${floorBp} BP`
          : `🗼 攻克对战塔第 ${floor} 层（✨异色强敌）！+${floorBp} BP`,
        now
      );
    }

    return {
      state: {
        ...working,
        stardust: nextStardust,
        supremeGems: nextSupremeGems,
        balls: nextBalls,
        daycare: nextDaycare,
        battleTower: {
          bp: nextBp,
          bestFloor: nextBest,
          weekKey,
          weeklyBestFloor: nextWeeklyBest,
          claimedMilestones: nextClaimed,
          activeRun: updatedRun,
        },
        logs,
      },
      won: true,
      defeatedAll: false,
      bpGained: totalBpGained,
      floorCleared: floor,
    };
  }

  // All roster Pokémon fainted
  const shinyLossTag = hasShinyEnemy ? ' · ✨异色强敌' : '';
  const lossMsg = `🗼 对战塔止步第 ${floor} 层${bossUnit ? `（Boss：${bossUnit.name}）` : ''}${shinyLossTag}，历史最高第 ${bt.bestFloor} 层。`;
  return {
    state: {
      ...working,
      battleTower: {
        ...bt,
        activeRun: null,
      },
      logs: appendLog(working.logs, 'battle', lossMsg, now),
    },
    won: false,
    defeatedAll: true,
    bpGained: 0,
    floorCleared: 0,
  };
}

export function climbBattleTowerBatch(
  state: GameState,
  maxFloors = 10,
  rng: () => number = Math.random,
  now = Date.now()
): GameState {
  const limit = Math.max(0, Math.floor(maxFloors));
  if (limit === 0) return state;

  let current = state;
  let cleared = 0;
  let totalBp = 0;
  let lastClearedFloor = 0;
  let stoppedOnLoss = false;

  for (let i = 0; i < limit; i += 1) {
    const res = fightBattleTowerFloor(current, rng, now);
    current = res.state;
    if (!res.won || res.defeatedAll) {
      stoppedOnLoss = true;
      break;
    }
    cleared += 1;
    totalBp += res.bpGained;
    lastClearedFloor = res.floorCleared;
  }

  if (cleared > 0 && current.battleTower?.activeRun) {
    const bt = ensureBattleTower(current);
    const active = bt.activeRun!;
    const summary = `⚡ 连爬 ${cleared} 层至第 ${lastClearedFloor} 层，存活 ${countAlive(active)}/${active.rosterUids.length}，共获 +${totalBp} BP`;
    return {
      ...current,
      battleTower: {
        ...bt,
        activeRun: {
          ...active,
          lastLog: summary,
        },
      },
      logs: appendLog(current.logs, 'battle', `🗼 ${summary}`, now),
    };
  }

  if (cleared > 0 && stoppedOnLoss) {
    return {
      ...current,
      logs: appendLog(
        current.logs,
        'battle',
        `🗼 连爬结算：攻克 ${cleared} 层，累计 +${totalBp} BP`,
        now
      ),
    };
  }

  return current;
}

export function useTowerEmergencyHeal(state: GameState): GameState {
  const bt = ensureBattleTower(state);
  const run = bt.activeRun;
  if (!run || run.emergencyHealUsed) return state;

  const eliteTier = state.elite?.highestTierCleared ?? 0;
  const shinyDexMult = getShinyDexBonus(state).statMult;
  const monMap = new Map<string, OwnedPokemon>(state.collection.map((p) => [p.uid, p]));
  const nextHp: Record<string, number> = { ...run.rosterHp };
  let healedCount = 0;

  for (const uid of run.rosterUids) {
    const cur = nextHp[uid] ?? 0;
    if (cur <= 0) {
      nextHp[uid] = 0;
      continue;
    }
    const mon = monMap.get(uid);
    const maxHp = mon ? getStats(mon, eliteTier, shinyDexMult).maxHp : cur;
    nextHp[uid] = Math.min(maxHp, cur + Math.round(maxHp * 0.5));
    healedCount += 1;
  }

  if (healedCount === 0) return state;

  const now = Date.now();
  const msg = `💊 急救生效！为 ${healedCount} 只存活宝可梦恢复 50% 最大HP`;
  return {
    ...state,
    battleTower: {
      ...bt,
      activeRun: {
        ...run,
        rosterHp: nextHp,
        emergencyHealUsed: true,
        lastLog: msg,
      },
    },
    logs: appendLog(state.logs, 'system', `🗼 ${msg}`, now),
  };
}

export function buyBpShopItem(
  state: GameState,
  itemId: string,
  rng: () => number = Math.random,
  now = Date.now()
): GameState {
  const item = BP_SHOP_ITEMS.find((i) => i.id === itemId);
  if (!item) return state;

  const bt = ensureBattleTower(state);
  if (bt.bp < item.cost) return state;

  const nextBalls: Record<BallId, number> = { ...state.balls };
  const nextBerries: Record<BerryId, number> = { ...state.berries };

  switch (item.id) {
    case 'rare_candy': {
      const levelCap = getCurrentLevelCap(state);
      const partySet = new Set(state.partyUids);
      const partyMons = state.collection.filter((p) => partySet.has(p.uid));
      const pool = partyMons.length > 0 ? partyMons : state.collection;
      if (pool.length === 0) return state;

      const target = [...pool].sort((a, b) => a.level - b.level || a.uid.localeCompare(b.uid))[0];
      if (target.level >= levelCap) {
        return {
          ...state,
          logs: appendLog(
            state.logs,
            'system',
            `🍬 队伍最低等级已达当前徽章上限 Lv.${levelCap}，未扣除 BP。`,
            now
          ),
        };
      }

      const nextLevel = target.level + 1;
      const name = POKEDEX[target.speciesId]?.name ?? '宝可梦';
      const nextCollection = state.collection.map((p) =>
        p.uid === target.uid ? { ...p, level: nextLevel, exp: 0 } : p
      );

      return {
        ...state,
        collection: nextCollection,
        battleTower: { ...bt, bp: bt.bp - item.cost },
        logs: appendLog(
          state.logs,
          'evolve',
          `🍬 兑换神奇糖果：${name} 升至 Lv.${nextLevel}（-${item.cost} BP）`,
          now
        ),
      };
    }

    case 'golden_razz_3': {
      nextBerries.golden_razz = (nextBerries.golden_razz ?? 0) + 3;
      return {
        ...state,
        berries: nextBerries,
        battleTower: { ...bt, bp: bt.bp - item.cost },
        logs: appendLog(
          state.logs,
          'system',
          `🍍 BP 兑换成功：金蔓莓果 ×3（-${item.cost} BP）`,
          now
        ),
      };
    }

    case 'starf_3': {
      nextBerries.starf = (nextBerries.starf ?? 0) + 3;
      return {
        ...state,
        berries: nextBerries,
        battleTower: { ...bt, bp: bt.bp - item.cost },
        logs: appendLog(
          state.logs,
          'system',
          `⭐ BP 兑换成功：星桃果 ×3（-${item.cost} BP）`,
          now
        ),
      };
    }

    case 'supreme_gem': {
      return {
        ...state,
        supremeGems: (state.supremeGems ?? 0) + 1,
        battleTower: { ...bt, bp: bt.bp - item.cost },
        logs: appendLog(
          state.logs,
          'system',
          `💠 BP 兑换成功：至尊宝石 ×1（-${item.cost} BP）`,
          now
        ),
      };
    }

    case 'master_ball': {
      nextBalls.master = (nextBalls.master ?? 0) + 1;
      return {
        ...state,
        balls: nextBalls,
        battleTower: { ...bt, bp: bt.bp - item.cost },
        logs: appendLog(
          state.logs,
          'system',
          `🔮 BP 兑换成功：大师球 ×1（-${item.cost} BP）`,
          now
        ),
      };
    }

    case 'shiny_egg': {
      const nextDaycare = ensureDaycare(state);
      if (nextDaycare.eggs.length >= MAX_EGGS) {
        return {
          ...state,
          logs: appendLog(
            state.logs,
            'system',
            '🥚 孵蛋箱已满（6/6），无法购买✨必闪奇迹蛋！',
            now
          ),
        };
      }
      const egg = createShinyEgg(rng, now);
      nextDaycare.eggs = [...nextDaycare.eggs, egg];
      const spName = POKEDEX[egg.speciesId]?.name ?? '神秘宝可梦';
      return {
        ...state,
        daycare: nextDaycare,
        battleTower: { ...bt, bp: bt.bp - item.cost },
        logs: appendLog(
          state.logs,
          'shiny',
          `🥚 BP 兑换成功：✨必闪奇迹蛋（${spName}）已放入孵蛋箱！（-${item.cost} BP）`,
          now
        ),
      };
    }

    default:
      return state;
  }
}
