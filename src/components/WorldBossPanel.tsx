import { Check, Lock, Shield, Sparkles, Swords, Trophy } from 'lucide-react';
import { useMemo } from 'react';
import { TYPE_META } from '../data/types';
import { getShinyDexBonus } from '../engine/candyFactory';
import { computePokemonStats } from '../engine/stats';
import {
  ARCEUS_ELITE_TIERS,
  estimateWorldBossTeamDamage,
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
  onChallengeArceusElite?: (tier: 1 | 2 | 3 | 4 | 5) => void;
}

export function WorldBossPanel({
  state,
  onAttackWorldBoss,
  onThrowWorldBossBall,
  onChallengeArceusElite,
}: WorldBossPanelProps) {
  const wb = getWorldBossState(state);
  const plateMeta = TYPE_META[wb.plateType] ?? TYPE_META.normal;
  const secondPlateType = wb.secondPlateType ?? wb.plateType;
  const secondPlateMeta = TYPE_META[secondPlateType] ?? TYPE_META.normal;
  const secondShieldMax = wb.secondShieldMax ?? Math.round(wb.shieldMax * 1.45);
  const secondShieldHp = wb.secondShieldHp ?? secondShieldMax;
  const secondShieldBroken = Boolean(wb.secondShieldBroken);
  const activePhase: 1 | 2 = wb.shieldBroken ? 2 : 1;
  const allShieldsBroken = wb.shieldBroken && secondShieldBroken;
  const attackingPhase2 = wb.shieldBroken && !secondShieldBroken;

  const attacksLeft = Math.max(0, WORLD_BOSS_MAX_ATTACKS - wb.attacksUsedToday);
  const shieldPct =
    wb.shieldMax > 0
      ? Math.max(0, Math.min(100, (wb.shieldHp / wb.shieldMax) * 100))
      : 0;
  const secondShieldPct =
    secondShieldMax > 0
      ? Math.max(0, Math.min(100, (secondShieldHp / secondShieldMax) * 100))
      : 0;

  const eliteTier = state.elite?.highestTierCleared ?? 0;
  const shinyDexMult = getShinyDexBonus(state).statMult;

  const { recUids, recTeam, totalPower, estTotalDamage } = useMemo(() => {
    const uids = pickRecommendedWorldBossTeam(state, Date.now(), activePhase);
    const est = estimateWorldBossTeamDamage(state, uids, Date.now(), activePhase);
    const dmgByUid = new Map(est.perMon.map((p) => [p.uid, p.damage]));
    const byUid = new Map(state.collection.map((p) => [p.uid, p]));
    const team: Array<{ mon: OwnedPokemon; name: string; power: number; estDmg: number }> = [];
    let powerSum = 0;
    for (const uid of uids) {
      const mon = byUid.get(uid);
      if (!mon) continue;
      const st = computePokemonStats(mon, eliteTier, shinyDexMult);
      team.push({ mon, name: st.name, power: st.power, estDmg: dmgByUid.get(uid) ?? 0 });
      powerSum += st.power;
    }
    return { recUids: uids, recTeam: team, totalPower: powerSum, estTotalDamage: est.totalDamage };
  }, [state, eliteTier, shinyDexMult, activePhase]);

  const canAttack = !allShieldsBroken && attacksLeft > 0 && recUids.length > 0;
  const pityProgressPct = Math.min(
    100,
    Math.round((wb.captureThrowsToday / WORLD_BOSS_PITY_THROWS) * 100)
  );
  const eliteUnlocked = wb.totalShieldsBroken >= 1 || wb.shieldBroken;
  const arceusEliteCleared = wb.arceusEliteCleared ?? 0;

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

        {/* Dual Shield HP Bars (Phase 1 & Phase 2) */}
        <div className="pt-1 flex flex-col gap-2">
          {/* Phase 1 Shield */}
          <div>
            <div className="flex items-center justify-between text-[10px] font-black mb-1 tabular-nums">
              <span className="flex items-center gap-1 text-amber-200">
                <Shield className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                {wb.shieldBroken ? '一阶段护盾 · 已击破 ✓' : `一阶段护盾 · ${plateMeta.name}石板`}
              </span>
              <span
                className={
                  wb.shieldBroken ? 'text-emerald-300' : 'text-slate-200'
                }
              >
                {wb.shieldBroken
                  ? '已破盾'
                  : `${wb.shieldHp.toLocaleString()} / ${wb.shieldMax.toLocaleString()} (${shieldPct.toFixed(1)}%)`}
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-950/90 border border-amber-400/35 overflow-hidden">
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

          {/* Phase 2 Shield (revealed when Phase 1 cleared) */}
          {wb.shieldBroken && (
            <div>
              <div className="flex items-center justify-between text-[10px] font-black mb-1 tabular-nums">
                <span className="flex items-center gap-1 text-fuchsia-200">
                  <Shield className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
                  {secondShieldBroken
                    ? '二阶段护盾 · 已击破 ✓'
                    : `Phase 2 二阶段护盾 · ${secondPlateMeta.name}石板`}
                </span>
                <span
                  className={
                    secondShieldBroken ? 'text-emerald-300' : 'text-fuchsia-200'
                  }
                >
                  {secondShieldBroken
                    ? '双盾全破！'
                    : `${secondShieldHp.toLocaleString()} / ${secondShieldMax.toLocaleString()} (${secondShieldPct.toFixed(1)}%)`}
                </span>
              </div>
              <div className="h-3 rounded-full bg-slate-950/90 border border-fuchsia-400/45 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    secondShieldBroken
                      ? 'bg-gradient-to-r from-emerald-400 via-cyan-300 to-amber-200'
                      : 'bg-gradient-to-r from-fuchsia-500 via-purple-400 to-rose-400'
                  }`}
                  style={{ width: `${secondShieldBroken ? 100 : secondShieldPct}%` }}
                />
              </div>
              {!secondShieldBroken && (
                <div className="mt-1 flex items-center gap-1.5 text-[9px] font-bold text-fuchsia-200/90">
                  <span
                    className="px-1.5 py-[0.5px] rounded-full border text-[8.5px] font-black"
                    style={{
                      color: secondPlateMeta.color,
                      backgroundColor: secondPlateMeta.bg,
                      borderColor: `${secondPlateMeta.color}66`,
                    }}
                  >
                    二阶段石板：{secondPlateMeta.name}
                  </span>
                  <span>可用剩余队伍继续攻坚二阶段，并同时投球捕获一阶段！</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Shield-Break Rewards Info */}
        <div className="px-2.5 py-2 rounded-xl bg-black/38 border border-amber-400/30 flex items-start gap-1.5 text-[9.5px] text-amber-100/95 leading-snug">
          <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
          <span>
            <strong className="text-amber-200">破盾奖励：</strong>
            +3 💠至尊宝石 +500 星尘 +1 大师球 + 开放阿尔宙斯捕获
          </span>
        </div>
      </section>

      {/* Phase 1 Broken: Capture Ball Section */}
      {wb.shieldBroken && (
        <section className="rounded-2xl p-3 border border-amber-300/75 bg-gradient-to-br from-amber-500/20 via-yellow-500/12 to-purple-950/45 shadow-[0_0_24px_rgba(251,191,36,0.22)] flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-black text-amber-200 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-300 animate-pulse shrink-0" />
              {allShieldsBroken
                ? '双盾全破！创世神捕捉已开放'
                : '一阶段已破！创世神捕捉已开放'}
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
                {`🔴 投球捕捉阿尔宙斯（${wb.captureThrowsToday}/${WORLD_BOSS_PITY_THROWS} 保底必中）`}
              </button>
              <div className="text-[9.5px] text-amber-100/80 text-center">
                不消耗大师球，满 {WORLD_BOSS_PITY_THROWS} 次投球必中！
              </div>
            </>
          )}
        </section>
      )}

      {/* Recommended Attack Team (shown during Phase 1 AND Phase 2 while shield remains) */}
      {!allShieldsBroken && (
        <section className="poke-card rounded-2xl p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-xs font-black text-sky-200 flex items-center gap-1">
              <Swords className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              {attackingPhase2
                ? `二阶段攻坚第 ${Math.min(WORLD_BOSS_MAX_ATTACKS, wb.attacksUsedToday + 1)} 队（未参战）`
                : `推荐出战第 ${Math.min(WORLD_BOSS_MAX_ATTACKS, wb.attacksUsedToday + 1)} 队（未参战）`}
            </div>
            <span className="text-[10px] font-black text-amber-300 tabular-nums shrink-0">
              预估伤害 ~{estTotalDamage.toLocaleString()} · 战力 {totalPower.toLocaleString()}
            </span>
          </div>

          {recTeam.length > 0 ? (
            <div className="grid grid-cols-3 gap-1.5">
              {recTeam.map(({ mon, name, power, estDmg }) => (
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
                  <div className="text-[8px] font-bold text-amber-300 tabular-nums">
                    ~{estDmg.toLocaleString()} 伤害
                  </div>
                  <div className="text-[7.5px] text-sky-300/80 tabular-nums">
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
                  ? attackingPhase2
                    ? 'bg-gradient-to-r from-fuchsia-400 via-purple-400 to-amber-300 text-slate-950 shadow-[0_0_18px_rgba(217,70,239,0.45)]'
                    : 'bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 text-slate-950 shadow-[0_0_18px_rgba(251,146,60,0.45)]'
                  : 'bg-white/8 text-slate-500 border border-white/10'
              }`}
            >
              {activePhase === 2
                ? `⚔️ 派遣第 ${wb.attacksUsedToday + 1} 队破二阶段盾（剩 ${attacksLeft} 次）`
                : `⚔️ 派遣第 ${wb.attacksUsedToday + 1} 队破盾（剩 ${attacksLeft} 次）`}
            </button>
          ) : (
            <div className="w-full py-2 px-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-center text-[10.5px] font-black text-rose-200">
              今日 {WORLD_BOSS_MAX_ATTACKS} 次挑战已用完，明日 00:00 重置
            </div>
          )}
        </section>
      )}

      {/* Arceus Elite Mode (E-I ~ E-V✨) */}
      <section className="rounded-2xl p-3 border border-purple-400/45 bg-gradient-to-br from-[#1d1436] via-[#121629] to-[#261626] flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-black text-amber-200 flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
            🏆 阿尔宙斯精英模式 (E-I ~ E-V✨)
          </div>
          <span className="px-1.5 py-0.5 rounded-full bg-purple-500/20 border border-purple-400/45 text-[8.5px] font-black text-purple-200 tabular-nums shrink-0">
            进度 {arceusEliteCleared}/5
          </span>
        </div>

        {!eliteUnlocked && (
          <div className="px-2.5 py-1.5 rounded-xl bg-black/40 border border-dashed border-amber-400/35 text-[9.5px] font-bold text-amber-200/90 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 shrink-0 text-amber-300" />
            击破任意 1 次世界 Boss 护盾即可解锁精英模式挑战！
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          {ARCEUS_ELITE_TIERS.map((t) => {
            const cleared = arceusEliteCleared >= t.tier;
            const unlockedTier = eliteUnlocked && arceusEliteCleared >= t.tier - 1;
            const isTier5 = Boolean(t.guaranteedShinyFirstClear);
            return (
              <div
                key={t.tier}
                className={`p-2 rounded-xl border flex items-center justify-between gap-2 ${
                  cleared
                    ? 'bg-emerald-500/12 border-emerald-400/45'
                    : isTier5
                      ? 'bg-gradient-to-r from-amber-500/16 via-fuchsia-950/30 to-amber-500/16 border-amber-300/60'
                      : unlockedTier
                        ? 'bg-purple-500/14 border-purple-400/45'
                        : 'bg-black/35 border-white/10 opacity-65'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`text-[11px] font-black tabular-nums ${
                        isTier5 ? 'text-amber-200' : cleared ? 'text-emerald-200' : 'text-white'
                      }`}
                    >
                      {t.label}
                    </span>
                    <span className="text-[9px] text-slate-300 font-bold tabular-nums">
                      Lv.{t.bossLevel}
                    </span>
                    <span className="text-[9px] text-sky-300 font-bold tabular-nums">
                      推荐战力 {t.recPower.toLocaleString()}
                    </span>
                    {cleared && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-[0.5px] rounded-full bg-emerald-500/25 text-emerald-200 text-[8px] font-black">
                        <Check className="w-2.5 h-2.5" />
                        已通
                      </span>
                    )}
                    {isTier5 && (
                      <span className="px-1.5 py-[0.5px] rounded-full bg-amber-400/25 border border-amber-300/65 text-amber-100 text-[8px] font-black">
                        ✨首通必得闪光阿尔宙斯
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[9px] text-amber-200/90 tabular-nums">
                    奖励：+{t.gemReward} 💠至尊宝石 · +{t.coinReward.toLocaleString()}金 · +{t.stardustReward}星尘
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!unlockedTier || !onChallengeArceusElite}
                  onClick={() => onChallengeArceusElite?.(t.tier)}
                  className={`px-2.5 py-1.5 rounded-xl text-[9.5px] font-black shrink-0 active:scale-95 transition ${
                    unlockedTier
                      ? isTier5
                        ? 'bg-gradient-to-r from-amber-300 via-yellow-200 to-orange-400 text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.4)]'
                        : 'bg-gradient-to-r from-purple-400 to-fuchsia-400 text-slate-950'
                      : 'bg-white/8 text-slate-500 border border-white/10'
                  }`}
                >
                  {!eliteUnlocked
                    ? '未解锁'
                    : unlockedTier
                      ? cleared
                        ? '再战'
                        : '挑战'
                      : `先通E-${t.tier - 1}`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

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
