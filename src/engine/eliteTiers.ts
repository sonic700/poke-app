import { ELITE_CHALLENGE_MAP, ELITE_CHALLENGES } from '../data/eliteTiers';
import { MEGA_FORMS, POKEDEX } from '../data/pokedex';
import type {
  ActiveBattle,
  EggItem,
  EnemyUnit,
  GameState,
  LogEntry,
  OwnedPokemon,
} from '../types/game';

const MAX_LOGS = 60;
const MAX_HATCHERY_EGGS = 6;

const SHINY_EGG_SPECIES_BY_CHALLENGE: Record<string, number> = {
  elite_t2_3: 147, // 迷你龙
  elite_t4_3: 635, // 三首恶龙
  elite_t5_3: 493, // 阿尔宙斯
};

let eliteUidSeq = 1;
function nextEliteUid(prefix: string): string {
  eliteUidSeq += 1;
  return `${prefix}_${Date.now().toString(36)}_${eliteUidSeq}`;
}

function appendLog(
  logs: LogEntry[],
  kind: LogEntry['kind'],
  text: string,
  now: number
): LogEntry[] {
  const next: LogEntry[] = [{ id: nextEliteUid('elog'), ts: now, kind, text }, ...logs];
  return next.length > MAX_LOGS ? next.slice(0, MAX_LOGS) : next;
}

/** Local mirror of core stat scaling to avoid circular imports with stats.ts / simulation.ts / daycare.ts */
function computeUnitStats(
  speciesId: number,
  level: number,
  options: {
    megaId?: string | null;
    shiny?: boolean;
    stars?: number;
    supremeRank?: number;
    extraMult?: number;
  } = {}
) {
  const sp = POKEDEX[speciesId] ?? POKEDEX[25];
  const mega = options.megaId ? MEGA_FORMS[options.megaId] : null;
  const base = mega ? mega.stats : sp.stats;
  const types = mega ? mega.types : sp.types;
  const name = mega ? mega.name : sp.name;

  const shinyMult = options.shiny ? 1.25 : 1.0;
  const starMult = 1 + Math.max(0, (options.stars ?? 1) - 1) * 0.08;
  const supremeMult = 1 + (options.supremeRank ?? 0) * 0.1;
  const totalMult = shinyMult * starMult * supremeMult * (options.extraMult ?? 1.0);

  const lv = Math.max(1, level);
  const offBase = Math.max(base[1], base[3]) * 0.72 + Math.min(base[1], base[3]) * 0.28;
  const defBase = (base[2] + base[4]) * 0.5;

  return {
    sp,
    name,
    types,
    maxHp: Math.max(22, Math.round(((base[0] * 2.1 * lv) / 50 + lv + 16) * totalMult)),
    attack: Math.max(10, Math.round(((offBase * 1.85 * lv) / 50 + 8) * totalMult)),
    defense: Math.max(8, Math.round(((defBase * 1.55 * lv) / 50 + 6) * totalMult)),
    speed: Math.max(10, Math.round(((base[5] * 1.6 * lv) / 50 + 8) * totalMult)),
  };
}

function getClearedHighestTier(clearedIds: string[]): number {
  const clearedSet = new Set(clearedIds);
  let highest = 0;
  for (let tier = 1; tier <= 5; tier += 1) {
    const tierChallenges = ELITE_CHALLENGES.filter((c) => c.tier === tier);
    if (tierChallenges.length > 0 && tierChallenges.every((c) => clearedSet.has(c.id))) {
      highest = tier;
    } else {
      break;
    }
  }
  return highest;
}

export function isEliteUnlocked(state: GameState): boolean {
  return state.clearedRegions.includes('kalos');
}

export function getEliteBonuses(state: GameState): {
  tier: number;
  statMult: number;
  coinMult: number;
  shinyMult: number;
} {
  const tier = Math.min(5, Math.max(0, state.elite?.highestTierCleared ?? 0));
  return {
    tier,
    statMult: 1 + tier * 0.08,
    coinMult: 1 + tier * 0.2,
    shinyMult: 1 + tier * 0.15,
  };
}

