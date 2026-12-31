import { MEGA_FORMS, POKEDEX } from '../data/pokedex';
import { REGIONS } from '../data/regions';
import { SPECIAL_FORMS } from '../data/specialForms';
import { mergeIvs, rollIvs, rollNature } from './genetics';
import { computePokemonStats } from './stats';
import type {
  CandyFactoryState,
  GameState,
  HeldItemId,
  LogEntry,
  OwnedPokemon,
  PokemonType,
  UndergroundExpeditionRun,
  UndergroundState,
  UndergroundTile,
} from '../types/game';

export const EXPEDITION_MAX_SLOTS = 2;

export interface ExpeditionRouteDef {
  id: string;
  name: string;
  icon: string;
  durationMs: number;
  preferredTypes: PokemonType[];
  minPower: number;
  rewardPreview: string;
  coinBase: number;
  stardustBase: number;
}

export const EXPEDITION_ROUTES: ExpeditionRouteDef[] = [
  {
    id: 'exp_fossil',
    name: '浅层化石脉',
    icon: '🦴',
    durationMs: 300_000,
    preferredTypes: ['rock', 'ground'],
    minPower: 120,
    rewardPreview: '随机化石 + 金币/星尘',
    coinBase: 600,
    stardustBase: 45,
  },
  {
    id: 'exp_item',
    name: '晶洞道具坑',
    icon: '🎒',
    durationMs: 600_000,
    preferredTypes: ['steel', 'electric', 'psychic'],
    minPower: 250,
    rewardPreview: '携带道具 + 金币/星尘',
    coinBase: 1200,
    stardustBase: 85,
  },
  {
    id: 'exp_candy',
    name: '深渊糖果窟',
    icon: '🍬',
    durationMs: 1_200_000,
    preferredTypes: ['fairy', 'grass', 'bug'],
    minPower: 400,
    rewardPreview: '神奇糖果 + 经验糖果 + 星尘',
    coinBase: 2200,
    stardustBase: 150,
  },
  {
    id: 'exp_relic',
    name: '秘境神石坑',
    icon: '💠',
    durationMs: 1_800_000,
    preferredTypes: ['dragon', 'ghost', 'dark'],
    minPower: 650,
    rewardPreview: '至尊宝石 + 稀有道具 + 大量星尘',
    coinBase: 3600,
    stardustBase: 260,
  },
];

export const EXPEDITION_ROUTE_MAP: Record<string, ExpeditionRouteDef> = Object.fromEntries(
  EXPEDITION_ROUTES.map((r) => [r.id, r])
);

export const UNDERGROUND_MAX_ENERGY = 12;
export const UNDERGROUND_REGEN_MS = 90_000;
export const UNDERGROUND_GRID_SIZE = 20;
export const UNDERGROUND_COLS = 5;
export const UNDERGROUND_ROWS = 4;
export const UNDERGROUND_FREE_ADVANCE_TILES = 8;

const MAX_LOGS = 60;
const FOSSIL_SHINY_CHANCE = 0.05; // 1/20
const FOSSIL_DUPLICATE_STARDUST = 20;

export interface FossilDef {
  id: string;
  name: string;
  speciesId: number;
  icon: string;
}

export const FOSSIL_DEFS: FossilDef[] = [
  { id: 'helix', name: '贝壳化石', speciesId: 138, icon: '🐚' },
  { id: 'dome', name: '甲壳化石', speciesId: 140, icon: '🦀' },
  { id: 'amber', name: '秘密琥珀', speciesId: 142, icon: '🟠' },
  { id: 'root', name: '根状化石', speciesId: 345, icon: '🪸' },
  { id: 'claw', name: '爪子化石', speciesId: 347, icon: '🦂' },
  { id: 'skull', name: '头盖化石', speciesId: 408, icon: '💀' },
  { id: 'armor', name: '盾牌化石', speciesId: 410, icon: '🛡️' },
  { id: 'cover', name: '背盖化石', speciesId: 564, icon: '🐢' },
  { id: 'plume', name: '羽毛化石', speciesId: 566, icon: '🪶' },
  { id: 'jaw', name: '颚之化石', speciesId: 696, icon: '🦖' },
  { id: 'sail', name: '鳍之化石', speciesId: 698, icon: '🦕' },
];

