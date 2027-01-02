import { NATURE_ORDER, NATURES } from '../data/natures';
import { MEGA_FORMS, POKEDEX } from '../data/pokedex';
import { SPECIAL_FORMS } from '../data/specialForms';
import type { GameState, LogEntry, NatureId, OwnedPokemon, StatTuple } from '../types/game';

const MAX_LOGS = 60;
const STAT_LABELS: readonly string[] = ['HP', '物攻', '物防', '特攻', '特防', '速度'];

export const DEFAULT_IVS: StatTuple = [15, 15, 15, 15, 15, 15];
export const DEFAULT_EVS: StatTuple = [0, 0, 0, 0, 0, 0];
export const EV_SINGLE_CAP = 252;
export const EV_TOTAL_CAP = 510;
export const MINT_STARDUST_COST = 300;
export const BOTTLE_CAP_STARDUST_COST = 450;
export const VITAMIN_COIN_COST = 400;
export const EV_RESET_COIN_COST = 200;

let geneticsLogSeq = 1;

function pushLog(
  logs: LogEntry[],
  kind: LogEntry['kind'],
  text: string,
  now: number = Date.now()
): LogEntry[] {
  geneticsLogSeq += 1;
  const entry: LogEntry = {
    id: `gen_${now.toString(36)}_${geneticsLogSeq}`,
    ts: now,
    kind,
    text,
  };
  const next = [entry, ...logs];
  return next.length > MAX_LOGS ? next.slice(0, MAX_LOGS) : next;
}

function getSpeciesName(mon: OwnedPokemon): string {
  return POKEDEX[mon.speciesId]?.name ?? `#${mon.speciesId}`;
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.floor(value)));
}

function cloneEvs(evs: StatTuple | undefined): StatTuple {
  const src = evs ?? DEFAULT_EVS;
  return [
    clampInt(src[0] ?? 0, 0, EV_SINGLE_CAP),
    clampInt(src[1] ?? 0, 0, EV_SINGLE_CAP),
    clampInt(src[2] ?? 0, 0, EV_SINGLE_CAP),
    clampInt(src[3] ?? 0, 0, EV_SINGLE_CAP),
    clampInt(src[4] ?? 0, 0, EV_SINGLE_CAP),
    clampInt(src[5] ?? 0, 0, EV_SINGLE_CAP),
  ];
}

function sumTuple(tuple: StatTuple): number {
  return tuple[0] + tuple[1] + tuple[2] + tuple[3] + tuple[4] + tuple[5];
}

export function rollNature(rng: () => number = Math.random): NatureId {
  const idx = clampInt(rng() * NATURE_ORDER.length, 0, NATURE_ORDER.length - 1);
  return NATURE_ORDER[idx];
}

export function rollIvs(minPerfectCount: number = 0, rng: () => number = Math.random): StatTuple {
  const ivs: StatTuple = [
    clampInt(rng() * 32, 0, 31),
    clampInt(rng() * 32, 0, 31),
    clampInt(rng() * 32, 0, 31),
    clampInt(rng() * 32, 0, 31),
    clampInt(rng() * 32, 0, 31),
    clampInt(rng() * 32, 0, 31),
  ];

  const target = clampInt(minPerfectCount, 0, 6);
  if (target > 0) {
    const pool = [0, 1, 2, 3, 4, 5];
    for (let i = 0; i < target; i++) {
      const pick = clampInt(rng() * pool.length, 0, pool.length - 1);
      const [statIdx] = pool.splice(pick, 1);
      ivs[statIdx] = 31;
    }
  }

  return ivs;
}

export function mergeIvs(
  existing: StatTuple | undefined,
  incoming: StatTuple | undefined
): StatTuple {
  const a = existing ?? DEFAULT_IVS;
  const b = incoming ?? DEFAULT_IVS;
  return [
    clampInt(Math.max(a[0] ?? 0, b[0] ?? 0), 0, 31),
    clampInt(Math.max(a[1] ?? 0, b[1] ?? 0), 0, 31),
    clampInt(Math.max(a[2] ?? 0, b[2] ?? 0), 0, 31),
    clampInt(Math.max(a[3] ?? 0, b[3] ?? 0), 0, 31),
    clampInt(Math.max(a[4] ?? 0, b[4] ?? 0), 0, 31),
    clampInt(Math.max(a[5] ?? 0, b[5] ?? 0), 0, 31),
  ];
}

