import { WEATHER_META } from '../data/items';
import { REGION_MAP, REGIONS, ROUTE_MAP, type RegionDef, type RouteDef } from '../data/regions';
import type { GameState, RegionId, WeatherType } from '../types/game';
import { getRegionBadges, isRegionUnlocked } from './stats';

export interface MissingDexRouteItem {
  routeId: string;
  routeName: string;
  regionId: RegionId;
  regionName: string;
  missingSpeciesIds: number[];
  weatherMissingIds: number[];
  currentWeatherIcon: string;
  currentWeatherName: string;
  totalMissing: number;
}

export interface FarmRouteEntry {
  routeId: string;
  routeName: string;
  regionId: RegionId;
  regionName: string;
  coinsPerHour: number;
  expPerHour: number;
  avgLevel: number;
}

export interface FarmingRadarReport {
  currentRoute: FarmRouteEntry;
  bestCoinRoute: FarmRouteEntry;
  bestExpRoute: FarmRouteEntry;
  coinGainPct: number;
  expGainPct: number;
}

export interface WeatherAlertItem {
  regionId: RegionId;
  regionName: string;
  routeId: string;
  routeName: string;
  weatherIcon: string;
  weatherName: string;
  missingSpeciesIds: number[];
}

interface UnlockedRoute {
  region: RegionDef;
  route: RouteDef;
}

function getUnlockedRoutes(state: GameState): UnlockedRoute[] {
  const result: UnlockedRoute[] = [];
  for (const reg of REGIONS) {
    if (!isRegionUnlocked(state, reg.id)) continue;
    const badges = getRegionBadges(state, reg.id);
    for (const rt of reg.routes) {
      if (badges >= rt.requiredBadges) {
        result.push({ region: reg, route: rt });
      }
    }
  }
  return result;
}

function collectUniqueMissingIds(
  state: GameState,
  ...lists: ReadonlyArray<ReadonlyArray<number>>
): number[] {
  const seen = new Set<number>();
  const missing: number[] = [];
  for (const list of lists) {
    for (const id of list) {
      if (seen.has(id)) continue;
      seen.add(id);
      if (!state.pokedex[id]?.caught) {
        missing.push(id);
      }
    }
  }
  return missing;
}

function buildFarmRouteEntry(
  region: RegionDef,
  route: RouteDef,
  battlesPerHour: number,
  coinMult: number,
  expMult: number
): FarmRouteEntry {
  const avgLevel = Math.round((route.minLevel + route.maxLevel) / 2);
  return {
    routeId: route.id,
    routeName: route.name,
    regionId: region.id,
    regionName: region.name,
    coinsPerHour: Math.round(battlesPerHour * (14 + avgLevel * 3.8) * coinMult),
    expPerHour: Math.round(battlesPerHour * (16 + avgLevel * 7.2) * expMult),
    avgLevel,
  };
}

function calcGainPct(best: number, current: number): number {
  if (current <= 0) return 0;
  return Math.max(0, Math.round(((best - current) / current) * 100));
}

export function findBestMissingDexRoutes(state: GameState, limit = 4): MissingDexRouteItem[] {
  const safeLimit = Math.max(0, Math.floor(limit));
  if (safeLimit === 0) return [];

  const unlocked = getUnlockedRoutes(state);
  const items: MissingDexRouteItem[] = [];

  for (const { region, route } of unlocked) {
    const curWeather: WeatherType = state.weatherByRegion[region.id] ?? 'clear';
    const weatherMeta = WEATHER_META[curWeather] ?? WEATHER_META.clear;
    const weatherSpawns = route.weatherSpawns?.[curWeather] ?? [];

    const weatherMissingIds = collectUniqueMissingIds(state, weatherSpawns);
    const missingSpeciesIds = collectUniqueMissingIds(
      state,
      route.spawns,
      route.rareSpawns,
      weatherSpawns
    );
    const totalMissing = missingSpeciesIds.length;
    if (totalMissing === 0) continue;

    items.push({
      routeId: route.id,
      routeName: route.name,
      regionId: region.id,
      regionName: region.name,
      missingSpeciesIds,
      weatherMissingIds,
      currentWeatherIcon: weatherMeta.icon,
      currentWeatherName: weatherMeta.name,
      totalMissing,
    });
  }

  items.sort((a, b) => {
    if (b.weatherMissingIds.length !== a.weatherMissingIds.length) {
      return b.weatherMissingIds.length - a.weatherMissingIds.length;
    }
    return b.totalMissing - a.totalMissing;
  });

  return items.slice(0, safeLimit);
}