export const FOSSIL_MAP: Record<string, FossilDef> = FOSSIL_DEFS.reduce(
  (acc, def) => {
    acc[def.id] = def;
    return acc;
  },
  {} as Record<string, FossilDef>
);

const HELD_ITEM_POOL: HeldItemId[] = [
  'life_orb',
  'choice_band',
  'choice_specs',
  'leftovers',
  'amulet_coin',
  'focus_sash',
  'expert_belt',
  'quick_claw',
  'lucky_egg_item',
];

const HELD_ITEM_NAMES: Record<HeldItemId, string> = {
  life_orb: '生命宝珠',
  choice_band: '讲究头带',
  choice_specs: '讲究眼镜',
  leftovers: '吃剩的东西',
  amulet_coin: '护符金币',
  focus_sash: '气势披带',
  expert_belt: '达人带',
  quick_claw: '先制之爪',
  lucky_egg_item: '幸运蛋',
};

let undergroundUidSeq = 1;
function nextUid(prefix: string): string {
  undergroundUidSeq += 1;
  return `${prefix}_${Date.now().toString(36)}_${undergroundUidSeq}`;
}

function pushLog(
  logs: LogEntry[] | undefined,
  kind: LogEntry['kind'],
  text: string,
  now: number
): LogEntry[] {
  const next = [{ id: nextUid('uglog'), ts: now, kind, text }, ...(logs ?? [])];
  return next.length > MAX_LOGS ? next.slice(0, MAX_LOGS) : next;
}

function safeRandIndex(length: number, rng: () => number): number {
  if (length <= 1) return 0;
  const raw = Math.floor(rng() * length);
  return Math.max(0, Math.min(length - 1, raw));
}

function shuffleInPlace<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = safeRandIndex(i + 1, rng);
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

function normalizeUndergroundState(raw?: UndergroundState): UndergroundState {
  const energy =
    typeof raw?.energy === 'number' && Number.isFinite(raw.energy)
      ? Math.max(0, Math.min(UNDERGROUND_MAX_ENERGY, Math.floor(raw.energy)))
      : UNDERGROUND_MAX_ENERGY;
  const energyCooldownMs =
    typeof raw?.energyCooldownMs === 'number' && Number.isFinite(raw.energyCooldownMs)
      ? Math.max(0, Math.min(UNDERGROUND_REGEN_MS, raw.energyCooldownMs))
      : UNDERGROUND_REGEN_MS;
  const layer =
    typeof raw?.layer === 'number' && Number.isFinite(raw.layer)
      ? Math.max(1, Math.floor(raw.layer))
      : 1;
  const grid = Array.isArray(raw?.grid) ? raw.grid : [];
  const fossils = { ...(raw?.fossils ?? {}) };
  const totalDigs =
    typeof raw?.totalDigs === 'number' && Number.isFinite(raw.totalDigs)
      ? Math.max(0, Math.floor(raw.totalDigs))
      : 0;
  const totalRevived =
    typeof raw?.totalRevived === 'number' && Number.isFinite(raw.totalRevived)
      ? Math.max(0, Math.floor(raw.totalRevived))
      : 0;

  return {
    energy,
    energyCooldownMs,
    layer,
    grid,
    fossils,
    totalDigs,
    totalRevived,
    expeditions: Array.isArray(raw?.expeditions) ? raw.expeditions : [],
  };
}

function normalizeCandyFactoryState(raw?: CandyFactoryState): CandyFactoryState {
  return {
    speedLevel: raw?.speedLevel ?? 1,
    storageLevel: raw?.storageLevel ?? 1,
    rareCandies: raw?.rareCandies ?? 0,
    expCandies: raw?.expCandies ?? 0,
    progressMs: raw?.progressMs ?? 0,
    totalProduced: raw?.totalProduced ?? 0,
  };
}

