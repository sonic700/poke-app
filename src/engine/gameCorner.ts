import { BERRIES } from '../data/items';
import { POKEDEX } from '../data/pokedex';
import type {
  BerryId,
  EggItem,
  GameCornerState,
  GameState,
  LogEntry,
  OwnedPokemon,
  RegionId,
} from '../types/game';
import { mergeIvs, rollIvs, rollNature } from './genetics';
import { getCurrentLevelCap } from './stats';

export const SLOT_SYMBOLS = ['⚡', '🔥', '👻', '🐉', '🔴', '✨', '7️⃣'] as const;
export type SlotSymbol = (typeof SLOT_SYMBOLS)[number];
export type SlotBet = 10 | 50 | 100;
export type PachinkoBet = 20 | 50 | 100;
export type PusherBet = 15 | 50;

const PACHINKO_POCKET_WEIGHTS: readonly number[] = [28, 28, 22, 16, 6];
const PACHINKO_POCKET_LABELS: readonly string[] = [
  '再接再厉',
  '双倍连击',
  '树果盲盒',
  '糖果锦囊',
  '头奖大奖',
];
const PACHINKO_BERRY_POOL: readonly BerryId[] = [
  'razz',
  'golden_razz',
  'nanab',
  'starf',
  'lucky_egg',
];

export const TOKEN_EXCHANGE_RATE = 5;

const HATCHERY_MAX_EGGS = 6;
const SHINY_EGG_STEPS_REQUIRED = 24;
const DUPLICATE_FUSION_STARDUST = 20;
const MAX_LOGS = 60;

/**
 * Per-reel symbol weights matching SLOT_SYMBOLS index-for-index (sum = 100).
 * Exact independent 3-reel math:
 * - 2-match (1.6x): 42.40%
 * - 3-match total:  3.77% (7️⃣x3 = 1/125, ✨x3 = 1/579, 🐉x3 = 1/751)
 * - Exact theoretical RTP: 105.07%
 */
const SLOT_WEIGHTS: readonly number[] = [28, 16, 7, 11, 6, 12, 20];
const TOTAL_SLOT_WEIGHT = SLOT_WEIGHTS.reduce((sum, w) => sum + w, 0);

const SHINY_EGG_POOL: readonly number[] = [
  // Iconic base-form starters, pseudo-legendaries & Game Corner favorites
  1, 4, 7, 152, 155, 158, 252, 255, 258,
  387, 390, 393, 495, 498, 501, 650, 653, 656,
  133, 137, 147, 246, 371, 374, 443, 447, 570, 633, 636, 679, 704,
];

export type GameCornerPrizeKind = 'pokemon' | 'stardust' | 'master_ball' | 'candy' | 'shiny_egg';

export interface GameCornerPrizeDef {
  id: string;
  name: string;
  cost: number;
  kind: GameCornerPrizeKind;
  speciesId?: number;
  level?: number;
  shiny?: boolean;
  qty?: number;
  icon?: string;
  tag?: string;
  desc: string;
}

