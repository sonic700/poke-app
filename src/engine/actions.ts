import { ALL_WEATHERS, BALLS, BERRIES, UPGRADES, upgradeCost, WEATHER_META } from '../data/items';
import { ALL_MISSIONS, MISSION_MAP } from '../data/missions';
import { MEGA_FORMS, POKEDEX } from '../data/pokedex';
import { SPECIAL_FORMS } from '../data/specialForms';
import { GYM_MAP, REGION_MAP, ROUTE_MAP } from '../data/regions';
import type {
  AutoCatchSettings,
  BallId,
  BerryId,
  FarmLoopRaid,
  GameState,
  HeldItemId,
  OwnedPokemon,
  RegionId,
  TeamPreset,
  UpgradeId,
  WeatherType,
} from '../types/game';
import { findOptimalPartyForTarget, listAdvisorTargets } from './advisor';
import { getShinyDexBonus } from './candyFactory';
import { getDaycareHelperBonuses } from './daycare';
import {
  ensureTodayDailyProgress,
  formatMissionReward,
  getMissionProgress,
  getTodayDateKey,
} from './missions';
import { mergeIvs } from './genetics';
import {
  findLinearEvolutionFamilyTargetIndex,
  nextUid,
  pushLog,
  spawnWildBattle,
  startGymBattle,
  startLegendaryRaid,
  startShinyRaid,
  startWeatherMegaRaid,
  WEATHER_DURATION_MS,
} from './simulation';
import {
  buildCounterParty,
  computePokemonStats,
  getNextUndefeatedGym,
  getRegionBadges,
  isRegionUnlocked,
  validateBossParty,
} from './stats';

function getDaycareReservedUids(state: GameState): Set<string> {
  const out = new Set<string>(state.daycare?.slotUids ?? []);
  if (state.daycare?.dittoUid) out.add(state.daycare.dittoUid);
  for (const uid of state.daycare?.helperUids ?? []) {
    out.add(uid);
  }
  return out;
}

export function travelToRoute(state: GameState, routeId: string): GameState {
  const route = ROUTE_MAP[routeId];
  if (!route) return state;
  if (!isRegionUnlocked(state, route.regionId)) return state;
  const badges = getRegionBadges(state, route.regionId);
  if (badges < route.requiredBadges) return state;

  const next: GameState = {
    ...state,
    activeRegionId: route.regionId,
    activeRouteId: route.id,
    farmLoopGymId: null,
    farmLoopRaid: null,
    logs: pushLog(state.logs, 'system', `🗺 已前往【${REGION_MAP[route.regionId].name} · ${route.name}】开始探索抓宠！`),
  };
  next.battle = spawnWildBattle(next);
  return next;
}

export function setFarmLoopGym(state: GameState, gymId: string | null): GameState {
  if (gymId === null) {
    return {
      ...state,
      farmLoopGymId: null,
      farmLoopRaid: null,
      logs: pushLog(state.logs, 'gym', '⏹ 已停止道馆自动循环挂机'),
    };
  }

  const gym = GYM_MAP[gymId];
  if (!gym || !state.defeatedGymIds.includes(gymId)) {
    return state;
  }

  const partyCheck = validateBossParty(state);
  if (!partyCheck.ok) {
    return {
      ...state,
      logs: pushLog(state.logs, 'system', `⚠️ ${partyCheck.reason}`),
    };
  }

  const flagged: GameState = {
    ...state,
    farmLoopGymId: gymId,
    farmLoopRaid: null,
    logs: pushLog(state.logs, 'gym', `🔁 已开启【${gym.leaderName}】自动循环刷馆模式！`),
  };
  return startGymBattle(flagged, gymId);
}

export function toggleAutoBuyRaidTickets(state: GameState): GameState {
  const next = !state.autoBuyRaidTickets;
  return {
    ...state,
    autoBuyRaidTickets: next,
    logs: pushLog(
      state.logs,
      'raid',
      next ? '🎫 团战自动买券已开启（券不足自动450金补购）' : '🎫 团战自动买券已关闭'
    ),
  };
}

export function setFarmLoopRaid(
  state: GameState,
  loop: FarmLoopRaid | null,
  rng: () => number = Math.random,
  now: number = Date.now()
): GameState {
  if (loop === null) {
    return {
      ...state,
      farmLoopRaid: null,
      logs: pushLog(state.logs, 'raid', '⏹ 已停止团战自动连刷', now),
    };
  }

  const prevBattleId = state.battle?.id;
  const candidate: GameState = {
    ...state,
    farmLoopGymId: null,
    farmLoopRaid: loop,
  };
  let next: GameState = candidate;
  if (loop.kind === 'raid_legendary') {
    next = startLegendaryRaid(candidate, loop.raidId, rng, now, loop.tier ?? 0);
  } else if (loop.kind === 'raid_mega') {
    next = startWeatherMegaRaid(candidate, loop.raidId);
  } else if (loop.kind === 'raid_shiny') {
    next = startShinyRaid(candidate, loop.raidId, rng, now);
  }

  if (next.battle && next.battle.kind === loop.kind && next.battle.id !== prevBattleId) {
    return {
      ...next,
      logs: pushLog(
        next.logs,
        'raid',
        `🔁 已开启团战自动连刷模式！${loop.autoClimbTier ? '(自动升阶)' : ''}`,
        now
      ),
    };
  }

  return {
    ...next,
    farmLoopGymId: state.farmLoopGymId ?? null,
    farmLoopRaid: state.farmLoopRaid ?? null,
  };
}

export function reorderPartyMember(
  state: GameState,
  fromIndex: number,
  toIndex: number
): GameState {
  if (
    !Number.isInteger(fromIndex) ||
    !Number.isInteger(toIndex) ||
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= state.partyUids.length ||
    toIndex >= state.partyUids.length
  ) {
    return state;
  }

  const nextPartyUids = [...state.partyUids];
  const tmpUid = nextPartyUids[fromIndex];
  nextPartyUids[fromIndex] = nextPartyUids[toIndex];
  nextPartyUids[toIndex] = tmpUid;

  let nextBattle = state.battle;
  if (nextBattle) {
    const nextPartyHp = [...nextBattle.partyHp];
    const nextPartyMaxHp = [...nextBattle.partyMaxHp];
    if (fromIndex < nextPartyHp.length && toIndex < nextPartyHp.length) {
      const tmpHp = nextPartyHp[fromIndex];
      nextPartyHp[fromIndex] = nextPartyHp[toIndex];
      nextPartyHp[toIndex] = tmpHp;
    }
    if (fromIndex < nextPartyMaxHp.length && toIndex < nextPartyMaxHp.length) {
      const tmpMax = nextPartyMaxHp[fromIndex];
      nextPartyMaxHp[fromIndex] = nextPartyMaxHp[toIndex];
      nextPartyMaxHp[toIndex] = tmpMax;
    }
    let nextActiveSlot = nextBattle.activeSlot;
    if (nextActiveSlot === fromIndex) nextActiveSlot = toIndex;
    else if (nextActiveSlot === toIndex) nextActiveSlot = fromIndex;
    nextBattle = {
      ...nextBattle,
      partyHp: nextPartyHp,
      partyMaxHp: nextPartyMaxHp,
      activeSlot: nextActiveSlot,
    };
  }

  return {
    ...state,
    partyUids: nextPartyUids,
    battle: nextBattle,
    logs: pushLog(state.logs, 'system', '🔀 已调整队伍出战顺序'),
  };
}

export function movePartyMemberToLead(state: GameState, uid: string): GameState {
  const idx = state.partyUids.indexOf(uid);
  if (idx <= 0) return state;

  const nextPartyUids = [
    state.partyUids[idx],
    ...state.partyUids.slice(0, idx),
    ...state.partyUids.slice(idx + 1),
  ];

  let nextBattle = state.battle;
  if (nextBattle) {
    const nextPartyHp =
      idx < nextBattle.partyHp.length
        ? [
            nextBattle.partyHp[idx],
            ...nextBattle.partyHp.slice(0, idx),
            ...nextBattle.partyHp.slice(idx + 1),
          ]
        : [...nextBattle.partyHp];
    const nextPartyMaxHp =
      idx < nextBattle.partyMaxHp.length
        ? [
            nextBattle.partyMaxHp[idx],
            ...nextBattle.partyMaxHp.slice(0, idx),
            ...nextBattle.partyMaxHp.slice(idx + 1),
          ]
        : [...nextBattle.partyMaxHp];
    const curSlot = nextBattle.activeSlot;
    const nextActiveSlot =
      curSlot === idx ? 0 : curSlot < idx ? curSlot + 1 : curSlot;
    nextBattle = {
      ...nextBattle,
      partyHp: nextPartyHp,
      partyMaxHp: nextPartyMaxHp,
      activeSlot: nextActiveSlot,
    };
  }

  return {
    ...state,
    partyUids: nextPartyUids,
    battle: nextBattle,
    logs: pushLog(state.logs, 'system', '🔀 已调整队伍出战顺序'),
  };
}

export function selectRegion(state: GameState, regionId: RegionId): GameState {
  if (!isRegionUnlocked(state, regionId)) return state;
  const reg = REGION_MAP[regionId];
  const firstRoute = reg.routes[0];
  return firstRoute ? travelToRoute(state, firstRoute.id) : state;
}