export function findBestFarmingRoutes(state: GameState): FarmingRadarReport {
  const speedMult = state.gameSpeed * (1 + (state.upgrades.battle_speed ?? 0) * 0.1);
  const battlesPerHour = Math.round((3600 / 3.4) * speedMult);

  const eliteCoinMult = 1 + Math.min(5, Math.max(0, state.elite?.highestTierCleared ?? 0)) * 0.2;
  const partySet = new Set(state.partyUids);
  const amuletMult = state.collection.some(
    (p) => partySet.has(p.uid) && p.heldItem === 'amulet_coin'
  )
    ? 2.0
    : 1.0;
  const coinMult = eliteCoinMult * amuletMult;

  const expShareMult = 1 + (state.upgrades.exp_share ?? 0) * 0.14;
  const luckyEggMult =
    state.activeBerry === 'lucky_egg' && state.activeBerryRemaining > 0 ? 1.5 : 1.0;
  const expMult = expShareMult * luckyEggMult;

  const unlocked = getUnlockedRoutes(state);
  const entries = unlocked.map(({ region, route }) =>
    buildFarmRouteEntry(region, route, battlesPerHour, coinMult, expMult)
  );

  const activeRoute = ROUTE_MAP[state.activeRouteId] ?? ROUTE_MAP.kanto_r1;
  const activeRegion = REGION_MAP[activeRoute.regionId] ?? REGIONS[0];
  const currentRoute =
    entries.find((e) => e.routeId === state.activeRouteId) ??
    buildFarmRouteEntry(activeRegion, activeRoute, battlesPerHour, coinMult, expMult);

  let bestCoinRoute = currentRoute;
  let bestExpRoute = currentRoute;
  for (const entry of entries) {
    if (entry.coinsPerHour > bestCoinRoute.coinsPerHour) {
      bestCoinRoute = entry;
    }
    if (entry.expPerHour > bestExpRoute.expPerHour) {
      bestExpRoute = entry;
    }
  }

  return {
    currentRoute,
    bestCoinRoute,
    bestExpRoute,
    coinGainPct: calcGainPct(bestCoinRoute.coinsPerHour, currentRoute.coinsPerHour),
    expGainPct: calcGainPct(bestExpRoute.expPerHour, currentRoute.expPerHour),
  };
}

export function findWeatherExclusiveAlerts(state: GameState): WeatherAlertItem[] {
  const unlocked = getUnlockedRoutes(state);
  const alerts: WeatherAlertItem[] = [];

  for (const { region, route } of unlocked) {
    const curWeather: WeatherType = state.weatherByRegion[region.id] ?? 'clear';
    const weatherSpawns = route.weatherSpawns?.[curWeather] ?? [];
    if (weatherSpawns.length === 0) continue;

    const missingSpeciesIds = collectUniqueMissingIds(state, weatherSpawns);
    if (missingSpeciesIds.length === 0) continue;

    const weatherMeta = WEATHER_META[curWeather] ?? WEATHER_META.clear;
    alerts.push({
      regionId: region.id,
      regionName: region.name,
      routeId: route.id,
      routeName: route.name,
      weatherIcon: weatherMeta.icon,
      weatherName: weatherMeta.name,
      missingSpeciesIds,
    });
  }

  alerts.sort((a, b) => b.missingSpeciesIds.length - a.missingSpeciesIds.length);
  return alerts;
}
