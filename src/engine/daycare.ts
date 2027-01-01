import { POKEDEX, POKEDEX_LIST } from '../data/pokedex';
import { ROUTE_MAP } from '../data/regions';
import type {
  DaycareState,
  EggItem,
  EggKind,
  GameState,
  LogEntry,
  OwnedPokemon,
  RegionId,
} from '../types/game';
import { mergeIvs, rollIvs, rollNature } from './genetics';
import { expForLevel, getCurrentLevelCap } from './stats';

export const DAYCARE_MAX_SLOTS = 4;
export const DAYCARE_SLOT_UNLOCK_COSTS: Record<3 | 4, number> = {
  3: 500_000,
  4: 2_500_000,
};
export const DAYCARE_CANDY_INTERVAL_NORMAL_MS = 120_000;
export const DAYCARE_CANDY_INTERVAL_LEGENDARY_MS = 1_800_000;
export const HATCHERY_MAX_EGGS = 6;
export const DAYCARE_EGG_BATTLES = 12;
export const DAYCARE_MYTHICAL_HELPER_IDS: readonly number[] = [151, 251, 492, 494, 719];

export const MANAPHY_QUEST_TIERS: readonly {
  tier: 1 | 2 | 3;
  eggs: number;
  label: string;
  speciesId: number;
  shiny: boolean;
}[] = [
  { tier: 1, eggs: 30, label: '霏欧纳 (#489)', speciesId: 489, shiny: false },
  { tier: 2, eggs: 60, label: '玛纳霏 (#490)', speciesId: 490, shiny: false },
  { tier: 3, eggs: 100, label: '✨ 必闪玛纳霏蛋', speciesId: 490, shiny: true },
];

export interface DaycareHelperBonuses {
  offlineCapHours: number;
  berryChargeMult: number;
  autoFeedBerry: boolean;
  rewardMult: number;
  shinyEggMult: number;
  undergroundBonus: number;
  hasDitto: boolean;
  helperSummary: string[];
}

export const EGG_SHOP_COSTS = {
  baby: { currency: 'coins' as const, amount: 600 },
  rare: { currency: 'stardust' as const, amount: 120 },
  shiny: { currency: 'stardust' as const, amount: 600 },
};

const MAX_LOGS = 60;
export const DAYCARE_EXP_PER_BATTLE = 6;
const FULL_HATCHERY_STARDUST_FALLBACK = 60;
const FUSION_BONUS_STARDUST = 20;

const STEPS_BY_KIND: Record<EggKind, number> = {
  baby: 10,
  normal: 12,
  rare: 18,
  shiny: 24,
};

const EGG_KIND_LABEL: Record<EggKind, string> = {
  normal: '宝可梦蛋',
  baby: '幼年蛋',
  rare: '稀有御三家准神蛋',
  shiny: '✨必闪奇迹蛋',
};

const BABY_POOL: number[] = [
  172, 173, 174, 175, 236, 238, 239, 240, 298,
  360, 406, 433, 438, 439, 440, 446, 447, 458,
];

const RARE_EGG_POOL: number[] = [
  // Gen 1–6 starters (base forms)
  1, 4, 7, 152, 155, 158, 252, 255, 258,
  387, 390, 393, 495, 498, 501, 650, 653, 656,
  // Pseudo-legendaries (base forms) & iconic rare egg favorites
  147, 246, 371, 374, 443, 633, 704,
  133, 447, 636, 679,
];

// Build reverse evolution lookup by scanning POKEDEX_LIST (`evolvesTo`).
const EVOLVES_FROM_MAP = new Map<number, number>();
for (const sp of POKEDEX_LIST) {
  for (const evo of sp.evolvesTo) {
    if (!EVOLVES_FROM_MAP.has(evo.to)) {
      EVOLVES_FROM_MAP.set(evo.to, sp.id);
    }
  }
}

