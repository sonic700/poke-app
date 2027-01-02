import { HELD_ITEMS } from '../data/heldItems';
import { UPGRADE_ORDER, UPGRADES, upgradeCost } from '../data/items';
import { POKEDEX } from '../data/pokedex';
import type { GameState, HeldItemId } from '../types/game';
import { createEmptyDailyProgress } from './missions';
import { createEmptyTelemetry, nextUid, spawnWildBattle } from './simulation';

const STORAGE_KEY = 'pokecatch_idle_save_v1';

function migrateSaveToV5(state: GameState): GameState {
  if (state.migratedToV5) return state;

  let refundCoins = 0;
  let refundStardust = 0;
  for (const uid of UPGRADE_ORDER) {
    const lv = Math.max(0, Math.floor(state.upgrades?.[uid] ?? 0));
    const def = UPGRADES[uid];
    if (!def || lv <= 0) continue;
    for (let i = 0; i < lv; i += 1) {
      const cost = upgradeCost(uid, i);
      if (def.currency === 'coins') refundCoins += cost;
      else refundStardust += cost;
    }
  }

  let clampedLevelsTotal = 0;
  const nextCollection = state.collection.map((mon) => {
    const mergedGemRank = Math.min(
      5,
      Math.max(0, Math.max(mon.gemRank ?? 0, mon.supremeRank ?? 0))
    );
    const clampedLv = Math.max(1, Math.min(100, mon.level));
    if (mon.level > 100) {
      clampedLevelsTotal += mon.level - 100;
    }
    return {
      ...mon,
      level: clampedLv,
      exp: mon.level > 100 ? 0 : mon.exp,
      gemRank: mergedGemRank,
      supremeRank: 0,
    };
  });

  const bonusBigCandies = Math.floor(clampedLevelsTotal / 5);
  const prevCf = state.candyFactory ?? {
    speedLevel: 0,
    storageLevel: 0,
    rareCandies: 0,
    expCandies: 0,
    progressMs: 0,
    totalProduced: 0,
  };
  const nextCf = {
    ...prevCf,
    expCandiesBig: (prevCf.expCandiesBig ?? 0) + bonusBigCandies,
  };

  const parts: string[] = ['已完成 Lv.100 数值体系平滑迁移'];
  if (refundCoins > 0) parts.push(`退还金币 +${refundCoins.toLocaleString()}`);
  if (refundStardust > 0) parts.push(`退还星尘 +${refundStardust.toLocaleString()}`);
  if (bonusBigCandies > 0) parts.push(`超100级折算大经验糖果 ×${bonusBigCandies}`);

  const hadChanges =
    refundCoins > 0 || refundStardust > 0 || clampedLevelsTotal > 0 || Object.keys(state.upgrades ?? {}).length > 0;
  const nextLogs = hadChanges
    ? [
        {
          id: nextUid('migv5'),
          ts: Date.now(),
          kind: 'system' as const,
          text: `♻️ v5.0.0 无损迁移：${parts.join(' · ')}`,
        },
        ...(state.logs ?? []),
      ].slice(0, 60)
    : state.logs;

  return {
    ...state,
    coins: state.coins + refundCoins,
    stardust: state.stardust + refundStardust,
    upgrades: {
      catch_charm: 0,
      shiny_charm: 0,
      exp_share: 0,
      battle_speed: 0,
      ball_saver: 0,
      raid_power: 0,
    },
    collection: nextCollection,
    candyFactory: nextCf,
    claimedLeagueShinyEggs: Array.isArray(state.claimedLeagueShinyEggs)
      ? state.claimedLeagueShinyEggs
      : [],
    migratedToV5: true,
    logs: nextLogs,
  };
}

function migrateRemovedMarketAndBallSaver(state: GameState): GameState {
  let changed = false;
  let coins = state.coins;
  let logs = state.logs;
  const nextCopies: Record<number, number> = { ...(state.tradeCopies ?? {}) };
  const nextShinyCopies: Record<number, number> = { ...(state.tradeShinyCopies ?? {}) };
  const orders = state.tradeMarketOrders ?? [];
  if (orders.length > 0) {
    changed = true;
    for (const ord of orders) {
      if (ord.pool === 'shiny') {
        nextShinyCopies[ord.offerSpeciesId] = Math.min(
          10,
          (nextShinyCopies[ord.offerSpeciesId] ?? 0) + (ord.offerQty || 1)
        );
      } else {
        nextCopies[ord.offerSpeciesId] = Math.min(
          1,
          (nextCopies[ord.offerSpeciesId] ?? 0) + (ord.offerQty || 1)
        );
      }
    }
    logs = [
      {
        id: nextUid('log_mkt'),
        ts: Date.now(),
        kind: 'system' as const,
        text: `🧹 交易市场已精简移除，原有 ${orders.length} 笔挂单多余体已自动退回！`,
      },
      ...logs,
    ].slice(0, 60);
  }
  const saverLv = Math.max(0, Math.floor(state.upgrades?.ball_saver ?? 0));
  let nextUpgrades = state.upgrades;
  if (saverLv > 0) {
    changed = true;
    let refund = 0;
    for (let i = 0; i < saverLv; i += 1) refund += upgradeCost('ball_saver', i);
    coins += refund;
    nextUpgrades = { ...state.upgrades, ball_saver: 0 };
    logs = [
      {
        id: nextUid('log_bs'),
        ts: Date.now(),
        kind: 'system' as const,
        text: `💰 精准投球手套已下线，已退还 +${refund.toLocaleString()} 金币！`,
      },
      ...logs,
    ].slice(0, 60);
  }
  if (!changed && !(state.tradeWishlist?.length)) return state;
  return {
    ...state,
    coins,
    upgrades: nextUpgrades,
    tradeCopies: nextCopies,
    tradeShinyCopies: nextShinyCopies,
    tradeMarketOrders: [],
    tradeWishlist: [],
    logs,
  };
}