export function togglePartyMember(state: GameState, uid: string): GameState {
  const mon = state.collection.find((p) => p.uid === uid);
  if (!mon) return state;

  const inParty = state.partyUids.includes(uid);
  if (inParty) {
    if (state.partyUids.length <= 1) return state; // Always keep at least 1 active!
    return {
      ...state,
      partyUids: state.partyUids.filter((id) => id !== uid),
      pinnedPartyUids: (state.pinnedPartyUids ?? []).filter((id) => id !== uid),
      buddyUid: state.buddyUid === uid ? state.partyUids.find((id) => id !== uid) ?? null : state.buddyUid,
    };
  }

  if (getDaycareReservedUids(state).has(uid)) {
    const name = POKEDEX[mon.speciesId]?.name ?? `#${mon.speciesId}`;
    return {
      ...state,
      logs: pushLog(state.logs, 'system', `🥚 【${name}】正在培育屋寄养/值班中，请先从培育屋接回再上阵！`),
    };
  }

  const byUid = new Map(state.collection.map((p) => [p.uid, p]));
  const pinned = state.pinnedPartyUids ?? [];
  const isLegMon = (m: { speciesId: number } | undefined) =>
    Boolean(m && (POKEDEX[m.speciesId]?.isLegendary || POKEDEX[m.speciesId]?.isMythical));

  let nextParty = [...state.partyUids];
  let nextLogs = state.logs;

  // Global Poke'Catch rule: Max 1 Mega Evolution in active team of 6!
  if (mon.megaId) {
    const existingMega = nextParty.find((pid) => Boolean(byUid.get(pid)?.megaId));
    if (existingMega) {
      if (pinned.includes(existingMega)) {
        return {
          ...state,
          logs: pushLog(
            state.logs,
            'system',
            '⚠️ 队伍中已锁定 1 只 Mega 宝可梦，请先解锁再更换！'
          ),
        };
      }
      nextParty = nextParty.filter((id) => id !== existingMega);
      nextLogs = pushLog(nextLogs, 'system', '💎 队伍最多携带 1 只 Mega 宝可梦，原 Mega 已自动移回宝可梦箱。');
    }
  }

  // Global Poke'Catch rule: Max 1 Legendary/Mythical in active team of 6!
  if (isLegMon(mon)) {
    const existingLeg = nextParty.find((pid) => isLegMon(byUid.get(pid)));
    if (existingLeg) {
      if (pinned.includes(existingLeg)) {
        return {
          ...state,
          logs: pushLog(
            state.logs,
            'system',
            '⚠️ 队伍中已锁定 1 只传说/幻兽，请先解锁再更换！'
          ),
        };
      }
      nextParty = nextParty.filter((id) => id !== existingLeg);
      nextLogs = pushLog(nextLogs, 'system', '👑 队伍最多携带 1 只传说/幻兽，原传说已自动移回宝可梦箱。');
    }
  }

  if (nextParty.length >= 6) {
    let replaceIdx = -1;
    for (let i = nextParty.length - 1; i >= 0; i -= 1) {
      if (!pinned.includes(nextParty[i])) {
        replaceIdx = i;
        break;
      }
    }
    if (replaceIdx < 0) {
      return {
        ...state,
        logs: pushLog(state.logs, 'system', '⚠️ 出战队伍 6 个位置已全部锁定，请先解锁一个出战位！'),
      };
    }
    nextParty[replaceIdx] = uid;
  } else {
    nextParty.push(uid);
  }
  const nextBuddyUid =
    state.buddyUid && nextParty.includes(state.buddyUid) ? state.buddyUid : nextParty[0] ?? null;
  return { ...state, partyUids: nextParty, buddyUid: nextBuddyUid, logs: nextLogs };
}

export function togglePartyPin(state: GameState, uid: string): GameState {
  const mon = state.collection.find((p) => p.uid === uid);
  if (!mon) return state;
  const name = POKEDEX[mon.speciesId]?.name ?? `#${mon.speciesId}`;

  if (getDaycareReservedUids(state).has(uid)) {
    return {
      ...state,
      logs: pushLog(state.logs, 'system', `🥚 【${name}】正在培育屋寄养/值班中，请先接回再锁定出战位！`),
    };
  }

  const pinned = state.pinnedPartyUids ?? [];
  if (pinned.includes(uid)) {
    return {
      ...state,
      pinnedPartyUids: pinned.filter((id) => id !== uid),
      logs: pushLog(state.logs, 'system', `已取消【${name}】的出战位锁定。`),
    };
  }

  let nextParty = [...state.partyUids];
  if (!nextParty.includes(uid)) {
    const byUid = new Map(state.collection.map((p) => [p.uid, p]));
    const isLegMon = (m: { speciesId: number } | undefined) =>
      Boolean(m && (POKEDEX[m.speciesId]?.isLegendary || POKEDEX[m.speciesId]?.isMythical));

    // 1-Mega limit check
    if (mon.megaId) {
      const existingMegaUid = nextParty.find((pid) => Boolean(byUid.get(pid)?.megaId));
      if (existingMegaUid) {
        if (pinned.includes(existingMegaUid)) {
          return {
            ...state,
            logs: pushLog(
              state.logs,
              'system',
              '⚠️ 出战队伍已锁定另一只 Mega 宝可梦，请先解锁它或卸下进化石！'
            ),
          };
        }
        nextParty = nextParty.filter((id) => id !== existingMegaUid);
      }
    }

    // 1-Legendary limit check
    if (isLegMon(mon)) {
      const existingLegUid = nextParty.find((pid) => isLegMon(byUid.get(pid)));
      if (existingLegUid) {
        if (pinned.includes(existingLegUid)) {
          return {
            ...state,
            logs: pushLog(
              state.logs,
              'system',
              '⚠️ 出战队伍已锁定另一只传说/幻兽，请先解锁它再更换！'
            ),
          };
        }
        nextParty = nextParty.filter((id) => id !== existingLegUid);
      }
    }

    if (nextParty.length >= 6) {
      let replaceIdx = -1;
      for (let i = nextParty.length - 1; i >= 0; i -= 1) {
        if (!pinned.includes(nextParty[i])) {
          replaceIdx = i;
          break;
        }
      }
      if (replaceIdx < 0) {
        return {
          ...state,
          logs: pushLog(state.logs, 'system', '⚠️ 出战队伍 6 个位置已全部锁定，请先解锁一个出战位！'),
        };
      }
      nextParty[replaceIdx] = uid;
    } else {
      nextParty.push(uid);
    }
  }

  const nextBuddyUid =
    state.buddyUid && nextParty.includes(state.buddyUid) ? state.buddyUid : nextParty[0] ?? null;
  return {
    ...state,
    partyUids: nextParty,
    pinnedPartyUids: [...pinned, uid],
    buddyUid: nextBuddyUid,
    logs: pushLog(
      state.logs,
      'system',
      `📌 已锁定【${name}】在出战队伍！自动配队与战术助手将始终保留它出战。`
    ),
  };
}

export function setBuddyPokemon(state: GameState, uid: string): GameState {
  if (!state.partyUids.includes(uid)) return state;
  const mon = state.collection.find((p) => p.uid === uid);
  if (!mon) return state;
  return {
    ...state,
    buddyUid: uid,
    logs: pushLog(state.logs, 'system', `⭐ 已将【${POKEDEX[mon.speciesId]?.name}】设为搭档（战斗经验 +30%）！`),
  };
}

export function equipMegaStone(state: GameState, uid: string, megaId: string | null): GameState {
  const mon = state.collection.find((p) => p.uid === uid);
  if (!mon) return state;
  // Independent Legendary Mega / Primal instances cannot be reverted or morphed via stones
  if (mon.megaId && MEGA_FORMS[mon.megaId]?.isLegendaryMega) return state;
  if (megaId !== null) {
    const mega = MEGA_FORMS[megaId];
    if (!mega || mega.baseSpeciesId !== mon.speciesId) return state;
    if (mega.isLegendaryMega) return state;
    if (!state.ownedMegaStones.includes(megaId)) return state;
  }

  // If equipping Mega on a party member, block if party already holds an independent Legendary Mega;
  // otherwise auto-unequip non-legendary stone Mega from any other party member to honor 1-Mega limit!
  const inParty = state.partyUids.includes(uid);
  if (megaId && inParty) {
    const existingLegMega = state.collection.find(
      (p) =>
        p.uid !== uid &&
        state.partyUids.includes(p.uid) &&
        Boolean(p.megaId && MEGA_FORMS[p.megaId]?.isLegendaryMega)
    );
    if (existingLegMega) {
      const legName = MEGA_FORMS[existingLegMega.megaId!]?.name ?? POKEDEX[existingLegMega.speciesId]?.name ?? '传说Mega';
      return {
        ...state,
        logs: pushLog(
          state.logs,
          'system',
          `⚠️ 队伍中已有独立传说 Mega【${legName}】，请先将其移回箱子再激活其他 Mega！`
        ),
      };
    }
  }
  const nextCollection = state.collection.map((p) => {
    if (p.uid === uid) return { ...p, megaId };
    if (megaId && inParty && state.partyUids.includes(p.uid) && p.megaId) {
      return { ...p, megaId: null };
    }
    return p;
  });

  const label = megaId ? `💎 【${MEGA_FORMS[megaId].name}】超级进化形态已激活！` : `已卸下超级进化石。`;
  let nextBattle = state.battle;
  if (inParty && state.battle) {
    const updatedByUid = new Map(nextCollection.map((p) => [p.uid, p]));
    const eliteTier = state.elite?.highestTierCleared ?? 0;
    const shinyDexMult = getShinyDexBonus(state).statMult;
    const nextPartyMaxHp = state.partyUids.map((pid, idx) => {
      const m = updatedByUid.get(pid);
      return m
        ? computePokemonStats(m, eliteTier, shinyDexMult).maxHp
        : (state.battle!.partyMaxHp[idx] ?? 100);
    });
    const nextPartyHp = state.battle.partyHp.map((hp, idx) => {
      const oldMax = state.battle!.partyMaxHp[idx] ?? nextPartyMaxHp[idx];
      const newMax = nextPartyMaxHp[idx];
      if (hp <= 0) return 0;
      if (newMax !== oldMax) {
        return Math.min(newMax, Math.max(1, Math.round((hp / Math.max(1, oldMax)) * newMax)));
      }
      return Math.min(newMax, hp);
    });
    nextBattle = {
      ...state.battle,
      partyMaxHp: nextPartyMaxHp,
      partyHp: nextPartyHp,
    };
  }
  return {
    ...state,
    collection: nextCollection,
    battle: nextBattle,
    logs: pushLog(state.logs, 'evolve', label),
  };
}

