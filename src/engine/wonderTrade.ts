import { POKEDEX, POKEDEX_LIST } from '../data/pokedex';
import type {
  GameState,
  OwnedPokemon,
  RegionId,
  WonderTradeRecord,
} from '../types/game';
import { mergeIvs, rollIvs, rollNature } from './genetics';
import { nextUid, pushLog } from './simulation';
import { getCurrentLevelCap } from './stats';

export const WONDER_TRADE_MAX_CHARGES = 5;
export const WONDER_TRADE_REGEN_MS = 120_000;
export const WONDER_TRADE_COIN_COST = 350;
export const WONDER_TRADE_PREMIUM_COIN_COST = 1200;
export const WONDER_TRADE_PITY_TARGET = 10;
export const NORMAL_TRADE_COPY_CAP = 1;
export const SHINY_TRADE_COPY_CAP = 10;

interface TradePartner {
  name: string;
  region: string;
}

const TRADE_PARTNERS: TradePartner[] = [
  { name: '赤红', region: '关都·真新镇' },
  { name: '青绿', region: '关都·常磐市' },
  { name: '小霞', region: '关都·华蓝市' },
  { name: '小刚', region: '关都·深灰市' },
  { name: '阿响', region: '城都·若叶镇' },
  { name: '小茜', region: '城都·满金市' },
  { name: '阿渡', region: '城都·烟墨市' },
  { name: '琴音', region: '城都·桧皮镇' },
  { name: '大吾', region: '丰缘·绿岭市' },
  { name: '米可利', region: '丰缘·琉璃市' },
  { name: '小遥', region: '丰缘·未白镇' },
  { name: '佑树', region: '丰缘·橙华市' },
  { name: '竹兰', region: '神奥·神和镇' },
  { name: '小光', region: '神奥·双叶镇' },
  { name: '真司', region: '神奥·帷幕市' },
  { name: '电次', region: '神奥·滨海市' },
  { name: 'N', region: '合众·鹿子镇' },
  { name: '透子', region: '合众·三曜市' },
  { name: '艾莉丝', region: '合众·双龙市' },
  { name: '嘉德丽雅', region: '合众·涟漪镇' },
  { name: '卡露乃', region: '卡洛斯·密阿雷市' },
  { name: '莎莉娜', region: '卡洛斯·朝香镇' },
  { name: '艾岚', region: '卡洛斯·密阿雷市' },
  { name: '得抚', region: '卡洛斯·映雪市' },
];

const STARTER_AND_PSEUDO_IDS = new Set<number>([
  // Gen 1–6 starter lines
  1, 2, 3, 4, 5, 6, 7, 8, 9,
  152, 153, 154, 155, 156, 157, 158, 159, 160,
  252, 253, 254, 255, 256, 257, 258, 259, 260,
  387, 388, 389, 390, 391, 392, 393, 394, 395,
  495, 496, 497, 498, 499, 500, 501, 502, 503,
  650, 651, 652, 653, 654, 655, 656, 657, 658,
  // Pseudo-legendary lines
  147, 148, 149,
  246, 247, 248,
  371, 372, 373, 374, 375, 376,
  443, 444, 445,
  633, 634, 635,
  704, 705, 706,
  // Iconic trade / rare favorites
  65, 68, 76, 94, 131, 132, 133, 142, 143, 175,
  212, 230, 350, 447, 448, 479, 570, 636, 679,
]);

function pickWeightedSpecies(
  pool: number[],
  pokedex: GameState['pokedex'],
  rng: () => number
): number {
  let totalWeight = 0;
  const weights = pool.map((id) => {
    const w = pokedex[id]?.caught ? 1 : 2.4;
    totalWeight += w;
    return w;
  });
  let roll = rng() * totalWeight;
  for (let i = 0; i < pool.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return pool[i];
  }
  return pool[pool.length - 1];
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
    case 7:
      return 'alola';
    default:
      return 'kalos';
  }
}

