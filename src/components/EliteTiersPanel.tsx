import { Check, Crown, Gift, Lock, Sparkles, Trophy } from 'lucide-react';
import { useState } from 'react';
import { ELITE_CHALLENGES, ELITE_TIER_META } from '../data/eliteTiers';
import { MEGA_FORMS, POKEDEX } from '../data/pokedex';
import { getEliteBonuses, isEliteUnlocked } from '../engine/eliteTiers';
import type { GameState } from '../types/game';
import { PokemonSprite } from './PokemonSprite';

interface EliteTiersPanelProps {
  state: GameState;
  onStartEliteChallenge: (challengeId: string) => void;
}

export function EliteTiersPanel({ state, onStartEliteChallenge }: EliteTiersPanelProps) {
  const unlocked = isEliteUnlocked(state);
  const clearedIds = state.elite?.clearedChallengeIds ?? [];
  const clearedSet = new Set(clearedIds);
  const bonuses = getEliteBonuses(state);
  const defaultTier = unlocked ? Math.min(5, Math.max(1, bonuses.tier + 1)) : 1;
  const [selectedTier, setSelectedTier] = useState<number>(defaultTier);

  const tierMeta =
    ELITE_TIER_META.find((t) => t.tier === selectedTier) ?? ELITE_TIER_META[0];
  const tierChallenges = ELITE_CHALLENGES.filter((c) => c.tier === selectedTier);
  const tierClearedCount = tierChallenges.filter((c) => clearedSet.has(c.id)).length;
  const tierUnlocked = unlocked && selectedTier <= bonuses.tier + 1;
  const hasParty = state.partyUids.length > 0;

  return (
    <div className="flex flex-col gap-2.5">
      {/* Locked Preview Banner */}
      {!unlocked && (
        <div className="rounded-2xl p-2.5 bg-gradient-to-r from-amber-950/55 via-slate-900 to-purple-950/50 border border-amber-400/45">
          <div className="text-[11px] font-black text-amber-200">
            🔒 通关卡洛斯联盟后开启二周目精英阶梯
          </div>
          <div className="mt-0.5 text-[9.5px] text-slate-300 leading-snug">
            可提前预览全部 5 阶 15 场巅峰首领战及永久账号加成。每制霸 1 阶，全队战力 +8% · 金币 +20% · 闪光率 +15%！
          </div>
        </div>
      )}

      {/* Permanent Account Buffs Strip */}
      <section className="poke-card-active rounded-2xl p-2.5">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="text-xs font-black text-amber-200 flex items-center gap-1.5">
            <Crown className="w-3.5 h-3.5 text-amber-300" />
            二周目永久账号加成
          </div>
          <span className="px-1.5 py-0.5 rounded-lg bg-amber-400/15 border border-amber-400/40 text-[9px] font-black text-amber-200 tabular-nums shrink-0">
            已通关 {bonuses.tier}/5 阶
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="rounded-xl bg-black/35 border border-emerald-400/25 py-1.5 px-1">
            <div className="text-[8.5px] text-slate-400">全队战力</div>
            <div className="text-xs font-black text-emerald-300 tabular-nums">
              +{Math.round((bonuses.statMult - 1) * 100)}%
            </div>
          </div>
          <div className="rounded-xl bg-black/35 border border-amber-400/25 py-1.5 px-1">
            <div className="text-[8.5px] text-slate-400">金币获取</div>
            <div className="text-xs font-black text-amber-300 tabular-nums">
              +{Math.round((bonuses.coinMult - 1) * 100)}%
            </div>
          </div>
          <div className="rounded-xl bg-black/35 border border-fuchsia-400/25 py-1.5 px-1">
            <div className="text-[8.5px] text-slate-400">闪光几率</div>
            <div className="text-xs font-black text-fuchsia-300 tabular-nums">
              +{Math.round((bonuses.shinyMult - 1) * 100)}%
            </div>
          </div>
        </div>
      </section>

      {/* 5-Tier Pill Selector */}
      <div className="grid grid-cols-5 gap-1">
        {ELITE_TIER_META.map((t) => {
          const isSelected = t.tier === selectedTier;
          const isTierCleared = ELITE_CHALLENGES.filter((c) => c.tier === t.tier).every((c) =>
            clearedSet.has(c.id)
          );
          const isTierAccessible = unlocked && t.tier <= bonuses.tier + 1;

          return (
            <button
              key={t.tier}
              type="button"
              onClick={() => setSelectedTier(t.tier)}
              className={`rounded-xl py-1.5 px-0.5 border text-center transition active:scale-95 ${
                isSelected
                  ? 'bg-gradient-to-b from-amber-500/25 to-slate-900 border-amber-300/70 shadow-sm'
                  : 'bg-white/5 border-white/10 hover:bg-white/10'
              }`}
            >
              <div className="flex items-center justify-center gap-0.5 text-[10.5px] font-black text-white">
                <span>{t.roman}</span>
                {isTierCleared ? (
                  <Check className="w-2.5 h-2.5 text-emerald-300 shrink-0" />
                ) : !isTierAccessible ? (
                  <Lock className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                ) : null}
              </div>
              <div
                className="text-[8.5px] font-bold tabular-nums leading-tight"
                style={{ color: isSelected ? t.accentColor : '#94a3b8' }}
              >
                Lv.{t.level}
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Tier Info Bar */}
      <div
        className={`rounded-xl px-2.5 py-2 bg-slate-900/80 border ${tierMeta.borderClass} flex items-center justify-between gap-2`}
      >
        <div className="min-w-0">
          <div className="text-[11px] font-black text-white flex items-center gap-1.5">
            <Trophy className="w-3 h-3 shrink-0" style={{ color: tierMeta.accentColor }} />
            <span>
              {tierMeta.name} · 推荐 Lv.{tierMeta.level}
            </span>
          </div>
          <div className="mt-0.5 text-[9px] text-slate-300 leading-snug">
            {tierMeta.buffSummary}
          </div>
        </div>
        <span className="text-[10px] font-black tabular-nums shrink-0" style={{ color: tierMeta.accentColor }}>
          {tierClearedCount}/3
        </span>
      </div>

      {/* Challenge Cards (3 per tier) */}
      <div className="flex flex-col gap-2">
        {tierChallenges.map((challenge) => {
          const isCleared = clearedSet.has(challenge.id);
          const canFight = tierUnlocked && hasParty;
          const isFinale = challenge.id === 'elite_t5_3';

          return (
            <div
              key={challenge.id}
              className={`rounded-2xl p-2.5 border transition ${
                isFinale
                  ? 'bg-gradient-to-r from-amber-950/55 via-slate-900 to-fuchsia-950/45 border-amber-300/60'
                  : 'poke-card'
              } ${!tierUnlocked ? 'opacity-75' : ''}`}
            >
              {/* Card Header */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-black text-white leading-tight">
                      {challenge.title}
                    </span>
                    <span className="text-[9.5px] font-black text-amber-300 tabular-nums shrink-0">
                      Lv.{challenge.level}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[9.5px] text-slate-400">{challenge.subtitle}</div>
                </div>
                {isCleared && (
                  <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 text-[8.5px] font-black flex items-center gap-0.5 shrink-0">
                    <Check className="w-2.5 h-2.5" />
                    已通关
                  </span>
                )}
              </div>

              <div className="mt-1 text-[9.5px] text-slate-300 leading-snug">{challenge.flavor}</div>

              {/* Enemy Team Sprites */}
              <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                {challenge.team.map((member, idx) => {
                  const mega = member.megaId ? MEGA_FORMS[member.megaId] : null;
                  const spName = mega ? mega.name : POKEDEX[member.speciesId]?.name ?? `#${member.speciesId}`;
                  const ringClass = member.shiny
                    ? 'border-amber-300/80 bg-amber-950/35 shadow-[0_0_10px_rgba(251,191,36,0.28)]'
                    : mega
                      ? 'border-purple-400/70 bg-purple-950/35'
                      : 'border-white/10 bg-black/45';

                  return (
                    <div
                      key={`${challenge.id}_${idx}_${member.speciesId}_${member.megaId ?? 'base'}`}
                      title={`${spName} Lv.${member.level}`}
                      className={`relative rounded-xl border p-1 flex flex-col items-center shrink-0 ${ringClass}`}
                    >
                      <PokemonSprite
                        speciesId={member.speciesId}
                        megaId={member.megaId}
                        shiny={Boolean(member.shiny)}
                        size={40}
                      />
                      <span className="text-[8px] font-bold text-slate-200 tabular-nums leading-none mt-0.5">
                        Lv.{member.level}
                      </span>
                      {mega && (
                        <span className="absolute -top-1 -left-1 px-1 rounded bg-purple-500 text-white text-[7px] font-black leading-tight">
                          M
                        </span>
                      )}
                      {member.shiny && (
                        <Sparkles className="w-2.5 h-2.5 text-amber-300 absolute -top-1 -right-1 drop-shadow" />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* First-Clear Badges */}
              {(challenge.firstClearMasterBall || challenge.firstClearShinyEgg) && (
                <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                  {challenge.firstClearMasterBall && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[8.5px] font-black border flex items-center gap-1 ${
                        isCleared
                          ? 'bg-white/5 border-white/10 text-slate-400 line-through'
                          : 'bg-purple-500/20 border-purple-400/50 text-purple-200'
                      }`}
                    >
                      <Gift className="w-2.5 h-2.5" />
                      {isCleared ? '首通大师球(已领)' : '首通大师球'}
                    </span>
                  )}
                  {challenge.firstClearShinyEgg && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[8.5px] font-black border flex items-center gap-1 ${
                        isCleared
                          ? 'bg-white/5 border-white/10 text-slate-400 line-through'
                          : 'bg-amber-400/20 border-amber-300/60 text-amber-200'
                      }`}
                    >
                      <Sparkles className="w-2.5 h-2.5" />
                      {isCleared ? '首通✨必闪蛋(已领)' : '首通✨必闪蛋'}
                    </span>
                  )}
                </div>
              )}

              {/* Repeat Rewards & Action Button */}
              <div className="mt-2 flex items-center justify-between gap-2">
                <div className="text-[9px] text-amber-200/90 tabular-nums leading-snug min-w-0">
                  +{Math.round(challenge.rewardCoins / 1000)}K金 · +{challenge.rewardStardust}星尘 · +
                  {challenge.rewardSupremeGems}💠 · +{challenge.rewardBp}BP
                </div>
                <button
                  type="button"
                  disabled={!canFight}
                  onClick={() => onStartEliteChallenge(challenge.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-[10px] font-black flex items-center gap-1 shrink-0 active:scale-95 ${
                    canFight
                      ? isFinale
                        ? 'bg-gradient-to-r from-amber-300 via-yellow-400 to-fuchsia-400 text-slate-950'
                        : 'bg-gradient-to-r from-amber-400 to-rose-400 text-slate-950'
                      : 'bg-white/6 text-slate-500'
                  }`}
                >
                  {!unlocked ? (
                    <>
                      <Lock className="w-3 h-3" />
                      需通卡洛斯
                    </>
                  ) : !tierUnlocked ? (
                    <>
                      <Lock className="w-3 h-3" />
                      需通{challenge.tier - 1}阶
                    </>
                  ) : (
                    <span>⚔️ 发起精英挑战</span>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