export function switchPokemonForm(
  state: GameState,
  uid: string,
  formId: string | null
): GameState {
  const mon = state.collection.find((p) => p.uid === uid);
  if (!mon) return state;
  const sp = POKEDEX[mon.speciesId];
  if (!sp) return state;

  if (formId !== null) {
    const form = SPECIAL_FORMS[formId];
    if (!form || form.baseSpeciesId !== mon.speciesId) return state;
  }

  const nextCollection = state.collection.map((p) =>
    p.uid === uid ? { ...p, formId } : p
  );
  const label = formId
    ? `🌀 【${sp.name}】已切换为【${SPECIAL_FORMS[formId].name}】（不占 Mega 位）！`
    : `🌀 【${sp.name}】已恢复至通常形态。`;
  return {
    ...state,
    collection: nextCollection,
    logs: pushLog(state.logs, 'evolve', label),
  };
}

export const SUPREME_RANK_COSTS = [1, 2, 3, 4, 5] as const;
export const SUPREME_MIN_LEVEL = 100;

export function upgradeSupremeRank(state: GameState, uid: string): GameState {
  const mon = state.collection.find((p) => p.uid === uid);
  if (!mon) return state;
  const currentRank = mon.supremeRank ?? 0;
  if (mon.level < SUPREME_MIN_LEVEL || currentRank >= 5) return state;
  const cost = SUPREME_RANK_COSTS[currentRank];
  if (state.supremeGems < cost) return state;

  const nextRank = currentRank + 1;
  const nextCollection = state.collection.map((p) =>
    p.uid === uid
      ? { ...p, supremeRank: nextRank, gemRank: Math.max(p.gemRank ?? 0, nextRank) }
      : p
  );
  const inParty = state.partyUids.includes(uid);
  let nextBattle = state.battle;
  if (inParty && state.battle) {
    const updatedByUid = new Map(nextCollection.map((p) => [p.uid, p]));
    const eliteTier = state.elite?.highestTierCleared ?? 0;
    const shinyDexMult = getShinyDexBonus(state).statMult;
    const nextPartyMaxHp = state.partyUids.map((pid, idx) => {
      const m = updatedByUid.get(pid);
      return m
        ? computePokemonStats(m, eliteTier, shinyDexMult).maxHp
        : (state.battle!.partyMaxHp[idx] ?? 100);
    });
    const nextPartyHp = state.battle.partyHp.map((hp, idx) => {
      const oldMax = state.battle!.partyMaxHp[idx] ?? nextPartyMaxHp[idx];
      const newMax = nextPartyMaxHp[idx];
      if (hp <= 0) return 0;
      if (newMax !== oldMax) {
        return Math.min(newMax, Math.max(1, Math.round((hp / Math.max(1, oldMax)) * newMax)));
      }
      return Math.min(newMax, hp);
    });
    nextBattle = {
      ...state.battle,
      partyMaxHp: nextPartyMaxHp,
      partyHp: nextPartyHp,
    };
  }

  const name = POKEDEX[mon.speciesId]?.name ?? `#${mon.speciesId}`;
  const roman = ['I', 'II', 'III', 'IV', 'V'][nextRank - 1];
  return {
    ...state,
    supremeGems: state.supremeGems - cost,
    collection: nextCollection,
    battle: nextBattle,
    logs: pushLog(
      state.logs,
      'raid',
      `💎 宝石升阶！【${name}】升至 Rank ${roman}（全属性 ×${Math.pow(1.15, nextRank).toFixed(2)}）！`
    ),
  };
}

export const GEM_RANK_SHARD_COSTS = [20, 45, 80, 130, 200] as const;
export const GEM_RANK_GEM_COSTS = [1, 2, 3, 4, 5] as const;

export interface GemRankCostInfo {
  currency: 'gemShards' | 'legendaryGems' | 'supremeGems';
  label: string;
  icon: string;
  amount: number;
  owned: number;
}

export function getGemRankUpgradeCost(
  state: GameState,
  mon: OwnedPokemon
): GemRankCostInfo | null {
  const curRank = mon.gemRank ?? 0;
  if (curRank >= 5) return null;
  const sp = POKEDEX[mon.speciesId];
  if (mon.speciesId === 493 || ((sp?.isLegendary || sp?.isMythical) && mon.megaId)) {
    return {
      currency: 'supremeGems',
      label: '至尊宝石',
      icon: '💠',
      amount: GEM_RANK_GEM_COSTS[curRank],
      owned: state.supremeGems ?? 0,
    };
  }
  if (sp?.isLegendary || sp?.isMythical) {
    return {
      currency: 'legendaryGems',
      label: '传说宝石',
      icon: '💎',
      amount: GEM_RANK_GEM_COSTS[curRank],
      owned: state.underground?.legendaryGems ?? 0,
    };
  }
  return {
    currency: 'gemShards',
    label: '宝石碎片',
    icon: '✨',
    amount: GEM_RANK_SHARD_COSTS[curRank],
    owned: state.underground?.gemShards ?? 0,
  };
}

export function upgradeGemRank(state: GameState, uid: string): GameState {
  const mon = state.collection.find((p) => p.uid === uid);
  if (!mon) return state;
  const cost = getGemRankUpgradeCost(state, mon);
  if (!cost || cost.owned < cost.amount) return state;

  const nextRank = (mon.gemRank ?? 0) + 1;
  const nextCollection = state.collection.map((p) =>
    p.uid === uid ? { ...p, gemRank: nextRank } : p
  );
  const inParty = state.partyUids.includes(uid);
  let nextBattle = state.battle;
  if (inParty && state.battle) {
    const updatedByUid = new Map(nextCollection.map((p) => [p.uid, p]));
    const eliteTier = state.elite?.highestTierCleared ?? 0;
    const shinyDexMult = getShinyDexBonus(state).statMult;
    const nextPartyMaxHp = state.partyUids.map((pid, idx) => {
      const m = updatedByUid.get(pid);
      return m
        ? computePokemonStats(m, eliteTier, shinyDexMult).maxHp
        : (state.battle!.partyMaxHp[idx] ?? 100);
    });
    const nextPartyHp = state.battle.partyHp.map((hp, idx) => {
      const oldMax = state.battle!.partyMaxHp[idx] ?? nextPartyMaxHp[idx];
      const newMax = nextPartyMaxHp[idx];
      if (hp <= 0) return 0;
      if (newMax !== oldMax) {
        return Math.min(newMax, Math.max(1, Math.round((hp / Math.max(1, oldMax)) * newMax)));
      }
      return Math.min(newMax, hp);
    });
    nextBattle = {
      ...state.battle,
      partyMaxHp: nextPartyMaxHp,
      partyHp: nextPartyHp,
    };
  }

  const name = POKEDEX[mon.speciesId]?.name ?? `#${mon.speciesId}`;
  const roman = ['I', 'II', 'III', 'IV', 'V'][nextRank - 1];
  const nextCurrencyPatch =
    cost.currency === 'supremeGems'
      ? { supremeGems: (state.supremeGems ?? 0) - cost.amount }
      : cost.currency === 'legendaryGems'
        ? {
            underground: {
              ...state.underground,
              legendaryGems: Math.max(0, (state.underground?.legendaryGems ?? 0) - cost.amount),
            },
          }
        : {
            underground: {
              ...state.underground,
              gemShards: Math.max(0, (state.underground?.gemShards ?? 0) - cost.amount),
            },
          };

  return {
    ...state,
    ...nextCurrencyPatch,
    collection: nextCollection,
    battle: nextBattle,
    logs: pushLog(
      state.logs,
      'raid',
      `💎 【${name}】宝石升阶至 Rank ${roman}（全属性 +${nextRank * 6}%）！`
    ),
  };
}

function mergePokemonIntoPrimary(
  primary: GameState['collection'][number],
  donor: GameState['collection'][number],
  heldItems: Partial<Record<HeldItemId, number>>
): { merged: GameState['collection'][number]; overflowDust: number; heldItems: Partial<Record<HeldItemId, number>> } {
  const sumStars = primary.stars + donor.stars;
  const overflowStars = Math.max(0, sumStars - 10);
  const nextHeldItems = { ...heldItems };
  let primaryItem = primary.heldItem ?? null;
  if (donor.heldItem) {
    if (!primaryItem) {
      primaryItem = donor.heldItem;
    } else {
      nextHeldItems[donor.heldItem] = (nextHeldItems[donor.heldItem] ?? 0) + 1;
    }
  }
  return {
    merged: {
      ...primary,
      shiny: primary.shiny || donor.shiny,
      stars: Math.min(10, sumStars),
      level: Math.max(primary.level, donor.level),
      gemRank: Math.max(primary.gemRank ?? 0, donor.gemRank ?? 0),
      ivs: mergeIvs(primary.ivs, donor.ivs),
      locked: primary.locked || donor.locked,
      pokerus: Boolean(primary.pokerus || donor.pokerus),
      heldItem: primaryItem,
    },
    overflowDust: overflowStars * 8,
    heldItems: nextHeldItems,
  };
}

function remapUidAfterMerge(
  partyUids: string[],
  pinnedUids: string[] | undefined,
  buddyUid: string | null,
  removedUid: string,
  primaryUid: string
): { partyUids: string[]; pinnedPartyUids: string[]; buddyUid: string | null } {
  const nextParty: string[] = [];
  for (const id of partyUids) {
    const mapped = id === removedUid ? primaryUid : id;
    if (!nextParty.includes(mapped)) nextParty.push(mapped);
  }
  const nextPinned: string[] = [];
  for (const id of pinnedUids ?? []) {
    const mapped = id === removedUid ? primaryUid : id;
    if (nextParty.includes(mapped) && !nextPinned.includes(mapped)) nextPinned.push(mapped);
  }
  const mappedBuddy = buddyUid === removedUid ? primaryUid : buddyUid;
  const nextBuddy =
    mappedBuddy && nextParty.includes(mappedBuddy) ? mappedBuddy : nextParty[0] ?? null;
  return { partyUids: nextParty, pinnedPartyUids: nextPinned, buddyUid: nextBuddy };
}

