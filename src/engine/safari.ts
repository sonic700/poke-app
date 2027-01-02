import { POKEDEX } from '../data/pokedex';
import type {
  GameState,
  LogEntry,
  OwnedPokemon,
  RegionId,
  SafariEncounter,
  SafariRunState,
  SafariState,
} from '../types/game';
import { mergeIvs, rollIvs, rollNature } from './genetics';
import { getTodayDateKey } from './missions';
import { computeShinyChance, getCurrentLevelCap, isRegionUnlocked } from './stats';

export const SAFARI_ENTRY_COST = 500;
export const SAFARI_DAILY_FREE_PASSES = 2;
export const SAFARI_BALLS_PER_RUN = 15;

export interface SafariZoneDef {
  regionId: RegionId;
  name: string;
  desc: string;
  accent: string;
  levelMin: number;
  levelMax: number;
  species: number[];
}

export const SAFARI_ZONES: SafariZoneDef[] = [
  {
    regionId: 'kanto',
    name: '浅红原野区',
    desc: '经典草场与池塘生态，栖息袋兽、迷你龙、吉利蛋等关都珍稀种',
    accent: '#ef4444',
    levelMin: 24,
    levelMax: 38,
    species: [115, 123, 127, 128, 147, 113, 133, 111],
  },
  {
    regionId: 'johto',
    name: '湛蓝原野区',
    desc: '海岸山林保护区，常能遇见赫拉克罗斯、幼基拉斯与巨钳螳螂',
    accent: '#f59e0b',
    levelMin: 56,
    levelMax: 70,
    species: [214, 227, 246, 241, 212, 175, 179, 228],
  },
  {
    regionId: 'hoenn',
    name: '水静原野区',
    desc: '热带湿地与岩洞交错，盛产宝贝龙、铁哑铃、丑丑鱼与阿勃梭鲁',
    accent: '#10b981',
    levelMin: 84,
    levelMax: 96,
    species: [371, 374, 349, 359, 357, 280, 304, 328],
  },
  {
    regionId: 'sinnoh',
    name: '野濑大湿地',
    desc: '水汽缭绕的古老沼泽，圆陆鲨、利欧路、花岩怪与洛托姆出没于此',
    accent: '#3b82f6',
    levelMin: 104,
    levelMax: 118,
    species: [443, 447, 442, 479, 446, 451, 453, 449],
  },
  {
    regionId: 'unova',
    name: '自然保护区',
    desc: '隐秘峡谷生态圈，单首龙、燃烧虫、索罗亚与牙牙在此自由繁衍',
    accent: '#a855f7',
    levelMin: 128,
    levelMax: 144,
    species: [633, 636, 570, 610, 597, 607, 624, 530],
  },
  {
    regionId: 'kalos',
    name: '朋友狩猎区',
    desc: '花园般的珍稀栖息地，汇集黏黏宝、独剑鞘、嗡蝠与卡洛斯御三家',
    accent: '#ec4899',
    levelMin: 152,
    levelMax: 172,
    species: [704, 679, 714, 656, 653, 650, 701, 707],
  },
  {
    regionId: 'alola',
    name: '以太生态保护区',
    desc: '碧海与火山交织的群岛秘境，汇集谜拟丘、心鳞宝、具甲武者与阿罗拉御三家',
    accent: '#f97316',
    levelMin: 192,
    levelMax: 222,
    species: [778, 782, 767, 722, 725, 728, 744, 772],
  },
];

export const SAFARI_ZONE_MAP: Record<RegionId, SafariZoneDef> = SAFARI_ZONES.reduce(
  (acc, zone) => {
    acc[zone.regionId] = zone;
    return acc;
  },
  {} as Record<RegionId, SafariZoneDef>
);

const MAX_LOGS = 60;
const SAFARI_DUPLICATE_STARDUST = 18;

let safariUidSeq = 1;
function nextSafariUid(prefix = 'saf'): string {
  safariUidSeq += 1;
  return `${prefix}_${Date.now().toString(36)}_${safariUidSeq}`;
}

