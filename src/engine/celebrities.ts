import { CELEBRITIES, CELEBRITY_MAP, type CelebrityDef, type CelebrityOutfit } from '../data/celebrities';
import { BERRIES, BERRY_ORDER } from '../data/items';
import { grantEggToHatchery, HATCHERY_MAX_EGGS } from './daycare';
import type {
  BerryId,
  CelebrityGiftKind,
  CelebrityProgress,
  GameState,
  LogEntry,
  PokemonType,
} from '../types/game';
import { getTodayDateKey } from './missions';

export const CELEBRITY_LEVEL_THRESHOLDS = [
  0, 40, 100, 180, 290, 430, 600, 810, 1060, 1360,
] as const;

const BERRY_GIFT_ORDER: readonly BerryId[] = [
  'razz',
  'nanab',
  'enigma',
  'golden_razz',
  'starf',
  'lucky_egg',
];

const STARDUST_GIFT_COST = 30;
const ASSIST_BATTLES_COUNT = 5;
const MAX_LOGS = 60;

let celebLogSeq = 1;
function appendCelebLog(
  logs: LogEntry[],
  kind: LogEntry['kind'],
  text: string,
  now: number
): LogEntry[] {
  celebLogSeq += 1;
  const entry: LogEntry = {
    id: `clg_${now.toString(36)}_${celebLogSeq}`,
    ts: now,
    kind,
    text,
  };
  const next = [entry, ...logs];
  return next.length > MAX_LOGS ? next.slice(0, MAX_LOGS) : next;
}

export function getCelebrityLevelForExp(exp: number): number {
  const safe = Math.max(0, Number.isFinite(exp) ? exp : 0);
  let level = 1;
  for (let i = 0; i < CELEBRITY_LEVEL_THRESHOLDS.length; i += 1) {
    if (safe >= CELEBRITY_LEVEL_THRESHOLDS[i]) {
      level = i + 1;
    } else {
      break;
    }
  }
  return Math.min(10, Math.max(1, level));
}

export function isCelebrityUnlocked(state: GameState, celebId: string): boolean {
  const def = CELEBRITY_MAP[celebId];
  if (!def) return false;
  return state.defeatedGymIds.includes(def.gymId);
}

export function getCelebrityProgress(state: GameState, celebId: string): CelebrityProgress {
  const raw = state.celebrities?.progress?.[celebId];
  if (!raw) {
    return {
      affinityExp: 0,
      level: 1,
      giftedToday: 0,
      lastDateKey: '',
    };
  }
  const affinityExp = Math.max(0, Number.isFinite(raw.affinityExp) ? raw.affinityExp : 0);
  return {
    affinityExp,
    level: getCelebrityLevelForExp(affinityExp),
    giftedToday: Math.max(0, Number.isFinite(raw.giftedToday) ? Math.floor(raw.giftedToday) : 0),
    lastDateKey: typeof raw.lastDateKey === 'string' ? raw.lastDateKey : '',
    ...(raw.chattedDateKey ? { chattedDateKey: raw.chattedDateKey } : {}),
    ...(raw.assistUsedDateKey ? { assistUsedDateKey: raw.assistUsedDateKey } : {}),
  };
}

export interface CelebrityBonuses {
  powerMult: number;
  coinMult: number;
  expMult: number;
  shinyMult: number;
  catchBonusPct: number;
  raidMult: number;
  unlockedCount: number;
  maxLevelCount: number;
  totalBondLevels: number;
}