let uidSeq = 1;
function localUid(prefix: string, now: number): string {
  uidSeq += 1;
  return `${prefix}_${now.toString(36)}_${uidSeq.toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
}

function appendLog(
  logs: LogEntry[],
  kind: LogEntry['kind'],
  text: string,
  now: number
): LogEntry[] {
  const next = [{ id: localUid('log', now), ts: now, kind, text }, ...logs];
  return next.length > MAX_LOGS ? next.slice(0, MAX_LOGS) : next;
}

function sanitizeCandyTimers(raw?: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [uid, val] of Object.entries(raw)) {
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      out[uid] = val;
    }
  }
  return out;
}

function ensureDaycare(daycare?: DaycareState): DaycareState {
  const unlockedRaw = daycare?.unlockedSlots;
  const unlockedSlots =
    typeof unlockedRaw === 'number' && Number.isFinite(unlockedRaw)
      ? Math.max(2, Math.min(DAYCARE_MAX_SLOTS, Math.floor(unlockedRaw)))
      : 2;
  const dittoUid =
    typeof daycare?.dittoUid === 'string' && daycare.dittoUid.length > 0
      ? daycare.dittoUid
      : null;
  const rawHelpers = Array.isArray(daycare?.helperUids) ? daycare.helperUids : [];
  const helperUids: string[] = [];
  for (const id of rawHelpers) {
    if (typeof id === 'string' && id.length > 0 && !helperUids.includes(id)) {
      helperUids.push(id);
      if (helperUids.length >= 2) break;
    }
  }
  return {
    slotUids: Array.isArray(daycare?.slotUids)
      ? daycare.slotUids.slice(0, DAYCARE_MAX_SLOTS)
      : [],
    unlockedSlots,
    dittoUid,
    helperUids,
    candyTimersMs: sanitizeCandyTimers(daycare?.candyTimersMs),
    eggProgressBattles:
      typeof daycare?.eggProgressBattles === 'number' && Number.isFinite(daycare.eggProgressBattles)
        ? Math.max(0, Math.floor(daycare.eggProgressBattles))
        : 0,
    eggs: Array.isArray(daycare?.eggs) ? [...daycare.eggs] : [],
    totalHatched:
      typeof daycare?.totalHatched === 'number' && Number.isFinite(daycare.totalHatched)
        ? Math.max(0, Math.floor(daycare.totalHatched))
        : 0,
    interactions:
      typeof daycare?.interactions === 'number' && Number.isFinite(daycare.interactions)
        ? Math.max(0, Math.floor(daycare.interactions))
        : 0,
    manaphyClaimedTier:
      typeof daycare?.manaphyClaimedTier === 'number' && Number.isFinite(daycare.manaphyClaimedTier)
        ? Math.max(0, Math.min(3, Math.floor(daycare.manaphyClaimedTier)))
        : 0,
  };
}

export function getDaycareHelperBonuses(state: GameState): DaycareHelperBonuses {
  const daycare = ensureDaycare(state.daycare);
  const byUid = new Map(state.collection.map((p) => [p.uid, p]));

  let hasDitto = false;
  let shinyEggMult = 1.0;
  let offlineCapHours = 8;
  let berryChargeMult = 1.0;
  let autoFeedBerry = false;
  let rewardMult = 1.0;
  let undergroundBonus = 0;
  const helperSummary: string[] = [];

  if (daycare.dittoUid) {
    const ditto = byUid.get(daycare.dittoUid);
    if (ditto && ditto.speciesId === 132 && !ditto.megaId) {
      hasDitto = true;
      if (ditto.shiny) {
        shinyEggMult =
          1.05 +
          Math.min(0.15, Math.max(0, ditto.stars - 1) * 0.015 + (ditto.supremeRank ?? 0) * 0.02);
        helperSummary.push(`✨闪光百变怪: 闪蛋率×${shinyEggMult.toFixed(2)}`);
      } else {
        helperSummary.push('百变怪: 产蛋+50%');
      }
    }
  }

  const helpers = (daycare.helperUids ?? [])
    .map((id) => byUid.get(id))
    .filter(
      (p): p is OwnedPokemon =>
        Boolean(p && DAYCARE_MYTHICAL_HELPER_IDS.includes(p.speciesId) && !p.megaId)
    )
    .slice(0, 2);

  if (helpers.length > 0) {
    const hasMew = helpers.some((h) => h.speciesId === 151);
    const mewDouble = hasMew ? 2 : 1;
    const victiniRankBonus = helpers.some((h) => h.speciesId === 494) ? 1 : 0;

    if (hasMew) {
      helperSummary.push('梦幻: 辅助效果×2');
    }

    for (const h of helpers) {
      const rank = Math.min(
        6,
        Math.floor(Math.max(0, h.stars - 1) / 2) + (h.supremeRank ?? 0) + victiniRankBonus
      );
      if (h.speciesId === 251) {
        offlineCapHours = 16;
        helperSummary.push('雪拉比: 离线上限16h');
      } else if (h.speciesId === 492) {
        autoFeedBerry = true;
        berryChargeMult = 1 + Math.min(2.0, (0.5 + rank * 0.25) * mewDouble);
        helperSummary.push(`谢米: 自动续吃+场次+${Math.round((berryChargeMult - 1) * 100)}%`);
      } else if (h.speciesId === 494) {
        rewardMult = 1 + Math.min(0.5, (0.15 + rank * 0.04) * mewDouble);
        helperSummary.push(
          `比克提尼: 辅助等阶+1 & 收益+${Math.round((rewardMult - 1) * 100)}%`
        );
      } else if (h.speciesId === 719) {
        undergroundBonus = Math.min(1.5, (0.3 + rank * 0.14) * mewDouble);
        helperSummary.push(`蒂安希: 地下掉落+${Math.round(undergroundBonus * 100)}%`);
      }
    }
  }

  return {
    offlineCapHours,
    berryChargeMult,
    autoFeedBerry,
    rewardMult,
    shinyEggMult,
    undergroundBonus,
    hasDitto,
    helperSummary,
  };
}

export function setDaycareDitto(
  state: GameState,
  uid: string | null,
  now = Date.now()
): GameState {
  const daycare = ensureDaycare(state.daycare);
  if (uid === null) {
    if (!daycare.dittoUid) return state;
    const prevMon = state.collection.find((p) => p.uid === daycare.dittoUid);
    const nextTimers = { ...(daycare.candyTimersMs ?? {}) };
    delete nextTimers[daycare.dittoUid];
    const name = prevMon ? POKEDEX[prevMon.speciesId]?.name ?? '百变怪' : '百变怪';
    return {
      ...state,
      daycare: {
        ...daycare,
        dittoUid: null,
        candyTimersMs: nextTimers,
      },
      logs: appendLog(state.logs, 'system', `🧬 已撤下培育屋【${name}】。`, now),
    };
  }

  const mon = state.collection.find((p) => p.uid === uid);
  if (!mon || mon.speciesId !== 132 || mon.megaId) return state;
  if (
    state.partyUids.includes(uid) ||
    daycare.slotUids.includes(uid) ||
    (daycare.helperUids ?? []).includes(uid)
  ) {
    return state;
  }

  const nextTimers = { ...(daycare.candyTimersMs ?? {}) };
  if (daycare.dittoUid && daycare.dittoUid !== uid) {
    delete nextTimers[daycare.dittoUid];
  }

  return {
    ...state,
    daycare: {
      ...daycare,
      dittoUid: uid,
      candyTimersMs: nextTimers,
    },
    logs: appendLog(
      state.logs,
      mon.shiny ? 'shiny' : 'system',
      `🧬 已派驻【${mon.shiny ? '✨闪光 ' : ''}百变怪】进入培育屋专用槽（产蛋+50%${mon.shiny ? '·闪蛋率提升' : ''}）！`,
      now
    ),
  };
}

export function toggleDaycareHelper(
  state: GameState,
  uid: string,
  now = Date.now()
): GameState {
  const daycare = ensureDaycare(state.daycare);
  const currentHelpers = daycare.helperUids ?? [];

  if (currentHelpers.includes(uid)) {
    const nextHelpers = currentHelpers.filter((id) => id !== uid);
    const nextTimers = { ...(daycare.candyTimersMs ?? {}) };
    delete nextTimers[uid];
    const mon = state.collection.find((p) => p.uid === uid);
    const name = mon ? POKEDEX[mon.speciesId]?.name ?? `#${mon.speciesId}` : uid;
    return {
      ...state,
      daycare: {
        ...daycare,
        helperUids: nextHelpers,
        candyTimersMs: nextTimers,
      },
      logs: appendLog(state.logs, 'system', `🌟 已将幻之助手【${name}】从培育屋撤回。`, now),
    };
  }

  const mon = state.collection.find((p) => p.uid === uid);
  if (!mon || !DAYCARE_MYTHICAL_HELPER_IDS.includes(mon.speciesId) || mon.megaId) return state;
  if (
    state.partyUids.includes(uid) ||
    daycare.slotUids.includes(uid) ||
    daycare.dittoUid === uid ||
    currentHelpers.length >= 2
  ) {
    return state;
  }

  const name = POKEDEX[mon.speciesId]?.name ?? `#${mon.speciesId}`;
  return {
    ...state,
    daycare: {
      ...daycare,
      helperUids: [...currentHelpers, uid],
    },
    logs: appendLog(
      state.logs,
      'system',
      `🌟 已派驻幻之助手【${mon.shiny ? '✨' : ''}${name}】入驻培育屋（${currentHelpers.length + 1}/2）！`,
      now
    ),
  };
}