function computeCurrentLevelCap(state: GameState): number {
  const defeated = state.defeatedGymIds ?? [];
  const cleared = state.clearedRegions ?? [];
  for (const reg of REGIONS) {
    if (reg.unlockRequirement && !cleared.includes(reg.unlockRequirement)) {
      break;
    }
    for (const gym of reg.gyms) {
      if (!defeated.includes(gym.id)) {
        return gym.levelCapBefore;
      }
    }
  }
  return 250;
}

export function getDigPatternIndices(
  index: number,
  tool: 'pickaxe' | 'hammer'
): number[] {
  if (!Number.isInteger(index) || index < 0 || index >= UNDERGROUND_GRID_SIZE) {
    return [];
  }
  if (tool === 'pickaxe') {
    return [index];
  }
  const row = Math.floor(index / UNDERGROUND_COLS);
  const col = index % UNDERGROUND_COLS;
  const candidates: Array<[number, number]> = [
    [row, col],
    [row - 1, col],
    [row + 1, col],
    [row, col - 1],
    [row, col + 1],
  ];
  const indices: number[] = [];
  for (const [r, c] of candidates) {
    if (r >= 0 && r < UNDERGROUND_ROWS && c >= 0 && c < UNDERGROUND_COLS) {
      indices.push(r * UNDERGROUND_COLS + c);
    }
  }
  return indices;
}

export function generateUndergroundGrid(
  layer: number,
  rng: () => number = Math.random
): UndergroundTile[] {
  const safeLayer = Math.max(1, Math.floor(layer || 1));
  const tiles: UndergroundTile[] = [];

  // 1-2 fossils (2 when layer >= 3 or rng() < 0.4)
  const fossilCount = safeLayer >= 3 || rng() < 0.4 ? 2 : 1;
  for (let i = 0; i < fossilCount; i += 1) {
    const def = FOSSIL_DEFS[safeRandIndex(FOSSIL_DEFS.length, rng)];
    tiles.push({ revealed: false, reward: 'fossil', fossilId: def.id });
  }

  // 1-2 candies
  const candyCount = rng() < 0.5 ? 2 : 1;
  for (let i = 0; i < candyCount; i += 1) {
    tiles.push({ revealed: false, reward: 'candy' });
  }

  // 1 held-item drop
  tiles.push({ revealed: false, reward: 'item' });

  // 2-3 stardust
  const stardustCount = rng() < 0.5 ? 3 : 2;
  for (let i = 0; i < stardustCount; i += 1) {
    tiles.push({ revealed: false, reward: 'stardust' });
  }

  // 3-4 coins
  const coinsCount = rng() < 0.5 ? 4 : 3;
  for (let i = 0; i < coinsCount; i += 1) {
    tiles.push({ revealed: false, reward: 'coins' });
  }

  // Occasional supreme gem on layer >= 2
  if (safeLayer >= 2 && rng() < 0.35) {
    tiles.push({ revealed: false, reward: 'gem' });
  }

  // Fill remaining slots with empty rock
  while (tiles.length < UNDERGROUND_GRID_SIZE) {
    tiles.push({ revealed: false, reward: 'empty' });
  }

  return shuffleInPlace(tiles.slice(0, UNDERGROUND_GRID_SIZE), rng);
}

export function ensureUndergroundGrid(
  state: GameState,
  rng: () => number = Math.random
): GameState {
  const existing = state.underground;
  if (
    existing &&
    Array.isArray(existing.grid) &&
    existing.grid.length === UNDERGROUND_GRID_SIZE
  ) {
    return state;
  }
  const ug = normalizeUndergroundState(existing);
  return {
    ...state,
    underground: {
      ...ug,
      grid: generateUndergroundGrid(ug.layer, rng),
    },
  };
}