export function getCelebrityBonuses(state: GameState): CelebrityBonuses {
  let powerSum = 0;
  let coinSum = 0;
  let expSum = 0;
  let shinySum = 0;
  let catchSum = 0;
  let raidSum = 0;
  let unlockedCount = 0;
  let maxLevelCount = 0;
  let totalBondLevels = 0;

  for (const celeb of CELEBRITIES) {
    if (!isCelebrityUnlocked(state, celeb.id)) continue;
    const progress = getCelebrityProgress(state, celeb.id);
    const lv = progress.level;
    unlockedCount += 1;
    totalBondLevels += lv;
    if (lv >= 10) maxLevelCount += 1;

    const bonus = lv * celeb.buffPerLevel;
    switch (celeb.buffType) {
      case 'power':
        powerSum += bonus;
        break;
      case 'coins':
        coinSum += bonus;
        break;
      case 'exp':
        expSum += bonus;
        break;
      case 'shiny':
        shinySum += bonus;
        break;
      case 'catch':
        catchSum += bonus;
        break;
      case 'raid':
        raidSum += bonus;
        break;
    }
  }

  return {
    powerMult: 1 + Math.min(0.25, powerSum),
    coinMult: 1 + Math.min(0.35, coinSum),
    expMult: 1 + Math.min(0.3, expSum),
    shinyMult: 1 + Math.min(0.4, shinySum),
    catchBonusPct: Math.min(8, catchSum),
    raidMult: 1 + Math.min(0.25, raidSum),
    unlockedCount,
    maxLevelCount,
    totalBondLevels,
  };
}

function getBaseCelebrityState(state: GameState) {
  return {
    progress: { ...(state.celebrities?.progress ?? {}) },
    showcaseId: state.celebrities?.showcaseId ?? null,
    selectedOutfits: { ...(state.celebrities?.selectedOutfits ?? {}) },
    ...(state.celebrities?.dailyGiftsClaimedDateKey
      ? { dailyGiftsClaimedDateKey: state.celebrities.dailyGiftsClaimedDateKey }
      : {}),
    activeAssist: state.celebrities?.activeAssist ?? null,
  };
}

export function getCelebrityOutfits(celeb: CelebrityDef): CelebrityOutfit[] {
  if (celeb.outfits && celeb.outfits.length > 0) {
    return celeb.outfits;
  }
  if (celeb.portraitFile) {
    return [
      {
        id: 'default',
        label: '常服',
        unlockLevel: 1,
        themeTag: '经典常服',
        portraitFile: celeb.portraitFile,
      },
    ];
  }
  return [];
}

export function isCelebrityOutfitUnlocked(
  state: GameState,
  celebId: string,
  outfitId: string
): boolean {
  const def = CELEBRITY_MAP[celebId];
  if (!def || !isCelebrityUnlocked(state, celebId)) return false;
  const outfit = getCelebrityOutfits(def).find((o) => o.id === outfitId);
  if (!outfit) return false;
  if (outfit.id === 'default') return true;
  return getCelebrityProgress(state, celebId).level >= outfit.unlockLevel;
}

export function getCelebrityActivePortrait(
  state: GameState,
  celebId: string
): string | undefined {
  const def = CELEBRITY_MAP[celebId];
  if (!def) return undefined;
  const outfits = getCelebrityOutfits(def);
  const selectedId = state.celebrities?.selectedOutfits?.[celebId];
  if (selectedId && isCelebrityOutfitUnlocked(state, celebId, selectedId)) {
    const matched = outfits.find((o) => o.id === selectedId);
    if (matched) return matched.portraitFile;
  }
  return def.portraitFile ?? outfits[0]?.portraitFile;
}

export function selectCelebrityOutfit(
  state: GameState,
  celebId: string,
  outfitId: string
): GameState {
  const def = CELEBRITY_MAP[celebId];
  if (!def) return state;
  const exists = getCelebrityOutfits(def).some((o) => o.id === outfitId);
  if (!exists || !isCelebrityOutfitUnlocked(state, celebId, outfitId)) return state;

  const nextCelebs = getBaseCelebrityState(state);
  nextCelebs.selectedOutfits[celebId] = outfitId;
  return {
    ...state,
    celebrities: nextCelebs,
  };
}