export function getUnlockedDaycareSlots(state: GameState): number {
  const raw = state.daycare?.unlockedSlots ?? 2;
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 2;
  return Math.max(2, Math.min(DAYCARE_MAX_SLOTS, Math.floor(raw)));
}

export function unlockDaycareSlot(state: GameState, now = Date.now()): GameState {
  const daycare = ensureDaycare(state.daycare);
  const unlocked = getUnlockedDaycareSlots(state);
  if (unlocked >= DAYCARE_MAX_SLOTS) return state;

  const nextSlot = (unlocked + 1) as 3 | 4;
  const cost = DAYCARE_SLOT_UNLOCK_COSTS[nextSlot];
  if (state.coins < cost) return state;

  return {
    ...state,
    coins: state.coins - cost,
    daycare: {
      ...daycare,
      unlockedSlots: nextSlot,
    },
    logs: appendLog(
      state.logs,
      'system',
      `🔓 已解锁培育屋第 ${nextSlot} 槽位！（-${cost.toLocaleString()} 金币）`,
      now
    ),
  };
}

export function getDaycareCandyIntervalMs(mon: OwnedPokemon): number {
  const sp = POKEDEX[mon.speciesId];
  const baseMs =
    sp?.isLegendary || sp?.isMythical
      ? DAYCARE_CANDY_INTERVAL_LEGENDARY_MS
      : DAYCARE_CANDY_INTERVAL_NORMAL_MS;
  return mon.shiny ? baseMs / 5 : baseMs;
}

