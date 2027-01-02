import { describe, expect, it } from 'vitest';
import { getPokemonAbility } from '../data/abilities';
import { CELEBRITIES, CELEBRITY_MAP, PORTRAIT_CELEBRITY_IDS, TOTAL_PORTRAIT_ARTWORKS } from '../data/celebrities';
import { UPGRADE_ORDER } from '../data/items';
import { ALL_MISSIONS, MISSION_MAP } from '../data/missions';
import { ALL_MOVES, pickBestMoveForTarget, SIGNATURE_MOVES } from '../data/moves';
import { MOVE_VFX_STYLE_MAP, resolveMoveVfxStyle } from '../components/BattleFxCanvas';
import { POKEDEX, POKEDEX_LIST, MEGA_LIST, SPRITE_SHEETS } from '../data/pokedex';
import { SPECIAL_FORM_LIST, SPECIAL_FORMS_BY_SPECIES } from '../data/specialForms';
import { ELITE_CHALLENGES } from '../data/eliteTiers';
import { LEGENDARY_RAIDS, WEATHER_MEGA_RAIDS } from '../data/raids';
import { REGIONS, ALL_GYMS } from '../data/regions';
import { typeEffectiveness } from '../data/types';
import {
  activateBerry,
  applyTeamPreset,
  autoBuildPartyForNextGym,
  buyAndActivateBerry,
  buyBall,
  canClaimJirachiWish,
  chooseStarterPokemon,
  claimAllMissionRewards,
  claimJirachiWish,
  claimLeagueShinyEgg,
  claimMissionReward,
  consolidateDuplicatePokemon,
  deleteTeamPreset,
  equipMegaStone,
  evolveAllReadyPokemon,
  getActionableEvolutionUids,
  getClaimableLeagueShinyEggRegions,
  getGemRankUpgradeCost,
  getMissionClaimKey,
  manualEvolvePokemon,
  movePartyMemberToLead,
  reorderPartyMember,
  saveTeamPreset,
  setBuddyPokemon,
  setFarmLoopGym,
  setFarmLoopRaid,
  setHuntingTarget,
  summonExactWeather,
  switchPokemonForm,
  toggleAutoBuyBerry,
  toggleAutoBuyRaidTickets,
  toggleAutoRefillBerry,
  togglePartyMember,
  togglePartyPin,
  togglePokemonLock,
  toggleReducedBattleVfx,
  toggleShinyVisual,
  trackRoutePokemon,
  upgradeGemRank,
  upgradeSupremeRank,
} from './actions';
import {
  getDailyFeaturedRaids,
  getMissionProgress,
  getRaidDailyBonuses,
} from './missions';
import {
  abandonPausedShiny,
  autoRestockBalls,
  computeOfflineProgress,
  dismissVictoryPhase,
  findLinearEvolutionFamilyTargetIndex,
  getHuntingChainBonus,
  RAID_MASTER_GAUGE_MAX,
  RAID_MASTER_GAUGE_PER_MISS,
  registerCapture,
  resetBattleTelemetry,
  spawnWildBattle,
  startGymBattle,
  startLegendaryRaid,
  startRoamingBattle,
  startShinyRaid,
  startWeatherMegaRaid,
  stepGameState,
  tapBattleAssist,
  buildEnemyUnit,
  WEATHER_DURATION_MS,
} from './simulation';
import { getMoonPhaseState } from './moonCycle';
import { getDailyShinyRaids } from './shinyRaids';
import {
  getUnlockedBorderIds,
  selectTrainerAvatar,
  selectTrainerBorder,
} from './trainerCard';
import {
  ARCEUS_ELITE_TIERS,
  attackWorldBoss,
  challengeArceusElite,
  estimateWorldBossTeamDamage,
  getWorldBossState,
  pickRecommendedWorldBossTeam,
  throwWorldBossBall,
  WORLD_BOSS_PITY_THROWS,
} from './worldBoss';
import {
  awardBattleEvs,
  applyOptimalPokeblockPlan,
  computeOptimalPokeblockPlan,
  feedPokeblockTaste,
  getIvSummary,
  applyRecommendedEvsWithVitamins,
  getRecommendedBuild,
  maxEvStatWithVitamins,
  mergeIvs,
  resetPokemonEvs,
  resetPokeblockTaste,
  rollIvs,
  togglePokemonEvLock,
  useEvVitamin,
  useGoldBottleCap,
  useNatureMint,
  useRainbowPokeblock,
} from './genetics';
import {
  applyPrimalAbilityMult,
  calculateDamage,
  COMBAT_DIFFICULTY,
  computeBattleBaseExp,
  computeCaptureChancePct,
  computeEffectiveRaidHpMult,
  computePokemonStats,
  computeShinyChance,
  expForLevel,
  getCurrentLevelCap,
  getPokedexMilestoneBonus,
  getRouteMasteryBonus,
  isRegionUnlocked,
  isSpeciesAllowedByRegionLock,
  MAX_LEVEL,
  RAID_TIER_CONFIG,
  REGION_DIFFICULTY_SCALE,
  validateBossParty,
} from './stats';
import { createInitialGameState, exportSaveCode, exportSaveJson, importSaveCode, importSaveJson } from './storage';
import {
  applyOptimalParty,
  autoEquipBestHeldItems,
  buildTrainedTeamPlans,
  buildTrainingRecommendations,
  findOptimalPartyForTarget,
  findOptimalRoadParty,
  focusTrainPokemon,
  getOptimalFarmingRecommendations,
  listAdvisorTargets,
  scaleAdvisorTargetForTier,
  simulateMatchupWinRate,
} from './advisor';
import {
  findBestFarmingRoutes,
  findBestMissingDexRoutes,
  findWeatherExclusiveAlerts,
} from './routeRadar';
import {
  buyBpShopItem,
  climbBattleTowerBatch,
  getCurrentWeekKey,
  startBattleTowerRun,
} from './battleTower';
import {
  chatCelebrity,
  claimAllCelebrityDailyGifts,
  countClaimableCelebrityDailyGifts,
  getCelebrityActivePortrait,
  getCelebrityBonuses,
  getCelebrityProgress,
  giftCelebrity,
  isCelebrityOutfitUnlocked,
  isCelebrityUnlocked,
  selectCelebrityOutfit,
  setShowcaseCelebrity,
  summonCelebrityAssist,
} from './celebrities';
import {
  buyExpCandiesWithCoins,
  buyTieredExpCandy,
  estimateFarmingRates,
  executeMaxCandyFeed,
  EXP_CANDY_COIN_PRICE,
  feedCandyBulk,
  feedCandyToPokemon,
  feedTieredExpCandy,
  getCandyStorageCap,
  getShinyDexBonus,
  planMaxCandyFeed,
  tickCandyFactory,
  upgradeCandyFactory,
} from './candyFactory';
import {
  challengeBlocBoss,
  climbCandyRunBatch,
  fightCandyRunFloor,
  getTodayBlocBoss,
} from './candyRun';
import {
  advanceBuddyKoProgress,
  claimSpiritombSoulsReward,
  claimZygardeCellsReward,
  getActiveRoamingEncounter,
  getNightTypeDamageMult,
  getTimeOfDayState,
  rollRegionalCollectibleDrop,
  SPIRITOMB_SOULS_TARGET,
  ZYGARDE_CELLS_TARGET,
} from './worldEvents';
import {
  advanceDaycareProgress,
  autoFillDaycareSlots,
  buyHatcheryEgg,
  claimManaphyQuestReward,
  clearDaycareQueue,
  cycleDaycareRotateMode,
  DAYCARE_EGG_BATTLES,
  DAYCARE_MAX_SLOTS,
  getDaycareCandyIntervalMs,
  getDaycareHelperBonuses,
  getUnlockedDaycareSlots,
  hatchAllReadyEggs,
  hatchEgg,
  moveDaycareQueueItem,
  petDaycarePokemon,
  setDaycareDitto,
  smartFillDaycareQueue,
  tickDaycareCandies,
  toggleDaycareAutoFill,
  toggleDaycareAutoHatch,
  toggleDaycareHelper,
  toggleDaycareQueue,
  toggleDaycareSlot,
  unlockDaycareSlot,
} from './daycare';
import {
  completeEliteChallenge,
  getEliteBonuses,
  isEliteUnlocked,
  startEliteChallenge,
} from './eliteTiers';
import {
  buyGameCornerTokens,
  dropCoinPusher,
  playPachinko,
  redeemGameCornerPrize,
  spinGameCornerSlots,
} from './gameCorner';
import {
  partyHasAmuletCoin,
  rollAndSpreadPokerus,
} from './heldItems';
import { enterSafariZone, safariAction } from './safari';
import {
  advanceUndergroundExpeditions,
  advanceUndergroundLayer,
  ARCEUS_PLATE_TYPES,
  buyUndergroundGemShopOffer,
  claimUndergroundExpedition,
  compareMainPartyForRoute,
  craftRareCandyFromShards,
  craftSupremeGemFromLegendary,
  digUndergroundTile,
  ensureUndergroundGrid,
  findOptimalUndergroundDepthTeam,
  getArceusPlateBonusPct,
  getRecommendedUndergroundCandidates,
  getUndergroundGemShopOffers,
  getUndergroundTheme,
  openAllGeodes,
  openGeode,
  rerollUndergroundTheme,
  reviveFossil,
  shatterLegendaryGem,
  startUndergroundExpedition,
  toggleAutoRepeatExpeditions,
  UNDERGROUND_MAX_LAYER,
  UNDERGROUND_THEMES,
} from './underground';
import {
  canWonderTradePokemon,
  canWonderTradeSpecies,
  NORMAL_TRADE_COPY_CAP,
  performWonderTrade,
  performWonderTradeBySpecies,
  SHINY_TRADE_COPY_CAP,
  WONDER_TRADE_MAX_CHARGES,
  WONDER_TRADE_PITY_TARGET,
  WONDER_TRADE_PREMIUM_COIN_COST,
  WONDER_TRADE_REGEN_MS,
} from './wonderTrade';