export function getIvSummary(ivs: StatTuple | undefined): {
  perfectCount: number;
  total: number;
  pct: number;
  label: string;
} {
  const vals = ivs ?? DEFAULT_IVS;
  let perfectCount = 0;
  let total = 0;
  for (let i = 0; i < 6; i++) {
    const v = clampInt(vals[i] ?? 0, 0, 31);
    total += v;
    if (v === 31) perfectCount += 1;
  }
  const pct = Math.round((total / 186) * 100);
  let label: string;
  if (perfectCount === 6) {
    label = '6V 完美';
  } else if (perfectCount === 5) {
    label = '5V 极品';
  } else if (perfectCount === 4) {
    label = '4V 优秀';
  } else if (perfectCount === 3) {
    label = '3V 优良';
  } else {
    label = `${pct}%`;
  }
  return { perfectCount, total, pct, label };
}

export function awardBattleEvs(state: GameState, defeatedSpeciesId: number): GameState {
  const species = POKEDEX[defeatedSpeciesId];
  if (!species || !species.stats || species.stats.length < 6 || state.partyUids.length === 0) {
    return state;
  }

  let bestIdx: 0 | 1 | 2 | 3 | 4 | 5 = 0;
  for (let i = 1; i < 6; i++) {
    if (species.stats[i] > species.stats[bestIdx]) {
      bestIdx = i as 0 | 1 | 2 | 3 | 4 | 5;
    }
  }

  const partySet = new Set(state.partyUids);
  let changed = false;

  const nextCollection = state.collection.map((mon) => {
    if (!partySet.has(mon.uid) || mon.evLocked) return mon;
    const evs = cloneEvs(mon.evs);
    const total = sumTuple(evs);
    const gain = mon.pokerus ? 4 : 2;
    const singleRoom = Math.max(0, EV_SINGLE_CAP - evs[bestIdx]);
    const totalRoom = Math.max(0, EV_TOTAL_CAP - total);
    const delta = Math.min(gain, singleRoom, totalRoom);
    if (delta <= 0) return mon;

    evs[bestIdx] += delta;
    changed = true;
    return { ...mon, evs };
  });

  if (!changed) return state;
  return {
    ...state,
    collection: nextCollection,
  };
}

export function useNatureMint(
  state: GameState,
  uid: string,
  targetNature: NatureId
): GameState {
  const def = NATURES[targetNature];
  if (!def || state.stardust < MINT_STARDUST_COST) return state;

  const mon = state.collection.find((m) => m.uid === uid);
  if (!mon || mon.nature === targetNature) return state;

  const nextCollection = state.collection.map((m) =>
    m.uid === uid ? { ...m, nature: targetNature } : m
  );

  return {
    ...state,
    stardust: state.stardust - MINT_STARDUST_COST,
    collection: nextCollection,
    logs: pushLog(
      state.logs,
      'system',
      `🌿 【${getSpeciesName(mon)}】服用了${def.name}薄荷，性格变为「${def.name}」（${def.summary}，-${MINT_STARDUST_COST} 星尘）。`
    ),
  };
}

export function useGoldBottleCap(state: GameState, uid: string): GameState {
  if (state.stardust < BOTTLE_CAP_STARDUST_COST) return state;

  const mon = state.collection.find((m) => m.uid === uid);
  if (!mon) return state;
  if (mon.ivs && getIvSummary(mon.ivs).perfectCount === 6) return state;

  const nextCollection = state.collection.map((m) =>
    m.uid === uid ? { ...m, ivs: [31, 31, 31, 31, 31, 31] as StatTuple } : m
  );

  return {
    ...state,
    stardust: state.stardust - BOTTLE_CAP_STARDUST_COST,
    collection: nextCollection,
    logs: pushLog(
      state.logs,
      'system',
      `👑 极限特训完成！达到完美 6V！（${getSpeciesName(mon)}，-${BOTTLE_CAP_STARDUST_COST} 星尘）`
    ),
  };
}

