import { ALL_WEATHERS, BALLS, BERRIES, UPGRADES, upgradeCost, WEATHER_META } from '../data/items';
import { ALL_MISSIONS, MISSION_MAP } from '../data/missions';
import { MEGA_FORMS, POKEDEX } from '../data/pokedex';
import { SPECIAL_FORMS } from '../data/specialForms';
import { GYM_MAP, REGION_MAP, ROUTE_MAP } from '../data/regions';
import type {
  AutoCatchSettings,
  BallId,
  BerryId,
  GameState,
  RegionId,
  UpgradeId,
} from '../types/game';
import {
  ensureTodayDailyProgress,
  formatMissionReward,
  getMissionProgress,
  getTodayDateKey,
} from './missions';
import { nextUid, pushLog, spawnWildBattle } from './simulation';
import { buildCounterParty, getNextUndefeatedGym, getRegionBadges, isRegionUnlocked } from './stats';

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
    logs: pushLog(state.logs, 'system', `🗺 已前往【${REGION_MAP[route.regionId].name} · ${route.name}】开始探索抓宠！`),
  };
  next.battle = spawnWildBattle(next);
  return next;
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

  if (state.daycare?.slotUids?.includes(uid)) {
    const name = POKEDEX[mon.speciesId]?.name ?? `#${mon.speciesId}`;
    return {
      ...state,
      logs: pushLog(state.logs, 'system', `🥚 【${name}】正在培育屋寄养中，请先从培育屋接回再上阵！`),
    };
  }

  const byUid = new Map(state.collection.map((p) => [p.uid, p]));
  const pinned = state.pinnedPartyUids ?? [];
  const isLegMon = (m: { speciesId: number } | undefined) =>
    Boolean(m && (POKEDEX[m.speciesId]?.isLegendary || POKEDEX[m.speciesId]?.isMythical));
  const monName = POKEDEX[mon.speciesId]?.name ?? `#${mon.speciesId}`;

  let nextParty = [...state.partyUids];
  let nextLogs = state.logs;

  // Global Species Clause: Max 1 Pokémon of the same speciesId per active team!
  const existingSameSpecies = nextParty.find((pid) => byUid.get(pid)?.speciesId === mon.speciesId);
  if (existingSameSpecies) {
    if (pinned.includes(existingSameSpecies)) {
      return {
        ...state,
        logs: pushLog(
          state.logs,
          'system',
          `⚠️ 队伍中已锁定同种宝可梦【${monName}】（同种宝可梦每队限带 1 只，不可同时带 Mega 与普通同种）！`
        ),
      };
    }
    nextParty = nextParty.filter((id) => id !== existingSameSpecies);
    nextLogs = pushLog(
      nextLogs,
      'system',
      `🔄 同种宝可梦每队限带 1 只，已将原【${monName}】移回宝可梦箱。`
    );
  }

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

  if (state.daycare?.slotUids?.includes(uid)) {
    return {
      ...state,
      logs: pushLog(state.logs, 'system', `🥚 【${name}】正在培育屋寄养中，请先接回再锁定出战位！`),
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

    // Species Clause check
    const sameSpUid = nextParty.find((pid) => byUid.get(pid)?.speciesId === mon.speciesId);
    if (sameSpUid) {
      if (pinned.includes(sameSpUid)) {
        return {
          ...state,
          logs: pushLog(
            state.logs,
            'system',
            `⚠️ 队伍中已锁定同种宝可梦【${name}】（同种宝可梦每队限带 1 只）！`
          ),
        };
      }
      nextParty = nextParty.filter((id) => id !== sameSpUid);
    }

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
  if (megaId !== null) {
    const mega = MEGA_FORMS[megaId];
    if (!mega || mega.baseSpeciesId !== mon.speciesId) return state;
    if (!mega.isLegendaryMega && !state.ownedMegaStones.includes(megaId)) return state;
  }

  // If equipping Mega on a party member, auto-unequip Mega from any other party member to honor 1-Mega limit!
  const inParty = state.partyUids.includes(uid);
  const nextCollection = state.collection.map((p) => {
    if (p.uid === uid) return { ...p, megaId };
    if (megaId && inParty && state.partyUids.includes(p.uid) && p.megaId) {
      return { ...p, megaId: null };
    }
    return p;
  });

  const label = megaId ? `💎 【${MEGA_FORMS[megaId].name}】超级进化形态已激活！` : `已卸下超级进化石。`;
  return {
    ...state,
    collection: nextCollection,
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

export function upgradeSupremeRank(state: GameState, uid: string): GameState {
  const mon = state.collection.find((p) => p.uid === uid);
  if (!mon || mon.supremeRank >= 5) return state;
  const sp = POKEDEX[mon.speciesId];
  if (!sp?.isLegendary && !sp?.isMythical) return state;
  const cost = mon.supremeRank + 1;
  if (state.supremeGems < cost) return state;
  return {
    ...state,
    supremeGems: state.supremeGems - cost,
    collection: state.collection.map((p) =>
      p.uid === uid ? { ...p, supremeRank: p.supremeRank + 1 } : p
    ),
    logs: pushLog(
      state.logs,
      'raid',
      `💠 消耗 ${cost} 颗至尊宝石，【${sp.name}】突破至 至尊阶位 +${mon.supremeRank + 1}（全属性 +10%）！`
    ),
  };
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
  return {
    ...state,
    collection: state.collection.map((p) => (p.uid === uid ? { ...p, speciesId: evo.to } : p)),
    pokedex: {
      ...state.pokedex,
      [evo.to]: {
        seen: true,
        caught: true,
        shinyCaught: Boolean(prevDex?.shinyCaught || mon.shiny),
        count: (prevDex?.count ?? 0) + 1,
      },
    },
    logs: pushLog(
      state.logs,
      'evolve',
      `🌟 【${mon.shiny ? '✨' : ''}${sp.name}】进化为【${newSp.name}】！`
    ),
  };
}

export function evolveAllReadyPokemon(state: GameState): GameState {
  let count = 0;
  const names: string[] = [];
  const nextPokedex = { ...state.pokedex };

  const nextCollection = state.collection.map((mon) => {
    let speciesId = mon.speciesId;
    const startSpeciesId = speciesId;
    const visited = new Set<number>([speciesId]);
    while (true) {
      const sp = POKEDEX[speciesId];
      if (!sp || sp.evolvesTo.length !== 1) break;
      const evo = sp.evolvesTo[0];
      if (mon.level < evo.level || visited.has(evo.to) || !POKEDEX[evo.to]) break;
      visited.add(evo.to);
      speciesId = evo.to;
      const prevDex = nextPokedex[speciesId];
      nextPokedex[speciesId] = {
        seen: true,
        caught: true,
        shinyCaught: Boolean(prevDex?.shinyCaught || mon.shiny),
        count: (prevDex?.count ?? 0) + 1,
      };
    }
    if (speciesId === startSpeciesId) return mon;
    count += 1;
    const oldName = POKEDEX[startSpeciesId]?.name ?? `#${startSpeciesId}`;
    const newName = POKEDEX[speciesId]?.name ?? `#${speciesId}`;
    names.push(`${oldName}→${newName}`);
    return { ...mon, speciesId };
  });

  if (count === 0) return state;
  return {
    ...state,
    collection: nextCollection,
    pokedex: nextPokedex,
    logs: pushLog(
      state.logs,
      'evolve',
      `🌟 一键进化完成：共进化 ${count} 只宝可梦（${names.slice(0, 5).join('、')}${names.length > 5 ? ' 等' : ''}）！`
    ),
  };
}

export function autoBuildPartyForNextGym(state: GameState, gymId?: string): GameState {
  const targetGym = gymId ? GYM_MAP[gymId] : getNextUndefeatedGym(state);
  if (!targetGym) return state;
  const nextParty = buildCounterParty(state.collection, targetGym.team, {
    maxLegendaries: 1,
    pinnedUids: state.pinnedPartyUids ?? [],
    excludedUids: state.daycare?.slotUids ?? [],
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

export function activateBerry(state: GameState, berryId: BerryId, now = Date.now()): GameState {
  if ((state.berries[berryId] ?? 0) <= 0) return state;
  const def = BERRIES[berryId];
  const d = ensureTodayDailyProgress(state.daily, now);
  return {
    ...state,
    berries: { ...state.berries, [berryId]: state.berries[berryId] - 1 },
    activeBerry: berryId,
    activeBerryRemaining: def.charges,
    daily: { ...d, berriesUsed: d.berriesUsed + 1 },
    logs: pushLog(state.logs, 'system', `${def.icon} 使用了【${def.name}】！${def.desc}`, now),
  };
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