export function canWonderTradePokemon(
  state: GameState,
  uid: string,
  useShinySpare = false
): { ok: boolean; reason?: string } {
  if (state.collection.length <= 1) {
    return { ok: false, reason: '至少需要保留 1 只宝可梦' };
  }
  const mon = state.collection.find((p) => p.uid === uid);
  if (!mon) {
    return { ok: false, reason: '未找到该宝可梦' };
  }
  if (state.partyUids.includes(uid)) {
    return { ok: false, reason: '出战队伍中的宝可梦不能交换，请先移回箱子' };
  }
  if (
    state.daycare?.slotUids?.includes(uid) ||
    state.daycare?.dittoUid === uid ||
    state.daycare?.helperUids?.includes(uid)
  ) {
    return { ok: false, reason: '培育屋寄养/辅助中的宝可梦不能交换，请先接回' };
  }
  if (mon.locked) {
    return { ok: false, reason: '已锁定的宝可梦受保护，请先解锁' };
  }
  if (useShinySpare) {
    if ((state.tradeShinyCopies?.[mon.speciesId] ?? 0) < 1) {
      return {
        ok: false,
        reason: '该宝可梦暂无闪光多余体',
      };
    }
  } else if ((state.tradeCopies?.[mon.speciesId] ?? 0) < 1) {
    return {
      ok: false,
      reason: '该宝可梦暂无普通多余体（★10满星后重复捕获自动存1只，绝不扣本体星级）',
    };
  }
  return { ok: true };
}

export function canWonderTradeSpecies(
  state: GameState,
  speciesId: number,
  useShinySpare = false
): { ok: boolean; reason?: string } {
  if (!POKEDEX[speciesId]) {
    return { ok: false, reason: '未找到该宝可梦图鉴数据' };
  }
  if (useShinySpare) {
    if ((state.tradeShinyCopies?.[speciesId] ?? 0) < 1) {
      return {
        ok: false,
        reason: '该宝可梦暂无闪光多余体',
      };
    }
  } else if ((state.tradeCopies?.[speciesId] ?? 0) < 1) {
    return {
      ok: false,
      reason: '该宝可梦暂无普通多余体（★10满星后重复捕获自动存1只，绝不扣本体星级）',
    };
  }
  return { ok: true };
}

