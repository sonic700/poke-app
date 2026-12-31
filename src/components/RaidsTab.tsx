import { Check, CloudLightning, Flame, Gem, Lock, Swords, Ticket } from 'lucide-react';
import { useState } from 'react';
import { WEATHER_META } from '../data/items';
import { MEGA_FORMS, POKEDEX } from '../data/pokedex';
import { LEGENDARY_RAIDS, WEATHER_MEGA_RAIDS } from '../data/raids';
import { REGION_MAP } from '../data/regions';
import { TYPE_META } from '../data/types';
import { getDailyFeaturedRaids } from '../engine/missions';
import { computeCaptureChancePct, getRegionBadges, isRegionUnlocked } from '../engine/stats';
import type { GameState, RegionId } from '../types/game';
import { BattleTowerPanel } from './BattleTowerPanel';
import { EliteTiersPanel } from './EliteTiersPanel';
import { PokemonSprite } from './PokemonSprite';

interface RaidsTabProps {
  state: GameState;
  onStartLegendaryRaid: (raidId: string) => void;
  onStartMegaRaid: (raidId: string) => void;
  onBuyRaidTicket: () => void;
  onSummonWeather: (regionId: RegionId) => void;
  onStartTower: () => void;
  onFightTowerFloor: () => void;
  onClimbTowerBatch: () => void;
  onEmergencyHealTower: () => void;
  onBuyBpItem: (itemId: string) => void;
  onStartEliteChallenge: (challengeId: string) => void;
}

