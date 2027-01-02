import { MEGA_FORMS, POKEDEX } from '../data/pokedex';
import { REGIONS } from '../data/regions';
import { SPECIAL_FORMS } from '../data/specialForms';
import { getDaycareHelperBonuses } from './daycare';
import { mergeIvs, rollIvs, rollNature } from './genetics';
import { computePokemonStats } from './stats';
import type {
  CandyFactoryState,
  GameState,
  GeodeTier,
  LogEntry,
  OwnedPokemon,
  PokemonType,
  UndergroundExpeditionRun,
  UndergroundGemOffer,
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
    rewardPreview: '随机化石 + 宝石碎片 + 金币/星尘',
    coinBase: 600,
    stardustBase: 45,
  },
  {
    id: 'exp_item',
    name: '晶洞宝藏坑',
    icon: '💎',
    durationMs: 600_000,
    preferredTypes: ['steel', 'electric', 'psychic'],
    minPower: 250,
    rewardPreview: '宝石碎片 + 概率传说宝石 + 经验糖果',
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
    rewardPreview: '神奇糖果 + 经验糖果 + 宝石碎片',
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
    rewardPreview: '传说宝石 + 至尊宝石 + 宝石碎片 + 星尘',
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
export const UNDERGROUND_MAX_LAYER = 1000;

export interface UndergroundThemeDef {
  id: string;
  name: string;
  icon: string;
  accent: string;
  bonusDesc: string;
}

export const UNDERGROUND_THEMES: readonly UndergroundThemeDef[] = [
  { id: 'lush', name: '繁茂', icon: '🌿', accent: '#4ade80', bonusDesc: '草虫矿脉 · 富含生机碎片' },
  { id: 'industrial', name: '工业', icon: '⚙️', accent: '#94a3b8', bonusDesc: '钢铁矿脉 · 齿轮与合金岩层' },
  { id: 'frozen', name: '冰封', icon: '🧊', accent: '#38bdf8', bonusDesc: '寒冰晶层 · 封存远古遗骸' },
  { id: 'bone', name: '骸骨', icon: '🦴', accent: '#fde68a', bonusDesc: '化石墓层 · 远古骨殖密集' },
  { id: 'nest', name: '巢穴', icon: '🕸️', accent: '#c084fc', bonusDesc: '幽暗蛛网 · 虫毒洞穴宝藏' },
  { id: 'meteor', name: '陨石', icon: '☄️', accent: '#fb923c', bonusDesc: '星陨矿床 · 天外能量结晶' },
  { id: 'cavern', name: '溶洞', icon: '💧', accent: '#22d3ee', bonusDesc: '钟乳水窟 · 晶莹滴水矿脉' },
  { id: 'magma', name: '熔岩', icon: '🌋', accent: '#f87171', bonusDesc: '地热火山 · 炙热红莲岩芯' },
  { id: 'abyss_sea', name: '深海', icon: '🌊', accent: '#60a5fa', bonusDesc: '海沟暗流 · 沉没珍珠矿层' },
  { id: 'thunder_mine', name: '雷矿', icon: '⚡', accent: '#facc15', bonusDesc: '磁暴雷脉 · 高能电气水晶' },
  { id: 'ancient_ruin', name: '古代遗迹', icon: '🏛️', accent: '#d6bc8b', bonusDesc: '石碑殿堂 · 失落文明遗宝' },
  { id: 'astral', name: '星界', icon: '🌌', accent: '#e879f9', bonusDesc: '虚空星渊 · 传说神石汇集' },
];

export function getUndergroundTheme(layer: number, overrideId?: string | null): UndergroundThemeDef {
  if (overrideId) {
    const found = UNDERGROUND_THEMES.find((t) => t.id === overrideId);
    if (found) return found;
  }
  const safeLayer = Math.max(1, Math.floor(layer || 1));
  const idx = Math.floor((safeLayer - 1) / 10) % UNDERGROUND_THEMES.length;
  return UNDERGROUND_THEMES[idx];
}

export const THEME_REROLL_SHARD_COST = 20;

export const ARCEUS_PLATE_TYPES: readonly PokemonType[] = [
  'fire', 'water', 'electric', 'grass', 'ice', 'fighting', 'poison', 'ground',
  'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy',
];

export function getArceusPlateBonusPct(state: GameState): number {
  const count = (state.underground?.arceusPlates ?? []).length;
  if (count >= ARCEUS_PLATE_TYPES.length) return 0.2;
  return count * 0.01;
}

export interface GeodeDef {
  tier: GeodeTier;
  name: string;
  icon: string;
  color: string;
  shardMin: number;
  shardMax: number;
  plateChance: number;
  legGemChance: number;
  supremeGemChance: number;
}

export const GEODE_DEFS: GeodeDef[] = [
  { tier: 'common', name: '普通晶洞', icon: '🪨', color: '#94a3b8', shardMin: 8, shardMax: 16, plateChance: 0.04, legGemChance: 0.08, supremeGemChance: 0 },
  { tier: 'rare', name: '稀有晶洞', icon: '🔹', color: '#38bdf8', shardMin: 18, shardMax: 32, plateChance: 0.1, legGemChance: 0.22, supremeGemChance: 0.03 },
  { tier: 'radiant', name: '璀璨晶洞', icon: '✨', color: '#facc15', shardMin: 30, shardMax: 52, plateChance: 0.2, legGemChance: 0.4, supremeGemChance: 0.1 },
  { tier: 'legendary', name: '传说晶洞', icon: '🔮', color: '#c084fc', shardMin: 48, shardMax: 80, plateChance: 0.35, legGemChance: 0.75, supremeGemChance: 0.25 },
  { tier: 'supreme', name: '至尊晶洞', icon: '👑', color: '#fb7185', shardMin: 75, shardMax: 120, plateChance: 0.65, legGemChance: 1.0, supremeGemChance: 0.6 },
];

export const GEODE_MAP: Record<GeodeTier, GeodeDef> = Object.fromEntries(
  GEODE_DEFS.map((g) => [g.tier, g])
) as Record<GeodeTier, GeodeDef>;

export function getUndergroundDepthMult(layer: number): number {
  const safeLayer = Math.max(1, Math.floor(layer || 1));
  return 1 + Math.min(2.0, Math.floor((safeLayer - 1) / 25) * 0.08);
}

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
  const gemShards =
    typeof raw?.gemShards === 'number' && Number.isFinite(raw.gemShards)
      ? Math.max(0, Math.floor(raw.gemShards))
      : 0;
  const legendaryGems =
    typeof raw?.legendaryGems === 'number' && Number.isFinite(raw.legendaryGems)
      ? Math.max(0, Math.floor(raw.legendaryGems))
      : 0;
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
    gemShards,
    legendaryGems,
    geodes: { ...(raw?.geodes ?? {}) },
    arceusPlates: Array.isArray(raw?.arceusPlates) ? [...raw.arceusPlates] : [],
    themeOverrideId: raw?.themeOverrideId ?? null,
    gemShopOffers: Array.isArray(raw?.gemShopOffers) ? raw.gemShopOffers : undefined,
    gemShopRefreshSlot: typeof raw?.gemShopRefreshSlot === 'number' ? raw.gemShopRefreshSlot : undefined,
    totalDigs,
    totalRevived,
    expeditions: Array.isArray(raw?.expeditions) ? raw.expeditions : [],
    autoRepeatExpeditions: Boolean(raw?.autoRepeatExpeditions),
  };
}