export function digUndergroundTile(
  state: GameState,
  index: number,
  tool: 'pickaxe' | 'hammer',
  rng: () => number = Math.random,
  now: number = Date.now()
): GameState {
  const baseState = ensureUndergroundGrid(state, rng);
  if (!Number.isInteger(index) || index < 0 || index >= UNDERGROUND_GRID_SIZE) {
    return baseState;
  }

  const ug = normalizeUndergroundState(baseState.underground);
  const cost = tool === 'hammer' ? 2 : 1;
  if (ug.energy < cost) {
    return baseState;
  }

  const targets = getDigPatternIndices(index, tool);
  const unrevealedTargets = targets.filter((i) => !ug.grid[i]?.revealed);
  if (unrevealedTargets.length === 0) {
    return baseState;
  }

  const nextGrid = ug.grid.map((tile) => ({ ...tile }));
  const nextFossils: Record<string, number> = { ...ug.fossils };
  const nextHeldItems: Partial<Record<HeldItemId, number>> = {
    ...(baseState.heldItems ?? {}),
  };
  const baseCandy = normalizeCandyFactoryState(baseState.candyFactory);

  let coinsGained = 0;
  let stardustGained = 0;
  let candiesGained = 0;
  let gemsGained = 0;
  const fossilsFound: string[] = [];
  const itemsFound: string[] = [];

  for (const idx of unrevealedTargets) {
    const tile = nextGrid[idx];
    if (!tile) continue;
    tile.revealed = true;
    tile.claimed = true;

    switch (tile.reward) {
      case 'coins':
        coinsGained += 120 + ug.layer * 45;
        break;
      case 'stardust':
        stardustGained += 18 + ug.layer * 5;
        break;
      case 'fossil': {
        const fid =
          tile.fossilId && FOSSIL_MAP[tile.fossilId]
            ? tile.fossilId
            : FOSSIL_DEFS[0].id;
        tile.fossilId = fid;
        nextFossils[fid] = (nextFossils[fid] ?? 0) + 1;
        fossilsFound.push(FOSSIL_MAP[fid].name);
        break;
      }
      case 'candy':
        candiesGained += 1;
        break;
      case 'item': {
        const itemId = HELD_ITEM_POOL[safeRandIndex(HELD_ITEM_POOL.length, rng)];
        nextHeldItems[itemId] = (nextHeldItems[itemId] ?? 0) + 1;
        itemsFound.push(HELD_ITEM_NAMES[itemId]);
        break;
      }
      case 'gem':
        gemsGained += 1;
        break;
      case 'empty':
      default:
        break;
    }
  }

  const nextEnergy = ug.energy - cost;
  const nextCooldownMs =
    ug.energy >= UNDERGROUND_MAX_ENERGY
      ? UNDERGROUND_REGEN_MS
      : ug.energyCooldownMs > 0
        ? ug.energyCooldownMs
        : UNDERGROUND_REGEN_MS;

  const rewardParts: string[] = [];
  if (fossilsFound.length > 0) {
    rewardParts.push(`化石【${fossilsFound.join('、')}】`);
  }
  if (gemsGained > 0) {
    rewardParts.push(`至尊宝石 ×${gemsGained}`);
  }
  if (itemsFound.length > 0) {
    rewardParts.push(`道具【${itemsFound.join('、')}】`);
  }
  if (candiesGained > 0) {
    rewardParts.push(`神奇糖果 ×${candiesGained}`);
  }
  if (stardustGained > 0) {
    rewardParts.push(`星尘 +${stardustGained}`);
  }
  if (coinsGained > 0) {
    rewardParts.push(`金币 +${coinsGained}`);
  }

  const toolLabel = tool === 'hammer' ? '大锤' : '镐子';
  const summary =
    rewardParts.length > 0
      ? `⛏️ 地下挖掘（第${ug.layer}层·${toolLabel}）：${rewardParts.join('、')}！`
      : `⛏️ 地下挖掘（第${ug.layer}层·${toolLabel}）：凿开了 ${unrevealedTargets.length} 块岩层，这片只有碎石……`;

  return {
    ...baseState,
    coins: (baseState.coins ?? 0) + coinsGained,
    stardust: (baseState.stardust ?? 0) + stardustGained,
    supremeGems: (baseState.supremeGems ?? 0) + gemsGained,
    heldItems: nextHeldItems,
    candyFactory:
      candiesGained > 0
        ? {
            ...baseCandy,
            rareCandies: baseCandy.rareCandies + candiesGained,
          }
        : baseCandy,
    underground: {
      ...ug,
      energy: nextEnergy,
      energyCooldownMs: nextCooldownMs,
      grid: nextGrid,
      fossils: nextFossils,
      totalDigs: ug.totalDigs + 1,
    },
    logs: pushLog(baseState.logs, 'system', summary, now),
  };
}

