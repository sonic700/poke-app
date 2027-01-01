import { Award, Check, Compass, Lock, MapPin, Swords } from 'lucide-react';
import { useState } from 'react';
import { ALL_WEATHERS, WEATHER_META } from '../data/items';
import { POKEDEX } from '../data/pokedex';
import { REGION_MAP, REGIONS } from '../data/regions';
import { TYPE_META } from '../data/types';
import {
  countRegionDex,
  getRegionBadges,
  getRouteMasteryBonus,
  isRegionUnlocked,
} from '../engine/stats';
import type { GameState, RegionId, WeatherType } from '../types/game';
import { GameCornerPanel } from './GameCornerPanel';
import { PokemonSprite } from './PokemonSprite';
import { SafariZonePanel } from './SafariZonePanel';
import { UndergroundPanel } from './UndergroundPanel';

interface MapTabProps {
  state: GameState;
  onTravelRoute: (routeId: string) => void;
  onToggleRegionLock?: () => void;
  onTrackPokemon?: (routeId: string, speciesId: number, requiredWeather?: WeatherType) => void;
  onSummonExactWeather?: (regionId: RegionId, weather: WeatherType) => void;
  onChallengeGym: (gymId: string) => void;
  onToggleFarmLoopGym?: (gymId: string | null) => void;
  onSummonWeather?: (regionId: RegionId) => void;
  onEnterSafari: (regionId: RegionId) => void;
  onSafariAction: (action: 'ball' | 'bait' | 'mud' | 'next' | 'exit') => void;
  onDigTile: (index: number, tool: 'pickaxe' | 'hammer') => void;
  onNextUndergroundLayer: () => void;
  onReviveFossil: (fossilId: string) => { speciesId: number; shiny: boolean; wasNewDex: boolean; wasFusion: boolean } | null;
  onBuyTokens: (coins: number) => void;
  onSpinSlots: (bet: 10 | 50 | 100) => { reels: string[]; payout: number; isJackpot: boolean; message: string } | null;
  onPlayPachinko?: (
    bet: 20 | 50 | 100
  ) => { pocketIdx: number; pocketLabel: string; rewardText: string; isJackpot: boolean } | null;
  onDropCoinPusher?: (
    bet: 15 | 50
  ) => { coinsPushed: number; rewardText: string; jackpotTriggered: boolean; meterAfter: number } | null;
  onRedeemPrize: (prizeId: string) => void;
  onStartExpedition?: (routeId: string, partyUids: string[]) => void;
  onClaimExpedition?: (runId: string) => void;
  onCraftSupremeGem?: () => void;
  onShatterGem?: () => void;
  onCraftShardsCandy?: () => void;
}