export const GAME_CORNER_PRIZES: GameCornerPrizeDef[] = [
  {
    id: 'eevee',
    name: '#133 伊布 Lv.15',
    cost: 300,
    kind: 'pokemon',
    speciesId: 133,
    level: 15,
    shiny: false,
    desc: '可多路线进化的珍稀人气宝可梦',
  },
  {
    id: 'porygon',
    name: '#137 多边兽 Lv.15',
    cost: 350,
    kind: 'pokemon',
    speciesId: 137,
    level: 15,
    shiny: false,
    desc: '玉虹游戏城看板虚拟宝可梦',
  },
  {
    id: 'dratini',
    name: '#147 迷你龙 Lv.15',
    cost: 450,
    kind: 'pokemon',
    speciesId: 147,
    level: 15,
    shiny: false,
    desc: '成长潜力极高的龙系准神幼体',
  },
  {
    id: 'zorua',
    name: '#570 索罗亚 Lv.18',
    cost: 550,
    kind: 'pokemon',
    speciesId: 570,
    level: 18,
    shiny: false,
    desc: '擅长幻影伪装的合众稀客',
  },
  {
    id: 'shiny_porygon',
    name: '✨ 闪光多边兽（必闪！）',
    cost: 1800,
    kind: 'pokemon',
    speciesId: 137,
    level: 15,
    shiny: true,
    tag: '必闪',
    desc: '玉虹终极大奖！必得闪光多边兽',
  },
  {
    id: 'stardust_pack',
    name: '星尘礼袋 ×500',
    cost: 650,
    kind: 'stardust',
    qty: 500,
    icon: '✨',
    desc: '直接获得 500 星尘，可用于孵化奇迹蛋与突破强化',
  },
  {
    id: 'master_ball',
    name: '大师球 ×1',
    cost: 950,
    kind: 'master_ball',
    qty: 1,
    icon: '🔮',
    desc: '100% 必中捕获任意野生或传说宝可梦',
  },
  {
    id: 'rare_candy_3',
    name: '神奇糖果 ×3',
    cost: 260,
    kind: 'candy',
    qty: 3,
    icon: '🍬',
    desc: '直接增加 3 颗神奇糖果库存',
  },
  {
    id: 'shiny_egg',
    name: '✨ 必闪奇迹蛋',
    cost: 2200,
    kind: 'shiny_egg',
    icon: '🥚',
    tag: '必闪',
    desc: '24 步必孵出闪光宝可梦（需孵化屋空位）',
  },
];

let uidSeq = 1;
function nextUid(prefix: string, now: number): string {
  uidSeq += 1;
  return `${prefix}_${now.toString(36)}_${uidSeq.toString(36)}`;
}

function appendLog(
  logs: LogEntry[] | undefined,
  kind: LogEntry['kind'],
  text: string,
  now: number
): LogEntry[] {
  const next = [{ id: nextUid('gclog', now), ts: now, kind, text }, ...(logs ?? [])];
  return next.length > MAX_LOGS ? next.slice(0, MAX_LOGS) : next;
}

function ensureGameCorner(gc?: GameCornerState): GameCornerState {
  const rawReels = Array.isArray(gc?.lastReels) && gc.lastReels.length === 3
    ? gc.lastReels.map((s) => String(s))
    : ['7️⃣', '7️⃣', '7️⃣'];
  return {
    tokens:
      typeof gc?.tokens === 'number' && Number.isFinite(gc.tokens)
        ? Math.max(0, Math.floor(gc.tokens))
        : 0,
    totalSpins:
      typeof gc?.totalSpins === 'number' && Number.isFinite(gc.totalSpins)
        ? Math.max(0, Math.floor(gc.totalSpins))
        : 0,
    jackpotsWon:
      typeof gc?.jackpotsWon === 'number' && Number.isFinite(gc.jackpotsWon)
        ? Math.max(0, Math.floor(gc.jackpotsWon))
        : 0,
    lastReels: rawReels,
    lastPayout:
      typeof gc?.lastPayout === 'number' && Number.isFinite(gc.lastPayout)
        ? Math.max(0, Math.round(gc.lastPayout))
        : 0,
    lastMessage:
      typeof gc?.lastMessage === 'string' && gc.lastMessage.length > 0
        ? gc.lastMessage
        : '欢迎来到玉虹游戏城！每 500 金币可兑换 100 代币，拉杆赢取闪光多边兽与珍稀道具！',
    pusherCoins:
      typeof gc?.pusherCoins === 'number' && Number.isFinite(gc.pusherCoins)
        ? Math.max(0, Math.floor(gc.pusherCoins))
        : 0,
    pusherMeter:
      typeof gc?.pusherMeter === 'number' && Number.isFinite(gc.pusherMeter)
        ? Math.max(0, Math.floor(gc.pusherMeter))
        : 0,
    totalPachinkoDrops:
      typeof gc?.totalPachinkoDrops === 'number' && Number.isFinite(gc.totalPachinkoDrops)
        ? Math.max(0, Math.floor(gc.totalPachinkoDrops))
        : 0,
    totalPusherDrops:
      typeof gc?.totalPusherDrops === 'number' && Number.isFinite(gc.totalPusherDrops)
        ? Math.max(0, Math.floor(gc.totalPusherDrops))
        : 0,
  };
}