export function useEvVitamin(
  state: GameState,
  uid: string,
  statIdx: 0 | 1 | 2 | 3 | 4 | 5
): GameState {
  if (statIdx < 0 || statIdx > 5 || !Number.isInteger(statIdx)) return state;
  if (state.coins < VITAMIN_COIN_COST) return state;

  const mon = state.collection.find((m) => m.uid === uid);
  if (!mon) return state;

  const nextEvs = cloneEvs(mon.evs);
  const total = sumTuple(nextEvs);
  const delta = Math.min(
    10,
    Math.max(0, EV_SINGLE_CAP - nextEvs[statIdx]),
    Math.max(0, EV_TOTAL_CAP - total)
  );
  if (delta <= 0) return state;

  nextEvs[statIdx] += delta;
  const nextCollection = state.collection.map((m) =>
    m.uid === uid ? { ...m, evs: nextEvs } : m
  );

  return {
    ...state,
    coins: state.coins - VITAMIN_COIN_COST,
    collection: nextCollection,
    logs: pushLog(
      state.logs,
      'system',
      `💊 【${getSpeciesName(mon)}】使用了营养剂，${STAT_LABELS[statIdx]}努力值 +${delta}（${nextEvs[statIdx]}/${EV_SINGLE_CAP}，-${VITAMIN_COIN_COST} 金币）。`
    ),
  };
}

export function maxEvStatWithVitamins(
  state: GameState,
  uid: string,
  statIdx: 0 | 1 | 2 | 3 | 4 | 5,
  now = Date.now()
): GameState {
  if (statIdx < 0 || statIdx > 5 || !Number.isInteger(statIdx)) return state;

  const mon = state.collection.find((m) => m.uid === uid);
  if (!mon) return state;

  const evs = cloneEvs(mon.evs);
  const roomSingle = Math.max(0, EV_SINGLE_CAP - evs[statIdx]);
  const roomTotal = Math.max(0, EV_TOTAL_CAP - sumTuple(evs));
  const maxByRoom = Math.ceil(Math.min(roomSingle, roomTotal) / 10);
  const maxByCoins = Math.floor(state.coins / VITAMIN_COIN_COST);
  const count = Math.min(maxByRoom, maxByCoins);
  if (count <= 0) return state;

  let used = 0;
  let evGain = 0;
  let total = sumTuple(evs);
  for (let i = 0; i < count; i += 1) {
    const singleRoom = Math.max(0, EV_SINGLE_CAP - evs[statIdx]);
    const totalRoom = Math.max(0, EV_TOTAL_CAP - total);
    const delta = Math.min(10, singleRoom, totalRoom);
    if (delta <= 0) break;
    evs[statIdx] += delta;
    total += delta;
    evGain += delta;
    used += 1;
  }

  if (used <= 0 || evGain <= 0) return state;

  const nextCollection = state.collection.map((m) =>
    m.uid === uid ? { ...m, evs } : m
  );

  return {
    ...state,
    coins: state.coins - used * VITAMIN_COIN_COST,
    collection: nextCollection,
    logs: pushLog(
      state.logs,
      'system',
      `💪 批量使用 ${used} 份营养剂，【${getSpeciesName(mon)}】${STAT_LABELS[statIdx]} EV +${evGain}（当前 ${evs[statIdx]}/${EV_SINGLE_CAP}）！`,
      now
    ),
  };
}