function getLinearDescendantIds(speciesId: number): number[] {
  const out: number[] = [];
  let curId = speciesId;
  for (let depth = 1; depth <= 3; depth += 1) {
    const sp = POKEDEX[curId];
    if (!sp || sp.evolvesTo.length !== 1) break;
    const nextId = sp.evolvesTo[0].to;
    if (out.includes(nextId) || !POKEDEX[nextId]) break;
    out.push(nextId);
    curId = nextId;
  }
  return out;
}

export function consolidateDuplicatePokemon(state: GameState): GameState {
  const daycareSet = getDaycareReservedUids(state);
  const partySet = new Set(state.partyUids);
  let nextCollection = state.collection.map((m) => ({ ...m }));
  let nextHeldItems: Partial<Record<HeldItemId, number>> = { ...(state.heldItems ?? {}) };
  let nextParty = [...state.partyUids];
  let nextPinned = [...(state.pinnedPartyUids ?? [])];
  let nextBuddy = state.buddyUid;
  let mergedCount = 0;
  let gainedDust = 0;

  const rankPrimary = (a: (typeof nextCollection)[number], b: (typeof nextCollection)[number]) => {
    const aParty = partySet.has(a.uid) ? 1 : 0;
    const bParty = partySet.has(b.uid) ? 1 : 0;
    if (aParty !== bParty) return bParty - aParty;
    const aShiny = a.shiny ? 1 : 0;
    const bShiny = b.shiny ? 1 : 0;
    if (aShiny !== bShiny) return bShiny - aShiny;
    if (a.level !== b.level) return b.level - a.level;
    return b.stars - a.stars;
  };

  // Pass 1: exact same-species duplicates (keep distinct Mega forms separate — e.g. X, Y, and base!)
  const bySpecies = new Map<number, typeof nextCollection>();
  for (const mon of nextCollection) {
    if (daycareSet.has(mon.uid)) continue;
    const arr = bySpecies.get(mon.speciesId) ?? [];
    arr.push(mon);
    bySpecies.set(mon.speciesId, arr);
  }

  const removeUids = new Set<string>();
  const updatedByUid = new Map<string, (typeof nextCollection)[number]>();

  for (const group of bySpecies.values()) {
    if (group.length <= 1) continue;
    const megaById = new Map<string, typeof nextCollection>();
    const normalGroup: typeof nextCollection = [];
    for (const m of group) {
      if (m.megaId) {
        const list = megaById.get(m.megaId) ?? [];
        list.push(m);
        megaById.set(m.megaId, list);
      } else {
        normalGroup.push(m);
      }
    }

    for (const sameMegaList of megaById.values()) {
      if (sameMegaList.length <= 1) continue;
      const sorted = sameMegaList.sort(rankPrimary);
      let primaryMega = sorted[0];
      for (let i = 1; i < sorted.length; i += 1) {
        const donor = sorted[i];
        const res = mergePokemonIntoPrimary(primaryMega, donor, nextHeldItems);
        primaryMega = res.merged;
        nextHeldItems = res.heldItems;
        gainedDust += res.overflowDust;
        mergedCount += 1;
        removeUids.add(donor.uid);
        const rm = remapUidAfterMerge(nextParty, nextPinned, nextBuddy, donor.uid, primaryMega.uid);
        nextParty = rm.partyUids;
        nextPinned = rm.pinnedPartyUids;
        nextBuddy = rm.buddyUid;
      }
      updatedByUid.set(primaryMega.uid, primaryMega);
    }

    normalGroup.sort(rankPrimary);
    if (normalGroup.length > 1) {
      let primaryNorm = normalGroup[0];
      for (let i = 1; i < normalGroup.length; i += 1) {
        const donor = normalGroup[i];
        const res = mergePokemonIntoPrimary(primaryNorm, donor, nextHeldItems);
        primaryNorm = res.merged;
        nextHeldItems = res.heldItems;
        gainedDust += res.overflowDust;
        mergedCount += 1;
        removeUids.add(donor.uid);
        const rm = remapUidAfterMerge(nextParty, nextPinned, nextBuddy, donor.uid, primaryNorm.uid);
        nextParty = rm.partyUids;
        nextPinned = rm.pinnedPartyUids;
        nextBuddy = rm.buddyUid;
      }
      updatedByUid.set(primaryNorm.uid, primaryNorm);
    }
  }

  nextCollection = nextCollection
    .filter((m) => !removeUids.has(m.uid))
    .map((m) => updatedByUid.get(m.uid) ?? m);

  // Pass 2: unlocked, non-Mega, non-daycare linear pre-evos whose evolved form is already owned
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < nextCollection.length; i += 1) {
      const donor = nextCollection[i];
      if (daycareSet.has(donor.uid) || donor.locked || donor.megaId) continue;
      const descIds = getLinearDescendantIds(donor.speciesId);
      if (descIds.length === 0) continue;
      const targetIdx = findLinearEvolutionFamilyTargetIndex(
        nextCollection.filter((m) => m.uid !== donor.uid),
        donor.speciesId,
        nextParty
      );
      if (targetIdx < 0) continue;
      const targetCandidates = nextCollection.filter(
        (m) => m.uid !== donor.uid && descIds.includes(m.speciesId)
      );
      if (targetCandidates.length === 0) continue;
      targetCandidates.sort((a, b) => {
        const dA = descIds.indexOf(a.speciesId);
        const dB = descIds.indexOf(b.speciesId);
        if (dA !== dB) return dB - dA;
        return rankPrimary(a, b);
      });
      const primary = targetCandidates[0];
      if (daycareSet.has(primary.uid)) continue;
      const res = mergePokemonIntoPrimary(primary, donor, nextHeldItems);
      nextHeldItems = res.heldItems;
      gainedDust += res.overflowDust;
      mergedCount += 1;
      nextCollection = nextCollection
        .filter((m) => m.uid !== donor.uid)
        .map((m) => (m.uid === primary.uid ? res.merged : m));
      const rm = remapUidAfterMerge(nextParty, nextPinned, nextBuddy, donor.uid, primary.uid);
      nextParty = rm.partyUids;
      nextPinned = rm.pinnedPartyUids;
      nextBuddy = rm.buddyUid;
      changed = true;
      break;
    }
  }

  // Pass 3: unlocked, non-Mega, non-daycare, non-party pre-evos whose ENTIRE branched family
  // terminal descendants are already registered in Pokédex and at least one descendant is owned.
  changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < nextCollection.length; i += 1) {
      const donor = nextCollection[i];
      if (
        daycareSet.has(donor.uid) ||
        donor.locked ||
        donor.megaId ||
        nextParty.includes(donor.uid)
      ) {
        continue;
      }
      const sp = POKEDEX[donor.speciesId];
      if (!sp || !sp.evolvesTo || sp.evolvesTo.length <= 1) continue;
      const terminalIds = getTerminalDescendantIds(donor.speciesId);
      if (terminalIds.length === 0) continue;
      const allTerminalsCaught = terminalIds.every((id) => Boolean(state.pokedex[id]?.caught));
      if (!allTerminalsCaught) continue;

      const descIds = getAllReachableDescendantIds(donor.speciesId);
      const targetCandidates = nextCollection.filter(
        (m) =>
          m.uid !== donor.uid &&
          !m.megaId &&
          !daycareSet.has(m.uid) &&
          descIds.includes(m.speciesId)
      );
      if (targetCandidates.length === 0) continue;
      targetCandidates.sort((a, b) => rankPrimary(a, b));
      const primary = targetCandidates[0];
      const res = mergePokemonIntoPrimary(primary, donor, nextHeldItems);
      nextHeldItems = res.heldItems;
      gainedDust += res.overflowDust;
      mergedCount += 1;
      nextCollection = nextCollection
        .filter((m) => m.uid !== donor.uid)
        .map((m) => (m.uid === primary.uid ? res.merged : m));
      const rm = remapUidAfterMerge(nextParty, nextPinned, nextBuddy, donor.uid, primary.uid);
      nextParty = rm.partyUids;
      nextPinned = rm.pinnedPartyUids;
      nextBuddy = rm.buddyUid;
      changed = true;
      break;
    }
  }

  if (mergedCount === 0) return state;
  return {
    ...state,
    stardust: state.stardust + gainedDust,
    collection: nextCollection,
    partyUids: nextParty,
    pinnedPartyUids: nextPinned,
    buddyUid: nextBuddy,
    heldItems: nextHeldItems,
    logs: pushLog(
      state.logs,
      'evolve',
      `🧹 已合并整理 ${mergedCount} 只重复/低阶重复宝可梦（保留闪光与最高等级${gainedDust > 0 ? `，溢出转化为 ${gainedDust} 星尘` : ''}）！`
    ),
  };
}

export function getAllReachableDescendantIds(speciesId: number): number[] {
  const visited = new Set<number>([speciesId]);
  const out: number[] = [];
  const queue: Array<{ id: number; depth: number }> = [{ id: speciesId, depth: 0 }];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.depth >= 4) continue;
    const sp = POKEDEX[cur.id];
    if (!sp?.evolvesTo) continue;
    for (const evo of sp.evolvesTo) {
      if (visited.has(evo.to) || !POKEDEX[evo.to]) continue;
      visited.add(evo.to);
      out.push(evo.to);
      queue.push({ id: evo.to, depth: cur.depth + 1 });
    }
  }
  return out;
}

export function getTerminalDescendantIds(speciesId: number): number[] {
  const desc = getAllReachableDescendantIds(speciesId);
  return desc.filter((id) => (POKEDEX[id]?.evolvesTo?.length ?? 0) === 0);
}

/**
 * Returns UIDs that genuinely deserve a "可进化" prompt badge:
 * - Excludes locked mons and Daycare-reserved mons.
 * - Branched lines only prompt if at least one ready branch is NOT yet in Pokédex.
 * - Linear lines prompt if a reachable descendant isn't registered yet, OR a terminal
 *   descendant isn't owned in the collection yet, OR the mon is in the active party.
 */
