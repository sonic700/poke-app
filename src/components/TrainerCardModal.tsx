import { Check, Crown, Lock, X } from 'lucide-react';
import { CELEBRITY_MAP } from '../data/celebrities';
import { REGIONS, REGION_MAP } from '../data/regions';
import { getCelebrityActivePortrait, getCelebrityProgress } from '../engine/celebrities';
import { countTotalDex } from '../engine/stats';
import {
  DEFAULT_TRAINER_PROFILE,
  TRAINER_AVATARS,
  TRAINER_AVATAR_MAP,
  TRAINER_BORDERS,
  TRAINER_BORDER_MAP,
  getUnlockedBorderIds,
} from '../engine/trainerCard';
import type { GameState } from '../types/game';
import { PokemonSprite } from './PokemonSprite';

export interface TrainerCardModalProps {
  state: GameState;
  onClose: () => void;
  onSelectAvatar: (id: string) => void;
  onSelectBorder: (id: string) => void;
}

export function TrainerCardModal({
  state,
  onClose,
  onSelectAvatar,
  onSelectBorder,
}: TrainerCardModalProps) {
  const profile = state.trainerProfile ?? DEFAULT_TRAINER_PROFILE;
  const activeAvatar =
    TRAINER_AVATAR_MAP[profile.avatarId] ?? TRAINER_AVATARS[0];
  const unlockedSet = new Set(getUnlockedBorderIds(state));
  const activeBorder =
    TRAINER_BORDER_MAP[profile.borderId] && unlockedSet.has(profile.borderId)
      ? TRAINER_BORDER_MAP[profile.borderId]
      : TRAINER_BORDERS[0];

  const dex = countTotalDex(state);
  const totalBadges = REGIONS.reduce(
    (sum, r) =>
      sum +
      r.gyms.filter((g) => !g.isLeague && state.defeatedGymIds.includes(g.id)).length,
    0
  );
  const totalLeagues = REGIONS.filter((r) => {
    const leagueGym = r.gyms.find((g) => g.isLeague);
    return (
      state.clearedRegions.includes(r.id) ||
      Boolean(leagueGym && state.defeatedGymIds.includes(leagueGym.id))
    );
  }).length;
  const eliteVCount = Object.values(state.raidTierCleared ?? {}).filter(
    (tier) => typeof tier === 'number' && tier >= 5
  ).length;
  const bestTowerFloor = state.battleTower?.bestFloor ?? 0;
  const showcaseId = state.celebrities?.showcaseId ?? null;
  const showcaseCeleb = showcaseId ? CELEBRITY_MAP[showcaseId] : undefined;
  const showcaseProgress = showcaseCeleb ? getCelebrityProgress(state, showcaseCeleb.id) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-2"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trainer-card-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[392px] max-h-[88dvh] flex flex-col rounded-3xl border border-amber-400/35 bg-gradient-to-b from-[#16213a] via-[#0f1729] to-[#0a0f1c] shadow-[0_24px_60px_rgba(0,0,0,0.8)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="shrink-0 px-3.5 py-3 border-b border-white/10 flex items-center justify-between gap-2 bg-gradient-to-r from-[#1a2746] via-[#17213a] to-[#231a3d]">
          <div className="min-w-0">
            <h2
              id="trainer-card-title"
              className="text-sm font-black text-white truncate"
            >
              🪪 训练家卡片 · 荣誉徽章墙
            </h2>
            <div className="text-[10px] text-slate-400 truncate">
              自定义头像与解锁边框称号
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭训练家卡片"
            className="w-8 h-8 rounded-xl bg-white/6 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white active:scale-95 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto poke-scroll p-3 flex flex-col gap-3">
          {/* Top Styled Trainer Card */}
          <section
            className={`rounded-2xl p-3.5 border-2 bg-gradient-to-br from-[#1f2c4d] via-[#121a2f] to-[#0c1220] transition-all ${activeBorder.borderClass} ${activeBorder.glowClass}`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-16 h-16 rounded-2xl border-2 flex items-center justify-center text-3xl shrink-0 shadow-lg ${activeBorder.borderClass}`}
                style={{ background: activeAvatar.bg }}
              >
                <span aria-hidden="true">{activeAvatar.icon}</span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-base font-black text-white truncate max-w-[160px]">
                    {state.trainerName || '小智'}
                  </span>
                </div>
                <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/18 border border-amber-300/45 text-[10px] font-black text-amber-200">
                  <span>{activeBorder.title}</span>
                </div>
                <div className="mt-2 flex items-center gap-2.5 text-[10px] font-bold text-slate-300 tabular-nums flex-wrap">
                  <span>🏅 {totalBadges}/48</span>
                  <span>👑 {totalLeagues}/6</span>
                  <span>📖 {dex.caught}/{dex.total}</span>
                </div>
              </div>
            </div>

            {showcaseCeleb && showcaseProgress && (() => {
              const showcasePortrait = getCelebrityActivePortrait(state, showcaseCeleb.id);
              return (
              <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-rose-950/60 via-[#1a162d]/80 to-amber-950/45 border border-rose-300/30 px-2.5 py-2">
                <div className="w-11 h-11 rounded-xl overflow-hidden border border-rose-300/60 bg-slate-900 shrink-0 shadow-[0_0_12px_rgba(251,113,133,0.28)] flex items-center justify-center">
                  {showcasePortrait ? (
                    <img
                      src={showcasePortrait}
                      alt={showcaseCeleb.name}
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <PokemonSprite
                      speciesId={showcaseCeleb.aceSpeciesId}
                      megaId={showcaseCeleb.aceMegaId}
                      size={38}
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-black text-rose-100 truncate">
                      {showcaseCeleb.name}
                    </span>
                    <span className="px-1.5 py-[0.5px] rounded-full bg-rose-400/20 border border-rose-300/50 text-[9px] font-black text-amber-200 tabular-nums shrink-0">
                      ♥ Lv.{showcaseProgress.level}
                    </span>
                  </div>
                  <div className="text-[9.5px] text-rose-200/80 truncate mt-0.5">
                    {`看板搭档 · ${showcaseCeleb.title}`}
                  </div>
                </div>
              </div>
              );
            })()}
          </section>

          {/* 6 Regions × 8 Badges Wall */}
          <section className="poke-card rounded-2xl p-2.5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-black text-amber-100">
                🏅 6 大地区 48 枚道馆徽章墙
              </span>
              <span className="text-[10px] font-black text-amber-300 tabular-nums">
                {totalBadges}/48 徽章 · {totalLeagues}/6 冠军
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              {REGIONS.map((region) => {
                const accent = REGION_MAP[region.id].accent;
                const gyms = region.gyms.filter((g) => !g.isLeague).slice(0, 8);
                const leagueGym = region.gyms.find((g) => g.isLeague);
                const leagueCleared =
                  state.clearedRegions.includes(region.id) ||
                  Boolean(leagueGym && state.defeatedGymIds.includes(leagueGym.id));

                return (
                  <div
                    key={region.id}
                    className="rounded-xl px-2 py-1.5 bg-black/35 border border-white/8 flex items-center gap-1.5"
                  >
                    <span
                      className="text-[10px] font-black w-[52px] shrink-0 truncate"
                      style={{ color: accent }}
                    >
                      {region.name.replace('地区', '')}
                    </span>

                    <div className="flex-1 grid grid-cols-8 gap-1">
                      {gyms.map((gym, idx) => {
                        const defeated = state.defeatedGymIds.includes(gym.id);
                        return (
                          <div
                            key={gym.id}
                            title={`${gym.badgeName}（${gym.leaderName}）${defeated ? ' ✓' : ''}`}
                            className="aspect-square rounded-full border flex items-center justify-center text-[8px] font-black transition-all"
                            style={
                              defeated
                                ? {
                                    backgroundColor: `${accent}35`,
                                    borderColor: accent,
                                    color: '#ffffff',
                                    boxShadow: `0 0 8px ${accent}55`,
                                  }
                                : {
                                    backgroundColor: 'rgba(15,23,42,0.85)',
                                    borderColor: 'rgba(148,163,184,0.2)',
                                    color: 'rgba(148,163,184,0.35)',
                                  }
                            }
                          >
                            {idx + 1}
                          </div>
                        );
                      })}
                    </div>

                    <div
                      title={`${region.name}联盟冠军${leagueCleared ? ' ✓' : ''}`}
                      className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-all ${
                        leagueCleared
                          ? 'border-amber-300 bg-amber-400/25 text-amber-200 shadow-[0_0_10px_rgba(251,191,36,0.4)]'
                          : 'border-white/10 bg-slate-900/80 text-slate-600'
                      }`}
                    >
                      <Crown className="w-3.5 h-3.5" />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Career Stats Grid */}
          <section className="poke-card rounded-2xl p-2.5">
            <div className="text-xs font-black text-sky-100 mb-2">
              📊 生涯战绩总览
            </div>
            <div className="grid grid-cols-3 gap-1.5 tabular-nums">
              <div className="rounded-xl p-2 bg-black/35 border border-white/8 text-center">
                <div className="text-[9px] font-bold text-slate-400">全国图鉴</div>
                <div className="mt-0.5 text-sm font-black text-white">
                  {dex.caught}
                  <span className="text-[9.5px] font-bold text-slate-400">/{dex.total}</span>
                </div>
              </div>
              <div className="rounded-xl p-2 bg-black/35 border border-white/8 text-center">
                <div className="text-[9px] font-bold text-slate-400">✨闪光图鉴</div>
                <div className="mt-0.5 text-sm font-black text-amber-300">
                  {dex.shiny}
                </div>
              </div>
              <div className="rounded-xl p-2 bg-black/35 border border-white/8 text-center">
                <div className="text-[9px] font-bold text-slate-400">累计捕获</div>
                <div className="mt-0.5 text-sm font-black text-emerald-300">
                  {(state.stats?.totalCaught ?? 0).toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl p-2 bg-black/35 border border-white/8 text-center">
                <div className="text-[9px] font-bold text-slate-400">团体战胜场</div>
                <div className="mt-0.5 text-sm font-black text-rose-300">
                  {(state.stats?.totalRaidsWon ?? 0).toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl p-2 bg-black/35 border border-white/8 text-center">
                <div className="text-[9px] font-bold text-slate-400">对战塔最高层</div>
                <div className="mt-0.5 text-sm font-black text-cyan-300">
                  {bestTowerFloor} 层
                </div>
              </div>
              <div className="rounded-xl p-2 bg-black/35 border border-white/8 text-center">
                <div className="text-[9px] font-bold text-slate-400">E-V✨ 通关数</div>
                <div className="mt-0.5 text-sm font-black text-fuchsia-300">
                  {eliteVCount}
                </div>
              </div>
            </div>
          </section>

          {/* Avatar Picker Grid */}
          <section className="poke-card rounded-2xl p-2.5">
            <div className="text-xs font-black text-white mb-2">
              🎭 选择头像（{TRAINER_AVATARS.length}）
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {TRAINER_AVATARS.map((avatar) => {
                const selected = activeAvatar.id === avatar.id;
                return (
                  <button
                    key={avatar.id}
                    type="button"
                    onClick={() => onSelectAvatar(avatar.id)}
                    className={`rounded-xl p-2 border flex flex-col items-center gap-1 transition active:scale-95 ${
                      selected
                        ? 'border-amber-400 bg-amber-400/15 shadow-[0_0_12px_rgba(251,191,36,0.28)]'
                        : 'border-white/10 bg-black/35 hover:border-white/25'
                    }`}
                  >
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shadow"
                      style={{ background: avatar.bg }}
                    >
                      <span aria-hidden="true">{avatar.icon}</span>
                    </div>
                    <span
                      className={`text-[9.5px] font-black truncate max-w-full ${
                        selected ? 'text-amber-200' : 'text-slate-300'
                      }`}
                    >
                      {avatar.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Border Picker Grid */}
          <section className="poke-card rounded-2xl p-2.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-black text-white">
                🖼️ 卡片边框与称号
              </span>
              <span className="text-[10px] font-bold text-slate-400 tabular-nums">
                已解锁 {unlockedSet.size}/{TRAINER_BORDERS.length}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {TRAINER_BORDERS.map((border) => {
                const unlocked = unlockedSet.has(border.id);
                const selected = activeBorder.id === border.id;
                return (
                  <button
                    key={border.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => onSelectBorder(border.id)}
                    className={`rounded-xl p-2 border-2 text-left transition ${
                      selected
                        ? `${border.borderClass} ${border.glowClass} bg-slate-900/95`
                        : unlocked
                          ? `${border.borderClass} bg-black/35 hover:bg-slate-900/70 active:scale-95`
                          : 'border-white/10 bg-black/30 opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10.5px] font-black text-white truncate">
                        {border.name}
                      </span>
                      {selected ? (
                        <span className="w-4 h-4 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                          <Check className="w-2.5 h-2.5" strokeWidth={3} />
                        </span>
                      ) : !unlocked ? (
                        <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                      ) : null}
                    </div>
                    <div className="mt-0.5 text-[9.5px] font-bold text-amber-200 truncate">
                      {border.title}
                    </div>
                    <div
                      className={`mt-1 text-[8.5px] font-bold truncate ${
                        unlocked ? 'text-emerald-300' : 'text-slate-400'
                      }`}
                    >
                      {unlocked ? '✓ 已解锁' : `🔒 ${border.desc}`}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