function normalizeCandyFactoryState(raw?: CandyFactoryState): CandyFactoryState {
  return {
    ...(raw ?? {}),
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
  return 100;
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
  const baseCandy = normalizeCandyFactoryState(baseState.candyFactory);
  const diancieMult = 1 + getDaycareHelperBonuses(baseState).undergroundBonus;
  const depthMult = getUndergroundDepthMult(ug.layer);

  let coinsGained = 0;
  let stardustGained = 0;
  let candiesGained = 0;
  let expCandiesGained = 0;
  let gemsGained = 0;
  let legendaryGemsGained = 0;
  let gemShardsGained = 0;
  const fossilsFound: string[] = [];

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
        stardustGained += 45;
        expCandiesGained += 2;
        gemShardsGained += Math.round(15 * depthMult * diancieMult);
        break;
      }
      case 'gem':
        gemsGained += 1;
        legendaryGemsGained += 1;
        gemShardsGained += Math.round(12 * depthMult * diancieMult);
        break;
      case 'empty':
      default:
        break;
    }
  }

  if (diancieMult > 1) {
    stardustGained = Math.round(stardustGained * diancieMult);
    candiesGained = candiesGained > 0 ? Math.max(candiesGained, Math.round(candiesGained * diancieMult)) : 0;
    expCandiesGained = expCandiesGained > 0 ? Math.max(expCandiesGained, Math.round(expCandiesGained * diancieMult)) : 0;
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
  if (legendaryGemsGained > 0) {
    rewardParts.push(`传说宝石 ×${legendaryGemsGained}`);
  }
  if (gemShardsGained > 0) {
    rewardParts.push(`宝石碎片 +${gemShardsGained}`);
  }
  if (candiesGained > 0) {
    rewardParts.push(`神奇糖果 ×${candiesGained}`);
  }
  if (expCandiesGained > 0) {
    rewardParts.push(`经验糖果 ×${expCandiesGained}`);
  }
  if (stardustGained > 0) {
    rewardParts.push(`星尘 +${stardustGained}`);
  }
  if (coinsGained > 0) {
    rewardParts.push(`金币 +${coinsGained}`);
  }

  const diancieTag =
    diancieMult > 1 &&
    (stardustGained > 0 || candiesGained > 0 || expCandiesGained > 0 || gemShardsGained > 0)
      ? `（蒂安希+${Math.round((diancieMult - 1) * 100)}%）`
      : '';
  const toolLabel = tool === 'hammer' ? '大锤' : '镐子';
  const summary =
    rewardParts.length > 0
      ? `⛏️ 地下挖掘（第${ug.layer}层·${toolLabel}）：${rewardParts.join('、')}${diancieTag}！`
      : `⛏️ 地下挖掘（第${ug.layer}层·${toolLabel}）：凿开了 ${unrevealedTargets.length} 块岩层，这片只有碎石……`;

  return {
    ...baseState,
    coins: (baseState.coins ?? 0) + coinsGained,
    stardust: (baseState.stardust ?? 0) + stardustGained,
    supremeGems: (baseState.supremeGems ?? 0) + gemsGained,
    candyFactory:
      candiesGained > 0 || expCandiesGained > 0
        ? {
            ...baseCandy,
            rareCandies: baseCandy.rareCandies + candiesGained,
            expCandies: baseCandy.expCandies + expCandiesGained,
          }
        : baseCandy,
    underground: {
      ...ug,
      energy: nextEnergy,
      energyCooldownMs: nextCooldownMs,
      grid: nextGrid,
      fossils: nextFossils,
      gemShards: (ug.gemShards ?? 0) + gemShardsGained,
      legendaryGems: (ug.legendaryGems ?? 0) + legendaryGemsGained,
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

  const nextLayer = Math.min(UNDERGROUND_MAX_LAYER, ug.layer + 1);
  const nextEnergy = ug.energy - cost;
  const nextCooldownMs =
    cost > 0 && ug.energy >= UNDERGROUND_MAX_ENERGY
      ? UNDERGROUND_REGEN_MS
      : ug.energyCooldownMs;

  const theme = getUndergroundTheme(nextLayer);
  const atMax = ug.layer >= UNDERGROUND_MAX_LAYER;
  const logText = atMax
    ? `⛏️ 已达地下大洞窟最深处（第 ${UNDERGROUND_MAX_LAYER} 层·${theme.icon}${theme.name}）！${
        isFree ? `（已凿开 ${revealedCount} 格·免费）` : '（消耗 1 体力）'
      }新的矿脉已展开！`
    : `⛏️ 下潜至地下大洞窟第 ${nextLayer} 层（${theme.icon}${theme.name}）！${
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

export function craftSupremeGemFromLegendary(
  state: GameState,
  now: number = Date.now()
): GameState {
  const ug = normalizeUndergroundState(state.underground);
  const legendaryGems = ug.legendaryGems ?? 0;
  if (legendaryGems < 3) {
    return state;
  }
  return {
    ...state,
    supremeGems: (state.supremeGems ?? 0) + 1,
    underground: {
      ...ug,
      legendaryGems: legendaryGems - 3,
    },
    logs: pushLog(
      state.logs,
      'system',
      '💎 宝石工坊：消耗 3 传说宝石，合成了 1 💠 至尊宝石！',
      now
    ),
  };
}

export function shatterLegendaryGem(
  state: GameState,
  now: number = Date.now()
): GameState {
  const ug = normalizeUndergroundState(state.underground);
  const legendaryGems = ug.legendaryGems ?? 0;
  if (legendaryGems < 1) {
    return state;
  }
  return {
    ...state,
    stardust: (state.stardust ?? 0) + 120,
    underground: {
      ...ug,
      legendaryGems: legendaryGems - 1,
      gemShards: (ug.gemShards ?? 0) + 50,
    },
    logs: pushLog(
      state.logs,
      'system',
      '💎 宝石工坊：粉碎 1 传说宝石，获得 +50 宝石碎片、+120 星尘！',
      now
    ),
  };
}

export function craftRareCandyFromShards(
  state: GameState,
  now: number = Date.now()
): GameState {
  const ug = normalizeUndergroundState(state.underground);
  const gemShards = ug.gemShards ?? 0;
  if (gemShards < 40) {
    return state;
  }
  const baseCandy = normalizeCandyFactoryState(state.candyFactory);
  return {
    ...state,
    candyFactory: {
      ...baseCandy,
      rareCandies: baseCandy.rareCandies + 2,
    },
    underground: {
      ...ug,
      gemShards: gemShards - 40,
    },
    logs: pushLog(
      state.logs,
      'system',
      '💎 宝石工坊：消耗 40 宝石碎片，炼成了 2 🍬 神奇糖果！',
      now
    ),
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

export function toggleAutoRepeatExpeditions(state: GameState): GameState {
  const ug = normalizeUndergroundState(state.underground);
  const next = !ug.autoRepeatExpeditions;
  return {
    ...state,
    underground: {
      ...ug,
      autoRepeatExpeditions: next,
    },
    logs: pushLog(
      state.logs,
      'system',
      next
        ? '🔁 地下远征「自动领奖并续派」已开启（完成时自动收奖并沿同路线再出发）'
        : '🔁 地下远征「自动领奖并续派」已关闭',
      Date.now()
    ),
  };
}

export function advanceUndergroundExpeditions(
  state: GameState,
  deltaMs: number,
  rng: () => number = Math.random,
  now: number = Date.now()
): GameState {
  const runs = state.underground?.expeditions;
  if (!runs || runs.length === 0) {
    return state;
  }
  const safeDelta = Math.max(0, Number.isFinite(deltaMs) ? deltaMs : 0);
  if (safeDelta === 0) {
    return state;
  }

  let cur = state;
  const autoRepeat = Boolean(cur.underground?.autoRepeatExpeditions);

  if (!autoRepeat) {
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
    if (!changed) return state;
    return {
      ...cur,
      underground: {
        ...cur.underground,
        expeditions: nextRuns,
      },
    };
  }

  // Auto-repeat mode: step through cycles cleanly so offline deltaMs also chains repeats (capped at 24 cycles).
  let remainingMs = safeDelta;
  let cycles = 0;
  while (remainingMs > 0 && cycles < 24) {
    cycles += 1;
    const activeRuns = cur.underground?.expeditions ?? [];
    if (activeRuns.length === 0) break;

    const incompleteRuns = activeRuns.filter((r) => !r.completed);
    const minLeft =
      incompleteRuns.length > 0
        ? Math.min(...incompleteRuns.map((r) => Math.max(1, r.durationMs - r.elapsedMs)))
        : 0;
    const step = minLeft > 0 ? Math.min(remainingMs, minLeft) : 0;

    if (step > 0) {
      const nextRuns = activeRuns.map((run) => {
        if (run.completed) return run;
        const nextElapsed = Math.min(run.durationMs, run.elapsedMs + step);
        return {
          ...run,
          elapsedMs: nextElapsed,
          completed: nextElapsed >= run.durationMs,
        };
      });
      cur = {
        ...cur,
        underground: {
          ...cur.underground,
          expeditions: nextRuns,
        },
      };
      remainingMs -= step;
    }

    const doneRuns = (cur.underground?.expeditions ?? []).filter((r) => r.completed);
    if (doneRuns.length === 0) {
      break;
    }
    for (const done of doneRuns) {
      const routeId = done.routeId;
      const claimed = claimUndergroundExpedition(cur, done.id, rng, now);
      if (!claimed) continue;
      cur = claimed.state;
      const idleTeam = pickIdleExpeditionTeam(cur, routeId, 3);
      if (idleTeam.length > 0) {
        cur = startUndergroundExpedition(
          cur,
          routeId,
          idleTeam.map((m) => m.uid),
          now
        );
      }
    }
    if (step === 0 && remainingMs === safeDelta) {
      // Had pre-completed runs only; break after claiming/restarting if no time left to advance
      if (remainingMs <= 0) break;
    }
  }

  return cur;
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
  const diancieMult = 1 + getDaycareHelperBonuses(state).undergroundBonus;
  let stardustGained = Math.round((route.stardustBase + ug.layer * 10) * mult);

  const nextFossils: Record<string, number> = { ...ug.fossils };
  const baseCandy = normalizeCandyFactoryState(state.candyFactory);

  let rareCandiesGained = 0;
  let expCandiesGained = 0;
  let gemsGained = 0;
  let gemShardsGained = 0;
  let legendaryGemsGained = 0;
  const fossilsFound: string[] = [];

  switch (route.id) {
    case 'exp_fossil': {
      const fossilCount = matchCount >= 2 || rng() < 0.35 * typeBonus ? 2 : 1;
      for (let i = 0; i < fossilCount; i += 1) {
        const def = FOSSIL_DEFS[safeRandIndex(FOSSIL_DEFS.length, rng)];
        nextFossils[def.id] = (nextFossils[def.id] ?? 0) + 1;
        fossilsFound.push(def.name);
      }
      gemShardsGained = 8;
      break;
    }
    case 'exp_item': {
      const bonusCount = matchCount >= 2 && rng() < 0.5 ? 2 : 1;
      stardustGained += 45 * bonusCount;
      expCandiesGained += 2 * bonusCount;
      gemShardsGained = 22 + matchCount * 6;
      if (rng() < 0.35 * typeBonus) {
        legendaryGemsGained = 1;
      }
      break;
    }
    case 'exp_candy': {
      rareCandiesGained = 1 + (matchCount >= 1 && rng() < 0.45 * typeBonus ? 1 : 0);
      expCandiesGained = 2 + matchCount;
      gemShardsGained = 14;
      break;
    }
    case 'exp_relic': {
      gemsGained = 1 + (matchCount >= 2 && rng() < 0.45 ? 1 : 0);
      legendaryGemsGained = 1 + (matchCount >= 2 && rng() < 0.45 ? 1 : 0);
      gemShardsGained = 28 + matchCount * 6;
      stardustGained += 45;
      expCandiesGained += 2;
      break;
    }
    default:
      break;
  }

  if (diancieMult > 1) {
    stardustGained = Math.round(stardustGained * diancieMult);
    gemShardsGained = Math.round(gemShardsGained * diancieMult);
    rareCandiesGained =
      rareCandiesGained > 0 ? Math.max(rareCandiesGained, Math.round(rareCandiesGained * diancieMult)) : 0;
    expCandiesGained =
      expCandiesGained > 0 ? Math.max(expCandiesGained, Math.round(expCandiesGained * diancieMult)) : 0;
  }

  const nextLayer = Math.min(UNDERGROUND_MAX_LAYER, ug.layer + 1);
  const nextGeodes: Partial<Record<GeodeTier, number>> = { ...(ug.geodes ?? {}) };
  let droppedGeode: GeodeTier = 'common';
  const rGeode = rng();
  if (route.id === 'exp_relic') {
    droppedGeode = rGeode < 0.14 ? 'supreme' : rGeode < 0.45 ? 'legendary' : 'radiant';
  } else if (route.id === 'exp_item') {
    droppedGeode = rGeode < 0.18 ? 'radiant' : rGeode < 0.65 ? 'rare' : 'common';
  } else if (route.id === 'exp_candy') {
    droppedGeode = rGeode < 0.1 ? 'radiant' : rGeode < 0.5 ? 'rare' : 'common';
  } else {
    droppedGeode = rGeode < 0.35 ? 'rare' : 'common';
  }
  nextGeodes[droppedGeode] = (nextGeodes[droppedGeode] ?? 0) + 1;

  const parts: string[] = [];
  if (gemsGained > 0) parts.push(`至尊宝石 ×${gemsGained}`);
  if (legendaryGemsGained > 0) parts.push(`传说宝石 ×${legendaryGemsGained}`);
  if (gemShardsGained > 0) parts.push(`宝石碎片 +${gemShardsGained}`);
  parts.push(`${GEODE_MAP[droppedGeode].icon}${GEODE_MAP[droppedGeode].name} ×1`);
  if (fossilsFound.length > 0) parts.push(`化石【${fossilsFound.join('、')}】`);
  if (rareCandiesGained > 0) parts.push(`神奇糖果 ×${rareCandiesGained}`);
  if (expCandiesGained > 0) parts.push(`经验糖果 ×${expCandiesGained}`);
  if (stardustGained > 0) parts.push(`星尘 +${stardustGained}`);
  if (coinsGained > 0) parts.push(`金币 +${coinsGained}`);

  const diancieTag =
    diancieMult > 1 ? `（蒂安希+${Math.round((diancieMult - 1) * 100)}%）` : '';
  const summary = parts.join('、');
  const logText = `🎁 远征归来！【${route.name}】收获：${summary}${diancieTag}（深度→第${nextLayer}层）！`;

  const nextState: GameState = {
    ...state,
    coins: (state.coins ?? 0) + coinsGained,
    stardust: (state.stardust ?? 0) + stardustGained,
    supremeGems: (state.supremeGems ?? 0) + gemsGained,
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
      layer: nextLayer,
      gemShards: (ug.gemShards ?? 0) + gemShardsGained,
      legendaryGems: (ug.legendaryGems ?? 0) + legendaryGemsGained,
      geodes: nextGeodes,
      fossils: nextFossils,
      expeditions: runs.filter((r) => r.id !== runId),
    },
    logs: pushLog(state.logs, 'system', logText, now),
  };

  return { state: nextState, summary };
}

export function getRecommendedUndergroundCandidates(
  state: GameState,
  routeId: string,
  limit = 10
): Array<{ mon: OwnedPokemon; power: number; matchesType: boolean }> {
  const route = EXPEDITION_ROUTE_MAP[routeId];
  if (!route) return [];
  const busy = getExpeditionBusyUids(state);
  const preferred = new Set<PokemonType>(route.preferredTypes);
  return state.collection
    .filter((m) => !busy.has(m.uid))
    .map((mon) => {
      const st = computePokemonStats(mon);
      const matchesType = st.types.some((t) => preferred.has(t));
      const score = st.power * (matchesType ? 1.25 : 1.0);
      return { mon, power: st.power, matchesType, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, limit))
    .map(({ mon, power, matchesType }) => ({ mon, power, matchesType }));
}

export function compareMainPartyForRoute(
  state: GameState,
  routeId: string
): {
  mainPartyUids: string[];
  mainPower: number;
  idlePower: number;
  advantagePct: number;
  estDepthGain: number;
} {
  const route = EXPEDITION_ROUTE_MAP[routeId];
  if (!route) {
    return { mainPartyUids: [], mainPower: 0, idlePower: 0, advantagePct: 0, estDepthGain: 0 };
  }
  const byUid = new Map(state.collection.map((p) => [p.uid, p]));
  const inExp = new Set<string>(
    (state.underground?.expeditions ?? []).flatMap((r) => r.partyUids)
  );
  const idleTeam = pickIdleExpeditionTeam(state, routeId, 3);
  const idlePower = idleTeam.reduce((s, m) => s + computePokemonStats(m).power, 0);
  const mainCandidates = state.partyUids
    .map((uid) => byUid.get(uid))
    .filter((m): m is OwnedPokemon => Boolean(m && !inExp.has(m.uid)))
    .sort((a, b) => computePokemonStats(b).power - computePokemonStats(a).power)
    .slice(0, 3);
  const mainPower = mainCandidates.reduce((s, m) => s + computePokemonStats(m).power, 0);
  if (mainCandidates.length === 0 || mainPower <= idlePower) {
    return {
      mainPartyUids: mainCandidates.map((m) => m.uid),
      mainPower,
      idlePower,
      advantagePct: 0,
      estDepthGain: 0,
    };
  }
  const advantagePct = Math.round(((mainPower - idlePower) / Math.max(1, idlePower)) * 100);
  const estDepthGain = Math.max(0, Math.floor(advantagePct / 5));
  return {
    mainPartyUids: mainCandidates.map((m) => m.uid),
    mainPower,
    idlePower,
    advantagePct,
    estDepthGain,
  };
}

/** Open 1 Geode: drops gemShards, chance for legendary/supreme gems, and missing Arceus 17 Plates. */
export function openGeode(
  state: GameState,
  tier: GeodeTier,
  rng: () => number = Math.random,
  now: number = Date.now()
): { state: GameState; rewardText: string; unlockedPlate?: PokemonType } | null {
  const ug = normalizeUndergroundState(state.underground);
  const stock = ug.geodes?.[tier] ?? 0;
  if (stock <= 0) return null;
  const def = GEODE_MAP[tier];
  const shards =
    def.shardMin + Math.floor(rng() * (def.shardMax - def.shardMin + 1));
  const legGems = rng() < def.legGemChance ? 1 : 0;
  const supGems = rng() < def.supremeGemChance ? 1 : 0;

  const ownedPlates = new Set<PokemonType>(ug.arceusPlates ?? []);
  const missingPlates = ARCEUS_PLATE_TYPES.filter((t) => !ownedPlates.has(t));
  let unlockedPlate: PokemonType | undefined;
  const nextPlates = [...(ug.arceusPlates ?? [])];
  if (missingPlates.length > 0 && rng() < def.plateChance) {
    unlockedPlate = missingPlates[safeRandIndex(missingPlates.length, rng)];
    nextPlates.push(unlockedPlate);
  }

  const nextGeodes = { ...(ug.geodes ?? {}), [tier]: Math.max(0, stock - 1) };
  const parts: string[] = [`碎片+${shards}`];
  if (legGems > 0) parts.push(`传说宝石×${legGems}`);
  if (supGems > 0) parts.push(`至尊宝石×${supGems}`);
  if (unlockedPlate) parts.push(`✨新石板(${unlockedPlate.toUpperCase()})`);
  const rewardText = `${def.icon} 开启${def.name}：${parts.join(' · ')}`;

  return {
    unlockedPlate,
    rewardText,
    state: {
      ...state,
      supremeGems: (state.supremeGems ?? 0) + supGems,
      underground: {
        ...ug,
        gemShards: (ug.gemShards ?? 0) + shards,
        legendaryGems: (ug.legendaryGems ?? 0) + legGems,
        geodes: nextGeodes,
        arceusPlates: nextPlates,
      },
      logs: pushLog(state.logs, unlockedPlate ? 'shiny' : 'system', rewardText, now),
    },
  };
}

export function openAllGeodes(
  state: GameState,
  rng: () => number = Math.random,
  now: number = Date.now()
): { state: GameState; opened: number; newPlates: PokemonType[] } {
  let cur = state;
  let opened = 0;
  const newPlates: PokemonType[] = [];
  for (const def of GEODE_DEFS) {
    let guard = 0;
    while ((cur.underground?.geodes?.[def.tier] ?? 0) > 0 && guard < 100) {
      guard += 1;
      const res = openGeode(cur, def.tier, rng, now);
      if (!res) break;
      cur = res.state;
      opened += 1;
      if (res.unlockedPlate) newPlates.push(res.unlockedPlate);
    }
  }
  return { state: cur, opened, newPlates };
}

export function rerollUndergroundTheme(
  state: GameState,
  rng: () => number = Math.random,
  now: number = Date.now()
): GameState {
  const ug = normalizeUndergroundState(state.underground);
  if ((ug.gemShards ?? 0) < THEME_REROLL_SHARD_COST) return state;
  const curTheme = getUndergroundTheme(ug.layer, ug.themeOverrideId);
  const pool = UNDERGROUND_THEMES.filter((t) => t.id !== curTheme.id);
  const nextTheme = pool[safeRandIndex(pool.length, rng)];
  return {
    ...state,
    underground: {
      ...ug,
      gemShards: (ug.gemShards ?? 0) - THEME_REROLL_SHARD_COST,
      themeOverrideId: nextTheme.id,
    },
    logs: pushLog(
      state.logs,
      'system',
      `🎲 已切换地下主题为【${nextTheme.icon} ${nextTheme.name}】（-${THEME_REROLL_SHARD_COST} 碎片）`,
      now
    ),
  };
}

const GEM_SHOP_SLOT_MS = 3 * 3600 * 1000;
export const GEM_SHOP_REROLL_COIN_COST = 5_000;

function generateGemShopOffers(slot: number): UndergroundGemOffer[] {
  let seed = (slot * 2654435761) >>> 0;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const catalog: Array<Omit<UndergroundGemOffer, 'id' | 'bought'>> = [
    { itemKind: 'rareCandy', label: '神奇糖果 ×1', costShards: 35 },
    { itemKind: 'legendaryGem', label: '传说宝石 ×1', costShards: 50 },
    { itemKind: 'supremeGem', label: '至尊宝石 ×1', costShards: 95 },
    { itemKind: 'geode_rare', label: '🔹 稀有晶洞 ×1', costShards: 28 },
    { itemKind: 'geode_supreme', label: '👑 至尊晶洞 ×1', costShards: 110 },
  ];
  const offers: UndergroundGemOffer[] = [];
  for (let i = 0; i < 4; i += 1) {
    const pick = catalog[Math.floor(rand() * catalog.length)];
    offers.push({
      id: `gso_${slot}_${i}`,
      ...pick,
      bought: false,
    });
  }
  return offers;
}

export function getUndergroundGemShopOffers(
  state: GameState,
  now: number = Date.now()
): UndergroundGemOffer[] {
  const slot = Math.floor(now / GEM_SHOP_SLOT_MS);
  const ug = state.underground;
  if (ug?.gemShopRefreshSlot === slot && Array.isArray(ug.gemShopOffers) && ug.gemShopOffers.length > 0) {
    return ug.gemShopOffers;
  }
  return generateGemShopOffers(slot);
}

export function buyUndergroundGemShopOffer(
  state: GameState,
  offerId: string,
  now: number = Date.now()
): GameState {
  const ug = normalizeUndergroundState(state.underground);
  const slot = Math.floor(now / GEM_SHOP_SLOT_MS);
  const offers = getUndergroundGemShopOffers(state, now).map((o) => ({ ...o }));
  const target = offers.find((o) => o.id === offerId);
  if (!target || target.bought) return state;
  if ((ug.gemShards ?? 0) < target.costShards) return state;

  target.bought = true;
  const nextGeodes = { ...(ug.geodes ?? {}) };
  let nextLegGems = ug.legendaryGems ?? 0;
  let nextSupGems = state.supremeGems ?? 0;
  let nextRareCandies = state.candyFactory.rareCandies;

  if (target.itemKind === 'legendaryGem') nextLegGems += 1;
  else if (target.itemKind === 'supremeGem') nextSupGems += 1;
  else if (target.itemKind === 'rareCandy') nextRareCandies += 1;
  else if (target.itemKind === 'geode_rare') nextGeodes.rare = (nextGeodes.rare ?? 0) + 1;
  else if (target.itemKind === 'geode_supreme') nextGeodes.supreme = (nextGeodes.supreme ?? 0) + 1;

  return {
    ...state,
    supremeGems: nextSupGems,
    candyFactory: { ...state.candyFactory, rareCandies: nextRareCandies },
    underground: {
      ...ug,
      gemShards: (ug.gemShards ?? 0) - target.costShards,
      legendaryGems: nextLegGems,
      geodes: nextGeodes,
      gemShopOffers: offers,
      gemShopRefreshSlot: slot,
    },
    logs: pushLog(state.logs, 'system', `🏪 碎片商店兑换成功：【${target.label}】（-${target.costShards} 碎片）`, now),
  };
}

export function rerollUndergroundGemShop(
  state: GameState,
  rng: () => number = Math.random,
  now: number = Date.now()
): GameState {
  if (state.coins < GEM_SHOP_REROLL_COIN_COST) return state;
  const ug = normalizeUndergroundState(state.underground);
  const slot = Math.floor(now / GEM_SHOP_SLOT_MS);
  const customSeed = slot + 1 + Math.floor(rng() * 9999);
  const offers = generateGemShopOffers(customSeed).map((o, idx) => ({
    ...o,
    id: `gso_${slot}_r${idx}_${Math.floor(rng() * 999)}`,
  }));
  return {
    ...state,
    coins: state.coins - GEM_SHOP_REROLL_COIN_COST,
    underground: {
      ...ug,
      gemShopOffers: offers,
      gemShopRefreshSlot: slot,
    },
    logs: pushLog(
      state.logs,
      'system',
      `🔄 已刷新碎片特惠店（-${GEM_SHOP_REROLL_COIN_COST.toLocaleString()}金）`,
      now
    ),
  };
}

export interface DepthSearchReport {
  routeId: string;
  partyUids: string[];
  estStartLayer: number;
  estEndLayer: number;
  estDepthGain: number;
  estGeodeChancePct: number;
  totalPower: number;
  typeMatches: number;
}

/** DepthSearch: predicts deepest safe underground expedition depth using best 3 idle Pokémon. */
export function findOptimalUndergroundDepthTeam(
  state: GameState,
  routeId: string
): DepthSearchReport {
  const ug = normalizeUndergroundState(state.underground);
  const route = EXPEDITION_ROUTE_MAP[routeId];
  const curLayer = ug.layer;
  if (!route) {
    return {
      routeId,
      partyUids: [],
      estStartLayer: curLayer,
      estEndLayer: curLayer,
      estDepthGain: 0,
      estGeodeChancePct: 0,
      totalPower: 0,
      typeMatches: 0,
    };
  }
  const team = pickIdleExpeditionTeam(state, routeId, 3);
  const totalPower = team.reduce((s, m) => s + computePokemonStats(m).power, 0);
  const typeMatches = countPreferredTypeMatches(team, route.preferredTypes);
  const effectiveRatio = (totalPower * (1 + typeMatches * 0.16)) / Math.max(120, route.minPower * 3);
  const estDepthGain = Math.max(1, Math.min(25, Math.round(effectiveRatio * 2.4)));
  const estGeodeChancePct = Math.min(100, Math.round(65 + typeMatches * 10 + Math.min(15, effectiveRatio * 4)));
  return {
    routeId,
    partyUids: team.map((m) => m.uid),
    estStartLayer: curLayer,
    estEndLayer: Math.min(UNDERGROUND_MAX_LAYER, curLayer + estDepthGain),
    estDepthGain,
    estGeodeChancePct,
    totalPower,
    typeMatches,
  };
}
