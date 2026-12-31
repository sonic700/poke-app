import { BookOpen, CloudDownload, Compass, Flame, Gift, ShoppingBag, Swords, Users } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AdventureTab } from './components/AdventureTab';
import { MapTab } from './components/MapTab';
import { MissionsModal, type MissionViewItem } from './components/MissionsModal';
import { RaidsTab } from './components/RaidsTab';
import { ShopDexTab } from './components/ShopDexTab';
import { StarterPickerModal } from './components/StarterPickerModal';
import { TeamTab } from './components/TeamTab';
import { ALL_MISSIONS } from './data/missions';
import {
  activateBerry,
  autoBuildPartyForNextGym,
  buyBall,
  buyBerry,
  buyRaidTicket,
  buyUpgrade,
  chooseStarterPokemon,
  claimAllMissionRewards,
  claimMissionReward,
  equipMegaStone,
  getMissionClaimKey,
  manualEvolvePokemon,
  renameTrainer,
  setBuddyPokemon,
  summonRegionWeather,
  togglePartyMember,
  travelToRoute,
  updateAutoCatch,
  upgradeSupremeRank,
} from './engine/actions';
import { formatMissionReward, getMissionProgress } from './engine/missions';
import {
  computeOfflineProgress,
  startGymBattle,
  startLegendaryRaid,
  startWeatherMegaRaid,
  stepGameState,
} from './engine/simulation';
import {
  playBallShakeSfx,
  playCatchSuccessSfx,
  playEvolutionSfx,
  playShinySparkleSfx,
  playVictoryFanfareSfx,
} from './engine/soundFx';
import { countTotalDex, getCurrentLevelCap } from './engine/stats';
import {
  importSaveCode,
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
import type { GameState } from './types/game';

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
  const [missionsOpen, setMissionsOpen] = useState(false);

  // Multi-mirror GitHub OTA auto-update state
  const [updateCheck, setUpdateCheck] = useState<UpdateCheckResult | null>(null);
  const [updateChecking, setUpdateChecking] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<{ percent: number; text: string } | null>(null);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const lastTickRef = useRef<number>(Date.now());
  const starterOpenRef = useRef(state.starterChosen === false);
  starterOpenRef.current = state.starterChosen === false;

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

  // 120ms Smooth Idle Simulation Loop (pauses while picking starter)
  useEffect(() => {
    const timer = window.setInterval(() => {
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
    evoLogs: state.logs.filter((l) => l.kind === 'evolve').length,
    captureState: state.battle?.capturePhase?.result ?? null,
    shinyEnemyId: state.battle?.enemyQueue[state.battle.enemyIndex]?.shiny
      ? state.battle.id
      : null,
  });

  useEffect(() => {
    const prev = prevSfxRef.current;
    const enabled = state.soundEnabled;
    const curEvoLogs = state.logs.filter((l) => l.kind === 'evolve').length;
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
    if (curEvoLogs > prev.evoLogs) {
      playEvolutionSfx(enabled);
    }

    prevSfxRef.current = {
      caught: state.stats.totalCaught,
      shinies: state.stats.totalShinies,
      gyms: state.defeatedGymIds.length,
      raids: state.stats.totalRaidsWon,
      evoLogs: curEvoLogs,
      captureState: curCapState,
      shinyEnemyId: curShinyBattle,
    };
  }, [state]);

  // Auto-save every 4s & on hide
  useEffect(() => {
    const saver = window.setInterval(() => saveGameState(stateRef.current), 4000);
    const onVis = () => {
      if (document.visibilityState === 'hidden') saveGameState(stateRef.current);
    };
    const onUnload = () => saveGameState(stateRef.current);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.clearInterval(saver);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, []);

  const totalDex = countTotalDex(state);
  const levelCap = getCurrentLevelCap(state);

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

  const navItems: Array<{ id: TabId; label: string; icon: typeof Swords; badge?: boolean }> = [
    { id: 'adventure', label: '冒险', icon: Swords },
    { id: 'map', label: '地图', icon: Compass },
    { id: 'team', label: '队伍', icon: Users },
    { id: 'raids', label: '传说战', icon: Flame, badge: state.raidTickets > 0 },
    { id: 'shop', label: '商店图鉴', icon: ShoppingBag },
  ];

  return (
    <div className="h-[100dvh] w-full flex justify-center bg-[#05070c] overflow-hidden">
      {/* Xiaomi 14 400x890 Portrait Frame */}
      <div className="w-full max-w-[412px] h-full flex flex-col bg-[#0b101b] border-x border-white/8 shadow-2xl overflow-hidden">
        {/* Top Trainer HUD */}
        <header
          className="shrink-0 px-3 pb-2 bg-gradient-to-r from-[#121a2d] via-[#152038] to-[#1a1830] border-b border-white/10"
          style={{ paddingTop: 'max(var(--safe-top), 10px)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-full bg-gradient-to-b from-red-500 via-red-500 to-white border-2 border-slate-900 flex items-center justify-center shrink-0">
                <div className="w-2.5 h-2.5 rounded-full bg-white border-2 border-slate-900" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-black text-white truncate flex items-center gap-1.5">
                  <span>{state.trainerName}</span>
                  <span className="px-1.5 py-[0.5px] rounded bg-amber-400/20 border border-amber-400/45 text-[9px] text-amber-200 tabular-nums shrink-0">
                    上限 Lv.{levelCap}
                  </span>
                </div>
                <div className="text-[9.5px] text-slate-400 flex items-center gap-2 tabular-nums">
                  <span className="flex items-center gap-0.5 text-sky-300 font-bold">
                    <BookOpen className="w-2.5 h-2.5" />
                    {totalDex.caught}/721
                  </span>
                  <span className="text-amber-300 font-bold">✨{totalDex.shiny}</span>
                  <span>🏅{state.defeatedGymIds.length}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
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
              onChallengeGym={(gid) => setState((prev) => startGymBattle(prev, gid))}
              onAutoCounterTeam={(gid) => setState((prev) => autoBuildPartyForNextGym(prev, gid))}
              onActivateBerry={(bid) => setState((prev) => activateBerry(prev, bid))}
              onSetPreferredBall={(bid) => setState((prev) => updateAutoCatch(prev, { preferredBall: bid }))}
              onToggleSpeed={() =>
                setState((prev) => ({ ...prev, gameSpeed: prev.gameSpeed === 1 ? 2 : 1 }))
              }
              onOpenMap={() => setActiveTab('map')}
              onOpenRaids={() => setActiveTab('raids')}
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
              onSummonWeather={(regId) => setState((prev) => summonRegionWeather(prev, regId))}
            />
          )}

          {activeTab === 'team' && (
            <TeamTab
              state={state}
              onToggleParty={(uid) => setState((prev) => togglePartyMember(prev, uid))}
              onSetBuddy={(uid) => setState((prev) => setBuddyPokemon(prev, uid))}
              onEquipMega={(uid, megaId) => setState((prev) => equipMegaStone(prev, uid, megaId))}
              onManualEvolve={(uid, tid) => setState((prev) => manualEvolvePokemon(prev, uid, tid))}
              onUpgradeSupreme={(uid) => setState((prev) => upgradeSupremeRank(prev, uid))}
              onAutoCounterTeam={() => setState((prev) => autoBuildPartyForNextGym(prev))}
            />
          )}

          {activeTab === 'raids' && (
            <RaidsTab
              state={state}
              onStartLegendaryRaid={(rid) => {
                setState((prev) => startLegendaryRaid(prev, rid));
                setActiveTab('adventure');
              }}
              onStartMegaRaid={(rid) => {
                setState((prev) => startWeatherMegaRaid(prev, rid));
                setActiveTab('adventure');
              }}
              onBuyRaidTicket={() => setState((prev) => buyRaidTicket(prev))}
              onSummonWeather={(regId) => setState((prev) => summonRegionWeather(prev, regId))}
            />
          )}

          {activeTab === 'shop' && (
            <ShopDexTab
              state={state}
              updateCheck={updateCheck}
              updateChecking={updateChecking}
              downloadProgress={downloadProgress}
              updateMessage={updateMessage}
              onStartCheckUpdate={() => {
                setUpdateChecking(true);
                setUpdateMessage(null);
              }}
              onToggleSound={() =>
                setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
              }
              onRenameTrainer={(name) => setState((prev) => renameTrainer(prev, name))}
              onBuyBall={(bid, qty) => setState((prev) => buyBall(prev, bid, qty))}
              onBuyBerry={(bid, qty) => setState((prev) => buyBerry(prev, bid, qty))}
              onActivateBerry={(bid) => setState((prev) => activateBerry(prev, bid))}
              onBuyUpgrade={(uid) => setState((prev) => buyUpgrade(prev, uid))}
              onUpdateAutoCatch={(patch) => setState((prev) => updateAutoCatch(prev, patch))}
              onImportSave={(code) => {
                const loaded = importSaveCode(code);
                if (!loaded) return false;
                setState(loaded);
                saveGameState(loaded);
                return true;
              }}
              onResetSave={() => setState(resetGameState())}
              onSimulateOffline={() =>
                setState((prev) => computeOfflineProgress(prev, 3600)?.nextState ?? prev)
              }
            />
          )}
        </main>

        {/* Bottom 5-Tab Thumb Nav */}
        <nav
          className="shrink-0 grid grid-cols-5 border-t border-white/10 bg-[#0f1624]/95 px-1.5 pt-1.5"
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
                className={`relative py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition active:scale-95 ${
                  active ? 'text-amber-300 bg-amber-400/15' : 'text-slate-400'
                }`}
              >
                <div className="relative">
                  <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.4 : 1.9} />
                  {it.badge && !active && (
                    <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-purple-400 animate-ping" />
                  )}
                </div>
                <span className="text-[10px] font-bold tracking-tight">{it.label}</span>
              </button>
            );
          })}
        </nav>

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

        {/* 8-Hour Offline Report Modal */}
        {state.pendingOfflineReport && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
            <div className="w-full max-w-[352px] poke-card-active rounded-2xl p-4">
              <div className="text-sm font-black text-amber-200">🌙 离线冒险收获汇报</div>
              <div className="mt-1 text-[11px] text-slate-300">
                离线挂机 {Math.floor(state.pendingOfflineReport.elapsedSec / 60)} 分钟（最高 8 小时）
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11px] tabular-nums">
                <div className="p-2 rounded-xl bg-black/40">
                  <div className="text-slate-400 text-[9.5px]">自动连胜</div>
                  <div className="font-black text-white">{state.pendingOfflineReport.battlesWon} 场</div>
                </div>
                <div className="p-2 rounded-xl bg-black/40">
                  <div className="text-slate-400 text-[9.5px]">成功抓宠</div>
                  <div className="font-black text-emerald-300">
                    {state.pendingOfflineReport.caughtCount} 只
                    {state.pendingOfflineReport.shiniesFound > 0 && ` (✨${state.pendingOfflineReport.shiniesFound})`}
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-black/40">
                  <div className="text-slate-400 text-[9.5px]">获得金币</div>
                  <div className="font-black text-amber-300">+{state.pendingOfflineReport.coinsGained.toLocaleString()}</div>
                </div>
                <div className="p-2 rounded-xl bg-black/40">
                  <div className="text-slate-400 text-[9.5px]">获得星尘</div>
                  <div className="font-black text-purple-300">+{state.pendingOfflineReport.stardustGained}</div>
                </div>
              </div>
              {state.pendingOfflineReport.notableNames.length > 0 && (
                <div className="mt-2 text-[10.5px] text-amber-100">
                  亮点收获：{state.pendingOfflineReport.notableNames.join(' · ')}
                </div>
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
        )}
      </div>
    </div>
  );
}