function executeWonderTradeCore(
  state: GameState,
  sentSpeciesId: number,
  sentLevel: number,
  sentShiny: boolean,
  tier: 'normal' | 'premium',
  rng: () => number,
  now: number,
  useShinySpare: boolean
): { state: GameState; record: WonderTradeRecord } | null {
  const sentSp = POKEDEX[sentSpeciesId];
  if (!sentSp) return null;

  // Handle payment
  let nextCharges = state.wonderTradeCharges ?? WONDER_TRADE_MAX_CHARGES;
  let nextCoins = state.coins;
  if (tier === 'normal') {
    if (nextCharges > 0) {
      nextCharges -= 1;
    } else if (nextCoins >= WONDER_TRADE_COIN_COST) {
      nextCoins -= WONDER_TRADE_COIN_COST;
    } else {
      return null;
    }
  } else {
    if (nextCoins >= WONDER_TRADE_PREMIUM_COIN_COST) {
      nextCoins -= WONDER_TRADE_PREMIUM_COIN_COST;
    } else {
      return null;
    }
  }

  // Build strictly NON-LEGENDARY pools that are guaranteed RARER than the sent Pokémon!
  const sentBst = sentSp.stats.reduce((sum, v) => sum + v, 0);
  const sentCatchRate = sentSp.catchRate;
  const nonLegendary = POKEDEX_LIST.filter(
    (sp) => sp.id !== sentSpeciesId && !sp.isLegendary && !sp.isMythical
  );
  const topRareNonLegendary = nonLegendary
    .filter(
      (sp) =>
        STARTER_AND_PSEUDO_IDS.has(sp.id) ||
        sp.catchRate <= 45 ||
        sp.stats.reduce((sum, v) => sum + v, 0) >= 500
    )
    .map((sp) => sp.id);
  const strictlyRarer = nonLegendary
    .filter(
      (sp) =>
        sp.catchRate < sentCatchRate ||
        (sp.catchRate <= sentCatchRate && sp.stats.reduce((sum, v) => sum + v, 0) > sentBst)
    )
    .map((sp) => sp.id);
  const rarerTopIntersect = strictlyRarer.filter((id) => topRareNonLegendary.includes(id));

  const nextPity = (state.wonderTradePity ?? 0) + 1;
  const isPity = nextPity >= WONDER_TRADE_PITY_TARGET;
  const sentIsLegendary = Boolean(sentSp.isLegendary || sentSp.isMythical);

  const baseShiny = tier === 'premium' ? 0.075 : 0.025;
  const shinyChance = Math.min(
    0.65,
    baseShiny * (isPity ? 3 : 1) + (sentShiny ? 0.28 : 0)
  );

  let chosenPool =
    strictlyRarer.length > 0
      ? strictlyRarer
      : topRareNonLegendary.length > 0
        ? topRareNonLegendary
        : nonLegendary.map((sp) => sp.id);

  if (isPity || tier === 'premium' || sentShiny || sentIsLegendary || useShinySpare) {
    if (rarerTopIntersect.length > 0) {
      chosenPool = rarerTopIntersect;
    } else if (topRareNonLegendary.length > 0) {
      chosenPool = topRareNonLegendary;
    }
  }

  const receivedSpeciesId = pickWeightedSpecies(chosenPool, state.pokedex, rng);
  const receivedSp = POKEDEX[receivedSpeciesId];
  const receivedShiny = useShinySpare ? true : rng() < shinyChance;
  const incomingIvs = rollIvs(
    receivedShiny || isPity || tier === 'premium' ? 3 : 2,
    rng
  );
  const incomingNature = rollNature(rng);

  const cap = getCurrentLevelCap(state);
  const rawLv = Math.round(sentLevel * (0.85 + rng() * 0.35));
  const receivedLevel = Math.max(5, Math.min(cap, rawLv));

  const partner = TRADE_PARTNERS[Math.floor(rng() * TRADE_PARTNERS.length)] ?? TRADE_PARTNERS[0];

  // Consume 1 real overflow trade copy (main Pokémon stays intact — NO star deduction!)
  const nextTradeCopies = { ...(state.tradeCopies ?? {}) };
  const nextTradeShinyCopies = { ...(state.tradeShinyCopies ?? {}) };
  if (useShinySpare) {
    const remShinyCopies = (nextTradeShinyCopies[sentSpeciesId] ?? 0) - 1;
    if (remShinyCopies > 0) {
      nextTradeShinyCopies[sentSpeciesId] = remShinyCopies;
    } else {
      delete nextTradeShinyCopies[sentSpeciesId];
    }
  } else {
    const remSentCopies = (nextTradeCopies[sentSpeciesId] ?? 0) - 1;
    if (remSentCopies > 0) {
      nextTradeCopies[sentSpeciesId] = remSentCopies;
    } else {
      delete nextTradeCopies[sentSpeciesId];
    }
  }

  const nextCollection = [...state.collection];
  const existingIdx = nextCollection.findIndex((p) => p.speciesId === receivedSpeciesId);
  const wasNewDex = !state.pokedex[receivedSpeciesId]?.caught;
  let wasFusion = false;
  let bonusStardust = tier === 'premium' ? 30 : 12;

  if (existingIdx >= 0) {
    const existing = nextCollection[existingIdx];
    if (!receivedSp.isLegendary && !receivedSp.isMythical) {
      if (existing.stars >= 10) {
        nextTradeCopies[receivedSpeciesId] = Math.min(
          NORMAL_TRADE_COPY_CAP,
          (nextTradeCopies[receivedSpeciesId] ?? 0) + 1
        );
      }
      if (receivedShiny && existing.shiny) {
        nextTradeShinyCopies[receivedSpeciesId] = Math.min(
          SHINY_TRADE_COPY_CAP,
          (nextTradeShinyCopies[receivedSpeciesId] ?? 0) + 1
        );
      }
    }
    nextCollection[existingIdx] = {
      ...existing,
      stars: Math.min(10, existing.stars + 1),
      shiny: existing.shiny || receivedShiny,
      level: Math.max(existing.level, receivedLevel),
      locked: existing.locked || receivedShiny,
      ivs: mergeIvs(existing.ivs, incomingIvs),
    };
    wasFusion = true;
    bonusStardust += 18;
  } else {
    const receivedMon: OwnedPokemon = {
      uid: nextUid('wt'),
      speciesId: receivedSpeciesId,
      level: receivedLevel,
      exp: 0,
      shiny: receivedShiny,
      stars: 1,
      megaId: null,
      supremeRank: 0,
      caughtAt: now,
      caughtRegion: genToRegion(receivedSp.gen),
      locked: receivedShiny || Boolean(receivedSp.isLegendary || receivedSp.isMythical),
      nature: incomingNature,
      ivs: incomingIvs,
      evs: [0, 0, 0, 0, 0, 0],
    };
    nextCollection.push(receivedMon);
  }

  const prevDex = state.pokedex[receivedSpeciesId];
  const nextPokedex = {
    ...state.pokedex,
    [receivedSpeciesId]: {
      seen: true,
      caught: true,
      shinyCaught: Boolean(prevDex?.shinyCaught || receivedShiny),
      count: (prevDex?.count ?? 0) + 1,
    },
  };

  const record: WonderTradeRecord = {
    id: nextUid('wtr'),
    ts: now,
    sentSpeciesId,
    sentShiny: useShinySpare || sentShiny,
    sentLevel,
    receivedSpeciesId,
    receivedShiny,
    receivedLevel,
    partnerName: partner.name,
    partnerRegion: partner.region,
    wasNewDex,
    wasFusion,
    tier,
  };

  const nextHistory = [record, ...(state.wonderTradeHistory ?? [])].slice(0, 15);
  const tagText = [
    receivedShiny ? '✨闪光' : '',
    wasNewDex ? '新图鉴' : wasFusion ? '融合升★' : '',
  ]
    .filter(Boolean)
    .join('·');
  const logKind = receivedShiny ? 'shiny' : 'system';
  const spareLabel = useShinySpare ? '闪光多余体×1' : '多余体×1';
  const ownedSent = state.collection.find((p) => p.speciesId === sentSpeciesId);
  const keepNote = ownedSent ? `保留本体 ★${ownedSent.stars}` : '不扣本体星级';
  const logText = `🌐 奇迹交换（来自${partner.region}·${partner.name}）：消耗【${sentSp.name}】${spareLabel}（${keepNote}），换回【${
    receivedShiny ? '✨' : ''
  }${receivedSp.name}】Lv.${receivedLevel}${tagText ? `（${tagText}）` : ''} +${bonusStardust}星尘！`;

  return {
    record,
    state: {
      ...state,
      coins: nextCoins,
      stardust: state.stardust + bonusStardust,
      wonderTradeCharges: nextCharges,
      wonderTradePity: isPity ? 0 : nextPity,
      wonderTradeHistory: nextHistory,
      tradeCopies: nextTradeCopies,
      tradeShinyCopies: nextTradeShinyCopies,
      collection: nextCollection,
      pokedex: nextPokedex,
      stats: {
        ...state.stats,
        totalShinies: state.stats.totalShinies + (receivedShiny ? 1 : 0),
        totalWonderTrades: (state.stats.totalWonderTrades ?? 0) + 1,
      },
      logs: pushLog(state.logs, logKind, logText, now),
    },
  };
}