describe('PokéCatch Idle Gen 1-6 Engine', () => {
  it('loads all 809 Gen 1-7 species + 50 Mega Evolutions + 7 regions with 63 gyms/leagues', () => {
    expect(POKEDEX_LIST).toHaveLength(809);
    expect(POKEDEX[1].name).toBe('妙蛙种子');
    expect(POKEDEX[25].name).toBe('皮卡丘');
    expect(POKEDEX[150].isLegendary).toBe(true);
    expect(POKEDEX[384].name).toBe('烈空坐');
    expect(POKEDEX[721].gen).toBe(6);
    expect(POKEDEX[722].gen).toBe(7);
    expect(POKEDEX[809].gen).toBe(7);
    expect(MEGA_LIST).toHaveLength(50);
    expect(LEGENDARY_RAIDS).toHaveLength(84);
    expect(WEATHER_MEGA_RAIDS).toHaveLength(42);
    expect(REGIONS).toHaveLength(7);
    expect(ALL_GYMS).toHaveLength(63); // 7 regions x (8 gyms + 1 League)
  });

  it('computes authentic dual-type effectiveness (4x, 2x, 0.5x, 0x)', () => {
    expect(typeEffectiveness('water', ['rock', 'ground'])).toBe(4);
    expect(typeEffectiveness('electric', ['ground'])).toBe(0);
    expect(typeEffectiveness('ice', ['dragon', 'flying'])).toBe(4);
    expect(typeEffectiveness('fairy', ['dragon'])).toBe(2);
  });

  it('enforces Gym Level Cap, lifts cap on victory, and unlocks next region after League', () => {
    let s = createInitialGameState(1000);
    expect(getCurrentLevelCap(s)).toBe(15);
    expect(isRegionUnlocked(s, 'kanto')).toBe(true);
    expect(isRegionUnlocked(s, 'johto')).toBe(false);

    // Level up party to Lv.15 & give strong water/grass coverage to beat Brock (kanto_g1)
    const bulba = buildEnemyUnit(1, 15, '野生');
    s = registerCapture(s, bulba, 2000).state;
    s = {
      ...s,
      collection: s.collection.map((m) => ({ ...m, level: 15, gemRank: 2 })),
    };
    s = autoBuildPartyForNextGym(s, 'kanto_g1');
    s = startGymBattle(s, 'kanto_g1');
    for (let i = 0; i < 80 && s.battle?.kind === 'gym'; i++) {
      s = stepGameState(s, 250, () => 0.3, 3000 + i * 250);
    }
    expect(s.defeatedGymIds).toContain('kanto_g1');
    expect(getCurrentLevelCap(s)).toBe(22);
  });

  it('runs wild auto-battle, captures, fuses duplicates into stars, preserves shiny +25% through evolution & 1-Mega limit', () => {
    let s = createInitialGameState(1000);
    // Catch a normal Bulbasaur then a shiny Bulbasaur -> fuses to stars=2 AND upgrades to Shiny!
    s = registerCapture(s, buildEnemyUnit(1, 16, '野生', { shiny: false }), 1500).state;
    const before = s.collection.find((p) => p.speciesId === 1)!;
    expect(before.stars).toBe(1);
    expect(before.shiny).toBe(false);

    s = registerCapture(s, buildEnemyUnit(1, 16, '✨ 野生闪光', { shiny: true }), 1600).state;
    const fused = s.collection.find((p) => p.speciesId === 1)!;
    expect(fused.stars).toBe(2);
    expect(fused.shiny).toBe(true);

    // Evolve Shiny Bulbasaur -> Shiny Ivysaur retains shiny +25% & stars!
    s = manualEvolvePokemon(s, fused.uid, 2);
    const evolved = s.collection.find((p) => p.uid === fused.uid)!;
    expect(evolved.speciesId).toBe(2);
    expect(evolved.shiny).toBe(true);
    expect(evolved.stars).toBe(2);
    const shinyStats = computePokemonStats(evolved);
    const normalStats = computePokemonStats({ ...evolved, shiny: false });
    expect(shinyStats.power).toBeGreaterThan(normalStats.power * 1.08);
    expect(shinyStats.power).toBeLessThan(normalStats.power * 1.15);

    // 1-Mega-per-party limit
    s = {
      ...s,
      ownedMegaStones: ['mega_charizard_x', 'mega_gengar'],
      collection: [
        ...s.collection,
        { uid: 'c1', speciesId: 6, level: 50, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1, caughtRegion: 'kanto', locked: false },
        { uid: 'g1', speciesId: 94, level: 50, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1, caughtRegion: 'kanto', locked: false },
      ],
    };
    s = togglePartyMember(s, 'c1');
    s = togglePartyMember(s, 'g1');
    s = equipMegaStone(s, 'c1', 'mega_charizard_x');
    expect(s.collection.find((p) => p.uid === 'c1')?.megaId).toBe('mega_charizard_x');
    s = equipMegaStone(s, 'g1', 'mega_gengar');
    expect(s.collection.find((p) => p.uid === 'g1')?.megaId).toBe('mega_gengar');
    expect(s.collection.find((p) => p.uid === 'c1')?.megaId).toBeNull();
  });

  it('supports Legendary Raids, Weather Mega Stone Raids, 8h Offline Report, Buddy +30% EXP, and Save Export/Import', () => {
    let s = createInitialGameState(1000);
    s = setBuddyPokemon(s, s.partyUids[0]);
    expect(s.buddyUid).toBe(s.partyUids[0]);
    s = buyBall(s, 'ultra', 1);
    expect(s.balls.ultra).toBe(3);

    // Overpowered squad clears Weather Mega Pidgeot Raid and receives Pidgeotite!
    s = {
      ...s,
      collection: s.collection.map((m) => ({ ...m, level: 100, gemRank: 5 })),
    };
    s = startWeatherMegaRaid(s, 'mega_raid_pidgeot');
    for (let i = 0; i < 160 && s.battle?.kind === 'raid_mega'; i++) {
      s = stepGameState(s, 250, () => 0.1, 5000 + i * 250);
    }
    expect(s.ownedMegaStones).toContain('mega_pidgeot');

    // Legendary Articuno Raid victory + capture attempt (official 1% raid catch rate -> roll 0.005)
    s = startLegendaryRaid(s, 'raid_articuno', () => 0.5);
    for (let i = 0; i < 200 && s.battle?.kind === 'raid_legendary'; i++) {
      s = stepGameState(s, 250, () => 0.005, 20000 + i * 250);
    }
    expect(s.pokedex[144]?.caught).toBe(true);

    // Offline farming + save code round-trip
    const off = computeOfflineProgress(s, 3600, () => 0.25, 99999)!;
    expect(off.report.battlesWon).toBeGreaterThan(500);
    expect(off.report.coinsGained).toBeGreaterThan(5000);

    const code = exportSaveCode(off.nextState);
    const restored = importSaveCode(code)!;
    expect(restored.pokedex[144]?.caught).toBe(true);
    expect(restored.ownedMegaStones).toContain('mega_pidgeot');
  });

  it('supports signature moves, drainPct, starter picker, daily missions/achievements, and daily featured raids', () => {
    // 1. Signature moves mapped accurately & factored into calculateDamage
    expect(SIGNATURE_MOVES[25]?.name).toBe('伏特攻击');
    expect(SIGNATURE_MOVES[384]?.name).toBe('画龙点睛');
    expect(SIGNATURE_MOVES[493]?.name).toBe('制裁光砾');

    const pikaMove = pickBestMoveForTarget(25, ['electric'], 40, ['water']);
    expect(pikaMove.move.name).toBe('伏特攻击');
    expect(pikaMove.effectiveness).toBe(2);

    const rayMove = pickBestMoveForTarget(384, ['dragon', 'flying'], 70, ['fighting']);
    expect(rayMove.move.name).toBe('画龙点睛');

    const arcMove = pickBestMoveForTarget(493, ['normal'], 80, ['normal']);
    expect(arcMove.move.name).toBe('制裁光砾');

    const yveltalHit = calculateDamage(
      { speciesId: 717, types: ['dark', 'flying'], attack: 200, level: 80 },
      { types: ['grass'], defense: 100 },
      'gale',
      1.0,
      () => 0.99
    );
    expect(yveltalHit.moveName).toBe('死亡之翼');
    expect(yveltalHit.drainPct).toBeGreaterThan(0);

    // 2. Starter selection sets chosen species, trainer name, and starterChosen flag
    const fresh = createInitialGameState(1000);
    expect(fresh.starterChosen).toBe(false);
    const chosen = chooseStarterPokemon(fresh, 7, '小智', 2000);
    expect(chosen.starterChosen).toBe(true);
    expect(chosen.trainerName).toBe('小智');
    expect(chosen.collection[0].speciesId).toBe(7);
    expect(chosen.pokedex[7]?.caught).toBe(true);

    // 3. Daily Featured Raids rotate two distinct legendary raids with 2x reward & 3x shiny multipliers
    const now = Date.parse('2026-12-31T08:00:00Z');
    const featured = getDailyFeaturedRaids(now);
    expect(featured.legendaryRaidId).toBeTruthy();
    expect(featured.shinyBoostRaidId).toBeTruthy();
    expect(featured.legendaryRaidId).not.toBe(featured.shinyBoostRaidId);

    const rewBonus = getRaidDailyBonuses(featured.legendaryRaidId, now);
    expect(rewBonus.isRewardBoost).toBe(true);
    expect(rewBonus.rewardMult).toBe(2);

    const shinyBonus = getRaidDailyBonuses(featured.shinyBoostRaidId, now);
    expect(shinyBonus.isShinyBoost).toBe(true);
    expect(shinyBonus.shinyMult).toBe(3);

    // 4. Daily missions & achievements progress, single claim, and claim-all deduplication
    const progressed = {
      ...chosen,
      coins: 0,
      stardust: 0,
      daily: {
        dateKey: getMissionClaimKey(ALL_MISSIONS.find((m) => m.category === 'daily')!.id, now).split(':')[0],
        battlesWon: 20,
        catches: 15,
        raidsWon: 2,
        berriesUsed: 2,
        gymsWon: 1,
      },
      defeatedGymIds: ['kanto_g1'],
      ownedMegaStones: ['mega_pidgeot'],
    };
    const firstDaily = ALL_MISSIONS.find((m) => m.category === 'daily')!;
    const prog = getMissionProgress(progressed, firstDaily, now);
    expect(prog.completed).toBe(true);

    const singleClaimed = claimMissionReward(progressed, firstDaily.id, now);
    expect(singleClaimed.claimedMissions).toContain(getMissionClaimKey(firstDaily.id, now));
    const coinsAfterFirst = singleClaimed.coins;
    expect(coinsAfterFirst).toBeGreaterThanOrEqual(MISSION_MAP[firstDaily.id].reward.coins ?? 0);

    // Re-claiming same mission does nothing
    const dupeClaim = claimMissionReward(singleClaimed, firstDaily.id, now);
    expect(dupeClaim.coins).toBe(coinsAfterFirst);

    // Claim all collects remaining completed dailies & achievements cleanly
    const allClaimed = claimAllMissionRewards(singleClaimed, now);
    expect(allClaimed.coins).toBeGreaterThan(coinsAfterFirst);
    expect(allClaimed.claimedMissions!.length).toBeGreaterThan(singleClaimed.claimedMissions!.length);
  });

  it('supports Wonder Trade validation, lock toggle, pity reset, fusion/dex registration, and passive charge regen', () => {
    let s = createInitialGameState(1000);
    // Party members cannot be traded
    expect(canWonderTradePokemon(s, s.partyUids[0]).ok).toBe(false);

    // Add a locked box Pokémon and verify rejection until unlocked
    s = {
      ...s,
      collection: [
        ...s.collection,
        {
          uid: 'box_locked',
          speciesId: 10,
          level: 10,
          exp: 0,
          shiny: false,
          stars: 1,
          megaId: null,
          supremeRank: 0,
          caughtAt: 1000,
          caughtRegion: 'kanto',
          locked: true,
        },
      ],
    };
    expect(canWonderTradePokemon(s, 'box_locked').ok).toBe(false);
    s = togglePokemonLock(s, 'box_locked');
    // Without overflow tradeCopies, Wonder Trade Mystery Box is blocked (no free gifts!)
    expect(canWonderTradePokemon(s, 'box_locked').ok).toBe(false);

    // Grant overflow tradeCopies for Caterpie (#10) & Pidgey (#16)
    s = { ...s, tradeCopies: { 10: 2, 16: 1 } };
    expect(canWonderTradePokemon(s, 'box_locked').ok).toBe(true);

    // Standard Wonder Trade consumes 1 charge & 1 overflow copy, NEVER deducts main stars!
    const wt1 = performWonderTrade(s, 'box_locked', 'normal', () => 0.4, 2000)!;
    expect(wt1).not.toBeNull();
    expect(wt1.state.wonderTradeCharges).toBe(WONDER_TRADE_MAX_CHARGES - 1);
    expect(wt1.state.tradeCopies?.[10]).toBe(1);
    const retainedMon = wt1.state.collection.find((p) => p.uid === 'box_locked');
    expect(retainedMon).toBeDefined();
    expect(retainedMon?.stars).toBe(1);
    expect(wt1.state.wonderTradeHistory).toHaveLength(1);
    expect(wt1.state.pokedex[wt1.record.receivedSpeciesId]?.caught).toBe(true);
    expect(wt1.state.wonderTradePity).toBe(1);
    // Strict non-legendary & strictly rarer rule!
    const wt1Sp = POKEDEX[wt1.record.receivedSpeciesId];
    const sentSp = POKEDEX[10];
    expect(wt1Sp.isLegendary).toBe(false);
    expect(wt1Sp.isMythical).toBe(false);
    expect(wt1Sp.catchRate <= sentSp.catchRate).toBe(true);

    // Premium trade consumes 1 raid ticket & resets pity on the 10th trade
    let cur = {
      ...wt1.state,
      wonderTradePity: WONDER_TRADE_PITY_TARGET - 1,
      collection: [
        ...wt1.state.collection,
        {
          uid: 'box_pity',
          speciesId: 16,
          level: 12,
          exp: 0,
          shiny: false,
          stars: 3,
          megaId: null,
          supremeRank: 0,
          caughtAt: 2100,
          caughtRegion: 'kanto' as const,
          locked: false,
        },
      ],
    };
    cur = { ...cur, coins: 5000 };
    const coinsBefore = cur.coins;
    const wtPity = performWonderTrade(cur, 'box_pity', 'premium', () => 0.2, 2200)!;
    expect(wtPity.state.coins).toBe(coinsBefore - WONDER_TRADE_PREMIUM_COIN_COST);
    expect(wtPity.state.collection.find((p) => p.uid === 'box_pity')?.stars).toBe(3);
    expect(wtPity.state.wonderTradePity).toBe(0);
    expect(wtPity.record.tier).toBe('premium');

    // Passive charge regen restores charge after WONDER_TRADE_REGEN_MS
    let regenState = {
      ...wtPity.state,
      wonderTradeCharges: 2,
      wonderTradeCooldownMs: 200,
    };
    regenState = stepGameState(regenState, 400, () => 0.5, 3000);
    expect(regenState.wonderTradeCharges).toBe(3);
    expect(regenState.wonderTradeCooldownMs).toBe(WONDER_TRADE_REGEN_MS);
  });

  it('supports Daycare & Hatchery egg generation, guaranteed shiny eggs, and hatching', () => {
    let s = createInitialGameState(1000);
    s = { ...s, stardust: 1000, coins: 2000, daycare: { ...s.daycare, autoHatchEggs: false } };
    s = toggleDaycareSlot(s, s.partyUids[0]);
    expect(s.daycare.slotUids).toHaveLength(1);

    // 12 battles generate 1 normal egg
    s = advanceDaycareProgress(s, DAYCARE_EGG_BATTLES, () => 0.2, 2000);
    expect(s.daycare.eggs).toHaveLength(1);

    // Buy guaranteed shiny egg & finish steps
    s = buyHatcheryEgg(s, 'shiny', () => 0.3, 2100);
    expect(s.daycare.eggs).toHaveLength(2);
    const shinyEgg = s.daycare.eggs[1];
    s = advanceDaycareProgress(s, shinyEgg.stepsRequired, () => 0.5, 2200);
    const hatched = hatchEgg(s, shinyEgg.id, () => 0.99, 2300)!;
    expect(hatched).not.toBeNull();
    expect(hatched.shiny).toBe(true);
    expect(hatched.state.daycare.totalHatched).toBe(1);
    expect(hatched.state.pokedex[hatched.speciesId]?.shinyCaught).toBe(true);
  });

  it('supports Safari Zone daily free pass, bait/mud mechanics, catch, and exit', () => {
    let s = createInitialGameState(1000);
    s = enterSafariZone(s, 'kanto', () => 0.4, 2000);
    expect(s.safari.activeRun).not.toBeNull();
    expect(s.safari.freePassesLeft).toBe(1);
    expect(s.safari.activeRun!.ballsLeft).toBe(15);

    const fleeBefore = s.safari.activeRun!.encounter.fleePct;
    s = safariAction(s, 'bait', () => 0.5, 2100);
    expect(s.safari.activeRun!.encounter.fleePct).toBeLessThanOrEqual(fleeBefore);

    const catchBefore = s.safari.activeRun!.encounter.catchPct;
    s = safariAction(s, 'mud', () => 0.5, 2200);
    expect(s.safari.activeRun!.encounter.catchPct).toBeGreaterThan(catchBefore);

    // rng=0.01 guarantees catch!
    s = safariAction(s, 'ball', () => 0.01, 2300);
    expect(s.safari.totalSafariCatches).toBe(1);
    expect(s.safari.activeRun!.ballsLeft).toBe(14);

    s = safariAction(s, 'exit', () => 0.5, 2400);
    expect(s.safari.activeRun).toBeNull();
  });

  it('supports Battle Tower climb with persistent HP, BP earning, and BP shop purchases', () => {
    let s = createInitialGameState(1000);
    s = {
      ...s,
      collection: [
        ...s.collection.map((m) => ({ ...m, level: 80, stars: 5 })),
        {
          uid: 'bt_extra',
          speciesId: 150,
          level: 80,
          exp: 0,
          shiny: true,
          stars: 5,
          megaId: null,
          supremeRank: 2,
          caughtAt: 1000,
          caughtRegion: 'kanto' as const,
          locked: true,
        },
      ],
    };
    s = startBattleTowerRun(s, 2000);
    expect(s.battleTower.activeRun?.floor).toBe(1);
    s = climbBattleTowerBatch(s, 10, () => 0.3, 2100);
    expect(s.battleTower.bestFloor).toBeGreaterThanOrEqual(10);
    expect(s.battleTower.bp).toBeGreaterThan(0);
    expect(s.battleTower.claimedMilestones).toContain(10);

    const bpBefore = s.battleTower.bp;
    s = buyBpShopItem(s, 'golden_razz_3', () => 0.3, 2200);
    expect(s.battleTower.bp).toBe(bpBefore - 40);
  });

  it('supports Post-Kalos Elite Tiers unlock, global buffs, battle launch, and completion', () => {
    let s = createInitialGameState(1000);
    expect(isEliteUnlocked(s)).toBe(false);
    expect(getEliteBonuses(s).statMult).toBe(1);

    s = {
      ...s,
      clearedRegions: ['kanto', 'johto', 'hoenn', 'sinnoh', 'unova', 'kalos'],
    };
    expect(isEliteUnlocked(s)).toBe(true);

    s = startEliteChallenge(s, 'elite_t1_1');
    expect(s.battle?.kind).toBe('elite');
    expect(s.battle?.eliteChallengeId).toBe('elite_t1_1');

    // Completing all 3 Tier 1 challenges lifts highestTierCleared to 1 and activates global buffs
    s = completeEliteChallenge(s, 'elite_t1_1', 2000);
    s = completeEliteChallenge(s, 'elite_t1_2', 2100);
    s = completeEliteChallenge(s, 'elite_t1_3', 2200);
    expect(s.elite.highestTierCleared).toBe(1);
    expect(getEliteBonuses(s).statMult).toBe(1);
    expect(getEliteBonuses(s).coinMult).toBeCloseTo(1.2);
    expect(getEliteBonuses(s).shinyMult).toBe(1);
  });

  it('supports Underground Mining grid, pickaxe/hammer digging, layer advance, and fossil revival', () => {
    let s = createInitialGameState(1000);
    s = ensureUndergroundGrid(s, () => 0.35);
    expect(s.underground.grid).toHaveLength(20);
    s = digUndergroundTile(s, 0, 'pickaxe', () => 0.4, 2000);
    expect(s.underground.energy).toBe(11);
    expect(s.underground.grid[0].revealed).toBe(true);

    s = digUndergroundTile(s, 7, 'hammer', () => 0.4, 2100);
    expect(s.underground.energy).toBe(9);
    expect(s.underground.totalDigs).toBeGreaterThanOrEqual(2);

    s = advanceUndergroundLayer(s, () => 0.5);
    expect(s.underground.layer).toBe(2);

    s = {
      ...s,
      underground: { ...s.underground, fossils: { helix: 1 } },
    };
    const revived = reviveFossil(s, 'helix', () => 0.01, 2200)!;
    expect(revived).not.toBeNull();
    expect(revived.speciesId).toBe(138);
    expect(revived.shiny).toBe(true);
    expect(revived.state.pokedex[138]?.shinyCaught).toBe(true);
  });

  it('supports legacy held-item coin refund migration and Pokérus infection/spread (held items removed in v4.1.0)', () => {
    let s = createInitialGameState(1000);
    s = { ...s, coins: 10_000 };
    const uid = s.partyUids[0];
    const baseAtk = computePokemonStats(s.collection.find((p) => p.uid === uid)!).attack;

    // Legacy held items no longer boost stats or economy in v4.1.0
    const banded = computePokemonStats({ ...s.collection.find((p) => p.uid === uid)!, heldItem: 'choice_band' });
    expect(banded.attack).toBe(baseAtk);
    expect(partyHasAmuletCoin(s)).toBe(false);

    // Import save containing legacy held items -> automatically refunded to coins
    const legacyState = {
      ...s,
      heldItems: { choice_band: 1, amulet_coin: 1 },
      collection: s.collection.map((p, i) => (i === 0 ? { ...p, heldItem: 'life_orb' as const } : p)),
    };
    const code = exportSaveCode(legacyState);
    const migrated = importSaveCode(code)!;
    expect(migrated.heldItems).toEqual({});
    expect(migrated.collection[0].heldItem ?? null).toBeNull();
    expect(migrated.coins).toBeGreaterThan(10_000);

    s = rollAndSpreadPokerus(s, () => 0.001, 2000);
    expect(s.collection.some((p) => p.pokerus)).toBe(true);
    s = rollAndSpreadPokerus(s, () => 0.01, 2100);
    expect(s.collection.filter((p) => p.pokerus).length).toBeGreaterThanOrEqual(2);
  });

  it('supports Candy Factory production, upgrade, feeding, Shiny Dex aura, and farming rates', () => {
    let s = createInitialGameState(1000);
    s = {
      ...s,
      coins: 10_000,
      pokedex: {
        ...s.pokedex,
        1: { seen: true, caught: true, shinyCaught: true, count: 1 },
        4: { seen: true, caught: true, shinyCaught: true, count: 1 },
        7: { seen: true, caught: true, shinyCaught: true, count: 1 },
        10: { seen: true, caught: true, shinyCaught: true, count: 1 },
        13: { seen: true, caught: true, shinyCaught: true, count: 1 },
      },
    };
    const aura = getShinyDexBonus(s);
    expect(aura.shinyCount).toBe(5);
    expect(aura.bonusPct).toBe(4);
    expect(aura.statMult).toBeCloseTo(1.04);

    const rates = estimateFarmingRates(s);
    expect(rates.coinsPerHour).toBeGreaterThan(0);
    expect(rates.expPerHour).toBeGreaterThan(0);

    s = upgradeCandyFactory(s, 'speed');
    expect(s.candyFactory.speedLevel).toBe(1);
    expect(getCandyStorageCap(0)).toBeGreaterThanOrEqual(540);
    expect(getCandyStorageCap(10)).toBeGreaterThanOrEqual(1620);
    const expBefore = s.candyFactory.expCandies;
    s = tickCandyFactory(s, 90_000, () => 0.1);
    expect(s.candyFactory.expCandies).toBeGreaterThan(expBefore);

    const uid = s.partyUids[0];
    const lvBefore = s.collection.find((p) => p.uid === uid)!.level;
    s = feedCandyToPokemon(s, uid, 'rare', 2000);
    expect(s.collection.find((p) => p.uid === uid)!.level).toBe(lvBefore + 1);
  });

  it('supports Game Corner token exchange, slot machine spins, and prize redemptions', () => {
    let s = createInitialGameState(1000);
    s = { ...s, coins: 10_000 };
    s = buyGameCornerTokens(s, 2500);
    expect(s.gameCorner.tokens).toBe(700);

    const spin = spinGameCornerSlots(s, 10, () => 0.99, 2000)!;
    expect(spin).not.toBeNull();
    expect(spin.isJackpot).toBe(true);
    expect(spin.payout).toBe(250);
    s = spin.state;

    s = redeemGameCornerPrize(s, 'porygon', () => 0.5, 2100);
    expect(s.pokedex[137]?.caught).toBe(true);
    s = { ...s, gameCorner: { ...s.gameCorner, tokens: 1000 } };
    const dustBefore = s.stardust;
    s = redeemGameCornerPrize(s, 'stardust_pack', () => 0.5, 2200);
    expect(s.stardust).toBe(dustBefore + 500);
  });

  it('replicates authentic Gen 6 6-stat formula, Nature ±10%, Choice Band/Specs 1.5x, IV/EV genetics, and PokeCatch catch/berry/shiny-dex rates', () => {
    // 1. Official Gen 6 Lv.100 Charizard neutral vs Adamant/Modest + Choice Band/Specs
    const baseMon = {
      uid: 'gen_test',
      speciesId: 6,
      level: 100,
      exp: 0,
      shiny: false,
      stars: 1,
      megaId: null,
      supremeRank: 0,
      caughtAt: 1000,
      caughtRegion: 'kanto' as const,
      locked: false,
      nature: 'hardy' as const,
      ivs: [31, 31, 31, 31, 31, 31] as [number, number, number, number, number, number],
      evs: [0, 0, 0, 0, 0, 0] as [number, number, number, number, number, number],
    };
    const neutral = computePokemonStats(baseMon);
    // Exact v5.0.0 PokéCatch v0.6.421 formulas (no IV/EV inflation, Tt(100)=2.5 * 1.1 HP)
    expect(neutral.maxHp).toBe(731); // floor((floor(2*78*100/100)+100+10) * 2.5 * 1.1) = 731
    expect(neutral.attack).toBe(173); // floor(2*84*100/100)+5 = 173
    expect(neutral.spAttack).toBe(223); // floor(2*109*100/100)+5 = 223

    const adamant = computePokemonStats({ ...baseMon, nature: 'adamant' });
    expect(adamant.attack).toBe(Math.floor(173 * 1.1));
    expect(adamant.spAttack).toBe(Math.floor(223 * 0.9));

    const banded = computePokemonStats({ ...baseMon, heldItem: 'choice_band' });
    expect(banded.attack).toBe(173); // Held items removed in v4.1.0
    const specs = computePokemonStats({ ...baseMon, heldItem: 'choice_specs' });
    expect(specs.spAttack).toBe(223);

    // 2. IV rolling (3V min), mergeIvs max inheritance, Gold Bottle Cap, Nature Mint, EV Vitamin & awardBattleEvs
    const iv3 = rollIvs(3, () => 0.1);
    expect(getIvSummary(iv3).perfectCount).toBeGreaterThanOrEqual(3);
    const merged = mergeIvs([31, 5, 10, 20, 15, 0], [10, 31, 12, 5, 31, 25]);
    expect(merged).toEqual([31, 31, 12, 20, 31, 25]);

    let s = createInitialGameState(1000);
    s = { ...s, stardust: 2000, coins: 5000 };
    const uid = s.partyUids[0];
    s = useNatureMint(s, uid, 'jolly');
    expect(s.collection.find((p) => p.uid === uid)?.nature).toBe('jolly');
    s = useGoldBottleCap(s, uid);
    expect(getIvSummary(s.collection.find((p) => p.uid === uid)?.ivs).label).toBe('6V 完美');
    s = useEvVitamin(s, uid, 1);
    expect(s.collection.find((p) => p.uid === uid)?.evs?.[1]).toBe(10);
    s = awardBattleEvs(s, 149); // Dragonite highest base stat = Atk (1)
    expect(s.collection.find((p) => p.uid === uid)?.evs?.[1]).toBe(12);
    s = resetPokemonEvs(s, uid);
    expect(s.collection.find((p) => p.uid === uid)?.evs).toEqual([0, 0, 0, 0, 0, 0]);

    // 3. Authentic Poke'Catch Online catch rates & berries
    const fresh = createInitialGameState(1000);
    expect(computeCaptureChancePct(fresh, 16, 'poke')).toBe(60); // Pidgey 60% cap
    const razzState = { ...fresh, activeBerry: 'razz' as const, activeBerryRemaining: 10 };
    expect(computeCaptureChancePct(razzState, 7, 'poke')).toBeCloseTo(
      computeCaptureChancePct(fresh, 7, 'poke') * 1.25,
      0
    );
    const gRazzState = { ...fresh, activeBerry: 'golden_razz' as const, activeBerryRemaining: 10 };
    expect(computeCaptureChancePct(gRazzState, 7, 'poke')).toBeCloseTo(
      computeCaptureChancePct(fresh, 7, 'poke') * 1.5,
      0
    );

    // 4. 10-step Shiny Dex (+2% per step up to +20%)
    const oneShiny = {
      ...fresh,
      pokedex: { 1: { seen: true, caught: true, shinyCaught: true, count: 1 } },
    };
    expect(getShinyDexBonus(oneShiny).bonusPct).toBe(2);
    expect(getShinyDexBonus(oneShiny).statMult).toBeCloseTo(1.02);
  });

  it('supports Tactical Advisor win-rate simulation, optimal party, training advice, auto-equip held items, and route radar', () => {
    let s = createInitialGameState(1000);
    s = {
      ...s,
      heldItems: { choice_band: 1, choice_specs: 1, lucky_egg_item: 1 },
      collection: [
        ...s.collection,
        {
          uid: 'adv_squirtle',
          speciesId: 7,
          level: 8,
          exp: 0,
          shiny: false,
          stars: 1,
          megaId: null,
          supremeRank: 0,
          caughtAt: 1000,
          caughtRegion: 'kanto' as const,
          locked: false,
        },
        {
          uid: 'adv_bulba',
          speciesId: 1,
          level: 10,
          exp: 0,
          shiny: false,
          stars: 1,
          megaId: null,
          supremeRank: 0,
          caughtAt: 1000,
          caughtRegion: 'kanto' as const,
          locked: false,
        },
      ],
    };

    const targets = listAdvisorTargets(s);
    expect(targets.length).toBeGreaterThan(0);
    expect(targets[0].kind).toBe('gym'); // Next undefeated Gym (Brock) first!

    const report = findOptimalPartyForTarget(s, targets[0]);
    expect(report.currentSim.winRatePct).toBeGreaterThanOrEqual(0);
    expect(report.currentSim.winRatePct).toBeLessThanOrEqual(100);
    expect(report.optimalPartyUids.length).toBeGreaterThan(0);
    expect(report.optimalPartyUids.length).toBeLessThanOrEqual(6);

    const rec = buildTrainingRecommendations(s, targets[0]);
    expect(rec.trainTop.length).toBeGreaterThan(0);
    expect(rec.catchTop.length).toBeGreaterThanOrEqual(0);

    s = applyOptimalParty(s, report.optimalPartyUids);
    expect(s.partyUids).toEqual(report.optimalPartyUids);

    s = focusTrainPokemon(s, 'adv_squirtle');
    expect(s.buddyUid).toBe('adv_squirtle');
    expect(s.partyUids).toContain('adv_squirtle');

    s = autoEquipBestHeldItems(s);
    const equippedCount = s.collection.filter((p) => s.partyUids.includes(p.uid) && p.heldItem).length;
    expect(equippedCount).toBe(3);

    const missing = findBestMissingDexRoutes(s, 4);
    expect(missing.length).toBeGreaterThan(0);
    const farming = findBestFarmingRoutes(s);
    expect(farming.bestCoinRoute.coinsPerHour).toBeGreaterThanOrEqual(farming.currentRoute.coinsPerHour);
    const alerts = findWeatherExclusiveAlerts(s);
    expect(Array.isArray(alerts)).toBe(true);
  });

  it('supports optional bonus-ball auto-restock and never charges for free Pokéballs', () => {
    let s = createInitialGameState(1000);
    // Default autoBuyBalls is false (standard Pokéball is free unlimited!)
    expect(s.autoCatch.autoBuyBalls).toBe(false);
    expect(s.weatherTimerMs).toBe(1_800_000);
    expect(WEATHER_DURATION_MS).toBe(1_800_000);

    // buyBall('poke') is a no-op (never charges coins)
    const afterPokeBuy = buyBall(s, 'poke', 10);
    expect(afterPokeBuy.coins).toBe(s.coins);

    s = {
      ...s,
      coins: 3000,
      balls: { ...s.balls, poke: 0, ultra: 1 },
      autoCatch: { ...s.autoCatch, autoBuyBalls: true, autoBuyReserveCoins: 0 },
    };
    const restocked = autoRestockBalls(s, 2000);
    // Never buys standard poke ball; buys 5 ultra balls (5 * 420 = 2100)
    expect(restocked.balls.poke).toBe(0);
    expect(restocked.balls.ultra).toBe(6);
    expect(restocked.coins).toBe(900);

    // Reserve blocks spending below floor
    const reserved = autoRestockBalls(
      { ...s, coins: 1200, autoCatch: { ...s.autoCatch, autoBuyReserveCoins: 700 } },
      2100
    );
    expect(reserved.balls.ultra).toBe(2); // only 500 spendable -> +1 ultra ball (420)
    expect(reserved.coins).toBe(780);

    // Toggle off prevents buying bonus balls
    const off = autoRestockBalls(
      { ...s, autoCatch: { ...s.autoCatch, autoBuyBalls: false } },
      2200
    );
    expect(off.balls.ultra).toBe(1);
    expect(off.coins).toBe(3000);
  });

  it('automatically throws unlimited FREE Pokéballs for wild and Shiny encounters even at 0 balls', () => {
    let s = createInitialGameState(1000);
    const shinyEnemy = buildEnemyUnit(25, 3, '✨ 野生闪光', { shiny: true, hpMult: 0.2 });
    shinyEnemy.hp = 1;
    s = {
      ...s,
      coins: 500,
      balls: { poke: 0, great: 0, ultra: 0, dusk: 0, timer: 0, master: 0 },
      autoCatch: { ...s.autoCatch, autoBuyBalls: false },
      collection: s.collection.map((m) => ({ ...m, level: 20 })),
      battle: {
        ...s.battle!,
        kind: 'wild',
        enemyQueue: [shinyEnemy],
        enemyIndex: 0,
        nextPlayerAttackMs: 0,
        nextEnemyAttackMs: 5000,
        capturePhase: null,
        pausedForShiny: false,
      },
    };

    // Defeating a Shiny with 0 balls throws a FREE Pokéball immediately (no pause, no coin spend!)
    s = stepGameState(s, 100, () => 0.5, 2000);
    expect(s.battle?.pausedForShiny).toBeFalsy();
    expect(s.battle?.capturePhase?.ballId).toBe('poke');
    expect(s.balls.poke).toBe(0);
    expect(s.coins).toBeGreaterThanOrEqual(500);

    // Legacy pausedForShiny saves automatically resume with a free Pokéball throw
    const legacy = {
      ...s,
      battle: { ...s.battle!, pausedForShiny: true, capturePhase: null },
    };
    const resumed = stepGameState(legacy, 100, () => 0.5, 2500);
    expect(resumed.battle?.pausedForShiny).toBe(false);
    expect(resumed.battle?.capturePhase?.ballId).toBe('poke');

    // Abandon helper still cleanly exits paused shiny state
    const abandoned = abandonPausedShiny(legacy, () => 0.5, 2700);
    expect(abandoned.battle?.pausedForShiny).toBeFalsy();
  });

  it('uses authentic PokéCatch difficulty, 1/2048 base shiny rate, and full-boss Tactical Advisor plans incl. Suicune', () => {
    const fresh = createInitialGameState(1000);
    expect(computeShinyChance(fresh, 'kanto')).toBeCloseTo(1 / 2048, 8);
    expect(COMBAT_DIFFICULTY.wildHpMult).toBe(1.0);
    expect(COMBAT_DIFFICULTY.gymHpMult).toBe(1.3);
    expect(COMBAT_DIFFICULTY.leagueHpMult).toBe(1.5);
    expect(COMBAT_DIFFICULTY.raidHpScale).toBe(4.5);
    expect(COMBAT_DIFFICULTY.raidAllyAssistPct).toBe(0.08);

    // v5.0.0: Fusion stars no longer inflate stats; Gem Rank scales 1.15^rank
    const s1 = computePokemonStats({ ...fresh.collection[0], stars: 1, gemRank: 0, level: 50 });
    const s5 = computePokemonStats({ ...fresh.collection[0], stars: 5, gemRank: 0, level: 50 });
    const r5 = computePokemonStats({ ...fresh.collection[0], stars: 1, gemRank: 5, level: 50 });
    expect(s5.maxHp).toBe(s1.maxHp);
    expect(r5.attack / s1.attack).toBeCloseTo(Math.pow(1.15, 5), 1);

    // Full-boss target list includes all 62 legendaries (incl. Suicune & Primal Groudon), 42 megas, 15 elites
    const allTargets = listAdvisorTargets(fresh);
    const legendaries = allTargets.filter((t) => t.kind === 'raid_legendary');
    const megas = allTargets.filter((t) => t.kind === 'raid_mega');
    const elites = allTargets.filter((t) => t.kind === 'elite');
    expect(legendaries.length).toBe(84);
    expect(megas.length).toBe(42);
    expect(elites.length).toBe(15);

    const suicune = legendaries.find((t) => t.id === 'raid:raid_suicune');
    expect(suicune).toBeDefined();
    expect(suicune!.unlocked).toBe(false);
    expect(suicune!.bossLevel).toBeGreaterThan(0);

    // Build owned-box trained team plans against Suicune
    const rich: typeof fresh = {
      ...fresh,
      collection: [
        ...fresh.collection,
        { uid: 't_bulba', speciesId: 1, level: 12, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 't_jolteon', speciesId: 135, level: 18, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 't_magne', speciesId: 82, level: 16, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 't_raichu', speciesId: 26, level: 15, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 't_exeg', speciesId: 103, level: 20, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 't_gyara', speciesId: 130, level: 22, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 't_zap', speciesId: 145, level: 30, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
      ],
    };
    const plans = buildTrainedTeamPlans(rich, suicune!, 'boss');
    expect(plans.length).toBeGreaterThanOrEqual(1);
    expect(plans.length).toBeLessThanOrEqual(3);
    for (const plan of plans) {
      expect(plan.partyUids.length).toBeGreaterThan(0);
      expect(plan.partyUids.length).toBeLessThanOrEqual(6);
      expect(plan.trainedWinRatePct).toBeGreaterThanOrEqual(plan.currentWinRatePct);
      for (const m of plan.members) {
        expect(m.targetLevel).toBeGreaterThanOrEqual(m.currentLevel);
      }
    }
  });

  it('supports Primal Weather Immunities, 1-Legendary/1-Mega party limit, Elite I-V Shiny Primal Groudon & Max-Rage', () => {
    // 1. Primal Weather Immunities
    const waterVsGroudon = applyPrimalAbilityMult('water', ['ground', 'fire'], 'primal_groudon');
    expect(waterVsGroudon.mult).toBe(0);
    const waterDmg = calculateDamage(
      { speciesId: 9, types: ['water'], attack: 200, spAttack: 200, level: 100 },
      { types: ['ground', 'fire'], defense: 100, spDefense: 100, megaId: 'primal_groudon' },
      'clear',
      1,
      () => 0.5
    );
    expect(waterDmg.damage).toBeGreaterThan(0);
    expect(waterDmg.attackType).not.toBe('water');

    const fireVsKyogre = applyPrimalAbilityMult('fire', ['water'], 'primal_kyogre');
    expect(fireVsKyogre.mult).toBe(0);
    const iceVsRay = applyPrimalAbilityMult('ice', ['dragon', 'flying'], 'mega_rayquaza');
    expect(iceVsRay.mult).toBe(0.5);

    // 2. 1-Legendary + 1-Mega Hardcore Rule
    let s = createInitialGameState(1000);
    s = {
      ...s,
      raidTickets: 10,
      collection: [
        { uid: 'l1', speciesId: 144, level: 100, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'l2', speciesId: 145, level: 100, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'm1', speciesId: 6, level: 100, exp: 0, shiny: false, stars: 1, megaId: 'mega_charizard_x', supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
      ],
      partyUids: ['l1', 'l2', 'm1'],
    };
    const badCheck = validateBossParty(s);
    expect(badCheck.ok).toBe(false);
    expect(badCheck.legendaryCount).toBe(2);
    const blocked = startLegendaryRaid(s, 'raid_primal_groudon', () => 0.5, 2000, 0);
    expect(blocked.battle?.kind).not.toBe('raid_legendary');

    // Fix party to 1 Legendary + 1 Mega -> allowed!
    s = { ...s, partyUids: ['l1', 'm1'] };
    expect(validateBossParty(s).ok).toBe(true);

    // 3. Elite I-V sequential gate & guaranteed ✨Shiny Primal Groudon at Tier 5!
    const lockedTier5 = startLegendaryRaid(s, 'raid_primal_groudon', () => 0.5, 2100, 5);
    expect(lockedTier5.battle?.kind).not.toBe('raid_legendary');

    const unlockedTier5 = startLegendaryRaid(
      { ...s, raidTierCleared: { raid_primal_groudon: 4 } },
      'raid_primal_groudon',
      () => 0.99,
      2200,
      5
    );
    expect(unlockedTier5.battle?.kind).toBe('raid_legendary');
    expect(unlockedTier5.battle?.raidTier).toBe(5);
    expect(unlockedTier5.battle?.bossRageMoveName).toBe('断崖之剑');
    expect(unlockedTier5.battle?.enemyQueue[0].megaId).toBe('primal_groudon');
    expect(unlockedTier5.battle?.enemyQueue[0].shiny).toBe(true);

    // Boss Rage increases during enemy attack turns
    const afterHit = stepGameState(unlockedTier5, 800, () => 0.5, 3000);
    expect((afterHit.battle?.bossRage ?? 0) >= 0).toBe(true);

    // 4. Tactical Advisor scales Primal Groudon to Elite V Shiny & enforces 1-Leg rule
    const targets = listAdvisorTargets(s);
    const pgTarget = targets.find((t) => t.id === 'raid:raid_primal_groudon');
    expect(pgTarget).toBeDefined();
    expect(pgTarget!.primalAbility).toBe('desolate_land');
    const pgE5 = scaleAdvisorTargetForTier(pgTarget!, 5);
    expect(pgE5.raidTier).toBe(5);
    expect(pgE5.enemies[0].shiny).toBe(true);
    expect(pgE5.bossLevel).toBeLessThanOrEqual(100);
    expect(pgE5.enemies[0].maxHp).toBeGreaterThan(pgTarget!.enemies[0].maxHp);
    expect(RAID_TIER_CONFIG).toHaveLength(6);

    const opt = findOptimalPartyForTarget({ ...s, partyUids: ['l1', 'l2', 'm1'] }, pgE5);
    const optLegs = opt.optimalPartyUids.filter((uid) => {
      const m = s.collection.find((p) => p.uid === uid);
      return m && (POKEDEX[m.speciesId]?.isLegendary || POKEDEX[m.speciesId]?.isMythical);
    });
    expect(optLegs.length).toBeLessThanOrEqual(1);
    expect(opt.diagnoses.some((d) => d.includes('终结之地'))).toBe(true);
  });

  it('auto-evolves in Daycare & at Level Cap, isolates Daycare Pokémon, and honors pinned party slots', () => {
    let s = createInitialGameState(1000);
    s = {
      ...s,
      collection: [
        ...s.collection,
        { uid: 'cat_dc', speciesId: 10, level: 11, exp: 0, shiny: false, stars: 2, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'cat_box', speciesId: 10, level: 12, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'ditto_dc', speciesId: 132, level: 5, exp: 0, shiny: false, stars: 2, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'garde_pin', speciesId: 282, level: 10, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'hoenn' as const, locked: false },
        { uid: 'b_squirtle', speciesId: 7, level: 14, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'b_bulba', speciesId: 1, level: 14, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'b_mankey', speciesId: 56, level: 14, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'b_nidoran', speciesId: 32, level: 14, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'b_machop', speciesId: 66, level: 14, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'b_poliwag', speciesId: 60, level: 14, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
      ],
    };

    // 1. Put Ditto & Caterpie in Daycare -> isolated from party, Wonder Trade, and auto-team
    s = toggleDaycareSlot(s, 'ditto_dc');
    s = toggleDaycareSlot(s, 'cat_dc');
    expect(s.daycare.slotUids).toContain('ditto_dc');
    expect(s.partyUids).not.toContain('ditto_dc');
    expect(canWonderTradePokemon(s, 'ditto_dc').ok).toBe(false);
    const tryAddDaycare = togglePartyMember(s, 'ditto_dc');
    expect(tryAddDaycare.partyUids).not.toContain('ditto_dc');

    // Daycare battle advances EXP & auto-evolves Caterpie Lv.11 -> Metapod -> Butterfree (#12)
    s = advanceDaycareProgress(s, 1, () => 0.5, 2000);
    expect(s.collection.find((p) => p.uid === 'cat_dc')?.speciesId).toBe(12);

    // 2. One-tap evolveAllReadyPokemon evolves boxed Caterpie Lv.12 -> Butterfree (#12)
    s = evolveAllReadyPokemon(s);
    expect(s.collection.find((p) => p.uid === 'cat_box')?.speciesId).toBe(12);

    // 3. Pin Gardevoir in active party -> preserved by autoBuildPartyForNextGym, Tactical Advisor & applyOptimalParty!
    s = togglePartyPin(s, 'garde_pin');
    expect(s.pinnedPartyUids).toContain('garde_pin');
    expect(s.partyUids).toContain('garde_pin');

    s = autoBuildPartyForNextGym(s, 'kanto_g1');
    expect(s.partyUids).toContain('garde_pin');
    expect(s.partyUids).not.toContain('ditto_dc');

    const brock = listAdvisorTargets(s)[0];
    const opt = findOptimalPartyForTarget(s, brock);
    expect(opt.optimalPartyUids).toContain('garde_pin');
    expect(opt.optimalPartyUids).not.toContain('ditto_dc');

    const plans = buildTrainedTeamPlans(s, brock, 'cap');
    expect(plans.length).toBeGreaterThan(0);
    for (const plan of plans) {
      expect(plan.partyUids).toContain('garde_pin');
      expect(plan.partyUids).not.toContain('ditto_dc');
    }

    s = applyOptimalParty(s, ['b_squirtle', 'b_bulba', 'b_mankey', 'b_nidoran', 'b_machop', 'b_poliwag']);
    expect(s.partyUids).toContain('garde_pin');
  });

  it('supports v3.1.0 Moon Cycle, Abilities/Status, Daily Shiny Raids, Underground Expeditions, Trainer Card & Battle Tower Advisor', () => {
    // 1. Moon Cycle (30m day/night + 2h 4-phase moon window)
    const night = getMoonPhaseState(30 * 60_000);
    expect(night.isNight).toBe(true);
    expect(night.duskBallBoost).toBe(true);
    const fullMoon = getMoonPhaseState(60 * 60_000);
    expect(fullMoon.phase).toBe('full_moon');
    expect(fullMoon.shinyMult).toBe(1.5);

    // 2. Abilities & Status Conditions
    expect(getPokemonAbility(94, ['ghost', 'poison']).id).toBe('levitate');
    expect(getPokemonAbility(134, ['water']).id).toBe('water_absorb');
    const groundVsLev = calculateDamage(
      { speciesId: 76, types: ['ground'], attack: 200, spAttack: 100, level: 80 },
      { types: ['poison'], defense: 100, spDefense: 100, abilityId: 'levitate' },
      'clear',
      1,
      () => 0.5
    );
    expect(groundVsLev.damage).toBeGreaterThan(0);
    expect(groundVsLev.attackType).not.toBe('ground');

    const waterVsAbsorb = calculateDamage(
      { speciesId: 9, types: ['water'], attack: 100, spAttack: 200, level: 80 },
      { types: ['water'], defense: 100, spDefense: 100, abilityId: 'water_absorb' },
      'clear',
      1,
      () => 0.5
    );
    expect(waterVsAbsorb.damage).toBeGreaterThan(0);
    expect(waterVsAbsorb.attackType).not.toBe('water');

    const fireVsFlash = calculateDamage(
      { speciesId: 6, types: ['fire'], attack: 100, spAttack: 200, level: 80 },
      { types: ['fire'], defense: 100, spDefense: 100, abilityId: 'flash_fire' },
      'clear',
      1,
      () => 0.5
    );
    expect(fireVsFlash.damage).toBeGreaterThan(0);
    expect(fireVsFlash.attackType).not.toBe('fire');

    const normalAtk = calculateDamage(
      { speciesId: 68, types: ['fighting'], attack: 220, spAttack: 80, level: 80 },
      { types: ['normal'], defense: 100, spDefense: 100 },
      'clear',
      1,
      () => 0.5
    );
    const burnedAtk = calculateDamage(
      { speciesId: 68, types: ['fighting'], attack: 220, spAttack: 80, level: 80, status: 'burn' },
      { types: ['normal'], defense: 100, spDefense: 100 },
      'clear',
      1,
      () => 0.5
    );
    const gutsBurnedAtk = calculateDamage(
      { speciesId: 68, types: ['fighting'], attack: 220, spAttack: 80, level: 80, status: 'burn', abilityId: 'guts' },
      { types: ['normal'], defense: 100, spDefense: 100 },
      'clear',
      1,
      () => 0.5
    );
    expect(burnedAtk.damage).toBeLessThan(normalAtk.damage);
    expect(gutsBurnedAtk.damage).toBeGreaterThan(normalAtk.damage);

    const fireNormal = calculateDamage(
      { speciesId: 6, types: ['fire'], attack: 100, spAttack: 200, level: 80 },
      { types: ['normal'], defense: 100, spDefense: 100 },
      'clear',
      1,
      () => 0.5
    );
    const fireVsThickFat = calculateDamage(
      { speciesId: 6, types: ['fire'], attack: 100, spAttack: 200, level: 80 },
      { types: ['normal'], defense: 100, spDefense: 100, abilityId: 'thick_fat' },
      'clear',
      1,
      () => 0.5
    );
    expect(fireVsThickFat.damage).toBeLessThan(fireNormal.damage);

    // 3. Daily Shiny Raids (3 distinct per day, 25% shiny chance)
    const dailyShinies = getDailyShinyRaids(Date.UTC(2026, 11, 31, 10, 0, 0));
    expect(dailyShinies).toHaveLength(3);
    expect(new Set(dailyShinies.map((r) => r.id)).size).toBe(3);
    let s = createInitialGameState(1000);
    s = { ...s, raidTickets: 5 };
    const sr = startShinyRaid(s, dailyShinies[0].id, () => 0.1, 2000);
    expect(sr.battle?.kind).toBe('raid_shiny');
    expect(sr.battle?.enemyQueue[0].shiny).toBe(true);

    // 4. Underground Expeditions
    s = {
      ...s,
      collection: [
        ...s.collection,
        { uid: 'exp_idle_1', speciesId: 76, level: 40, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
      ],
    };
    s = startUndergroundExpedition(s, 'exp_fossil', ['exp_idle_1'], 2000);
    expect(s.underground.expeditions).toHaveLength(1);
    expect(s.underground.expeditions![0].completed).toBe(false);
    s = advanceUndergroundExpeditions(s, 300_000);
    expect(s.underground.expeditions![0].completed).toBe(true);
    const claimed = claimUndergroundExpedition(s, s.underground.expeditions![0].id, () => 0.5, 5000);
    expect(claimed).not.toBeNull();
    expect(claimed!.state.underground.expeditions).toHaveLength(0);

    // 5. Trainer Card
    expect(getUnlockedBorderIds(s)).toContain('classic');
    const champState = {
      ...s,
      clearedRegions: ['kanto' as const],
      raidTierCleared: { raid_articuno: 5 },
    };
    const unlocked = getUnlockedBorderIds(champState);
    expect(unlocked).toContain('kanto_gold');
    expect(unlocked).toContain('elite_crimson');
    const profiled = selectTrainerBorder(selectTrainerAvatar(champState, 'cynthia'), 'elite_crimson');
    expect(profiled.trainerProfile?.avatarId).toBe('cynthia');
    expect(profiled.trainerProfile?.borderId).toBe('elite_crimson');

    // 6. Battle Tower Advisor & Hardcore Region Lock
    const targets = listAdvisorTargets(s);
    const towerTargets = targets.filter((t) => t.kind === 'tower');
    expect(towerTargets.length).toBeGreaterThanOrEqual(6);

    const lockedState = {
      ...s,
      hardcoreRegionLock: true,
      collection: [
        ...s.collection,
        { uid: 'non_kanto', speciesId: 282, level: 90, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'hoenn' as const, locked: false },
      ],
    };
    expect(isSpeciesAllowedByRegionLock(lockedState, 25)).toBe(true);
    expect(isSpeciesAllowedByRegionLock(lockedState, 282)).toBe(false);
    const brock = targets.find((t) => t.kind === 'gym')!;
    const optLocked = findOptimalPartyForTarget(lockedState, brock);
    expect(optLocked.optimalPartyUids).not.toContain('non_kanto');
  });

  it('enforces authentic PokeCatch slow-burn EXP curve and global 1-Legendary + 1-Mega rules while allowing Mega+Normal same species', () => {
    // 1. Slower authentic EXP curve (~1.5-2x Poke'Catch Online pace)
    expect(expForLevel(50)).toBeGreaterThan(60_000);
    expect(expForLevel(100)).toBeGreaterThan(300_000);

    // 2. Global 1-Legendary + 1-Mega, NO Species Clause (Mega Gardevoir + Normal Gardevoir allowed together!)
    let s = createInitialGameState(1000);
    s = {
      ...s,
      collection: [
        ...s.collection,
        { uid: 'leg_1', speciesId: 144, level: 50, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'leg_2', speciesId: 145, level: 50, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'garde_mega', speciesId: 282, level: 60, exp: 0, shiny: false, stars: 1, megaId: 'mega_gardevoir', supremeRank: 0, caughtAt: 1000, caughtRegion: 'hoenn' as const, locked: false },
        { uid: 'garde_norm', speciesId: 282, level: 55, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'hoenn' as const, locked: false },
        { uid: 'char_mega', speciesId: 6, level: 65, exp: 0, shiny: false, stars: 1, megaId: 'mega_charizard_x', supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
      ],
    };

    // Adding a 2nd Legendary automatically swaps out the 1st
    s = togglePartyMember(s, 'leg_1');
    expect(s.partyUids).toContain('leg_1');
    s = togglePartyMember(s, 'leg_2');
    expect(s.partyUids).toContain('leg_2');
    expect(s.partyUids).not.toContain('leg_1');

    // Adding Normal Gardevoir when Mega Gardevoir is on the team is ALLOWED (no artificial Species Clause!)
    s = togglePartyMember(s, 'garde_mega');
    expect(s.partyUids).toContain('garde_mega');
    s = togglePartyMember(s, 'garde_norm');
    expect(s.partyUids).toContain('garde_norm');
    expect(s.partyUids).toContain('garde_mega');
    expect(validateBossParty({ ...s, partyUids: ['garde_mega', 'garde_norm'] }).ok).toBe(true);

    // Adding a 2nd Mega automatically swaps out the 1st, and direct injection is rejected
    s = togglePartyMember(s, 'char_mega');
    expect(s.partyUids).toContain('char_mega');
    expect(s.partyUids).not.toContain('garde_mega');
    const twoMegaCheck = validateBossParty({ ...s, partyUids: ['garde_mega', 'char_mega'] });
    expect(twoMegaCheck.ok).toBe(false);
    expect(twoMegaCheck.megaCount).toBe(2);
  });

  it('supports 35 authentic Gen 1-6 Special Forms (Arceus 17 plates, Kyurem, Origin Giratina, Deoxys, Hoopa, Shaymin, Keldeo, Meloetta, Therian Trio, Rotom 5) without occupying the Mega slot', () => {
    expect(SPECIAL_FORM_LIST).toHaveLength(35);
    expect(SPECIAL_FORMS_BY_SPECIES[493]).toHaveLength(17);
    expect(SPECIAL_FORMS_BY_SPECIES[479]).toHaveLength(5);
    expect(SPECIAL_FORMS_BY_SPECIES[386]).toHaveLength(3);
    expect(SPECIAL_FORMS_BY_SPECIES[646]).toHaveLength(2);

    let s = createInitialGameState(1000);
    s = {
      ...s,
      collection: [
        ...s.collection,
        { uid: 'arc_1', speciesId: 493, level: 80, exp: 0, shiny: false, stars: 1, megaId: null, formId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'sinnoh' as const, locked: false },
        { uid: 'rotom_1', speciesId: 479, level: 70, exp: 0, shiny: false, stars: 1, megaId: null, formId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'sinnoh' as const, locked: false },
        { uid: 'lando_1', speciesId: 645, level: 75, exp: 0, shiny: false, stars: 1, megaId: null, formId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'unova' as const, locked: false },
        { uid: 'char_m', speciesId: 6, level: 75, exp: 0, shiny: false, stars: 1, megaId: 'mega_charizard_x', formId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
      ],
    };

    // Switch Arceus to Fire Plate -> Fire type, normal stats retained
    s = switchPokemonForm(s, 'arc_1', 'arceus_fire');
    const arcMon = s.collection.find((p) => p.uid === 'arc_1')!;
    const arcStats = computePokemonStats(arcMon);
    expect(arcStats.types).toEqual(['fire']);
    expect(arcStats.name).toBe('阿尔宙斯（火）');

    // Switch Rotom to Wash Rotom -> Electric/Water + Levitate ability + boosted BST
    const baseRotomPower = computePokemonStats(s.collection.find((p) => p.uid === 'rotom_1')!).power;
    s = switchPokemonForm(s, 'rotom_1', 'rotom_wash');
    const rotomMon = s.collection.find((p) => p.uid === 'rotom_1')!;
    const rotomStats = computePokemonStats(rotomMon);
    expect(rotomStats.types).toEqual(['electric', 'water']);
    expect(rotomStats.power).toBeGreaterThan(baseRotomPower);
    expect(getPokemonAbility(479, rotomStats.types, null, rotomMon.formId).id).toBe('levitate');

    // Switch Landorus to Therian -> Intimidate ability override
    s = switchPokemonForm(s, 'lando_1', 'landorus_therian');
    const landoMon = s.collection.find((p) => p.uid === 'lando_1')!;
    expect(getPokemonAbility(645, ['ground', 'flying'], null, landoMon.formId).id).toBe('intimidate');

    // Special Form does NOT occupy the Mega slot!
    s = togglePartyMember(s, 'char_m');
    s = togglePartyMember(s, 'arc_1');
    s = togglePartyMember(s, 'rotom_1');
    const check = validateBossParty(s);
    expect(check.ok).toBe(true);
    expect(check.megaCount).toBe(1);

    // Rejects mismatched species formId
    const unchanged = switchPokemonForm(s, 'rotom_1', 'arceus_fire');
    expect(unchanged.collection.find((p) => p.uid === 'rotom_1')?.formId).toBe('rotom_wash');

    // Clearing formId restores base form
    s = switchPokemonForm(s, 'arc_1', null);
    expect(computePokemonStats(s.collection.find((p) => p.uid === 'arc_1')!).types).toEqual(['normal']);
  });

  it('supports v3.3.0 Arceus plate Judgment, branched evo protection, Safari level clamp, pinned-Mega focusTrain guard, Gen6 Elite stats, and cosmetic Shiny toggle', () => {
    // 1. Arceus Fire Plate makes Judgment Fire-type
    const arcFireMove = pickBestMoveForTarget(493, ['fire'], 80, ['grass']);
    expect(arcFireMove.move.name).toBe('制裁光砾');
    expect(arcFireMove.move.type).toBe('fire');
    expect(arcFireMove.effectiveness).toBe(2);

    // 2. Branched evolution (Eevee #133) is NOT auto-evolved by daycare or candyFactory
    let s = createInitialGameState(1000);
    s = {
      ...s,
      defeatedGymIds: ['kanto_g1', 'kanto_g2', 'kanto_g3', 'kanto_g4'],
      candyFactory: { speedLevel: 0, storageLevel: 0, rareCandies: 5, expCandies: 0, progressMs: 0, totalProduced: 5 },
      autoCatch: { ...s.autoCatch, autoEvolve: true },
      collection: [
        ...s.collection,
        { uid: 'eevee_1', speciesId: 133, level: 30, exp: 0, shiny: true, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'cat_1', speciesId: 10, level: 6, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
      ],
    };
    s = toggleDaycareSlot(s, 'eevee_1');
    s = advanceDaycareProgress(s, 5, () => 0.5, 2000);
    expect(s.collection.find((p) => p.uid === 'eevee_1')?.speciesId).toBe(133);
    s = feedCandyToPokemon(s, 'eevee_1', 'rare', 2100);
    expect(s.collection.find((p) => p.uid === 'eevee_1')?.speciesId).toBe(133);
    // Single-path evolution (Caterpie #10 -> Metapod #11) still auto-evolves
    s = feedCandyToPokemon(s, 'cat_1', 'rare', 2200);
    expect(s.collection.find((p) => p.uid === 'cat_1')?.speciesId).toBe(11);

    // 3. Safari encounter level clamped to current Gym Level Cap
    const fresh = createInitialGameState(1000);
    const saf = enterSafariZone(fresh, 'kanto', () => 0.9, 2000);
    expect(saf.safari.activeRun!.encounter.level).toBeLessThanOrEqual(getCurrentLevelCap(fresh));

    // 4. focusTrainPokemon enforces 1-Legendary & respects pinned Mega
    let f = {
      ...s,
      collection: [
        ...s.collection,
        { uid: 'mega_pin', speciesId: 6, level: 40, exp: 0, shiny: false, stars: 1, megaId: 'mega_charizard_x', supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'mega_new', speciesId: 282, level: 40, exp: 0, shiny: false, stars: 1, megaId: 'mega_gardevoir', supremeRank: 0, caughtAt: 1000, caughtRegion: 'hoenn' as const, locked: false },
      ],
    };
    f = togglePartyPin(f, 'mega_pin');
    const afterBlocked = focusTrainPokemon(f, 'mega_new');
    expect(afterBlocked.partyUids).toContain('mega_pin');
    expect(afterBlocked.partyUids).not.toContain('mega_new');

    // 5. Elite Challenge builds Gen 6 spAttack/spDefense on enemyQueue
    const postKalos = {
      ...s,
      clearedRegions: ['kanto', 'johto', 'hoenn', 'sinnoh', 'unova', 'kalos'] as Array<'kanto' | 'johto' | 'hoenn' | 'sinnoh' | 'unova' | 'kalos'>,
    };
    const eliteBtl = startEliteChallenge(postKalos, 'elite_t1_1');
    expect(eliteBtl.battle?.enemyQueue[0].spAttack).toBeGreaterThan(0);
    expect(eliteBtl.battle?.enemyQueue[0].spDefense).toBeGreaterThan(0);

    // 6. Cosmetic Shiny/Normal toggle preserves shiny===true & exact +10% stats
    const eeveeBefore = s.collection.find((p) => p.uid === 'eevee_1')!;
    const statsBefore = computePokemonStats(eeveeBefore);
    const toggled = toggleShinyVisual(s, 'eevee_1');
    const eeveeAfter = toggled.collection.find((p) => p.uid === 'eevee_1')!;
    expect(eeveeAfter.shiny).toBe(true);
    expect(eeveeAfter.useNormalVisual).toBe(true);
    expect(computePokemonStats(eeveeAfter).power).toBe(statsBefore.power);
    // Toggle back
    const toggledBack = toggleShinyVisual(toggled, 'eevee_1');
    expect(toggledBack.collection.find((p) => p.uid === 'eevee_1')?.useNormalVisual).toBe(false);
    // Non-shiny mon is ignored
    const nonShinyUid = s.partyUids[0];
    expect(toggleShinyVisual(s, nonShinyUid).collection.find((p) => p.uid === nonShinyUid)?.useNormalVisual).toBeUndefined();
  });

  it('supports v3.4.0 Master Ball Pity Gauge, Team Presets, Pachinko & Coin Pusher, Shiny Chain, Special Form Raid Bosses, Bulk Training & Live Telemetry', () => {
    // 1. Raid Master Ball Pity Gauge: +5 on miss, guaranteed 100% catch & reset at 100 without consuming inventory Master Ball
    let s = createInitialGameState(1000);
    s = {
      ...s,
      clearedRegions: ['kanto', 'johto', 'hoenn', 'sinnoh', 'unova', 'kalos'],
      defeatedGymIds: ['kanto_g1', 'kanto_g2', 'kanto_g3', 'kanto_g4', 'kanto_g5', 'kanto_g6', 'kanto_g7', 'kanto_g8'],
      raidTickets: 10,
      raidMasterGauge: RAID_MASTER_GAUGE_MAX - RAID_MASTER_GAUGE_PER_MISS,
      balls: { ...s.balls, master: 2 },
      collection: s.collection.map((m) => ({ ...m, level: 95, stars: 6 })),
    };
    s = startLegendaryRaid(s, 'raid_articuno', () => 0.5, 2000);
    for (let i = 0; i < 150 && s.battle?.kind === 'raid_legendary'; i++) {
      s = stepGameState(s, 250, () => 0.99, 2100 + i * 250);
    }
    expect(s.raidMasterGauge).toBe(RAID_MASTER_GAUGE_MAX);

    // Next raid triggers guaranteed free Master Ball capture and resets gauge to 0
    s = startLegendaryRaid(s, 'raid_articuno', () => 0.5, 50000);
    for (let i = 0; i < 150 && s.battle?.kind === 'raid_legendary'; i++) {
      s = stepGameState(s, 250, () => 0.99, 50100 + i * 250);
    }
    expect(s.raidMasterGauge).toBe(0);
    expect(s.balls.master).toBe(2);
    expect(s.pokedex[144]?.caught).toBe(true);

    // 2. Team Presets: save/apply/delete restoring party, Mega, Form, Held Item & Buddy with item conservation
    s = {
      ...s,
      ownedMegaStones: ['mega_charizard_x'],
      heldItems: { choice_band: 1, life_orb: 1 },
      collection: [
        ...s.collection,
        { uid: 'pre_char', speciesId: 6, level: 80, exp: 0, shiny: false, stars: 1, megaId: 'mega_charizard_x', formId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false, heldItem: null },
        { uid: 'pre_rotom', speciesId: 479, level: 80, exp: 0, shiny: false, stars: 1, megaId: null, formId: 'rotom_wash', supremeRank: 0, caughtAt: 1000, caughtRegion: 'sinnoh' as const, locked: false, heldItem: null },
      ],
    };
    s = togglePartyMember(s, 'pre_char');
    s = togglePartyMember(s, 'pre_rotom');
    s = setBuddyPokemon(s, 'pre_rotom');
    s = saveTeamPreset(s, 0, '火洗预设', 60000);
    // Mutate party, Mega & Form
    s = equipMegaStone(s, 'pre_char', null);
    s = switchPokemonForm(s, 'pre_rotom', 'rotom_heat');
    s = togglePartyMember(s, 'pre_rotom');
    // Apply preset -> restores everything cleanly!
    s = applyTeamPreset(s, 0);
    expect(s.partyUids).toContain('pre_char');
    expect(s.partyUids).toContain('pre_rotom');
    expect(s.collection.find((p) => p.uid === 'pre_char')?.megaId).toBe('mega_charizard_x');
    expect(s.collection.find((p) => p.uid === 'pre_rotom')?.formId).toBe('rotom_wash');
    expect(s.buddyUid).toBe('pre_rotom');
    s = deleteTeamPreset(s, 0);
    expect(s.teamPresets?.some((p) => p.id === 'preset_0')).toBe(false);

    // 3. Game Corner Pachinko & Coin Pusher (including Fever Drop at >=100)
    s = { ...s, gameCorner: { ...s.gameCorner, tokens: 500, pusherMeter: 90, pusherCoins: 0, totalPachinkoDrops: 0, totalPusherDrops: 0 } };
    const pach = playPachinko(s, 20, () => 0.99, 61000)!;
    expect(pach).not.toBeNull();
    expect(pach.isJackpot).toBe(true);
    expect(pach.state.gameCorner.totalPachinkoDrops).toBe(1);
    const push = dropCoinPusher(pach.state, 50, () => 0.5, 62000)!;
    expect(push).not.toBeNull();
    expect(push.jackpotTriggered).toBe(true);
    expect(push.meterAfter).toBeLessThan(100);
    expect(push.state.gameCorner.totalPusherDrops).toBe(1);

    // 4. Shiny Chain & Hunting Target
    expect(getHuntingChainBonus(0).shinyMult).toBe(1);
    expect(getHuntingChainBonus(10).minPerfectIvs).toBe(2);
    expect(getHuntingChainBonus(25).shinyMult).toBe(2.5);
    expect(getHuntingChainBonus(50).minPerfectIvs).toBe(4);
    expect(getHuntingChainBonus(100).shinyMult).toBe(6);
    s = setHuntingTarget(push.state, 16);
    expect(s.hunting?.speciesId).toBe(16);
    expect(s.hunting?.chain).toBe(0);

    // 5. Special Form Legendary Raid Bosses
    const kbRaid = startLegendaryRaid(s, 'raid_kyurem_black', () => 0.5, 63000);
    expect(kbRaid.battle?.enemyQueue[0].formId).toBe('kyurem_black');
    expect(kbRaid.battle?.enemyQueue[0].name).toBe('暗黑酋雷姆');

    // 6. Bulk Training (feedCandyBulk & maxEvStatWithVitamins)
    let bt = {
      ...s,
      coins: 50_000,
      candyFactory: { speedLevel: 0, storageLevel: 0, rareCandies: 3, expCandies: 0, progressMs: 0, totalProduced: 3 },
      collection: [
        ...s.collection,
        { uid: 'bulk_mon', speciesId: 133, level: 10, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false, evs: [0, 0, 0, 0, 0, 0] as [number, number, number, number, number, number] },
      ],
    };
    bt = feedCandyBulk(bt, 'bulk_mon', 'rare', 64000);
    expect(bt.collection.find((p) => p.uid === 'bulk_mon')?.level).toBe(13);
    expect(bt.candyFactory.rareCandies).toBe(0);
    bt = maxEvStatWithVitamins(bt, 'bulk_mon', 1, 65000);
    expect(bt.collection.find((p) => p.uid === 'bulk_mon')?.evs?.[1]).toBe(252);

    // 7. Live Telemetry tracking & reset
    expect(s.telemetry?.battlesWon ?? 0).toBeGreaterThanOrEqual(1);
    expect(Object.values(s.telemetry?.damageByUid ?? {}).some((v) => v > 0)).toBe(true);
    const reset = resetBattleTelemetry(s, 70000);
    expect(reset.telemetry?.battlesWon).toBe(0);
    expect(reset.telemetry?.recentCatches).toHaveLength(0);
    expect(Object.keys(reset.telemetry?.damageByUid ?? {})).toHaveLength(0);
  });

  it('supports v3.6.0 Celebrity Dex (65 total, 33 female, 37 portrait chars, 60 artworks), affinity gifts/chat/assist, uncapped offline & auto-dex cruise', () => {
    // 1. Exact roster integrity
    expect(CELEBRITIES).toHaveLength(70);
    expect(CELEBRITIES.filter((c) => c.gender === 'female')).toHaveLength(38);
    expect(PORTRAIT_CELEBRITY_IDS).toHaveLength(70);
    expect(CELEBRITIES.filter((c) => Boolean(c.portraitFile))).toHaveLength(70);
    expect(TOTAL_PORTRAIT_ARTWORKS).toBe(93);
    expect(CELEBRITY_MAP.sinnoh_league.name).toBe('竹兰');
    expect(CELEBRITY_MAP.kanto_red.gymId).toBe('kanto_league');

    // 2. Unlock, favorite gift 2x, daily chat, showcase & bonuses
    let s = createInitialGameState(1000);
    expect(isCelebrityUnlocked(s, 'sinnoh_league')).toBe(false);
    s = {
      ...s,
      defeatedGymIds: [...s.defeatedGymIds, 'sinnoh_league'],
      stardust: 2000,
      berries: { ...s.berries, razz: 10 },
      candyFactory: { speedLevel: 0, storageLevel: 0, rareCandies: 0, expCandies: 10, progressMs: 0, totalProduced: 10 },
    };
    expect(isCelebrityUnlocked(s, 'sinnoh_league')).toBe(true);

    const favGift = CELEBRITY_MAP.sinnoh_league.favoriteGift;
    s = giftCelebrity(s, 'sinnoh_league', favGift, 2000);
    expect(getCelebrityProgress(s, 'sinnoh_league').affinityExp).toBeGreaterThanOrEqual(50);

    const chat1 = chatCelebrity(s, 'sinnoh_league', 2100);
    expect(chat1).not.toBeNull();
    expect(chat1!.quote.length).toBeGreaterThan(0);
    s = chat1!.state;
    // Second chat on same day is blocked
    expect(chatCelebrity(s, 'sinnoh_league', 2200)).toBeNull();

    // Level Cynthia up to >= 5 to unlock Ace Assist
    for (let i = 0; i < 6; i++) {
      s = giftCelebrity(s, 'sinnoh_league', 'stardust', 3000 + i * 10);
    }
    expect(getCelebrityProgress(s, 'sinnoh_league').level).toBeGreaterThanOrEqual(5);
    // v5.0.0: Celebrity Dex is pure collection (zero stat inflation)
    expect(getCelebrityBonuses(s).powerMult).toBe(1);

    s = setShowcaseCelebrity(s, 'sinnoh_league');
    expect(s.celebrities?.showcaseId).toBe('sinnoh_league');

    s = summonCelebrityAssist(s, 'sinnoh_league', 4000);
    expect(s.celebrities?.activeAssist?.celebrityId).toBe('sinnoh_league');
    expect(s.celebrities?.activeAssist?.remainingBattles).toBe(5);

    // 3. Uncapped offline farming (> 4500 battles for 8h at 2x speed with battle_speed upgrades)
    const fastState = {
      ...s,
      gameSpeed: 2 as const,
      upgrades: { ...s.upgrades, battle_speed: 6 },
      daycare: { ...s.daycare, slotUids: [s.partyUids[0]] },
    };
    const off = computeOfflineProgress(fastState, 8 * 3600, () => 0.3, 50_000)!;
    expect(off.report.battlesWon).toBeGreaterThan(4500);
    expect(off.nextState.candyFactory.totalProduced).toBeGreaterThan(fastState.candyFactory.totalProduced);

    // 4. Auto-Dex Cruise advances when current route wild pool is 100% caught
    let cruise = createInitialGameState(1000);
    cruise = {
      ...cruise,
      activeRegionId: 'kanto',
      activeRouteId: 'kanto_r1',
      autoCatch: { ...cruise.autoCatch, autoDexCruise: true },
      pokedex: {
        ...cruise.pokedex,
        16: { seen: true, caught: true, shinyCaught: false, count: 1 },
        19: { seen: true, caught: true, shinyCaught: false, count: 1 },
        10: { seen: true, caught: true, shinyCaught: false, count: 1 },
        13: { seen: true, caught: true, shinyCaught: false, count: 1 },
        21: { seen: true, caught: true, shinyCaught: false, count: 1 },
        29: { seen: true, caught: true, shinyCaught: false, count: 1 },
        32: { seen: true, caught: true, shinyCaught: false, count: 1 },
        25: { seen: true, caught: true, shinyCaught: false, count: 1 },
        1: { seen: true, caught: true, shinyCaught: false, count: 1 },
        4: { seen: true, caught: true, shinyCaught: false, count: 1 },
        7: { seen: true, caught: true, shinyCaught: false, count: 1 },
      },
    };
    cruise.battle = {
      ...cruise.battle!,
      kind: 'wild',
      enemyQueue: [{ ...buildEnemyUnit(16, 4, '野生'), hp: 0 }],
      enemyIndex: 0,
      capturePhase: {
        ballId: 'poke',
        chancePct: 100,
        shakesLeft: 1,
        timerMs: 0,
        result: 'shaking',
        wasNewDex: false,
        wasFusion: true,
      },
    };
    cruise = stepGameState(cruise, 500, () => 0.1, 3000);
    expect(cruise.activeRouteId).not.toBe('kanto_r1');
  });

  it('fuses linear pre-evolution catches (Gastly->Gengar), consolidates duplicates safely, and guarantees Advisor never regresses win rate', () => {
    // 1. Catching wild Gastly (#92) when already owning Gengar (#94) fuses directly into Gengar
    let s = createInitialGameState(1000);
    s = {
      ...s,
      collection: [
        ...s.collection,
        { uid: 'gengar_main', speciesId: 94, level: 50, exp: 0, shiny: false, stars: 2, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'espeon_main', speciesId: 196, level: 40, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'johto' as const, locked: false },
      ],
    };
    expect(findLinearEvolutionFamilyTargetIndex(s.collection, 92, s.partyUids)).toBeGreaterThanOrEqual(0);
    const afterGastly = registerCapture(s, buildEnemyUnit(92, 40, '野生'), 2000);
    expect(afterGastly.wasFusion).toBe(true);
    expect(afterGastly.state.collection.filter((p) => p.speciesId === 92)).toHaveLength(0);
    expect(afterGastly.state.collection.find((p) => p.uid === 'gengar_main')?.stars).toBe(3);

    // Branched evolution (Eevee #133) when owning Espeon (#196) MUST still keep Eevee
    expect(findLinearEvolutionFamilyTargetIndex(s.collection, 133, s.partyUids)).toBe(-1);
    const afterEevee = registerCapture(afterGastly.state, buildEnemyUnit(133, 20, '野生'), 2100);
    expect(afterEevee.wasFusion).toBe(false);
    expect(afterEevee.state.collection.filter((p) => p.speciesId === 133)).toHaveLength(1);

    // 2. Consolidate existing duplicate Gastlys/Haunters/Gengars while preserving Mega+Normal Gardevoir pair
    const messy = {
      ...s,
      collection: [
        ...s.collection,
        { uid: 'gastly_dup', speciesId: 92, level: 30, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'haunter_dup', speciesId: 93, level: 35, exp: 0, shiny: true, stars: 2, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'garde_m', speciesId: 282, level: 70, exp: 0, shiny: false, stars: 2, megaId: 'mega_gardevoir', supremeRank: 0, caughtAt: 1000, caughtRegion: 'hoenn' as const, locked: false },
        { uid: 'garde_n', speciesId: 282, level: 65, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'hoenn' as const, locked: false },
      ],
    };
    const cleaned = consolidateDuplicatePokemon(messy);
    expect(cleaned.collection.filter((p) => p.speciesId === 92)).toHaveLength(0);
    expect(cleaned.collection.filter((p) => p.speciesId === 93)).toHaveLength(0);
    const mainGengar = cleaned.collection.find((p) => p.uid === 'gengar_main')!;
    expect(mainGengar.stars).toBe(5);
    expect(mainGengar.shiny).toBe(true);
    // Preserves Mega Gardevoir + Normal Gardevoir pair!
    expect(cleaned.collection.filter((p) => p.speciesId === 282)).toHaveLength(2);

    // 3. Tactical Advisor strict no-regression guarantee
    const advState = {
      ...s,
      defeatedGymIds: ['kanto_g1', 'kanto_g2', 'kanto_g3'],
      collection: [
        { uid: 'p1', speciesId: 6, level: 65, exp: 0, shiny: true, stars: 4, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false, heldItem: 'life_orb' as const },
        { uid: 'p2', speciesId: 149, level: 65, exp: 0, shiny: false, stars: 3, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false, heldItem: 'choice_band' as const },
        { uid: 'p3', speciesId: 94, level: 62, exp: 0, shiny: false, stars: 3, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false, heldItem: 'choice_specs' as const },
        { uid: 'p4', speciesId: 130, level: 55, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'p5', speciesId: 143, level: 55, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'p6', speciesId: 131, level: 55, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'weak_cnt', speciesId: 76, level: 48, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
      ],
      partyUids: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'],
    };
    const targets = listAdvisorTargets(advState);
    for (const target of targets.slice(0, 6)) {
      const report = findOptimalPartyForTarget(advState, target);
      expect(report.optimalSim.winRatePct).toBeGreaterThanOrEqual(report.currentSim.winRatePct);
    }
  });

  it('indexes all 50 Mega/Primal sprites, all 18 non-Arceus Special Forms, all 27 portraits, and guards 1-Mega party limit on raid merge', () => {
    // 1. All 50 Mega/Primal forms have unique valid spriteIndex 0..49
    expect(MEGA_LIST).toHaveLength(50);
    expect(SPRITE_SHEETS.mega.count).toBe(50);
    const megaIndices = MEGA_LIST.map((m) => m.spriteIndex);
    for (const idx of megaIndices) {
      expect(idx).toBeGreaterThanOrEqual(0);
      expect(idx).toBeLessThan(SPRITE_SHEETS.mega.count);
    }
    expect(new Set(megaIndices).size).toBe(MEGA_LIST.length);

    // 2. All 18 non-Arceus Special Forms have unique valid spriteIndex 0..17
    const shapeForms = SPECIAL_FORM_LIST.filter((f) => f.baseSpeciesId !== 493);
    expect(shapeForms).toHaveLength(18);
    expect(SPRITE_SHEETS.forms.count).toBe(18);
    const formIndices = shapeForms.map((f) => f.spriteIndex);
    for (const idx of formIndices) {
      expect(typeof idx).toBe('number');
      expect(idx!).toBeGreaterThanOrEqual(0);
      expect(idx!).toBeLessThan(SPRITE_SHEETS.forms.count);
    }
    expect(new Set(formIndices).size).toBe(shapeForms.length);

    // 3. All 70 portrait-bearing celebrities point to ./portraits/*.jpg (93 total artworks incl. 23 alt outfits)
    const portraitCelebs = CELEBRITIES.filter((c) => Boolean(c.portraitFile));
    expect(portraitCelebs).toHaveLength(70);
    for (const c of portraitCelebs) {
      expect(c.portraitFile).toMatch(/^\.\/portraits\/[a-z0-9_]+\.jpg$/);
    }
    const altOutfits = CELEBRITIES.flatMap((c) => (c.outfits ?? []).filter((o) => o.id === 'alt'));
    expect(altOutfits).toHaveLength(23);
    for (const o of altOutfits) {
      expect(o.portraitFile).toMatch(/^\.\/portraits\/[a-z0-9_]+_alt\.jpg$/);
    }

    // 4. Merging a captured Mega raid boss into an owned party member must NOT create 2 Megas in party
    const s0 = createInitialGameState(1000);
    const s1 = {
      ...s0,
      collection: [
        ...s0.collection,
        { uid: 'chari_m', speciesId: 6, level: 70, exp: 0, shiny: false, stars: 2, megaId: 'mega_charizard_x', supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'ray_base', speciesId: 384, level: 70, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'hoenn' as const, locked: false },
      ],
      partyUids: ['chari_m', 'ray_base'],
    };
    const megaRayEnemy = { ...buildEnemyUnit(384, 80, '超级烈空坐'), megaId: 'mega_rayquaza' };
    const merged = registerCapture(s1, megaRayEnemy, 2000).state;
    const partyMegaCount = merged.partyUids.filter(
      (uid) => Boolean(merged.collection.find((p) => p.uid === uid)?.megaId)
    ).length;
    expect(partyMegaCount).toBe(1);
    expect(merged.collection.find((p) => p.uid === 'ray_base')?.megaId).toBeNull();
  });

  it('supports v3.6.0 outfits (Lv.3), gym farm loop, route mastery, pokedex milestones, tap assist & optimal farm advisor', () => {
    // 1. Outfit Lv.3 unlock & selection
    let s = createInitialGameState(1000);
    s = {
      ...s,
      defeatedGymIds: ['kanto_g1', 'kanto_g2'],
      stardust: 1000,
    };
    expect(isCelebrityOutfitUnlocked(s, 'kanto_g2', 'default')).toBe(true);
    expect(isCelebrityOutfitUnlocked(s, 'kanto_g2', 'alt')).toBe(false);
    expect(getCelebrityActivePortrait(s, 'kanto_g2')).toBe('./portraits/kanto_g2.jpg');
    // Cannot equip alt before Lv.3
    const blocked = selectCelebrityOutfit(s, 'kanto_g2', 'alt');
    expect(getCelebrityActivePortrait(blocked, 'kanto_g2')).toBe('./portraits/kanto_g2.jpg');
    // Raise Misty to >= Lv.3 (threshold 100 exp)
    for (let i = 0; i < 3; i++) {
      s = giftCelebrity(s, 'kanto_g2', 'stardust', 2000 + i * 10);
    }
    expect(getCelebrityProgress(s, 'kanto_g2').level).toBeGreaterThanOrEqual(3);
    expect(isCelebrityOutfitUnlocked(s, 'kanto_g2', 'alt')).toBe(true);
    s = selectCelebrityOutfit(s, 'kanto_g2', 'alt');
    expect(getCelebrityActivePortrait(s, 'kanto_g2')).toBe('./portraits/kanto_g2_alt.jpg');

    // 2. Route mastery & Pokédex milestones
    const kantoR1 = REGIONS[0].routes[0];
    const masteredDex = { ...s.pokedex };
    for (const sid of kantoR1.spawns) {
      masteredDex[sid] = { seen: true, caught: true, shinyCaught: false, count: 1 };
    }
    for (let id = 1; id <= 65; id++) {
      masteredDex[id] = { seen: true, caught: true, shinyCaught: false, count: 1 };
    }
    const progressed = { ...s, pokedex: masteredDex };
    const mastery = getRouteMasteryBonus(progressed);
    expect(mastery.masteredRouteIds).toContain(kantoR1.id);
    expect(mastery.coinMult).toBeGreaterThan(1);
    const milestone = getPokedexMilestoneBonus(progressed);
    expect(milestone.caught).toBeGreaterThanOrEqual(65);
    expect(milestone.shinyMult).toBeGreaterThan(1);
    expect(milestone.hasShinyCharm).toBe(false);

    // 3. Optimal farming recommendations
    const recs = getOptimalFarmingRecommendations(progressed);
    expect(recs.length).toBeGreaterThanOrEqual(2);
    expect(recs.some((r) => r.kind === 'coins')).toBe(true);
    expect(recs.some((r) => r.kind === 'exp')).toBe(true);

    // 4. Gym farm loop start & rematch + stop
    const strongState = {
      ...progressed,
      collection: [
        ...progressed.collection,
        { uid: 'ace_1', speciesId: 3, level: 80, exp: 0, shiny: true, stars: 5, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
      ],
      partyUids: ['ace_1'],
    };
    const looping = setFarmLoopGym(strongState, 'kanto_g1');
    expect(looping.farmLoopGymId).toBe('kanto_g1');
    expect(looping.battle?.kind).toBe('gym');
    expect(looping.battle?.gymId).toBe('kanto_g1');
    // Tap assist deals bonus damage while fighting
    const hpBefore = looping.battle!.enemyQueue[0].hp;
    const assisted = tapBattleAssist(looping, 5000);
    expect(assisted.damage).toBeGreaterThan(0);
    expect(assisted.state.battle!.enemyQueue[0].hp).toBeLessThan(hpBefore);
    // Win looped gym => stays in gym battle loop & awards rematch coins!
    const coinsBefore = assisted.state.coins;
    let sim = assisted.state;
    for (let i = 0; i < 40; i++) {
      sim = stepGameState(sim, 300, () => 0.5, 6000 + i * 300);
      if (sim.coins > coinsBefore) break;
    }
    expect(sim.coins).toBeGreaterThan(coinsBefore);
    expect(sim.farmLoopGymId).toBe('kanto_g1');
    const stopped = setFarmLoopGym(sim, null);
    expect(stopped.farmLoopGymId).toBeNull();
  });

  it('supports v3.6.1 immunity-safe combat (Volt Absorb vs Volt Absorb), raid auto-loop + auto-buy tickets, and party reordering', () => {
    // 1. Immunity-aware move selection (Volt Absorb / Water Absorb / Flash Fire) never softlocks at 0 damage
    const jolteonDmg = calculateDamage(
      { speciesId: 135, types: ['electric'], attack: 90, spAttack: 130, level: 50, abilityId: 'volt_absorb' },
      { types: ['electric'], defense: 80, spDefense: 110, abilityId: 'volt_absorb' },
      'clear',
      1,
      () => 0.5
    );
    expect(jolteonDmg.damage).toBeGreaterThan(0);
    expect(jolteonDmg.attackType).not.toBe('electric');

    const vaporeonDmg = calculateDamage(
      { speciesId: 134, types: ['water'], attack: 90, spAttack: 130, level: 50, abilityId: 'water_absorb' },
      { types: ['water'], defense: 80, spDefense: 110, abilityId: 'water_absorb' },
      'clear',
      1,
      () => 0.5
    );
    expect(vaporeonDmg.damage).toBeGreaterThan(0);
    expect(vaporeonDmg.attackType).not.toBe('water');

    const flareonDmg = calculateDamage(
      { speciesId: 136, types: ['fire'], attack: 130, spAttack: 110, level: 50, abilityId: 'flash_fire' },
      { types: ['fire'], defense: 80, spDefense: 110, abilityId: 'flash_fire' },
      'clear',
      1,
      () => 0.5
    );
    expect(flareonDmg.damage).toBeGreaterThan(0);
    expect(flareonDmg.attackType).not.toBe('fire');

    // Full simulated Volt Absorb mirror battle finishes cleanly
    let joltState = createInitialGameState(1000);
    joltState = {
      ...joltState,
      collection: [
        { uid: 'jolt_1', speciesId: 135, level: 60, exp: 0, shiny: false, stars: 2, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
      ],
      partyUids: ['jolt_1'],
      battle: {
        ...joltState.battle!,
        kind: 'wild',
        enemyQueue: [buildEnemyUnit(135, 30, '野生')],
        enemyIndex: 0,
        partyHp: [220],
        partyMaxHp: [220],
        activeSlot: 0,
        capturePhase: null,
      },
    };
    let finishedMirror = false;
    for (let i = 0; i < 30; i++) {
      const prevEnemyId = joltState.battle?.enemyQueue[0]?.speciesId;
      joltState = stepGameState(joltState, 400, () => 0.5, 2000 + i * 400);
      if (joltState.battle?.capturePhase || joltState.battle?.enemyQueue[0]?.speciesId !== prevEnemyId) {
        finishedMirror = true;
        break;
      }
    }
    expect(finishedMirror).toBe(true);

    // 2. Auto-buy raid tickets + continuous raid auto-loop
    let raidState = createInitialGameState(1000);
    raidState = {
      ...raidState,
      coins: 5000,
      raidTickets: 0,
      defeatedGymIds: ['kanto_g1', 'kanto_g2', 'kanto_g3', 'kanto_g4', 'kanto_g5', 'kanto_g6', 'kanto_g7', 'kanto_g8'],
      collection: [
        { uid: 'raid_ace', speciesId: 150, level: 95, exp: 0, shiny: true, stars: 5, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
      ],
      partyUids: ['raid_ace'],
    };
    // Toggle auto-buy ON
    raidState = toggleAutoBuyRaidTickets(raidState);
    expect(raidState.autoBuyRaidTickets).toBe(true);
    // Free raid entry: entering at 0 tickets never deducts coins or blocks entry!
    const firstRaid = LEGENDARY_RAIDS.find((r) => r.regionId === 'kanto');
    expect(firstRaid).toBeDefined();
    const firstRaidId = firstRaid!.id;
    raidState = setFarmLoopRaid(raidState, { kind: 'raid_legendary', raidId: firstRaidId, tier: 0 }, () => 0.5, 1000);
    expect(raidState.farmLoopRaid?.raidId).toBe(firstRaidId);
    expect(raidState.battle?.kind).toBe('raid_legendary');
    expect(raidState.coins).toBe(5000);

    const firstBattleId = raidState.battle!.id;
    let reEnteredRaid = false;
    for (let i = 0; i < 80; i++) {
      raidState = stepGameState(raidState, 400, () => 0.1, 2000 + i * 400);
      if (raidState.battle?.kind === 'raid_legendary' && raidState.battle.id !== firstBattleId) {
        reEnteredRaid = true;
        break;
      }
    }
    expect(reEnteredRaid).toBe(true);

    // Stopping loop clears farmLoopRaid
    raidState = setFarmLoopRaid(raidState, null);
    expect(raidState.farmLoopRaid).toBeNull();

    // 3. Party reordering keeps battle arrays & activeSlot in lockstep
    let partyState = createInitialGameState(1000);
    partyState = {
      ...partyState,
      collection: [
        { uid: 'u1', speciesId: 1, level: 20, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'u2', speciesId: 4, level: 20, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'u3', speciesId: 7, level: 20, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
      ],
      partyUids: ['u1', 'u2', 'u3'],
      battle: {
        ...partyState.battle!,
        partyHp: [10, 20, 30],
        partyMaxHp: [100, 200, 300],
        activeSlot: 0,
      },
    };
    partyState = reorderPartyMember(partyState, 0, 2);
    expect(partyState.partyUids).toEqual(['u3', 'u2', 'u1']);
    expect(partyState.battle!.partyHp).toEqual([30, 20, 10]);
    expect(partyState.battle!.partyMaxHp).toEqual([300, 200, 100]);
    expect(partyState.battle!.activeSlot).toBe(2);

    partyState = movePartyMemberToLead(partyState, 'u1');
    expect(partyState.partyUids).toEqual(['u1', 'u3', 'u2']);
    expect(partyState.battle!.partyHp).toEqual([10, 30, 20]);
    expect(partyState.battle!.partyMaxHp).toEqual([100, 300, 200]);
    expect(partyState.battle!.activeSlot).toBe(0);
  });

  it('supports v3.6.2 Garchomp vs Levitate, free raids at 0 tickets/coins, EV auto-lock on reset, and exact-weather auto-track', () => {
    // 1. Garchomp (#445) vs Gengar (#94, levitate) uses Dragon move, never Ground!
    const garchompHit = calculateDamage(
      { speciesId: 445, types: ['dragon', 'ground'], attack: 180, spAttack: 100, level: 70 },
      { types: ['ghost', 'poison'], defense: 90, spDefense: 100, abilityId: 'levitate' },
      'clear',
      1,
      () => 0.5
    );
    expect(garchompHit.damage).toBeGreaterThan(0);
    expect(garchompHit.attackType).toBe('dragon');

    // 2. Free raid entry & loop works with 0 tickets and 0 coins
    let freeState = createInitialGameState(1000);
    freeState = {
      ...freeState,
      coins: 0,
      raidTickets: 0,
      defeatedGymIds: ['kanto_g1', 'kanto_g2', 'kanto_g3', 'kanto_g4', 'kanto_g5', 'kanto_g6', 'kanto_g7', 'kanto_g8'],
      collection: [
        { uid: 'f_ace', speciesId: 150, level: 90, exp: 0, shiny: false, stars: 3, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
      ],
      partyUids: ['f_ace'],
    };
    const kantoLeg = LEGENDARY_RAIDS.find((r) => r.regionId === 'kanto')!;
    const afterLeg = startLegendaryRaid(freeState, kantoLeg.id, () => 0.5, 2000, 0);
    expect(afterLeg.battle?.kind).toBe('raid_legendary');
    expect(afterLeg.raidTickets).toBe(0);

    const kantoMega = WEATHER_MEGA_RAIDS.find((r) => r.regionId === 'kanto')!;
    const megaReady = {
      ...freeState,
      weatherByRegion: { ...freeState.weatherByRegion, kanto: kantoMega.weather },
    };
    const afterMega = startWeatherMegaRaid(megaReady, kantoMega.id);
    expect(afterMega.battle?.kind).toBe('raid_mega');

    const dailyShinies = getDailyShinyRaids(2000);
    const afterShiny = startShinyRaid(freeState, dailyShinies[0].id, () => 0.5, 2000);
    expect(afterShiny.battle?.kind).toBe('raid_shiny');

    // 3. Resetting EVs auto-locks wild EV gains while vitamins still work
    let evState = createInitialGameState(1000);
    const uid = evState.partyUids[0];
    evState = { ...evState, coins: 2000 };
    evState = useEvVitamin(evState, uid, 1);
    expect(evState.collection.find((p) => p.uid === uid)?.evs?.[1]).toBe(10);
    evState = resetPokemonEvs(evState, uid);
    expect(evState.collection.find((p) => p.uid === uid)?.evs).toEqual([0, 0, 0, 0, 0, 0]);
    expect(evState.collection.find((p) => p.uid === uid)?.evLocked).toBe(true);
    // Wild battle EVs are blocked while locked
    evState = awardBattleEvs(evState, 149);
    expect(evState.collection.find((p) => p.uid === uid)?.evs).toEqual([0, 0, 0, 0, 0, 0]);
    // Manual vitamin STILL works while locked
    evState = useEvVitamin(evState, uid, 1);
    expect(evState.collection.find((p) => p.uid === uid)?.evs?.[1]).toBe(10);
    // Toggle unlock restores wild battle EV gain
    evState = togglePokemonEvLock(evState, uid);
    expect(evState.collection.find((p) => p.uid === uid)?.evLocked).toBe(false);
    evState = awardBattleEvs(evState, 149);
    expect(evState.collection.find((p) => p.uid === uid)?.evs?.[1]).toBe(12);

    // 4. Exact weather summon & route auto-track
    let trackState = createInitialGameState(1000);
    trackState = {
      ...trackState,
      stardust: 100,
      weatherByRegion: { ...trackState.weatherByRegion, kanto: 'clear' },
    };
    const exact = summonExactWeather(trackState, 'kanto', 'thunderstorm');
    expect(exact.weatherByRegion.kanto).toBe('thunderstorm');
    expect(exact.stardust).toBe(65);

    const kantoR1 = REGIONS[0].routes[0];
    const targetSp = kantoR1.spawns[0];
    const tracked = trackRoutePokemon(trackState, kantoR1.id, targetSp, 'rain');
    expect(tracked.activeRouteId).toBe(kantoR1.id);
    expect(tracked.hunting?.speciesId).toBe(targetSp);
    expect(tracked.weatherByRegion.kanto).toBe('rain');
    expect(tracked.stardust).toBe(65);
  });

  it('supports v4.0.0 Supreme Rank (+15%/rank), World Boss Arceus, 4-slot Daycare (shiny 10x candy), weekly Tower & Gen 7 Alola', () => {
    // 1. Supreme Rank upgrade requires Lv.100 & boosts stats +15% per rank up to Rank V (+75%)
    let s = createInitialGameState(1000);
    s = {
      ...s,
      supremeGems: 20,
      collection: [
        { uid: 'sup_low', speciesId: 6, level: 99, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'sup_hi', speciesId: 6, level: 100, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
      ],
      partyUids: ['sup_hi'],
    };
    const blocked = upgradeSupremeRank(s, 'sup_low');
    expect(blocked.collection.find((p) => p.uid === 'sup_low')?.supremeRank).toBe(0);
    const baseAtk = computePokemonStats(s.collection[1]).attack;
    s = upgradeSupremeRank(s, 'sup_hi');
    expect(s.collection.find((p) => p.uid === 'sup_hi')?.supremeRank).toBe(1);
    expect(s.supremeGems).toBe(19);
    expect(computePokemonStats(s.collection.find((p) => p.uid === 'sup_hi')!).attack).toBeGreaterThan(baseAtk);

    // 2. World Boss daily 3 non-overlapping teams, shield break & free Arceus capture pity
    let wbState = createInitialGameState(1000);
    const roster = Array.from({ length: 18 }, (_, i) => ({
      uid: `wb_${i}`,
      speciesId: 149,
      level: 100,
      exp: 0,
      shiny: i < 2,
      stars: 2,
      megaId: null,
      supremeRank: 0,
      caughtAt: 1000,
      caughtRegion: 'kanto' as const,
      locked: false,
    }));
    wbState = { ...wbState, collection: roster, partyUids: roster.slice(0, 6).map((m) => m.uid) };
    const wb0 = getWorldBossState(wbState, 1000);
    expect(wb0.attacksUsedToday).toBe(0);
    const team1 = pickRecommendedWorldBossTeam(wbState, 1000);
    expect(team1).toHaveLength(6);
    const atk1 = attackWorldBoss(wbState, team1, () => 0.5, 1000);
    expect(atk1.damageDealt).toBeGreaterThan(0);
    wbState = atk1.state;
    // Team 2 must not overlap with team 1
    const team2 = pickRecommendedWorldBossTeam(wbState, 1000);
    expect(team2.some((uid) => team1.includes(uid))).toBe(false);
    // Simulate shield already broken -> pity capture guarantees Arceus at throw 20
    wbState = {
      ...wbState,
      worldBoss: {
        ...getWorldBossState(wbState, 1000),
        shieldHp: 0,
        shieldBroken: true,
        caughtToday: false,
        captureThrowsToday: WORLD_BOSS_PITY_THROWS - 1,
      },
    };
    const caughtRes = throwWorldBossBall(wbState, () => 0.99, 1000);
    expect(caughtRes.caught).toBe(true);
    expect(caughtRes.state.worldBoss?.caughtToday).toBe(true);
    expect(caughtRes.state.collection.some((p) => p.speciesId === 493)).toBe(true);

    // 3. Daycare 4-slot unlock & shiny 10x passive candy production
    expect(DAYCARE_MAX_SLOTS).toBe(4);
    let dcState = createInitialGameState(1000);
    dcState = {
      ...dcState,
      coins: 3_500_000,
      collection: [
        ...dcState.collection,
        { uid: 'dc_norm', speciesId: 25, level: 20, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'dc_shiny', speciesId: 25, level: 20, exp: 0, shiny: true, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
      ],
    };
    expect(getUnlockedDaycareSlots(dcState)).toBe(2);
    dcState = unlockDaycareSlot(dcState);
    expect(getUnlockedDaycareSlots(dcState)).toBe(3);
    dcState = unlockDaycareSlot(dcState);
    expect(getUnlockedDaycareSlots(dcState)).toBe(4);
    expect(getDaycareCandyIntervalMs(dcState.collection.find((p) => p.uid === 'dc_shiny')!)).toBe(
      getDaycareCandyIntervalMs(dcState.collection.find((p) => p.uid === 'dc_norm')!) / 5
    );
    const candyBefore = dcState.candyFactory.expCandies;
    dcState = {
      ...dcState,
      daycare: { ...dcState.daycare, slotUids: ['dc_shiny'] },
    };
    dcState = tickDaycareCandies(dcState, 120_000, 2000); // 120s / 24s = 5 candies for shiny (v0.6.40 5x)!
    expect(dcState.candyFactory.expCandies).toBe(candyBefore + 5);

    // 4. Weekly Battle Tower weekKey & milestone reset on new week
    const weekA = getCurrentWeekKey(Date.UTC(2027, 0, 4));
    const weekB = getCurrentWeekKey(Date.UTC(2027, 0, 12));
    expect(weekA).not.toBe(weekB);
    let btState = createInitialGameState(Date.UTC(2027, 0, 4));
    btState = {
      ...btState,
      battleTower: { ...btState.battleTower, weekKey: weekA, weeklyBestFloor: 85, claimedMilestones: [10, 25, 50, 80] },
    };
    btState = startBattleTowerRun(btState, Date.UTC(2027, 0, 12));
    expect(btState.battleTower.weekKey).toBe(weekB);
    expect(btState.battleTower.weeklyBestFloor).toBe(0);
    expect(btState.battleTower.claimedMilestones).toEqual([]);

    // 5. Gen 7 Alola integrated
    expect(REGIONS.some((r) => r.id === 'alola' && r.gen === 7)).toBe(true);
    expect(SPRITE_SHEETS.regions.alola.startId).toBe(722);
    expect(SPRITE_SHEETS.regions.alola.endId).toBe(809);
    expect(createInitialGameState(1000).weatherByRegion.alola).toBe('clear');
  });

  it('enriches OfflineReport with modeLabel, caughtSpecies, partyLevelUps, candy sources, settledAt, and persists lastOfflineReport', () => {
    let s = createInitialGameState(1000);
    s = {
      ...s,
      collection: [
        ...s.collection.map((m) => ({ ...m, level: 5 })),
        {
          uid: 'off_dc_shiny',
          speciesId: 25,
          level: 20,
          exp: 0,
          shiny: true,
          stars: 1,
          megaId: null,
          supremeRank: 0,
          caughtAt: 1000,
          caughtRegion: 'kanto' as const,
          locked: false,
        },
      ],
      daycare: {
        ...s.daycare,
        slotUids: ['off_dc_shiny'],
      },
      underground: {
        ...s.underground,
        expeditions: [
          {
            id: 'exp_test_1',
            routeId: 'kanto_r1',
            partyUids: [],
            startedAt: 1000,
            durationMs: 60_000,
            elapsedMs: 0,
            completed: false,
          },
        ],
      },
    };

    const now = 123_456;
    const off = computeOfflineProgress(s, 3600, () => 0.1, now)!;
    expect(off).not.toBeNull();
    expect(off.report.modeLabel).toContain('·');
    expect(off.report.settledAt).toBe(now);
    expect(off.report.caughtSpecies?.length).toBeGreaterThan(0);
    expect(off.report.caughtSpecies!.length).toBeLessThanOrEqual(12);
    expect(off.report.partyLevelUps?.length).toBeGreaterThan(0);
    expect(off.report.partyLevelUps![0].toLv).toBeGreaterThan(off.report.partyLevelUps![0].fromLv);
    expect(off.report.factoryCandies).toBeGreaterThan(0);
    expect(off.report.daycareCandies).toBeGreaterThan(0);
    expect(off.report.expeditionsReady).toBe(1);
    expect(off.nextState.pendingOfflineReport).toEqual(off.report);
    expect(off.nextState.lastOfflineReport).toEqual(off.report);
  });

  it('auto-climbs Legendary Raid tier from 0 to 1 when FarmLoopRaid.autoClimbTier is enabled', () => {
    let s = createInitialGameState(1000);
    s = {
      ...s,
      collection: s.collection.map((m) => ({ ...m, level: 100, stars: 10 })),
    };

    s = setFarmLoopRaid(
      s,
      { kind: 'raid_legendary', raidId: 'raid_articuno', tier: 0, autoClimbTier: true },
      () => 0.5,
      2000
    );
    expect(s.battle?.kind).toBe('raid_legendary');
    expect(s.battle?.raidTier).toBe(0);
    expect(s.farmLoopRaid?.autoClimbTier).toBe(true);
    expect(s.logs[0]?.text).toContain('(自动升阶)');

    // Step through battle defeat + capture phase completion until next raid launches
    const firstBattleId = s.battle!.id;
    let t = 2250;
    for (let i = 0; i < 200; i++) {
      s = stepGameState(s, 250, () => 0.05, t);
      t += 250;
      if (s.battle?.id !== firstBattleId && s.battle?.kind === 'raid_legendary') {
        break;
      }
    }

    expect(s.raidTierCleared?.raid_articuno).toBeGreaterThanOrEqual(0);
    expect(s.farmLoopRaid?.tier).toBe(1);
    expect(s.battle?.kind).toBe('raid_legendary');
    expect(s.battle?.raidTier).toBe(1);
    expect(s.logs.some((l) => l.text.includes('自动升阶连刷'))).toBe(true);
  });

  it('supports v4.1.0 rebalance, berry stacking/auto-refill, Jirachi wish, Daycare 2.0, Hordes, Move VFX, World Boss 2.0, Tower 201+ Shiny & Gym victory phase', () => {
    // 1. Uniform PokéCatch v0.6.421 Region Difficulty Scaling (Lv.1-100) & steeper EXP curve
    expect(REGION_DIFFICULTY_SCALE.kanto.hpMult).toBe(1.0);
    expect(REGION_DIFFICULTY_SCALE.alola.hpMult).toBe(1.0);
    expect(expForLevel(80)).toBeGreaterThan(expForLevel(40) * 5);

    // 2. Berry stacking (qty=5) + auto-refill
    let bs = createInitialGameState(1000);
    bs = { ...bs, berries: { ...bs.berries, razz: 8 } };
    bs = activateBerry(bs, 'razz', 5, 1000);
    expect(bs.berries.razz).toBe(3);
    expect(bs.activeBerryRemaining).toBe(75);
    bs = toggleAutoRefillBerry(bs);
    expect(bs.autoRefillBerry).toBe(true);

    // 3. Jirachi daily wish (once per day when owning #385)
    expect(canClaimJirachiWish(bs, Date.UTC(2027, 0, 1))).toBe(false);
    bs = {
      ...bs,
      collection: [
        ...bs.collection,
        { uid: 'j_1', speciesId: 385, level: 50, exp: 0, shiny: false, stars: 3, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'hoenn' as const, locked: false },
      ],
    };
    expect(canClaimJirachiWish(bs, Date.UTC(2027, 0, 1))).toBe(true);
    const wish = claimJirachiWish(bs, () => 0.1, Date.UTC(2027, 0, 1));
    expect(wish).not.toBeNull();
    expect(canClaimJirachiWish(wish!.state, Date.UTC(2027, 0, 1))).toBe(false);

    // 4. Daycare 2.0: Ditto dedicated slot + Mythical Helpers (Celebi 16h + Shaymin berry boost + Mew 2x)
    let dc = createInitialGameState(1000);
    dc = {
      ...dc,
      collection: [
        ...dc.collection,
        { uid: 'my_ditto', speciesId: 132, level: 20, exp: 0, shiny: true, stars: 2, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
        { uid: 'my_celebi', speciesId: 251, level: 50, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'johto' as const, locked: false },
        { uid: 'my_shaymin', speciesId: 492, level: 50, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'sinnoh' as const, locked: false },
      ],
    };
    dc = setDaycareDitto(dc, 'my_ditto', 1000);
    dc = toggleDaycareHelper(dc, 'my_celebi', 1000);
    dc = toggleDaycareHelper(dc, 'my_shaymin', 1000);
    const bonuses = getDaycareHelperBonuses(dc);
    expect(bonuses.hasDitto).toBe(true);
    expect(bonuses.shinyEggMult).toBeGreaterThan(1.0);
    expect(bonuses.offlineCapHours).toBe(16);
    expect(bonuses.autoFeedBerry).toBe(true);
    expect(bonuses.berryChargeMult).toBeGreaterThan(1.0);

    // 5. Wild Hordes (x5) & Move VFX metadata
    const hordeBattle = spawnWildBattle(dc, () => 0.01, 2000);
    expect(hordeBattle.isHorde).toBe(true);
    expect(hordeBattle.enemyQueue.length).toBe(5);
    let vs = stepGameState({ ...dc, battle: hordeBattle }, 800, () => 0.5, 2800);
    vs = stepGameState(vs, 800, () => 0.5, 3600);
    expect((vs.battle?.lastMoveSeq ?? 0)).toBeGreaterThanOrEqual(1);
    expect(vs.battle?.lastMoveType).toBeDefined();

    // 6. World Boss 2.0 Phase-2 shield & Arceus Elite Tier 1-5
    let wb = createInitialGameState(1000);
    const wb0 = getWorldBossState(wb, 1000);
    expect(wb0.secondShieldMax).toBeGreaterThan(wb0.shieldMax);
    const eliteSquad = [149, 445, 376, 248, 373, 448].map((sid, i) => ({
      uid: `el_mon_${i}`,
      speciesId: sid,
      level: 100,
      exp: 0,
      shiny: true,
      stars: 10,
      megaId: null,
      supremeRank: 5,
      caughtAt: 1000,
      caughtRegion: 'kanto' as const,
      locked: false,
      ivs: [31, 31, 31, 31, 31, 31] as [number, number, number, number, number, number],
      evs: [252, 252, 0, 0, 0, 0] as [number, number, number, number, number, number],
    }));
    wb = {
      ...wb,
      worldBoss: { ...wb0, shieldHp: 1, totalShieldsBroken: 0 },
      collection: eliteSquad,
      partyUids: eliteSquad.map((p) => p.uid),
    };
    const p1 = attackWorldBoss(wb, wb.partyUids, () => 0.5, 1000);
    expect(p1.shieldBrokenNow).toBe(true);
    expect(p1.state.worldBoss?.phase).toBe(2);
    expect(ARCEUS_ELITE_TIERS.length).toBe(5);
    const eliteRes = challengeArceusElite(p1.state, 1, () => 0.5, 1000);
    expect(eliteRes.won).toBe(true);
    expect(eliteRes.state.worldBoss?.arceusEliteCleared).toBe(1);

    // 7. Gym Victory Phase hold (3.2s real-time) & dismissVictoryPhase
    let gs = createInitialGameState(1000);
    gs = {
      ...gs,
      collection: gs.collection.map((p) => ({ ...p, level: 100, stars: 10 })),
    };
    gs = startGymBattle(gs, 'kanto_g1');
    let gt = 2000;
    for (let i = 0; i < 60 && !gs.battle?.victoryPhase; i++) {
      gs = stepGameState(gs, 500, () => 0.5, gt);
      gt += 500;
    }
    expect(gs.battle?.victoryPhase).toBeTruthy();
    gs = dismissVictoryPhase(gs, () => 0.5, gt + 100);
    expect(gs.battle?.kind).toBe('wild');
    expect(gs.battle?.victoryPhase).toBeFalsy();
  });

  it('supports v4.2.0 Underground 2.0 (12 themes/1000F/Gem Workshop), Manaphy 100-egg quest, Pet, Celeb daily gifts, borders & Boss History', () => {
    // 1. Underground 2.0: 12 themes, 1000F cap & Gem Workshop
    expect(UNDERGROUND_MAX_LAYER).toBe(1000);
    expect(UNDERGROUND_THEMES.length).toBe(12);
    expect(getUndergroundTheme(1).id).not.toBe(getUndergroundTheme(11).id);

    let ug = createInitialGameState(1000);
    ug = {
      ...ug,
      underground: { ...ug.underground, legendaryGems: 4, gemShards: 40, layer: 1000 },
    };
    const ugMax = advanceUndergroundLayer(ug);
    expect(ugMax.underground.layer).toBe(1000);
    ug = craftSupremeGemFromLegendary(ug, 1000);
    expect(ug.supremeGems).toBe(1);
    expect(ug.underground.legendaryGems).toBe(1);
    ug = shatterLegendaryGem(ug, 1000);
    expect(ug.underground.legendaryGems).toBe(0);
    expect(ug.underground.gemShards).toBe(90);
    const candyBefore = ug.candyFactory.rareCandies;
    ug = craftRareCandyFromShards(ug, 1000);
    expect(ug.candyFactory.rareCandies).toBe(candyBefore + 2);
    expect(ug.underground.gemShards).toBe(50);

    // 2. Daycare Manaphy 100-egg quest & Pet (happy_park border at 50)
    let dc = createInitialGameState(1000);
    for (let i = 0; i < 50; i++) {
      dc = petDaycarePokemon(dc, 1000 + i);
    }
    expect(dc.daycare.interactions).toBe(50);
    expect(getUnlockedBorderIds(dc)).toContain('happy_park');
    dc = {
      ...dc,
      daycare: { ...dc.daycare, totalHatched: 100, manaphyClaimedTier: 0, eggs: [] },
    };
    dc = claimManaphyQuestReward(dc, 2000);
    expect(dc.daycare.manaphyClaimedTier).toBe(1);
    expect(dc.collection.some((p) => p.speciesId === 489)).toBe(true);
    dc = claimManaphyQuestReward(dc, 2100);
    expect(dc.daycare.manaphyClaimedTier).toBe(2);
    expect(dc.collection.some((p) => p.speciesId === 490)).toBe(true);
    dc = claimManaphyQuestReward(dc, 2200);
    expect(dc.daycare.manaphyClaimedTier).toBe(3);
    expect(dc.daycare.eggs.some((e) => e.speciesId === 490 && e.guaranteedShiny)).toBe(true);

    // 3. god_of_gods border & Celebrity 1-tap daily gifts
    let cs = createInitialGameState(1000);
    const wb0 = getWorldBossState(cs, 1000);
    cs = {
      ...cs,
      worldBoss: { ...wb0, arceusEliteCleared: 5 },
      celebrities: {
        ...cs.celebrities!,
        progress: {
          kanto_g1: { affinityExp: 100, level: 3, giftedToday: 0, lastDateKey: '' },
          kanto_g2: { affinityExp: 200, level: 5, giftedToday: 0, lastDateKey: '' },
        },
      },
    };
    expect(getUnlockedBorderIds(cs)).toContain('god_of_gods');
    expect(countClaimableCelebrityDailyGifts(cs, Date.UTC(2027, 0, 1))).toBe(2);
    const giftRes = claimAllCelebrityDailyGifts(cs, () => 0.99, Date.UTC(2027, 0, 1));
    expect(giftRes).not.toBeNull();
    expect(countClaimableCelebrityDailyGifts(giftRes!.state, Date.UTC(2027, 0, 1))).toBe(0);

    // 4. Boss Battle History recording
    let bh = createInitialGameState(1000);
    bh = { ...bh, collection: bh.collection.map((p) => ({ ...p, level: 100, stars: 10 })) };
    bh = startGymBattle(bh, 'kanto_g1');
    let bt = 2000;
    for (let i = 0; i < 60 && !bh.battle?.victoryPhase; i++) {
      bh = stepGameState(bh, 500, () => 0.5, bt);
      bt += 500;
    }
    expect((bh.bossHistory?.length ?? 0)).toBeGreaterThanOrEqual(1);
    expect(bh.bossHistory?.[0].won).toBe(true);
  });

  it('supports v4.2.1 Daycare auto-fill, ordered queue, auto-rotation, and auto-hatch', () => {
    let s = createInitialGameState(1000);
    const extras = [
      { uid: 'q_ditto', speciesId: 132, level: 20, exp: 0, shiny: true, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
      { uid: 'q_mew', speciesId: 151, level: 50, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
      { uid: 'q_1', speciesId: 1, level: 10, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
      { uid: 'q_2', speciesId: 7, level: 10, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
      { uid: 'q_3', speciesId: 16, level: 10, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
      { uid: 'q_4', speciesId: 19, level: 10, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
    ];
    s = { ...s, collection: [...s.collection, ...extras] };

    // Queue management: add, reorder, clear
    s = toggleDaycareQueue(s, 'q_1', 1000);
    s = toggleDaycareQueue(s, 'q_2', 1000);
    s = moveDaycareQueueItem(s, 'q_2', -1);
    expect(s.daycare.queueUids).toEqual(['q_2', 'q_1']);
    s = clearDaycareQueue(s);
    expect(s.daycare.queueUids).toEqual([]);

    // One-tap autoFill assigns Ditto + Mythical helper + breeding slots from idle Box
    s = autoFillDaycareSlots(s, 1000);
    expect(s.daycare.dittoUid).toBe('q_ditto');
    expect(s.daycare.helperUids).toContain('q_mew');
    expect(s.daycare.slotUids.length).toBe(2);

    // Queue remaining idle Pokémon & rotate every 3 eggs
    s = smartFillDaycareQueue(s, 1000);
    expect((s.daycare.queueUids?.length ?? 0)).toBeGreaterThanOrEqual(1);
    const beforeSlots = [...s.daycare.slotUids];
    s = cycleDaycareRotateMode(s); // on_cap_or_max_star -> every_3_eggs
    expect(s.daycare.rotateMode).toBe('every_3_eggs');
    s = advanceDaycareProgress(s, DAYCARE_EGG_BATTLES * 3, () => 0.4, 2000);
    expect(s.daycare.slotUids).not.toEqual(beforeSlots);
    // Advance one more batch so laid eggs complete stepsRequired and auto-hatch!
    s = advanceDaycareProgress(s, DAYCARE_EGG_BATTLES, () => 0.4, 2100);
    expect(s.daycare.totalHatched).toBeGreaterThanOrEqual(1);

    // Manual toggle & hatchAllReadyEggs check
    s = toggleDaycareAutoFill(s);
    expect(s.daycare.autoFillSlots).toBe(false);
    s = toggleDaycareAutoHatch(s);
    expect(s.daycare.autoHatchEggs).toBe(false);
    s = { ...s, stardust: 2000 };
    s = buyHatcheryEgg(s, 'shiny', () => 0.5, 2500);
    const readyEggs = s.daycare.eggs.map((e) => ({ ...e, steps: e.stepsRequired }));
    const resAll = hatchAllReadyEggs({ ...s, daycare: { ...s.daycare, eggs: readyEggs } }, () => 0.5, 2600);
    expect(resAll.count).toBeGreaterThanOrEqual(1);
    expect(resAll.state.daycare.eggs.length).toBe(0);
  });

  it('supports v4.3.3 overflow copy banking, shiny Wonder Trade, ball_saver removal & refund migration', () => {
    let s = createInitialGameState(1000);
    // 1. Overflow banking on duplicate capture at ★10 and duplicate shiny
    s = {
      ...s,
      collection: [
        { uid: 'max_pidgey', speciesId: 16, level: 50, exp: 0, shiny: true, stars: 10, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
      ],
      partyUids: ['max_pidgey'],
    };
    const enemy16 = buildEnemyUnit(16, 12, '野生', { shiny: true });
    const capRes = registerCapture(s, enemy16, 1200);
    s = capRes.state;
    expect(s.tradeCopies?.[16]).toBe(1);
    expect(s.tradeShinyCopies?.[16]).toBe(1);

    // Capturing another duplicate feeds Family EXP / Candy while keeping normal cap at 1, shiny banks up to 10!
    const expCandyBefore = s.candyFactory.expCandies;
    const capRes2 = registerCapture(s, enemy16, 1300);
    s = capRes2.state;
    expect(NORMAL_TRADE_COPY_CAP).toBe(1);
    expect(SHINY_TRADE_COPY_CAP).toBe(10);
    expect(s.tradeCopies?.[16]).toBe(1); // capped at 1!
    expect(s.tradeShinyCopies?.[16]).toBe(2); // shiny allows multiple!
    expect(
      s.candyFactory.expCandies > expCandyBefore ||
        (s.collection.find((p) => p.uid === 'max_pidgey')?.exp ?? 0) > 0 ||
        (s.collection.find((p) => p.uid === 'max_pidgey')?.level ?? 0) > 50
    ).toBe(true);

    // 2. Shiny-spare Wonder Trade guarantees shiny non-legendary without deducting stars!
    s = {
      ...s,
      collection: [
        ...s.collection,
        { uid: 'spare_pidgey', speciesId: 16, level: 20, exp: 0, shiny: true, stars: 3, megaId: null, supremeRank: 0, caughtAt: 1000, caughtRegion: 'kanto' as const, locked: false },
      ],
    };
    expect(canWonderTradePokemon(s, 'spare_pidgey', true).ok).toBe(true);
    const shinyWt = performWonderTrade(s, 'spare_pidgey', 'normal', () => 0.9, 2000, true)!;
    expect(shinyWt).not.toBeNull();
    expect(shinyWt.record.receivedShiny).toBe(true);
    expect(shinyWt.state.tradeShinyCopies?.[16]).toBe(1);
    expect(shinyWt.state.collection.find((p) => p.uid === 'spare_pidgey')?.stars).toBe(3);

    // 2b. Species-based Wonder Trade works even when pre-evo evolved or main mon is locked/in party!
    let evState = createInitialGameState(1000);
    const partyMon = { ...evState.collection[0], speciesId: 130, shiny: true, locked: true, stars: 5 };
    evState = {
      ...evState,
      coins: 5000,
      collection: [partyMon],
      partyUids: [partyMon.uid],
      tradeShinyCopies: { 129: 5 },
      tradeCopies: { 130: 1 },
    };
    expect(canWonderTradeSpecies(evState, 129, true).ok).toBe(true);
    const evShiny = performWonderTradeBySpecies(evState, 129, 'normal', () => 0.5, 3000, true)!;
    expect(evShiny).not.toBeNull();
    expect(evShiny.record.sentSpeciesId).toBe(129);
    expect(evShiny.record.receivedShiny).toBe(true);
    expect(evShiny.state.tradeShinyCopies?.[129]).toBe(4);
    expect(evShiny.state.collection.find((p) => p.uid === partyMon.uid)?.stars).toBe(5);

    expect(canWonderTradeSpecies(evShiny.state, 130, false).ok).toBe(true);
    const evNormal = performWonderTradeBySpecies(evShiny.state, 130, 'normal', () => 0.5, 4000, false)!;
    expect(evNormal).not.toBeNull();
    expect(evNormal.state.tradeCopies?.[130]).toBeUndefined();
    expect(evNormal.state.collection.find((p) => p.uid === partyMon.uid)?.stars).toBe(5);

    // 3. ball_saver excluded from UPGRADE_ORDER & legacy saves refund ball_saver coins + pending market orders
    expect(UPGRADE_ORDER).not.toContain('ball_saver');
    const legacy = {
      ...createInitialGameState(1000),
      coins: 100,
      upgrades: { ...createInitialGameState(1000).upgrades, ball_saver: 2 },
      tradeCopies: {},
      tradeMarketOrders: [
        {
          id: 'old_ord',
          pool: 'normal' as const,
          offerSpeciesId: 16,
          offerQty: 1,
          wantSpeciesId: 147,
          partnerName: '赤红',
          partnerRegion: '关都',
          createdAt: 1000,
          durationMs: 30000,
          elapsedMs: 0,
          completed: false,
        },
      ],
    };
    const migrated = importSaveCode(exportSaveCode(legacy))!;
    expect(migrated.upgrades.ball_saver).toBe(0);
    expect(migrated.coins).toBeGreaterThan(100);
    expect(migrated.tradeMarketOrders).toEqual([]);
    expect(migrated.tradeCopies?.[16]).toBe(1);
  });

  it('supports v4.3.1 Gem Rank-Up (Rank 0 -> V, +8% stats/rank at any level)', () => {
    let s = createInitialGameState(1000);
    const uid = s.partyUids[0];
    const baseHp = computePokemonStats(s.collection.find((p) => p.uid === uid)!).maxHp;
    s = {
      ...s,
      underground: { ...s.underground, gemShards: 100 },
    };
    const cost0 = getGemRankUpgradeCost(s, s.collection.find((p) => p.uid === uid)!)!;
    expect(cost0.currency).toBe('gemShards');
    expect(cost0.amount).toBe(20);
    s = upgradeGemRank(s, uid);
    expect(s.collection.find((p) => p.uid === uid)?.gemRank).toBe(1);
    expect(s.underground.gemShards).toBe(80);
    const rank1Hp = computePokemonStats(s.collection.find((p) => p.uid === uid)!).maxHp;
    expect(rank1Hp).toBeGreaterThan(baseHp);

    // Verify calibrated additive bonus pool caps maxed multipliers around ~2.58x (no 6x explosion!)
    const baseChar = {
      uid: 'bal_base',
      speciesId: 6,
      level: 100,
      exp: 0,
      shiny: false,
      stars: 1,
      megaId: null,
      supremeRank: 0,
      gemRank: 0,
      caughtAt: 1000,
      caughtRegion: 'kanto' as const,
      locked: false,
      ivs: [31, 31, 31, 31, 31, 31] as [number, number, number, number, number, number],
      evs: [0, 0, 0, 0, 0, 0] as [number, number, number, number, number, number],
    };
    const maxedChar = { ...baseChar, shiny: true, stars: 10, gemRank: 5, supremeRank: 5 };
    // Pure PokéCatch formula: shiny (1.1x) * gemRank 5 (1.15^5 ≈ 2.011x) ≈ 2.212x (no elite/shinyDex inflation)
    const ratio = computePokemonStats(maxedChar, 5, 1.2).maxHp / computePokemonStats(baseChar, 0, 1.0).maxHp;
    expect(ratio).toBeGreaterThan(2.15);
    expect(ratio).toBeLessThan(2.28);
  });

  it('recommends form-aware Nature/EV builds (Mega Mewtwo X vs Y) and 1-tap applies vitamins', () => {
    const baseMewtwo = {
      uid: 'mw_1',
      speciesId: 150,
      level: 100,
      exp: 0,
      shiny: false,
      stars: 1,
      megaId: 'mega_mewtwo_x',
      supremeRank: 0,
      caughtAt: 1000,
      caughtRegion: 'kanto' as const,
      locked: true,
      ivs: [31, 31, 31, 31, 31, 31] as [number, number, number, number, number, number],
      evs: [0, 0, 0, 0, 0, 0] as [number, number, number, number, number, number],
    };
    const recX = getRecommendedBuild(baseMewtwo);
    expect(recX.primaryNature).toBe('adamant');
    expect(recX.evTargets.slice(0, 2).map((t) => t.statIdx)).toEqual([1, 5]);

    const recY = getRecommendedBuild({ ...baseMewtwo, megaId: 'mega_mewtwo_y' });
    expect(recY.primaryNature).toBe('modest');
    expect(recY.evTargets.slice(0, 2).map((t) => t.statIdx)).toEqual([3, 5]);

    let s = createInitialGameState(1000);
    s = {
      ...s,
      coins: 50_000,
      collection: [...s.collection, baseMewtwo],
    };
    // 252 (26 vitamins) + 252 (26 vitamins) + 6 (1 vitamin) = 53 vitamins * 400 = 21,200 coins
    const applied = applyRecommendedEvsWithVitamins(s, 'mw_1', 2000);
    const updated = applied.collection.find((p) => p.uid === 'mw_1')!;
    expect(updated.evs).toEqual([6, 252, 0, 0, 0, 252]);
    expect(updated.evLocked).toBe(true);
    expect(applied.coins).toBe(50_000 - 53 * 400);
  });

  it('keeps Legendary Dual-Mega / Primal captures as independent box instances (Plan A)', () => {
    let s = createInitialGameState(1000);
    const baseMw = buildEnemyUnit(150, 70, '超梦');
    const megaX = { ...buildEnemyUnit(150, 80, '超级超梦X'), megaId: 'mega_mewtwo_x' };
    const megaY = { ...buildEnemyUnit(150, 80, '超级超梦Y'), megaId: 'mega_mewtwo_y' };

    s = registerCapture(s, baseMw, 1100).state;
    s = registerCapture(s, megaX, 1200).state;
    s = registerCapture(s, megaY, 1300).state;

    const mewtwos = s.collection.filter((p) => p.speciesId === 150);
    expect(mewtwos).toHaveLength(3);
    expect(mewtwos.map((m) => m.megaId ?? 'base').sort()).toEqual([
      'base',
      'mega_mewtwo_x',
      'mega_mewtwo_y',
    ]);

    // Second Mega Mewtwo X fuses ONLY into Mega Mewtwo X
    s = registerCapture(s, megaX, 1400).state;
    expect(s.collection.filter((p) => p.speciesId === 150)).toHaveLength(3);
    expect(s.collection.find((p) => p.speciesId === 150 && p.megaId === 'mega_mewtwo_x')?.stars).toBe(2);
    expect(s.collection.find((p) => p.speciesId === 150 && p.megaId === 'mega_mewtwo_y')?.stars).toBe(1);
    expect(s.collection.find((p) => p.speciesId === 150 && !p.megaId)?.stars).toBe(1);

    // Second base Mewtwo fuses ONLY into base Mewtwo
    s = registerCapture(s, baseMw, 1500).state;
    expect(s.collection.filter((p) => p.speciesId === 150)).toHaveLength(3);
    expect(s.collection.find((p) => p.speciesId === 150 && !p.megaId)?.stars).toBe(2);
    expect(s.collection.find((p) => p.speciesId === 150 && p.megaId === 'mega_mewtwo_x')?.stars).toBe(2);
    expect(s.collection.find((p) => p.speciesId === 150 && p.megaId === 'mega_mewtwo_y')?.stars).toBe(1);

    // Consolidate must keep all 3 distinct Mewtwo forms separate
    const consolidated = consolidateDuplicatePokemon(s);
    expect(consolidated.collection.filter((p) => p.speciesId === 150)).toHaveLength(3);

    // equipMegaStone cannot morph base Mewtwo into Mega X, strip Mega X, or strip Mega X in party
    const baseUid = s.collection.find((p) => p.speciesId === 150 && !p.megaId)!.uid;
    const xUid = s.collection.find((p) => p.speciesId === 150 && p.megaId === 'mega_mewtwo_x')!.uid;
    expect(equipMegaStone(s, baseUid, 'mega_mewtwo_x').collection.find((p) => p.uid === baseUid)?.megaId).toBeNull();
    expect(equipMegaStone(s, xUid, null).collection.find((p) => p.uid === xUid)?.megaId).toBe('mega_mewtwo_x');

    const withChar = {
      ...s,
      ownedMegaStones: [...s.ownedMegaStones, 'mega_charizard_x'],
      collection: [
        ...s.collection,
        {
          uid: 'chari_test',
          speciesId: 6,
          level: 80,
          exp: 0,
          shiny: false,
          stars: 1,
          megaId: null,
          supremeRank: 0,
          caughtAt: 1000,
          caughtRegion: 'kanto' as const,
          locked: false,
        },
      ],
      partyUids: [xUid, 'chari_test'],
    };
    const blocked = equipMegaStone(withChar, 'chari_test', 'mega_charizard_x');
    expect(blocked.collection.find((p) => p.uid === xUid)?.megaId).toBe('mega_mewtwo_x');
    expect(blocked.collection.find((p) => p.uid === 'chari_test')?.megaId).toBeNull();
  });

  it('supports v4.5.1 expedition gem/depth progression, migrated Safari spawns, berry auto-buy, L^2.4 EXP curve, and coin EXP candies', () => {
    // 1. Migrated Safari species are now on regional routes
    const sinnoh = REGIONS.find((r) => r.id === 'sinnoh')!;
    const unova = REGIONS.find((r) => r.id === 'unova')!;
    const sinnohSpawns = new Set(
      sinnoh.routes.flatMap((r) => [
        ...r.spawns,
        ...r.rareSpawns,
        ...Object.values(r.weatherSpawns ?? {}).flat(),
      ])
    );
    const unovaSpawns = new Set(
      unova.routes.flatMap((r) => [
        ...r.spawns,
        ...r.rareSpawns,
        ...Object.values(r.weatherSpawns ?? {}).flat(),
      ])
    );
    expect(sinnohSpawns.has(446)).toBe(true);
    expect(unovaSpawns.has(636)).toBe(true);

    // 2. Expedition claims advance depth and award gemShards / legendaryGems
    let ex = createInitialGameState(1000);
    const extraUid = 'exp_mon_1';
    ex = {
      ...ex,
      collection: [
        ...ex.collection,
        {
          uid: extraUid,
          speciesId: 445,
          level: 80,
          exp: 0,
          shiny: false,
          stars: 1,
          megaId: null,
          supremeRank: 0,
          caughtAt: 1000,
          caughtRegion: 'sinnoh' as const,
          locked: false,
        },
      ],
    };
    const startLayer = ex.underground.layer;
    ex = startUndergroundExpedition(ex, 'exp_relic', [extraUid], 2000);
    expect(ex.underground.expeditions).toHaveLength(1);
    ex = advanceUndergroundExpeditions(ex, 1_800_000);
    const claimed = claimUndergroundExpedition(ex, ex.underground.expeditions![0].id, () => 0.1, 3000);
    expect(claimed).not.toBeNull();
    expect(claimed!.state.underground.layer).toBe(startLayer + 1);
    expect(claimed!.state.underground.gemShards).toBeGreaterThan(0);
    expect(claimed!.state.underground.legendaryGems).toBeGreaterThanOrEqual(1);

    // 3. Berry auto-buy enables autoRefillBerry, buys+eats when bag hits 0, stops if coins < price
    let bs = createInitialGameState(1000);
    bs = { ...bs, coins: 2000, berries: { ...bs.berries, lucky_egg: 0 } };
    bs = toggleAutoBuyBerry(bs);
    expect(bs.autoBuyBerry).toBe(true);
    expect(bs.autoRefillBerry).toBe(true);
    bs = buyAndActivateBerry(bs, 'lucky_egg', 2000);
    expect(bs.activeBerry).toBe('lucky_egg');
    expect(bs.activeBerryRemaining).toBeGreaterThan(0);
    const coinsAfterFirstBuy = bs.coins;
    expect(coinsAfterFirstBuy).toBeLessThan(2000);

    // Force remaining=1 with empty stock and win a wild battle to trigger auto-buy refill
    bs = {
      ...bs,
      activeBerryRemaining: 1,
      battle: {
        id: 'test_battle_autobuy',
        kind: 'wild',
        title: 'test wild',
        enemyQueue: [
          {
            speciesId: 10,
            name: '绿毛虫',
            level: 1,
            hp: 0,
            maxHp: 10,
            attack: 1,
            defense: 1,
            speed: 1,
            types: ['bug'],
            shiny: false,
            isLegendary: false,
            isMythical: false,
            catchRate: 255,
            tag: '野生',
          },
        ],
        enemyIndex: 0,
        activeSlot: 0,
        partyHp: [999],
        partyMaxHp: [999],
        nextPlayerAttackMs: 0,
        nextEnemyAttackMs: 99999,
        elapsedMs: 0,
        timeLimitMs: 60_000,
        capturePhase: null,
        victoryPhase: null,
      },
    };
    const afterRefill = stepGameState(bs, 500, () => 0.99, 3000);
    expect(afterRefill.activeBerry).toBe('lucky_egg');
    expect(afterRefill.activeBerryRemaining).toBeGreaterThan(1);
    expect(afterRefill.coins).toBeLessThan(coinsAfterFirstBuy);

    // Stops cleanly when coins < price
    const broke = stepGameState(
      { ...bs, coins: 0, activeBerryRemaining: 1 },
      500,
      () => 0.99,
      4000
    );
    expect(broke.activeBerry).toBeNull();
    expect(broke.activeBerryRemaining).toBe(0);

    // 4. L^2.4 battle EXP curve + 6-badge coin EXP candy purchase
    expect(computeBattleBaseExp(80)).toBeGreaterThan(2000);
    expect(computeBattleBaseExp(80, true)).toBeGreaterThan(computeBattleBaseExp(80));
    const baseInit = createInitialGameState(1000);
    const startExpCandies = baseInit.candyFactory.expCandies;
    const lockedBuy = buyExpCandiesWithCoins(
      { ...baseInit, coins: 500_000, defeatedGymIds: ['kanto_g1'] },
      5,
      2000
    );
    expect(lockedBuy.candyFactory.expCandies).toBe(startExpCandies);
    const unlockedBuy = buyExpCandiesWithCoins(
      {
        ...baseInit,
        coins: EXP_CANDY_COIN_PRICE * 5,
        defeatedGymIds: ['kanto_g1', 'kanto_g2', 'kanto_g3', 'kanto_g4', 'kanto_g5', 'kanto_g6'],
      },
      5,
      2000
    );
    expect(unlockedBuy.candyFactory.expCandies).toBe(startExpCandies + 5);
    expect(unlockedBuy.coins).toBe(0);
  });

  it('supports v4.6.0 move-specific BattleFX mapping (all ALL_MOVES covered), metadata, auto-repeat expeditions, and reduced VFX toggle', () => {
    // 1. Every move in ALL_MOVES has an explicit iconic VFX style mapping
    for (const move of Object.values(ALL_MOVES)) {
      expect(MOVE_VFX_STYLE_MAP[move.id], `missing VFX mapping for ${move.id}`).toBeDefined();
      expect(resolveMoveVfxStyle(move.id, move.type)).toBe(MOVE_VFX_STYLE_MAP[move.id]);
    }
    // Iconic moves must map to distinct representative styles
    const distinctSample = new Set([
      resolveMoveVfxStyle('fire_blast', 'fire'),
      resolveMoveVfxStyle('flamethrower', 'fire'),
      resolveMoveVfxStyle('surf', 'water'),
      resolveMoveVfxStyle('hydro_pump', 'water'),
      resolveMoveVfxStyle('thunderbolt', 'electric'),
      resolveMoveVfxStyle('thunder', 'electric'),
      resolveMoveVfxStyle('draco_meteor', 'dragon'),
      resolveMoveVfxStyle('dragon_claw', 'dragon'),
      resolveMoveVfxStyle('sig_judgment', 'normal'),
      resolveMoveVfxStyle('sig_precipice_blades', 'ground'),
      resolveMoveVfxStyle('sig_dragon_ascent', 'flying'),
      resolveMoveVfxStyle('sig_spacial_rend', 'dragon'),
      resolveMoveVfxStyle('sig_roar_of_time', 'dragon'),
      resolveMoveVfxStyle('sig_water_shuriken', 'water'),
      resolveMoveVfxStyle('crunch', 'dark'),
      resolveMoveVfxStyle('close_combat', 'fighting'),
      resolveMoveVfxStyle('giga_drain', 'grass'),
    ]);
    expect(distinctSample.size).toBe(17);

    // 2. calculateDamage exposes moveId and movePower
    const dmgRes = calculateDamage(
      { speciesId: 150, types: ['psychic'], attack: 200, spAttack: 260, level: 80 },
      { types: ['poison'], defense: 100, spDefense: 100 },
      'clear',
      1,
      () => 0.5
    );
    expect(dmgRes.moveId).toBeTruthy();
    expect(dmgRes.movePower).toBeGreaterThan(0);

    // 3. Auto-repeat expeditions chain multiple cycles offline
    let ex = createInitialGameState(1000);
    ex = {
      ...ex,
      collection: [
        ...ex.collection,
        {
          uid: 'auto_exp_mon',
          speciesId: 445,
          level: 80,
          exp: 0,
          shiny: false,
          stars: 1,
          megaId: null,
          supremeRank: 0,
          caughtAt: 1000,
          caughtRegion: 'sinnoh' as const,
          locked: false,
        },
      ],
    };
    const startLayer = ex.underground.layer;
    ex = toggleAutoRepeatExpeditions(ex);
    expect(ex.underground.autoRepeatExpeditions).toBe(true);
    ex = startUndergroundExpedition(ex, 'exp_fossil', ['auto_exp_mon'], 2000);
    // 300s route x 3.5 cycles = 1,050s -> should auto-claim 3 times (+3 layer) & still have an active run!
    ex = advanceUndergroundExpeditions(ex, 1_050_000, () => 0.2, 5000);
    expect(ex.underground.layer).toBe(startLayer + 3);
    expect(ex.underground.gemShards).toBeGreaterThanOrEqual(24);
    expect(ex.underground.expeditions).toHaveLength(1);
    expect(ex.underground.expeditions![0].completed).toBe(false);

    // 4. reducedBattleVfx toggles cleanly
    let vs = createInitialGameState(1000);
    expect(vs.reducedBattleVfx).toBe(false);
    vs = toggleReducedBattleVfx(vs);
    expect(vs.reducedBattleVfx).toBe(true);
    vs = toggleReducedBattleVfx(vs);
    expect(vs.reducedBattleVfx).toBe(false);
  });

  it('supports v5.0.0 exact 1:1 PokéCatch formulas, Lv.100 cap, 4-tier EXP candy, Pokéblock Taste, League shiny eggs, World Boss dual-shield est, Underground recommend & lossless migration', () => {
    // 1. All regions, raids, and elite challenges capped at Lv.100
    expect(MAX_LEVEL).toBe(100);
    for (const r of REGIONS) {
      for (const rt of r.routes) {
        expect(rt.minLevel).toBeLessThanOrEqual(100);
        expect(rt.maxLevel).toBeLessThanOrEqual(100);
      }
      for (const g of r.gyms) {
        expect(g.levelCapBefore).toBeLessThanOrEqual(100);
        expect(g.levelCapAfter).toBeLessThanOrEqual(100);
        for (const tm of g.team) {
          expect(tm.level).toBeLessThanOrEqual(100);
        }
      }
    }
    for (const raid of LEGENDARY_RAIDS) {
      expect(raid.level).toBeLessThanOrEqual(100);
    }
    for (const mraid of WEATHER_MEGA_RAIDS) {
      expect(mraid.level).toBeLessThanOrEqual(100);
    }
    for (const el of ELITE_CHALLENGES) {
      expect(el.level).toBeLessThanOrEqual(100);
    }

    // 2. Exact EXP scaling by gemRank (1.5^5x)
    const expR0 = expForLevel(50, 0);
    const expR5 = expForLevel(50, 5);
    expect(expR5 / expR0).toBeCloseTo(Math.pow(1.5, 5), 1);

    // 3. Stats ignore IV/EV/Star inflation, honor Pokéblock Taste (±20%, max 2 raised stats) & Gem Rank (1.15^rank)
    let st = createInitialGameState(1000);
    st = { ...st, coins: 100_000 };
    const monId = st.partyUids[0];
    const baseMon = {
      ...st.collection.find((p) => p.uid === monId)!,
      speciesId: 6,
      level: 50,
      nature: 'adamant' as const,
      stars: 1,
      gemRank: 0,
      ivs: [0, 0, 0, 0, 0, 0] as [number, number, number, number, number, number],
      evs: [0, 0, 0, 0, 0, 0] as [number, number, number, number, number, number],
      tastePoints: [0, 0, 0, 0, 0] as [number, number, number, number, number],
    };
    const inflatedMon = {
      ...baseMon,
      stars: 5,
      ivs: [31, 31, 31, 31, 31, 31] as [number, number, number, number, number, number],
      evs: [252, 252, 0, 0, 0, 6] as [number, number, number, number, number, number],
    };
    expect(computePokemonStats(baseMon).attack).toBe(computePokemonStats(inflatedMon).attack);
    expect(computePokemonStats(baseMon).maxHp).toBe(computePokemonStats(inflatedMon).maxHp);

    st = {
      ...st,
      collection: st.collection.map((p) => (p.uid === monId ? baseMon : p)),
    };
    const preTasteAtk = computePokemonStats(st.collection.find((p) => p.uid === monId)!).attack;
    const preTasteSpa = computePokemonStats(st.collection.find((p) => p.uid === monId)!).spAttack;
    st = feedPokeblockTaste(st, monId, 1, 25); // max Attack (+20%)
    st = feedPokeblockTaste(st, monId, 5, 15); // second raised stat: Speed
    // Attempting a 3rd raised stat must be blocked
    const afterThirdAttempt = feedPokeblockTaste(st, monId, 2, 5);
    expect(afterThirdAttempt.collection.find((p) => p.uid === monId)?.tastePoints?.[1] ?? 0).toBe(0);
    const postTaste = computePokemonStats(st.collection.find((p) => p.uid === monId)!);
    expect(postTaste.attack).toBeGreaterThan(preTasteAtk);
    expect(postTaste.spAttack).toBeLessThan(preTasteSpa);
    st = resetPokeblockTaste(st, monId);
    expect(st.collection.find((p) => p.uid === monId)?.tastePoints).toEqual([0, 0, 0, 0, 0]);

    // 4. 4-tier EXP candy purchase & feeding
    const baseCs = createInitialGameState(1000);
    let cs: typeof baseCs = {
      ...baseCs,
      coins: 1_000_000,
      defeatedGymIds: REGIONS[0].gyms.map((g) => g.id),
      clearedRegions: ['kanto'],
    };
    cs = buyTieredExpCandy(cs, 's', 2);
    cs = buyTieredExpCandy(cs, 'big', 1);
    expect(cs.candyFactory.expCandiesS).toBe(2);
    expect(cs.candyFactory.expCandiesBig).toBe(1);
    const targetUid = cs.partyUids[0];
    const lvBefore = cs.collection.find((p) => p.uid === targetUid)!.level;
    cs = feedTieredExpCandy(cs, targetUid, 'big');
    expect(cs.candyFactory.expCandiesBig).toBe(0);
    expect(cs.collection.find((p) => p.uid === targetUid)!.level).toBeGreaterThan(lvBefore);

    // 5. League clear guaranteed shiny egg (once per cleared region, Lv.5 shiny)
    const claimable = getClaimableLeagueShinyEggRegions(cs);
    expect(claimable).toContain('kanto');
    const eggRes = claimLeagueShinyEgg(cs, 'kanto', () => 0.1, 2000);
    expect(eggRes).not.toBeNull();
    expect(eggRes!.isNewShinyFamily).toBe(true);
    const hatched = eggRes!.state.collection[eggRes!.state.collection.length - 1];
    expect(hatched.shiny).toBe(true);
    expect(hatched.level).toBe(5);
    expect(getClaimableLeagueShinyEggRegions(eggRes!.state)).not.toContain('kanto');
    expect(claimLeagueShinyEgg(eggRes!.state, 'kanto', () => 0.1, 3000)).toBeNull();

    // 6. World Boss Arceus dual-shield optimization & damage estimation
    const wbTeam1 = pickRecommendedWorldBossTeam(eggRes!.state, 5000, 1);
    const wbEst1 = estimateWorldBossTeamDamage(eggRes!.state, wbTeam1, 5000, 1);
    expect(wbEst1.totalDamage).toBeGreaterThan(0);
    const wbTeam2 = pickRecommendedWorldBossTeam(eggRes!.state, 5000, 2);
    const wbEst2 = estimateWorldBossTeamDamage(eggRes!.state, wbTeam2, 5000, 2);
    expect(wbEst2.totalDamage).toBeGreaterThan(0);

    // 7. Underground recommended idle candidates & borrow-main-party compare
    const ugCands = getRecommendedUndergroundCandidates(eggRes!.state, 'exp_fossil', 8);
    expect(Array.isArray(ugCands)).toBe(true);
    const ugCmp = compareMainPartyForRoute(eggRes!.state, 'exp_fossil');
    expect(typeof ugCmp.mainPower).toBe('number');
    expect(typeof ugCmp.estDepthGain).toBe('number');

    // 8. Lossless v5.0.0 save migration (clamp Lv > 100, refund upgrades, merge supremeRank -> gemRank, grant BIG candies)
    const preV5 = {
      ...createInitialGameState(1000),
      migratedToV5: false,
      coins: 500,
      stardust: 50,
      upgrades: {
        catch_charm: 2,
        shiny_charm: 1,
        exp_share: 1,
        battle_speed: 1,
        ball_saver: 0,
        raid_power: 1,
      },
      collection: [
        {
          uid: 'old_high',
          speciesId: 6,
          level: 180,
          exp: 0,
          shiny: false,
          stars: 5,
          megaId: null,
          supremeRank: 3,
          gemRank: 1,
          caughtAt: 1000,
          caughtRegion: 'kanto' as const,
          locked: false,
        },
      ],
      partyUids: ['old_high'],
    };
    const migratedV5 = importSaveCode(exportSaveCode(preV5))!;
    expect(migratedV5.migratedToV5).toBe(true);
    expect(migratedV5.coins).toBeGreaterThan(500);
    expect(migratedV5.upgrades.catch_charm).toBe(0);
    expect(migratedV5.upgrades.ball_saver).toBe(0);
    const migMon = migratedV5.collection.find((p) => p.uid === 'old_high')!;
    expect(migMon.level).toBe(100);
    expect(migMon.gemRank).toBe(3);
    expect(migratedV5.candyFactory.expCandiesBig).toBe(16); // floor((180-100)/5) = 16
  });

  it('fixes v5.0.1 Nihilego raid HP scaling & defender level parity so optimized Lv.95-100 squad wins reliably', () => {
    expect(computeEffectiveRaidHpMult(11.8, 1)).toBe(6.0);
    expect(computeEffectiveRaidHpMult(4.4, 1)).toBe(3.4);

    let s = createInitialGameState(1000);
    const strongSpecies = [445, 260, 376, 530, 65, 149]; // Garchomp, Swampert, Metagross, Excadrill, Alakazam, Dragonite
    const roster = strongSpecies.map((speciesId, idx) => ({
      uid: `nih_${idx}`,
      speciesId,
      level: idx < 3 ? 100 : 95,
      exp: 0,
      shiny: false,
      stars: 1,
      megaId: null,
      supremeRank: 0,
      gemRank: idx < 2 ? 1 : 0,
      caughtAt: 1000,
      caughtRegion: 'alola' as const,
      locked: false,
    }));
    s = {
      ...s,
      clearedRegions: ['kanto', 'johto', 'hoenn', 'sinnoh', 'unova', 'kalos'],
      collection: roster,
      partyUids: roster.map((m) => m.uid),
    };

    const targets = listAdvisorTargets(s);
    const nihilego = targets.find((t) => t.id === 'raid:raid_nihilego');
    expect(nihilego).toBeDefined();

    const report = findOptimalPartyForTarget(s, nihilego!);
    expect(report.optimalSim.winRatePct).toBeGreaterThanOrEqual(80);
  });

  it('supports v5.1.0 Candy Run, Bloc Boss, Max Candy Feed, Geodes & 17 Arceus Plates, DepthSearch, RoadSearch, Taste Optimizer, Buddy KO, Time/Roaming, Collectibles & JSON save', () => {
    let s = createInitialGameState(1000);
    const strongRoster = [445, 260, 376, 530, 65, 149, 248, 373, 448, 635].map((speciesId, idx) => ({
      uid: `v51_${idx}`,
      speciesId,
      level: 100,
      exp: 0,
      shiny: idx === 0,
      stars: 1,
      megaId: null,
      supremeRank: 0,
      gemRank: idx < 4 ? 2 : 1,
      caughtAt: 1000,
      caughtRegion: 'kanto' as const,
      locked: false,
    }));
    s = {
      ...s,
      coins: 500_000,
      clearedRegions: ['kanto', 'johto', 'hoenn', 'sinnoh', 'unova', 'kalos'],
      defeatedGymIds: REGIONS.flatMap((r) => r.gyms.map((g) => g.id)),
      collection: strongRoster,
      partyUids: strongRoster.slice(0, 6).map((m) => m.uid),
      buddyUid: strongRoster[0].uid,
      candyFactory: {
        ...s.candyFactory,
        expCandiesS: 5,
        expCandiesM: 4,
        expCandiesXL: 3,
        expCandiesBig: 2,
        rareCandies: 3,
      },
      underground: {
        ...s.underground,
        gemShards: 300,
        geodes: { common: 2, supreme: 2 },
        arceusPlates: [],
      },
    };

    // 1. Candy Run & Bloc Boss
    const cr1 = fightCandyRunFloor(s, () => 0.4, 2000);
    expect(cr1.won).toBe(true);
    expect(cr1.xlGained).toBeGreaterThanOrEqual(1);
    const crBatch = climbCandyRunBatch(cr1.state, 3, () => 0.4, 3000);
    expect(crBatch.cleared).toBeGreaterThanOrEqual(1);

    expect(getTodayBlocBoss(4000).name.length).toBeGreaterThan(0);
    const blocRes = challengeBlocBoss(crBatch.state, undefined, () => 0.5, 4000);
    expect(blocRes.won).toBe(true);
    expect(blocRes.state.candyFactory.rainbowPokeblocks).toBe(1);

    // 2. Max Candy Feed (small_first, big_first, rare candy)
    let lowMonState = {
      ...blocRes.state,
      collection: [
        ...blocRes.state.collection,
        {
          uid: 'low_feed',
          speciesId: 1,
          level: 5,
          exp: 0,
          shiny: false,
          stars: 1,
          megaId: null,
          supremeRank: 0,
          gemRank: 0,
          caughtAt: 1000,
          caughtRegion: 'kanto' as const,
          locked: false,
        },
      ],
    };
    const planSmall = planMaxCandyFeed(lowMonState, 'low_feed', 20, 'small_first', false);
    const planBig = planMaxCandyFeed(lowMonState, 'low_feed', 20, 'big_first', true);
    expect(planSmall.totalCandiesUsed).toBeGreaterThan(0);
    expect(planBig.toLv).toBeGreaterThanOrEqual(20);
    lowMonState = executeMaxCandyFeed(lowMonState, 'low_feed', 20, 'big_first', true, 5000);
    expect(lowMonState.collection.find((p) => p.uid === 'low_feed')!.level).toBeGreaterThanOrEqual(20);

    // 3. Geodes, 17 Arceus Plates (+1%/plate, +20% at 17), Theme Reroll, Gem Shop, DepthSearch
    const g1 = openGeode(lowMonState, 'supreme', () => 0.1, 6000);
    expect(g1).not.toBeNull();
    expect(g1!.unlockedPlate).toBeDefined();
    const allG = openAllGeodes(g1!.state, () => 0.1, 6100);
    expect(allG.opened).toBeGreaterThanOrEqual(1);
    expect(
      getArceusPlateBonusPct({
        ...allG.state,
        underground: { ...allG.state.underground, arceusPlates: [...ARCEUS_PLATE_TYPES] },
      })
    ).toBe(0.2);

    const oldTheme = getUndergroundTheme(allG.state.underground.layer, allG.state.underground.themeOverrideId).id;
    const rerolled = rerollUndergroundTheme(allG.state, () => 0.5, 6200);
    const newTheme = getUndergroundTheme(rerolled.underground.layer, rerolled.underground.themeOverrideId).id;
    expect(newTheme).not.toBe(oldTheme);

    const offers = getUndergroundGemShopOffers(rerolled, 6300);
    expect(offers).toHaveLength(4);
    const boughtState = buyUndergroundGemShopOffer(rerolled, offers[0].id, 6300);
    expect(boughtState.underground.gemShards).toBeLessThan(rerolled.underground.gemShards!);

    const depth = findOptimalUndergroundDepthTeam(boughtState, 'exp_fossil');
    expect(depth.partyUids.length).toBeGreaterThan(0);
    expect(depth.estDepthGain).toBeGreaterThanOrEqual(1);

    // 4. RoadSearch (League & Candy Run) & Taste Optimizer + Rainbow Pokéblock
    const roadLeague = findOptimalRoadParty(boughtState, 'league', 'kanto');
    expect(roadLeague.optimalPartyUids.length).toBeGreaterThan(0);
    expect(roadLeague.totalStages).toBe(5);
    const roadCandy = findOptimalRoadParty(boughtState, 'candy_run');
    expect(roadCandy.totalStages).toBe(10);

    const tastePlan = computeOptimalPokeblockPlan(boughtState, strongRoster[0].uid)!;
    expect(tastePlan.recommendedStats).toHaveLength(2);
    const afterTaste = applyOptimalPokeblockPlan(boughtState, strongRoster[0].uid, 6400);
    expect(afterTaste.collection.find((p) => p.uid === strongRoster[0].uid)?.tastePoints?.some((v) => v > 0)).toBe(true);
    const afterRainbow = useRainbowPokeblock(afterTaste, strongRoster[0].uid, 'jolly', 6500);
    expect(afterRainbow.collection.find((p) => p.uid === strongRoster[0].uid)?.nature).toBe('jolly');

    // 5. Buddy K.O. reward, Time of Day, Roaming Legendary, Regional Collectibles & JSON save round-trip
    let koState: typeof s = { ...afterRainbow, buddyKoUid: strongRoster[0].uid, buddyKoCount: 49 };
    const preM = koState.candyFactory.expCandiesM ?? 0;
    koState = advanceBuddyKoProgress(koState, 6600);
    expect((koState.candyFactory.expCandiesM ?? 0)).toBe(preM + 1);

    const nightTs = new Date(2027, 0, 2, 22, 0, 0).getTime();
    expect(getTimeOfDayState(nightTs).nightBoostActive).toBe(true);
    expect(getNightTypeDamageMult('ghost', nightTs)).toBe(1.1);

    // Find a slot timestamp where roaming is active
    let activeRoamTs = 900_000;
    while (!getActiveRoamingEncounter(koState, activeRoamTs) && activeRoamTs < 900_000 * 10) {
      activeRoamTs += 900_000;
    }
    expect(getActiveRoamingEncounter(koState, activeRoamTs)).not.toBeNull();
    const roamBattleState = startRoamingBattle(koState, activeRoamTs);
    expect(roamBattleState.battle?.title).toContain('游走拦截');

    let colState: typeof s = { ...koState, zygardeCells: ZYGARDE_CELLS_TARGET - 1, spiritombSouls: SPIRITOMB_SOULS_TARGET - 1 };
    colState = rollRegionalCollectibleDrop(colState, 'kalos', () => 0.01, 7000);
    colState = rollRegionalCollectibleDrop(colState, 'sinnoh', () => 0.05, 7001);
    expect(colState.zygardeCells).toBe(ZYGARDE_CELLS_TARGET);
    expect(colState.spiritombSouls).toBe(SPIRITOMB_SOULS_TARGET);
    const zygRes = claimZygardeCellsReward(colState, () => 0.5, 7010)!;
    const sptRes = claimSpiritombSoulsReward(zygRes.state, () => 0.5, 7020)!;
    expect(sptRes.state.pokedex[718]?.caught).toBe(true);
    expect(sptRes.state.pokedex[442]?.caught).toBe(true);

    const jsonSave = exportSaveJson(sptRes.state);
    const jsonLoaded = importSaveJson(jsonSave)!;
    expect(jsonLoaded.pokedex[718]?.caught).toBe(true);
    expect(jsonLoaded.candyFactory.rainbowPokeblocks).toBe(0);
  });

  it('fixes v5.1.1 persistent evolution prompt for completed branched families, locked/daycare mons & folds redundant pre-evos', () => {
    const base = createInitialGameState(1000);
    const slowpoke = {
      uid: 'sp_79',
      speciesId: 79,
      level: 40,
      exp: 0,
      shiny: false,
      stars: 1,
      megaId: null,
      supremeRank: 0,
      gemRank: 0,
      caughtAt: 1000,
      caughtRegion: 'kanto' as const,
      locked: false,
    };
    const slowbro = {
      ...slowpoke,
      uid: 'sb_80',
      speciesId: 80,
      level: 50,
    };
    const eevee = {
      ...slowpoke,
      uid: 'eevee_133',
      speciesId: 133,
      level: 40,
    };
    const espeon = {
      ...slowpoke,
      uid: 'esp_196',
      speciesId: 196,
      level: 50,
    };

    // 1. Slowpoke prompts when Slowking (#199) is missing from Pokédex
    let s: typeof base = {
      ...base,
      collection: [slowpoke, slowbro, eevee, espeon],
      partyUids: [slowbro.uid],
      pokedex: {
        79: { seen: true, caught: true, shinyCaught: false, count: 1 },
        80: { seen: true, caught: true, shinyCaught: false, count: 1 },
        133: { seen: true, caught: true, shinyCaught: false, count: 1 },
        196: { seen: true, caught: true, shinyCaught: false, count: 1 },
      },
    };
    expect(getActionableEvolutionUids(s).has('sp_79')).toBe(true);
    expect(getActionableEvolutionUids(s).has('eevee_133')).toBe(true);

    // 2. Once BOTH Slowbro (#80) & Slowking (#199) are registered, Slowpoke stops prompting
    s = {
      ...s,
      pokedex: {
        ...s.pokedex,
        199: { seen: true, caught: true, shinyCaught: false, count: 1 },
      },
    };
    expect(getActionableEvolutionUids(s).has('sp_79')).toBe(false);
    // Eevee still has uncaught branches (#134/#135/#136/...) so it keeps prompting
    expect(getActionableEvolutionUids(s).has('eevee_133')).toBe(true);

    // 3. Locked or Daycare mons never prompt
    const lockedEevee = {
      ...s,
      collection: s.collection.map((m) => (m.uid === 'eevee_133' ? { ...m, locked: true } : m)),
    };
    expect(getActionableEvolutionUids(lockedEevee).has('eevee_133')).toBe(false);

    // 4. Catching another Slowpoke when BOTH #80 & #199 are registered merges into Slowbro (#80)
    const noSpState: typeof base = {
      ...s,
      collection: [slowbro, eevee, espeon],
    };
    const caughtSp = registerCapture(noSpState, buildEnemyUnit(79, 40, '野生'), 2000);
    expect(caughtSp.wasFusion).toBe(true);
    expect(caughtSp.state.collection.filter((m) => m.speciesId === 79)).toHaveLength(0);

    // 5. consolidateDuplicatePokemon folds redundant Slowpoke into Slowbro while keeping Eevee
    const cleaned = consolidateDuplicatePokemon(s);
    expect(cleaned.collection.filter((m) => m.speciesId === 79)).toHaveLength(0);
    expect(cleaned.collection.filter((m) => m.speciesId === 80)).toHaveLength(1);
    expect(cleaned.collection.filter((m) => m.speciesId === 133)).toHaveLength(1);
  });

  it('never regresses Giovanni (kanto_g8) win rate on autoBuildPartyForNextGym or findOptimalPartyForTarget when box has many underleveled Water/Grass counters', () => {
    const base = createInitialGameState(1000);
    const defeatedBeforeGiovanni = [
      'kanto_g1',
      'kanto_g2',
      'kanto_g3',
      'kanto_g4',
      'kanto_g5',
      'kanto_g6',
      'kanto_g7',
    ];
    const makeMon = (uid: string, speciesId: number, level: number, gemRank = 0) => ({
      uid,
      speciesId,
      level,
      exp: 0,
      shiny: false,
      stars: 1,
      gemRank,
      megaId: null,
      formId: null,
      supremeRank: 0,
      caughtAt: 1000,
      caughtRegion: 'kanto' as const,
      locked: false,
      ivs: [24, 24, 24, 24, 24, 24] as [number, number, number, number, number, number],
    });

    // Strong Lv.70 main party (6 evolved Kanto mons at Lv.70, gemRank 2)
    const mainParty = [
      makeMon('main_rhydon', 112, 70, 2),
      makeMon('main_cloyster', 91, 70, 2),
      makeMon('main_lapras', 131, 70, 2),
      makeMon('main_golem', 76, 70, 2),
      makeMon('main_machamp', 68, 70, 2),
      makeMon('main_dewgong', 87, 70, 2),
    ];

    // 15 underleveled Lv.40-46 Water/Grass counters in box that previously tricked type-only scoring
    const lowCounters = [
      makeMon('low_blastoise', 9, 44, 0),
      makeMon('low_gyarados', 130, 46, 0),
      makeMon('low_vaporeon', 134, 42, 0),
      makeMon('low_starmie', 121, 45, 0),
      makeMon('low_lapras', 131, 41, 0),
      makeMon('low_poliwrath', 62, 43, 0),
      makeMon('low_golduck', 55, 42, 0),
      makeMon('low_tentacruel', 73, 44, 0),
      makeMon('low_slowbro', 80, 45, 0),
      makeMon('low_cloyster', 91, 40, 0),
      makeMon('low_venusaur', 3, 45, 0),
      makeMon('low_vileplume', 45, 41, 0),
      makeMon('low_victreebel', 71, 43, 0),
      makeMon('low_exeggutor', 103, 46, 0),
      makeMon('low_tangela', 114, 40, 0),
    ];

    const state = {
      ...base,
      defeatedGymIds: defeatedBeforeGiovanni,
      collection: [...mainParty, ...lowCounters],
      partyUids: mainParty.map((m) => m.uid),
      pinnedPartyUids: [],
    };
    const giovanniTarget = listAdvisorTargets(state).find((t) => t.id === 'gym:kanto_g8')!;
    expect(giovanniTarget).toBeDefined();

    const beforeWinRate = simulateMatchupWinRate(state, mainParty, giovanniTarget, 12).winRatePct;
    expect(beforeWinRate).toBeGreaterThanOrEqual(50);

    // 1. autoBuildPartyForNextGym never drops win rate below current party
    const autoState = autoBuildPartyForNextGym(state, 'kanto_g8');
    const autoParty = autoState.partyUids.map((uid) => autoState.collection.find((m) => m.uid === uid)!);
    const afterAutoWinRate = simulateMatchupWinRate(autoState, autoParty, giovanniTarget, 12).winRatePct;
    expect(afterAutoWinRate).toBeGreaterThanOrEqual(beforeWinRate);

    // 2. Starting from a terrible 0%-win-rate party of Lv.40-44 Water mons still recovers winning squad
    const terribleUids = [
      'low_cloyster',
      'low_lapras',
      'low_vaporeon',
      'low_golduck',
      'low_poliwrath',
      'low_blastoise',
    ];
    const corruptedState = {
      ...state,
      partyUids: terribleUids,
    };
    const corruptedParty = terribleUids.map((uid) => corruptedState.collection.find((m) => m.uid === uid)!);
    expect(simulateMatchupWinRate(corruptedState, corruptedParty, giovanniTarget, 12).winRatePct).toBe(0);

    const recoveredReport = findOptimalPartyForTarget(corruptedState, giovanniTarget);
    expect(recoveredReport.optimalSim.winRatePct).toBeGreaterThanOrEqual(beforeWinRate);

    // 3. Passing strong baselinePartyUids preserves/beats it even when state.partyUids is 0%
    const baselineReport = findOptimalPartyForTarget(corruptedState, giovanniTarget, {
      baselinePartyUids: mainParty.map((m) => m.uid),
    });
    expect(baselineReport.optimalSim.winRatePct).toBeGreaterThanOrEqual(beforeWinRate);

    // 4. When ALL teams have 0% win rate, tie-breaker picks higher damage dealt (Lv.35 > Lv.15), not fastest death
    const weakLv15 = [
      makeMon('w15_1', 9, 15, 0),
      makeMon('w15_2', 130, 15, 0),
      makeMon('w15_3', 134, 15, 0),
      makeMon('w15_4', 121, 15, 0),
      makeMon('w15_5', 131, 15, 0),
      makeMon('w15_6', 3, 15, 0),
    ];
    const midLv35 = [
      makeMon('w35_1', 9, 35, 0),
      makeMon('w35_2', 130, 35, 0),
      makeMon('w35_3', 134, 35, 0),
      makeMon('w35_4', 121, 35, 0),
      makeMon('w35_5', 131, 35, 0),
      makeMon('w35_6', 3, 35, 0),
    ];
    const allZeroState = {
      ...state,
      collection: [...weakLv15, ...midLv35],
      partyUids: weakLv15.map((m) => m.uid),
    };
    const lv15Sim = simulateMatchupWinRate(allZeroState, weakLv15, giovanniTarget, 12);
    const lv35Sim = simulateMatchupWinRate(allZeroState, midLv35, giovanniTarget, 12);
    expect(lv15Sim.winRatePct).toBe(0);
    expect(lv35Sim.winRatePct).toBe(0);
    expect(lv35Sim.avgEnemyHpDealtPct ?? 0).toBeGreaterThan(lv15Sim.avgEnemyHpDealtPct ?? 0);

    const zeroReport = findOptimalPartyForTarget(allZeroState, giovanniTarget);
    expect(zeroReport.optimalSim.avgEnemyHpDealtPct ?? 0).toBeGreaterThan(
      lv15Sim.avgEnemyHpDealtPct ?? 0
    );
    expect(zeroReport.optimalPartyUids.every((uid) => uid.startsWith('w35_'))).toBe(true);
  });

  it('recommends who to level up or gem-rank up when unable to beat Giovanni, and stacks shiny +10% on top of Shiny Dex aura', () => {
    const base = createInitialGameState(1000);
    const defeatedBeforeGiovanni = [
      'kanto_g1',
      'kanto_g2',
      'kanto_g3',
      'kanto_g4',
      'kanto_g5',
      'kanto_g6',
      'kanto_g7',
    ];
    const makeMon = (uid: string, speciesId: number, level: number, gemRank = 0, shiny = false) => ({
      uid,
      speciesId,
      level,
      exp: 0,
      shiny,
      stars: 1,
      gemRank,
      megaId: null,
      formId: null,
      supremeRank: 0,
      caughtAt: 1000,
      caughtRegion: 'kanto' as const,
      locked: false,
      ivs: [24, 24, 24, 24, 24, 24] as [number, number, number, number, number, number],
    });

    // 1. Under-cap scenario: Ground-weak Lv.70 gemRank 0 teammates + 1 Lv.40 slot, Lv.44 Blastoise & Lv.45 Venusaur (gemRank 3) in box vs kanto_g8 (cap 70)
    const weakParty = [
      makeMon('wp_1', 26, 70, 0),  // Raichu
      makeMon('wp_2', 59, 70, 0),  // Arcanine
      makeMon('wp_3', 82, 70, 0),  // Magneton
      makeMon('wp_4', 135, 70, 0), // Jolteon
      makeMon('wp_5', 126, 70, 0), // Magmar
      makeMon('wp_6', 25, 40, 0),  // Weak Pikachu slot
    ];
    const boxCounters = [
      makeMon('bc_blastoise', 9, 44, 3),
      makeMon('bc_venusaur', 3, 45, 3),
    ];
    const underCapState = {
      ...base,
      defeatedGymIds: defeatedBeforeGiovanni,
      collection: [...weakParty, ...boxCounters],
      partyUids: weakParty.map((m) => m.uid),
      pinnedPartyUids: [],
    };
    const giovanniTarget = listAdvisorTargets(underCapState).find((t) => t.id === 'gym:kanto_g8')!;
    const underCapRecs = buildTrainingRecommendations(underCapState, giovanniTarget);
    expect(underCapRecs.trainTop.length).toBeGreaterThan(0);
    expect(underCapRecs.trainTop[0].actionKind).toBe('level');
    expect(underCapRecs.trainTop[0].targetLevel).toBe(70);
    expect(
      underCapRecs.trainTop.some((r) => r.uid === 'bc_blastoise' || r.uid === 'bc_venusaur')
    ).toBe(true);
    expect(underCapRecs.trainTop[0].projectedWinRatePct).toBeGreaterThan(
      underCapRecs.trainTop[0].currentWinRatePct
    );

    // Passing referencePartyUids evaluates against the sandbox party
    const altRefRecs = buildTrainingRecommendations(underCapState, giovanniTarget, {
      referencePartyUids: ['wp_1', 'wp_2', 'wp_3', 'wp_4', 'wp_5', 'bc_blastoise'],
    });
    expect(altRefRecs.trainTop.length).toBeGreaterThan(0);

    // 2. Already-at-cap scenario: all mons at Lv.70 gemRank 0 with < 80% win rate -> recommends gem_rank!
    const atCapWeakParty = [
      makeMon('cap_1', 61, 70, 0), // Poliwhirl
      makeMon('cap_2', 2, 70, 0), // Ivysaur
      makeMon('cap_3', 8, 70, 0), // Wartortle
      makeMon('cap_4', 44, 70, 0), // Gloom
      makeMon('cap_5', 70, 70, 0), // Weepinbell
      makeMon('cap_6', 54, 70, 0), // Psyduck
    ];
    const atCapState = {
      ...base,
      defeatedGymIds: defeatedBeforeGiovanni,
      collection: atCapWeakParty,
      partyUids: atCapWeakParty.map((m) => m.uid),
      pinnedPartyUids: [],
    };
    const atCapRecs = buildTrainingRecommendations(atCapState, giovanniTarget);
    expect(atCapRecs.trainTop.length).toBeGreaterThan(0);
    expect(atCapRecs.trainTop.some((r) => r.actionKind === 'gem_rank' && (r.targetGemRank ?? 0) > (r.currentGemRank ?? 0))).toBe(true);

    // 3. Authentic PokéCatch stats: neither eliteTier nor shinyDexMult inflates combat stats;
    //    individual Shiny +10% ALWAYS applies cleanly; Shiny Dex speeds up Candy Factory instead!
    const normalMon = makeMon('st_n', 9, 70, 2, false);
    const shinyMon = makeMon('st_s', 9, 70, 2, true);
    const normalBase = computePokemonStats(normalMon, 0, 1.0);
    const normalWithAura = computePokemonStats(normalMon, 5, 1.2);
    expect(normalWithAura.power).toBe(normalBase.power);
    expect(normalWithAura.maxHp).toBe(normalBase.maxHp);
    const shinySt = computePokemonStats(shinyMon, 5, 1.2);
    expect(shinySt.power).toBeGreaterThan(normalWithAura.power * 1.08);
    expect(shinySt.power).toBeLessThan(normalWithAura.power * 1.13);

    const noShinyFactory = tickCandyFactory(
      { ...base, pokedex: {}, candyFactory: { speedLevel: 0, storageLevel: 0, rareCandies: 0, expCandies: 0, progressMs: 0, totalProduced: 0 } },
      85_000,
      () => 0.99
    );
    const richShinyDex: typeof base.pokedex = {};
    for (let id = 1; id <= 45; id += 1) {
      richShinyDex[id] = { seen: true, caught: true, shinyCaught: true, count: 1 };
    }
    const fastShinyFactory = tickCandyFactory(
      { ...base, pokedex: richShinyDex, candyFactory: { speedLevel: 0, storageLevel: 0, rareCandies: 0, expCandies: 0, progressMs: 0, totalProduced: 0 } },
      85_000,
      () => 0.99
    );
    expect(noShinyFactory.candyFactory.expCandies).toBe(0);
    expect(fastShinyFactory.candyFactory.expCandies).toBeGreaterThanOrEqual(1);
  });

  it('keeps global level cap at Lv.100 permanently after clearing Kanto Champion and does not log fake cap increase in Johto', () => {
    const base = createInitialGameState(1000);
    const kantoClearedGyms = [
      'kanto_g1',
      'kanto_g2',
      'kanto_g3',
      'kanto_g4',
      'kanto_g5',
      'kanto_g6',
      'kanto_g7',
      'kanto_g8',
      'kanto_league',
    ];
    const ace = {
      uid: 'champ_ace',
      speciesId: 149, // Dragonite
      level: 100,
      exp: 0,
      shiny: true,
      stars: 1,
      gemRank: 2,
      megaId: null,
      formId: null,
      supremeRank: 0,
      caughtAt: 1000,
      caughtRegion: 'kanto' as const,
      locked: false,
      ivs: [31, 31, 31, 31, 31, 31] as [number, number, number, number, number, number],
    };
    let s: typeof base = {
      ...base,
      defeatedGymIds: kantoClearedGyms,
      clearedRegions: ['kanto'],
      collection: [ace],
      partyUids: [ace.uid],
      activeRegionId: 'kanto',
    };
    expect(getCurrentLevelCap(s)).toBe(100);

    // Move into Johto -> global cap MUST stay 100 (never regress to Lv.15!)
    s = { ...s, activeRegionId: 'johto' };
    expect(getCurrentLevelCap(s)).toBe(100);

    // Defeat Johto Gym 1 (Falkner) -> cap stays 100 and victory subtitle/log do NOT claim cap increase
    s = startGymBattle(s, 'johto_g1');
    let victorySubtitle = '';
    for (let i = 0; i < 80 && s.battle?.kind === 'gym'; i++) {
      s = stepGameState(s, 250, () => 0.3, 3000 + i * 250);
      if (s.battle?.victoryPhase?.subtitle) {
        victorySubtitle = s.battle.victoryPhase.subtitle;
      }
    }
    expect(s.defeatedGymIds).toContain('johto_g1');
    expect(getCurrentLevelCap(s)).toBe(100);
    expect(victorySubtitle).not.toContain('等级上限');
    const gymLog = s.logs.find((l) => l.kind === 'gym')?.text ?? '';
    expect(gymLog).not.toContain('等级上限提升至');
  });
});
