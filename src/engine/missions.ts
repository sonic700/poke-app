import { BALLS, BERRIES } from '../data/items';
import type { MissionDef, MissionReward } from '../data/missions';
import { MEGA_FORMS, POKEDEX } from '../data/pokedex';
import { LEGENDARY_RAIDS } from '../data/raids';
import type { BallId, BerryId, GameState } from '../types/game';

/** Daily featured Legendary Raid reward multiplier (2× coins, stardust & gems) */
export const DAILY_LEGENDARY_REWARD_MULT = 2;

/** Daily featured Shiny Boost Raid shiny rate multiplier (3× shiny odds) */
export const DAILY_SHINY_BOOST_MULT = 3;

/** Optional daily progress shape supported when tracked on GameState */
export interface DailyProgress {
  dateKey: string;
  battlesWon: number;
  catches: number;
  raidsWon: number;
  berriesUsed: number;
  gymsWon: number;
}

type DailyAwareGameState = GameState & {
  daily?: Partial<DailyProgress>;
};

/**
 * Returns local calendar date key in `YYYY-MM-DD` format.
 */
export function getTodayDateKey(now: number = Date.now()): string {
  const d = new Date(now);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function createEmptyDailyProgress(now: number = Date.now()): DailyProgress {
  return {
    dateKey: getTodayDateKey(now),
    battlesWon: 0,
    catches: 0,
    raidsWon: 0,
    berriesUsed: 0,
    gymsWon: 0,
  };
}

export function ensureTodayDailyProgress(
  daily: Partial<DailyProgress> | undefined,
  now: number = Date.now()
): DailyProgress {
  const today = getTodayDateKey(now);
  if (!daily || daily.dateKey !== today) {
    return createEmptyDailyProgress(now);
  }
  return {
    dateKey: today,
    battlesWon: Math.max(0, daily.battlesWon ?? 0),
    catches: Math.max(0, daily.catches ?? 0),
    raidsWon: Math.max(0, daily.raidsWon ?? 0),
    berriesUsed: Math.max(0, daily.berriesUsed ?? 0),
    gymsWon: Math.max(0, daily.gymsWon ?? 0),
  };
}

function getRaidDisplayName(raidId: string): string {
  const raid = LEGENDARY_RAIDS.find((r) => r.id === raidId);
  if (!raid) return raidId;
  if (raid.megaId && MEGA_FORMS[raid.megaId]) {
    return MEGA_FORMS[raid.megaId].name;
  }
  return POKEDEX[raid.speciesId]?.name ?? `#${raid.speciesId}`;
}

/**
 * Deterministically rotates today's 2 featured Legendary Raids from `LEGENDARY_RAIDS`:
 * - `legendaryRaidId`: 2× Raid Rewards
 * - `shinyBoostRaidId`: 3× Shiny Encounter Odds (always distinct from `legendaryRaidId`)
 */
export function getDailyFeaturedRaids(now: number = Date.now()): {
  legendaryRaidId: string;
  shinyBoostRaidId: string;
  label: string;
} {
  const total = LEGENDARY_RAIDS.length;
  if (total === 0) {
    return {
      legendaryRaidId: '',
      shinyBoostRaidId: '',
      label: '今日暂无精选团体战',
    };
  }

  const d = new Date(now);
  // Local calendar day ordinal so rotation advances cleanly at local midnight
  const dayOrdinal = Math.floor(
    Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000
  );
  const safeDay = ((dayOrdinal % 1_000_000) + 1_000_000) % 1_000_000;

  const legendaryIndex = safeDay % total;
  let shinyIndex = (safeDay * 7 + 5) % total;
  if (total > 1 && shinyIndex === legendaryIndex) {
    shinyIndex = (legendaryIndex + 1) % total;
  }

  const legendaryRaidId = LEGENDARY_RAIDS[legendaryIndex].id;
  const shinyBoostRaidId = LEGENDARY_RAIDS[shinyIndex].id;

  const legName = getRaidDisplayName(legendaryRaidId);
  const shinyName = getRaidDisplayName(shinyBoostRaidId);

  return {
    legendaryRaidId,
    shinyBoostRaidId,
    label: `2×奖励·${legName} / 3×闪光·${shinyName}`,
  };
}

/**
 * Convenience helper to inspect daily featured bonuses for a specific Raid ID.
 */
export function getRaidDailyBonuses(
  raidId: string,
  now: number = Date.now()
): {
  isRewardBoost: boolean;
  isShinyBoost: boolean;
  rewardMult: number;
  shinyMult: number;
} {
  const featured = getDailyFeaturedRaids(now);
  const isRewardBoost = raidId === featured.legendaryRaidId;
  const isShinyBoost = raidId === featured.shinyBoostRaidId;
  return {
    isRewardBoost,
    isShinyBoost,
    rewardMult: isRewardBoost ? DAILY_LEGENDARY_REWARD_MULT : 1,
    shinyMult: isShinyBoost ? DAILY_SHINY_BOOST_MULT : 1,
  };
}

function countCaughtDexSpecies(state: GameState): number {
  let count = 0;
  for (const rec of Object.values(state.pokedex)) {
    if (rec?.caught) count += 1;
  }
  return count;
}

function countShinyTotal(state: GameState): number {
  let dexShinies = 0;
  for (const rec of Object.values(state.pokedex)) {
    if (rec?.shinyCaught) dexShinies += 1;
  }
  let ownedShinies = 0;
  for (const mon of state.collection) {
    if (mon.shiny) ownedShinies += 1;
  }
  return Math.max(state.stats.totalShinies, dexShinies, ownedShinies);
}

function countLegendaryCaught(state: GameState): number {
  const ids = new Set<number>();
  for (const [idStr, rec] of Object.entries(state.pokedex)) {
    if (!rec?.caught) continue;
    const id = Number(idStr);
    const sp = POKEDEX[id];
    if (sp?.isLegendary || sp?.isMythical) ids.add(id);
  }
  for (const mon of state.collection) {
    const sp = POKEDEX[mon.speciesId];
    if (sp?.isLegendary || sp?.isMythical) ids.add(mon.speciesId);
  }
  return ids.size;
}

/**
 * Pure progress calculator for any Daily Quest or Achievement mission.
 * Uses `state.daily` when tracked on GameState (auto-zeroing on a new date),
 * and gracefully falls back to `state.stats` / active state if `daily` is absent.
 */
export function getMissionProgress(
  state: GameState,
  mission: MissionDef,
  now: number = Date.now()
): { current: number; target: number; completed: boolean } {
  const target = Math.max(1, mission.target);
  const dailyRaw = (state as DailyAwareGameState).daily;
  const daily = dailyRaw ? ensureTodayDailyProgress(dailyRaw, now) : null;

  let rawCurrent = 0;

  switch (mission.metric) {
    case 'daily_battles':
      rawCurrent = daily ? daily.battlesWon : state.stats.totalBattles;
      break;
    case 'daily_catches':
      rawCurrent = daily ? daily.catches : state.stats.totalCaught;
      break;
    case 'daily_raids':
      rawCurrent = daily ? daily.raidsWon : state.stats.totalRaidsWon;
      break;
    case 'daily_berries':
      rawCurrent = daily
        ? daily.berriesUsed
        : state.activeBerry !== null && state.activeBerryRemaining > 0
          ? 1
          : 0;
      break;
    case 'daily_gyms':
      rawCurrent = daily ? daily.gymsWon : state.defeatedGymIds.length;
      break;
    case 'dex_caught':
      rawCurrent = countCaughtDexSpecies(state);
      break;
    case 'shiny_caught':
      rawCurrent = countShinyTotal(state);
      break;
    case 'gyms_defeated':
      rawCurrent = state.defeatedGymIds.length;
      break;
    case 'region_cleared':
      rawCurrent = mission.regionId && state.clearedRegions.includes(mission.regionId) ? 1 : 0;
      break;
    case 'mega_stones':
      rawCurrent = state.ownedMegaStones.length;
      break;
    case 'legendary_caught':
      rawCurrent = countLegendaryCaught(state);
      break;
    case 'total_catches':
      rawCurrent = Math.max(state.stats.totalCaught, state.collection.length);
      break;
  }

  const clamped = Math.min(Math.max(0, rawCurrent), target);
  return {
    current: clamped,
    target,
    completed: rawCurrent >= target,
  };
}

/**
 * Formats a MissionReward into a concise human-readable reward summary string.
 */
export function formatMissionReward(reward: MissionReward): string {
  const parts: string[] = [];
  if (reward.coins) parts.push(`🪙${reward.coins.toLocaleString()}金币`);
  if (reward.stardust) parts.push(`✨${reward.stardust}星尘`);
  if (reward.raidTickets) parts.push(`🎫团战券×${reward.raidTickets}`);
  if (reward.supremeGems) parts.push(`💠至尊宝石×${reward.supremeGems}`);
  if (reward.balls) {
    for (const [id, qty] of Object.entries(reward.balls) as Array<[BallId, number]>) {
      if (qty > 0) parts.push(`${BALLS[id].name}×${qty}`);
    }
  }
  if (reward.berries) {
    for (const [id, qty] of Object.entries(reward.berries) as Array<[BerryId, number]>) {
      if (qty > 0) parts.push(`${BERRIES[id].icon}${BERRIES[id].name}×${qty}`);
    }
  }
  return parts.join(' · ');
}