export function startEliteChallenge(state: GameState, challengeId: string): GameState {
  if (!isEliteUnlocked(state)) return state;
  const challenge = ELITE_CHALLENGE_MAP[challengeId];
  if (!challenge) return state;

  const highestTier = state.elite?.highestTierCleared ?? 0;
  if (challenge.tier > highestTier + 1) return state;

  const byId = new Map(state.collection.map((p) => [p.uid, p]));
  const party = state.partyUids
    .map((uid) => byId.get(uid))
    .filter((p): p is OwnedPokemon => Boolean(p))
    .slice(0, 6);
  if (party.length === 0) return state;

  const hpMult = 1.55 + challenge.tier * 0.15;
  const tag = `精英${challenge.tier}阶·${challenge.title}`;
  const enemyQueue: EnemyUnit[] = challenge.team.map((member) => {
    const st = computeUnitStats(member.speciesId, member.level, {
      megaId: member.megaId,
      shiny: member.shiny,
    });
    const maxHp = Math.max(20, Math.round(st.maxHp * hpMult));
    return {
      speciesId: member.speciesId,
      name: st.name,
      types: st.types,
      level: member.level,
      hp: maxHp,
      maxHp,
      attack: st.attack,
      defense: st.defense,
      speed: st.speed,
      shiny: Boolean(member.shiny),
      megaId: member.megaId ?? null,
      isLegendary: st.sp.isLegendary,
      isMythical: st.sp.isMythical,
      catchRate: st.sp.catchRate,
      tag,
    };
  });

  const eliteStatMult = getEliteBonuses(state).statMult;
  const partyMaxHp = party.map(
    (p) =>
      computeUnitStats(p.speciesId, p.level, {
        megaId: p.megaId,
        shiny: p.shiny,
        stars: p.stars,
        supremeRank: p.supremeRank,
        extraMult: eliteStatMult,
      }).maxHp
  );

  const battle: ActiveBattle = {
    id: nextEliteUid('ebtl'),
    kind: 'elite',
    title: `精英${challenge.tier}阶 · ${challenge.title}`,
    eliteChallengeId: challengeId,
    enemyQueue,
    enemyIndex: 0,
    partyHp: [...partyMaxHp],
    partyMaxHp,
    activeSlot: 0,
    elapsedMs: 0,
    timeLimitMs: 120_000,
    nextPlayerAttackMs: 420,
    nextEnemyAttackMs: 880,
    capturePhase: null,
  };

  return {
    ...state,
    battle,
    logs: appendLog(
      state.logs,
      'gym',
      `⚔️ 发起二周目精英挑战【${challenge.title}】(Lv.${challenge.level})！`,
      Date.now()
    ),
  };
}

export function completeEliteChallenge(
  state: GameState,
  challengeId: string,
  now = Date.now()
): GameState {
  const challenge = ELITE_CHALLENGE_MAP[challengeId];
  if (!challenge) return state;

  const prevElite = state.elite ?? { clearedChallengeIds: [], highestTierCleared: 0 };
  const isFirstClear = !prevElite.clearedChallengeIds.includes(challengeId);
  const nextClearedIds = isFirstClear
    ? [...prevElite.clearedChallengeIds, challengeId]
    : prevElite.clearedChallengeIds;
  const nextHighestTier = getClearedHighestTier(nextClearedIds);
  const unlockedNewTier = nextHighestTier > prevElite.highestTierCleared;

  let nextStardust = state.stardust + challenge.rewardStardust;
  const nextBalls = { ...state.balls };
  const prevTower = state.battleTower ?? {
    bp: 0,
    bestFloor: 0,
    claimedMilestones: [],
    activeRun: null,
  };
  const prevDaycare = state.daycare ?? {
    slotUids: [],
    eggProgressBattles: 0,
    eggs: [],
    totalHatched: 0,
  };
  let nextEggs = [...prevDaycare.eggs];

  const bonusParts: string[] = [];

  if (isFirstClear && challenge.firstClearMasterBall) {
    nextBalls.master = (nextBalls.master ?? 0) + 1;
    bonusParts.push('首通大师球 ×1');
  }

  if (isFirstClear && challenge.firstClearShinyEgg) {
    if (nextEggs.length < MAX_HATCHERY_EGGS) {
      const eggSpeciesId = SHINY_EGG_SPECIES_BY_CHALLENGE[challengeId] ?? 133;
      const shinyEgg: EggItem = {
        id: nextEliteUid('segg'),
        kind: 'shiny',
        speciesId: eggSpeciesId,
        steps: 0,
        stepsRequired: 20,
        createdAt: now,
        guaranteedShiny: true,
      };
      nextEggs = [...nextEggs, shinyEgg];
      bonusParts.push(`首通✨必闪蛋(${POKEDEX[eggSpeciesId]?.name ?? '神秘'})`);
    } else {
      nextStardust += 200;
      bonusParts.push('孵化箱已满，必闪蛋折算 +200 星尘');
    }
  }

  if (unlockedNewTier) {
    bonusParts.push(
      `阶梯永久加成升至 战力+${nextHighestTier * 8}% / 金币+${nextHighestTier * 20}% / 闪光+${nextHighestTier * 15}%`
    );
  }

  const baseRewardText = `+${challenge.rewardCoins.toLocaleString()}金 · +${challenge.rewardStardust}星尘 · +${challenge.rewardSupremeGems}💠 · +${challenge.rewardBp}BP`;
  const logText = `👑 制霸二周目精英【${challenge.title}】！获得 ${baseRewardText}${
    bonusParts.length > 0 ? ` ｜ ${bonusParts.join(' · ')}` : ''
  }`;

  return {
    ...state,
    coins: state.coins + challenge.rewardCoins,
    stardust: nextStardust,
    supremeGems: state.supremeGems + challenge.rewardSupremeGems,
    balls: nextBalls,
    battleTower: {
      ...prevTower,
      bp: prevTower.bp + challenge.rewardBp,
    },
    daycare: {
      ...prevDaycare,
      eggs: nextEggs,
    },
    elite: {
      clearedChallengeIds: nextClearedIds,
      highestTierCleared: nextHighestTier,
    },
    logs: appendLog(state.logs, 'gym', logText, now),
  };
}