export function getActionableEvolutionUids(state: GameState): Set<string> {
  const out = new Set<string>();
  const daycareSet = getDaycareReservedUids(state);
  const partySet = new Set(state.partyUids);
  const ownedSpecies = new Set(state.collection.map((p) => p.speciesId));

  for (const mon of state.collection) {
    if (mon.locked || daycareSet.has(mon.uid)) continue;
    const sp = POKEDEX[mon.speciesId];
    if (!sp?.evolvesTo || sp.evolvesTo.length === 0) continue;
    const readyEvos = sp.evolvesTo.filter((e) => mon.level >= e.level);
    if (readyEvos.length === 0) continue;

    if (sp.evolvesTo.length > 1) {
      // Branched evolution: only prompt when at least one ready branch is missing from Pokédex
      if (readyEvos.some((e) => !state.pokedex[e.to]?.caught)) {
        out.add(mon.uid);
      }
      continue;
    }

    // Linear evolution
    const reachable = getAllReachableDescendantIds(mon.speciesId);
    const terminals = getTerminalDescendantIds(mon.speciesId);
    const hasUncaughtDescendant = reachable.some((id) => !state.pokedex[id]?.caught);
    const hasUnownedTerminal = terminals.some((id) => !ownedSpecies.has(id));
    if (hasUncaughtDescendant || hasUnownedTerminal || partySet.has(mon.uid)) {
      out.add(mon.uid);
    }
  }
  return out;
}

export function countConsolidatableDuplicates(state: GameState): number {
  const after = consolidateDuplicatePokemon(state);
  return Math.max(0, state.collection.length - after.collection.length);
}

export function manualEvolvePokemon(state: GameState, uid: string, targetSpeciesId?: number): GameState {
  const mon = state.collection.find((p) => p.uid === uid);
  if (!mon) return state;
  const sp = POKEDEX[mon.speciesId];
  const evo = targetSpeciesId
    ? sp?.evolvesTo.find((e) => e.to === targetSpeciesId && mon.level >= e.level)
    : sp?.evolvesTo.find((e) => mon.level >= e.level);
  if (!evo || !POKEDEX[evo.to]) return state;

  const newSp = POKEDEX[evo.to];
  const prevDex = state.pokedex[evo.to];
  const nextPokedex = {
    ...state.pokedex,
    [evo.to]: {
      seen: true,
      caught: true,
      shinyCaught: Boolean(prevDex?.shinyCaught || mon.shiny),
      count: (prevDex?.count ?? 0) + 1,
    },
  };

  const daycareSet = getDaycareReservedUids(state);
  const existingTarget = !mon.megaId
    ? state.collection.find(
        (p) => p.uid !== uid && p.speciesId === evo.to && !p.megaId && !daycareSet.has(p.uid)
      )
    : undefined;
  if (existingTarget) {
    const res = mergePokemonIntoPrimary(existingTarget, { ...mon, speciesId: evo.to }, state.heldItems ?? {});
    const rm = remapUidAfterMerge(
      state.partyUids,
      state.pinnedPartyUids,
      state.buddyUid,
      uid,
      existingTarget.uid
    );
    return {
      ...state,
      stardust: state.stardust + res.overflowDust,
      heldItems: res.heldItems,
      collection: state.collection
        .filter((p) => p.uid !== uid)
        .map((p) => (p.uid === existingTarget.uid ? res.merged : p)),
      partyUids: rm.partyUids,
      pinnedPartyUids: rm.pinnedPartyUids,
      buddyUid: rm.buddyUid,
      pokedex: nextPokedex,
      logs: pushLog(
        state.logs,
        'evolve',
        `🌟 【${mon.shiny ? '✨' : ''}${sp.name}】进化为【${newSp.name}】并自动融合（保留闪光与最高等级${res.overflowDust > 0 ? `，+${res.overflowDust} 星尘` : ''}）！`
      ),
    };
  }

  return {
    ...state,
    collection: state.collection.map((p) => (p.uid === uid ? { ...p, speciesId: evo.to } : p)),
    pokedex: nextPokedex,
    logs: pushLog(
      state.logs,
      'evolve',
      `🌟 【${mon.shiny ? '✨' : ''}${sp.name}】进化为【${newSp.name}】！`
    ),
  };
}

export function evolveAllReadyPokemon(state: GameState): GameState {
  let count = 0;
  let mergedCount = 0;
  let gainedDust = 0;
  const names: string[] = [];
  const nextPokedex = { ...state.pokedex };
  const daycareSet = getDaycareReservedUids(state);
  let nextHeldItems: Partial<Record<HeldItemId, number>> = { ...(state.heldItems ?? {}) };
  let nextParty = [...state.partyUids];
  let nextPinned = [...(state.pinnedPartyUids ?? [])];
  let nextBuddy = state.buddyUid;

  const evolvedList: GameState['collection'] = [];
  for (const rawMon of state.collection) {
    let speciesId = rawMon.speciesId;
    const startSpeciesId = speciesId;
    const visited = new Set<number>([speciesId]);
    while (true) {
      const sp = POKEDEX[speciesId];
      if (!sp || sp.evolvesTo.length !== 1) break;
      const evo = sp.evolvesTo[0];
      if (rawMon.level < evo.level || visited.has(evo.to) || !POKEDEX[evo.to]) break;
      visited.add(evo.to);
      speciesId = evo.to;
      const prevDex = nextPokedex[speciesId];
      nextPokedex[speciesId] = {
        seen: true,
        caught: true,
        shinyCaught: Boolean(prevDex?.shinyCaught || rawMon.shiny),
        count: (prevDex?.count ?? 0) + 1,
      };
    }
    if (speciesId === startSpeciesId) {
      evolvedList.push(rawMon);
      continue;
    }
    count += 1;
    const oldName = POKEDEX[startSpeciesId]?.name ?? `#${startSpeciesId}`;
    const newName = POKEDEX[speciesId]?.name ?? `#${speciesId}`;
    names.push(`${oldName}→${newName}`);
    evolvedList.push({ ...rawMon, speciesId });
  }

  if (count === 0) return state;

  // Deduplicate any non-Mega evolved duplicates into their strongest existing copy
  let finalCollection: GameState['collection'] = [];
  for (const mon of evolvedList) {
    if (mon.megaId || daycareSet.has(mon.uid)) {
      finalCollection.push(mon);
      continue;
    }
    const existingIdx = finalCollection.findIndex(
      (p) => p.speciesId === mon.speciesId && !p.megaId && !daycareSet.has(p.uid)
    );
    if (existingIdx >= 0) {
      const primary = finalCollection[existingIdx];
      const res = mergePokemonIntoPrimary(primary, mon, nextHeldItems);
      nextHeldItems = res.heldItems;
      gainedDust += res.overflowDust;
      mergedCount += 1;
      finalCollection[existingIdx] = res.merged;
      const rm = remapUidAfterMerge(nextParty, nextPinned, nextBuddy, mon.uid, primary.uid);
      nextParty = rm.partyUids;
      nextPinned = rm.pinnedPartyUids;
      nextBuddy = rm.buddyUid;
    } else {
      finalCollection.push(mon);
    }
  }

  return {
    ...state,
    stardust: state.stardust + gainedDust,
    heldItems: nextHeldItems,
    collection: finalCollection,
    partyUids: nextParty,
    pinnedPartyUids: nextPinned,
    buddyUid: nextBuddy,
    pokedex: nextPokedex,
    logs: pushLog(
      state.logs,
      'evolve',
      `🌟 一键进化完成：共进化 ${count} 只宝可梦（${names.slice(0, 5).join('、')}${names.length > 5 ? ' 等' : ''}）${mergedCount > 0 ? `，自动融合重复 ${mergedCount} 只` : ''}！`
    ),
  };
}

export function autoBuildPartyForNextGym(state: GameState, gymId?: string): GameState {
  const targetGym = gymId ? GYM_MAP[gymId] : getNextUndefeatedGym(state);
  if (!targetGym) return state;

  const target = listAdvisorTargets(state).find((t) => t.id === `gym:${targetGym.id}`);
  if (target) {
    const report = findOptimalPartyForTarget(state, target);
    const nextParty =
      report.optimalPartyUids.length > 0
        ? report.optimalPartyUids
        : buildCounterParty(state.collection, targetGym.team, {
            maxLegendaries: 1,
            pinnedUids: state.pinnedPartyUids ?? [],
            excludedUids: Array.from(getDaycareReservedUids(state)),
            eliteTier: state.elite?.highestTierCleared ?? 0,
            shinyDexMult: getShinyDexBonus(state).statMult,
          });
    if (nextParty.length === 0) return state;
    const sameOrder =
      state.partyUids.length === nextParty.length &&
      nextParty.every((u, i) => state.partyUids[i] === u);
    const logMsg =
      report.isAlreadyOptimal && sameOrder
        ? `🛡️ 当前小队已是针对【${targetGym.leaderName}】的最优阵容（预估胜率 ${report.optimalSim.winRatePct}%）！`
        : `🎯 已针对【${targetGym.leaderName}】自动编组最优 6 人小队（预估胜率 ${report.currentSim.winRatePct}% → ${report.optimalSim.winRatePct}%）！`;
    return {
      ...state,
      partyUids: nextParty,
      buddyUid: nextParty.includes(state.buddyUid ?? '') ? state.buddyUid : nextParty[0],
      logs: pushLog(state.logs, 'gym', logMsg),
    };
  }

  const nextParty = buildCounterParty(state.collection, targetGym.team, {
    maxLegendaries: 1,
    pinnedUids: state.pinnedPartyUids ?? [],
    excludedUids: Array.from(getDaycareReservedUids(state)),
    eliteTier: state.elite?.highestTierCleared ?? 0,
    shinyDexMult: getShinyDexBonus(state).statMult,
  });
  if (nextParty.length === 0) return state;
  return {
    ...state,
    partyUids: nextParty,
    buddyUid: nextParty.includes(state.buddyUid ?? '') ? state.buddyUid : nextParty[0],
    logs: pushLog(
      state.logs,
      'gym',
      `🎯 已针对【${targetGym.leaderName}】自动编组最强克制 6 人小队！`
    ),
  };
}

