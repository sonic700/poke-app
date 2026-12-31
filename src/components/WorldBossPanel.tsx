import { Shield, Sparkles, Swords, Trophy } from 'lucide-react';
import { useMemo } from 'react';
import { TYPE_META } from '../data/types';
import { getShinyDexBonus } from '../engine/candyFactory';
import { computePokemonStats } from '../engine/stats';
import {
  getWorldBossState,
  pickRecommendedWorldBossTeam,
  WORLD_BOSS_MAX_ATTACKS,
  WORLD_BOSS_PITY_THROWS,
} from '../engine/worldBoss';
import type { GameState, OwnedPokemon } from '../types/game';
import { PokemonSprite } from './PokemonSprite';

interface WorldBossPanelProps {
  state: GameState;
  onAttackWorldBoss?: (teamUids: string[]) => void;
  onThrowWorldBossBall?: () => void;
}

export function WorldBossPanel({
  state,
  onAttackWorldBoss,
  onThrowWorldBossBall,
}: WorldBossPanelProps) {
  const wb = getWorldBossState(state);
  const plateMeta = TYPE_META[wb.plateType] ?? TYPE_META.normal;
  const attacksLeft = Math.max(0, WORLD_BOSS_MAX_ATTACKS - wb.attacksUsedToday);
  const shieldPct =
    wb.shieldMax > 0
      ? Math.max(0, Math.min(100, (wb.shieldHp / wb.shieldMax) * 100))
      : 0;

  const eliteTier = state.elite?.highestTierCleared ?? 0;
  const shinyDexMult = getShinyDexBonus(state).statMult;

  const { recUids, recTeam, totalPower } = useMemo(() => {
    const uids = pickRecommendedWorldBossTeam(state);
    const byUid = new Map(state.collection.map((p) => [p.uid, p]));
    const team: Array<{ mon: OwnedPokemon; name: string; power: number }> = [];
    let powerSum = 0;
    for (const uid of uids) {
      const mon = byUid.get(uid);
      if (!mon) continue;
      const st = computePokemonStats(mon, eliteTier, shinyDexMult);
      team.push({ mon, name: st.name, power: st.power });
      powerSum += st.power;
    }
    return { recUids: uids, recTeam: team, totalPower: powerSum };
  }, [state, eliteTier, shinyDexMult]);

  const canAttack = !wb.shieldBroken && attacksLeft > 0 && recUids.length > 0;
  const pityProgressPct = Math.min(
    100,
    Math.round((wb.captureThrowsToday / WORLD_BOSS_PITY_THROWS) * 100)
  );

  return (
    <div className="flex flex-col gap-2.5">
      {/* Boss Showcase & Shield Card */}
      <section className="rounded-2xl p-3 border border-amber-400/55 bg-gradient-to-br from-[#1d1433] via-[#13182b] to-[#2b1a14] shadow-[0_0_24px_rgba(251,191,36,0.14)] flex flex-col gap-2.5">
        <div className="flex items-start gap-2.5">
          {/* Glowing Arceus Sprite */}
          <div
            className="relative p-1.5 rounded-2xl bg-black/50 border shrink-0 flex items-center justify-center"
            style={{
              borderColor: `${plateMeta.color}99`,
              boxShadow: `0 0 20px ${plateMeta.bg}, inset 0 0 12px ${plateMeta.bg}`,
            }}
          >
            <PokemonSprite
              speciesId={493}
              formId={'arceus_' + wb.plateType}
              size={76}
            />
            <span
              className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded-full border text-[8px] font-black whitespace-nowrap shadow"
              style={{
                color: plateMeta.color,
                backgroundColor: '#0b101b',
                borderColor: `${plateMeta.color}aa`,
              }}
            >
              {plateMeta.name}石板
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1 flex-wrap">
              <div className="text-xs font-black text-amber-100 leading-tight">
                创世神 · 阿尔宙斯
              </div>
              <span className="px-1.5 py-[1px] rounded-full bg-purple-500/22 border border-purple-400/50 text-[8.5px] font-black text-purple-200 tabular-nums shrink-0">
                破盾 {wb.totalShieldsBroken} 次
              </span>
            </div>

            <div className="mt-1 flex items-center gap-1 flex-wrap">
              <span
                className="px-1.5 py-[1px] rounded-full border text-[9px] font-black"
                style={{
                  color: plateMeta.color,
                  backgroundColor: plateMeta.bg,
                  borderColor: `${plateMeta.color}66`,
                }}
              >
                今日石板属性：{plateMeta.name}
              </span>
              <span className="text-[9px] text-slate-400 tabular-nums">
                {wb.dateKey}
              </span>
            </div>

            <div className="mt-1.5 grid grid-cols-2 gap-1 text-[9.5px] tabular-nums">
              <div className="px-2 py-1 rounded-lg bg-black/40 border border-white/8 flex items-center justify-between">
                <span className="text-slate-400">剩余次数</span>
                <span
                  className={`font-black ${
                    attacksLeft > 0 ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {attacksLeft}/{WORLD_BOSS_MAX_ATTACKS}
                </span>
              </div>
              <div className="px-2 py-1 rounded-lg bg-black/40 border border-white/8 flex items-center justify-between">
                <span className="text-slate-400">破盾状态</span>
                <span
                  className={`font-black ${
                    wb.shieldBroken ? 'text-amber-300' : 'text-sky-300'
                  }`}
                >
                  {wb.shieldBroken ? '已破盾' : '护盾中'}
                </span>
              </div>
            </div>

            <div className="mt-1 text-[9.5px] text-slate-300 tabular-nums">
              已参战 <span className="font-black text-amber-200">{wb.usedPokemonUidsToday.length}</span> 只（今日不可重复）
            </div>
          </div>
        </div>

        {/* Shield HP Bar */}
        <div className="pt-1">
          <div className="flex items-center justify-between text-[10px] font-black mb-1 tabular-nums">
            <span className="flex items-center gap-1 text-amber-200">
              <Shield className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              {wb.shieldBroken ? '创世护盾已击碎！' : '创世神护盾 HP'}
            </span>
            <span
              className={
                wb.shieldBroken ? 'text-emerald-300' : 'text-slate-200'
              }
            >
              {wb.shieldHp.toLocaleString()} / {wb.shieldMax.toLocaleString()}
              {!wb.shieldBroken && ` (${shieldPct.toFixed(1)}%)`}
            </span>
          </div>
          <div className="h-3 rounded-full bg-slate-950/90 border border-amber-400/35 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                wb.shieldBroken
                  ? 'bg-gradient-to-r from-emerald-400 via-amber-300 to-yellow-200'
                  : 'bg-gradient-to-r from-rose-500 via-amber-400 to-yellow-300'
              }`}
              style={{ width: `${wb.shieldBroken ? 100 : shieldPct}%` }}
            />
          </div>
        </div>

        {/* Shield-Break Rewards Info */}
        <div className="px-2.5 py-2 rounded-xl bg-black/38 border border-amber-400/30 flex items-start gap-1.5 text-[9.5px] text-amber-100/95 leading-snug">
          <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
          <span>
            <strong className="text-amber-200">破盾奖励：</strong>
            +3 💠至尊宝石 +500 星尘 +1 大师球 + 开放阿尔宙斯免费捕获
          </span>
        </div>
      </section>

      {/* Shield Broken Capture Section OR Recommended Attack Team */}
      {wb.shieldBroken ? (
        <section className="rounded-2xl p-3 border border-amber-300/75 bg-gradient-to-br from-amber-500/20 via-yellow-500/12 to-purple-950/45 shadow-[0_0_24px_rgba(251,191,36,0.22)] flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-black text-amber-200 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-300 animate-pulse shrink-0" />
              护盾已破！免费捕捉创世神开放
            </div>
            {!wb.caughtToday && (
              <span className="text-[9.5px] font-black text-amber-100 tabular-nums shrink-0">
                保底 {wb.captureThrowsToday}/{WORLD_BOSS_PITY_THROWS}
              </span>
            )}
          </div>

          {wb.caughtToday ? (
            <div className="w-full py-2.5 px-3 rounded-xl bg-emerald-500/20 border border-emerald-400/60 text-center text-xs font-black text-emerald-200">
              ✓ 今日已收服创世神！
            </div>
          ) : (
            <>
              <div className="h-1.5 rounded-full bg-black/50 border border-amber-300/30 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-rose-400 transition-all duration-300"
                  style={{ width: `${pityProgressPct}%` }}
                />
              </div>
              <button
                type="button"
                onClick={() => onThrowWorldBossBall?.()}
                className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-200 to-orange-400 text-slate-950 text-xs font-black shadow-[0_0_18px_rgba(251,191,36,0.45)] active:scale-[0.98] transition"
              >
                {`🔴 免费投球捕捉阿尔宙斯（${wb.captureThrowsToday}/${WORLD_BOSS_PITY_THROWS} 保底必中）`}
              </button>
              <div className="text-[9.5px] text-amber-100/80 text-center">
                每次投球完全免费且不消耗背包精灵球，满 {WORLD_BOSS_PITY_THROWS} 次必中！
              </div>
            </>
          )}
        </section>
      ) : (
        <section className="poke-card rounded-2xl p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-xs font-black text-sky-200 flex items-center gap-1">
              <Swords className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              推荐出战第 {Math.min(WORLD_BOSS_MAX_ATTACKS, wb.attacksUsedToday + 1)} 队（未参战）
            </div>
            <span className="text-[10px] font-black text-amber-300 tabular-nums shrink-0">
              总战力 {totalPower.toLocaleString()}
            </span>
          </div>

          {recTeam.length > 0 ? (
            <div className="grid grid-cols-3 gap-1.5">
              {recTeam.map(({ mon, name, power }) => (
                <div
                  key={mon.uid}
                  className="p-1.5 rounded-xl bg-black/40 border border-white/10 flex flex-col items-center text-center min-w-0"
                >
                  <PokemonSprite
                    speciesId={mon.speciesId}
                    megaId={mon.megaId}
                    formId={mon.formId}
                    shiny={Boolean(mon.shiny && !mon.useNormalVisual)}
                    size={42}
                  />
                  <div className="text-[9.5px] font-extrabold text-white truncate max-w-full leading-tight">
                    {mon.shiny ? '✨' : ''}
                    {name}
                  </div>
                  <div className="text-[8.5px] text-slate-300 tabular-nums">
                    Lv.{mon.level}
                  </div>
                  <div className="text-[8px] font-bold text-sky-300 tabular-nums">
                    战力 {power.toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-4 px-2 rounded-xl bg-black/35 border border-dashed border-white/15 text-center text-[10.5px] text-slate-400">
              今日已无未参战的可用宝可梦
            </div>
          )}

          {attacksLeft > 0 ? (
            <button
              type="button"
              disabled={!canAttack}
              onClick={() => onAttackWorldBoss?.(recUids)}
              className={`w-full py-2.5 px-3 rounded-xl text-xs font-black transition active:scale-[0.98] ${
                canAttack
                  ? 'bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 text-slate-950 shadow-[0_0_18px_rgba(251,146,60,0.45)]'
                  : 'bg-white/8 text-slate-500 border border-white/10'
              }`}
            >
              {`⚔️ 派遣第 ${wb.attacksUsedToday + 1} 队破盾（剩 ${attacksLeft} 次）`}
            </button>
          ) : (
            <div className="w-full py-2 px-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-center text-[10.5px] font-black text-rose-200">
              今日 {WORLD_BOSS_MAX_ATTACKS} 次挑战已用完，明日 00:00 重置
            </div>
          )}
        </section>
      )}

      {/* Last Battle Log */}
      {wb.lastBattleLog && (
        <section className="rounded-2xl p-2.5 bg-black/45 border border-white/10">
          <div className="text-[9.5px] font-black text-slate-400 mb-1">
            📜 最近战报
          </div>
          <div className="text-[10.5px] text-amber-100 leading-relaxed whitespace-pre-wrap break-words">
            {wb.lastBattleLog}
          </div>
        </section>
      )}
    </div>
  );
}