export function giftCelebrity(
  state: GameState,
  celebId: string,
  giftKind: CelebrityGiftKind,
  now = Date.now()
): GameState {
  const def = CELEBRITY_MAP[celebId];
  if (!def || !isCelebrityUnlocked(state, celebId)) return state;

  const isFavorite = def.favoriteGift === giftKind;
  let expGain = 0;
  let nextBerries = state.berries;
  let nextCandyFactory = state.candyFactory;
  let nextStardust = state.stardust;
  let giftLabel = '';

  if (giftKind === 'berry') {
    const picked = BERRY_GIFT_ORDER.find((id) => (state.berries[id] ?? 0) > 0);
    if (!picked) return state;
    nextBerries = {
      ...state.berries,
      [picked]: Math.max(0, (state.berries[picked] ?? 0) - 1),
    };
    expGain = isFavorite ? 50 : 25;
    giftLabel = `${BERRIES[picked].icon}${BERRIES[picked].name}`;
  } else if (giftKind === 'candy') {
    if ((state.candyFactory?.expCandies ?? 0) < 1) return state;
    nextCandyFactory = {
      ...state.candyFactory,
      expCandies: Math.max(0, state.candyFactory.expCandies - 1),
    };
    expGain = isFavorite ? 80 : 40;
    giftLabel = '🍬经验糖果';
  } else {
    if (state.stardust < STARDUST_GIFT_COST) return state;
    nextStardust = state.stardust - STARDUST_GIFT_COST;
    expGain = isFavorite ? 90 : 45;
    giftLabel = `✨星尘×${STARDUST_GIFT_COST}`;
  }

  const todayKey = getTodayDateKey(now);
  const prev = getCelebrityProgress(state, celebId);
  const giftedToday = prev.lastDateKey === todayKey ? prev.giftedToday + 1 : 1;
  const nextExp = prev.affinityExp + expGain;
  const nextLevel = getCelebrityLevelForExp(nextExp);
  const leveledUp = nextLevel > prev.level;

  const nextCelebs = getBaseCelebrityState(state);
  nextCelebs.progress[celebId] = {
    ...prev,
    affinityExp: nextExp,
    level: nextLevel,
    giftedToday,
    lastDateKey: todayKey,
  };

  let logs = appendCelebLog(
    state.logs,
    'system',
    `💖 向【${def.name}】赠送了${giftLabel}${isFavorite ? '（最爱双倍！）' : ''}，羁绊 +${expGain}`,
    now
  );
  if (leveledUp) {
    logs = appendCelebLog(
      logs,
      'system',
      `🎉 与【${def.name}】的羁绊升至 Lv.${nextLevel}！`,
      now
    );
  }

  return {
    ...state,
    berries: nextBerries,
    candyFactory: nextCandyFactory,
    stardust: nextStardust,
    celebrities: nextCelebs,
    logs,
  };
}

export function chatCelebrity(
  state: GameState,
  celebId: string,
  now = Date.now()
): { state: GameState; quote: string; leveledUp: boolean } | null {
  const def = CELEBRITY_MAP[celebId];
  if (!def || !isCelebrityUnlocked(state, celebId)) return null;

  const todayKey = getTodayDateKey(now);
  const prev = getCelebrityProgress(state, celebId);
  if (prev.chattedDateKey === todayKey) return null;

  const expGain = 30;
  const nextExp = prev.affinityExp + expGain;
  const nextLevel = getCelebrityLevelForExp(nextExp);
  const leveledUp = nextLevel > prev.level;

  let quote: string;
  if (leveledUp && nextLevel >= 10) {
    quote = def.quotes.lv10;
  } else if (leveledUp && nextLevel >= 6 && prev.level < 6) {
    quote = def.quotes.lv6;
  } else if (leveledUp && nextLevel >= 3 && prev.level < 3) {
    quote = def.quotes.lv3;
  } else {
    const pool = [...def.quotes.tap];
    if (nextLevel >= 3) pool.push(def.quotes.lv3);
    if (nextLevel >= 6) pool.push(def.quotes.lv6);
    if (nextLevel >= 10) pool.push(def.quotes.lv10);
    quote = pool[Math.floor(Math.random() * pool.length)] ?? def.quotes.intro;
  }

  const nextCelebs = getBaseCelebrityState(state);
  nextCelebs.progress[celebId] = {
    ...prev,
    affinityExp: nextExp,
    level: nextLevel,
    giftedToday: prev.lastDateKey === todayKey ? prev.giftedToday : 0,
    lastDateKey: todayKey,
    chattedDateKey: todayKey,
  };

  let logs = appendCelebLog(
    state.logs,
    'system',
    `💬 与【${def.name}】畅聊一番，羁绊 +${expGain}`,
    now
  );
  if (leveledUp) {
    logs = appendCelebLog(
      logs,
      'system',
      `🎉 与【${def.name}】的羁绊升至 Lv.${nextLevel}！`,
      now
    );
  }

  return {
    state: {
      ...state,
      celebrities: nextCelebs,
      logs,
    },
    quote,
    leveledUp,
  };
}

