import { NATURE_ORDER, NATURES } from '../data/natures';
import { POKEDEX } from '../data/pokedex';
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
