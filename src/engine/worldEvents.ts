import { POKEDEX } from '../data/pokedex';
import { REGION_MAP } from '../data/regions';
import type { GameState, LogEntry, OwnedPokemon, PokemonType, RegionId, TimeOfDay } from '../types/game';
import { expForLevel, getCurrentLevelCap } from './stats';

const MAX_LOGS = 60;
const ROAM_SLOT_MS = 900_000; // 15 minutes

let weSeq = 1;
function nextUid(prefix = 'we'): string {
  weSeq += 1;
  return `${prefix}_${Date.now().toString(36)}_${weSeq}`;
}

function appendLog(
  logs: LogEntry[],
  kind: LogEntry['kind'],
  text: string,
  now: number
): LogEntry[] {
  return [{ id: nextUid('log'), ts: now, kind, text }, ...logs].slice(0, MAX_LOGS);
}

/** Local time-of-day period: 05-10 morning, 11-18 day, 19-04 night (Ghost/Dark +10% at night). */
export function getTimeOfDayState(now: number = Date.now()): {
  period: TimeOfDay;
  label: string;
  icon: string;
  nightBoostActive: boolean;
} {
  const hour = new Date(now).getHours();
  if (hour >= 5 && hour < 11) {
    return { period: 'morning', label: '早晨', icon: '🌅', nightBoostActive: false };
  }
  if (hour >= 11 && hour < 19) {
    return { period: 'day', label: '白昼', icon: '☀️', nightBoostActive: false };
  }
  return { period: 'night', label: '夜晚', icon: '🌙', nightBoostActive: true };
}

export function getNightTypeDamageMult(moveType: PokemonType, now: number = Date.now()): number {
  if (!getTimeOfDayState(now).nightBoostActive) return 1.0;
  return moveType === 'ghost' || moveType === 'dark' ? 1.1 : 1.0;
}

/** Buddy K.O. threshold by species tier (Common 5, Uncommon 10, Rare 20, Legendary/Mythical 50), ramped below Lv.20. */
export function getBuddyKoThreshold(speciesId: number, level: number): number {
  const sp = POKEDEX[speciesId];
  let tierKo = 10;
  if (!sp) tierKo = 10;
  else if (sp.isLegendary || sp.isMythical || sp.bst >= 580) tierKo = 50;
  else if (sp.bst >= 480) tierKo = 20;
  else if (sp.bst >= 360) tierKo = 10;
  else tierKo = 5;

  const lv = Math.max(1, Math.floor(level));
  if (lv >= 20) return tierKo;
  const startKo = Math.min(5, tierKo);
  return Math.max(startKo, Math.round(startKo + ((tierKo - startKo) * (lv - 1)) / 19));
}

/** Advance Buddy K.O. counter on enemy defeat; grants bonus family EXP candy (3x level candy XP) when reaching threshold. */
export function advanceBuddyKoProgress(
  state: GameState,
  now: number = Date.now()
): GameState {
  if (!state.buddyUid || !state.partyUids.includes(state.buddyUid)) {
    return state;
  }
  const buddyIdx = state.collection.findIndex((p) => p.uid === state.buddyUid);
  if (buddyIdx === -1) return state;

  const buddy = state.collection[buddyIdx];
  const threshold = getBuddyKoThreshold(buddy.speciesId, buddy.level);
  const prevKo = state.buddyKoUid === buddy.uid ? (state.buddyKoCount ?? 0) : 0;
  const nextKo = prevKo + 1;

  if (nextKo < threshold) {
    return {
      ...state,
      buddyKoUid: buddy.uid,
      buddyKoCount: nextKo,
    };
  }

  const cap = getCurrentLevelCap(state);
  const rank = Math.max(0, Math.min(5, Math.floor(buddy.gemRank ?? 0)));
  const bonusExp = Math.max(120, Math.round(Math.floor(0.8 * Math.pow(buddy.level, 2.4) + 10) * 3));
  const buddyName = POKEDEX[buddy.speciesId]?.name ?? `#${buddy.speciesId}`;

  if (buddy.level >= cap) {
    const cf = state.candyFactory;
    return {
      ...state,
      buddyKoUid: buddy.uid,
      buddyKoCount: 0,
      candyFactory: {
        ...cf,
        expCandiesM: (cf.expCandiesM ?? 0) + 1,
      },
      logs: appendLog(
        state.logs,
        'system',
        `🏅 搭档连击奖励！【${buddyName}】累计击倒 ${threshold} 只，获赠经验糖果 M ×1！`,
        now
      ),
    };
  }

  let level = buddy.level;
  let exp = buddy.exp + bonusExp;
  while (level < cap && exp >= expForLevel(level, rank)) {
    exp -= expForLevel(level, rank);
    level += 1;
  }
  if (level >= cap) exp = 0;

  const nextCollection = state.collection.slice();
  nextCollection[buddyIdx] = { ...buddy, level, exp };

  return {
    ...state,
    collection: nextCollection,
    buddyKoUid: buddy.uid,
    buddyKoCount: 0,
    logs: appendLog(
      state.logs,
      'system',
      `🏅 搭档连击奖励！【${buddyName}】击倒 ${threshold} 只自动获得家族糖果（+${bonusExp.toLocaleString()} EXP${level > buddy.level ? ` · 升至 Lv.${level}` : ''}）！`,
      now
    ),
  };
}