export function RaidsTab({
  state,
  onStartLegendaryRaid,
  onStartMegaRaid,
  onBuyRaidTicket,
  onSummonWeather,
  onStartTower,
  onFightTowerFloor,
  onClimbTowerBatch,
  onEmergencyHealTower,
  onBuyBpItem,
  onStartEliteChallenge,
}: RaidsTabProps) {
  const [tab, setTab] = useState<'legendary' | 'mega' | 'tower' | 'elite'>('legendary');
  const kalosCleared = state.clearedRegions.includes('kalos');
  const dailyFeatured = getDailyFeaturedRaids();
  const rewardBoostRaid = LEGENDARY_RAIDS.find((r) => r.id === dailyFeatured.legendaryRaidId);
  const shinyBoostRaid = LEGENDARY_RAIDS.find((r) => r.id === dailyFeatured.shinyBoostRaidId);

  return (
    <div className="flex flex-col gap-3 p-3 pb-4">
      {/* Header: Raid Tickets & Supreme Gems */}
      <section className="poke-card-active rounded-2xl p-3 flex items-center justify-between gap-2">
        <div>
          <div className="text-sm font-black text-amber-200 flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-orange-400" />
            传说神兽 & 天气 Mega 团体战
          </div>
          <div className="mt-0.5 text-[10px] text-slate-300 tabular-nums flex items-center gap-2">
            <span className="text-amber-300 font-bold">🎫 入场券 {state.raidTickets}/5</span>
            <span className="text-purple-300 font-bold">💠 至尊宝石 {state.supremeGems}</span>
            <span>胜场 {state.stats.totalRaidsWon}</span>
          </div>
        </div>
        <button
          type="button"
          disabled={state.coins < 450 || state.raidTickets >= 10}
          onClick={onBuyRaidTicket}
          className="px-2.5 py-1.5 rounded-xl bg-amber-400/20 border border-amber-400/55 disabled:opacity-40 text-[10px] font-black text-amber-200 flex items-center gap-1 shrink-0 active:scale-95"
        >
          <Ticket className="w-3 h-3" />
          买券(450金)
        </button>
      </section>

      {/* Daily Featured Legendary Raid Rotation */}
      <section className="rounded-2xl p-2.5 bg-gradient-to-r from-amber-950/60 via-slate-900 to-fuchsia-950/55 border border-amber-400/40">
        <div className="text-[10.5px] font-black text-amber-200 mb-1.5">
          🌟 今日限定传说轮换（每日 00:00 自动刷新）
        </div>
        <div className="grid grid-cols-2 gap-1.5 text-[9.5px]">
          {rewardBoostRaid && (
            <div className="p-1.5 rounded-xl bg-black/40 border border-amber-400/35 flex items-center gap-1.5 min-w-0">
              <PokemonSprite speciesId={rewardBoostRaid.speciesId} megaId={rewardBoostRaid.megaId} size={32} />
              <div className="min-w-0">
                <div className="text-amber-300 font-black">🔥 今日 2× 奖励</div>
                <div className="text-white font-bold truncate">
                  {rewardBoostRaid.megaId ? MEGA_FORMS[rewardBoostRaid.megaId].name : POKEDEX[rewardBoostRaid.speciesId]?.name}
                </div>
              </div>
            </div>
          )}
          {shinyBoostRaid && (
            <div className="p-1.5 rounded-xl bg-black/40 border border-fuchsia-400/35 flex items-center gap-1.5 min-w-0">
              <PokemonSprite speciesId={shinyBoostRaid.speciesId} megaId={shinyBoostRaid.megaId} size={32} shiny />
              <div className="min-w-0">
                <div className="text-fuchsia-300 font-black">✨ 今日 3× 闪光</div>
                <div className="text-white font-bold truncate">
                  {shinyBoostRaid.megaId ? MEGA_FORMS[shinyBoostRaid.megaId].name : POKEDEX[shinyBoostRaid.speciesId]?.name}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Sub-tab Switcher */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-900/90 border border-white/10">
        <button
          type="button"
          onClick={() => setTab('legendary')}
          className={`py-2 px-1 rounded-xl text-[10px] font-black transition ${
            tab === 'legendary'
              ? 'bg-gradient-to-r from-purple-500/35 to-amber-500/30 border border-amber-400/50 text-amber-100'
              : 'text-slate-400'
          }`}
        >
          👑 传说({LEGENDARY_RAIDS.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('mega')}
          className={`py-2 px-1 rounded-xl text-[10px] font-black transition ${
            tab === 'mega'
              ? 'bg-gradient-to-r from-sky-500/30 to-purple-500/35 border border-sky-400/50 text-sky-100'
              : 'text-slate-400'
          }`}
        >
          💎 Mega({state.ownedMegaStones.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('tower')}
          className={`py-2 px-1 rounded-xl text-[10px] font-black transition ${
            tab === 'tower'
              ? 'bg-gradient-to-r from-emerald-500/30 to-teal-500/30 border border-emerald-400/50 text-emerald-100'
              : 'text-slate-400'
          }`}
        >
          🗼 对战塔
        </button>
        <button
          type="button"
          onClick={() => setTab('elite')}
          className={`py-2 px-1 rounded-xl text-[10px] font-black transition ${
            tab === 'elite'
              ? 'bg-gradient-to-r from-amber-500/35 to-rose-500/30 border border-rose-400/50 text-rose-100'
              : 'text-slate-400'
          }`}
        >
          🏆 精英({state.elite?.highestTierCleared ?? 0}/5)
        </button>
      </div>

      {/* LEGENDARY / MYTHICAL / ENDGAME MEGA RAIDS */}
      {tab === 'legendary' && (
        <div className="flex flex-col gap-2">
          {LEGENDARY_RAIDS.map((raid) => {
            const sp = POKEDEX[raid.speciesId];
            const mega = raid.megaId ? MEGA_FORMS[raid.megaId] : null;
            const reg = REGION_MAP[raid.regionId];
            const unlocked = raid.requiresKalosLeague
              ? kalosCleared
              : isRegionUnlocked(state, raid.regionId) &&
                getRegionBadges(state, raid.regionId) >= (raid.requiredBadges ?? 0);
            const caught = Boolean(state.pokedex[raid.speciesId]?.caught);
            const estCatch = computeCaptureChancePct(
              state,
              raid.speciesId,
              state.autoCatch.rareBall,
              { isRaid: true }
            );
            const canFight = unlocked && state.raidTickets >= raid.ticketCost;
            const types = mega ? mega.types : sp.types;
            const isDailyReward = raid.id === dailyFeatured.legendaryRaidId;
            const isDailyShiny = raid.id === dailyFeatured.shinyBoostRaidId;

            return (
              <div
                key={raid.id}
                className={`rounded-2xl p-2.5 border transition ${
                  raid.tier === 'legendary_mega'
                    ? 'bg-gradient-to-r from-purple-950/60 via-slate-900 to-amber-950/45 border-amber-400/55'
                    : isDailyReward || isDailyShiny
                      ? 'bg-gradient-to-r from-amber-950/45 via-slate-900 to-fuchsia-950/35 border-amber-400/50'
                      : 'poke-card'
                } ${!unlocked ? 'opacity-55' : ''}`}
              >
                <div className="flex items-start gap-2.5">
                  <div className="p-1 rounded-xl bg-black/45 border border-white/10 shrink-0">
                    <PokemonSprite
                      speciesId={raid.speciesId}
                      megaId={raid.megaId}
                      shiny={isDailyShiny}
                      size={56}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1 min-w-0 flex-wrap">
                        <span className="text-xs font-black text-white truncate">
                          {mega ? mega.name : sp.name}
                        </span>
                        <span className="text-[10px] font-bold text-amber-300 tabular-nums shrink-0">
                          Lv.{raid.level}
                        </span>
                        {isDailyReward && (
                          <span className="px-1 py-[0.5px] rounded bg-amber-400 text-slate-950 text-[8px] font-black shrink-0">
                            今日2×奖
                          </span>
                        )}
                        {isDailyShiny && (
                          <span className="px-1 py-[0.5px] rounded bg-fuchsia-400 text-slate-950 text-[8px] font-black shrink-0">
                            ✨3×闪光
                          </span>
                        )}
                        {caught && (
                          <span className="px-1 py-[0.5px] rounded bg-emerald-500/20 text-emerald-300 text-[8px] font-bold shrink-0">
                            已收服
                          </span>
                        )}
                      </div>
                      <span className="text-[9.5px] text-slate-400 shrink-0">{reg.name}</span>
                    </div>

                    <div className="mt-1 flex items-center gap-1 flex-wrap">
                      {types.map((t) => (
                        <span
                          key={t}
                          className="px-1.5 py-[0.5px] rounded text-[8.5px] font-bold"
                          style={{ color: TYPE_META[t].color, backgroundColor: TYPE_META[t].bg }}
                        >
                          {TYPE_META[t].name}
                        </span>
                      ))}
                      <span className="text-[9px] text-purple-300 font-semibold tabular-nums ml-auto">
                        预估捕获 {estCatch}%
                      </span>
                    </div>

                    <div className="mt-1 text-[9.5px] text-slate-300 leading-snug">
                      {raid.flavor}
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <div className="text-[9px] text-amber-200/90 tabular-nums">
                        +{raid.rewardCoins}金 · +{raid.rewardStardust}星尘
                        {raid.rewardSupremeGems > 0 && ` · +${raid.rewardSupremeGems}💠`}
                      </div>
                      <button
                        type="button"
                        disabled={!canFight}
                        onClick={() => onStartLegendaryRaid(raid.id)}
                        className={`px-2.5 py-1.5 rounded-xl text-[10px] font-black flex items-center gap-1 shrink-0 active:scale-95 ${
                          canFight
                            ? 'bg-gradient-to-r from-amber-400 to-rose-400 text-slate-950'
                            : 'bg-white/6 text-slate-500'
                        }`}
                      >
                        {!unlocked ? (
                          <>
                            <Lock className="w-3 h-3" />
                            {raid.requiresKalosLeague ? '通卡洛斯联盟' : `${raid.requiredBadges}徽章`}
                          </>
                        ) : (
                          <>
                            <Swords className="w-3 h-3" />
                            讨伐({raid.ticketCost}券)
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CHAPTER WEATHER MEGA STONE RAIDS */}
      {tab === 'mega' && (
        <div className="flex flex-col gap-2">
          <div className="px-2.5 py-2 rounded-xl bg-sky-950/40 border border-sky-400/35 text-[10px] text-sky-100 leading-snug">
            💎 当对应地区的实时天气与下方要求一致时即可开启 Mega 石团体战！击败直接获得进化石（不消耗精灵球），可给队伍中对应宝可梦激活超级进化！
          </div>
          {WEATHER_MEGA_RAIDS.map((raid) => {
            const mega = MEGA_FORMS[raid.megaId];
            const reg = REGION_MAP[raid.regionId];
            const regUnlocked = isRegionUnlocked(state, raid.regionId);
            const curWeather = state.weatherByRegion[raid.regionId];
            const weatherMatches = curWeather === raid.weather;
            const owned = state.ownedMegaStones.includes(raid.megaId);
            const reqMeta = WEATHER_META[raid.weather];
            const canFight = regUnlocked && weatherMatches && state.raidTickets >= raid.ticketCost;

            return (
              <div
                key={raid.id}
                className={`rounded-2xl p-2.5 border transition ${
                  weatherMatches && regUnlocked
                    ? 'poke-card-active'
                    : 'poke-card opacity-80'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="p-1 rounded-xl bg-black/45 border border-white/10 shrink-0">
                    <PokemonSprite speciesId={raid.speciesId} megaId={raid.megaId} size={52} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-black text-white truncate">
                        {mega.name} <span className="text-amber-300 text-[10px]">Lv.{raid.level}</span>
                      </span>
                      {owned && (
                        <span className="px-1.5 py-[0.5px] rounded bg-emerald-500/20 text-emerald-300 text-[8.5px] font-bold flex items-center gap-0.5 shrink-0">
                          <Check className="w-2.5 h-2.5" />
                          已获石
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[9.5px] text-purple-200 font-bold flex items-center gap-1">
                      <Gem className="w-3 h-3" />
                      掉落：{mega.stoneName}
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-1.5">
                      <span className="text-[9.5px]" style={{ color: reqMeta.color }}>
                        {reg.name} · 需 {reqMeta.icon} {reqMeta.name}
                        {weatherMatches ? ' ✓已就绪' : `（当前${WEATHER_META[curWeather].name}）`}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {regUnlocked && !weatherMatches && (
                          <button
                            type="button"
                            disabled={state.stardust < 35}
                            onClick={() => onSummonWeather(raid.regionId)}
                            className="px-2 py-1 rounded-lg bg-sky-500/20 border border-sky-400/45 disabled:opacity-40 text-[9px] font-bold text-sky-200 flex items-center gap-0.5"
                          >
                            <CloudLightning className="w-2.5 h-2.5" />
                            换天气
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!canFight}
                          onClick={() => onStartMegaRaid(raid.id)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-black active:scale-95 ${
                            canFight
                              ? 'bg-gradient-to-r from-sky-400 to-purple-400 text-slate-950'
                              : 'bg-white/6 text-slate-500'
                          }`}
                        >
                          {!regUnlocked ? '未解锁地区' : weatherMatches ? `挑战(${raid.ticketCost}券)` : '等天气'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* BATTLE TOWER */}
      {tab === 'tower' && (
        <BattleTowerPanel
          state={state}
          onStartTower={onStartTower}
          onFightFloor={onFightTowerFloor}
          onClimbBatch={onClimbTowerBatch}
          onEmergencyHeal={onEmergencyHealTower}
          onBuyBpItem={onBuyBpItem}
        />
      )}

      {/* POST-KALOS ELITE TIERS */}
      {tab === 'elite' && (
        <EliteTiersPanel
          state={state}
          onStartEliteChallenge={onStartEliteChallenge}
        />
      )}
    </div>
  );
}