export function tickDaycareCandies(
  state: GameState,
  dtMs: number,
  _now = Date.now()
): GameState {
  if (!Number.isFinite(dtMs) || dtMs <= 0) return state;
  const daycare = ensureDaycare(state.daycare);
  const candyUids = Array.from(
    new Set([
      ...daycare.slotUids,
      ...(daycare.dittoUid ? [daycare.dittoUid] : []),
      ...(daycare.helperUids ?? []),
    ])
  );
  if (candyUids.length === 0) return state;

  const byUid = new Map(state.collection.map((p) => [p.uid, p]));
  const prevTimers = daycare.candyTimersMs ?? {};
  const nextTimers: Record<string, number> = {};
  let harvested = 0;

  for (const uid of candyUids) {
    const mon = byUid.get(uid);
    if (!mon) continue;
    const intervalMs = getDaycareCandyIntervalMs(mon);
    const updated = (prevTimers[uid] ?? 0) + dtMs;
    if (updated >= intervalMs) {
      const count = Math.floor(updated / intervalMs);
      harvested += count;
      const remainder = updated % intervalMs;
      if (remainder > 0) nextTimers[uid] = remainder;
    } else {
      nextTimers[uid] = updated;
    }
  }

  const prevFactory = state.candyFactory;
  const nextFactory =
    harvested > 0
      ? {
          speedLevel: prevFactory?.speedLevel ?? 0,
          storageLevel: prevFactory?.storageLevel ?? 0,
          rareCandies: prevFactory?.rareCandies ?? 0,
          expCandies: (prevFactory?.expCandies ?? 0) + harvested,
          progressMs: prevFactory?.progressMs ?? 0,
          totalProduced: prevFactory?.totalProduced ?? 0,
        }
      : prevFactory;

  return {
    ...state,
    daycare: {
      ...daycare,
      candyTimersMs: nextTimers,
    },
    ...(harvested > 0 ? { candyFactory: nextFactory } : {}),
  };
}

function genToRegion(gen: number): RegionId {
  switch (gen) {
    case 1:
      return 'kanto';
    case 2:
      return 'johto';
    case 3:
      return 'hoenn';
    case 4:
      return 'sinnoh';
    case 5:
      return 'unova';
    default:
      return 'kalos';
  }
}

function pickWeightedSpecies(
  pool: number[],
  pokedex: GameState['pokedex'],
  rng: () => number
): number {
  const uniqueValid = Array.from(new Set(pool)).filter((id) => Boolean(POKEDEX[id]));
  if (uniqueValid.length === 0) return BABY_POOL[0];

  let totalWeight = 0;
  const weights = uniqueValid.map((id) => {
    const w = pokedex[id]?.caught ? 1 : 2.2;
    totalWeight += w;
    return w;
  });

  let roll = rng() * totalWeight;
  for (let i = 0; i < uniqueValid.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return uniqueValid[i];
  }
  return uniqueValid[uniqueValid.length - 1];
}

function getSlottedPokemon(state: GameState, daycare: DaycareState): OwnedPokemon[] {
  const byId = new Map(state.collection.map((p) => [p.uid, p]));
  return daycare.slotUids
    .map((id) => byId.get(id))
    .filter((p): p is OwnedPokemon => Boolean(p));
}

export function findBaseForm(speciesId: number): number {
  let current = speciesId;
  const visited = new Set<number>();
  while (EVOLVES_FROM_MAP.has(current) && !visited.has(current)) {
    visited.add(current);
    const parent = EVOLVES_FROM_MAP.get(current);
    if (parent === undefined) break;
    current = parent;
  }
  return current;
}