export function advanceUndergroundLayer(
  state: GameState,
  rng: () => number = Math.random
): GameState {
  const ug = normalizeUndergroundState(state.underground);
  const revealedCount = ug.grid.filter((tile) => tile?.revealed).length;
  const isFree = revealedCount >= UNDERGROUND_FREE_ADVANCE_TILES;
  const cost = isFree ? 0 : 1;

  if (ug.energy < cost) {
    return state;
  }

  const nextLayer = ug.layer + 1;
  const nextEnergy = ug.energy - cost;
  const nextCooldownMs =
    cost > 0 && ug.energy >= UNDERGROUND_MAX_ENERGY
      ? UNDERGROUND_REGEN_MS
      : ug.energyCooldownMs;

  const logText = `⛏️ 下潜至地下大洞窟第 ${nextLayer} 层！${
    isFree ? `（已凿开 ${revealedCount} 格·免费）` : '（消耗 1 体力）'
  }新的矿脉已展开！`;

  return {
    ...state,
    underground: {
      ...ug,
      energy: nextEnergy,
      energyCooldownMs: nextCooldownMs,
      layer: nextLayer,
      grid: generateUndergroundGrid(nextLayer, rng),
    },
    logs: pushLog(state.logs, 'system', logText, Date.now()),
  };
}

export interface ReviveFossilResult {
  state: GameState;
  speciesId: number;
  shiny: boolean;
  wasNewDex: boolean;
  wasFusion: boolean;
}