export function performWonderTradeBySpecies(
  state: GameState,
  speciesId: number,
  tier: 'normal' | 'premium',
  rng: () => number = Math.random,
  now: number = Date.now(),
  useShinySpare = false
): { state: GameState; record: WonderTradeRecord } | null {
  const check = canWonderTradeSpecies(state, speciesId, useShinySpare);
  if (!check.ok) return null;

  const ownedMon = state.collection.find((p) => p.speciesId === speciesId);
  const cap = getCurrentLevelCap(state);
  const sentLevel = ownedMon
    ? ownedMon.level
    : Math.max(10, Math.min(cap, Math.round(cap * 0.65)));
  const sentShiny = useShinySpare || Boolean(ownedMon?.shiny);

  return executeWonderTradeCore(
    state,
    speciesId,
    sentLevel,
    sentShiny,
    tier,
    rng,
    now,
    useShinySpare
  );
}

export function performWonderTrade(
  state: GameState,
  uid: string,
  tier: 'normal' | 'premium',
  rng: () => number = Math.random,
  now: number = Date.now(),
  useShinySpare = false
): { state: GameState; record: WonderTradeRecord } | null {
  const check = canWonderTradePokemon(state, uid, useShinySpare);
  if (!check.ok) return null;

  const sentMon = state.collection.find((p) => p.uid === uid);
  if (!sentMon) return null;

  return executeWonderTradeCore(
    state,
    sentMon.speciesId,
    sentMon.level,
    sentMon.shiny,
    tier,
    rng,
    now,
    useShinySpare
  );
}