export function toggleDaycareSlot(state: GameState, uid: string): GameState {
  const now = Date.now();
  const daycare = ensureDaycare(state.daycare);
  const existingIdx = daycare.slotUids.indexOf(uid);

  if (existingIdx >= 0) {
    const nextSlotUids = daycare.slotUids.filter((id) => id !== uid);
    const nextTimers = { ...(daycare.candyTimersMs ?? {}) };
    delete nextTimers[uid];
    const mon = state.collection.find((p) => p.uid === uid);
    const monName = mon ? POKEDEX[mon.speciesId]?.name ?? `#${mon.speciesId}` : uid;
    return {
      ...state,
      daycare: {
        ...daycare,
        slotUids: nextSlotUids,
        candyTimersMs: nextTimers,
      },
      logs: appendLog(
        state.logs,
        'system',
        `🥚 已将【${monName}】从培育屋接回。`,
        now
      ),
    };
  }

  const mon = state.collection.find((p) => p.uid === uid);
  if (!mon) return state;
  if (daycare.dittoUid === uid || (daycare.helperUids ?? []).includes(uid)) {
    return {
      ...state,
      logs: appendLog(
        state.logs,
        'system',
        '⚠️ 该宝可梦正在担任百变怪或幻之助手，无法同时放入普通寄养槽！',
        now
      ),
    };
  }
  if (daycare.slotUids.length >= getUnlockedDaycareSlots(state)) return state;

  const monName = POKEDEX[mon.speciesId]?.name ?? `#${mon.speciesId}`;
  const inParty = state.partyUids.includes(uid);
  if (inParty && state.partyUids.length <= 1) {
    return {
      ...state,
      logs: appendLog(
        state.logs,
        'system',
        '⚠️ 队伍中至少需保留 1 只出战宝可梦，无法放入培育屋！',
        now
      ),
    };
  }

  const nextPartyUids = inParty ? state.partyUids.filter((id) => id !== uid) : state.partyUids;
  const nextPinnedPartyUids = (state.pinnedPartyUids ?? []).filter((id) => id !== uid);
  const nextBuddyUid =
    state.buddyUid === uid ? (nextPartyUids[0] ?? null) : state.buddyUid;

  return {
    ...state,
    partyUids: nextPartyUids,
    pinnedPartyUids: nextPinnedPartyUids,
    buddyUid: nextBuddyUid,
    daycare: {
      ...daycare,
      slotUids: [...daycare.slotUids, uid],
    },
    logs: appendLog(
      state.logs,
      'system',
      inParty
        ? `🥚 已将【${mon.shiny ? '✨' : ''}${monName}】Lv.${mon.level} 从出战队伍移入培育屋寄养！`
        : `🥚 已将【${mon.shiny ? '✨' : ''}${monName}】Lv.${mon.level} 放入培育屋寄养！`,
      now
    ),
  };
}

export function createEggItem(
  kind: EggKind,
  speciesId: number,
  now: number = Date.now()
): EggItem {
  return {
    id: localUid('egg', now),
    kind,
    speciesId,
    steps: 0,
    stepsRequired: STEPS_BY_KIND[kind],
    createdAt: now,
    guaranteedShiny: kind === 'shiny',
  };
}

export function grantEggToHatchery(
  state: GameState,
  kind: EggKind,
  rng: () => number = Math.random,
  now: number = Date.now()
): GameState {
  const daycare = ensureDaycare(state.daycare);
  if (daycare.eggs.length >= HATCHERY_MAX_EGGS) {
    return {
      ...state,
      stardust: state.stardust + FULL_HATCHERY_STARDUST_FALLBACK,
      daycare,
      logs: appendLog(
        state.logs,
        'system',
        `🥚 孵蛋槽已满（${HATCHERY_MAX_EGGS}/${HATCHERY_MAX_EGGS}），获得的【${EGG_KIND_LABEL[kind]}】自动折算为 +${FULL_HATCHERY_STARDUST_FALLBACK} 星尘！`,
        now
      ),
    };
  }

  let pool: number[];
  if (kind === 'baby') {
    pool = BABY_POOL;
  } else if (kind === 'rare' || kind === 'shiny') {
    pool = RARE_EGG_POOL;
  } else {
    const slotted = getSlottedPokemon(state, daycare);
    const parentBases = slotted.map((p) => findBaseForm(p.speciesId));
    pool = parentBases.length > 0 ? parentBases : BABY_POOL;
  }

  const speciesId = pickWeightedSpecies(pool, state.pokedex, rng);
  const egg = createEggItem(kind, speciesId, now);
  const nextEggs = [...daycare.eggs, egg];

  return {
    ...state,
    daycare: {
      ...daycare,
      eggs: nextEggs,
    },
    logs: appendLog(
      state.logs,
      kind === 'shiny' ? 'shiny' : 'system',
      `🥚 获得了【${EGG_KIND_LABEL[kind]}】（${nextEggs.length}/${HATCHERY_MAX_EGGS}），需 ${egg.stepsRequired} 场战斗胜利即可破壳！`,
      now
    ),
  };
}