export function setShowcaseCelebrity(state: GameState, celebId: string | null): GameState {
  if (celebId !== null) {
    const def = CELEBRITY_MAP[celebId];
    if (!def || !isCelebrityUnlocked(state, celebId)) return state;
  }

  const nextCelebs = getBaseCelebrityState(state);
  nextCelebs.showcaseId = celebId;

  return {
    ...state,
    celebrities: nextCelebs,
  };
}

export function summonCelebrityAssist(
  state: GameState,
  celebId: string,
  now = Date.now()
): GameState {
  const def = CELEBRITY_MAP[celebId];
  if (!def || !isCelebrityUnlocked(state, celebId)) return state;

  const todayKey = getTodayDateKey(now);
  const prev = getCelebrityProgress(state, celebId);
  if (prev.level < 5 || prev.assistUsedDateKey === todayKey) return state;

  const nextCelebs = getBaseCelebrityState(state);
  nextCelebs.progress[celebId] = {
    ...prev,
    assistUsedDateKey: todayKey,
  };
  nextCelebs.activeAssist = {
    celebrityId: celebId,
    remainingBattles: ASSIST_BATTLES_COUNT,
  };

  const logs = appendCelebLog(
    state.logs,
    'battle',
    `🤝 【${def.name}】携王牌「${def.aceName}」前来助战！（剩余 ${ASSIST_BATTLES_COUNT} 场）`,
    now
  );

  return {
    ...state,
    celebrities: nextCelebs,
    logs,
  };
}

export function grantPassiveShowcaseAffinity(
  state: GameState,
  partyTypes: PokemonType[],
  now = Date.now()
): GameState {
  const showcaseId = state.celebrities?.showcaseId;
  if (!showcaseId) return state;
  const def = CELEBRITY_MAP[showcaseId];
  if (!def || !isCelebrityUnlocked(state, showcaseId)) return state;

  const prev = getCelebrityProgress(state, showcaseId);
  const matchesSpecialty =
    def.specialty === 'mixed' || partyTypes.includes(def.specialty);
  const expGain = matchesSpecialty ? 2 : 1;

  const nextExp = prev.affinityExp + expGain;
  const nextLevel = getCelebrityLevelForExp(nextExp);
  const leveledUp = nextLevel > prev.level;

  const nextCelebs = getBaseCelebrityState(state);
  nextCelebs.progress[showcaseId] = {
    ...prev,
    affinityExp: nextExp,
    level: nextLevel,
  };

  const logs = leveledUp
    ? appendCelebLog(
        state.logs,
        'system',
        `🎉 看板搭档【${def.name}】与你并肩作战，羁绊升至 Lv.${nextLevel}！`,
        now
      )
    : state.logs;

  return {
    ...state,
    celebrities: nextCelebs,
    logs,
  };
}

export function countClaimableCelebrityDailyGifts(
  state: GameState,
  now = Date.now()
): number {
  const today = getTodayDateKey(now);
  if (state.celebrities?.dailyGiftsClaimedDateKey === today) {
    return 0;
  }
  return CELEBRITIES.filter(
    (c) => (state.celebrities?.progress?.[c.id]?.level ?? 0) >= 2
  ).length;
}