function pushSafariLog(
  logs: LogEntry[],
  kind: LogEntry['kind'],
  text: string,
  now: number
): LogEntry[] {
  const next = [{ id: nextSafariUid('slog'), ts: now, kind, text }, ...(logs ?? [])];
  return next.length > MAX_LOGS ? next.slice(0, MAX_LOGS) : next;
}

function randIntInclusive(min: number, max: number, rng: () => number): number {
  const span = Math.max(0, max - min);
  const raw = Math.floor(rng() * (span + 1));
  return min + Math.max(0, Math.min(span, raw));
}

function pickSafariSpecies(
  speciesPool: number[],
  pokedex: GameState['pokedex'],
  rng: () => number
): number {
  let totalWeight = 0;
  const weights = speciesPool.map((id) => {
    const w = pokedex[id]?.caught ? 1 : 2;
    totalWeight += w;
    return w;
  });
  let roll = rng() * totalWeight;
  for (let i = 0; i < speciesPool.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return speciesPool[i];
  }
  return speciesPool[speciesPool.length - 1];
}

function getSpeciesName(speciesId: number): string {
  return POKEDEX[speciesId]?.name ?? `#${speciesId}`;
}

function formatSpeciesLabel(speciesId: number, shiny: boolean): string {
  return `${shiny ? '✨' : ''}${getSpeciesName(speciesId)}`;
}

function rollSafariEncounter(
  state: GameState,
  zone: SafariZoneDef,
  rng: () => number
): SafariEncounter {
  const speciesId = pickSafariSpecies(zone.species, state.pokedex, rng);
  const levelCap = Math.max(5, getCurrentLevelCap(state));
  const minLv = Math.max(5, Math.min(zone.levelMin, levelCap));
  const maxLv = Math.max(minLv, Math.min(zone.levelMax, levelCap));
  const level = randIntInclusive(minLv, maxLv, rng);
  const shinyChance = Math.min(0.15, computeShinyChance(state, zone.regionId) * 2.2);
  const shiny = rng() < shinyChance;
  const catchPct = randIntInclusive(26, 52, rng);
  const fleePct = randIntInclusive(18, 34, rng);
  return {
    speciesId,
    level,
    shiny,
    catchPct,
    fleePct,
    baitCount: 0,
    mudCount: 0,
  };
}

function formatHaulSummary(
  zoneName: string,
  caughtList: SafariRunState['caughtList']
): string {
  if (caughtList.length === 0) {
    return `🌿 离开了【${zoneName}】，本次未带回宝可梦，下次再来试试手气吧！`;
  }
  const shinyCount = caughtList.filter((c) => c.shiny).length;
  const preview = caughtList
    .slice(0, 5)
    .map((c) => formatSpeciesLabel(c.speciesId, c.shiny))
    .join('、');
  const suffix = caughtList.length > 5 ? `等` : '';
  const shinyNote = shinyCount > 0 ? `（含 ✨闪光 ${shinyCount} 只！）` : '';
  return `🌿 【${zoneName}】行程结束！共捕获 ${caughtList.length} 只${shinyNote}：${preview}${suffix}`;
}

function createEmptySafariState(dateKey: string): SafariState {
  return {
    freePassesDateKey: dateKey,
    freePassesLeft: SAFARI_DAILY_FREE_PASSES,
    activeRun: null,
    totalSafariCatches: 0,
  };
}

export function ensureDailySafariPasses(
  state: GameState,
  now: number = Date.now()
): GameState {
  const today = getTodayDateKey(now);
  const current = state.safari;
  if (!current) {
    return {
      ...state,
      safari: createEmptySafariState(today),
    };
  }
  if (current.freePassesDateKey !== today) {
    return {
      ...state,
      safari: {
        freePassesDateKey: today,
        freePassesLeft: SAFARI_DAILY_FREE_PASSES,
        activeRun: current.activeRun ?? null,
        totalSafariCatches: current.totalSafariCatches ?? 0,
      },
    };
  }
  return state;
}