export function buyHatcheryEgg(
  state: GameState,
  kind: 'baby' | 'rare' | 'shiny',
  rng: () => number = Math.random,
  now: number = Date.now()
): GameState {
  const daycare = ensureDaycare(state.daycare);
  if (daycare.eggs.length >= HATCHERY_MAX_EGGS) return state;

  const cost = EGG_SHOP_COSTS[kind];
  if (cost.currency === 'coins') {
    if (state.coins < cost.amount) return state;
    return grantEggToHatchery(
      { ...state, coins: state.coins - cost.amount, daycare },
      kind,
      rng,
      now
    );
  }

  if (state.stardust < cost.amount) return state;
  return grantEggToHatchery(
    { ...state, stardust: state.stardust - cost.amount, daycare },
    kind,
    rng,
    now
  );
}

export function advanceDaycareProgress(
  state: GameState,
  battlesWon: number,
  rng: () => number = Math.random,
  now: number = Date.now()
): GameState {
  if (battlesWon <= 0) return state;

  const daycare = ensureDaycare(state.daycare);
  const helperBonuses = getDaycareHelperBonuses(state);
  const slotSet = new Set(daycare.slotUids);
  const slottedMons = getSlottedPokemon(state, daycare);
  const levelCap = getCurrentLevelCap(state);
  const route = ROUTE_MAP[state.activeRouteId] ?? ROUTE_MAP.kanto_r1;
  const avgLv = Math.round((route.minLevel + route.maxLevel) / 2);
  const perBattle = Math.max(8, Math.round((8 + avgLv * 2.4) * 0.45));
  const expGain = Math.round(battlesWon * perBattle);

  // 1. Award bonus EXP to slotted Pokémon up to current level cap (and auto-evolve when enabled).
  let nextCollection = state.collection;
  let nextPokedex = state.pokedex;
  let nextLogs = state.logs;
  if (slottedMons.length > 0 && (expGain > 0 || state.autoCatch.autoEvolve)) {
    const pokedexDraft = { ...state.pokedex };
    let pokedexChanged = false;
    nextCollection = state.collection.map((mon) => {
      if (!slotSet.has(mon.uid)) return mon;
      let level = mon.level;
      let exp = mon.exp;
      let speciesId = mon.speciesId;

      if (expGain > 0 && level < levelCap) {
        exp += expGain;
        while (level < levelCap) {
          const needed = expForLevel(level);
          if (exp >= needed) {
            exp -= needed;
            level += 1;
          } else {
            break;
          }
        }
        if (level >= levelCap) {
          exp = Math.min(exp, expForLevel(levelCap));
        }
      }

      if (state.autoCatch.autoEvolve) {
        const visited = new Set<number>([speciesId]);
        while (true) {
          const sp = POKEDEX[speciesId];
          if (!sp || sp.evolvesTo.length !== 1) break;
          const evo = sp.evolvesTo.find((e) => level >= e.level && !visited.has(e.to));
          if (!evo || !POKEDEX[evo.to]) break;
          const oldName = sp.name;
          speciesId = evo.to;
          visited.add(speciesId);
          const newSp = POKEDEX[speciesId];
          const prevDex = pokedexDraft[speciesId];
          pokedexDraft[speciesId] = {
            seen: true,
            caught: true,
            shinyCaught: Boolean(prevDex?.shinyCaught || mon.shiny),
            count: (prevDex?.count ?? 0) + 1,
          };
          pokedexChanged = true;
          nextLogs = appendLog(
            nextLogs,
            'evolve',
            `🌟 培育屋进化！【${mon.shiny ? '✨' : ''}${oldName}】进化为了【${newSp.name}】(Lv.${level})！`,
            now
          );
        }
      }

      return { ...mon, level, exp, speciesId };
    });
    if (pokedexChanged) nextPokedex = pokedexDraft;
  }

  // 2. Increment steps on all eggs (capped at stepsRequired).
  const nextEggs = daycare.eggs.map((egg) => ({
    ...egg,
    steps: Math.min(egg.stepsRequired, egg.steps + battlesWon),
  }));

  // 3. Advance egg breeding counter when at least 1 Pokémon is in daycare.
  let nextEggProgress = daycare.eggProgressBattles;

  if (slottedMons.length >= 1) {
    const eggStepGain = helperBonuses.hasDitto
      ? Math.max(battlesWon, Math.round(battlesWon * 1.5))
      : battlesWon;
    nextEggProgress += eggStepGain;
    const parentBasePool = slottedMons.map((p) => findBaseForm(p.speciesId));

    while (nextEggProgress >= DAYCARE_EGG_BATTLES) {
      if (nextEggs.length >= HATCHERY_MAX_EGGS) {
        nextEggProgress = DAYCARE_EGG_BATTLES;
        break;
      }
      nextEggProgress -= DAYCARE_EGG_BATTLES;
      const speciesId = pickWeightedSpecies(parentBasePool, state.pokedex, rng);
      nextEggs.push(createEggItem('normal', speciesId, now));
      nextLogs = appendLog(
        nextLogs,
        'system',
        `🥚 培育屋传来好消息！寄养的宝可梦产出了一颗新的宝可梦蛋（${nextEggs.length}/${HATCHERY_MAX_EGGS}）！`,
        now
      );
    }
  }

  return {
    ...state,
    collection: nextCollection,
    pokedex: nextPokedex,
    daycare: {
      ...daycare,
      eggProgressBattles: nextEggProgress,
      eggs: nextEggs,
    },
    logs: nextLogs,
  };
}