function sanitizeTradeCopyMap(raw: unknown, maxPerSpecies = 10): Record<number, number> {
  const out: Record<number, number> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const sid = Number(k);
    const qty = typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
    if (Number.isInteger(sid) && sid > 0 && qty > 0) out[sid] = Math.min(maxPerSpecies, qty);
  }
  return out;
}

function backfillTradeCopiesIfNeeded(state: GameState, hadTradeCopies: boolean): GameState {
  if (hadTradeCopies) return state;
  const nextCopies: Record<number, number> = { ...(state.tradeCopies ?? {}) };
  const nextShinyCopies: Record<number, number> = { ...(state.tradeShinyCopies ?? {}) };
  for (const [rawSid, entry] of Object.entries(state.pokedex ?? {})) {
    const sid = Number(rawSid);
    const sp = POKEDEX[sid];
    if (!sp || sp.isLegendary || sp.isMythical) continue;
    if ((entry?.count ?? 0) > 10) {
      nextCopies[sid] = 1; // Keep at most 1 normal spare per species; extras feed Family EXP!
    }
    if (entry?.shinyCaught && (entry?.count ?? 0) > 25) {
      nextShinyCopies[sid] = Math.min(10, Math.max(nextShinyCopies[sid] ?? 0, 1));
    }
  }
  return {
    ...state,
    tradeCopies: nextCopies,
    tradeShinyCopies: nextShinyCopies,
  };
}

function migrateLegacyHeldItems(state: GameState): GameState {
  let refund = 0;
  const inv = state.heldItems ?? {};
  for (const [rawId, rawQty] of Object.entries(inv)) {
    const qty = typeof rawQty === 'number' && Number.isFinite(rawQty) ? Math.max(0, Math.floor(rawQty)) : 0;
    if (qty > 0) {
      refund += qty * (HELD_ITEMS[rawId as HeldItemId]?.price ?? 2500);
    }
  }
  let hadEquipped = false;
  const nextCollection = state.collection.map((p) => {
    if (p.heldItem) {
      hadEquipped = true;
      refund += HELD_ITEMS[p.heldItem]?.price ?? 2500;
      return { ...p, heldItem: null };
    }
    return p;
  });
  if (refund <= 0 && !hadEquipped && Object.keys(inv).length === 0) return state;
  const now = Date.now();
  const nextLogs =
    refund > 0
      ? [
          {
            id: nextUid('log_refund'),
            ts: now,
            kind: 'system' as const,
            text: `💰 携带道具系统已精简移除，原有道具已全额退还 +${refund.toLocaleString()} 金币！`,
          },
          ...state.logs,
        ].slice(0, 60)
      : state.logs;
  return {
    ...state,
    coins: state.coins + refund,
    heldItems: {},
    collection: nextCollection,
    logs: nextLogs,
  };
}