export function buyBall(state: GameState, ballId: BallId, qty: number): GameState {
  if (ballId === 'poke') return state;
  const def = BALLS[ballId];
  if (!def || qty <= 0) return state;
  if (ballId === 'master') {
    const dustCost = 220 * qty;
    if (state.stardust < dustCost) return state;
    return {
      ...state,
      stardust: state.stardust - dustCost,
      balls: { ...state.balls, master: state.balls.master + qty },
      logs: pushLog(state.logs, 'system', `🟣 消耗 ${dustCost} 星尘兑换了 大师球 ×${qty}！`),
    };
  }
  const total = def.price * qty;
  if (state.coins < total) return state;
  return {
    ...state,
    coins: state.coins - total,
    balls: { ...state.balls, [ballId]: (state.balls[ballId] ?? 0) + qty },
  };
}

export function buyBerry(state: GameState, berryId: BerryId, qty = 1): GameState {
  const def = BERRIES[berryId];
  const total = def.price * qty;
  if (state.coins < total) return state;
  return {
    ...state,
    coins: state.coins - total,
    berries: { ...state.berries, [berryId]: (state.berries[berryId] ?? 0) + qty },
  };
}

export function activateBerry(
  state: GameState,
  berryId: BerryId,
  qty = 1,
  now = Date.now()
): GameState {
  const owned = state.berries[berryId] ?? 0;
  if (owned <= 0) return state;
  const useQty = Math.min(owned, Math.max(1, Number.isFinite(qty) ? Math.floor(qty) : owned));
  const def = BERRIES[berryId];
  const chargeMult = getDaycareHelperBonuses(state).berryChargeMult;
  const perBerry = Math.max(1, Math.round(def.charges * chargeMult));
  const nextRemaining =
    state.activeBerry === berryId && state.activeBerryRemaining > 0
      ? state.activeBerryRemaining + perBerry * useQty
      : perBerry * useQty;
  const d = ensureTodayDailyProgress(state.daily, now);
  return {
    ...state,
    berries: { ...state.berries, [berryId]: owned - useQty },
    activeBerry: berryId,
    activeBerryRemaining: nextRemaining,
    daily: { ...d, berriesUsed: d.berriesUsed + useQty },
    logs: pushLog(
      state.logs,
      'system',
      `${def.icon} 使用了 ${useQty} 个【${def.name}】，当前剩余 ${nextRemaining} 场！`,
      now
    ),
  };
}

export function toggleAutoRefillBerry(state: GameState): GameState {
  const next = !state.autoRefillBerry;
  return {
    ...state,
    autoRefillBerry: next,
    logs: pushLog(
      state.logs,
      'system',
      next ? '🍇 树果自动续喂已开启（耗尽时自动消耗同款库存）' : '🍇 树果自动续喂已关闭'
    ),
  };
}

export function toggleAutoBuyBerry(state: GameState): GameState {
  const next = !state.autoBuyBerry;
  return {
    ...state,
    autoBuyBerry: next,
    autoRefillBerry: next ? true : state.autoRefillBerry,
    logs: pushLog(
      state.logs,
      'system',
      next
        ? '🛒 树果自动购吃已开启（当前树果耗尽且无库存时，自动金币买1并续吃）'
        : '🛒 树果自动购吃已关闭'
    ),
  };
}

export function toggleReducedBattleVfx(state: GameState): GameState {
  const next = !state.reducedBattleVfx;
  return {
    ...state,
    reducedBattleVfx: next,
    logs: pushLog(
      state.logs,
      'system',
      next
        ? '✨ 已切换为「精简战斗特效」（更省电，保留飘字与招式名）'
        : '✨ 已开启「完整像素技能特效」'
    ),
  };
}

/** v0.6.42 feature: 1 Guaranteed Shiny Egg per cleared Region League (prioritizes unowned shiny families). */
export function getClaimableLeagueShinyEggRegions(state: GameState): RegionId[] {
  const claimed = new Set<RegionId>(state.claimedLeagueShinyEggs ?? []);
  return state.clearedRegions.filter((rid) => Boolean(REGION_MAP[rid]) && !claimed.has(rid));
}

function getFamilyIds(speciesId: number): number[] {
  const ids = new Set<number>([speciesId]);
  const visited = new Set<number>();
  const stack = [speciesId];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    if (visited.has(cur)) continue;
    visited.add(cur);
    ids.add(cur);
    const sp = POKEDEX[cur];
    if (sp?.evolvesTo) {
      for (const e of sp.evolvesTo) {
        if (!visited.has(e.to)) stack.push(e.to);
      }
    }
  }
  return Array.from(ids);
}

export function claimLeagueShinyEgg(
  state: GameState,
  regionId: RegionId,
  rng: () => number = Math.random,
  now = Date.now()
): { state: GameState; speciesId: number; name: string; isNewShinyFamily: boolean } | null {
  const reg = REGION_MAP[regionId];
  if (!reg || !state.clearedRegions.includes(regionId)) return null;
  if ((state.claimedLeagueShinyEggs ?? []).includes(regionId)) return null;

  const evolvedTargets = new Set<number>();
  for (let id = reg.dexStart; id <= reg.dexEnd; id += 1) {
    const sp = POKEDEX[id];
    if (!sp?.evolvesTo) continue;
    for (const e of sp.evolvesTo) evolvedTargets.add(e.to);
  }

  const regionalPool: number[] = [];
  for (let id = reg.dexStart; id <= reg.dexEnd; id += 1) {
    const sp = POKEDEX[id];
    if (!sp || sp.isLegendary || sp.isMythical) continue;
    if (!evolvedTargets.has(id)) {
      regionalPool.push(id);
    }
  }
  const fallbackPool =
    regionalPool.length > 0
      ? regionalPool
      : Array.from({ length: reg.dexEnd - reg.dexStart + 1 }, (_, i) => reg.dexStart + i).filter(
          (id) => POKEDEX[id] && !POKEDEX[id].isLegendary && !POKEDEX[id].isMythical
        );
  if (fallbackPool.length === 0) return null;

  const unownedShinyPool = fallbackPool.filter((id) =>
    getFamilyIds(id).every((fid) => !state.pokedex[fid]?.shinyCaught)
  );
  const pickPool = unownedShinyPool.length > 0 ? unownedShinyPool : fallbackPool;
  const isNewShinyFamily = unownedShinyPool.length > 0;
  const speciesId = pickPool[Math.min(pickPool.length - 1, Math.floor(rng() * pickPool.length))];
  const sp = POKEDEX[speciesId];
  const name = sp?.name ?? `#${speciesId}`;

  const nextPokedex = {
    ...state.pokedex,
    [speciesId]: {
      seen: true,
      caught: true,
      shinyCaught: true,
      count: (state.pokedex[speciesId]?.count ?? 0) + 1,
    },
  };

  const newMon: OwnedPokemon = {
    uid: nextUid('lshiny'),
    speciesId,
    level: 5,
    exp: 0,
    shiny: true,
    stars: 1,
    megaId: null,
    supremeRank: 0,
    gemRank: 0,
    caughtAt: now,
    caughtRegion: regionId,
    locked: true,
  };

  const nextClaimed = [...(state.claimedLeagueShinyEggs ?? []), regionId];
  const nextState: GameState = {
    ...state,
    collection: [...state.collection, newMon],
    pokedex: nextPokedex,
    claimedLeagueShinyEggs: nextClaimed,
    logs: pushLog(
      state.logs,
      'shiny',
      `🎉 【${reg.name}联盟庆典闪光蛋】孵化出 ✨【${name}】${isNewShinyFamily ? '（全新闪光家族！）' : ''}！`,
      now
    ),
  };

  return { state: nextState, speciesId, name, isNewShinyFamily };
}

export function buyAndActivateBerry(
  state: GameState,
  berryId: BerryId,
  now = Date.now()
): GameState {
  if ((state.berries[berryId] ?? 0) > 0) {
    return activateBerry(state, berryId, 1, now);
  }
  const def = BERRIES[berryId];
  if (state.coins < def.price) return state;
  const bought = buyBerry(state, berryId, 1);
  return activateBerry(bought, berryId, 1, now);
}

const JIRACHI_WISH_EGG_POOL = [
  1, 4, 7, 25, 133, 147, 152, 155, 158, 246, 252, 255, 258, 280, 371, 374, 387, 390, 393, 443,
  447, 495, 498, 501, 650, 653, 656, 704,
];

export function canClaimJirachiWish(state: GameState, now = Date.now()): boolean {
  if (!state.collection.some((p) => p.speciesId === 385)) return false;
  return state.jirachiWishDateKey !== getTodayDateKey(now);
}

