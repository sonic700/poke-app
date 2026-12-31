import { POKEDEX } from '../data/pokedex';
import type {
  EggItem,
  GameCornerState,
  GameState,
  HeldItemId,
  LogEntry,
  OwnedPokemon,
  RegionId,
} from '../types/game';
import { mergeIvs, rollIvs, rollNature } from './genetics';
import { getCurrentLevelCap } from './stats';

export const SLOT_SYMBOLS = ['⚡', '🔥', '👻', '🐉', '🔴', '✨', '7️⃣'] as const;
export type SlotSymbol = (typeof SLOT_SYMBOLS)[number];
export type SlotBet = 10 | 50 | 100;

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

export type GameCornerPrizeKind = 'pokemon' | 'held_item' | 'candy' | 'shiny_egg';

export interface GameCornerPrizeDef {
  id: string;
  name: string;
  cost: number;
  kind: GameCornerPrizeKind;
  speciesId?: number;
  level?: number;
  shiny?: boolean;
  itemId?: HeldItemId;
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
    id: 'life_orb',
    name: '生命宝珠（携带道具）',
    cost: 650,
    kind: 'held_item',
    itemId: 'life_orb',
    qty: 1,
    icon: '🔮',
    desc: '大幅提升携带者招式伤害输出',
  },
  {
    id: 'amulet_coin',
    name: '护符金币（携带道具）',
    cost: 550,
    kind: 'held_item',
    itemId: 'amulet_coin',
    qty: 1,
    icon: '🪙',
    desc: '显著提升战斗胜利金币收益',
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

  if (prize.kind === 'held_item' && prize.itemId) {
    const qty = Math.max(1, prize.qty ?? 1);
    const prevQty = state.heldItems?.[prize.itemId] ?? 0;
    const message = `🎁 花费 ${prize.cost} 代币兑换了【${prize.name}】（当前拥有 ${prevQty + qty} 件）！`;
    return {
      ...state,
      heldItems: {
        ...(state.heldItems ?? {}),
        [prize.itemId]: prevQty + qty,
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
    const cf = state.candyFactory ?? {
      speedLevel: 0,
      storageLevel: 0,
      rareCandies: 0,
      expCandies: 0,
      progressMs: 0,
      totalProduced: 0,
    };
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