export function hatchEgg(
  state: GameState,
  eggId: string,
  rng: () => number = Math.random,
  now: number = Date.now()
): { state: GameState; speciesId: number; shiny: boolean; wasNewDex: boolean; wasFusion: boolean } | null {
  const daycare = ensureDaycare(state.daycare);
  const egg = daycare.eggs.find((item) => item.id === eggId);
  if (!egg || egg.steps < egg.stepsRequired) return null;

  const slotted = getSlottedPokemon(state, daycare);
  const helperBonuses = getDaycareHelperBonuses(state);
  const hasShinyParent = slotted.some((p) => p.shiny);
  const baseShinyOdds = egg.kind === 'normal' && hasShinyParent ? 1 / 12 : 1 / 24;
  const shinyOdds = Math.min(1, baseShinyOdds * helperBonuses.shinyEggMult);
  const hatchedShiny = egg.guaranteedShiny ? true : rng() < shinyOdds;

  const level = Math.max(5, Math.min(getCurrentLevelCap(state), 5));
  const speciesId = egg.speciesId;
  const sp = POKEDEX[speciesId] ?? POKEDEX[25];

  const nextEggs = daycare.eggs.filter((item) => item.id !== eggId);
  const prevDex = state.pokedex[speciesId];
  const wasNewDex = !prevDex?.caught;

  const nextPokedex = {
    ...state.pokedex,
    [speciesId]: {
      seen: true,
      caught: true,
      shinyCaught: Boolean(prevDex?.shinyCaught || hatchedShiny),
      count: (prevDex?.count ?? 0) + 1,
    },
  };

  const existingIdx = state.collection.findIndex((p) => p.speciesId === speciesId);
  let wasFusion = false;
  let bonusStardust = 0;
  const nextCollection = [...state.collection];

  const hatchedIvs = rollIvs(3, rng);
  const hatchedNature = rollNature(rng);

  if (existingIdx >= 0) {
    const existing = nextCollection[existingIdx];
    nextCollection[existingIdx] = {
      ...existing,
      stars: Math.min(10, existing.stars + 1),
      shiny: existing.shiny || hatchedShiny,
      locked: existing.locked || hatchedShiny,
      ivs: mergeIvs(existing.ivs, hatchedIvs),
    };
    wasFusion = true;
    bonusStardust = FUSION_BONUS_STARDUST;
  } else {
    const mon: OwnedPokemon = {
      uid: localUid('eggpk', now),
      speciesId,
      level,
      exp: 0,
      shiny: hatchedShiny,
      stars: 1,
      megaId: null,
      supremeRank: 0,
      caughtAt: now,
      caughtRegion: genToRegion(sp.gen),
      locked: hatchedShiny || Boolean(sp.isLegendary || sp.isMythical),
      nature: hatchedNature,
      ivs: hatchedIvs,
      evs: [0, 0, 0, 0, 0, 0],
    };
    nextCollection.push(mon);
  }

  const tagParts: string[] = [];
  if (hatchedShiny) tagParts.push('✨闪光');
  if (wasNewDex) tagParts.push('新图鉴');
  if (wasFusion) tagParts.push(`融合升★+${FUSION_BONUS_STARDUST}星尘`);
  const tagText = tagParts.length > 0 ? `（${tagParts.join('·')}）` : '';

  const nextState: GameState = {
    ...state,
    stardust: state.stardust + bonusStardust,
    collection: nextCollection,
    pokedex: nextPokedex,
    daycare: {
      ...daycare,
      eggs: nextEggs,
      totalHatched: daycare.totalHatched + 1,
    },
    stats: {
      ...state.stats,
      totalCaught: state.stats.totalCaught + 1,
      totalShinies: state.stats.totalShinies + (hatchedShiny ? 1 : 0),
    },
    logs: appendLog(
      state.logs,
      hatchedShiny ? 'shiny' : 'catch',
      `🐣 破壳孵化！【${EGG_KIND_LABEL[egg.kind]}】孵出了【${hatchedShiny ? '✨' : ''}${sp.name}】Lv.${level}${tagText}！`,
      now
    ),
  };

  return {
    state: nextState,
    speciesId,
    shiny: hatchedShiny,
    wasNewDex,
    wasFusion,
  };
}