export function enterSafariZone(
  state: GameState,
  regionId: RegionId,
  rng: () => number = Math.random,
  now: number = Date.now()
): GameState {
  const baseState = ensureDailySafariPasses(state, now);
  const zone = SAFARI_ZONE_MAP[regionId];
  if (!zone || !isRegionUnlocked(baseState, regionId)) {
    return baseState;
  }

  const safari = baseState.safari;
  let nextFreePasses = Math.max(0, safari.freePassesLeft ?? 0);
  let nextCoins = baseState.coins;
  let feeLabel = '';

  if (nextFreePasses > 0) {
    nextFreePasses -= 1;
    feeLabel = '使用 1 张免费门票';
  } else if (nextCoins >= SAFARI_ENTRY_COST) {
    nextCoins -= SAFARI_ENTRY_COST;
    feeLabel = `花费 ${SAFARI_ENTRY_COST} 金币`;
  } else {
    return baseState;
  }

  const encounter = rollSafariEncounter(baseState, zone, rng);
  const encName = formatSpeciesLabel(encounter.speciesId, encounter.shiny);
  const lastMessage = encounter.shiny
    ? `✨ 草丛闪烁金光！野生的闪光【${encName}】Lv.${encounter.level} 现身了！`
    : `🌿 进入【${zone.name}】！草丛里跳出了野生的【${encName}】Lv.${encounter.level}！`;

  const run: SafariRunState = {
    regionId,
    ballsLeft: SAFARI_BALLS_PER_RUN,
    encounter,
    caughtList: [],
    lastMessage,
  };

  const logKind: LogEntry['kind'] = encounter.shiny ? 'shiny' : 'system';
  const logText = encounter.shiny
    ? `✨ 原野区奇遇（${zone.name}·${feeLabel}）：初遇闪光【${encName}】Lv.${encounter.level}！`
    : `🌿 进入【${zone.name}】（${feeLabel}），获得 ${SAFARI_BALLS_PER_RUN} 枚原野球，遇到【${encName}】Lv.${encounter.level}！`;

  return {
    ...baseState,
    coins: nextCoins,
    safari: {
      ...safari,
      freePassesLeft: nextFreePasses,
      activeRun: run,
    },
    logs: pushSafariLog(baseState.logs, logKind, logText, now),
  };
}

export type SafariActionType = 'ball' | 'bait' | 'mud' | 'next' | 'exit';