const ROAMING_POOLS: Array<{ regionId: RegionId; speciesIds: number[]; level: number }> = [
  { regionId: 'johto', speciesIds: [243, 244, 245], level: 60 },
  { regionId: 'hoenn', speciesIds: [380, 381], level: 65 },
  { regionId: 'sinnoh', speciesIds: [481], level: 70 },
  { regionId: 'unova', speciesIds: [641, 642], level: 75 },
];

export interface ActiveRoamingInfo {
  speciesId: number;
  name: string;
  regionId: RegionId;
  regionName: string;
  level: number;
  remainingMs: number;
}

/** Deterministic 15-minute roaming Legendary slot among unlocked regions (no popup spam). */
export function getActiveRoamingEncounter(
  state: GameState,
  now: number = Date.now()
): ActiveRoamingInfo | null {
  const unlockedPools = ROAMING_POOLS.filter((pool) => {
    const req = REGION_MAP[pool.regionId]?.unlockRequirement;
    return !req || state.clearedRegions.includes(req);
  });
  if (unlockedPools.length === 0) return null;

  const slot = Math.floor(now / ROAM_SLOT_MS);
  const hash = Math.abs((slot * 2654435761) ^ 0x9e3779b9);
  // Active ~67% of slots for excitement while still feeling special
  if (hash % 3 === 0) return null;

  const pool = unlockedPools[hash % unlockedPools.length];
  const speciesId = pool.speciesIds[Math.floor(hash / 7) % pool.speciesIds.length];
  const expiresAt = (slot + 1) * ROAM_SLOT_MS;
  const remainingMs = Math.max(0, expiresAt - now);
  if (remainingMs <= 0) return null;

  return {
    speciesId,
    name: POKEDEX[speciesId]?.name ?? `#${speciesId}`,
    regionId: pool.regionId,
    regionName: REGION_MAP[pool.regionId]?.name ?? pool.regionId,
    level: pool.level,
    remainingMs,
  };
}

export const ZYGARDE_CELLS_TARGET = 100;
export const SPIRITOMB_SOULS_TARGET = 108;

/** Roll regional collectibles after a wild win: Kalos 5% Zygarde Cell, Sinnoh 20% Spiritomb Soul. */
export function rollRegionalCollectibleDrop(
  state: GameState,
  regionId: RegionId,
  rng: () => number = Math.random,
  now: number = Date.now()
): GameState {
  if (regionId === 'kalos') {
    const cur = state.zygardeCells ?? 0;
    if (cur < ZYGARDE_CELLS_TARGET && rng() < 0.05) {
      const next = cur + 1;
      return {
        ...state,
        zygardeCells: next,
        logs: appendLog(
          state.logs,
          'system',
          `🧬 发现基格尔德细胞！（${next}/${ZYGARDE_CELLS_TARGET}）${next >= ZYGARDE_CELLS_TARGET ? ' 已集齐，可在冒险页召唤基格尔德！' : ''}`,
          now
        ),
      };
    }
  } else if (regionId === 'sinnoh') {
    const cur = state.spiritombSouls ?? 0;
    if (cur < SPIRITOMB_SOULS_TARGET && rng() < 0.2) {
      const next = cur + 1;
      return {
        ...state,
        spiritombSouls: next,
        logs: appendLog(
          state.logs,
          'system',
          `👻 收集到飘散的灵魂！（${next}/${SPIRITOMB_SOULS_TARGET}）${next >= SPIRITOMB_SOULS_TARGET ? ' 已集齐，可在冒险页召唤花岩怪！' : ''}`,
          now
        ),
      };
    }
  }
  return state;
}