export function createInitialGameState(now = Date.now()): GameState {
  const starter1 = {
    uid: nextUid('mon'),
    speciesId: 4, // 小火龙
    level: 5,
    exp: 0,
    shiny: false,
    stars: 1,
    megaId: null,
    supremeRank: 0,
    caughtAt: now,
    caughtRegion: 'kanto' as const,
    locked: true,
    nature: 'adamant' as const,
    ivs: [24, 28, 22, 26, 22, 28] as [number, number, number, number, number, number],
    evs: [0, 0, 0, 0, 0, 0] as [number, number, number, number, number, number],
  };
  const starter2 = {
    uid: nextUid('mon'),
    speciesId: 25, // 皮卡丘
    level: 4,
    exp: 0,
    shiny: false,
    stars: 1,
    megaId: null,
    supremeRank: 0,
    caughtAt: now,
    caughtRegion: 'kanto' as const,
    locked: true,
    nature: 'timid' as const,
    ivs: [24, 28, 22, 26, 22, 28] as [number, number, number, number, number, number],
    evs: [0, 0, 0, 0, 0, 0] as [number, number, number, number, number, number],
  };

  const base: GameState = {
    version: 1,
    trainerName: '真新镇训练家',
    trainerProfile: { avatarId: 'red', borderId: 'classic' },
    hardcoreRegionLock: false,
    starterChosen: false,
    startedAt: now,
    lastTickAt: now,
    gameSpeed: 1,

    coins: 600,
    stardust: 30,
    raidTickets: 4,
    supremeGems: 0,

    activeRegionId: 'kanto',
    activeRouteId: 'kanto_r1',
    weatherByRegion: {
      kanto: 'clear',
      johto: 'rain',
      hoenn: 'gale',
      sinnoh: 'blizzard',
      unova: 'thunderstorm',
      kalos: 'clear',
      alola: 'clear',
    },
    weatherTimerMs: 1_800_000,

    collection: [starter1, starter2],
    partyUids: [starter1.uid, starter2.uid],
    pinnedPartyUids: [],
    buddyUid: starter1.uid,

    pokedex: {
      4: { seen: true, caught: true, shinyCaught: false, count: 1 },
      25: { seen: true, caught: true, shinyCaught: false, count: 1 },
    },

    defeatedGymIds: [],
    clearedRegions: [],
    ownedMegaStones: [],
    raidTierCleared: {},
    raidMasterGauge: 0,
    teamPresets: [],
    hunting: { speciesId: null, chain: 0, bestChain: 0 },
    telemetry: createEmptyTelemetry(now),
    celebrities: { progress: {}, showcaseId: null, activeAssist: null },

    balls: {
      poke: 35,
      great: 8,
      ultra: 2,
      dusk: 1,
      timer: 1,
      master: 0,
    },
    berries: {
      razz: 2,
      golden_razz: 1,
      nanab: 1,
      enigma: 1,
      starf: 1,
      lucky_egg: 1,
    },
    activeBerry: null,
    activeBerryRemaining: 0,
    upgrades: {
      catch_charm: 0,
      shiny_charm: 0,
      exp_share: 0,
      battle_speed: 0,
      ball_saver: 0,
      raid_power: 0,
    },

    autoCatch: {
      enabled: true,
      catchUncaught: true,
      catchDuplicates: true,
      alwaysCatchShiny: true,
      alwaysCatchLegendary: true,
      autoEvolve: true,
      preferredBall: 'poke',
      rareBall: 'ultra',
      autoBuyBalls: false,
      autoBuyReserveCoins: 0,
      autoDexCruise: false,
    },

    battle: null,
    raidCooldownMs: 90_000,
    raidRotationSeed: 1,
    wonderTradeCharges: 5,
    wonderTradeCooldownMs: 120_000,
    wonderTradePity: 0,
    wonderTradeHistory: [],
    tradeCopies: {},
    tradeShinyCopies: {},
    tradeMarketOrders: [],
    tradeWishlist: [],

    daycare: {
      slotUids: [],
      dittoUid: null,
      helperUids: [],
      queueUids: [],
      autoFillSlots: true,
      autoHatchEggs: true,
      rotateMode: 'on_cap_or_max_star',
      eggsLaidByUid: {},
      interactions: 0,
      manaphyClaimedTier: 0,
      eggProgressBattles: 0,
      eggs: [],
      totalHatched: 0,
    },
    safari: {
      freePassesDateKey: '',
      freePassesLeft: 2,
      activeRun: null,
      totalSafariCatches: 0,
    },
    battleTower: {
      bp: 0,
      bestFloor: 0,
      claimedMilestones: [],
      activeRun: null,
    },
    elite: {
      clearedChallengeIds: [],
      highestTierCleared: 0,
    },
    heldItems: {},
    underground: {
      energy: 12,
      energyCooldownMs: 90_000,
      layer: 1,
      grid: [],
      fossils: {},
      gemShards: 0,
      legendaryGems: 0,
      totalDigs: 0,
      totalRevived: 0,
      expeditions: [],
      autoRepeatExpeditions: false,
    },
    candyFactory: {
      speedLevel: 0,
      storageLevel: 0,
      rareCandies: 1,
      expCandies: 2,
      progressMs: 0,
      totalProduced: 0,
    },
    gameCorner: {
      tokens: 200,
      totalSpins: 0,
      jackpotsWon: 0,
      lastReels: ['7️⃣', '7️⃣', '7️⃣'],
      lastPayout: 0,
      lastMessage: '欢迎来到玉虹游戏城！每 500 金币可兑换 100 代币，拉杆赢取闪光多边兽与珍稀道具！',
      pusherCoins: 0,
      pusherMeter: 0,
      totalPachinkoDrops: 0,
      totalPusherDrops: 0,
    },

    stats: {
      totalBattles: 0,
      totalCaught: 2,
      totalShinies: 0,
      totalRaidsWon: 0,
      totalWonderTrades: 0,
    },
    daily: createEmptyDailyProgress(now),
    claimedMissions: [],

    logs: [
      {
        id: 'log_init',
        ts: now,
        kind: 'system',
        text: '🔴 欢迎来到《宝可梦远征》！小火龙与皮卡丘已就位，开始在关都 1 号道路自动巡逻抓宠吧！',
      },
    ],
    bossHistory: [],
    pendingOfflineReport: null,
    lastOfflineReport: null,
    autoRefillBerry: false,
    autoBuyBerry: false,
    reducedBattleVfx: false,
    jirachiWishDateKey: '',
    soundEnabled: true,
    soundVolume: 0.7,
  };

  base.battle = spawnWildBattle(base);
  return base;
}

export function saveGameState(state: GameState): void {
  try {
    const slim = { ...state, pendingOfflineReport: null };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
  } catch {
    // ignore storage quota errors
  }
}