export function resetPokemonEvs(state: GameState, uid: string): GameState {
  if (state.coins < EV_RESET_COIN_COST) return state;

  const mon = state.collection.find((m) => m.uid === uid);
  if (!mon) return state;
  if (sumTuple(cloneEvs(mon.evs)) === 0) return state;

  const nextCollection = state.collection.map((m) =>
    m.uid === uid ? { ...m, evs: [0, 0, 0, 0, 0, 0] as StatTuple, evLocked: true } : m
  );

  return {
    ...state,
    coins: state.coins - EV_RESET_COIN_COST,
    collection: nextCollection,
    logs: pushLog(
      state.logs,
      'system',
      `🔄 已清零【${getSpeciesName(mon)}】努力值并自动锁定野生EV增长（喂营养剂不受影响，-${EV_RESET_COIN_COST} 金币）。`
    ),
  };
}

export function togglePokemonEvLock(state: GameState, uid: string): GameState {
  const mon = state.collection.find((m) => m.uid === uid);
  if (!mon) return state;

  const nextLocked = !mon.evLocked;
  const nextCollection = state.collection.map((m) =>
    m.uid === uid ? { ...m, evLocked: nextLocked } : m
  );

  return {
    ...state,
    collection: nextCollection,
    logs: pushLog(
      state.logs,
      'system',
      nextLocked
        ? `🔒 已锁定【${getSpeciesName(mon)}】野生战斗EV增长（可安心用营养剂精调）`
        : `🔓 已解锁【${getSpeciesName(mon)}】野生战斗EV增长`
    ),
  };
}

export interface RecommendedBuild {
  role: string;
  primaryNature: NatureId;
  altNature: NatureId;
  evTargets: Array<{ statIdx: 0 | 1 | 2 | 3 | 4 | 5; target: number }>;
  evSummary: string;
  reason: string;
}

export function getRecommendedBuild(mon: OwnedPokemon): RecommendedBuild {
  const mega = mon.megaId ? MEGA_FORMS[mon.megaId] : null;
  const specialForm = !mega && mon.formId ? SPECIAL_FORMS[mon.formId] : null;
  const base =
    mega?.stats ??
    specialForm?.stats ??
    POKEDEX[mon.speciesId]?.stats ?? [70, 70, 70, 70, 70, 70];
  const [hp, atk, def, spa, spd, spe] = base;

  let role: string;
  let primaryNature: NatureId;
  let altNature: NatureId;
  let evTargets: Array<{ statIdx: 0 | 1 | 2 | 3 | 4 | 5; target: number }>;
  let reason: string;

  if (Math.max(atk, spa) < 80 && hp + (def + spd) * 0.65 >= 185) {
    if (def >= spd) {
      role = '物理盾牌';
      primaryNature = atk >= spa ? 'impish' : 'bold';
      altNature = atk >= spa ? 'careful' : 'calm';
      evTargets = [
        { statIdx: 0, target: 252 },
        { statIdx: 2, target: 252 },
        { statIdx: 4, target: 6 },
      ];
      reason = `耐久突出（HP ${hp} / 物防 ${def}），优先拉满耐久承伤`;
    } else {
      role = '特防盾牌';
      primaryNature = atk >= spa ? 'careful' : 'calm';
      altNature = atk >= spa ? 'impish' : 'bold';
      evTargets = [
        { statIdx: 0, target: 252 },
        { statIdx: 4, target: 252 },
        { statIdx: 2, target: 6 },
      ];
      reason = `耐久突出（HP ${hp} / 特防 ${spd}），优先拉满特防承伤`;
    }
  } else if (atk >= spa) {
    if (spe >= 70) {
      role = spe >= 95 ? '物理速攻' : '物理输出';
      primaryNature = 'adamant';
      altNature = 'jolly';
      evTargets = [
        { statIdx: 1, target: 252 },
        { statIdx: 5, target: 252 },
        { statIdx: 0, target: 6 },
      ];
      reason = `物攻种族 ${atk} 突出，优先拉满物攻与速度`;
    } else {
      const bulkIdx: 2 | 4 = def >= spd ? 2 : 4;
      role = '重装物攻';
      primaryNature = 'adamant';
      altNature = 'brave';
      evTargets = [
        { statIdx: 1, target: 252 },
        { statIdx: 0, target: 252 },
        { statIdx: bulkIdx, target: 6 },
      ];
      reason = `物攻种族 ${atk} 高但速度较慢（${spe}），优先拉满物攻与 HP`;
    }
  } else {
    if (spe >= 70) {
      role = spe >= 95 ? '特攻速攻' : '特攻输出';
      primaryNature = 'modest';
      altNature = 'timid';
      evTargets = [
        { statIdx: 3, target: 252 },
        { statIdx: 5, target: 252 },
        { statIdx: 0, target: 6 },
      ];
      reason = `特攻种族 ${spa} 突出，优先拉满特攻与速度`;
    } else {
      const bulkIdx: 2 | 4 = spd >= def ? 4 : 2;
      role = '重装特攻';
      primaryNature = 'modest';
      altNature = 'quiet';
      evTargets = [
        { statIdx: 3, target: 252 },
        { statIdx: 0, target: 252 },
        { statIdx: bulkIdx, target: 6 },
      ];
      reason = `特攻种族 ${spa} 高但速度较慢（${spe}），优先拉满特攻与 HP`;
    }
  }

  const evSummary = evTargets
    .map((t) => `${STAT_LABELS[t.statIdx]} ${t.target}`)
    .join(' · ');

  return { role, primaryNature, altNature, evTargets, evSummary, reason };
}

