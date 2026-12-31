import { Award, Check, CloudRain, Compass, Lock, MapPin, Swords } from 'lucide-react';
import { useState } from 'react';
import { WEATHER_META } from '../data/items';
import { POKEDEX } from '../data/pokedex';
import { REGION_MAP, REGIONS } from '../data/regions';
import { TYPE_META } from '../data/types';
import {
  countRegionDex,
  getRegionBadges,
  getRouteMasteryBonus,
  isRegionUnlocked,
} from '../engine/stats';
import type { GameState, RegionId } from '../types/game';
import { GameCornerPanel } from './GameCornerPanel';
import { PokemonSprite } from './PokemonSprite';
import { SafariZonePanel } from './SafariZonePanel';
import { UndergroundPanel } from './UndergroundPanel';

interface MapTabProps {
  state: GameState;
  onTravelRoute: (routeId: string) => void;
  onChallengeGym: (gymId: string) => void;
  onToggleFarmLoopGym?: (gymId: string | null) => void;
  onSummonWeather: (regionId: RegionId) => void;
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
}

export function MapTab({
  state,
  onTravelRoute,
  onChallengeGym,
  onToggleFarmLoopGym,
  onSummonWeather,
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
}: MapTabProps) {
  const [subTab, setSubTab] = useState<'routes' | 'safari' | 'underground' | 'casino'>('routes');
  const [viewRegion, setViewRegion] = useState<RegionId>(state.activeRegionId);
  const reg = REGION_MAP[viewRegion];
  const unlocked = isRegionUnlocked(state, viewRegion);
  const badges = getRegionBadges(state, viewRegion);
  const dex = countRegionDex(state, viewRegion);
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
      {/* 6-Region Selector Strip */}
      <section className="grid grid-cols-3 gap-1.5">
        {REGIONS.map((r) => {
          const rUnlocked = isRegionUnlocked(state, r.id);
          const active = viewRegion === r.id;
          const rDex = countRegionDex(state, r.id);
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
                {!rUnlocked && <Lock className="w-3 h-3 text-slate-400 shrink-0" />}
              </div>
              <div className="mt-0.5 text-[9px] text-slate-300 tabular-nums">
                图鉴 {rDex.caught}/{rDex.total}
                {rDex.complete ? ' ✨×2' : ''}
              </div>
            </button>
          );
        })}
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
          <button
            type="button"
            disabled={!unlocked || state.stardust < 35}
            onClick={() => onSummonWeather(viewRegion)}
            className="px-2.5 py-1.5 rounded-xl bg-sky-500/20 border border-sky-400/50 disabled:opacity-40 text-[10px] font-bold text-sky-200 flex items-center gap-1 shrink-0 active:scale-95"
          >
            <CloudRain className="w-3 h-3" />
            切换天气(35星尘)
          </button>
        </div>
        <div className="mt-2 px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/8 text-[10px] flex items-center justify-between gap-2">
          <span style={{ color: wMeta.color }} className="font-bold">
            {wMeta.icon} 当前天气：{wMeta.name}
          </span>
          <span className="text-slate-300 truncate">{wMeta.bonusDesc}</span>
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
          <MapPin className="w-3.5 h-3.5 text-amber-300" />
          探索路线（标 NEW 为图鉴未收录）
        </div>
        {reg.routes.map((rt) => {
          const rtUnlocked = unlocked && badges >= rt.requiredBadges;
          const isHere = state.activeRouteId === rt.id;
          const isMastered = masteredRouteSet.has(rt.id);
          const wSpawns = rt.weatherSpawns?.[weather] ?? [];
          const allSpecies = Array.from(new Set([...rt.spawns, ...rt.rareSpawns, ...wSpawns]));
          const uncaughtCount = allSpecies.filter((id) => !state.pokedex[id]?.caught).length;

          return (
            <div
              key={rt.id}
              className={`rounded-2xl p-2.5 transition ${
                isHere ? 'poke-card-active' : 'poke-card'
              } ${!rtUnlocked ? 'opacity-55' : ''}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-white flex items-center gap-1.5 flex-wrap">
                    <span className="truncate">{rt.name}</span>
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
                  </div>
                  <div className="text-[10px] text-slate-400 tabular-nums mt-0.5">
                    野怪 Lv.{rt.minLevel}~{rt.maxLevel}
                    {wSpawns.length > 0 && (
                      <span className="ml-1.5 text-sky-300">
                        · {wMeta.icon}天气限定 +{wSpawns.length}
                      </span>
                    )}
                  </div>
                </div>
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

              {/* Spawn Sprite Preview Strip */}
              <div className="mt-2 flex gap-1 overflow-x-auto poke-scroll pb-0.5">
                {allSpecies.map((sid) => {
                  const caught = Boolean(state.pokedex[sid]?.caught);
                  const isWeather = wSpawns.includes(sid);
                  const isRare = rt.rareSpawns.includes(sid);
                  return (
                    <div
                      key={sid}
                      title={`${POKEDEX[sid]?.name ?? sid}${caught ? ' (已收录)' : ' (未收录)'}`}
                      className={`relative p-1 rounded-lg border shrink-0 flex flex-col items-center ${
                        !caught
                          ? 'bg-amber-500/12 border-amber-400/55'
                          : isWeather
                            ? 'bg-sky-500/12 border-sky-400/40'
                            : 'bg-black/35 border-white/8'
                      }`}
                    >
                      <PokemonSprite speciesId={sid} size={32} />
                      <span className="text-[7.5px] text-slate-300 max-w-[38px] truncate leading-none">
                        {POKEDEX[sid]?.name}
                      </span>
                      {!caught && (
                        <span className="absolute -top-1 -right-1 px-1 rounded bg-amber-400 text-slate-950 text-[7px] font-black">
                          新
                        </span>
                      )}
                      {isRare && caught && (
                        <span className="absolute -top-1 -right-1 text-[8px]">⭐</span>
                      )}
                    </div>
                  );
                })}
              </div>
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
