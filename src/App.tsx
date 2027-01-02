import { BookOpen, CloudDownload, Compass, Flame, Gift, ShoppingBag, Swords, Users, Volume1, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AdventureTab } from './components/AdventureTab';
import { MapTab } from './components/MapTab';
import { MissionsModal, type MissionViewItem } from './components/MissionsModal';
import { PlannerPluginModal } from './components/PlannerPluginModal';
import { PokemonSprite } from './components/PokemonSprite';
import { RaidsTab } from './components/RaidsTab';
import { ShopDexTab, type ShopSubTab } from './components/ShopDexTab';
import { StarterPickerModal } from './components/StarterPickerModal';
import { TacticalAdvisorModal } from './components/TacticalAdvisorModal';
import { TeamTab, type BoxFilter } from './components/TeamTab';
import { TrainerCardModal } from './components/TrainerCardModal';
import { ALL_MISSIONS } from './data/missions';
import { REGION_MAP, ROUTE_MAP } from './data/regions';
import {
  activateBerry,
  applyTeamPreset,
  autoBuildPartyForNextGym,
  buyBall,
  buyAndActivateBerry,
  buyBerry,
  buyRaidTicket,
  buyUpgrade,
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
  getMissionClaimKey,
  manualEvolvePokemon,
  movePartyMemberToLead,
  renameTrainer,
  reorderPartyMember,
  saveTeamPreset,
  setBuddyPokemon,
  setFarmLoopGym,
  setFarmLoopRaid,
  setHuntingTarget,
  summonExactWeather,
  summonRegionWeather,
  switchPokemonForm,
  toggleAutoBuyBerry,
  toggleAutoRefillBerry,
  togglePartyMember,
  togglePartyPin,
  togglePokemonLock,
  toggleReducedBattleVfx,
  toggleShinyVisual,
  trackRoutePokemon,
  travelToRoute,
  updateAutoCatch,
  upgradeGemRank,
  upgradeSupremeRank,
} from './engine/actions';
import {
  applyOptimalParty,
  findOptimalPartyForTarget,
  focusTrainPokemon,
  listAdvisorTargets,
  scaleAdvisorTargetForTier,
  type AdvisorTarget,
} from './engine/advisor';
import {
  buyBpShopItem,
  climbBattleTowerBatch,
  fightBattleTowerFloor,
  startBattleTowerRun,
  useTowerEmergencyHeal as applyTowerEmergencyHeal,
} from './engine/battleTower';
import { buyExpCandiesWithCoins, buyTieredExpCandy, feedCandyBulk, feedCandyToPokemon, upgradeCandyFactory } from './engine/candyFactory';
import {
  claimAllCelebrityDailyGifts,
  giftCelebrity,
  selectCelebrityOutfit,
  summonCelebrityAssist,
} from './engine/celebrities';
import {
  autoFillDaycareSlots,
  buyHatcheryEgg,
  claimManaphyQuestReward,
  clearDaycareQueue,
  cycleDaycareRotateMode,
  hatchAllReadyEggs,
  hatchEgg,
  moveDaycareQueueItem,
  petDaycarePokemon,
  setDaycareDitto,
  smartFillDaycareQueue,
  toggleDaycareAutoFill,
  toggleDaycareAutoHatch,
  toggleDaycareHelper,
  toggleDaycareQueue,
  toggleDaycareSlot,
  unlockDaycareSlot,
} from './engine/daycare';
import { startEliteChallenge } from './engine/eliteTiers';
import {
  buyGameCornerTokens,
  dropCoinPusher,
  playPachinko,
  redeemGameCornerPrize,
  spinGameCornerSlots,
} from './engine/gameCorner';
import {
  applyOptimalPokeblockPlan,
  applyRecommendedEvsWithVitamins,
  feedPokeblockTaste,
  maxEvStatWithVitamins,
  resetPokemonEvs,
  resetPokeblockTaste,
  togglePokemonEvLock,
  useEvVitamin as applyEvVitamin,
  useGoldBottleCap as applyGoldBottleCap,
  useNatureMint as applyNatureMint,
  useRainbowPokeblock as applyRainbowPokeblock,
} from './engine/genetics';
import { formatMissionReward, getMissionProgress } from './engine/missions';
import {
  claimUndergroundExpedition,
  craftRareCandyFromShards,
  craftSupremeGemFromLegendary,
  reviveFossil,
  shatterLegendaryGem,
  startUndergroundExpedition,
  toggleAutoRepeatExpeditions,
} from './engine/underground';
import {
  computeOfflineProgress,
  dismissVictoryPhase,
  pushLog,
  resetBattleTelemetry,
  startGymBattle,
  startLegendaryRaid,
  startRoamingBattle,
  startShinyRaid,
  startWeatherMegaRaid,
  stepGameState,
  tapBattleAssist,
} from './engine/simulation';
import { claimSpiritombSoulsReward, claimZygardeCellsReward } from './engine/worldEvents';
import {
  TRAINER_AVATARS,
  TRAINER_BORDERS,
  selectTrainerAvatar,
  selectTrainerBorder,
} from './engine/trainerCard';
import {
  playBallShakeSfx,
  playCatchSuccessSfx,
  playEvolutionSfx,
  playShinySparkleSfx,
  playVictoryFanfareSfx,
  playVolumePreviewSfx,
  setMasterVolume,
} from './engine/soundFx';
import { countTotalDex, getCurrentLevelCap, getRegionBadges, isRegionUnlocked } from './engine/stats';
import {
  importSaveCode,
  importSaveJson,
  loadGameState,
  resetGameState,
  saveGameState,
} from './engine/storage';
import {
  getAppInfo,
  subscribeUpdateEvents,
  triggerCheckUpdate,
  triggerDownloadAndInstall,
  type UpdateCheckResult,
} from './engine/updater';
import { performWonderTradeBySpecies } from './engine/wonderTrade';
import { attackWorldBoss, challengeArceusElite, throwWorldBossBall } from './engine/worldBoss';
import type { GameState, RaidJumpTarget, WonderTradeRecord } from './types/game';

type TabId = 'adventure' | 'map' | 'team' | 'raids' | 'shop';