export function MapTab({
  state,
  onTravelRoute,
  onToggleRegionLock,
  onTrackPokemon,
  onSummonExactWeather,
  onChallengeGym,
  onToggleFarmLoopGym,
  onEnterSafari,
  onSafariAction,
  onDigTile,
  onNextUndergroundLayer,
  onReviveFossil,
  onBuyTokens,
  onSpinSlots,
  onPlayPachinko,
  onDropCoinPusher,
  onRedeemPrize,
  onStartExpedition,
  onClaimExpedition,
  onCraftSupremeGem,
  onShatterGem,
  onCraftShardsCandy,
}: MapTabProps) {
  const [subTab, setSubTab] = useState<'routes' | 'safari' | 'underground' | 'casino'>('routes');
  const [viewRegion, setViewRegion] = useState<RegionId>(state.activeRegionId);
  const [showCompletedRegions, setShowCompletedRegions] = useState(false);
  const [expandedRoutes, setExpandedRoutes] = useState<Record<string, boolean>>({});
  const reg = REGION_MAP[viewRegion];
  const unlocked = isRegionUnlocked(state, viewRegion);
  const badges = getRegionBadges(state, viewRegion);
  const regionDexMap = Object.fromEntries(
    REGIONS.map((r) => [r.id, countRegionDex(state, r.id)])
  ) as Record<RegionId, ReturnType<typeof countRegionDex>>;
  const dex = regionDexMap[viewRegion];
  const completeRegions = REGIONS.filter((r) => regionDexMap[r.id].complete);
  const visibleRegions = showCompletedRegions
    ? REGIONS
    : REGIONS.filter((r) => !regionDexMap[r.id].complete || r.id === viewRegion);
  const weather = state.weatherByRegion[viewRegion] ?? 'clear';
  const wMeta = WEATHER_META[weather];
  const mastery = getRouteMasteryBonus(state);
  const masteredRouteSet = new Set(mastery.masteredRouteIds);
  const masteryPct = Math.round((mastery.coinMult - 1) * 100);

  return (
    <div className="flex flex-col gap-3 p-3 pb-4">
      {/* Sub-tab Switcher: Routes / Safari / Underground / Game Corner */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-900/90 border border-white/10">
        <button
          type="button"
          onClick={() => setSubTab('routes')}
          className={`py-2 px-1 rounded-xl text-[10px] font-black transition ${
            subTab === 'routes'
              ? 'bg-sky-500/22 border border-sky-400/55 text-sky-100'
              : 'text-slate-400'
          }`}
        >
          🗺 路线
        </button>
        <button
          type="button"
          onClick={() => setSubTab('safari')}
          className={`py-2 px-1 rounded-xl text-[10px] font-black transition ${
            subTab === 'safari'
              ? 'bg-emerald-500/22 border border-emerald-400/55 text-emerald-100'
              : 'text-slate-400'
          }`}
        >
          🌿 原野({state.safari?.activeRun ? state.safari.activeRun.ballsLeft : state.safari?.freePassesLeft ?? 2})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('underground')}
          className={`py-2 px-1 rounded-xl text-[10px] font-black transition ${
            subTab === 'underground'
              ? 'bg-amber-500/22 border border-amber-400/55 text-amber-100'
              : 'text-slate-400'
          }`}
        >
          ⛏️ 挖矿({state.underground?.energy ?? 12})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('casino')}
          className={`py-2 px-1 rounded-xl text-[10px] font-black transition ${
            subTab === 'casino'
              ? 'bg-fuchsia-500/22 border border-fuchsia-400/55 text-fuchsia-100'
              : 'text-slate-400'
          }`}
        >
          🎰 游戏城
        </button>
      </div>

      {/* Region Lock Endurance Mode Toggle Card */}
      <button
        type="button"
        onClick={() => onToggleRegionLock?.()}
        disabled={!onToggleRegionLock}
        className={`w-full rounded-2xl p-2.5 border text-left transition active:scale-[0.99] flex items-center justify-between gap-2.5 ${
          state.hardcoreRegionLock
            ? 'bg-gradient-to-r from-amber-500/22 via-orange-500/14 to-slate-900/90 border-amber-400/65 shadow-[0_0_16px_rgba(251,191,36,0.16)]'
            : 'poke-card border-white/12 hover:border-amber-400/35'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-black text-amber-100 leading-snug">
              🔒 原版地区锁宠模式
            </span>
            <span className="px-1.5 py-[1px] rounded-full bg-amber-400/20 border border-amber-300/50 text-[8.5px] font-black text-amber-200 whitespace-nowrap">
              +30% 金币 · +25% 闪光率
            </span>
          </div>
          <div className="mt-1 text-[9.5px] text-slate-300 leading-snug">
            开启后，踏入新地区时仅限使用当地宝可梦出战，直到击败该地区联盟冠军方可解封（致敬原版挑战规则）
          </div>
        </div>
        <span
          className={`shrink-0 px-2.5 py-1.5 min-h-[30px] rounded-xl border text-[10px] font-black flex items-center justify-center whitespace-nowrap ${
            state.hardcoreRegionLock
              ? 'bg-amber-400 text-slate-950 border-amber-300'
              : 'bg-slate-800/85 text-slate-300 border-white/15'
          }`}
        >
          {state.hardcoreRegionLock ? '已开启' : '未开启'}
        </span>
      </button>

      {subTab === 'safari' ? (
        <SafariZonePanel
          state={state}
          onEnterSafari={onEnterSafari}
          onSafariAction={onSafariAction}
        />
      ) : subTab === 'underground' ? (
        <UndergroundPanel
          state={state}
          onDigTile={onDigTile}
          onNextLayer={onNextUndergroundLayer}
          onReviveFossil={onReviveFossil}
          onStartExpedition={onStartExpedition}
          onClaimExpedition={onClaimExpedition}
          onCraftSupremeGem={onCraftSupremeGem}
          onShatterGem={onShatterGem}
          onCraftShardsCandy={onCraftShardsCandy}
        />
      ) : subTab === 'casino' ? (
        <GameCornerPanel
          state={state}
          onBuyTokens={onBuyTokens}
          onSpinSlots={onSpinSlots}
          onPlayPachinko={onPlayPachinko}
          onDropCoinPusher={onDropCoinPusher}
          onRedeemPrize={onRedeemPrize}
        />
      ) : (
        <>
      {/* Region Selector Strip (auto-collapses fully collected regions) */}
      <section className="sticky top-0 z-20 bg-[#0b101b]/95 backdrop-blur-md py-1 -mx-2.5 px-2.5">
        <div className="grid grid-cols-3 gap-1.5">
          {visibleRegions.map((r) => {
            const rUnlocked = isRegionUnlocked(state, r.id);
            const active = viewRegion === r.id;
            const rDex = regionDexMap[r.id];
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setViewRegion(r.id)}
                className={`p-2 rounded-xl border text-left transition active:scale-95 ${
                  active
                    ? 'bg-white/10 shadow-md'
                    : rUnlocked
                      ? 'bg-slate-900/70 border-white/10'
                      : 'bg-black/40 border-white/5 opacity-60'
                }`}
                style={
                  active ? { borderColor: r.accent, backgroundColor: `${r.accent}22` } : undefined
                }
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-black text-white truncate">{r.name}</span>
                  {!rUnlocked ? (
                    <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                  ) : rDex.complete ? (
                    <Check className="w-3 h-3 text-emerald-300 shrink-0" />
                  ) : null}
                </div>
                <div className="mt-0.5 text-[9px] text-slate-300 tabular-nums">
                  图鉴 {rDex.caught}/{rDex.total}
                  {rDex.complete ? ' ✨×2' : ''}
                </div>
              </button>
            );
          })}
        </div>
        {completeRegions.length > 0 && (
          <button
            type="button"
            onClick={() => setShowCompletedRegions((prev) => !prev)}
            className="mt-1.5 w-full px-2.5 py-1 rounded-xl bg-emerald-500/12 border border-emerald-400/35 text-[10px] font-bold text-emerald-200 flex items-center justify-between active:scale-[0.99]"
          >
            <span>
              ✓ 已全收集地区 ({completeRegions.length}) · 闪光率×2
            </span>
            <span className="text-[9px] text-emerald-300/90 shrink-0">
              {showCompletedRegions ? '收起 ▴' : '展开 ▾'}
            </span>
          </button>
        )}
      </section>

      {/* Region Weather & Progress Header */}
      <section className="poke-card rounded-2xl p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-sm font-black text-white flex items-center gap-1.5">
              <Compass className="w-4 h-4" style={{ color: reg.accent }} />
              {reg.name} · 第 {reg.gen} 世代
            </div>
            <div className="mt-0.5 text-[10px] text-slate-300 tabular-nums">
              道馆徽章 {badges}/8 · 地区图鉴 {dex.caught}/{dex.total}
              {dex.complete && (
                <span className="ml-1 text-amber-300 font-bold">（已集齐·闪光率×2!）</span>
              )}
            </div>
          </div>
          <span className="px-2 py-1 rounded-xl bg-sky-500/12 border border-sky-400/30 text-[9.5px] font-bold text-sky-200 shrink-0 tabular-nums">
            定向召唤 35星尘
          </span>
        </div>
        <div className="mt-2 px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/8 text-[10px] flex items-center justify-between gap-2">
          <span style={{ color: wMeta.color }} className="font-bold">
            {wMeta.icon} 当前天气：{wMeta.name}
          </span>
          <span className="text-slate-300 truncate">{wMeta.bonusDesc}</span>
        </div>
        <div className="mt-1.5 text-[9.5px] text-slate-400 px-0.5">
          点击下方目标天气直接切换（35星尘，持续30分钟）
        </div>
        {/* 6-Weather Exact Summon Quick Picker */}
        <div className="mt-1.5 grid grid-cols-3 gap-1">
          {ALL_WEATHERS.map((w) => {
            const wm = WEATHER_META[w];
            const isCur = w === weather;
            const disabled = !unlocked || isCur || state.stardust < 35;
            return (
              <button
                key={w}
                type="button"
                disabled={disabled}
                onClick={() => {
                  if (!isCur) onSummonExactWeather?.(viewRegion, w);
                }}
                title={
                  isCur
                    ? `当前已为${wm.name}`
                    : !unlocked
                      ? '请先解锁该地区'
                      : state.stardust < 35
                        ? '星尘不足（需 35 星尘）'
                        : `消耗 35 星尘定向召唤【${wm.name}】`
                }
                className={`px-1.5 py-1 rounded-lg border text-[9.5px] font-bold flex items-center justify-between gap-1 whitespace-nowrap transition active:scale-95 ${
                  isCur
                    ? 'bg-white/12 text-white shadow-inner cursor-default'
                    : disabled
                      ? 'bg-black/30 border-white/8 text-slate-500 opacity-60 cursor-not-allowed'
                      : 'bg-slate-900/80 border-white/12 text-slate-200 hover:bg-sky-500/18 hover:border-sky-400/50'
                }`}
                style={isCur ? { borderColor: wm.color, backgroundColor: `${wm.color}22` } : undefined}
              >
                <span className="truncate">
                  {wm.icon} {wm.name}
                </span>
                <span
                  className={`text-[8px] font-black shrink-0 tabular-nums ${
                    isCur ? 'text-amber-200' : disabled ? 'text-slate-500' : 'text-sky-300'
                  }`}
                >
                  {isCur ? '当前' : '35尘'}
                </span>
              </button>
            );
          })}
        </div>
        {!unlocked && reg.unlockRequirement && (
          <div className="mt-2 px-2.5 py-1.5 rounded-xl bg-rose-950/50 border border-rose-400/40 text-[10px] text-rose-200 font-bold">
            🔒 需先击败【{REGION_MAP[reg.unlockRequirement].name}】联盟冠军方可踏入此地区！
          </div>
        )}
      </section>

      {/* Routes List */}
      <section className="flex flex-col gap-2">
        <div className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500/18 via-yellow-500/10 to-slate-900/80 border border-amber-400/35 text-[10px] font-black text-amber-200 tabular-nums flex items-center justify-between gap-2">
          <span className="truncate">
            {`⭐ 路线制霸 ${mastery.masteredCount}/${mastery.totalRoutes} · 金币/经验 +${masteryPct}%`}
          </span>
        </div>
        <div className="text-xs font-extrabold text-slate-200 flex items-center gap-1.5 px-1">
          <MapPin className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="leading-snug">探索路线（点击任意宝可梦自动前往追踪，天气限定自动定向召唤）</span>
        </div>
        {reg.routes.map((rt) => {
          const rtUnlocked = unlocked && badges >= rt.requiredBadges;
          const isHere = state.activeRouteId === rt.id;
          const isMastered = masteredRouteSet.has(rt.id);
          const spawnMap = new Map<
            number,
            {
              sid: number;
              isNormal: boolean;
              isRare: boolean;
              weathers: WeatherType[];
              requiredWeather?: WeatherType;
            }
          >();
          const ensureSpawn = (sid: number) => {
            let entry = spawnMap.get(sid);
            if (!entry) {
              entry = { sid, isNormal: false, isRare: false, weathers: [] };
              spawnMap.set(sid, entry);
            }
            return entry;
          };
          for (const sid of rt.spawns) ensureSpawn(sid).isNormal = true;
          for (const sid of rt.rareSpawns) ensureSpawn(sid).isRare = true;
          for (const [wKey, list] of Object.entries(rt.weatherSpawns ?? {}) as Array<
            [WeatherType, number[] | undefined]
          >) {
            if (!list) continue;
            for (const sid of list) {
              const entry = ensureSpawn(sid);
              if (!entry.weathers.includes(wKey)) entry.weathers.push(wKey);
            }
          }
          const spawnEntries = Array.from(spawnMap.values()).map((entry) => ({
            ...entry,
            requiredWeather:
              !entry.isNormal && !entry.isRare && entry.weathers.length > 0
                ? entry.weathers.includes(weather)
                  ? weather
                  : entry.weathers[0]
                : undefined,
          }));
          const uncaughtCount = spawnEntries.filter((e) => !state.pokedex[e.sid]?.caught).length;
          const isRouteComplete = uncaughtCount === 0 && spawnEntries.length > 0;
          const isRouteExpanded = isRouteComplete
            ? Boolean(expandedRoutes[rt.id])
            : (expandedRoutes[rt.id] ?? true);
          const weatherExclusiveCount = spawnEntries.filter((e) => Boolean(e.requiredWeather)).length;
          const activeWeatherMatchesCount = spawnEntries.filter(
            (e) => e.requiredWeather && e.weathers.includes(weather)
          ).length;

          return (
            <div
              key={rt.id}
              className={`rounded-2xl p-2.5 transition ${
                isHere ? 'poke-card-active' : 'poke-card'
              } ${!rtUnlocked ? 'opacity-55' : ''}`}
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedRoutes((prev) => ({
                      ...prev,
                      [rt.id]: !isRouteExpanded,
                    }))
                  }
                  className="min-w-0 flex-1 text-left active:opacity-80"
                >
                  <div className="text-xs font-extrabold text-white flex items-center gap-1.5 flex-wrap">
                    <span className="truncate">{rt.name}</span>
                    {isRouteComplete && (
                      <span className="px-1.5 py-[0.5px] rounded-full bg-emerald-500/20 border border-emerald-400/50 text-[8.5px] text-emerald-200 font-black shrink-0">
                        ✓ 全收集
                      </span>
                    )}
                    {isMastered && (
                      <span className="px-1.5 py-[0.5px] rounded-full bg-amber-400/25 border border-amber-300/75 text-[8.5px] text-amber-200 font-black shrink-0">
                        ⭐ 制霸
                      </span>
                    )}
                    {uncaughtCount > 0 && (
                      <span className="px-1.5 py-[0.5px] rounded bg-amber-400/20 border border-amber-400/50 text-[8.5px] text-amber-200 font-bold shrink-0">
                        缺 {uncaughtCount} 只
                      </span>
                    )}
                    <span className="text-[9px] font-bold text-slate-400 shrink-0">
                      {isRouteExpanded ? '收起 ▴' : '展开 ▾'}
                    </span>
                  </div>
                  {isRouteExpanded && (
                    <div className="text-[10px] text-slate-400 tabular-nums mt-0.5">
                      野怪 Lv.{rt.minLevel}~{rt.maxLevel}
                      {weatherExclusiveCount > 0 && (
                        <span className="ml-1.5 text-sky-300">
                          · 天气限定 {weatherExclusiveCount}
                          {activeWeatherMatchesCount > 0
                            ? `（${wMeta.icon}已现 ${activeWeatherMatchesCount}）`
                            : ''}
                        </span>
                      )}
                    </div>
                  )}
                </button>
                <button
                  type="button"
                  disabled={!rtUnlocked || isHere}
                  onClick={() => onTravelRoute(rt.id)}
                  className={`px-3 py-1.5 rounded-xl text-[10.5px] font-black shrink-0 active:scale-95 ${
                    isHere
                      ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300'
                      : rtUnlocked
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-white/5 text-slate-500'
                  }`}
                >
                  {isHere ? '巡逻中' : rtUnlocked ? '前往' : `${rt.requiredBadges}徽章`}
                </button>
              </div>

              {/* Spawn Grid (4 columns wrapping, zero clipping) */}
              {isRouteExpanded && (
              <div className="mt-2 grid grid-cols-4 gap-1.5 pt-1">
                {spawnEntries.map((entry) => {
                  const { sid, isRare, weathers, requiredWeather: reqWeather } = entry;
                  const caught = Boolean(state.pokedex[sid]?.caught);
                  const isTracking = state.hunting?.speciesId === sid;
                  const weatherMatches = reqWeather ? weathers.includes(weather) : false;
                  const spName = POKEDEX[sid]?.name ?? String(sid);
                  const rwMeta = reqWeather ? WEATHER_META[reqWeather] : null;
                  return (
                    <button
                      key={sid}
                      type="button"
                      disabled={!rtUnlocked}
                      onClick={() => onTrackPokemon?.(rt.id, sid, reqWeather)}
                      title={`${spName}${caught ? ' (已收录)' : ' (未收录)'}${
                        reqWeather && rwMeta
                          ? ` · ${rwMeta.name}限定${weatherMatches ? '（当前已满足）' : '（点击自动召唤）'}`
                          : ''
                      }`}
                      className={`px-1 py-1.5 rounded-xl border flex flex-col items-center justify-between gap-0.5 min-w-0 transition active:scale-95 disabled:cursor-not-allowed ${
                        isTracking
                          ? 'bg-cyan-500/20 border-cyan-300 ring-1 ring-amber-300/80 shadow-sm'
                          : !caught
                            ? 'bg-amber-500/12 border-amber-400/55 hover:bg-amber-500/20'
                            : reqWeather && weatherMatches
                              ? 'bg-sky-500/14 border-sky-400/50 hover:bg-sky-500/22'
                              : reqWeather
                                ? 'bg-slate-900/75 border-slate-500/40 hover:border-sky-400/45'
                                : 'bg-black/35 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="w-full min-h-[13px] flex items-center justify-center">
                        {isTracking ? (
                          <span className="px-1 py-[0.5px] rounded bg-cyan-400/25 border border-cyan-300/70 text-[8px] font-black text-cyan-100 leading-none whitespace-nowrap">
                            🎯追踪
                          </span>
                        ) : !caught ? (
                          <span className="px-1.5 py-[0.5px] rounded bg-amber-400 text-slate-950 text-[8px] font-black leading-none whitespace-nowrap">
                            新
                          </span>
                        ) : isRare ? (
                          <span className="px-1 py-[0.5px] rounded bg-amber-400/18 border border-amber-300/45 text-[7.5px] font-black text-amber-200 leading-none whitespace-nowrap">
                            ⭐稀有
                          </span>
                        ) : null}
                      </div>

                      <PokemonSprite speciesId={sid} size={36} />

                      <span className="text-[9px] font-bold leading-tight text-center break-keep w-full text-slate-100">
                        {spName}
                      </span>

                      {reqWeather && rwMeta && (
                        <span
                          className={`px-1 py-[1px] rounded text-[7.5px] font-bold leading-none whitespace-nowrap border ${
                            weatherMatches
                              ? 'bg-sky-500/25 border-sky-400/60 text-sky-200'
                              : 'bg-slate-800/90 border-slate-600/60 text-slate-400'
                          }`}
                        >
                          {rwMeta.icon}
                          {rwMeta.name}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Gym & Champion League Ladder */}
      <section className="flex flex-col gap-2">
        <div className="text-xs font-extrabold text-amber-200 flex items-center gap-1.5 px-1">
          <Award className="w-3.5 h-3.5 text-amber-300" />
          道馆与冠军联盟（每过一馆解锁更高等级上限）
        </div>
        <div className="flex flex-col gap-1.5">
          {reg.gyms.map((gym, idx) => {
            const cleared = state.defeatedGymIds.includes(gym.id);
            const prevCleared = idx === 0 || state.defeatedGymIds.includes(reg.gyms[idx - 1].id);
            const canFight = unlocked && prevCleared;
            return (
              <div
                key={gym.id}
                className={`rounded-2xl p-2.5 border flex items-center justify-between gap-2 ${
                  gym.isLeague
                    ? 'bg-gradient-to-r from-amber-950/50 via-slate-900 to-purple-950/50 border-amber-400/45'
                    : cleared
                      ? 'bg-emerald-950/25 border-emerald-400/35'
                      : 'poke-card'
                } ${!canFight ? 'opacity-50' : ''}`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-black text-white">
                      {gym.isLeague ? '👑' : `${gym.order}.`} {gym.leaderName}
                    </span>
                    <span className="text-[9.5px] text-amber-300 font-bold">{gym.badgeName}</span>
                    <span
                      className="px-1.5 py-[0.5px] rounded text-[8.5px] font-bold"
                      style={
                        gym.specialty === 'mixed'
                          ? { color: '#facc15', backgroundColor: 'rgba(250,204,21,0.18)' }
                          : {
                              color: TYPE_META[gym.specialty].color,
                              backgroundColor: TYPE_META[gym.specialty].bg,
                            }
                      }
                    >
                      {gym.specialty === 'mixed' ? '全属性' : TYPE_META[gym.specialty].name}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-1 flex-wrap">
                    {gym.team.map((m, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-0.5 px-1 py-[0.5px] rounded bg-black/40 border border-white/8 text-[8.5px] text-slate-300 tabular-nums"
                      >
                        <PokemonSprite speciesId={m.speciesId} megaId={m.megaId} size={18} />
                        Lv.{m.level}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={!canFight}
                    onClick={() => onChallengeGym(gym.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-[10px] font-black shrink-0 flex items-center gap-1 active:scale-95 ${
                      cleared
                        ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200'
                        : canFight
                          ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950'
                          : 'bg-white/5 text-slate-500'
                    }`}
                  >
                    {cleared ? (
                      <>
                        <Check className="w-3 h-3" />
                        再战
                      </>
                    ) : canFight ? (
                      <>
                        <Swords className="w-3 h-3" />
                        挑战
                      </>
                    ) : (
                      <Lock className="w-3 h-3" />
                    )}
                  </button>
                  {cleared && (() => {
                    const isLooping = state.farmLoopGymId === gym.id;
                    return (
                      <button
                        type="button"
                        onClick={() => onToggleFarmLoopGym?.(isLooping ? null : gym.id)}
                        className={`px-2 py-1 rounded-lg border text-[9px] font-black whitespace-nowrap active:scale-95 ${
                          isLooping
                            ? 'bg-rose-500/25 border-rose-400/60 text-rose-100'
                            : 'bg-amber-400/18 border-amber-400/50 text-amber-200'
                        }`}
                      >
                        {isLooping ? '⏹ 停止刷馆' : '🔁 刷馆挂机'}
                      </button>
                    );
                  })()}
                </div>
              </div>
            );
          })}
        </div>
      </section>
        </>
      )}
    </div>
  );
}