export function reviveFossil(
  state: GameState,
  fossilId: string,
  rng: () => number = Math.random,
  now: number = Date.now()
): ReviveFossilResult | null {
  const def = FOSSIL_MAP[fossilId];
  if (!def) {
    return null;
  }

  const ug = normalizeUndergroundState(state.underground);
  const ownedCount = ug.fossils[fossilId] ?? 0;
  if (ownedCount <= 0) {
    return null;
  }

  const nextFossils: Record<string, number> = {
    ...ug.fossils,
    [fossilId]: ownedCount - 1,
  };

  const shiny = rng() < FOSSIL_SHINY_CHANCE;
  const levelCap = computeCurrentLevelCap(state);
  const revivedLevel = Math.max(5, Math.min(levelCap, 15));

  const prevDex = state.pokedex[def.speciesId];
  const wasNewDex = !prevDex?.caught;
  const nextPokedex: GameState['pokedex'] = {
    ...state.pokedex,
    [def.speciesId]: {
      seen: true,
      caught: true,
      shinyCaught: Boolean(prevDex?.shinyCaught || shiny),
      count: (prevDex?.count ?? 0) + 1,
    },
  };

  const nextCollection = [...state.collection];
  const existingIdx = nextCollection.findIndex(
    (p) => p.speciesId === def.speciesId
  );

  let wasFusion = false;
  let bonusStardust = 0;

  const fossilIvs = rollIvs(3, rng);
  const fossilNature = rollNature(rng);

  if (existingIdx >= 0) {
    const existing = nextCollection[existingIdx];
    nextCollection[existingIdx] = {
      ...existing,
      stars: Math.min(10, existing.stars + 1),
      shiny: existing.shiny || shiny,
      locked: existing.locked || shiny,
      level: Math.max(existing.level, revivedLevel),
      ivs: mergeIvs(existing.ivs, fossilIvs),
    };
    wasFusion = true;
    bonusStardust = FOSSIL_DUPLICATE_STARDUST;
  } else {
    const revivedMon: OwnedPokemon = {
      uid: nextUid('fos'),
      speciesId: def.speciesId,
      level: revivedLevel,
      exp: 0,
      shiny,
      stars: 1,
      megaId: null,
      supremeRank: 0,
      caughtAt: now,
      caughtRegion: state.activeRegionId,
      locked: shiny,
      nature: fossilNature,
      ivs: fossilIvs,
      evs: [0, 0, 0, 0, 0, 0],
    };
    nextCollection.push(revivedMon);
  }

  const speciesName = POKEDEX[def.speciesId]?.name ?? `#${def.speciesId}`;
  const tags = [
    shiny ? '✨闪光' : '',
    wasNewDex ? '新图鉴' : wasFusion ? `融合升★+${bonusStardust}星尘` : '',
  ]
    .filter(Boolean)
    .join('·');

  const logText = `🧬 化石复活成功！消耗【${def.name}】复活出${
    shiny ? ' ✨闪光 ' : ' '
  }【${speciesName}】Lv.${revivedLevel}${tags ? `（${tags}）` : ''}！`;

  const nextState: GameState = {
    ...state,
    stardust: (state.stardust ?? 0) + bonusStardust,
    collection: nextCollection,
    pokedex: nextPokedex,
    underground: {
      ...ug,
      fossils: nextFossils,
      totalRevived: ug.totalRevived + 1,
    },
    stats: {
      ...state.stats,
      totalCaught: (state.stats?.totalCaught ?? 0) + 1,
      totalShinies: (state.stats?.totalShinies ?? 0) + (shiny ? 1 : 0),
    },
    logs: pushLog(state.logs, shiny ? 'shiny' : 'catch', logText, now),
  };

  return {
    state: nextState,
    speciesId: def.speciesId,
    shiny,
    wasNewDex,
    wasFusion,
  };
}

function getPokemonTypes(mon: OwnedPokemon): PokemonType[] {
  if (mon.megaId && MEGA_FORMS[mon.megaId]) {
    return MEGA_FORMS[mon.megaId].types;
  }
  if (!mon.megaId && mon.formId && SPECIAL_FORMS[mon.formId]) {
    return SPECIAL_FORMS[mon.formId].types;
  }
  return POKEDEX[mon.speciesId]?.types ?? [];
}

export function getExpeditionBusyUids(state: GameState): Set<string> {
  const busy = new Set<string>(state.partyUids ?? []);
  for (const uid of state.daycare?.slotUids ?? []) {
    busy.add(uid);
  }
  for (const run of state.underground?.expeditions ?? []) {
    for (const uid of run.partyUids) {
      busy.add(uid);
    }
  }
  return busy;
}

export function countPreferredTypeMatches(
  mons: OwnedPokemon[],
  preferredTypes: PokemonType[]
): number {
  let count = 0;
  for (const mon of mons) {
    const types = getPokemonTypes(mon);
    if (types.some((t) => preferredTypes.includes(t))) {
      count += 1;
    }
  }
  return count;
}

export function pickIdleExpeditionTeam(
  state: GameState,
  routeId: string,
  maxCount = 3
): OwnedPokemon[] {
  const route = EXPEDITION_ROUTE_MAP[routeId];
  if (!route) return [];
  const busy = getExpeditionBusyUids(state);
  const idle = state.collection.filter((mon) => !busy.has(mon.uid));
  const powerByUid = new Map<string, number>();
  for (const mon of idle) {
    powerByUid.set(mon.uid, computePokemonStats(mon).power);
  }
  const scored = [...idle].sort((a, b) => {
    const aMatch = getPokemonTypes(a).some((t) => route.preferredTypes.includes(t)) ? 1 : 0;
    const bMatch = getPokemonTypes(b).some((t) => route.preferredTypes.includes(t)) ? 1 : 0;
    if (aMatch !== bMatch) return bMatch - aMatch;
    return (powerByUid.get(b.uid) ?? 0) - (powerByUid.get(a.uid) ?? 0);
  });
  return scored.slice(0, Math.max(1, Math.min(3, maxCount)));
}