export default function App() {
  const [state, setState] = useState<GameState>(() => {
    const loaded = loadGameState();
    if (loaded.starterChosen === false) return loaded;
    const elapsedSec = Math.max(0, (Date.now() - loaded.lastTickAt) / 1000);
    if (elapsedSec >= 30) {
      const off = computeOfflineProgress(loaded, elapsedSec);
      if (off) return off.nextState;
    }
    return loaded;
  });
  const [activeTab, setActiveTab] = useState<TabId>('adventure');
  const [teamSubTab, setTeamSubTab] = useState<'team' | 'mega' | 'daycare' | 'trade'>('team');
  const [shopSubTab, setShopSubTab] = useState<ShopSubTab>('shop');
  const [teamBoxFilter, setTeamBoxFilter] = useState<BoxFilter>('all');
  const [missionsOpen, setMissionsOpen] = useState(false);
  const [advisorOpen, setAdvisorOpen] = useState(false);
  const [advisorInitialTab, setAdvisorInitialTab] = useState<'party' | 'train' | 'radar'>('party');
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [trainerCardOpen, setTrainerCardOpen] = useState(false);
  const [volumeOpen, setVolumeOpen] = useState(false);
  const [raidJumpTarget, setRaidJumpTarget] = useState<RaidJumpTarget | null>(null);
  const [selectedTierByRaid, setSelectedTierByRaid] = useState<Record<string, number>>({});
  const [floatingToast, setFloatingToast] = useState<string | null>(null);
  const [batterySaverOpen, setBatterySaverOpen] = useState(false);
  const [saverNow, setSaverNow] = useState(() => Date.now());
  const toastTimerRef = useRef<number | null>(null);

  const showFloatingToast = (message: string, durationMs = 3500) => {
    setFloatingToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setFloatingToast(null);
      toastTimerRef.current = null;
    }, durationMs);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!batterySaverOpen) return;
    setSaverNow(Date.now());
    const id = window.setInterval(() => setSaverNow(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, [batterySaverOpen]);

  const openRaidsWithTarget = (target?: RaidJumpTarget) => {
    setRaidJumpTarget(target ?? null);
    setActiveTab('raids');
  };

  const handleSwitchLegendaryRaidTier = (raidId: string, tier: number) => {
    const clampedTier = Math.max(0, Math.min(5, Math.floor(tier)));
    setSelectedTierByRaid((prev) => ({ ...prev, [raidId]: clampedTier }));
    setState((prev) => {
      const nextPrev: GameState =
        prev.farmLoopRaid?.kind === 'raid_legendary' && prev.farmLoopRaid.raidId === raidId
          ? { ...prev, farmLoopRaid: { ...prev.farmLoopRaid, tier: clampedTier } }
          : prev;
      return startLegendaryRaid(nextPrev, raidId, Math.random, Date.now(), clampedTier);
    });
  };

  const handleToggleAutoClimbRaid = () => {
    setState((prev) => {
      if (prev.battle?.kind !== 'raid_legendary' || !prev.battle.raidId) return prev;
      const raidId = prev.battle.raidId;
      const curTier = prev.battle.raidTier ?? 0;
      const isSameLoop =
        prev.farmLoopRaid?.kind === 'raid_legendary' && prev.farmLoopRaid.raidId === raidId;
      const nextAuto = isSameLoop ? !prev.farmLoopRaid!.autoClimbTier : true;
      const nextLoop = isSameLoop
        ? {
            ...prev.farmLoopRaid!,
            tier: prev.battle.raidTier ?? prev.farmLoopRaid!.tier ?? 0,
            autoClimbTier: nextAuto,
          }
        : {
            kind: 'raid_legendary' as const,
            raidId,
            tier: curTier,
            autoClimbTier: true,
          };
      return {
        ...prev,
        farmLoopRaid: nextLoop,
        logs: pushLog(
          prev.logs,
          'raid',
          nextAuto
            ? '⬆ 已开启团战自动升阶连刷（通关自动挑战下一阶）'
            : '⏸ 已关闭团战自动升阶（保持当前阶连刷）'
        ),
      };
    });
  };

  const handleOpenLastOfflineReport = () => {
    setState((prev) =>
      prev.lastOfflineReport ? { ...prev, pendingOfflineReport: prev.lastOfflineReport } : prev
    );
  };

  const handleOpenEndgameTarget = (
    target: 'legendary' | 'elite' | 'world_boss' | 'tower' | 'dex' | 'team'
  ) => {
    if (target === 'dex') {
      setShopSubTab('dex');
      setActiveTab('shop');
    } else if (target === 'team') {
      setTeamSubTab('team');
      setActiveTab('team');
    } else {
      openRaidsWithTarget({ tab: target });
    }
  };

  // Multi-mirror GitHub OTA auto-update state
  const [updateCheck, setUpdateCheck] = useState<UpdateCheckResult | null>(null);
  const [updateChecking, setUpdateChecking] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<{ percent: number; text: string } | null>(null);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const lastTickRef = useRef<number>(Date.now());
  const hiddenAtRef = useRef<number | null>(null);
  const isHiddenRef = useRef<boolean>(
    typeof document !== 'undefined' && document.visibilityState === 'hidden'
  );
  const starterOpenRef = useRef(state.starterChosen === false);
  starterOpenRef.current = state.starterChosen === false;

  // Sync master Web Audio volume with state
  const effectiveVolume = state.soundEnabled ? state.soundVolume : 0;
  useEffect(() => {
    setMasterVolume(effectiveVolume);
  }, [effectiveVolume]);

  const handleSetVolume = (vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setState((prev) => ({
      ...prev,
      soundVolume: clamped,
      soundEnabled: clamped > 0,
    }));
  };

  const handleToggleSound = () => {
    setState((prev) => {
      const nextEnabled = !prev.soundEnabled;
      return {
        ...prev,
        soundEnabled: nextEnabled,
        soundVolume: nextEnabled && prev.soundVolume <= 0 ? 0.7 : prev.soundVolume,
      };
    });
  };

  // Subscribe to native OTA updater bridge & run silent startup check
  useEffect(() => {
    const unsub = subscribeUpdateEvents((evt) => {
      if (evt.type === 'check_result') {
        const res = evt.payload as UpdateCheckResult;
        setUpdateCheck(res);
        setUpdateChecking(false);
        if (!res.success && res.errorMessage) {
          setUpdateMessage(res.errorMessage);
        } else if (res.success && !res.hasUpdate) {
          setUpdateMessage('当前已是最新版本！');
        }
      } else if (evt.type === 'download_progress') {
        const p = evt.payload as { percent: number; text: string };
        setDownloadProgress(p);
      } else if (evt.type === 'download_complete') {
        setDownloadProgress({ percent: 100, text: String(evt.payload) });
        setUpdateMessage(String(evt.payload));
      } else if (evt.type === 'download_error' || evt.type === 'permission_needed') {
        setDownloadProgress(null);
        setUpdateMessage(String(evt.payload));
      }
    });

    if (getAppInfo().isNative) {
      const boot = window.setTimeout(() => {
        void triggerCheckUpdate();
      }, 2500);
      return () => {
        window.clearTimeout(boot);
        unsub();
      };
    }
    return unsub;
  }, []);

  // 120ms Smooth Idle Simulation Loop (pauses while picking starter or in background)
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (isHiddenRef.current || document.visibilityState === 'hidden') return;
      const now = Date.now();
      const rawDelta = now - lastTickRef.current;
      lastTickRef.current = now;
      if (starterOpenRef.current) return;
      if (rawDelta >= 30_000) {
        setState((prev) => computeOfflineProgress(prev, rawDelta / 1000, Math.random, now)?.nextState ?? prev);
        return;
      }
      setState((prev) => stepGameState(prev, rawDelta, Math.random, now));
    }, 120);
    return () => window.clearInterval(timer);
  }, []);

  // Reactive Pokémon Web Audio SFX hooks
  const prevSfxRef = useRef({
    caught: state.stats.totalCaught,
    shinies: state.stats.totalShinies,
    gyms: state.defeatedGymIds.length,
    raids: state.stats.totalRaidsWon,
    latestEvoLogId: state.logs.find((l) => l.kind === 'evolve')?.id ?? null,
    captureState: state.battle?.capturePhase?.result ?? null,
    shinyEnemyId: state.battle?.enemyQueue[state.battle.enemyIndex]?.shiny
      ? state.battle.id
      : null,
  });

  useEffect(() => {
    const prev = prevSfxRef.current;
    const enabled = state.soundEnabled;
    const curLatestEvoId = state.logs.find((l) => l.kind === 'evolve')?.id ?? null;
    const curCapState = state.battle?.capturePhase?.result ?? null;
    const curShinyBattle = state.battle?.enemyQueue[state.battle.enemyIndex]?.shiny
      ? state.battle.id
      : null;

    if (curCapState === 'shaking' && prev.captureState !== 'shaking') {
      playBallShakeSfx(enabled);
    }
    if (state.stats.totalShinies > prev.shinies || (curShinyBattle && curShinyBattle !== prev.shinyEnemyId)) {
      playShinySparkleSfx(enabled);
    } else if (state.stats.totalCaught > prev.caught) {
      playCatchSuccessSfx(Boolean(state.battle?.capturePhase?.wasNewDex), enabled);
    }
    if (state.defeatedGymIds.length > prev.gyms || state.stats.totalRaidsWon > prev.raids) {
      playVictoryFanfareSfx(enabled);
    }
    if (curLatestEvoId && curLatestEvoId !== prev.latestEvoLogId) {
      playEvolutionSfx(enabled);
    }

    prevSfxRef.current = {
      caught: state.stats.totalCaught,
      shinies: state.stats.totalShinies,
      gyms: state.defeatedGymIds.length,
      raids: state.stats.totalRaidsWon,
      latestEvoLogId: curLatestEvoId,
      captureState: curCapState,
      shinyEnemyId: curShinyBattle,
    };
  }, [state]);

  // Auto-save every 4s & Android background/resume offline settlement
  useEffect(() => {
    const settleOfflineIfNeeded = () => {
      const now = Date.now();
      const anchor = hiddenAtRef.current ?? lastTickRef.current ?? stateRef.current.lastTickAt;
      const awayMs = now - anchor;
      hiddenAtRef.current = null;
      lastTickRef.current = now;
      if (!starterOpenRef.current && awayMs >= 30_000) {
        setState((prev) => computeOfflineProgress(prev, awayMs / 1000, Math.random, now)?.nextState ?? prev);
      }
    };

    const saver = window.setInterval(() => {
      if (isHiddenRef.current || document.visibilityState === 'hidden') return;
      saveGameState(stateRef.current);
    }, 4000);

    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        isHiddenRef.current = true;
        const now = Date.now();
        hiddenAtRef.current = now;
        saveGameState({ ...stateRef.current, lastTickAt: now });
      } else {
        isHiddenRef.current = false;
        settleOfflineIfNeeded();
      }
    };

    const onResume = () => {
      if (
        !isHiddenRef.current &&
        (hiddenAtRef.current !== null || Date.now() - lastTickRef.current >= 30_000)
      ) {
        settleOfflineIfNeeded();
      }
    };

    const onUnload = () => saveGameState(stateRef.current);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onResume);
    window.addEventListener('pageshow', onResume);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.clearInterval(saver);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', onResume);
      window.removeEventListener('pageshow', onResume);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, []);

  const totalDex = countTotalDex(state);
  const levelCap = getCurrentLevelCap(state);
  const activeAvatar =
    TRAINER_AVATARS.find((a) => a.id === state.trainerProfile?.avatarId) ?? TRAINER_AVATARS[0];
  const activeBorder =
    TRAINER_BORDERS.find((b) => b.id === state.trainerProfile?.borderId) ?? TRAINER_BORDERS[0];

  const missionItems = useMemo<MissionViewItem[]>(() => {
    const claimedSet = new Set(state.claimedMissions ?? []);
    return ALL_MISSIONS.map((m) => {
      const prog = getMissionProgress(state, m);
      const claimKey = getMissionClaimKey(m.id);
      return {
        id: m.id,
        category: m.category,
        title: m.title,
        desc: m.desc,
        current: prog.current,
        target: prog.target,
        claimed: claimedSet.has(claimKey),
        rewardText: formatMissionReward(m.reward),
      };
    });
  }, [state]);

  const claimableMissionsCount = missionItems.filter(
    (m) => !m.claimed && m.current >= m.target
  ).length;

  const handleWonderTradeSpecies = (
    speciesId: number,
    tier: 'normal' | 'premium',
    useShinySpare?: boolean
  ): WonderTradeRecord | null => {
    const res = performWonderTradeBySpecies(
      stateRef.current,
      speciesId,
      tier,
      Math.random,
      Date.now(),
      useShinySpare
    );
    if (!res) return null;
    stateRef.current = res.state;
    setState(res.state);
    return res.record;
  };

  const handleHatchEgg = (
    eggId: string
  ): { speciesId: number; shiny: boolean; wasNewDex: boolean; wasFusion: boolean } | null => {
    const res = hatchEgg(stateRef.current, eggId);
    if (!res) return null;
    stateRef.current = res.state;
    setState(res.state);
    return {
      speciesId: res.speciesId,
      shiny: res.shiny,
      wasNewDex: res.wasNewDex,
      wasFusion: res.wasFusion,
    };
  };

  const handleReviveFossil = (
    fossilId: string
  ): { speciesId: number; shiny: boolean; wasNewDex: boolean; wasFusion: boolean } | null => {
    const res = reviveFossil(stateRef.current, fossilId);
    if (!res) return null;
    stateRef.current = res.state;
    setState(res.state);
    return {
      speciesId: res.speciesId,
      shiny: res.shiny,
      wasNewDex: res.wasNewDex,
      wasFusion: res.wasFusion,
    };
  };

  const handleSpinSlots = (
    bet: 10 | 50 | 100
  ): { reels: string[]; payout: number; isJackpot: boolean; message: string } | null => {
    const res = spinGameCornerSlots(stateRef.current, bet);
    if (!res) return null;
    stateRef.current = res.state;
    setState(res.state);
    return {
      reels: res.reels,
      payout: res.payout,
      isJackpot: res.isJackpot,
      message: res.message,
    };
  };

  const handlePlayPachinko = (
    bet: 20 | 50 | 100
  ): { pocketIdx: number; pocketLabel: string; rewardText: string; isJackpot: boolean } | null => {
    const res = playPachinko(stateRef.current, bet);
    if (!res) return null;
    stateRef.current = res.state;
    setState(res.state);
    return {
      pocketIdx: res.pocketIdx,
      pocketLabel: res.pocketLabel,
      rewardText: res.rewardText,
      isJackpot: res.isJackpot,
    };
  };

  const handleDropCoinPusher = (
    bet: 15 | 50
  ): { coinsPushed: number; rewardText: string; jackpotTriggered: boolean; meterAfter: number } | null => {
    const res = dropCoinPusher(stateRef.current, bet);
    if (!res) return null;
    stateRef.current = res.state;
    setState(res.state);
    return {
      coinsPushed: res.coinsPushed,
      rewardText: res.rewardText,
      jackpotTriggered: res.jackpotTriggered,
      meterAfter: res.meterAfter,
    };
  };

  const handleClaimAllCelebrityGifts = () => {
    const res = claimAllCelebrityDailyGifts(stateRef.current);
    if (!res) return;
    stateRef.current = res.state;
    setState(res.state);
    showFloatingToast(`🎁 ${res.summary}`);
  };

  const handleQuickOptimizeForRaid = (targetId: string, tier?: number) => {
    const cur = stateRef.current;
    const normalizedId = targetId.startsWith('mega:')
      ? `mega_raid:${targetId.slice('mega:'.length)}`
      : targetId;
    const targets = listAdvisorTargets(cur);
    const matched = targets.find((t) => t.id === normalizedId || t.id === targetId);
    if (!matched) return;
    const scaled =
      typeof tier === 'number' ? scaleAdvisorTargetForTier(matched, tier) : matched;
    const report = findOptimalPartyForTarget(cur, scaled);
    const next = applyOptimalParty(cur, report.optimalPartyUids);
    stateRef.current = next;
    setState(next);
    showFloatingToast(
      `⚡ 已优化【${scaled.label}】阵容（胜率 ${report.currentSim.winRatePct}% → ${report.optimalSim.winRatePct}%）`
    );
  };

  const handleChallengeAdvisorTarget = (target: AdvisorTarget) => {
    if (target.kind === 'tower') {
      setState((prev) => startBattleTowerRun(prev));
      setActiveTab('raids');
      return;
    }
    if (target.kind === 'gym') {
      const gymId = target.id.replace(/^gym:/, '');
      setState((prev) => startGymBattle(prev, gymId));
    } else if (target.kind === 'raid_legendary') {
      const raidId = target.id.replace(/^raid:/, '');
      setState((prev) =>
        startLegendaryRaid(
          prev,
          raidId,
          Math.random,
          Date.now(),
          (target as AdvisorTarget & { raidTier?: number }).raidTier ?? 0
        )
      );
    } else if (target.kind === 'raid_mega') {
      const raidId = target.id.replace(/^mega_raid:/, '');
      setState((prev) => startWeatherMegaRaid(prev, raidId));
    } else if (target.kind === 'elite') {
      const challengeId = target.id.replace(/^elite:/, '');
      setState((prev) => startEliteChallenge(prev, challengeId));
    }
    setActiveTab('adventure');
  };

  const navItems: Array<{ id: TabId; label: string; icon: typeof Swords; badge?: boolean }> = [
    { id: 'adventure', label: '冒险', icon: Swords },
    { id: 'map', label: '地图', icon: Compass },
    { id: 'team', label: '队伍', icon: Users },
    { id: 'raids', label: '传说战', icon: Flame },
    { id: 'shop', label: '商店图鉴', icon: ShoppingBag },
  ];

  return (
    <div className="h-[100dvh] w-full flex justify-center bg-[#05070c] overflow-hidden">
      {/* Xiaomi 14 400x890 Portrait Frame */}
      <div className="relative w-full max-w-[412px] h-full flex flex-col bg-[#0b101b] border-x border-white/8 shadow-2xl overflow-hidden">
        {floatingToast && (
          <div className="pointer-events-none fixed top-14 left-1/2 -translate-x-1/2 z-50 max-w-[360px] w-[calc(100%-24px)] px-3.5 py-2 rounded-2xl border border-amber-300/80 bg-gradient-to-r from-indigo-950/95 via-amber-900/95 to-fuchsia-950/95 text-center text-[11.5px] font-black text-amber-100 shadow-[0_10px_30px_rgba(251,191,36,0.35)]">
            {floatingToast}
          </div>
        )}
        {/* Top Trainer HUD */}
        <header
          className="relative shrink-0 px-3 pb-2 bg-gradient-to-r from-[#121a2d] via-[#152038] to-[#1a1830] border-b border-white/10"
          style={{ paddingTop: 'max(var(--safe-top), 10px)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setTrainerCardOpen(true)}
              aria-label="打开训练家名片"
              className={`flex items-center gap-2 min-w-0 rounded-xl border ${activeBorder.borderClass} ${activeBorder.glowClass} bg-black/25 hover:bg-white/5 px-1.5 py-1 text-left transition active:scale-[0.98]`}
            >
              <div
                className="w-7 h-7 rounded-full border border-white/25 flex items-center justify-center shrink-0 text-sm leading-none"
                style={{ background: activeAvatar.bg }}
              >
                {activeAvatar.icon}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-black text-white truncate flex items-center gap-1.5">
                  <span className="truncate">{state.trainerName}</span>
                  <span className="px-1.5 py-[0.5px] rounded bg-amber-400/20 border border-amber-400/45 text-[9px] text-amber-200 tabular-nums shrink-0">
                    上限 Lv.{levelCap}
                  </span>
                </div>
                <div className="text-[9.5px] text-slate-400 flex items-center gap-2 tabular-nums">
                  <span className="flex items-center gap-0.5 text-sky-300 font-bold">
                    <BookOpen className="w-2.5 h-2.5" />
                    {totalDex.caught}/{totalDex.total}
                  </span>
                  <span className="text-amber-300 font-bold">✨{totalDex.shiny}</span>
                  <span>🏅{state.defeatedGymIds.length}</span>
                </div>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setVolumeOpen((v) => !v)}
                aria-label="调节音量"
                className={`p-1.5 rounded-xl border active:scale-95 ${
                  volumeOpen
                    ? 'bg-sky-400/25 border-sky-400/65 text-sky-200'
                    : effectiveVolume <= 0
                      ? 'bg-slate-800/70 border-white/15 text-slate-400'
                      : 'bg-sky-400/15 border-sky-400/40 text-sky-200'
                }`}
              >
                {effectiveVolume <= 0 ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : effectiveVolume <= 0.5 ? (
                  <Volume1 className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setMissionsOpen(true)}
                aria-label="打开任务与成就"
                className="relative p-1.5 rounded-xl bg-amber-400/18 border border-amber-400/45 text-amber-200 active:scale-95"
              >
                <Gift className="w-3.5 h-3.5" />
                {claimableMissionsCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[14px] h-3.5 px-0.5 rounded-full bg-rose-500 text-white text-[8px] font-black flex items-center justify-center tabular-nums">
                    {claimableMissionsCount}
                  </span>
                )}
              </button>
              <div className="flex flex-col items-end text-[10px] font-extrabold tabular-nums">
                <span className="text-amber-300">🪙 {state.coins.toLocaleString()}</span>
                <span className="text-purple-300">✨ {state.stardust.toLocaleString()} 星尘</span>
              </div>
            </div>
          </div>
        </header>

        {/* Quick Volume Popover */}
        {volumeOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setVolumeOpen(false)}
              aria-hidden="true"
            />
            <div className="relative z-50 mx-3 mt-1.5 -mb-1 rounded-2xl border border-sky-400/40 bg-[#121a2e]/98 p-3 shadow-[0_14px_36px_rgba(0,0,0,0.65)]">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-black text-sky-200 flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5" />
                  游戏音效音量
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-black text-amber-300 tabular-nums">
                    {Math.round(effectiveVolume * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={handleToggleSound}
                    className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold active:scale-95 ${
                      effectiveVolume <= 0
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                        : 'bg-rose-500/20 border-rose-400/45 text-rose-200'
                    }`}
                  >
                    {effectiveVolume <= 0 ? '取消静音' : '静音'}
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.round(effectiveVolume * 100)}
                onChange={(e) => handleSetVolume(Number(e.target.value) / 100)}
                aria-label="音效音量滑块"
                className="w-full accent-sky-400 h-2 rounded-lg bg-slate-800 cursor-pointer"
              />
              <div className="mt-2 flex items-center gap-1">
                {[
                  { label: '静音', val: 0 },
                  { label: '30%', val: 0.3 },
                  { label: '60%', val: 0.6 },
                  { label: '100%', val: 1 },
                ].map((preset) => {
                  const active = Math.abs(effectiveVolume - preset.val) < 0.02;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => handleSetVolume(preset.val)}
                      className={`flex-1 py-1 rounded-lg border text-[10px] font-bold active:scale-95 ${
                        active
                          ? 'bg-sky-400/25 border-sky-400/65 text-sky-100'
                          : 'bg-black/35 border-white/10 text-slate-300'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={effectiveVolume <= 0}
                  onClick={() => {
                    setMasterVolume(effectiveVolume);
                    playVolumePreviewSfx();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-400/20 border border-amber-400/50 disabled:opacity-35 text-[10px] font-black text-amber-200 active:scale-95 shrink-0"
                >
                  🔊 试听
                </button>
              </div>
            </div>
          </>
        )}

        {/* Silent Startup OTA Update Notification Banner */}
        {updateCheck?.success && updateCheck.hasUpdate && updateCheck.info && (
          <div className="shrink-0 px-3 py-1.5 bg-gradient-to-r from-[#3a2a10] via-[#2b2112] to-[#3a2a10] border-b border-amber-400/45 flex flex-col gap-1 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-amber-200 flex items-center gap-1.5 truncate">
                <CloudDownload className="w-3.5 h-3.5 shrink-0" />
                发现新版本 v{updateCheck.info.versionName}
                {updateCheck.info.sizeText ? ` (${updateCheck.info.sizeText})` : ''}
              </span>
              <button
                type="button"
                disabled={Boolean(downloadProgress && downloadProgress.percent < 100)}
                onClick={() => {
                  setUpdateMessage(null);
                  setDownloadProgress({ percent: 0, text: '正在连接更新源...' });
                  triggerDownloadAndInstall();
                }}
                className="px-2.5 py-0.5 rounded-lg bg-amber-400 disabled:opacity-50 text-slate-950 font-extrabold text-[10px] shrink-0 active:scale-95"
              >
                {downloadProgress && downloadProgress.percent < 100
                  ? `${downloadProgress.percent}%`
                  : '一键更新'}
              </button>
            </div>
            {downloadProgress && (
              <div className="h-1 rounded-full bg-black/50 overflow-hidden">
                <div
                  className="h-full bg-amber-300 transition-all"
                  style={{ width: `${downloadProgress.percent}%` }}
                />
              </div>
            )}
          </div>
        )}

        {/* Scrollable Body */}
        <main className="flex-1 overflow-y-auto poke-scroll">
          {activeTab === 'adventure' && (
            <AdventureTab
              state={state}
              claimableMissionsCount={claimableMissionsCount}
              onOpenMissions={() => setMissionsOpen(true)}
              onOpenAdvisor={() => {
                setAdvisorInitialTab('party');
                setAdvisorOpen(true);
              }}
              onOpenAdvisorTrain={() => {
                setAdvisorInitialTab('train');
                setAdvisorOpen(true);
              }}
              onOpenPlanner={() => setPlannerOpen(true)}
              onClaimLeagueShinyEgg={(regionId) => {
                const res = claimLeagueShinyEgg(stateRef.current, regionId);
                if (res) {
                  stateRef.current = res.state;
                  setState(res.state);
                  showFloatingToast(
                    `✨ 孵化出 ${res.name}${res.isNewShinyFamily ? '（全新闪光家族！）' : ''}`
                  );
                }
              }}
              onStartRoaming={() => setState((prev) => startRoamingBattle(prev))}
              onClaimZygarde={() => {
                const res = claimZygardeCellsReward(stateRef.current);
                if (res) {
                  stateRef.current = res.state;
                  setState(res.state);
                  showFloatingToast(`🧬 成功召唤${res.shiny ? '✨闪光' : ''}基格尔德！`);
                }
              }}
              onClaimSpiritomb={() => {
                const res = claimSpiritombSoulsReward(stateRef.current);
                if (res) {
                  stateRef.current = res.state;
                  setState(res.state);
                  showFloatingToast(`👻 成功召唤${res.shiny ? '✨闪光' : ''}花岩怪！`);
                }
              }}
              onOpenWonderTrade={() => {
                setTeamSubTab('trade');
                setActiveTab('team');
              }}
              onOpenMegaStudio={() => {
                setTeamSubTab('mega');
                setActiveTab('team');
              }}
              onOpenTeamEvolve={() => {
                setTeamSubTab('team');
                setTeamBoxFilter('evolve');
                setActiveTab('team');
              }}
              onBuyBerry={(bid, qty) => setState((prev) => buyBerry(prev, bid, qty))}
              onChallengeGym={(gid) => setState((prev) => startGymBattle(prev, gid))}
              onAutoCounterTeam={(gid) => setState((prev) => autoBuildPartyForNextGym(prev, gid))}
              onActivateBerry={(bid, qty) => setState((prev) => activateBerry(prev, bid, qty))}
              onBuyAndActivateBerry={(bid) => setState((prev) => buyAndActivateBerry(prev, bid))}
              onToggleAutoRefillBerry={() => setState((prev) => toggleAutoRefillBerry(prev))}
              onToggleAutoBuyBerry={() => setState((prev) => toggleAutoBuyBerry(prev))}
              canClaimJirachiWish={canClaimJirachiWish(state)}
              onClaimJirachiWish={() => {
                const res = claimJirachiWish(stateRef.current);
                if (res) {
                  stateRef.current = res.state;
                  setState(res.state);
                  showFloatingToast(`🌠 基拉祈许愿达成：${res.rewardText}`);
                }
              }}
              onOpenBatterySaver={() => setBatterySaverOpen(true)}
              onToggleSpeed={() =>
                setState((prev) => ({ ...prev, gameSpeed: prev.gameSpeed === 1 ? 2 : 1 }))
              }
              onOpenMap={() => setActiveTab('map')}
              onOpenRaids={openRaidsWithTarget}
              onTravelRoute={(rid) => setState((prev) => travelToRoute(prev, rid))}
              onDismissVictoryPhase={() => setState((prev) => dismissVictoryPhase(prev))}
              onSetHuntingTarget={(speciesId) => setState((prev) => setHuntingTarget(prev, speciesId))}
              onResetTelemetry={() => setState((prev) => resetBattleTelemetry(prev))}
              onToggleAutoDexCruise={() =>
                setState((prev) =>
                  updateAutoCatch(prev, { autoDexCruise: !prev.autoCatch.autoDexCruise })
                )
              }
              onToggleFarmLoopGym={(gymId) => setState((prev) => setFarmLoopGym(prev, gymId))}
              onSetFarmLoopRaid={(loop) => setState((prev) => setFarmLoopRaid(prev, loop))}
              onTapBattleAssist={() => setState((prev) => tapBattleAssist(prev).state)}
              onSwitchLegendaryRaidTier={handleSwitchLegendaryRaidTier}
              onToggleAutoClimbRaid={handleToggleAutoClimbRaid}
              onOpenLastOfflineReport={handleOpenLastOfflineReport}
              onOpenEndgameTarget={handleOpenEndgameTarget}
            />
          )}

          {activeTab === 'map' && (
            <MapTab
              state={state}
              onTravelRoute={(rid) => {
                setState((prev) => travelToRoute(prev, rid));
                setActiveTab('adventure');
              }}
              onChallengeGym={(gid) => {
                setState((prev) => startGymBattle(prev, gid));
                setActiveTab('adventure');
              }}
              onToggleFarmLoopGym={(gymId) => setState((prev) => setFarmLoopGym(prev, gymId))}
              onSummonWeather={(regId) => setState((prev) => summonRegionWeather(prev, regId))}
              onSummonExactWeather={(regId, w) => setState((prev) => summonExactWeather(prev, regId, w))}
              onTrackPokemon={(routeId, speciesId, reqW) => {
                setState((prev) => trackRoutePokemon(prev, routeId, speciesId, reqW));
                setActiveTab('adventure');
              }}
              onReviveFossil={handleReviveFossil}
              onBuyTokens={(coins) => setState((prev) => buyGameCornerTokens(prev, coins))}
              onSpinSlots={handleSpinSlots}
              onPlayPachinko={handlePlayPachinko}
              onDropCoinPusher={handleDropCoinPusher}
              onRedeemPrize={(pid) => setState((prev) => redeemGameCornerPrize(prev, pid))}
              onStartExpedition={(routeId, partyUids) =>
                setState((prev) => startUndergroundExpedition(prev, routeId, partyUids))
              }
              onClaimExpedition={(runId) =>
                setState((prev) => {
                  const res = claimUndergroundExpedition(prev, runId);
                  return res ? res.state : prev;
                })
              }
              onToggleAutoRepeatExpeditions={() =>
                setState((prev) => toggleAutoRepeatExpeditions(prev))
              }
              onCraftSupremeGem={() => setState((prev) => craftSupremeGemFromLegendary(prev))}
              onShatterGem={() => setState((prev) => shatterLegendaryGem(prev))}
              onCraftShardsCandy={() => setState((prev) => craftRareCandyFromShards(prev))}
              onUpdateState={(next) => {
                stateRef.current = next;
                setState(next);
              }}
              onToggleRegionLock={() =>
                setState((prev) => ({
                  ...prev,
                  hardcoreRegionLock: !prev.hardcoreRegionLock,
                }))
              }
            />
          )}

          {activeTab === 'team' && (
            <TeamTab
              state={state}
              subTab={teamSubTab}
              onChangeSubTab={setTeamSubTab}
              boxFilter={teamBoxFilter}
              onChangeBoxFilter={setTeamBoxFilter}
              onToggleParty={(uid) => setState((prev) => togglePartyMember(prev, uid))}
              onReorderParty={(fromIdx, toIdx) =>
                setState((prev) => reorderPartyMember(prev, fromIdx, toIdx))
              }
              onMovePartyToLead={(uid) => setState((prev) => movePartyMemberToLead(prev, uid))}
              onSetBuddy={(uid) => setState((prev) => setBuddyPokemon(prev, uid))}
              onEquipMega={(uid, megaId) => setState((prev) => equipMegaStone(prev, uid, megaId))}
              onSwitchForm={(uid, formId) => setState((prev) => switchPokemonForm(prev, uid, formId))}
              onManualEvolve={(uid, tid) => setState((prev) => manualEvolvePokemon(prev, uid, tid))}
              onUpgradeSupreme={(uid) => setState((prev) => upgradeSupremeRank(prev, uid))}
              onUpgradeSupremeRank={(uid) => setState((prev) => upgradeSupremeRank(prev, uid))}
              onUpgradeGemRank={(uid) => setState((prev) => upgradeGemRank(prev, uid))}
              onUnlockDaycareSlot={() => setState((prev) => unlockDaycareSlot(prev))}
              onAutoCounterTeam={() => setState((prev) => autoBuildPartyForNextGym(prev))}
              onSavePreset={(slotIndex) => setState((prev) => saveTeamPreset(prev, slotIndex))}
              onApplyPreset={(slotIndex) => setState((prev) => applyTeamPreset(prev, slotIndex))}
              onDeletePreset={(slotIndex) => setState((prev) => deleteTeamPreset(prev, slotIndex))}
              onOpenAdvisor={() => {
                setAdvisorInitialTab('party');
                setAdvisorOpen(true);
              }}
              onOpenRaids={openRaidsWithTarget}
              onToggleLock={(uid) => setState((prev) => togglePokemonLock(prev, uid))}
              onToggleShinyVisual={(uid) => setState((prev) => toggleShinyVisual(prev, uid))}
              onTogglePartyPin={(uid) => setState((prev) => togglePartyPin(prev, uid))}
              onEvolveAllReady={() => setState((prev) => evolveAllReadyPokemon(prev))}
              onConsolidateDuplicates={() => setState((prev) => consolidateDuplicatePokemon(prev))}
              onWonderTradeSpecies={handleWonderTradeSpecies}
              onToggleDaycareSlot={(uid) => setState((prev) => toggleDaycareSlot(prev, uid))}
              onSetDaycareDitto={(uid) => setState((prev) => setDaycareDitto(prev, uid))}
              onToggleDaycareHelper={(uid) => setState((prev) => toggleDaycareHelper(prev, uid))}
              onPetDaycare={() => setState((prev) => petDaycarePokemon(prev))}
              onClaimManaphyQuest={() => setState((prev) => claimManaphyQuestReward(prev))}
              onBuyEgg={(kind) => setState((prev) => buyHatcheryEgg(prev, kind))}
              onHatchEgg={handleHatchEgg}
              onAutoFillDaycare={() => {
                const cur = stateRef.current;
                const next = autoFillDaycareSlots(cur);
                stateRef.current = next;
                setState(next);
                const slotsCount = next.daycare?.slotUids.length ?? 0;
                const helperCount = next.daycare?.helperUids?.length ?? 0;
                const hasDitto = Boolean(next.daycare?.dittoUid);
                const changed =
                  next.daycare?.slotUids.join(',') !== cur.daycare?.slotUids.join(',') ||
                  (next.daycare?.dittoUid ?? null) !== (cur.daycare?.dittoUid ?? null) ||
                  (next.daycare?.helperUids ?? []).join(',') !==
                    (cur.daycare?.helperUids ?? []).join(',');
                showFloatingToast(
                  changed
                    ? `⚡ 已自动填满培育屋：寄养 ${slotsCount} · ${hasDitto ? '百变怪已入驻' : '无闲置百变怪'} · 幻兽 ${helperCount}/2`
                    : '⚡ 培育屋已满或暂无闲置可填入的宝可梦'
                );
              }}
              onToggleDaycareAutoHatch={() => setState((prev) => toggleDaycareAutoHatch(prev))}
              onToggleDaycareAutoFill={() => setState((prev) => toggleDaycareAutoFill(prev))}
              onCycleDaycareRotateMode={() => setState((prev) => cycleDaycareRotateMode(prev))}
              onToggleDaycareQueue={(uid) => setState((prev) => toggleDaycareQueue(prev, uid))}
              onMoveDaycareQueueItem={(uid, dir) =>
                setState((prev) => moveDaycareQueueItem(prev, uid, dir))
              }
              onSmartFillDaycareQueue={() => setState((prev) => smartFillDaycareQueue(prev))}
              onClearDaycareQueue={() => setState((prev) => clearDaycareQueue(prev))}
              onHatchAllReadyEggs={() => {
                const res = hatchAllReadyEggs(stateRef.current);
                if (res.count > 0) {
                  stateRef.current = res.state;
                  setState(res.state);
                  showFloatingToast(
                    res.shinies > 0
                      ? `⚡ 一键孵化完成：${res.count} 枚蛋破壳（✨${res.shinies} 闪光！）`
                      : `⚡ 一键孵化完成：${res.count} 枚蛋已破壳`
                  );
                }
              }}
              onUseMint={(uid, nature) => setState((prev) => applyNatureMint(prev, uid, nature))}
              onUseRainbowPokeblock={(uid, nature) =>
                setState((prev) => applyRainbowPokeblock(prev, uid, nature))
              }
              onFeedTaste={(uid, statIdx) =>
                setState((prev) => feedPokeblockTaste(prev, uid, statIdx, 5))
              }
              onResetTaste={(uid) => setState((prev) => resetPokeblockTaste(prev, uid))}
              onApplyOptimalTaste={(uid) =>
                setState((prev) => applyOptimalPokeblockPlan(prev, uid))
              }
              onUpdateState={(next) => {
                stateRef.current = next;
                setState(next);
              }}
              onUseBottleCap={(uid) => setState((prev) => applyGoldBottleCap(prev, uid))}
              onUseVitamin={(uid, statIdx) => setState((prev) => applyEvVitamin(prev, uid, statIdx))}
              onMaxEvStat={(uid, statIdx) =>
                setState((prev) => maxEvStatWithVitamins(prev, uid, statIdx))
              }
              onApplyRecommendedEvs={(uid) =>
                setState((prev) => applyRecommendedEvsWithVitamins(prev, uid))
              }
              onResetEvs={(uid) => setState((prev) => resetPokemonEvs(prev, uid))}
              onToggleEvLock={(uid) => setState((prev) => togglePokemonEvLock(prev, uid))}
            />
          )}

          {activeTab === 'raids' && (
            <RaidsTab
              state={state}
              selectedTierByRaid={selectedTierByRaid}
              onSelectRaidTier={(raidId, tier) =>
                setSelectedTierByRaid((prev) => ({ ...prev, [raidId]: tier }))
              }
              onStartLegendaryRaid={(rid, tier) => {
                const nextTier = tier ?? 0;
                setSelectedTierByRaid((prev) => ({ ...prev, [rid]: nextTier }));
                setState((prev) => startLegendaryRaid(prev, rid, Math.random, Date.now(), nextTier));
                setActiveTab('adventure');
              }}
              onStartMegaRaid={(rid) => {
                setState((prev) => startWeatherMegaRaid(prev, rid));
                setActiveTab('adventure');
              }}
              onStartShinyRaid={(rid) => {
                setState((prev) => startShinyRaid(prev, rid));
                setActiveTab('adventure');
              }}
              onBuyRaidTicket={() => setState((prev) => buyRaidTicket(prev))}
              onSetFarmLoopRaid={(loop) => {
                const next = setFarmLoopRaid(stateRef.current, loop);
                stateRef.current = next;
                setState(next);
                if (loop && next.battle?.kind === loop.kind) {
                  setActiveTab('adventure');
                }
              }}
              onSummonWeather={(regId) => setState((prev) => summonRegionWeather(prev, regId))}
              onSummonExactWeather={(regId, w) => setState((prev) => summonExactWeather(prev, regId, w))}
              jumpTarget={raidJumpTarget}
              onConsumeJumpTarget={() => setRaidJumpTarget(null)}
              onStartTower={() => setState((prev) => startBattleTowerRun(prev))}
              onFightTowerFloor={() => setState((prev) => fightBattleTowerFloor(prev).state)}
              onClimbTowerBatch={() => setState((prev) => climbBattleTowerBatch(prev, 10))}
              onEmergencyHealTower={() => setState((prev) => applyTowerEmergencyHeal(prev))}
              onBuyBpItem={(itemId) => setState((prev) => buyBpShopItem(prev, itemId))}
              onStartEliteChallenge={(cid) => {
                setState((prev) => startEliteChallenge(prev, cid));
                setActiveTab('adventure');
              }}
              onAttackWorldBoss={(uids) =>
                setState((prev) => attackWorldBoss(prev, uids).state)
              }
              onThrowWorldBossBall={() =>
                setState((prev) => throwWorldBossBall(prev).state)
              }
              onChallengeArceusElite={(tier) =>
                setState((prev) => challengeArceusElite(prev, tier).state)
              }
              onQuickOptimizeForRaid={handleQuickOptimizeForRaid}
            />
          )}

          {activeTab === 'shop' && (
            <ShopDexTab
              state={state}
              subTab={shopSubTab}
              onChangeSubTab={setShopSubTab}
              updateCheck={updateCheck}
              updateChecking={updateChecking}
              downloadProgress={downloadProgress}
              updateMessage={updateMessage}
              onStartCheckUpdate={() => {
                setUpdateChecking(true);
                setUpdateMessage(null);
              }}
              onToggleSound={handleToggleSound}
              onSetSoundVolume={handleSetVolume}
              onToggleReducedBattleVfx={() => setState((prev) => toggleReducedBattleVfx(prev))}
              onRenameTrainer={(name) => setState((prev) => renameTrainer(prev, name))}
              onBuyBall={(bid, qty) => setState((prev) => buyBall(prev, bid, qty))}
              onBuyBerry={(bid, qty) => setState((prev) => buyBerry(prev, bid, qty))}
              onActivateBerry={(bid) => setState((prev) => activateBerry(prev, bid))}
              onToggleAutoRefillBerry={() => setState((prev) => toggleAutoRefillBerry(prev))}
              onToggleAutoBuyBerry={() => setState((prev) => toggleAutoBuyBerry(prev))}
              onBuyExpCandy={(qty) => setState((prev) => buyExpCandiesWithCoins(prev, qty))}
              onBuyTieredExpCandy={(tier, qty) => setState((prev) => buyTieredExpCandy(prev, tier, qty))}
              onBuyUpgrade={(uid) => setState((prev) => buyUpgrade(prev, uid))}
              onUpgradeFactory={(kind) => setState((prev) => upgradeCandyFactory(prev, kind))}
              onFeedCandy={(uid, type) => setState((prev) => feedCandyToPokemon(prev, uid, type))}
              onFeedCandyBulk={(uid, type) => setState((prev) => feedCandyBulk(prev, uid, type))}
              onUpdateState={(next) => {
                stateRef.current = next;
                setState(next);
              }}
              onUpdateAutoCatch={(patch) => setState((prev) => updateAutoCatch(prev, patch))}
              onImportSave={(code) => {
                const loaded = importSaveCode(code);
                if (!loaded) return false;
                setState(loaded);
                saveGameState(loaded);
                return true;
              }}
              onImportSaveJson={(rawText) => {
                const loaded = importSaveJson(rawText);
                if (!loaded) return false;
                setState(loaded);
                saveGameState(loaded);
                return true;
              }}
              onResetSave={() => setState(resetGameState())}
              onSimulateOffline={() =>
                setState((prev) => computeOfflineProgress(prev, 3600)?.nextState ?? prev)
              }
              onTravelRoute={(rid) => {
                setState((prev) => travelToRoute(prev, rid));
                setActiveTab('adventure');
              }}
              onTrackPokemon={(routeId, speciesId, reqW) => {
                setState((prev) => trackRoutePokemon(prev, routeId, speciesId, reqW));
                setActiveTab('adventure');
              }}
              onOpenRaids={openRaidsWithTarget}
              onOpenTrainerCard={() => setTrainerCardOpen(true)}
              onToggleRegionLock={() =>
                setState((prev) => ({
                  ...prev,
                  hardcoreRegionLock: !prev.hardcoreRegionLock,
                }))
              }
              onGiftCelebrity={(celebId, giftKind) =>
                setState((prev) => giftCelebrity(prev, celebId, giftKind))
              }
              onSummonCelebrityAssist={(celebId) =>
                setState((prev) => summonCelebrityAssist(prev, celebId))
              }
              onSelectCelebrityOutfit={(celebId, outfitId) =>
                setState((prev) => selectCelebrityOutfit(prev, celebId, outfitId))
              }
              onClaimAllCelebrityGifts={handleClaimAllCelebrityGifts}
              onCraftSupremeGem={() => setState((prev) => craftSupremeGemFromLegendary(prev))}
              onShatterGem={() => setState((prev) => shatterLegendaryGem(prev))}
              onCraftShardsCandy={() => setState((prev) => craftRareCandyFromShards(prev))}
            />
          )}
        </main>

        {/* Bottom 5-Tab Thumb Nav */}
        <nav
          className="shrink-0 grid grid-cols-5 border-t border-white/10 bg-[#0d1322]/96 backdrop-blur-md px-1.5 pt-1.5"
          style={{ paddingBottom: 'max(var(--safe-bottom), 10px)' }}
        >
          {navItems.map((it) => {
            const Icon = it.icon;
            const active = activeTab === it.id;
            return (
              <button
                key={it.id}
                type="button"
                onClick={() => setActiveTab(it.id)}
                className={`relative py-2 rounded-2xl flex flex-col items-center justify-center gap-1 transition active:scale-95 ${
                  active
                    ? 'text-amber-300 bg-amber-400/16 border border-amber-300/30 shadow-[0_0_16px_rgba(251,191,36,0.12)]'
                    : 'text-slate-400 border border-transparent'
                }`}
              >
                <div className="relative">
                  <Icon className="w-[19px] h-[19px]" strokeWidth={active ? 2.4 : 1.9} />
                  {it.badge && !active && (
                    <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-purple-400 animate-ping" />
                  )}
                </div>
                <span className="text-[10.5px] font-bold tracking-tight leading-none">{it.label}</span>
              </button>
            );
          })}
        </nav>

        {/* OLED Battery Saver Black-Screen Overlay */}
        {batterySaverOpen && (() => {
          const d = new Date(saverNow);
          const timeText = `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
          const routeName = ROUTE_MAP[state.activeRouteId]?.name ?? state.activeRouteId;
          const regionName = REGION_MAP[state.activeRegionId]?.name ?? '';
          const loopLabel = state.farmLoopRaid
            ? `连刷团战 · ${state.farmLoopRaid.raidId}`
            : state.farmLoopGymId
              ? `连刷道馆 · ${state.farmLoopGymId}`
              : `${regionName} · ${routeName}`;
          const tel = state.telemetry;
          const catches = tel?.catches ?? 0;
          const shinies = tel?.shinies ?? 0;
          const coinsEarned = tel?.coinsEarned ?? 0;
          const expEarned = tel?.expEarned ?? 0;

          return (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="OLED 省电挂机黑屏模式"
              onDoubleClick={() => setBatterySaverOpen(false)}
              className="fixed inset-0 z-[60] bg-[#000000] select-none flex flex-col items-center justify-between px-6 py-12 text-center"
            >
              <div className="flex flex-col items-center gap-2 mt-6">
                <div className="text-5xl font-light tracking-widest text-neutral-500 tabular-nums">
                  {timeText}
                </div>
                <div className="text-xs font-medium text-neutral-600 truncate max-w-[320px]">
                  {loopLabel}
                </div>
              </div>

              <div className="w-full max-w-[290px] grid grid-cols-2 gap-3 text-neutral-500 tabular-nums">
                <div className="rounded-xl border border-neutral-900 bg-neutral-950/60 py-3 px-2">
                  <div className="text-[10px] text-neutral-600">本次捕获</div>
                  <div className="text-base font-bold text-neutral-400 mt-0.5">
                    {catches.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl border border-neutral-900 bg-neutral-950/60 py-3 px-2">
                  <div className="text-[10px] text-neutral-600">✨ 闪光</div>
                  <div className="text-base font-bold text-amber-700/80 mt-0.5">
                    {shinies.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl border border-neutral-900 bg-neutral-950/60 py-3 px-2">
                  <div className="text-[10px] text-neutral-600">金币收益</div>
                  <div className="text-base font-bold text-neutral-400 mt-0.5">
                    +{coinsEarned.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl border border-neutral-900 bg-neutral-950/60 py-3 px-2">
                  <div className="text-[10px] text-neutral-600">经验收益</div>
                  <div className="text-base font-bold text-neutral-400 mt-0.5">
                    +{expEarned.toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-center gap-3 mb-2">
                <div className="text-[11px] text-neutral-600 tracking-wide">
                  双击屏幕退出省电挂机
                </div>
                <button
                  type="button"
                  onClick={() => setBatterySaverOpen(false)}
                  className="px-5 py-2 rounded-full border border-neutral-800 text-[11px] font-medium text-neutral-500 active:scale-95 active:text-neutral-300 transition"
                >
                  解锁屏幕
                </button>
              </div>
            </div>
          );
        })()}

        {/* Professor Oak Starter Selection Modal */}
        {state.starterChosen === false && (
          <StarterPickerModal
            onSelectStarter={(speciesId, trainerName) =>
              setState((prev) => chooseStarterPokemon(prev, speciesId, trainerName))
            }
          />
        )}

        {/* Daily Missions & Achievements Modal */}
        {missionsOpen && (
          <MissionsModal
            items={missionItems}
            onClaim={(id) => setState((prev) => claimMissionReward(prev, id))}
            onClaimAll={() => setState((prev) => claimAllMissionRewards(prev))}
            onClose={() => setMissionsOpen(false)}
          />
        )}

        {/* Tactical Advisor (Win-Rate Sim, Optimal Party & Route Radar) Modal */}
        {advisorOpen && (
          <TacticalAdvisorModal
            state={state}
            initialTab={advisorInitialTab}
            onClose={() => setAdvisorOpen(false)}
            onApplyOptimalParty={(uids) => setState((prev) => applyOptimalParty(prev, uids))}
            onFocusTrain={(uid) => setState((prev) => focusTrainPokemon(prev, uid))}
            onFeedRareCandy={(uid) => setState((prev) => feedCandyToPokemon(prev, uid, 'rare'))}
            onTravelRoute={(rid) => {
              setState((prev) => travelToRoute(prev, rid));
              setActiveTab('adventure');
            }}
            onToggleFarmLoopGym={(gymId) => setState((prev) => setFarmLoopGym(prev, gymId))}
            onChallengeTarget={handleChallengeAdvisorTarget}
          />
        )}

        {/* Standalone Free Team Simulator, RoadSearch, DepthSearch & Leveling/Taste Calculator */}
        {plannerOpen && (
          <PlannerPluginModal
            state={state}
            onClose={() => setPlannerOpen(false)}
            onApplyParty={(uids) => {
              setState((prev) => applyOptimalParty(prev, uids));
              setPlannerOpen(false);
              showFloatingToast('✅ 已应用模拟队伍至出战栏');
            }}
            onUpdateState={(next) => {
              stateRef.current = next;
              setState(next);
              showFloatingToast('✅ 已应用能量方块配点');
            }}
            onStartExpedition={(routeId, uids) => {
              setState((prev) => startUndergroundExpedition(prev, routeId, uids));
              showFloatingToast('🧭 已一键派出地下远征队！');
            }}
            onGoShop={() => {
              setPlannerOpen(false);
              setShopSubTab('shop');
              setActiveTab('shop');
            }}
            onGoBestExpRoute={() => {
              const unlockedRoutes = Object.values(ROUTE_MAP).filter(
                (r) =>
                  isRegionUnlocked(state, r.regionId) &&
                  getRegionBadges(state, r.regionId) >= r.requiredBadges
              );
              const best = unlockedRoutes.sort((a, b) => b.maxLevel - a.maxLevel)[0];
              if (best) {
                setState((prev) => travelToRoute(prev, best.id));
                setActiveTab('adventure');
                showFloatingToast(`🗺 已前往经验最高路线：${best.name} (Lv.${best.minLevel}~${best.maxLevel})`);
              }
              setPlannerOpen(false);
            }}
            onFocusTrain={(uid) => {
              setState((prev) => focusTrainPokemon(prev, uid));
              showFloatingToast('⭐ 已设为重点培养搭档');
            }}
            onTravelRoute={(rid) => {
              setState((prev) => travelToRoute(prev, rid));
              setActiveTab('adventure');
              setPlannerOpen(false);
            }}
          />
        )}

        {/* Trainer Card & Achievements Modal */}
        {trainerCardOpen && (
          <TrainerCardModal
            state={state}
            onClose={() => setTrainerCardOpen(false)}
            onSelectAvatar={(id) => setState((prev) => selectTrainerAvatar(prev, id))}
            onSelectBorder={(id) => setState((prev) => selectTrainerBorder(prev, id))}
          />
        )}

        {/* 8-Hour Offline Report Modal */}
        {state.pendingOfflineReport && (() => {
          const report = state.pendingOfflineReport;
          const elapsedText =
            report.elapsedSec < 60
              ? '<1分钟'
              : report.elapsedSec >= 3600
                ? `${Math.floor(report.elapsedSec / 3600)}小时${Math.floor((report.elapsedSec % 3600) / 60)}分钟`
                : `${Math.floor(report.elapsedSec / 60)}分钟`;
          const productionPills: Array<{ label: string; value: string; cls: string }> = [];
          if ((report.daycareCandies ?? 0) > 0) {
            productionPills.push({
              label: '培育屋糖果',
              value: `+${report.daycareCandies}`,
              cls: 'bg-pink-500/18 border-pink-400/45 text-pink-200',
            });
          }
          if ((report.factoryCandies ?? 0) > 0) {
            productionPills.push({
              label: '糖果工厂',
              value: `+${report.factoryCandies}`,
              cls: 'bg-cyan-500/18 border-cyan-400/45 text-cyan-200',
            });
          }
          if ((report.eggsGained ?? 0) > 0) {
            productionPills.push({
              label: '新产蛋',
              value: `+${report.eggsGained}`,
              cls: 'bg-amber-500/18 border-amber-400/45 text-amber-200',
            });
          }
          if ((report.expeditionsReady ?? 0) > 0) {
            productionPills.push({
              label: '地下远征可领',
              value: `${report.expeditionsReady}组`,
              cls: 'bg-emerald-500/18 border-emerald-400/45 text-emerald-200',
            });
          }
          const caughtSpecies = report.caughtSpecies ?? [];
          const levelUps = report.partyLevelUps ?? [];

          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
              <div className="w-full max-w-[360px] max-h-[84vh] overflow-y-auto poke-scroll poke-card-active rounded-2xl p-4">
                <div className="text-sm font-black text-amber-200">🌙 离线冒险收获汇报</div>
                <div className="mt-1 text-[11px] text-slate-300">
                  离线挂机 {elapsedText}（最高 8 小时）
                </div>
                {report.modeLabel && (
                  <div className="mt-1 inline-block px-2 py-0.5 rounded-lg bg-sky-500/18 border border-sky-400/40 text-[10px] font-bold text-sky-200">
                    {report.modeLabel}
                  </div>
                )}

                <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11px] tabular-nums">
                  <div className="p-2 rounded-xl bg-black/40 border border-white/6">
                    <div className="text-slate-400 text-[9.5px]">自动连胜</div>
                    <div className="font-black text-white">{report.battlesWon.toLocaleString()} 场</div>
                  </div>
                  <div className="p-2 rounded-xl bg-black/40 border border-white/6">
                    <div className="text-slate-400 text-[9.5px]">成功抓宠</div>
                    <div className="font-black text-emerald-300 leading-tight">
                      {report.caughtCount.toLocaleString()} 只
                      {report.newDexCount > 0 && (
                        <span className="ml-1 text-[9.5px] text-sky-300">+{report.newDexCount}新</span>
                      )}
                      {report.shiniesFound > 0 && (
                        <span className="ml-1 text-[9.5px] text-amber-300">✨{report.shiniesFound}</span>
                      )}
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-black/40 border border-white/6">
                    <div className="text-slate-400 text-[9.5px]">获得金币</div>
                    <div className="font-black text-amber-300">+{report.coinsGained.toLocaleString()}</div>
                  </div>
                  <div className="p-2 rounded-xl bg-black/40 border border-white/6">
                    <div className="text-slate-400 text-[9.5px]">获得星尘</div>
                    <div className="font-black text-purple-300">+{report.stardustGained.toLocaleString()}</div>
                  </div>
                </div>

                <div className="mt-1.5 px-2.5 py-1.5 rounded-xl bg-black/35 border border-sky-400/25 flex items-center justify-between text-[10.5px] tabular-nums">
                  <span className="text-slate-300 font-bold">队伍每人获得经验</span>
                  <span className="font-black text-sky-300">+{report.expPerParty.toLocaleString()} EXP</span>
                </div>

                {levelUps.length > 0 && (
                  <div className="mt-2.5">
                    <div className="text-[10px] font-black text-emerald-200 mb-1">⬆️ 队伍升级</div>
                    <div className="flex flex-wrap gap-1">
                      {levelUps.map((lv, idx) => (
                        <div
                          key={`${lv.speciesId}_${idx}`}
                          className="pl-1 pr-2 py-0.5 rounded-full bg-emerald-500/16 border border-emerald-400/40 flex items-center gap-1 text-[9.5px] font-bold text-emerald-100 tabular-nums"
                        >
                          <PokemonSprite speciesId={lv.speciesId} size={20} />
                          <span>{lv.name}</span>
                          <span className="text-amber-300">
                            Lv.{lv.fromLv}→{lv.toLv}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {productionPills.length > 0 && (
                  <div className="mt-2.5">
                    <div className="text-[10px] font-black text-purple-200 mb-1">🏭 挂机产线收获</div>
                    <div className="flex flex-wrap gap-1.5">
                      {productionPills.map((pill) => (
                        <span
                          key={pill.label}
                          className={`px-2 py-1 rounded-lg border text-[9.5px] font-bold tabular-nums ${pill.cls}`}
                        >
                          {pill.label} <strong className="font-black">{pill.value}</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {caughtSpecies.length > 0 ? (
                  <div className="mt-2.5">
                    <div className="text-[10px] font-black text-amber-200 mb-1.5">
                      🎁 捕获宝可梦明细
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {caughtSpecies.map((item) => (
                        <div
                          key={item.speciesId}
                          className={`relative p-1 rounded-xl border flex flex-col items-center text-center min-w-0 ${
                            item.shinyCount > 0
                              ? 'bg-amber-500/14 border-amber-400/50'
                              : item.isNew
                                ? 'bg-sky-500/12 border-sky-400/45'
                                : 'bg-black/40 border-white/10'
                          }`}
                        >
                          {item.isNew && (
                            <span className="absolute top-0.5 left-0.5 px-1 rounded bg-sky-400 text-slate-950 text-[7px] font-black leading-tight">
                              NEW
                            </span>
                          )}
                          {item.shinyCount > 0 && (
                            <span className="absolute top-0.5 right-0.5 text-[9px] leading-none">
                              ✨
                            </span>
                          )}
                          <PokemonSprite
                            speciesId={item.speciesId}
                            shiny={item.shinyCount > 0}
                            size={36}
                          />
                          <div className="text-[9px] font-bold text-slate-100 truncate max-w-full leading-tight">
                            {item.name}
                          </div>
                          <div className="text-[8.5px] font-black text-amber-300 tabular-nums leading-tight">
                            ×{item.count}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  report.notableNames.length > 0 && (
                    <div className="mt-2.5 text-[10.5px] text-amber-100">
                      亮点收获：{report.notableNames.join(' · ')}
                    </div>
                  )
                )}

                <button
                  type="button"
                  onClick={() => setState((prev) => ({ ...prev, pendingOfflineReport: null }))}
                  className="mt-3 w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 text-xs font-black active:scale-95"
                >
                  全部收下继续冒险
                </button>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