export function petDaycarePokemon(state: GameState, now = Date.now()): GameState {
  const daycare = ensureDaycare(state.daycare);
  const interactions = (daycare.interactions ?? 0) + 1;
  const hasResident = daycare.slotUids.length > 0 || Boolean(daycare.dittoUid);
  const nextEggProgress = hasResident
    ? daycare.eggProgressBattles + 1
    : daycare.eggProgressBattles;
  const logs =
    interactions === 50
      ? appendLog(
          state.logs,
          'system',
          '🎉 培育屋互动满 50 次！解锁限定头像框【开心果】！',
          now
        )
      : state.logs;

  return {
    ...state,
    daycare: {
      ...daycare,
      interactions,
      eggProgressBattles: nextEggProgress,
    },
    logs,
  };
}

export function claimManaphyQuestReward(state: GameState, now = Date.now()): GameState {
  const daycare = ensureDaycare(state.daycare);
  const claimedTier = daycare.manaphyClaimedTier ?? 0;
  const nextTier = MANAPHY_QUEST_TIERS.find((t) => t.tier === claimedTier + 1);
  if (!nextTier || daycare.totalHatched < nextTier.eggs) {
    return state;
  }

  const sp = POKEDEX[nextTier.speciesId] ?? POKEDEX[490];
  if (nextTier.tier === 3) {
    if (daycare.eggs.length < HATCHERY_MAX_EGGS) {
      const shinyEgg: EggItem = {
        id: localUid('egg', now),
        kind: 'shiny',
        speciesId: nextTier.speciesId,
        steps: 0,
        stepsRequired: 12,
        createdAt: now,
        guaranteedShiny: true,
      };
      const nextEggs = [...daycare.eggs, shinyEgg];
      return {
        ...state,
        daycare: {
          ...daycare,
          eggs: nextEggs,
          manaphyClaimedTier: 3,
        },
        logs: appendLog(
          state.logs,
          'shiny',
          `👑 孵蛋里程碑达成（${nextTier.eggs} 颗）！领取了【${nextTier.label}】（${nextEggs.length}/${HATCHERY_MAX_EGGS}，12 场破壳）！`,
          now
        ),
      };
    }

    const mon: OwnedPokemon = {
      uid: localUid('qstpk', now),
      speciesId: nextTier.speciesId,
      level: 20,
      exp: 0,
      shiny: true,
      stars: 1,
      megaId: null,
      supremeRank: 0,
      caughtAt: now,
      caughtRegion: genToRegion(sp.gen),
      locked: true,
      nature: rollNature(),
      ivs: rollIvs(3),
      evs: [0, 0, 0, 0, 0, 0],
    };
    const prevDex = state.pokedex[nextTier.speciesId];
    return {
      ...state,
      collection: [...state.collection, mon],
      pokedex: {
        ...state.pokedex,
        [nextTier.speciesId]: {
          seen: true,
          caught: true,
          shinyCaught: true,
          count: (prevDex?.count ?? 0) + 1,
        },
      },
      daycare: {
        ...daycare,
        manaphyClaimedTier: 3,
      },
      stats: {
        ...state.stats,
        totalCaught: state.stats.totalCaught + 1,
        totalShinies: state.stats.totalShinies + 1,
      },
      logs: appendLog(
        state.logs,
        'shiny',
        `👑 孵蛋里程碑达成（${nextTier.eggs} 颗）！孵蛋槽已满，直接获赠【✨闪光 ${sp.name}】Lv.20（保底 3V）！`,
        now
      ),
    };
  }

  const mon: OwnedPokemon = {
    uid: localUid('qstpk', now),
    speciesId: nextTier.speciesId,
    level: 20,
    exp: 0,
    shiny: nextTier.shiny,
    stars: 1,
    megaId: null,
    supremeRank: 0,
    caughtAt: now,
    caughtRegion: genToRegion(sp.gen),
    locked: true,
    nature: rollNature(),
    ivs: rollIvs(3),
    evs: [0, 0, 0, 0, 0, 0],
  };
  const prevDex = state.pokedex[nextTier.speciesId];
  return {
    ...state,
    collection: [...state.collection, mon],
    pokedex: {
      ...state.pokedex,
      [nextTier.speciesId]: {
        seen: true,
        caught: true,
        shinyCaught: Boolean(prevDex?.shinyCaught || nextTier.shiny),
        count: (prevDex?.count ?? 0) + 1,
      },
    },
    daycare: {
      ...daycare,
      manaphyClaimedTier: nextTier.tier,
    },
    stats: {
      ...state.stats,
      totalCaught: state.stats.totalCaught + 1,
      totalShinies: state.stats.totalShinies + (nextTier.shiny ? 1 : 0),
    },
    logs: appendLog(
      state.logs,
      'catch',
      `🎁 孵蛋里程碑达成（${nextTier.eggs} 颗）！领取了【${nextTier.label}】Lv.20（保底 3V）！`,
      now
    ),
  };
}