export function startUndergroundExpedition(
  state: GameState,
  routeId: string,
  partyUids: string[],
  now: number = Date.now()
): GameState {
  const route = EXPEDITION_ROUTE_MAP[routeId];
  if (!route) return state;

  const ug = normalizeUndergroundState(state.underground);
  const existingRuns = ug.expeditions ?? [];
  if (existingRuns.length >= EXPEDITION_MAX_SLOTS) {
    return state;
  }

  const byUid = new Map(state.collection.map((p) => [p.uid, p]));
  const busy = getExpeditionBusyUids(state);
  const validUids: string[] = [];
  const seen = new Set<string>();

  for (const uid of partyUids) {
    if (validUids.length >= 3) break;
    if (!uid || seen.has(uid)) continue;
    if (!byUid.has(uid)) continue;
    if (busy.has(uid)) continue;
    seen.add(uid);
    validUids.push(uid);
  }

  if (validUids.length < 1) {
    return state;
  }

  const newRun: UndergroundExpeditionRun = {
    id: nextUid('exp'),
    routeId: route.id,
    partyUids: validUids,
    startedAt: now,
    durationMs: route.durationMs,
    elapsedMs: 0,
    completed: false,
  };

  const logText = `🧭 地下远征出发！【${route.name}】（${validUids.length}只）预计 ${Math.round(
    route.durationMs / 60_000
  )} 分钟后归来！`;

  return {
    ...state,
    underground: {
      ...ug,
      expeditions: [...existingRuns, newRun],
    },
    logs: pushLog(state.logs, 'system', logText, now),
  };
}

export function advanceUndergroundExpeditions(
  state: GameState,
  deltaMs: number
): GameState {
  const runs = state.underground?.expeditions;
  if (!runs || runs.length === 0) {
    return state;
  }
  const safeDelta = Math.max(0, Number.isFinite(deltaMs) ? deltaMs : 0);
  if (safeDelta === 0) {
    return state;
  }

  let changed = false;
  const nextRuns = runs.map((run) => {
    if (run.completed) return run;
    const nextElapsed = Math.min(run.durationMs, run.elapsedMs + safeDelta);
    const nextCompleted = nextElapsed >= run.durationMs;
    if (nextElapsed === run.elapsedMs && nextCompleted === run.completed) {
      return run;
    }
    changed = true;
    return {
      ...run,
      elapsedMs: nextElapsed,
      completed: nextCompleted,
    };
  });

  if (!changed) {
    return state;
  }

  return {
    ...state,
    underground: {
      ...state.underground,
      expeditions: nextRuns,
    },
  };
}