export function claimZygardeCellsReward(
  state: GameState,
  rng: () => number = Math.random,
  now: number = Date.now()
): { state: GameState; shiny: boolean } | null {
  if ((state.zygardeCells ?? 0) < ZYGARDE_CELLS_TARGET) return null;
  const shiny = rng() < 0.1;
  const mon: OwnedPokemon = {
    uid: nextUid('zyg'),
    speciesId: 718,
    level: 70,
    exp: 0,
    shiny,
    stars: 1,
    megaId: null,
    supremeRank: 0,
    gemRank: 0,
    caughtAt: now,
    caughtRegion: 'kalos',
    locked: true,
  };
  const prevDex = state.pokedex[718];
  return {
    shiny,
    state: {
      ...state,
      zygardeCells: 0,
      collection: [...state.collection, mon],
      pokedex: {
        ...state.pokedex,
        718: {
          seen: true,
          caught: true,
          shinyCaught: Boolean(prevDex?.shinyCaught || shiny),
          count: (prevDex?.count ?? 0) + 1,
        },
      },
      logs: appendLog(
        state.logs,
        shiny ? 'shiny' : 'raid',
        `🧬 100 枚细胞合体！成功召唤【${shiny ? '✨闪光 ' : ''}基格尔德】Lv.70！`,
        now
      ),
    },
  };
}

export function claimSpiritombSoulsReward(
  state: GameState,
  rng: () => number = Math.random,
  now: number = Date.now()
): { state: GameState; shiny: boolean } | null {
  if ((state.spiritombSouls ?? 0) < SPIRITOMB_SOULS_TARGET) return null;
  const shiny = rng() < 0.1;
  const mon: OwnedPokemon = {
    uid: nextUid('spt'),
    speciesId: 442,
    level: 50,
    exp: 0,
    shiny,
    stars: 1,
    megaId: null,
    supremeRank: 0,
    gemRank: 0,
    caughtAt: now,
    caughtRegion: 'sinnoh',
    locked: true,
  };
  const prevDex = state.pokedex[442];
  return {
    shiny,
    state: {
      ...state,
      spiritombSouls: 0,
      collection: [...state.collection, mon],
      pokedex: {
        ...state.pokedex,
        442: {
          seen: true,
          caught: true,
          shinyCaught: Boolean(prevDex?.shinyCaught || shiny),
          count: (prevDex?.count ?? 0) + 1,
        },
      },
      logs: appendLog(
        state.logs,
        shiny ? 'shiny' : 'raid',
        `👻 108 个灵魂归位！成功召唤【${shiny ? '✨闪光 ' : ''}花岩怪】Lv.50！`,
        now
      ),
    },
  };
}

/** Special evolution condition hints (displayed in TeamTab Pokémon detail panel). */
export function getSpecialEvolutionHint(speciesId: number, state: GameState): string | null {
  const weather = state.weatherByRegion[state.activeRegionId] ?? 'clear';
  const tod = getTimeOfDayState();
  switch (speciesId) {
    case 705:
      return weather === 'rain' || weather === 'thunderstorm'
        ? '🌧 当前雨天，达到 Lv.50 即可进化为黏美龙！'
        : '🌧 特殊条件：在雨天 / 雷暴天气下升至 Lv.50 可进化为黏美龙';
    case 133:
      return tod.period === 'night'
        ? '🌙 当前夜晚：分支进化推荐月亮伊布（白昼偏向太阳伊布）'
        : '☀️ 当前白昼：分支进化推荐太阳伊布（夜晚偏向月亮伊布）';
    case 458: {
      const hasRemoraid = state.partyUids.some(
        (uid) => state.collection.find((m) => m.uid === uid)?.speciesId === 223
      );
      return hasRemoraid
        ? '🐟 队伍已同行铁炮鱼，升级可触发巨翅飞鱼进化！'
        : '🐟 特殊条件：队伍携带铁炮鱼(#223)一同出战可触发进化';
    }
    case 588:
      return '🔄 特殊条件：队伍同行小嘴蜗(#616)可进化为骑士蜗牛';
    case 616:
      return '🔄 特殊条件：队伍同行盖盖虫(#588)可进化为敏捷虫';
    case 686:
      return '🙃 特殊条件：达到 Lv.30 点击进化可翻转进化为乌贼王';
    case 290:
      return '🪲 特殊条件：土居忍士 Lv.20 进化为铁面忍者（箱有空位时兼顾脱壳忍者图鉴）';
    default:
      return null;
  }
}