export function safariAction(
  state: GameState,
  action: SafariActionType,
  rng: () => number = Math.random,
  now: number = Date.now()
): GameState {
  const baseState = ensureDailySafariPasses(state, now);
  const safari = baseState.safari;
  const run = safari.activeRun;
  if (!run) {
    return baseState;
  }

  const zone = SAFARI_ZONE_MAP[run.regionId] ?? SAFARI_ZONES[0];
  const enc = run.encounter;
  const encLabel = formatSpeciesLabel(enc.speciesId, enc.shiny);

  if (action === 'exit') {
    const summary = formatHaulSummary(zone.name, run.caughtList);
    return {
      ...baseState,
      safari: {
        ...safari,
        activeRun: null,
      },
      logs: pushSafariLog(baseState.logs, 'system', summary, now),
    };
  }

  if (action === 'next') {
    const nextEnc = rollSafariEncounter(baseState, zone, rng);
    const nextLabel = formatSpeciesLabel(nextEnc.speciesId, nextEnc.shiny);
    const lastMessage = nextEnc.shiny
      ? `✨ 金光乍现！野生的闪光【${nextLabel}】Lv.${nextEnc.level} 出现了！`
      : `👣 换了一片草丛，野生的【${nextLabel}】Lv.${nextEnc.level} 出现了！`;
    const nextLogs = nextEnc.shiny
      ? pushSafariLog(
          baseState.logs,
          'shiny',
          `✨ 原野区遇闪（${zone.name}）：草丛里出现了闪光【${nextLabel}】Lv.${nextEnc.level}！`,
          now
        )
      : baseState.logs;
    return {
      ...baseState,
      safari: {
        ...safari,
        activeRun: {
          ...run,
          encounter: nextEnc,
          lastMessage,
        },
      },
      logs: nextLogs,
    };
  }

  if (action === 'bait') {
    const fleePct = Math.max(4, enc.fleePct - 18);
    const catchPct = Math.max(8, enc.catchPct - 5);
    return {
      ...baseState,
      safari: {
        ...safari,
        activeRun: {
          ...run,
          encounter: {
            ...enc,
            fleePct,
            catchPct,
            baitCount: enc.baitCount + 1,
          },
          lastMessage: `🍎 扔出诱饵！${encLabel}安心进食中，逃跑率降至 ${fleePct}%（捕获率 ${catchPct}%）。`,
        },
      },
    };
  }

  if (action === 'mud') {
    const catchPct = Math.min(95, enc.catchPct + 22);
    const fleePct = Math.min(85, enc.fleePct + 12);
    return {
      ...baseState,
      safari: {
        ...safari,
        activeRun: {
          ...run,
          encounter: {
            ...enc,
            catchPct,
            fleePct,
            mudCount: enc.mudCount + 1,
          },
          lastMessage: `🪨 扔出泥巴！${encLabel}变得浮躁但破绽更大，捕获率升至 ${catchPct}%（逃跑率 ${fleePct}%）。`,
        },
      },
    };
  }

  // action === 'ball'
  if (run.ballsLeft <= 0) {
    const summary = formatHaulSummary(zone.name, run.caughtList);
    return {
      ...baseState,
      safari: {
        ...safari,
        activeRun: null,
      },
      logs: pushSafariLog(baseState.logs, 'system', summary, now),
    };
  }

  const ballsLeft = Math.max(0, run.ballsLeft - 1);
  const caught = rng() * 100 < enc.catchPct;

  if (caught) {
    const prevDex = baseState.pokedex[enc.speciesId];
    const wasNewDex = !prevDex?.caught;
    const nextPokedex: GameState['pokedex'] = {
      ...baseState.pokedex,
      [enc.speciesId]: {
        seen: true,
        caught: true,
        shinyCaught: Boolean(prevDex?.shinyCaught || enc.shiny),
        count: (prevDex?.count ?? 0) + 1,
      },
    };

    const existingIdx = baseState.collection.findIndex(
      (p) => p.speciesId === enc.speciesId
    );
    const nextCollection = [...baseState.collection];
    let bonusStardust = 0;
    let isFusion = false;

    const safariIvs = rollIvs(enc.shiny ? 3 : 2, rng);
    const safariNature = rollNature(rng);

    if (existingIdx >= 0) {
      const existing = nextCollection[existingIdx];
      nextCollection[existingIdx] = {
        ...existing,
        stars: Math.min(10, existing.stars + 1),
        shiny: existing.shiny || enc.shiny,
        locked: existing.locked || enc.shiny,
        level: Math.max(existing.level, enc.level),
        ivs: mergeIvs(existing.ivs, safariIvs),
      };
      bonusStardust = SAFARI_DUPLICATE_STARDUST;
      isFusion = true;
    } else {
      const captured: OwnedPokemon = {
        uid: nextSafariUid('saf'),
        speciesId: enc.speciesId,
        level: enc.level,
        exp: 0,
        shiny: enc.shiny,
        stars: 1,
        megaId: null,
        supremeRank: 0,
        caughtAt: now,
        caughtRegion: run.regionId,
        locked: enc.shiny,
        nature: safariNature,
        ivs: safariIvs,
        evs: [0, 0, 0, 0, 0, 0],
      };
      nextCollection.push(captured);
    }

    const nextCaughtList = [
      ...run.caughtList,
      {
        speciesId: enc.speciesId,
        shiny: enc.shiny,
        level: enc.level,
        wasNewDex,
      },
    ];

    const tags = [
      enc.shiny ? '✨闪光' : '',
      wasNewDex ? '新图鉴' : isFusion ? `重复融合+${bonusStardust}星尘` : '',
    ]
      .filter(Boolean)
      .join('·');

    const catchLog = `🟢 原野区捕获成功（${zone.name}）：收服了【${encLabel}】Lv.${enc.level}${
      tags ? `（${tags}）` : ''
    }！`;

    let nextLogs = pushSafariLog(
      baseState.logs,
      enc.shiny ? 'shiny' : 'catch',
      catchLog,
      now
    );

    const nextStats = {
      ...baseState.stats,
      totalCaught: baseState.stats.totalCaught + 1,
      totalShinies: baseState.stats.totalShinies + (enc.shiny ? 1 : 0),
    };

    const nextTotalSafariCatches = (safari.totalSafariCatches ?? 0) + 1;

    if (ballsLeft <= 0) {
      nextLogs = pushSafariLog(
        nextLogs,
        'system',
        formatHaulSummary(zone.name, nextCaughtList),
        now
      );
      return {
        ...baseState,
        stardust: baseState.stardust + bonusStardust,
        collection: nextCollection,
        pokedex: nextPokedex,
        stats: nextStats,
        safari: {
          ...safari,
          totalSafariCatches: nextTotalSafariCatches,
          activeRun: null,
        },
        logs: nextLogs,
      };
    }

    const stateAfterCatch: GameState = {
      ...baseState,
      stardust: baseState.stardust + bonusStardust,
      collection: nextCollection,
      pokedex: nextPokedex,
      stats: nextStats,
      safari: {
        ...safari,
        totalSafariCatches: nextTotalSafariCatches,
      },
      logs: nextLogs,
    };

    const nextEnc = rollSafariEncounter(stateAfterCatch, zone, rng);
    const nextLabel = formatSpeciesLabel(nextEnc.speciesId, nextEnc.shiny);
    if (nextEnc.shiny) {
      nextLogs = pushSafariLog(
        nextLogs,
        'shiny',
        `✨ 原野区遇闪（${zone.name}）：下一只居然是闪光【${nextLabel}】Lv.${nextEnc.level}！`,
        now
      );
    }

    const lastMessage = `🎉 成功收服【${encLabel}】Lv.${enc.level}${
      tags ? `（${tags}）` : ''
    }！前方草丛又出现了【${nextLabel}】！`;

    return {
      ...stateAfterCatch,
      safari: {
        ...stateAfterCatch.safari,
        activeRun: {
          ...run,
          ballsLeft,
          encounter: nextEnc,
          caughtList: nextCaughtList,
          lastMessage,
        },
      },
      logs: nextLogs,
    };
  }

  // Ball missed -> check flee or end run if 0 balls left
  if (ballsLeft <= 0) {
    const missLog = `🟢 原野球用尽！${encLabel}在最后关头挣脱了原野球。`;
    let nextLogs = pushSafariLog(baseState.logs, 'system', missLog, now);
    nextLogs = pushSafariLog(
      nextLogs,
      'system',
      formatHaulSummary(zone.name, run.caughtList),
      now
    );
    return {
      ...baseState,
      safari: {
        ...safari,
        activeRun: null,
      },
      logs: nextLogs,
    };
  }

  const fled = rng() * 100 < enc.fleePct;
  if (fled) {
    const nextEnc = rollSafariEncounter(baseState, zone, rng);
    const nextLabel = formatSpeciesLabel(nextEnc.speciesId, nextEnc.shiny);
    const nextLogs = nextEnc.shiny
      ? pushSafariLog(
          baseState.logs,
          'shiny',
          `✨ 原野区遇闪（${zone.name}）：闪光【${nextLabel}】Lv.${nextEnc.level} 现身了！`,
          now
        )
      : baseState.logs;
    return {
      ...baseState,
      safari: {
        ...safari,
        activeRun: {
          ...run,
          ballsLeft,
          encounter: nextEnc,
          lastMessage: `💨 糟了！${encLabel}挣脱并逃跑了……新的野生【${nextLabel}】Lv.${nextEnc.level} 出现了！`,
        },
      },
      logs: nextLogs,
    };
  }

  return {
    ...baseState,
    safari: {
      ...safari,
      activeRun: {
        ...run,
        ballsLeft,
        lastMessage: `😣 差一点！${encLabel}晃动两下挣脱了原野球，但它还没有逃跑！`,
      },
    },
  };
}