function ensureCandyFactory(cf?: GameState['candyFactory']): GameState['candyFactory'] {
  return (
    cf ?? {
      speedLevel: 0,
      storageLevel: 0,
      rareCandies: 0,
      expCandies: 0,
      progressMs: 0,
      totalProduced: 0,
    }
  );
}

function pickWeightedIndex(weights: readonly number[], rng: () => number): number {
  const total = weights.reduce((sum, w) => sum + w, 0);
  const sample = Math.max(0, Math.min(0.999999999, rng()));
  let roll = sample * total;
  for (let i = 0; i < weights.length; i += 1) {
    roll -= weights[i];
    if (roll < 0) return i;
  }
  return weights.length - 1;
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

function pickSlotSymbol(rng: () => number): SlotSymbol {
  const sample = Math.max(0, Math.min(0.999999999, rng()));
  let roll = sample * TOTAL_SLOT_WEIGHT;
  for (let i = 0; i < SLOT_SYMBOLS.length; i += 1) {
    roll -= SLOT_WEIGHTS[i];
    if (roll < 0) return SLOT_SYMBOLS[i];
  }
  return SLOT_SYMBOLS[SLOT_SYMBOLS.length - 1];
}

function pickShinyEggSpecies(pokedex: GameState['pokedex'], rng: () => number): number {
  let totalWeight = 0;
  const weights = SHINY_EGG_POOL.map((id) => {
    const w = pokedex[id]?.caught ? 1 : 2;
    totalWeight += w;
    return w;
  });
  const sample = Math.max(0, Math.min(0.999999999, rng()));
  let roll = sample * totalWeight;
  for (let i = 0; i < SHINY_EGG_POOL.length; i += 1) {
    roll -= weights[i];
    if (roll < 0) return SHINY_EGG_POOL[i];
  }
  return SHINY_EGG_POOL[SHINY_EGG_POOL.length - 1];
}

export function buyGameCornerTokens(state: GameState, coinsToSpend: number): GameState {
  if (!Number.isFinite(coinsToSpend) || coinsToSpend < TOKEN_EXCHANGE_RATE) {
    return state;
  }
  const affordableSpend = Math.floor(coinsToSpend);
  if (state.coins < affordableSpend) {
    return state;
  }
  const tokensGained = Math.floor(affordableSpend / TOKEN_EXCHANGE_RATE);
  if (tokensGained <= 0) {
    return state;
  }
  const exactCost = tokensGained * TOKEN_EXCHANGE_RATE;
  if (state.coins < exactCost) {
    return state;
  }

  const gc = ensureGameCorner(state.gameCorner);
  const now = Date.now();
  const message = `🪙 成功用 ${exactCost} 金币兑换了 ${tokensGained} 游戏城代币！`;

  return {
    ...state,
    coins: state.coins - exactCost,
    gameCorner: {
      ...gc,
      tokens: gc.tokens + tokensGained,
      lastMessage: message,
    },
    logs: appendLog(state.logs, 'system', `🎰 玉虹游戏城：${message}`, now),
  };
}

export function spinGameCornerSlots(
  state: GameState,
  bet: SlotBet,
  rng: () => number = Math.random,
  now: number = Date.now()
): { state: GameState; reels: string[]; payout: number; isJackpot: boolean; message: string } | null {
  const gc = ensureGameCorner(state.gameCorner);
  if (gc.tokens < bet) {
    return null;
  }

  const reels: SlotSymbol[] = [pickSlotSymbol(rng), pickSlotSymbol(rng), pickSlotSymbol(rng)];
  const [r0, r1, r2] = reels;

  let payout = 0;
  let isJackpot = false;
  let message: string;

  if (r0 === r1 && r1 === r2) {
    if (r0 === '7️⃣') {
      payout = bet * 25;
      isJackpot = true;
      message = `🎉 JACKPOT！！【${reels.join(' ')}】超级 777 头奖！狂赢 ${payout} 代币（25×）！`;
    } else if (r0 === '✨') {
      payout = bet * 15;
      message = `✨ 闪耀三星连线！【${reels.join(' ')}】大赢 ${payout} 代币（15×）！`;
    } else if (r0 === '🐉') {
      payout = bet * 10;
      message = `🐉 巨龙三星连线！【${reels.join(' ')}】赢取 ${payout} 代币（10×）！`;
    } else {
      payout = bet * 5;
      message = `🎊 三星连线！【${reels.join(' ')}】赢取 ${payout} 代币（5×）！`;
    }
  } else if (r0 === r1 || r1 === r2 || r0 === r2) {
    payout = Math.round(bet * 1.6);
    message = `👍 双图连线！【${reels.join(' ')}】返还 ${payout} 代币（1.6×）！`;
  } else {
    message = `💨 【${reels.join(' ')}】差一点就中啦，再来一杆！`;
  }

  const nextLogs =
    payout >= bet * 5
      ? appendLog(
          state.logs,
          isJackpot ? 'shiny' : 'system',
          `🎰 玉虹老虎机大奖（押注 ${bet}）：${message}`,
          now
        )
      : state.logs;

  const nextState: GameState = {
    ...state,
    gameCorner: {
      ...gc,
      tokens: gc.tokens - bet + payout,
      totalSpins: gc.totalSpins + 1,
      jackpotsWon: gc.jackpotsWon + (isJackpot ? 1 : 0),
      lastReels: [...reels],
      lastPayout: payout,
      lastMessage: message,
    },
    logs: nextLogs,
  };

  return {
    state: nextState,
    reels: [...reels],
    payout,
    isJackpot,
    message,
  };
}

export function redeemGameCornerPrize(
  state: GameState,
  prizeId: string,
  rng: () => number = Math.random,
  now: number = Date.now()
): GameState {
  const prize = GAME_CORNER_PRIZES.find((p) => p.id === prizeId);
  if (!prize) {
    return state;
  }

  const gc = ensureGameCorner(state.gameCorner);
  if (gc.tokens < prize.cost) {
    return state;
  }

  if (prize.kind === 'shiny_egg') {
    const existingEggs = Array.isArray(state.daycare?.eggs) ? state.daycare.eggs : [];
    if (existingEggs.length >= HATCHERY_MAX_EGGS) {
      return state;
    }

    const speciesId = pickShinyEggSpecies(state.pokedex, rng);
    const egg: EggItem = {
      id: nextUid('egg', now),
      kind: 'shiny',
      speciesId,
      steps: 0,
      stepsRequired: SHINY_EGG_STEPS_REQUIRED,
      createdAt: now,
      guaranteedShiny: true,
    };

    const message = `🥚 花费 ${prize.cost} 代币兑换了【✨ 必闪奇迹蛋】！已放入孵化屋（${existingEggs.length + 1}/${HATCHERY_MAX_EGGS}）！`;
    return {
      ...state,
      daycare: {
        ...state.daycare,
        slotUids: Array.isArray(state.daycare?.slotUids) ? [...state.daycare.slotUids] : [],
        eggProgressBattles: state.daycare?.eggProgressBattles ?? 0,
        eggs: [...existingEggs, egg],
        totalHatched: state.daycare?.totalHatched ?? 0,
      },
      gameCorner: {
        ...gc,
        tokens: gc.tokens - prize.cost,
        lastMessage: message,
      },
      logs: appendLog(state.logs, 'shiny', `🎁 玉虹奖品屋：${message}`, now),
    };
  }

  if (prize.kind === 'stardust') {
    const qty = Math.max(1, prize.qty ?? 500);
    const nextStardust = state.stardust + qty;
    const message = `✨ 花费 ${prize.cost} 代币兑换了【${prize.name}】（当前星尘 ${nextStardust}）！`;
    return {
      ...state,
      stardust: nextStardust,
      gameCorner: {
        ...gc,
        tokens: gc.tokens - prize.cost,
        lastMessage: message,
      },
      logs: appendLog(state.logs, 'system', `🎁 玉虹奖品屋：${message}`, now),
    };
  }

  if (prize.kind === 'master_ball') {
    const qty = Math.max(1, prize.qty ?? 1);
    const nextMaster = (state.balls?.master ?? 0) + qty;
    const message = `🔮 花费 ${prize.cost} 代币兑换了【${prize.name}】（当前拥有 ${nextMaster} 颗）！`;
    return {
      ...state,
      balls: {
        ...state.balls,
        master: nextMaster,
      },
      gameCorner: {
        ...gc,
        tokens: gc.tokens - prize.cost,
        lastMessage: message,
      },
      logs: appendLog(state.logs, 'system', `🎁 玉虹奖品屋：${message}`, now),
    };
  }

  if (prize.kind === 'candy') {
    const qty = Math.max(1, prize.qty ?? 3);
    const cf = ensureCandyFactory(state.candyFactory);
    const nextRareCandies = (cf.rareCandies ?? 0) + qty;
    const message = `🍬 花费 ${prize.cost} 代币兑换了【${prize.name}】（当前拥有 ${nextRareCandies} 颗）！`;
    return {
      ...state,
      candyFactory: {
        ...cf,
        rareCandies: nextRareCandies,
      },
      gameCorner: {
        ...gc,
        tokens: gc.tokens - prize.cost,
        lastMessage: message,
      },
      logs: appendLog(state.logs, 'system', `🎁 玉虹奖品屋：${message}`, now),
    };
  }

  if (prize.kind === 'pokemon' && prize.speciesId !== undefined) {
    const speciesId = prize.speciesId;
    const sp = POKEDEX[speciesId];
    const spName = sp?.name ?? `#${speciesId}`;
    const isShiny = Boolean(prize.shiny);
    const levelCap = getCurrentLevelCap(state);
    const baseLevel = prize.level ?? 15;
    const targetLevel = Math.max(1, Math.min(baseLevel, levelCap));

    const prevDex = state.pokedex[speciesId];
    const nextPokedex: GameState['pokedex'] = {
      ...state.pokedex,
      [speciesId]: {
        seen: true,
        caught: true,
        shinyCaught: Boolean(prevDex?.shinyCaught || isShiny),
        count: (prevDex?.count ?? 0) + 1,
      },
    };

    const existingIdx = state.collection.findIndex((p) => p.speciesId === speciesId);
    const nextCollection = [...state.collection];
    let bonusStardust = 0;
    let message: string;

    const prizeIvs = rollIvs(isShiny ? 3 : 2, rng);
    const prizeNature = rollNature(rng);

    if (existingIdx >= 0) {
      const existing = nextCollection[existingIdx];
      const nextStars = Math.min(10, existing.stars + 1);
      const nextShiny = existing.shiny || isShiny;
      nextCollection[existingIdx] = {
        ...existing,
        stars: nextStars,
        shiny: nextShiny,
        locked: existing.locked || isShiny,
        level: Math.max(existing.level, targetLevel),
        ivs: mergeIvs(existing.ivs, prizeIvs),
      };
      bonusStardust = DUPLICATE_FUSION_STARDUST;
      message = isShiny
        ? `✨ 兑换【闪光${spName}】并完成融合！升至 ${nextStars}★（已保留闪光并锁定）+${bonusStardust} 星尘！`
        : `🎁 兑换【${spName}】并完成重复融合！升至 ${nextStars}★ +${bonusStardust} 星尘！`;
    } else {
      const created: OwnedPokemon = {
        uid: nextUid('gc', now),
        speciesId,
        level: targetLevel,
        exp: 0,
        shiny: isShiny,
        stars: 1,
        megaId: null,
        supremeRank: 0,
        caughtAt: now,
        caughtRegion: genToRegion(sp?.gen ?? 1),
        locked: isShiny,
        nature: prizeNature,
        ivs: prizeIvs,
        evs: [0, 0, 0, 0, 0, 0],
      };
      nextCollection.push(created);
      message = isShiny
        ? `✨ 玉虹大奖！成功兑换必闪【✨${spName}】Lv.${targetLevel}（已自动锁定）！`
        : `🎉 成功兑换【${spName}】Lv.${targetLevel}，已加入精灵盒子！`;
    }

    return {
      ...state,
      stardust: state.stardust + bonusStardust,
      collection: nextCollection,
      pokedex: nextPokedex,
      gameCorner: {
        ...gc,
        tokens: gc.tokens - prize.cost,
        lastMessage: message,
      },
      stats: {
        ...state.stats,
        totalCaught: (state.stats?.totalCaught ?? 0) + 1,
        totalShinies: (state.stats?.totalShinies ?? 0) + (isShiny ? 1 : 0),
      },
      logs: appendLog(
        state.logs,
        isShiny ? 'shiny' : 'catch',
        `🎁 玉虹奖品屋（${prize.cost}代币）：${message}`,
        now
      ),
    };
  }

  return state;
}

export function playPachinko(
  state: GameState,
  bet: PachinkoBet,
  rng: () => number = Math.random,
  now: number = Date.now()
): {
  state: GameState;
  pocketIdx: number;
  pocketLabel: string;
  rewardText: string;
  isJackpot: boolean;
} | null {
  const gc = ensureGameCorner(state.gameCorner);
  if (gc.tokens < bet) {
    return null;
  }

  const pocketIdx = pickWeightedIndex(PACHINKO_POCKET_WEIGHTS, rng);
  const pocketLabel = PACHINKO_POCKET_LABELS[pocketIdx] ?? '再接再厉';

  let nextTokens = gc.tokens - bet;
  let nextStardust = state.stardust;
  let nextBerries = state.berries;
  let nextCandyFactory = state.candyFactory;
  let isJackpot = false;
  let tokenPayout = 0;
  let shouldLog = false;
  let rewardText = '';

  if (pocketIdx === 0) {
    const refund = Math.round(bet * 0.2);
    nextTokens += refund;
    tokenPayout = refund;
    rewardText = `返还 ${refund} 代币`;
  } else if (pocketIdx === 1) {
    const win = bet * 2;
    nextTokens += win;
    tokenPayout = win;
    rewardText = `赢得 ${win} 代币（2×）`;
  } else if (pocketIdx === 2) {
    const picked: BerryId[] = [];
    nextBerries = { ...state.berries };
    for (let i = 0; i < 2; i += 1) {
      const idx = Math.min(
        PACHINKO_BERRY_POOL.length - 1,
        Math.floor(Math.max(0, Math.min(0.999999999, rng())) * PACHINKO_BERRY_POOL.length)
      );
      const bId = PACHINKO_BERRY_POOL[idx];
      picked.push(bId);
      nextBerries[bId] = (nextBerries[bId] ?? 0) + 1;
    }
    const counts = new Map<BerryId, number>();
    for (const id of picked) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    const parts = Array.from(counts.entries()).map(
      ([id, cnt]) => `${BERRIES[id].icon}${BERRIES[id].name}×${cnt}`
    );
    rewardText = `获得 ${parts.join('、')}`;
    if (picked.includes('golden_razz') || picked.includes('starf')) {
      shouldLog = true;
    }
  } else if (pocketIdx === 3) {
    const cf = ensureCandyFactory(state.candyFactory);
    const gotRareCandy = rng() < 0.3;
    nextCandyFactory = {
      ...cf,
      expCandies: (cf.expCandies ?? 0) + 2,
      rareCandies: (cf.rareCandies ?? 0) + (gotRareCandy ? 1 : 0),
    };
    rewardText = gotRareCandy
      ? '获得 经验糖果×2 + 神奇糖果×1！'
      : '获得 经验糖果×2';
    shouldLog = true;
  } else {
    isJackpot = true;
    const win = bet * 10;
    const dust = Math.round(bet * 0.8);
    nextTokens += win;
    nextStardust += dust;
    tokenPayout = win;
    rewardText = `超级头奖！+${win} 代币 +${dust} 星尘！`;
    shouldLog = true;
  }

  const lastMessage = `🟣 柏青哥【${pocketLabel}】：${rewardText}`;
  const nextLogs = shouldLog
    ? appendLog(
        state.logs,
        isJackpot ? 'shiny' : 'system',
        `🟣 玉虹柏青哥（投 ${bet} 币）· ${pocketLabel}：${rewardText}`,
        now
      )
    : state.logs;

  const nextState: GameState = {
    ...state,
    stardust: nextStardust,
    berries: nextBerries,
    candyFactory: nextCandyFactory,
    gameCorner: {
      ...gc,
      tokens: nextTokens,
      jackpotsWon: gc.jackpotsWon + (isJackpot ? 1 : 0),
      totalPachinkoDrops: (gc.totalPachinkoDrops ?? 0) + 1,
      lastPayout: tokenPayout,
      lastMessage,
    },
    logs: nextLogs,
  };

  return {
    state: nextState,
    pocketIdx,
    pocketLabel,
    rewardText,
    isJackpot,
  };
}

export function dropCoinPusher(
  state: GameState,
  bet: PusherBet,
  rng: () => number = Math.random,
  now: number = Date.now()
): {
  state: GameState;
  coinsPushed: number;
  rewardText: string;
  jackpotTriggered: boolean;
  meterAfter: number;
} | null {
  const gc = ensureGameCorner(state.gameCorner);
  if (gc.tokens < bet) {
    return null;
  }

  const meterGain =
    bet === 50 ? 45 + Math.floor(rng() * 20) : 18 + Math.floor(rng() * 12);
  const rawMeter = (gc.pusherMeter ?? 0) + meterGain;
  let coinsPushed = Math.round(bet * (0.4 + rng() * 0.9));

  let nextStardust = state.stardust;
  let nextBerries = state.berries;
  let nextCandyFactory = state.candyFactory;
  const bonusParts: string[] = [];

  if (rng() < 0.25) {
    if (rng() < 0.5) {
      nextBerries = {
        ...nextBerries,
        golden_razz: (nextBerries.golden_razz ?? 0) + 1,
      };
      bonusParts.push(`${BERRIES.golden_razz.icon}${BERRIES.golden_razz.name}×1`);
    } else {
      const bonusDust = Math.max(10, Math.round(bet * 0.6));
      nextStardust += bonusDust;
      bonusParts.push(`+${bonusDust} 星尘`);
    }
  }

  let jackpotTriggered = false;
  let meterAfter = rawMeter;
  if (rawMeter >= 100) {
    jackpotTriggered = true;
    meterAfter = rawMeter - 100;
    coinsPushed += bet * 5;
    nextStardust += 40;
    const cf = ensureCandyFactory(nextCandyFactory);
    nextCandyFactory = {
      ...cf,
      rareCandies: (cf.rareCandies ?? 0) + 1,
    };
    nextBerries = {
      ...nextBerries,
      golden_razz: (nextBerries.golden_razz ?? 0) + 1,
    };
    bonusParts.push('神奇糖果×1', '+40 星尘', `${BERRIES.golden_razz.icon}${BERRIES.golden_razz.name}×1`);
  }

  const rewardText = jackpotTriggered
    ? `💥 推落狂潮爆发！共推落 ${coinsPushed} 代币 · ${bonusParts.join(' · ')}！`
    : bonusParts.length > 0
      ? `推落 ${coinsPushed} 代币 · 惊喜加成：${bonusParts.join('、')}`
      : `推落 ${coinsPushed} 代币（狂潮进度 ${meterAfter}%）`;

  const lastMessage = `🪙 推币机：${rewardText}`;
  const nextLogs = jackpotTriggered
    ? appendLog(
        state.logs,
        'shiny',
        `🪙 玉虹推币机狂潮大奖（投 ${bet} 币）：${rewardText}`,
        now
      )
    : state.logs;

  const nextState: GameState = {
    ...state,
    stardust: nextStardust,
    berries: nextBerries,
    candyFactory: nextCandyFactory,
    gameCorner: {
      ...gc,
      tokens: gc.tokens - bet + coinsPushed,
      jackpotsWon: gc.jackpotsWon + (jackpotTriggered ? 1 : 0),
      pusherCoins: (gc.pusherCoins ?? 0) + coinsPushed,
      pusherMeter: meterAfter,
      totalPusherDrops: (gc.totalPusherDrops ?? 0) + 1,
      lastPayout: coinsPushed,
      lastMessage,
    },
    logs: nextLogs,
  };

  return {
    state: nextState,
    coinsPushed,
    rewardText,
    jackpotTriggered,
    meterAfter,
  };
}