export function applyRecommendedEvsWithVitamins(
  state: GameState,
  uid: string,
  now = Date.now()
): GameState {
  const mon = state.collection.find((m) => m.uid === uid);
  if (!mon) return state;

  const rec = getRecommendedBuild(mon);
  const evs = cloneEvs(mon.evs);
  let remainingCoins = state.coins;
  let total = sumTuple(evs);
  let used = 0;

  for (const { statIdx, target } of rec.evTargets) {
    while (evs[statIdx] < target && evs[statIdx] < EV_SINGLE_CAP && total < EV_TOTAL_CAP) {
      if (remainingCoins < VITAMIN_COIN_COST) break;
      const roomTarget = target - evs[statIdx];
      const roomSingle = EV_SINGLE_CAP - evs[statIdx];
      const roomTotal = EV_TOTAL_CAP - total;
      const delta = Math.min(10, roomTarget, roomSingle, roomTotal);
      if (delta <= 0) break;
      evs[statIdx] += delta;
      total += delta;
      remainingCoins -= VITAMIN_COIN_COST;
      used += 1;
    }
  }

  if (used <= 0) return state;

  const nextEvLocked = total >= EV_TOTAL_CAP ? true : mon.evLocked;
  const nextCollection = state.collection.map((m) =>
    m.uid === uid ? { ...m, evs, evLocked: nextEvLocked } : m
  );

  return {
    ...state,
    coins: remainingCoins,
    collection: nextCollection,
    logs: pushLog(
      state.logs,
      'system',
      `⚡ 已按【${rec.role}】推荐为【${getSpeciesName(mon)}】喂入 ${used} 份营养剂（${rec.evSummary}，-${(
        used * VITAMIN_COIN_COST
      ).toLocaleString()} 金币）${nextEvLocked ? '，已自动锁野生EV' : ''}！`,
      now
    ),
  };
}

export const TASTE_MAX_POINTS = 25;
export const TASTE_MAX_RAISED_STATS = 2;
export const POKEBLOCK_COIN_COST = 5_000;