export function claimAllCelebrityDailyGifts(
  state: GameState,
  rng = Math.random,
  now = Date.now()
): { state: GameState; summary: string } | null {
  const today = getTodayDateKey(now);
  if (state.celebrities?.dailyGiftsClaimedDateKey === today) {
    return null;
  }
  const eligible = CELEBRITIES.filter(
    (c) => (state.celebrities?.progress?.[c.id]?.level ?? 0) >= 2
  );
  if (eligible.length === 0) {
    return null;
  }

  let coinsGain = 0;
  let stardustGain = 0;
  let lv4Count = 0;
  let lv5Count = 0;
  for (const celeb of eligible) {
    const level = state.celebrities?.progress?.[celeb.id]?.level ?? 0;
    coinsGain += 1500 * level;
    stardustGain += 15 * level;
    if (level >= 4) lv4Count += 1;
    if (level >= 5) lv5Count += 1;
  }

  const berryDrops = Math.floor(eligible.length / 2);
  const nextBerries = { ...state.berries };
  const berryGainedCounts: Partial<Record<BerryId, number>> = {};
  for (let i = 0; i < berryDrops; i += 1) {
    const pick = BERRY_ORDER[Math.floor(rng() * BERRY_ORDER.length)] ?? BERRY_ORDER[0];
    nextBerries[pick] = (nextBerries[pick] ?? 0) + 1;
    berryGainedCounts[pick] = (berryGainedCounts[pick] ?? 0) + 1;
  }

  const rareCandiesGain = Math.floor(lv4Count / 3);
  const prevFactory = state.candyFactory;
  const nextCandyFactory =
    rareCandiesGain > 0
      ? {
          speedLevel: prevFactory?.speedLevel ?? 0,
          storageLevel: prevFactory?.storageLevel ?? 0,
          rareCandies: (prevFactory?.rareCandies ?? 0) + rareCandiesGain,
          expCandies: prevFactory?.expCandies ?? 0,
          progressMs: prevFactory?.progressMs ?? 0,
          totalProduced: prevFactory?.totalProduced ?? 0,
        }
      : prevFactory;

  const nextCelebs = getBaseCelebrityState(state);
  nextCelebs.dailyGiftsClaimedDateKey = today;

  let nextState: GameState = {
    ...state,
    coins: state.coins + coinsGain,
    stardust: state.stardust + stardustGain,
    berries: nextBerries,
    ...(rareCandiesGain > 0 ? { candyFactory: nextCandyFactory } : {}),
    celebrities: nextCelebs,
  };

  let gotShinyEgg = false;
  if (lv5Count > 0 && (nextState.daycare?.eggs?.length ?? 0) < HATCHERY_MAX_EGGS) {
    for (let i = 0; i < lv5Count; i += 1) {
      if (rng() < 0.05) {
        nextState = grantEggToHatchery(nextState, 'shiny', rng, now);
        gotShinyEgg = true;
        break;
      }
    }
  }

  const parts = [
    `+${coinsGain.toLocaleString()}金币`,
    `+${stardustGain}星尘`,
  ];
  if (berryDrops > 0) {
    const detail = (Object.entries(berryGainedCounts) as [BerryId, number][])
      .map(([bid, cnt]) => `${BERRIES[bid].icon}×${cnt}`)
      .join(' ');
    parts.push(`树果 ${detail}`);
  }
  if (rareCandiesGain > 0) {
    parts.push(`神奇糖果×${rareCandiesGain}`);
  }
  if (gotShinyEgg) {
    parts.push('✨必闪奇迹蛋×1');
  }

  const summary = `🎁 领取了 ${eligible.length} 位名人的每日贺礼：${parts.join(' · ')}`;
  nextState = {
    ...nextState,
    logs: appendCelebLog(nextState.logs, gotShinyEgg ? 'shiny' : 'system', summary, now),
  };

  return { state: nextState, summary };
}