export function claimUndergroundExpedition(
  state: GameState,
  runId: string,
  rng: () => number = Math.random,
  now: number = Date.now()
): { state: GameState; summary: string } | null {
  const ug = normalizeUndergroundState(state.underground);
  const runs = ug.expeditions ?? [];
  const run = runs.find((r) => r.id === runId);
  if (!run || !run.completed) {
    return null;
  }

  const route = EXPEDITION_ROUTE_MAP[run.routeId];
  if (!route) {
    return null;
  }

  const byUid = new Map(state.collection.map((p) => [p.uid, p]));
  const assignedMons = run.partyUids
    .map((uid) => byUid.get(uid))
    .filter((p): p is OwnedPokemon => Boolean(p));

  const matchCount = countPreferredTypeMatches(assignedMons, route.preferredTypes);
  const typeBonus = 1 + matchCount * 0.25;
  const totalPower = assignedMons.reduce(
    (sum, mon) => sum + computePokemonStats(mon).power,
    0
  );
  const powerBonus = totalPower >= route.minPower ? 1.15 : 1.0;
  const mult = typeBonus * powerBonus;

  const coinsGained = Math.round((route.coinBase + ug.layer * 180) * mult);
  const stardustGained = Math.round((route.stardustBase + ug.layer * 10) * mult);

  const nextFossils: Record<string, number> = { ...ug.fossils };
  const nextHeldItems: Partial<Record<HeldItemId, number>> = {
    ...(state.heldItems ?? {}),
  };
  const baseCandy = normalizeCandyFactoryState(state.candyFactory);

  let rareCandiesGained = 0;
  let expCandiesGained = 0;
  let gemsGained = 0;
  const fossilsFound: string[] = [];
  const itemsFound: string[] = [];

  switch (route.id) {
    case 'exp_fossil': {
      const fossilCount = matchCount >= 2 || rng() < 0.35 * typeBonus ? 2 : 1;
      for (let i = 0; i < fossilCount; i += 1) {
        const def = FOSSIL_DEFS[safeRandIndex(FOSSIL_DEFS.length, rng)];
        nextFossils[def.id] = (nextFossils[def.id] ?? 0) + 1;
        fossilsFound.push(def.name);
      }
      break;
    }
    case 'exp_item': {
      const itemCount = matchCount >= 2 && rng() < 0.5 ? 2 : 1;
      for (let i = 0; i < itemCount; i += 1) {
        const itemId = HELD_ITEM_POOL[safeRandIndex(HELD_ITEM_POOL.length, rng)];
        nextHeldItems[itemId] = (nextHeldItems[itemId] ?? 0) + 1;
        itemsFound.push(HELD_ITEM_NAMES[itemId]);
      }
      break;
    }
    case 'exp_candy': {
      rareCandiesGained = 1 + (matchCount >= 1 && rng() < 0.45 * typeBonus ? 1 : 0);
      expCandiesGained = 2 + matchCount;
      break;
    }
    case 'exp_relic': {
      gemsGained = 1 + (matchCount >= 2 && rng() < 0.45 ? 1 : 0);
      const itemId = HELD_ITEM_POOL[safeRandIndex(HELD_ITEM_POOL.length, rng)];
      nextHeldItems[itemId] = (nextHeldItems[itemId] ?? 0) + 1;
      itemsFound.push(HELD_ITEM_NAMES[itemId]);
      break;
    }
    default:
      break;
  }

  const parts: string[] = [];
  if (gemsGained > 0) parts.push(`至尊宝石 ×${gemsGained}`);
  if (fossilsFound.length > 0) parts.push(`化石【${fossilsFound.join('、')}】`);
  if (itemsFound.length > 0) parts.push(`道具【${itemsFound.join('、')}】`);
  if (rareCandiesGained > 0) parts.push(`神奇糖果 ×${rareCandiesGained}`);
  if (expCandiesGained > 0) parts.push(`经验糖果 ×${expCandiesGained}`);
  if (stardustGained > 0) parts.push(`星尘 +${stardustGained}`);
  if (coinsGained > 0) parts.push(`金币 +${coinsGained}`);

  const summary = parts.join('、');
  const logText = `🎁 远征归来！【${route.name}】收获：${summary}！`;

  const nextState: GameState = {
    ...state,
    coins: (state.coins ?? 0) + coinsGained,
    stardust: (state.stardust ?? 0) + stardustGained,
    supremeGems: (state.supremeGems ?? 0) + gemsGained,
    heldItems: nextHeldItems,
    candyFactory:
      rareCandiesGained > 0 || expCandiesGained > 0
        ? {
            ...baseCandy,
            rareCandies: baseCandy.rareCandies + rareCandiesGained,
            expCandies: baseCandy.expCandies + expCandiesGained,
          }
        : baseCandy,
    underground: {
      ...ug,
      fossils: nextFossils,
      expeditions: runs.filter((r) => r.id !== runId),
    },
    logs: pushLog(state.logs, 'system', logText, now),
  };

  return { state: nextState, summary };
}
