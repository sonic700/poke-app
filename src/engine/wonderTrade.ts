import { POKEDEX, POKEDEX_LIST } from '../data/pokedex';
import type {
  GameState,
  OwnedPokemon,
  RegionId,
  TradeMarketOrder,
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
export const TRADE_MARKET_MAX_ORDERS = 3;
export const TRADE_WISHLIST_MAX = 6;
export const NORMAL_TRADE_COPY_CAP = 1;
export const SHINY_TRADE_COPY_CAP = 10;

export interface MarketMoodInfo {
  id: 'quiet' | 'steady' | 'busy' | 'rush';
  label: string;
  icon: string;
  speedMult: number;
  desc: string;
}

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

export function getTradeMarketMood(now: number = Date.now()): MarketMoodInfo {
  const hour = new Date(now + 8 * 3600_000).getUTCHours();
  if (hour === 12 || hour === 13 || (hour >= 19 && hour <= 22)) {
    return {
      id: 'rush',
      label: '交易热潮',
      icon: '🔥',
      speedMult: 0.55,
      desc: '全球训练家爆满，挂单成交速度提升 45%',
    };
  }
  if ((hour >= 9 && hour <= 11) || (hour >= 14 && hour <= 18) || hour === 23) {
    return {
      id: 'busy',
      label: '活跃集市',
      icon: '⚡',
      speedMult: 0.75,
      desc: '交换需求旺盛，挂单等待时间缩短 25%',
    };
  }
  if ((hour >= 6 && hour <= 8) || hour === 0) {
    return {
      id: 'steady',
      label: '平稳流通',
      icon: '🌤',
      speedMult: 1.0,
      desc: '市场供需平衡，按标准时间撮合成交',
    };
  }
  return {
    id: 'quiet',
    label: '深夜静谧',
    icon: '🌙',
    speedMult: 1.35,
    desc: '在线训练家较少，挂单等待时间增加 35%',
  };
}

export function getSpeciesRarityTier(speciesId: number): 0 | 1 | 2 {
  const sp = POKEDEX[speciesId];
  if (!sp) return 0;
  const bst = sp.stats.reduce((sum, v) => sum + v, 0);
  if (STARTER_AND_PSEUDO_IDS.has(speciesId) || bst >= 500 || sp.catchRate <= 45) {
    return 2;
  }
  if (bst >= 400 || sp.catchRate <= 90) {
    return 1;
  }
  return 0;
}

export function getMarketOfferCoinFee(
  offerSpeciesId: number,
  wantSpeciesId: number,
  pool: 'normal' | 'shiny'
): number {
  if (pool === 'shiny') return 0;
  const diff = getSpeciesRarityTier(wantSpeciesId) - getSpeciesRarityTier(offerSpeciesId);
  return diff >= 2 ? 5000 : diff === 1 ? 2000 : 0;
}

export function getMarketOfferCost(
  _offerSpeciesId: number,
  _wantSpeciesId: number,
  _pool: 'normal' | 'shiny'
): number {
  return 1;
}

export function createTradeMarketOrder(
  state: GameState,
  pool: 'normal' | 'shiny',
  offerSpeciesId: number,
  wantSpeciesId: number,
  rng: () => number = Math.random,
  now: number = Date.now()
): GameState {
  const currentOrders = state.tradeMarketOrders ?? [];
  if (currentOrders.length >= TRADE_MARKET_MAX_ORDERS) return state;
  if (offerSpeciesId === wantSpeciesId) return state;

  const offerSp = POKEDEX[offerSpeciesId];
  const wantSp = POKEDEX[wantSpeciesId];
  if (!offerSp || !wantSp) return state;
  if (offerSp.isLegendary || offerSp.isMythical || wantSp.isLegendary || wantSp.isMythical) {
    return state;
  }

  const cost = getMarketOfferCost(offerSpeciesId, wantSpeciesId, pool);
  const coinFee = getMarketOfferCoinFee(offerSpeciesId, wantSpeciesId, pool);
  if (state.coins < coinFee) return state;

  const nextTradeCopies = { ...(state.tradeCopies ?? {}) };
  const nextTradeShinyCopies = { ...(state.tradeShinyCopies ?? {}) };
  const stockMap = pool === 'shiny' ? nextTradeShinyCopies : nextTradeCopies;
  const available = stockMap[offerSpeciesId] ?? 0;
  if (available < cost) return state;

  const remaining = available - cost;
  if (remaining > 0) {
    stockMap[offerSpeciesId] = remaining;
  } else {
    delete stockMap[offerSpeciesId];
  }

  const partner = TRADE_PARTNERS[Math.floor(rng() * TRADE_PARTNERS.length)] ?? TRADE_PARTNERS[0];
  const mood = getTradeMarketMood(now);
  const baseMs = pool === 'shiny' ? 60_000 : 35_000;
  const durationMs = Math.round(baseMs * mood.speedMult);

  const order: TradeMarketOrder = {
    id: nextUid('tmo'),
    pool,
    offerSpeciesId,
    offerQty: cost,
    wantSpeciesId,
    partnerName: partner.name,
    partnerRegion: partner.region,
    createdAt: now,
    durationMs,
    elapsedMs: 0,
    completed: false,
  };

  const shinyTag = pool === 'shiny' ? '✨' : '';
  const feeText = coinFee > 0 ? `，差价手续费 ${coinFee.toLocaleString()} 金币` : '';
  const logText = `📋 已挂出交换单：以【${shinyTag}${offerSp.name}】×${cost} 求购【${shinyTag}${wantSp.name}】${feeText}（预计 ${Math.max(1, Math.round(durationMs / 1000))} 秒后由 ${partner.name} 成交）`;

  return {
    ...state,
    coins: state.coins - coinFee,
    tradeCopies: nextTradeCopies,
    tradeShinyCopies: nextTradeShinyCopies,
    tradeMarketOrders: [...currentOrders, order],
    logs: pushLog(state.logs, 'system', logText, now),
  };
}

export function cancelTradeMarketOrder(
  state: GameState,
  orderId: string,
  now: number = Date.now()
): GameState {
  const currentOrders = state.tradeMarketOrders ?? [];
  const order = currentOrders.find((o) => o.id === orderId && !o.completed);
  if (!order) return state;

  const nextOrders = currentOrders.filter((o) => o.id !== orderId);
  const nextTradeCopies = { ...(state.tradeCopies ?? {}) };
  const nextTradeShinyCopies = { ...(state.tradeShinyCopies ?? {}) };
  const targetMap = order.pool === 'shiny' ? nextTradeShinyCopies : nextTradeCopies;
  targetMap[order.offerSpeciesId] = (targetMap[order.offerSpeciesId] ?? 0) + order.offerQty;

  const offerName = POKEDEX[order.offerSpeciesId]?.name ?? `#${order.offerSpeciesId}`;
  const shinyTag = order.pool === 'shiny' ? '✨' : '';
  const logText = `↩ 已取消交换挂单，全额退还【${shinyTag}${offerName}】多余体×${order.offerQty}！`;

  return {
    ...state,
    tradeCopies: nextTradeCopies,
    tradeShinyCopies: nextTradeShinyCopies,
    tradeMarketOrders: nextOrders,
    logs: pushLog(state.logs, 'system', logText, now),
  };
}

export function tickTradeMarketOrders(
  state: GameState,
  dtMs: number,
  now: number = Date.now()
): GameState {
  const orders = state.tradeMarketOrders;
  if (!orders || orders.length === 0 || !Number.isFinite(dtMs) || dtMs <= 0) {
    return state;
  }
  if (!orders.some((o) => !o.completed)) {
    return state;
  }

  let changed = false;
  let nextLogs = state.logs;
  const nextOrders = orders.map((order) => {
    if (order.completed) return order;
    changed = true;
    const nextElapsed = Math.min(order.durationMs, order.elapsedMs + dtMs);
    const nowCompleted = nextElapsed >= order.durationMs;
    if (nowCompleted) {
      const wantName = POKEDEX[order.wantSpeciesId]?.name ?? `#${order.wantSpeciesId}`;
      const shinyTag = order.pool === 'shiny' ? '✨' : '';
      nextLogs = pushLog(
        nextLogs,
        order.pool === 'shiny' ? 'shiny' : 'system',
        `🤝 市场成交！【${order.partnerName}】已接受你的交换，可前往领取【${shinyTag}${wantName}】！`,
        now
      );
    }
    return {
      ...order,
      elapsedMs: nextElapsed,
      completed: nowCompleted,
    };
  });

  if (!changed) return state;

  return {
    ...state,
    tradeMarketOrders: nextOrders,
    logs: nextLogs,
  };
}

export function claimTradeMarketOrder(
  state: GameState,
  orderId: string,
  rng: () => number = Math.random,
  now: number = Date.now()
): { state: GameState; speciesId: number; shiny: boolean; wasNewDex: boolean; wasFusion: boolean } | null {
  const currentOrders = state.tradeMarketOrders ?? [];
  const order = currentOrders.find((o) => o.id === orderId && o.completed);
  if (!order) return null;

  const wantSp = POKEDEX[order.wantSpeciesId];
  if (!wantSp) return null;

  const nextOrders = currentOrders.filter((o) => o.id !== orderId);
  const receivedShiny = order.pool === 'shiny';
  const incomingIvs = rollIvs(receivedShiny ? 3 : 2, rng);
  const incomingNature = rollNature(rng);
  const cap = getCurrentLevelCap(state);
  const receivedLevel = Math.max(5, Math.min(cap, 20));

  const nextCollection = [...state.collection];
  const nextTradeCopies = { ...(state.tradeCopies ?? {}) };
  const nextTradeShinyCopies = { ...(state.tradeShinyCopies ?? {}) };
  const existingIdx = nextCollection.findIndex((p) => p.speciesId === order.wantSpeciesId);
  const wasNewDex = !state.pokedex[order.wantSpeciesId]?.caught;
  let wasFusion = false;

  if (existingIdx >= 0) {
    const existing = nextCollection[existingIdx];
    if (!wantSp.isLegendary && !wantSp.isMythical) {
      if (existing.stars >= 10) {
        nextTradeCopies[order.wantSpeciesId] = Math.min(
          NORMAL_TRADE_COPY_CAP,
          (nextTradeCopies[order.wantSpeciesId] ?? 0) + 1
        );
      }
      if (receivedShiny && existing.shiny) {
        nextTradeShinyCopies[order.wantSpeciesId] = Math.min(
          SHINY_TRADE_COPY_CAP,
          (nextTradeShinyCopies[order.wantSpeciesId] ?? 0) + 1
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
  } else {
    const receivedMon: OwnedPokemon = {
      uid: nextUid('mkt'),
      speciesId: order.wantSpeciesId,
      level: receivedLevel,
      exp: 0,
      shiny: receivedShiny,
      stars: 1,
      megaId: null,
      supremeRank: 0,
      caughtAt: now,
      caughtRegion: genToRegion(wantSp.gen),
      locked: receivedShiny,
      nature: incomingNature,
      ivs: incomingIvs,
      evs: [0, 0, 0, 0, 0, 0],
    };
    nextCollection.push(receivedMon);
  }

  const prevDex = state.pokedex[order.wantSpeciesId];
  const nextPokedex = {
    ...state.pokedex,
    [order.wantSpeciesId]: {
      seen: true,
      caught: true,
      shinyCaught: Boolean(prevDex?.shinyCaught || receivedShiny),
      count: (prevDex?.count ?? 0) + 1,
    },
  };

  const tagText = [
    receivedShiny ? '✨闪光' : '',
    wasNewDex ? '新图鉴' : wasFusion ? '融合升★' : '',
  ]
    .filter(Boolean)
    .join('·');
  const logText = `🎁 已领取市场交换【${receivedShiny ? '✨' : ''}${wantSp.name}】Lv.${receivedLevel}（来自 ${order.partnerRegion}·${order.partnerName}${tagText ? ` · ${tagText}` : ''}）！`;

  return {
    speciesId: order.wantSpeciesId,
    shiny: receivedShiny,
    wasNewDex,
    wasFusion,
    state: {
      ...state,
      tradeMarketOrders: nextOrders,
      tradeCopies: nextTradeCopies,
      tradeShinyCopies: nextTradeShinyCopies,
      collection: nextCollection,
      pokedex: nextPokedex,
      stats: {
        ...state.stats,
        totalShinies: state.stats.totalShinies + (receivedShiny ? 1 : 0),
        totalWonderTrades: (state.stats.totalWonderTrades ?? 0) + 1,
      },
      logs: pushLog(state.logs, receivedShiny ? 'shiny' : 'system', logText, now),
    },
  };
}

export function toggleTradeWishlist(state: GameState, speciesId: number): GameState {
  const cur = state.tradeWishlist ?? [];
  if (cur.includes(speciesId)) {
    return {
      ...state,
      tradeWishlist: cur.filter((id) => id !== speciesId),
    };
  }
  const sp = POKEDEX[speciesId];
  if (!sp || sp.isLegendary || sp.isMythical || cur.length >= TRADE_WISHLIST_MAX) {
    return state;
  }
  return {
    ...state,
    tradeWishlist: [...cur, speciesId],
  };
}

export function canWonderTradePokemon(
  state: GameState,
  uid: string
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
  if ((state.tradeCopies?.[mon.speciesId] ?? 0) < 1) {
    return {
      ok: false,
      reason: '该宝可梦暂无可交易多余体（★10满星后重复捕获/孵蛋自动存入多余体，绝不扣本体星级）',
    };
  }
  return { ok: true };
}

export function performWonderTrade(
  state: GameState,
  uid: string,
  tier: 'normal' | 'premium',
  rng: () => number = Math.random,
  now: number = Date.now()
): { state: GameState; record: WonderTradeRecord } | null {
  const check = canWonderTradePokemon(state, uid);
  if (!check.ok) return null;

  const sentMon = state.collection.find((p) => p.uid === uid);
  if (!sentMon) return null;
  const sentSp = POKEDEX[sentMon.speciesId];
  if (!sentSp) return null;

  // Handle payment
  let nextCharges = state.wonderTradeCharges ?? WONDER_TRADE_MAX_CHARGES;
  let nextRaidTickets = state.raidTickets;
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
    if (nextRaidTickets > 0) {
      nextRaidTickets -= 1;
    } else if (nextCoins >= WONDER_TRADE_PREMIUM_COIN_COST) {
      nextCoins -= WONDER_TRADE_PREMIUM_COIN_COST;
    } else {
      return null;
    }
  }

  // Build strictly NON-LEGENDARY pools that are guaranteed RARER than the sent Pokémon!
  const sentBst = sentSp.stats.reduce((sum, v) => sum + v, 0);
  const sentCatchRate = sentSp.catchRate;
  const nonLegendary = POKEDEX_LIST.filter(
    (sp) => sp.id !== sentMon.speciesId && !sp.isLegendary && !sp.isMythical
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
    baseShiny * (isPity ? 3 : 1) + (sentMon.shiny ? 0.28 : 0)
  );

  let chosenPool =
    strictlyRarer.length > 0
      ? strictlyRarer
      : topRareNonLegendary.length > 0
        ? topRareNonLegendary
        : nonLegendary.map((sp) => sp.id);

  if (isPity || tier === 'premium' || sentMon.shiny || sentIsLegendary) {
    if (rarerTopIntersect.length > 0) {
      chosenPool = rarerTopIntersect;
    } else if (topRareNonLegendary.length > 0) {
      chosenPool = topRareNonLegendary;
    }
  }

  const receivedSpeciesId = pickWeightedSpecies(chosenPool, state.pokedex, rng);
  const receivedSp = POKEDEX[receivedSpeciesId];
  const receivedShiny = rng() < shinyChance;
  const incomingIvs = rollIvs(
    receivedShiny || isPity || tier === 'premium' ? 3 : 2,
    rng
  );
  const incomingNature = rollNature(rng);

  const cap = getCurrentLevelCap(state);
  const rawLv = Math.round(sentMon.level * (0.85 + rng() * 0.35));
  const receivedLevel = Math.max(5, Math.min(cap, rawLv));

  const partner = TRADE_PARTNERS[Math.floor(rng() * TRADE_PARTNERS.length)] ?? TRADE_PARTNERS[0];

  // Consume 1 real overflow trade copy (main Pokémon stays intact — NO star deduction!)
  const nextTradeCopies = { ...(state.tradeCopies ?? {}) };
  const nextTradeShinyCopies = { ...(state.tradeShinyCopies ?? {}) };
  const remSentCopies = (nextTradeCopies[sentMon.speciesId] ?? 0) - 1;
  if (remSentCopies > 0) {
    nextTradeCopies[sentMon.speciesId] = remSentCopies;
  } else {
    delete nextTradeCopies[sentMon.speciesId];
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
    sentSpeciesId: sentMon.speciesId,
    sentShiny: sentMon.shiny,
    sentLevel: sentMon.level,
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
  const logText = `🌐 奇迹交换（来自${partner.region}·${partner.name}）：消耗【${sentSp.name}】多余体×1（保留本体 ★${sentMon.stars}），换回【${
    receivedShiny ? '✨' : ''
  }${receivedSp.name}】Lv.${receivedLevel}${tagText ? `（${tagText}）` : ''} +${bonusStardust}星尘！`;

  return {
    record,
    state: {
      ...state,
      coins: nextCoins,
      raidTickets: nextRaidTickets,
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
