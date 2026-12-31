import { HELD_ITEMS } from '../data/heldItems';
import { POKEDEX } from '../data/pokedex';
import type { GameState, HeldItemId, LogEntry, OwnedPokemon } from '../types/game';

const MAX_LOGS = 60;
const POKERUS_INFECT_CHANCE = 1 / 180;
const POKERUS_SPREAD_CHANCE = 1 / 12;

let heldLogSeq = 1;

function appendLog(
  logs: LogEntry[],
  kind: LogEntry['kind'],
  text: string,
  now: number
): LogEntry[] {
  heldLogSeq += 1;
  const entry: LogEntry = {
    id: `held_${now.toString(36)}_${heldLogSeq}`,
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

export function buyHeldItem(state: GameState, itemId: HeldItemId): GameState {
  const def = HELD_ITEMS[itemId];
  if (!def || state.coins < def.price) return state;

  const bag = state.heldItems ?? {};
  const nextCount = Math.max(0, bag[itemId] ?? 0) + 1;
  const now = Date.now();

  return {
    ...state,
    coins: state.coins - def.price,
    heldItems: {
      ...bag,
      [itemId]: nextCount,
    },
    logs: appendLog(
      state.logs,
      'system',
      `🛒 购买了携带道具 ${def.icon} ${def.name}（-${def.price} 金币，当前持有 ${nextCount} 个）。`,
      now
    ),
  };
}

export function equipHeldItem(
  state: GameState,
  uid: string,
  itemId: HeldItemId | null
): GameState {
  const mon = state.collection.find((m) => m.uid === uid);
  if (!mon) return state;

  const currentItem: HeldItemId | null = mon.heldItem ?? null;
  if (itemId === currentItem) return state;

  if (itemId !== null && !HELD_ITEMS[itemId]) return state;

  const nextHeldItems: Partial<Record<HeldItemId, number>> = { ...(state.heldItems ?? {}) };

  if (itemId !== null) {
    const available = nextHeldItems[itemId] ?? 0;
    if (available <= 0) return state;
    nextHeldItems[itemId] = available - 1;
  }

  if (currentItem !== null) {
    nextHeldItems[currentItem] = Math.max(0, nextHeldItems[currentItem] ?? 0) + 1;
  }

  const nextCollection = state.collection.map((m) =>
    m.uid === uid ? { ...m, heldItem: itemId } : m
  );

  const monName = getSpeciesName(mon);
  const now = Date.now();
  let logText: string;

  if (itemId === null && currentItem !== null) {
    const oldDef = HELD_ITEMS[currentItem];
    logText = `🎒 已卸下【${monName}】携带的 ${oldDef.icon} ${oldDef.name}（已退回背包）。`;
  } else if (itemId !== null && currentItem !== null) {
    const newDef = HELD_ITEMS[itemId];
    const oldDef = HELD_ITEMS[currentItem];
    logText = `🎒 【${monName}】换上了 ${newDef.icon} ${newDef.name}（${oldDef.name} 已退回背包）。`;
  } else {
    const newDef = HELD_ITEMS[itemId as HeldItemId];
    logText = `🎒 【${monName}】携带了 ${newDef.icon} ${newDef.name}！`;
  }

  return {
    ...state,
    collection: nextCollection,
    heldItems: nextHeldItems,
    logs: appendLog(state.logs, 'system', logText, now),
  };
}

export function rollAndSpreadPokerus(
  state: GameState,
  rng: () => number = Math.random,
  now: number = Date.now()
): GameState {
  if (!state.partyUids.length) return state;

  const byUid = new Map(state.collection.map((m) => [m.uid, m]));
  const partyMons: OwnedPokemon[] = [];
  for (const uid of state.partyUids) {
    const mon = byUid.get(uid);
    if (mon) partyMons.push(mon);
  }
  if (!partyMons.length) return state;

  const hasInfected = partyMons.some((m) => Boolean(m.pokerus));
  const newlyInfected = new Set<string>();
  let logs = state.logs;

  if (hasInfected) {
    for (const mon of partyMons) {
      if (mon.pokerus) continue;
      if (rng() < POKERUS_SPREAD_CHANCE) {
        newlyInfected.add(mon.uid);
        logs = appendLog(
          logs,
          'system',
          `🦠 「宝可梦病毒」在队伍中扩散！【${getSpeciesName(mon)}】也被传染了（EXP+50%，攻防+6%）！`,
          now
        );
      }
    }
  } else if (rng() < POKERUS_INFECT_CHANCE) {
    const idx = Math.min(partyMons.length - 1, Math.floor(rng() * partyMons.length));
    const target = partyMons[idx];
    newlyInfected.add(target.uid);
    logs = appendLog(
      logs,
      'system',
      `🦠 奇迹触发！队伍中的【${getSpeciesName(target)}】感染了稀有「宝可梦病毒」（EXP+50%，攻防+6%，还会传染队友）！`,
      now
    );
  }

  if (newlyInfected.size === 0) return state;

  const nextCollection = state.collection.map((m) =>
    newlyInfected.has(m.uid) ? { ...m, pokerus: true } : m
  );

  return {
    ...state,
    collection: nextCollection,
    logs,
  };
}

export function partyHasAmuletCoin(state: GameState): boolean {
  if (!state.partyUids.length) return false;
  const partySet = new Set(state.partyUids);
  return state.collection.some((m) => partySet.has(m.uid) && m.heldItem === 'amulet_coin');
}