export function loadGameState(): GameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialGameState();
    const parsed = JSON.parse(raw) as Partial<GameState>;
    if (!parsed || !Array.isArray(parsed.collection) || parsed.collection.length === 0) {
      return createInitialGameState();
    }
    const fresh = createInitialGameState();
    const merged: GameState = {
      ...fresh,
      ...parsed,
      trainerProfile: parsed.trainerProfile ?? { avatarId: 'red', borderId: 'classic' },
      hardcoreRegionLock: Boolean(parsed.hardcoreRegionLock),
      starterChosen: parsed.starterChosen ?? true,
      pinnedPartyUids: Array.isArray(parsed.pinnedPartyUids)
        ? parsed.pinnedPartyUids.filter((id): id is string => typeof id === 'string')
        : [],
      claimedMissions: parsed.claimedMissions ?? [],
      daily: parsed.daily ?? createEmptyDailyProgress(),
      raidTierCleared: { ...(parsed.raidTierCleared ?? {}) },
      raidMasterGauge:
        typeof parsed.raidMasterGauge === 'number' && Number.isFinite(parsed.raidMasterGauge)
          ? Math.max(0, Math.min(100, Math.round(parsed.raidMasterGauge)))
          : 0,
      teamPresets: Array.isArray(parsed.teamPresets) ? parsed.teamPresets.slice(0, 5) : [],
      hunting: {
        speciesId:
          typeof parsed.hunting?.speciesId === 'number' && Number.isFinite(parsed.hunting.speciesId)
            ? parsed.hunting.speciesId
            : null,
        chain:
          typeof parsed.hunting?.chain === 'number' && Number.isFinite(parsed.hunting.chain)
            ? Math.max(0, Math.floor(parsed.hunting.chain))
            : 0,
        bestChain:
          typeof parsed.hunting?.bestChain === 'number' && Number.isFinite(parsed.hunting.bestChain)
            ? Math.max(0, Math.floor(parsed.hunting.bestChain))
            : 0,
      },
      telemetry:
        parsed.telemetry && typeof parsed.telemetry === 'object'
          ? {
              startedAt:
                typeof parsed.telemetry.startedAt === 'number' &&
                Number.isFinite(parsed.telemetry.startedAt)
                  ? parsed.telemetry.startedAt
                  : Date.now(),
              battlesWon:
                typeof parsed.telemetry.battlesWon === 'number' &&
                Number.isFinite(parsed.telemetry.battlesWon)
                  ? Math.max(0, Math.floor(parsed.telemetry.battlesWon))
                  : 0,
              catches:
                typeof parsed.telemetry.catches === 'number' &&
                Number.isFinite(parsed.telemetry.catches)
                  ? Math.max(0, Math.floor(parsed.telemetry.catches))
                  : 0,
              shinies:
                typeof parsed.telemetry.shinies === 'number' &&
                Number.isFinite(parsed.telemetry.shinies)
                  ? Math.max(0, Math.floor(parsed.telemetry.shinies))
                  : 0,
              coinsEarned:
                typeof parsed.telemetry.coinsEarned === 'number' &&
                Number.isFinite(parsed.telemetry.coinsEarned)
                  ? Math.max(0, Math.floor(parsed.telemetry.coinsEarned))
                  : 0,
              expEarned:
                typeof parsed.telemetry.expEarned === 'number' &&
                Number.isFinite(parsed.telemetry.expEarned)
                  ? Math.max(0, Math.floor(parsed.telemetry.expEarned))
                  : 0,
              damageByUid:
                parsed.telemetry.damageByUid && typeof parsed.telemetry.damageByUid === 'object'
                  ? { ...parsed.telemetry.damageByUid }
                  : {},
              recentCatches: Array.isArray(parsed.telemetry.recentCatches)
                ? parsed.telemetry.recentCatches.slice(0, 12)
                : [],
            }
          : createEmptyTelemetry(),
      celebrities:
        parsed.celebrities && typeof parsed.celebrities === 'object'
          ? {
              progress:
                parsed.celebrities.progress && typeof parsed.celebrities.progress === 'object'
                  ? { ...parsed.celebrities.progress }
                  : {},
              showcaseId:
                typeof parsed.celebrities.showcaseId === 'string'
                  ? parsed.celebrities.showcaseId
                  : null,
              activeAssist:
                parsed.celebrities.activeAssist &&
                typeof parsed.celebrities.activeAssist === 'object' &&
                typeof parsed.celebrities.activeAssist.celebrityId === 'string' &&
                typeof parsed.celebrities.activeAssist.remainingBattles === 'number' &&
                parsed.celebrities.activeAssist.remainingBattles > 0
                  ? {
                      celebrityId: parsed.celebrities.activeAssist.celebrityId,
                      remainingBattles: Math.floor(
                        parsed.celebrities.activeAssist.remainingBattles
                      ),
                    }
                  : null,
            }
          : { progress: {}, showcaseId: null, activeAssist: null },
      balls: { ...fresh.balls, ...(parsed.balls ?? {}) },
      berries: { ...fresh.berries, ...(parsed.berries ?? {}) },
      upgrades: { ...fresh.upgrades, ...(parsed.upgrades ?? {}) },
      weatherByRegion: { ...fresh.weatherByRegion, ...(parsed.weatherByRegion ?? {}) },
      weatherTimerMs:
        typeof parsed.weatherTimerMs === 'number' &&
        Number.isFinite(parsed.weatherTimerMs) &&
        parsed.weatherTimerMs > 0
          ? parsed.weatherTimerMs
          : 1_800_000,
      autoCatch: { ...fresh.autoCatch, ...(parsed.autoCatch ?? {}) },
      wonderTradeCharges:
        typeof parsed.wonderTradeCharges === 'number'
          ? Math.max(0, Math.min(5, parsed.wonderTradeCharges))
          : 5,
      wonderTradeCooldownMs:
        typeof parsed.wonderTradeCooldownMs === 'number'
          ? Math.max(0, parsed.wonderTradeCooldownMs)
          : 120_000,
      wonderTradePity:
        typeof parsed.wonderTradePity === 'number' ? Math.max(0, parsed.wonderTradePity) : 0,
      wonderTradeHistory: Array.isArray(parsed.wonderTradeHistory)
        ? parsed.wonderTradeHistory.slice(0, 15)
        : [],
      tradeCopies: sanitizeTradeCopyMap(parsed.tradeCopies, 1),
      tradeShinyCopies: sanitizeTradeCopyMap(parsed.tradeShinyCopies, 10),
      tradeMarketOrders: Array.isArray(parsed.tradeMarketOrders)
        ? parsed.tradeMarketOrders.slice(0, 3)
        : [],
      tradeWishlist: Array.isArray(parsed.tradeWishlist)
        ? Array.from(
            new Set(
              parsed.tradeWishlist.filter(
                (id): id is number => typeof id === 'number' && Number.isInteger(id) && id > 0
              )
            )
          ).slice(0, 6)
        : [],
      daycare: {
        ...fresh.daycare,
        ...(parsed.daycare ?? {}),
        slotUids: Array.isArray(parsed.daycare?.slotUids) ? parsed.daycare.slotUids.slice(0, 4) : [],
        dittoUid: typeof parsed.daycare?.dittoUid === 'string' ? parsed.daycare.dittoUid : null,
        helperUids: Array.isArray(parsed.daycare?.helperUids)
          ? parsed.daycare.helperUids.filter((u): u is string => typeof u === 'string').slice(0, 2)
          : [],
        queueUids: Array.isArray(parsed.daycare?.queueUids)
          ? Array.from(
              new Set(
                parsed.daycare.queueUids.filter((u): u is string => typeof u === 'string')
              )
            ).slice(0, 24)
          : [],
        autoFillSlots:
          typeof parsed.daycare?.autoFillSlots === 'boolean'
            ? parsed.daycare.autoFillSlots
            : true,
        autoHatchEggs:
          typeof parsed.daycare?.autoHatchEggs === 'boolean'
            ? parsed.daycare.autoHatchEggs
            : true,
        rotateMode:
          parsed.daycare?.rotateMode === 'none' ||
          parsed.daycare?.rotateMode === 'on_cap_or_max_star' ||
          parsed.daycare?.rotateMode === 'every_3_eggs'
            ? parsed.daycare.rotateMode
            : 'on_cap_or_max_star',
        eggsLaidByUid:
          parsed.daycare?.eggsLaidByUid && typeof parsed.daycare.eggsLaidByUid === 'object'
            ? { ...parsed.daycare.eggsLaidByUid }
            : {},
        eggs: Array.isArray(parsed.daycare?.eggs) ? parsed.daycare.eggs.slice(0, 6) : [],
      },
      safari: {
        ...fresh.safari,
        ...(parsed.safari ?? {}),
      },
      battleTower: {
        ...fresh.battleTower,
        ...(parsed.battleTower ?? {}),
        claimedMilestones: Array.isArray(parsed.battleTower?.claimedMilestones)
          ? parsed.battleTower.claimedMilestones
          : [],
      },
      elite: {
        ...fresh.elite,
        ...(parsed.elite ?? {}),
        clearedChallengeIds: Array.isArray(parsed.elite?.clearedChallengeIds)
          ? parsed.elite.clearedChallengeIds
          : [],
      },
      heldItems: { ...(parsed.heldItems ?? {}) },
      underground: {
        ...fresh.underground,
        ...(parsed.underground ?? {}),
        grid: Array.isArray(parsed.underground?.grid) ? parsed.underground.grid : [],
        fossils: { ...(parsed.underground?.fossils ?? {}) },
        expeditions: Array.isArray(parsed.underground?.expeditions)
          ? parsed.underground.expeditions
          : [],
        autoRepeatExpeditions: Boolean(parsed.underground?.autoRepeatExpeditions),
      },
      candyFactory: {
        ...fresh.candyFactory,
        ...(parsed.candyFactory ?? {}),
      },
      gameCorner: {
        ...fresh.gameCorner,
        ...(parsed.gameCorner ?? {}),
        lastReels: Array.isArray(parsed.gameCorner?.lastReels)
          ? parsed.gameCorner.lastReels.slice(0, 3)
          : fresh.gameCorner.lastReels,
        pusherCoins:
          typeof parsed.gameCorner?.pusherCoins === 'number' &&
          Number.isFinite(parsed.gameCorner.pusherCoins)
            ? Math.max(0, Math.floor(parsed.gameCorner.pusherCoins))
            : 0,
        pusherMeter:
          typeof parsed.gameCorner?.pusherMeter === 'number' &&
          Number.isFinite(parsed.gameCorner.pusherMeter)
            ? Math.max(0, Math.floor(parsed.gameCorner.pusherMeter))
            : 0,
        totalPachinkoDrops:
          typeof parsed.gameCorner?.totalPachinkoDrops === 'number' &&
          Number.isFinite(parsed.gameCorner.totalPachinkoDrops)
            ? Math.max(0, Math.floor(parsed.gameCorner.totalPachinkoDrops))
            : 0,
        totalPusherDrops:
          typeof parsed.gameCorner?.totalPusherDrops === 'number' &&
          Number.isFinite(parsed.gameCorner.totalPusherDrops)
            ? Math.max(0, Math.floor(parsed.gameCorner.totalPusherDrops))
            : 0,
      },
      stats: {
        ...fresh.stats,
        ...(parsed.stats ?? {}),
        totalWonderTrades: parsed.stats?.totalWonderTrades ?? 0,
      },
      soundVolume:
        typeof parsed.soundVolume === 'number' && Number.isFinite(parsed.soundVolume)
          ? Math.max(0, Math.min(1, parsed.soundVolume))
          : 0.7,
      pendingOfflineReport: null,
      lastOfflineReport: parsed.lastOfflineReport ?? null,
      bossHistory: Array.isArray(parsed.bossHistory) ? parsed.bossHistory.slice(0, 12) : [],
      autoRefillBerry: Boolean(parsed.autoRefillBerry),
      autoBuyBerry: Boolean(parsed.autoBuyBerry),
      reducedBattleVfx: Boolean(parsed.reducedBattleVfx),
      claimedLeagueShinyEggs: Array.isArray(parsed.claimedLeagueShinyEggs)
        ? parsed.claimedLeagueShinyEggs
        : [],
      migratedToV5: Boolean(parsed.migratedToV5),
      jirachiWishDateKey: typeof parsed.jirachiWishDateKey === 'string' ? parsed.jirachiWishDateKey : '',
    };
    const migrated = migrateSaveToV5(
      migrateRemovedMarketAndBallSaver(
        backfillTradeCopiesIfNeeded(
          migrateLegacyHeldItems(merged),
          parsed.tradeCopies !== undefined
        )
      )
    );
    if (!migrated.battle) migrated.battle = spawnWildBattle(migrated);
    return migrated;
  } catch {
    return createInitialGameState();
  }
}