export function claimJirachiWish(
  state: GameState,
  rng: () => number = Math.random,
  now = Date.now()
): { state: GameState; rewardText: string } | null {
  if (!canClaimJirachiWish(state, now)) return null;
  const jirachis = state.collection.filter((p) => p.speciesId === 385);
  if (jirachis.length === 0) return null;
  const best = [...jirachis].sort((a, b) => {
    const rankDiff = (b.supremeRank ?? 0) - (a.supremeRank ?? 0);
    if (rankDiff !== 0) return rankDiff;
    const starDiff = b.stars - a.stars;
    if (starDiff !== 0) return starDiff;
    return b.level - a.level;
  })[0];
  const rankScale = Math.min(10, 1 + Math.floor((best.stars - 1) / 2) + (best.supremeRank ?? 0));
  const roll = Math.floor(rng() * 5);
  const dateKey = getTodayDateKey(now);

  let nextState: GameState = { ...state, jirachiWishDateKey: dateKey };
  let rewardText = '';

  if (roll === 0) {
    const coins = Math.round(25_000 * rankScale);
    nextState.coins = state.coins + coins;
    rewardText = `金币 +${coins.toLocaleString()}`;
  } else if (roll === 1) {
    const dust = Math.round(220 * rankScale);
    nextState.stardust = state.stardust + dust;
    rewardText = `星尘 +${dust.toLocaleString()}`;
  } else if (roll === 2) {
    const gems = Math.min(4, Math.max(1, Math.ceil(rankScale / 2)));
    nextState.supremeGems = state.supremeGems + gems;
    rewardText = `至尊宝石 +${gems}`;
  } else if (roll === 3) {
    const candies = Math.min(12, 2 + rankScale);
    nextState.candyFactory = {
      ...state.candyFactory,
      rareCandies: (state.candyFactory?.rareCandies ?? 0) + candies,
    };
    rewardText = `神奇糖果 +${candies}`;
  } else if ((state.daycare?.eggs?.length ?? 0) < 6) {
    const pool = JIRACHI_WISH_EGG_POOL.filter((id) => Boolean(POKEDEX[id]));
    const speciesId = pool.length > 0 ? pool[Math.floor(rng() * pool.length)] : 133;
    const eggName = POKEDEX[speciesId]?.name ?? `#${speciesId}`;
    nextState.daycare = {
      ...state.daycare,
      eggs: [
        ...(state.daycare?.eggs ?? []),
        {
          id: nextUid('egg'),
          kind: 'shiny',
          speciesId,
          steps: 0,
          stepsRequired: 60,
          createdAt: now,
          guaranteedShiny: true,
        },
      ],
    };
    rewardText = `✨ 必闪宝可梦蛋【${eggName}】×1`;
  } else {
    const dust = Math.round(300 * rankScale);
    nextState.stardust = state.stardust + dust;
    nextState.balls = { ...state.balls, master: (state.balls.master ?? 0) + 1 };
    rewardText = `蛋槽已满，改赠星尘 +${dust.toLocaleString()} · 大师球 +1`;
  }

  nextState = {
    ...nextState,
    logs: pushLog(nextState.logs, 'shiny', `🌠 【基拉祈的心愿】${rewardText}`, now),
  };
  return { state: nextState, rewardText };
}

export function buyUpgrade(state: GameState, id: UpgradeId): GameState {
  const def = UPGRADES[id];
  const curLv = state.upgrades[id] ?? 0;
  if (curLv >= def.maxLevel) return state;
  const cost = upgradeCost(id, curLv);
  if (def.currency === 'coins') {
    if (state.coins < cost) return state;
    return {
      ...state,
      coins: state.coins - cost,
      upgrades: { ...state.upgrades, [id]: curLv + 1 },
      logs: pushLog(state.logs, 'system', `${def.icon} 【${def.name}】升至 Lv.${curLv + 1}！`),
    };
  }
  if (state.stardust < cost) return state;
  return {
    ...state,
    stardust: state.stardust - cost,
    upgrades: { ...state.upgrades, [id]: curLv + 1 },
    logs: pushLog(state.logs, 'system', `${def.icon} 【${def.name}】升至 Lv.${curLv + 1}！`),
  };
}

export function buyRaidTicket(state: GameState): GameState {
  const cost = 450;
  if (state.coins < cost || state.raidTickets >= 10) return state;
  return {
    ...state,
    coins: state.coins - cost,
    raidTickets: state.raidTickets + 1,
    logs: pushLog(state.logs, 'raid', '🎫 购买了 1 张团体战入场券！'),
  };
}

export function summonRegionWeather(state: GameState, regionId: RegionId, weatherIdx?: number): GameState {
  const cost = 35;
  if (state.stardust < cost) return state;
  const cur = state.weatherByRegion[regionId];
  const nextIdx =
    weatherIdx !== undefined
      ? weatherIdx % ALL_WEATHERS.length
      : (ALL_WEATHERS.indexOf(cur) + 1) % ALL_WEATHERS.length;
  const nextW = ALL_WEATHERS[nextIdx];
  return {
    ...state,
    stardust: state.stardust - cost,
    weatherByRegion: { ...state.weatherByRegion, [regionId]: nextW },
    weatherTimerMs: 1_800_000,
    logs: pushLog(
      state.logs,
      'system',
      `${WEATHER_META[nextW].icon} 消耗 ${cost} 星尘召唤【${REGION_MAP[regionId].name} · ${WEATHER_META[nextW].name}】(30分钟)！`
    ),
  };
}

export function updateAutoCatch(state: GameState, patch: Partial<AutoCatchSettings>): GameState {
  return {
    ...state,
    autoCatch: { ...state.autoCatch, ...patch },
  };
}

export function chooseStarterPokemon(
  state: GameState,
  speciesId: 1 | 4 | 7,
  trainerName: string,
  now = Date.now()
): GameState {
  const cleanName = trainerName.trim().slice(0, 12) || '真新镇训练家';
  const sp = POKEDEX[speciesId];
  const starter = {
    uid: nextUid('mon'),
    speciesId,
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
  const pika = {
    uid: nextUid('mon'),
    speciesId: 25,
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
    ivs: [22, 24, 20, 28, 22, 30] as [number, number, number, number, number, number],
    evs: [0, 0, 0, 0, 0, 0] as [number, number, number, number, number, number],
  };
  const next: GameState = {
    ...state,
    trainerName: cleanName,
    starterChosen: true,
    collection: [starter, pika],
    partyUids: [starter.uid, pika.uid],
    buddyUid: starter.uid,
    pokedex: {
      [speciesId]: { seen: true, caught: true, shinyCaught: false, count: 1 },
      25: { seen: true, caught: true, shinyCaught: false, count: 1 },
    },
    logs: pushLog(
      state.logs,
      'system',
      `🔴 【${cleanName}】领取了初始伙伴【${sp.name}】与【皮卡丘】，踏上六大地区宝可梦大师之旅！`,
      now
    ),
  };
  next.battle = spawnWildBattle(next);
  return next;
}

export function getMissionClaimKey(missionId: string, now = Date.now()): string {
  const m = MISSION_MAP[missionId];
  if (m?.category === 'daily') return `${getTodayDateKey(now)}:${missionId}`;
  return missionId;
}

export function claimMissionReward(state: GameState, missionId: string, now = Date.now()): GameState {
  const m = MISSION_MAP[missionId];
  if (!m) return state;
  const key = getMissionClaimKey(missionId, now);
  const claimed = state.claimedMissions ?? [];
  if (claimed.includes(key)) return state;
  const prog = getMissionProgress(state, m, now);
  if (!prog.completed) return state;

  const r = m.reward;
  const nextBalls = { ...state.balls };
  if (r.balls) {
    for (const [bid, qty] of Object.entries(r.balls) as Array<[BallId, number]>) {
      nextBalls[bid] = (nextBalls[bid] ?? 0) + qty;
    }
  }
  const nextBerries = { ...state.berries };
  if (r.berries) {
    for (const [bid, qty] of Object.entries(r.berries) as Array<[BerryId, number]>) {
      nextBerries[bid] = (nextBerries[bid] ?? 0) + qty;
    }
  }

  return {
    ...state,
    coins: state.coins + (r.coins ?? 0),
    stardust: state.stardust + (r.stardust ?? 0),
    raidTickets: Math.min(20, state.raidTickets + (r.raidTickets ?? 0)),
    supremeGems: state.supremeGems + (r.supremeGems ?? 0),
    balls: nextBalls,
    berries: nextBerries,
    claimedMissions: [...claimed, key],
    logs: pushLog(
      state.logs,
      'gym',
      `🎁 领取【${m.title}】奖励：${formatMissionReward(r)}！`,
      now
    ),
  };
}

export function claimAllMissionRewards(state: GameState, now = Date.now()): GameState {
  let cur = state;
  for (const m of ALL_MISSIONS) {
    cur = claimMissionReward(cur, m.id, now);
  }
  return cur;
}

export function renameTrainer(state: GameState, rawName: string): GameState {
  const clean = rawName.trim().slice(0, 14);
  if (!clean || clean === state.trainerName) return state;
  return {
    ...state,
    trainerName: clean,
    logs: pushLog(state.logs, 'system', `🏷 训练家名称已更改为【${clean}】！`),
  };
}

export function togglePokemonLock(state: GameState, uid: string): GameState {
  const target = state.collection.find((p) => p.uid === uid);
  if (!target) return state;
  const nextLocked = !target.locked;
  const name = POKEDEX[target.speciesId]?.name ?? `#${target.speciesId}`;
  return {
    ...state,
    collection: state.collection.map((p) => (p.uid === uid ? { ...p, locked: nextLocked } : p)),
    logs: pushLog(
      state.logs,
      'system',
      nextLocked ? `🔒 已锁定【${name}】（受保护，不会被奇迹交换送出）。` : `🔓 已解锁【${name}】。`
    ),
  };
}

export function toggleShinyVisual(state: GameState, uid: string): GameState {
  const target = state.collection.find((p) => p.uid === uid);
  if (!target || !target.shiny) return state;
  const nextUseNormal = !target.useNormalVisual;
  const name =
    (target.megaId && MEGA_FORMS[target.megaId]?.name) ||
    (target.formId && SPECIAL_FORMS[target.formId]?.name) ||
    POKEDEX[target.speciesId]?.name ||
    `#${target.speciesId}`;
  return {
    ...state,
    collection: state.collection.map((p) =>
      p.uid === uid ? { ...p, useNormalVisual: nextUseNormal } : p
    ),
    logs: pushLog(
      state.logs,
      'system',
      nextUseNormal
        ? `🎨 【${name}】外观切换为通常配色（保留 ✨ 闪光全属性 +10%）！`
        : `✨ 【${name}】外观已切回闪光配色！`
    ),
  };
}

export const MAX_TEAM_PRESETS = 5;

function parsePresetSlotIndex(id: string): number {
  const m = /^preset_(\d+)$/.exec(id);
  return m ? Number(m[1]) : Number.MAX_SAFE_INTEGER;
}

export function saveTeamPreset(
  state: GameState,
  slotIndex: number,
  customName?: string,
  now = Date.now()
): GameState {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= MAX_TEAM_PRESETS) {
    return state;
  }

  const presetId = `preset_${slotIndex}`;
  const existingList = state.teamPresets ?? [];
  const existing = existingList.find((p) => p.id === presetId);
  const trimmedName = customName !== undefined ? customName.trim().slice(0, 16) : '';
  const name = trimmedName || existing?.name || `自定义队伍 ${slotIndex + 1}`;

  const byUid = new Map(state.collection.map((p) => [p.uid, p]));
  const megaByUid: Record<string, string | null> = {};
  const formByUid: Record<string, string | null> = {};
  const heldItemByUid: Record<string, HeldItemId | null> = {};

  for (const uid of state.partyUids) {
    const mon = byUid.get(uid);
    if (!mon) continue;
    megaByUid[uid] = mon.megaId ?? null;
    formByUid[uid] = mon.formId ?? null;
    heldItemByUid[uid] = mon.heldItem ?? null;
  }

  const nextPreset: TeamPreset = {
    id: presetId,
    name,
    partyUids: [...state.partyUids],
    pinnedPartyUids: (state.pinnedPartyUids ?? []).filter((id) => state.partyUids.includes(id)),
    buddyUid: state.buddyUid,
    megaByUid,
    formByUid,
    heldItemByUid,
    savedAt: now,
  };

  const nextPresets = existingList
    .filter((p) => p.id !== presetId)
    .concat(nextPreset)
    .sort((a, b) => parsePresetSlotIndex(a.id) - parsePresetSlotIndex(b.id));

  return {
    ...state,
    teamPresets: nextPresets,
    logs: pushLog(
      state.logs,
      'system',
      `📋 已将当前队伍保存至预设槽位 ${slotIndex + 1}【${name}】！`,
      now
    ),
  };
}