/** Feed Pokéblock Taste points (Es.TASTES) to statIdx 1..5 (atk/def/spa/spd/spe), max 2 raised stats, up to 25 pts each. */
export function feedPokeblockTaste(
  state: GameState,
  uid: string,
  statIdx: 1 | 2 | 3 | 4 | 5,
  pts = 5,
  now = Date.now()
): GameState {
  const mon = state.collection.find((p) => p.uid === uid);
  if (!mon) return state;
  const cur: [number, number, number, number, number] = [
    mon.tastePoints?.[0] ?? 0,
    mon.tastePoints?.[1] ?? 0,
    mon.tastePoints?.[2] ?? 0,
    mon.tastePoints?.[3] ?? 0,
    mon.tastePoints?.[4] ?? 0,
  ];
  const idx = statIdx - 1;
  const raisedCount = cur.filter((v, i) => v > 0 && i !== idx).length;
  if (cur[idx] === 0 && raisedCount >= TASTE_MAX_RAISED_STATS) return state;
  const room = TASTE_MAX_POINTS - cur[idx];
  const add = Math.min(room, Math.max(1, Math.floor(pts)));
  if (add <= 0) return state;
  const totalCost = POKEBLOCK_COIN_COST * Math.ceil(add / 5);
  if (state.coins < totalCost) return state;
  cur[idx] = Math.min(TASTE_MAX_POINTS, cur[idx] + add);
  return {
    ...state,
    coins: state.coins - totalCost,
    collection: state.collection.map((p) =>
      p.uid === uid ? { ...p, tastePoints: cur } : p
    ),
    logs: pushLog(
      state.logs,
      'system',
      `🍬 【${getSpeciesName(mon)}】的${STAT_LABELS[statIdx]}能量方块提升至 ${cur[idx]}/${TASTE_MAX_POINTS}（-${totalCost.toLocaleString()}金）`,
      now
    ),
  };
}

export function resetPokeblockTaste(
  state: GameState,
  uid: string,
  now = Date.now()
): GameState {
  const mon = state.collection.find((p) => p.uid === uid);
  if (!mon || !mon.tastePoints?.some((v) => v > 0)) return state;
  return {
    ...state,
    collection: state.collection.map((p) =>
      p.uid === uid ? { ...p, tastePoints: [0, 0, 0, 0, 0] } : p
    ),
    logs: pushLog(
      state.logs,
      'system',
      `🔄 已重置【${getSpeciesName(mon)}】的能量方块（性格恢复基准）`,
      now
    ),
  };
}

export interface OptimalPokeblockPlan {
  recommendedStats: [1 | 2 | 3 | 4 | 5, 1 | 2 | 3 | 4 | 5];
  statLabels: [string, string];
  pointsNeeded: [number, number];
  totalCoinCost: number;
  currentPower: number;
  projectedPower: number;
  gainPct: number;
  reason: string;
}

function estimateTastePower(mon: OwnedPokemon, tastePts?: [number, number, number, number, number]): number {
  const sp = POKEDEX[mon.speciesId] ?? POKEDEX[25];
  const mega = mon.megaId ? MEGA_FORMS[mon.megaId] : null;
  const sf = !mega && mon.formId ? SPECIAL_FORMS[mon.formId] : null;
  const base = mega ? mega.stats : sf ? sf.stats : sp.stats;
  const lv = Math.max(1, Math.min(100, mon.level));
  const rankMult = Math.pow(1.15, Math.max(0, Math.min(5, mon.gemRank ?? 0)));
  const T = (1 + (mon.shiny ? 0.1 : 0)) * rankMult;
  const hpBase = Math.floor((Math.floor((2 * base[0] * lv) / 100) + lv + 10) * T);
  const maxHp = Math.floor(hpBase * Math.min(2.5, 1 + 1.5 * (lv / 100)) * 1.1);
  const pts = tastePts ?? mon.tastePoints ?? [0, 0, 0, 0, 0];
  const calc = (idx: 1 | 2 | 3 | 4 | 5) => {
    const raw = pts[idx - 1] ?? 0;
    const t = Math.max(0, Math.min(1, raw / 25));
    const mult = 1 + 0.2 * (0.6 * (1 - (1 - t) * (1 - t)) + 0.4 * t);
    return Math.floor((Math.floor((2 * base[idx] * lv) / 100) + 5) * T * mult);
  };
  return Math.round(
    maxHp * 0.42 + Math.max(calc(1), calc(3)) * 2.0 + (calc(2) + calc(4)) * 0.65 + calc(5) * 0.65
  );
}

