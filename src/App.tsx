import { BookOpen, Compass, Flame, ShoppingBag, Swords, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { AdventureTab } from './components/AdventureTab';
import { MapTab } from './components/MapTab';
import { RaidsTab } from './components/RaidsTab';
import { ShopDexTab } from './components/ShopDexTab';
import { TeamTab } from './components/TeamTab';
import {
  activateBerry,
  autoBuildPartyForNextGym,
  buyBall,
  buyBerry,
  buyRaidTicket,
  buyUpgrade,
  equipMegaStone,
  manualEvolvePokemon,
  setBuddyPokemon,
  summonRegionWeather,
  togglePartyMember,
  travelToRoute,
  updateAutoCatch,
  upgradeSupremeRank,
} from './engine/actions';
import {
  computeOfflineProgress,
  startGymBattle,
  startLegendaryRaid,
  startWeatherMegaRaid,
  stepGameState,
} from './engine/simulation';
import { countTotalDex, getCurrentLevelCap } from './engine/stats';
import {
  importSaveCode,
  loadGameState,
  resetGameState,
  saveGameState,
} from './engine/storage';
import type { GameState } from './types/game';

type TabId = 'adventure' | 'map' | 'team' | 'raids' | 'shop';

export default function App() {
  const [state, setState] = useState<GameState>(() => {
    const loaded = loadGameState();
    const elapsedSec = Math.max(0, (Date.now() - loaded.lastTickAt) / 1000);
    if (elapsedSec >= 30) {
      const off = computeOfflineProgress(loaded, elapsedSec);
      if (off) return off.nextState;
    }
    return loaded;
  });
  const [activeTab, setActiveTab] = useState<TabId>('adventure');

  const stateRef = useRef(state);
  stateRef.current = state;
  const lastTickRef = useRef<number>(Date.now());

  // 120ms Smooth Idle Simulation Loop
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      const rawDelta = now - lastTickRef.current;
      lastTickRef.current = now;
      if (rawDelta >= 30_000) {
        setState((prev) => computeOfflineProgress(prev, rawDelta / 1000, Math.random, now)?.nextState ?? prev);
        return;
      }
      setState((prev) => stepGameState(prev, rawDelta, Math.random, now));
    }, 120);
    return () => window.clearInterval(timer);
  }, []);

  // Auto-save every 4s & on hide
  useEffect(() => {
    const saver = window.setInterval(() => saveGameState(stateRef.current), 4000);
    const onVis = () => {
      if (document.visibilityState === 'hidden') saveGameState(stateRef.current);
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('beforeunload', () => saveGameState(stateRef.current));
    return () => {
      window.clearInterval(saver);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const totalDex = countTotalDex(state);
  const levelCap = getCurrentLevelCap(state);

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
                  <span>宝可梦远征</span>
                  <span className="px-1.5 py-[0.5px] rounded bg-amber-400/20 border border-amber-400/45 text-[9px] text-amber-200 tabular-nums">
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

            <div className="flex flex-col items-end text-[10px] font-extrabold tabular-nums shrink-0">
              <span className="text-amber-300">🪙 {state.coins.toLocaleString()}</span>
              <span className="text-purple-300">✨ {state.stardust.toLocaleString()} 星尘</span>
            </div>
          </div>
        </header>

        {/* Scrollable Body */}
        <main className="flex-1 overflow-y-auto poke-scroll">
          {activeTab === 'adventure' && (
            <AdventureTab
              state={state}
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