export function applyTeamPreset(state: GameState, slotIndex: number): GameState {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= MAX_TEAM_PRESETS) {
    return state;
  }

  const presetId = `preset_${slotIndex}`;
  const preset = (state.teamPresets ?? []).find((p) => p.id === presetId);
  if (!preset) return state;

  const daycareSet = getDaycareReservedUids(state);
  const byUid = new Map(state.collection.map((p) => [p.uid, p]));
  const isLegMon = (m: { speciesId: number } | undefined) =>
    Boolean(m && (POKEDEX[m.speciesId]?.isLegendary || POKEDEX[m.speciesId]?.isMythical));

  const seenUids = new Set<string>();
  const restoredPartyUids: string[] = [];
  let hasLegendary = false;

  for (const uid of preset.partyUids) {
    if (restoredPartyUids.length >= 6) break;
    if (seenUids.has(uid) || daycareSet.has(uid)) continue;
    const mon = byUid.get(uid);
    if (!mon) continue;
    if (isLegMon(mon)) {
      if (hasLegendary) continue;
      hasLegendary = true;
    }
    seenUids.add(uid);
    restoredPartyUids.push(uid);
  }

  if (restoredPartyUids.length === 0) {
    return {
      ...state,
      logs: pushLog(state.logs, 'system', `⚠️ 预设【${preset.name}】中的宝可梦已不在箱中或正在培育屋寄养，无法切换！`),
    };
  }

  const restoredSet = new Set(restoredPartyUids);

  // Compute target megaId per restored party member:
  // independent Legendary Megas always keep their own megaId and count toward the 1-Mega limit first.
  const targetMegaByUid = new Map<string, string | null>();
  let usedMega = false;
  for (const uid of restoredPartyUids) {
    const mon = byUid.get(uid)!;
    if (mon.megaId && MEGA_FORMS[mon.megaId]?.isLegendaryMega) {
      targetMegaByUid.set(uid, mon.megaId);
      usedMega = true;
    }
  }
  for (const uid of restoredPartyUids) {
    if (targetMegaByUid.has(uid)) continue;
    const mon = byUid.get(uid)!;
    const rawMegaId = preset.megaByUid?.[uid] ?? null;
    const mega = rawMegaId ? MEGA_FORMS[rawMegaId] : undefined;
    const validStoneMega =
      Boolean(mega) &&
      !mega!.isLegendaryMega &&
      mega!.baseSpeciesId === mon.speciesId &&
      state.ownedMegaStones.includes(rawMegaId!);
    if (validStoneMega && !usedMega) {
      targetMegaByUid.set(uid, rawMegaId);
      usedMega = true;
    } else {
      targetMegaByUid.set(uid, null);
    }
  }

  // Exact held item conservation across restored party and PC/bag
  const nextHeldItems: Partial<Record<HeldItemId, number>> = { ...(state.heldItems ?? {}) };
  const nextCollection = state.collection.map((p) => ({ ...p }));
  const idxByUid = new Map<string, number>();
  for (let i = 0; i < nextCollection.length; i += 1) {
    idxByUid.set(nextCollection[i].uid, i);
  }

  // 1. Return currently equipped held items from all restored party mons to inventory and apply mega/form
  for (const uid of restoredPartyUids) {
    const idx = idxByUid.get(uid)!;
    const mon = nextCollection[idx];
    if (mon.heldItem) {
      nextHeldItems[mon.heldItem] = (nextHeldItems[mon.heldItem] ?? 0) + 1;
      mon.heldItem = null;
    }
    mon.megaId = targetMegaByUid.get(uid) ?? null;
    const rawFormId = preset.formByUid?.[uid] ?? null;
    mon.formId =
      rawFormId && SPECIAL_FORMS[rawFormId]?.baseSpeciesId === mon.speciesId ? rawFormId : null;
  }

  // 2. Assign desired held items from inventory first, otherwise transfer from a mon outside restoredPartyUids
  for (const uid of restoredPartyUids) {
    const itemId = preset.heldItemByUid?.[uid] ?? null;
    if (!itemId) continue;
    const targetIdx = idxByUid.get(uid)!;
    if ((nextHeldItems[itemId] ?? 0) > 0) {
      nextHeldItems[itemId] = (nextHeldItems[itemId] ?? 0) - 1;
      nextCollection[targetIdx].heldItem = itemId;
    } else {
      const donor = nextCollection.find((p) => !restoredSet.has(p.uid) && p.heldItem === itemId);
      if (donor) {
        donor.heldItem = null;
        nextCollection[targetIdx].heldItem = itemId;
      }
    }
  }

  const nextPinned = (preset.pinnedPartyUids ?? []).filter((id) => restoredSet.has(id));
  const nextBuddyUid =
    preset.buddyUid && restoredSet.has(preset.buddyUid)
      ? preset.buddyUid
      : restoredPartyUids[0] ?? null;

  return {
    ...state,
    collection: nextCollection,
    heldItems: nextHeldItems,
    partyUids: restoredPartyUids,
    pinnedPartyUids: nextPinned,
    buddyUid: nextBuddyUid,
    logs: pushLog(
      state.logs,
      'system',
      `⚡ 已切换至队伍预设【${preset.name}】（${restoredPartyUids.length}只出战）！`
    ),
  };
}

export function deleteTeamPreset(state: GameState, slotIndex: number): GameState {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= MAX_TEAM_PRESETS) {
    return state;
  }

  const presetId = `preset_${slotIndex}`;
  const existingList = state.teamPresets ?? [];
  const existing = existingList.find((p) => p.id === presetId);
  if (!existing) return state;

  return {
    ...state,
    teamPresets: existingList.filter((p) => p.id !== presetId),
    logs: pushLog(
      state.logs,
      'system',
      `🗑 已删除队伍预设槽位 ${slotIndex + 1}【${existing.name}】。`
    ),
  };
}

export function summonExactWeather(
  state: GameState,
  regionId: RegionId,
  targetWeather: WeatherType
): GameState {
  const cost = 35;
  if (!isRegionUnlocked(state, regionId)) return state;
  if (state.stardust < cost) return state;
  if (state.weatherByRegion[regionId] === targetWeather) return state;
  const reg = REGION_MAP[regionId];
  const wMeta = WEATHER_META[targetWeather];
  if (!reg || !wMeta) return state;
  return {
    ...state,
    stardust: state.stardust - cost,
    weatherByRegion: { ...state.weatherByRegion, [regionId]: targetWeather },
    weatherTimerMs: WEATHER_DURATION_MS,
    logs: pushLog(
      state.logs,
      'system',
      `🌦️ 定向召唤成功！【${reg.name}】天气已切换为「${wMeta.icon}${wMeta.name}」（-35星尘）！`
    ),
  };
}

export function trackRoutePokemon(
  state: GameState,
  routeId: string,
  speciesId: number,
  requiredWeather?: WeatherType
): GameState {
  const route = ROUTE_MAP[routeId];
  if (!route) return state;
  const unlocked =
    isRegionUnlocked(state, route.regionId) &&
    getRegionBadges(state, route.regionId) >= route.requiredBadges;
  if (!unlocked) {
    return {
      ...state,
      logs: pushLog(
        state.logs,
        'system',
        `⚠️ 尚未解锁【${REGION_MAP[route.regionId]?.name ?? route.regionId} · ${route.name}】（需 ${route.requiredBadges} 枚徽章）。`
      ),
    };
  }
  let next = travelToRoute(state, routeId);
  next = setHuntingTarget(next, speciesId);
  if (requiredWeather && next.weatherByRegion[route.regionId] !== requiredWeather) {
    if (next.stardust >= 35) {
      next = summonExactWeather(next, route.regionId, requiredWeather);
    } else {
      next = {
        ...next,
        logs: pushLog(
          next.logs,
          'system',
          `🎯 已前往【${route.name}】追踪【${POKEDEX[speciesId]?.name ?? speciesId}】（需要「${WEATHER_META[requiredWeather].name}」天气，星尘满35可一键定向召唤）`
        ),
      };
    }
  }
  return next;
}

export function setHuntingTarget(state: GameState, speciesId: number | null): GameState {
  const bestChain = state.hunting?.bestChain ?? 0;
  if (speciesId === null) {
    return {
      ...state,
      hunting: { speciesId: null, chain: 0, bestChain },
      logs: pushLog(state.logs, 'system', '🎯 已清除定向狩猎目标。'),
    };
  }
  if (state.hunting?.speciesId === speciesId) return state;
  return {
    ...state,
    hunting: { speciesId, chain: 0, bestChain },
    logs: pushLog(
      state.logs,
      'system',
      `🎯 已设定定向狩猎目标【${POKEDEX[speciesId]?.name ?? `#${speciesId}`}】（连锁越高闪光率与保底 V 数越高）！`
    ),
  };
}