/** Taste Optimizer: recommends the 2 highest-impact stats for Pokéblock Taste points. */
export function computeOptimalPokeblockPlan(
  state: GameState,
  uid: string
): OptimalPokeblockPlan | null {
  const mon = state.collection.find((p) => p.uid === uid);
  if (!mon) return null;
  const sp = POKEDEX[mon.speciesId] ?? POKEDEX[25];
  const mega = mon.megaId ? MEGA_FORMS[mon.megaId] : null;
  const sf = !mega && mon.formId ? SPECIAL_FORMS[mon.formId] : null;
  const base = mega ? mega.stats : sf ? sf.stats : sp.stats;

  const isPhys = base[1] >= base[3];
  const atkIdx: 1 | 3 = isPhys ? 1 : 3;
  const secondIdx: 2 | 4 | 5 =
    base[5] >= 80 ? 5 : base[2] >= base[4] ? 2 : 4;

  const cur = mon.tastePoints ?? [0, 0, 0, 0, 0];
  const need1 = Math.max(0, TASTE_MAX_POINTS - (cur[atkIdx - 1] ?? 0));
  const need2 = Math.max(0, TASTE_MAX_POINTS - (cur[secondIdx - 1] ?? 0));
  const totalCoinCost =
    POKEBLOCK_COIN_COST * (Math.ceil(need1 / 5) + Math.ceil(need2 / 5));

  const currentPower = estimateTastePower(mon, cur);
  const targetTuple: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  targetTuple[atkIdx - 1] = TASTE_MAX_POINTS;
  targetTuple[secondIdx - 1] = TASTE_MAX_POINTS;
  const projectedPower = estimateTastePower(mon, targetTuple);
  const gainPct = Math.round(((projectedPower - currentPower) / Math.max(1, currentPower)) * 100);

  return {
    recommendedStats: [atkIdx, secondIdx],
    statLabels: [STAT_LABELS[atkIdx], STAT_LABELS[secondIdx]],
    pointsNeeded: [need1, need2],
    totalCoinCost,
    currentPower,
    projectedPower,
    gainPct: Math.max(0, gainPct),
    reason: isPhys
      ? secondIdx === 5
        ? '物攻手 + 高速抢先手'
        : '物攻核心 + 双防站场'
      : secondIdx === 5
        ? '特攻手 + 高速抢先手'
        : '特攻核心 + 双防站场',
  };
}

export function applyOptimalPokeblockPlan(
  state: GameState,
  uid: string,
  now = Date.now()
): GameState {
  const plan = computeOptimalPokeblockPlan(state, uid);
  if (!plan) return state;
  let cur = state;
  const mon = cur.collection.find((p) => p.uid === uid);
  if (!mon) return state;

  // Reset mismatched raised stats if any exist outside the 2 recommended stats
  const recSet = new Set<number>(plan.recommendedStats);
  const tp = mon.tastePoints ?? [0, 0, 0, 0, 0];
  const hasMismatch = tp.some((v, idx) => v > 0 && !recSet.has(idx + 1));
  if (hasMismatch) {
    cur = resetPokeblockTaste(cur, uid, now);
  }
  for (const statIdx of plan.recommendedStats) {
    cur = feedPokeblockTaste(cur, uid, statIdx, TASTE_MAX_POINTS, now);
  }
  return cur;
}

/** Use 1 Rainbow Pokéblock (won from Bloc Boss) to change Nature for free (0 stardust). */
export function useRainbowPokeblock(
  state: GameState,
  uid: string,
  targetNature: NatureId,
  now = Date.now()
): GameState {
  const stock = state.candyFactory.rainbowPokeblocks ?? 0;
  if (stock <= 0) return state;
  const mon = state.collection.find((p) => p.uid === uid);
  if (!mon || mon.nature === targetNature) return state;
  const natureDef = NATURES[targetNature];
  if (!natureDef) return state;
  return {
    ...state,
    candyFactory: {
      ...state.candyFactory,
      rainbowPokeblocks: stock - 1,
    },
    collection: state.collection.map((p) =>
      p.uid === uid ? { ...p, nature: targetNature } : p
    ),
    logs: pushLog(
      state.logs,
      'system',
      `🌈 使用彩虹能量方块！【${getSpeciesName(mon)}】性格变更为【${natureDef.name}】`,
      now
    ),
  };
}