export function exportSaveCode(state: GameState): string {
  const json = JSON.stringify({ ...state, pendingOfflineReport: null, battle: null });
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

export function importSaveCode(code: string): GameState | null {
  try {
    const bin = atob(code.trim());
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Partial<GameState>;
    if (!parsed || !Array.isArray(parsed.collection) || parsed.collection.length === 0) return null;
    const fresh = createInitialGameState();
    const merged: GameState = {
      ...fresh,
      ...parsed,
      trainerProfile: parsed.trainerProfile ?? { avatarId: 'red', borderId: 'classic' },
      hardcoreRegionLock: Boolean(parsed.hardcoreRegionLock),
      starterChosen: parsed.starterChosen ?? true,
      pinnedPartyUids: Array.isArray(parsed.pinnedPartyUids)
        ? parsed.pinnedPartyUids.filter((id): id is string => typeof id === 'string')
        : [],
      claimedMissions: parsed.claimedMissions ?? [],
      daily: parsed.daily ?? createEmptyDailyProgress(),
      raidTierCleared: { ...(parsed.raidTierCleared ?? {}) },
      raidMasterGauge:
        typeof parsed.raidMasterGauge === 'number' && Number.isFinite(parsed.raidMasterGauge)
          ? Math.max(0, Math.min(100, Math.round(parsed.raidMasterGauge)))
          : 0,
      teamPresets: Array.isArray(parsed.teamPresets) ? parsed.teamPresets.slice(0, 5) : [],
      hunting: {
        speciesId:
          typeof parsed.hunting?.speciesId === 'number' && Number.isFinite(parsed.hunting.speciesId)
            ? parsed.hunting.speciesId
            : null,
        chain:
          typeof parsed.hunting?.chain === 'number' && Number.isFinite(parsed.hunting.chain)
            ? Math.max(0, Math.floor(parsed.hunting.chain))
            : 0,
        bestChain:
          typeof parsed.hunting?.bestChain === 'number' && Number.isFinite(parsed.hunting.bestChain)
            ? Math.max(0, Math.floor(parsed.hunting.bestChain))
            : 0,
      },
      telemetry:
        parsed.telemetry && typeof parsed.telemetry === 'object'
          ? {
              startedAt:
                typeof parsed.telemetry.startedAt === 'number' &&
                Number.isFinite(parsed.telemetry.startedAt)
                  ? parsed.telemetry.startedAt
                  : Date.now(),
              battlesWon:
                typeof parsed.telemetry.battlesWon === 'number' &&
                Number.isFinite(parsed.telemetry.battlesWon)
                  ? Math.max(0, Math.floor(parsed.telemetry.battlesWon))
                  : 0,
              catches:
                typeof parsed.telemetry.catches === 'number' &&
                Number.isFinite(parsed.telemetry.catches)
                  ? Math.max(0, Math.floor(parsed.telemetry.catches))
                  : 0,
              shinies:
                typeof parsed.telemetry.shinies === 'number' &&
                Number.isFinite(parsed.telemetry.shinies)
                  ? Math.max(0, Math.floor(parsed.telemetry.shinies))
                  : 0,
              coinsEarned:
                typeof parsed.telemetry.coinsEarned === 'number' &&
                Number.isFinite(parsed.telemetry.coinsEarned)
                  ? Math.max(0, Math.floor(parsed.telemetry.coinsEarned))
                  : 0,
              expEarned:
                typeof parsed.telemetry.expEarned === 'number' &&
                Number.isFinite(parsed.telemetry.expEarned)
                  ? Math.max(0, Math.floor(parsed.telemetry.expEarned))
                  : 0,
              damageByUid:
                parsed.telemetry.damageByUid && typeof parsed.telemetry.damageByUid === 'object'
                  ? { ...parsed.telemetry.damageByUid }
                  : {},
              recentCatches: Array.isArray(parsed.telemetry.recentCatches)
                ? parsed.telemetry.recentCatches.slice(0, 12)
                : [],
            }
          : createEmptyTelemetry(),
      celebrities:
        parsed.celebrities && typeof parsed.celebrities === 'object'
          ? {
              progress:
                parsed.celebrities.progress && typeof parsed.celebrities.progress === 'object'
                  ? { ...parsed.celebrities.progress }
                  : {},
              showcaseId:
                typeof parsed.celebrities.showcaseId === 'string'
                  ? parsed.celebrities.showcaseId
                  : null,
              activeAssist:
                parsed.celebrities.activeAssist &&
                typeof parsed.celebrities.activeAssist === 'object' &&
                typeof parsed.celebrities.activeAssist.celebrityId === 'string' &&
                typeof parsed.celebrities.activeAssist.remainingBattles === 'number' &&
                parsed.celebrities.activeAssist.remainingBattles > 0
                  ? {
                      celebrityId: parsed.celebrities.activeAssist.celebrityId,
                      remainingBattles: Math.floor(
                        parsed.celebrities.activeAssist.remainingBattles
                      ),
                    }
                  : null,
            }
          : { progress: {}, showcaseId: null, activeAssist: null },
      balls: { ...fresh.balls, ...(parsed.balls ?? {}) },
      berries: { ...fresh.berries, ...(parsed.berries ?? {}) },
      upgrades: { ...fresh.upgrades, ...(parsed.upgrades ?? {}) },
      weatherByRegion: { ...fresh.weatherByRegion, ...(parsed.weatherByRegion ?? {}) },
      weatherTimerMs:
        typeof parsed.weatherTimerMs === 'number' &&
        Number.isFinite(parsed.weatherTimerMs) &&
        parsed.weatherTimerMs > 0
          ? parsed.weatherTimerMs
          : 1_800_000,
      autoCatch: { ...fresh.autoCatch, ...(parsed.autoCatch ?? {}) },
      wonderTradeCharges:
        typeof parsed.wonderTradeCharges === 'number'
          ? Math.max(0, Math.min(5, parsed.wonderTradeCharges))
          : 5,
      wonderTradeCooldownMs:
        typeof parsed.wonderTradeCooldownMs === 'number'
          ? Math.max(0, parsed.wonderTradeCooldownMs)
          : 120_000,
      wonderTradePity:
        typeof parsed.wonderTradePity === 'number' ? Math.max(0, parsed.wonderTradePity) : 0,
      wonderTradeHistory: Array.isArray(parsed.wonderTradeHistory)
        ? parsed.wonderTradeHistory.slice(0, 15)
        : [],
      tradeCopies: sanitizeTradeCopyMap(parsed.tradeCopies, 1),
      tradeShinyCopies: sanitizeTradeCopyMap(parsed.tradeShinyCopies, 10),
      tradeMarketOrders: Array.isArray(parsed.tradeMarketOrders)
        ? parsed.tradeMarketOrders.slice(0, 3)
        : [],
      tradeWishlist: Array.isArray(parsed.tradeWishlist)
        ? Array.from(
            new Set(
              parsed.tradeWishlist.filter(
                (id): id is number => typeof id === 'number' && Number.isInteger(id) && id > 0
              )
            )
          ).slice(0, 6)
        : [],
      daycare: {
        ...fresh.daycare,
        ...(parsed.daycare ?? {}),
        slotUids: Array.isArray(parsed.daycare?.slotUids) ? parsed.daycare.slotUids.slice(0, 4) : [],
        dittoUid: typeof parsed.daycare?.dittoUid === 'string' ? parsed.daycare.dittoUid : null,
        helperUids: Array.isArray(parsed.daycare?.helperUids)
          ? parsed.daycare.helperUids.filter((u): u is string => typeof u === 'string').slice(0, 2)
          : [],
        queueUids: Array.isArray(parsed.daycare?.queueUids)
          ? Array.from(
              new Set(
                parsed.daycare.queueUids.filter((u): u is string => typeof u === 'string')
              )
            ).slice(0, 24)
          : [],
        autoFillSlots:
          typeof parsed.daycare?.autoFillSlots === 'boolean'
            ? parsed.daycare.autoFillSlots
            : true,
        autoHatchEggs:
          typeof parsed.daycare?.autoHatchEggs === 'boolean'
            ? parsed.daycare.autoHatchEggs
            : true,
        rotateMode:
          parsed.daycare?.rotateMode === 'none' ||
          parsed.daycare?.rotateMode === 'on_cap_or_max_star' ||
          parsed.daycare?.rotateMode === 'every_3_eggs'
            ? parsed.daycare.rotateMode
            : 'on_cap_or_max_star',
        eggsLaidByUid:
          parsed.daycare?.eggsLaidByUid && typeof parsed.daycare.eggsLaidByUid === 'object'
            ? { ...parsed.daycare.eggsLaidByUid }
            : {},
        eggs: Array.isArray(parsed.daycare?.eggs) ? parsed.daycare.eggs.slice(0, 6) : [],
      },
      safari: {
        ...fresh.safari,
        ...(parsed.safari ?? {}),
      },
      battleTower: {
        ...fresh.battleTower,
        ...(parsed.battleTower ?? {}),
        claimedMilestones: Array.isArray(parsed.battleTower?.claimedMilestones)
          ? parsed.battleTower.claimedMilestones
          : [],
      },
      elite: {
        ...fresh.elite,
        ...(parsed.elite ?? {}),
        clearedChallengeIds: Array.isArray(parsed.elite?.clearedChallengeIds)
          ? parsed.elite.clearedChallengeIds
          : [],
      },
      heldItems: { ...(parsed.heldItems ?? {}) },
      underground: {
        ...fresh.underground,
        ...(parsed.underground ?? {}),
        grid: Array.isArray(parsed.underground?.grid) ? parsed.underground.grid : [],
        fossils: { ...(parsed.underground?.fossils ?? {}) },
        expeditions: Array.isArray(parsed.underground?.expeditions)
          ? parsed.underground.expeditions
          : [],
        autoRepeatExpeditions: Boolean(parsed.underground?.autoRepeatExpeditions),
      },
      candyFactory: {
        ...fresh.candyFactory,
        ...(parsed.candyFactory ?? {}),
      },
      gameCorner: {
        ...fresh.gameCorner,
        ...(parsed.gameCorner ?? {}),
        lastReels: Array.isArray(parsed.gameCorner?.lastReels)
          ? parsed.gameCorner.lastReels.slice(0, 3)
          : fresh.gameCorner.lastReels,
        pusherCoins:
          typeof parsed.gameCorner?.pusherCoins === 'number' &&
          Number.isFinite(parsed.gameCorner.pusherCoins)
            ? Math.max(0, Math.floor(parsed.gameCorner.pusherCoins))
            : 0,
        pusherMeter:
          typeof parsed.gameCorner?.pusherMeter === 'number' &&
          Number.isFinite(parsed.gameCorner.pusherMeter)
            ? Math.max(0, Math.floor(parsed.gameCorner.pusherMeter))
            : 0,
        totalPachinkoDrops:
          typeof parsed.gameCorner?.totalPachinkoDrops === 'number' &&
          Number.isFinite(parsed.gameCorner.totalPachinkoDrops)
            ? Math.max(0, Math.floor(parsed.gameCorner.totalPachinkoDrops))
            : 0,
        totalPusherDrops:
          typeof parsed.gameCorner?.totalPusherDrops === 'number' &&
          Number.isFinite(parsed.gameCorner.totalPusherDrops)
            ? Math.max(0, Math.floor(parsed.gameCorner.totalPusherDrops))
            : 0,
      },
      stats: {
        ...fresh.stats,
        ...(parsed.stats ?? {}),
        totalWonderTrades: parsed.stats?.totalWonderTrades ?? 0,
      },
      soundVolume:
        typeof parsed.soundVolume === 'number' && Number.isFinite(parsed.soundVolume)
          ? Math.max(0, Math.min(1, parsed.soundVolume))
          : 0.7,
      pendingOfflineReport: null,
      lastOfflineReport: parsed.lastOfflineReport ?? null,
      bossHistory: Array.isArray(parsed.bossHistory) ? parsed.bossHistory.slice(0, 12) : [],
      autoRefillBerry: Boolean(parsed.autoRefillBerry),
      autoBuyBerry: Boolean(parsed.autoBuyBerry),
      reducedBattleVfx: Boolean(parsed.reducedBattleVfx),
      claimedLeagueShinyEggs: Array.isArray(parsed.claimedLeagueShinyEggs)
        ? parsed.claimedLeagueShinyEggs
        : [],
      migratedToV5: Boolean(parsed.migratedToV5),
      jirachiWishDateKey: typeof parsed.jirachiWishDateKey === 'string' ? parsed.jirachiWishDateKey : '',
      buddyKoCount: typeof parsed.buddyKoCount === 'number' ? Math.max(0, Math.floor(parsed.buddyKoCount)) : 0,
      buddyKoUid: typeof parsed.buddyKoUid === 'string' ? parsed.buddyKoUid : null,
      zygardeCells: typeof parsed.zygardeCells === 'number' ? Math.max(0, Math.floor(parsed.zygardeCells)) : 0,
      spiritombSouls: typeof parsed.spiritombSouls === 'number' ? Math.max(0, Math.floor(parsed.spiritombSouls)) : 0,
      roamingEncounter: parsed.roamingEncounter ?? null,
    };
    const migrated = migrateSaveToV5(
      migrateRemovedMarketAndBallSaver(
        backfillTradeCopiesIfNeeded(
          migrateLegacyHeldItems(merged),
          parsed.tradeCopies !== undefined
        )
      )
    );
    migrated.battle = spawnWildBattle(migrated);
    return migrated;
  } catch {
    return null;
  }
}

export function exportSaveJson(state: GameState): string {
  const clean: GameState = { ...state, pendingOfflineReport: null };
  return JSON.stringify(
    {
      pokecatchIdleFormat: 1,
      exportedAt: new Date().toISOString(),
      state: clean,
    },
    null,
    2
  );
}

export function importSaveJson(rawText: string): GameState | null {
  try {
    const trimmed = rawText.trim();
    if (!trimmed) return null;
    const parsed = JSON.parse(trimmed) as { pokecatchIdleFormat?: number; state?: GameState } & Partial<GameState>;
    const payload = parsed.pokecatchIdleFormat === 1 && parsed.state ? parsed.state : parsed;
    if (!payload || !Array.isArray(payload.collection)) return null;
    const json = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 1) {
      bin += String.fromCharCode(bytes[i]);
    }
    const code = btoa(bin);
    return importSaveCode(code);
  } catch {
    return null;
  }
}

export function resetGameState(): GameState {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return createInitialGameState();
}
