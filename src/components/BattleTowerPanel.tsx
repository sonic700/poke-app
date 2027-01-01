import { Check, Flame, Pill, RotateCcw, ShoppingBag, Swords, Zap } from 'lucide-react';
import { useMemo } from 'react';
import { BP_SHOP_ITEMS, TOWER_MILESTONES, getCurrentWeekKey } from '../engine/battleTower';
import { computePokemonStats, getCurrentLevelCap, type ComputedPokemonStats } from '../engine/stats';
import type { GameState, OwnedPokemon } from '../types/game';
import { PokemonSprite } from './PokemonSprite';

interface BattleTowerPanelProps {
  state: GameState;
  onStartTower: () => void;
  onFightFloor: () => void;
  onClimbBatch: () => void;
  onEmergencyHeal: () => void;
  onBuyBpItem: (itemId: string) => void;
}

const computeStatsSafe: (p: OwnedPokemon, eliteTier?: number) => ComputedPokemonStats =
  computePokemonStats;

function hpBarColor(pct: number): string {
  if (pct > 50) return 'bg-emerald-400';
  if (pct > 25) return 'bg-amber-400';
  return 'bg-rose-500';
}

export function BattleTowerPanel({
  state,
  onStartTower,
  onFightFloor,
  onClimbBatch,
  onEmergencyHeal,
  onBuyBpItem,
}: BattleTowerPanelProps) {
  const bt = state.battleTower;
  const bp = bt?.bp ?? 0;
  const bestFloor = bt?.bestFloor ?? 0;
  const weekKey = bt?.weekKey ?? getCurrentWeekKey();
  const weeklyBestFloor = bt?.weekKey === weekKey ? (bt?.weeklyBestFloor ?? 0) : 0;
  const claimedSet = useMemo(() => new Set(bt?.claimedMilestones ?? []), [bt?.claimedMilestones]);
  const activeRun = bt?.activeRun ?? null;
  const eliteTier = state.elite?.highestTierCleared ?? 0;
  const eggsCount = state.daycare?.eggs?.length ?? 0;
  const levelCap = getCurrentLevelCap(state);

  const monMap = useMemo(
    () => new Map<string, OwnedPokemon>(state.collection.map((p) => [p.uid, p])),
    [state.collection]
  );

  const { aliveCount, totalCount, frontThree } = useMemo(() => {
    if (!activeRun) {
      return { aliveCount: 0, totalCount: state.collection.length, frontThree: [] };
    }
    let alive = 0;
    const front: Array<{ mon: OwnedPokemon; hp: number; maxHp: number; name: string }> = [];
    for (const uid of activeRun.rosterUids) {
      const hp = activeRun.rosterHp[uid] ?? 0;
      if (hp > 0) {
        alive += 1;
        const mon = monMap.get(uid);
        if (mon && front.length < 3) {
          const st = computeStatsSafe(mon, eliteTier);
          front.push({ mon, hp: Math.min(st.maxHp, hp), maxHp: st.maxHp, name: st.name });
        }
      }
    }
    return { aliveCount: alive, totalCount: activeRun.rosterUids.length, frontThree: front };
  }, [activeRun, eliteTier, monMap, state.collection.length]);

  const partyAllAtCap = useMemo(() => {
    const partySet = new Set(state.partyUids);
    const partyMons = state.collection.filter((p) => partySet.has(p.uid));
    const pool = partyMons.length > 0 ? partyMons : state.collection;
    if (pool.length === 0) return true;
    return Math.min(...pool.map((p) => p.level)) >= levelCap;
  }, [levelCap, state.collection, state.partyUids]);

  const lastTowerLog = useMemo(
    () => state.logs.find((l) => l.text.includes('对战塔'))?.text ?? null,
    [state.logs]
  );

  const isBossFloor = activeRun ? activeRun.floor % 10 === 0 : false;
  const alivePct = totalCount > 0 ? Math.round((aliveCount / totalCount) * 100) : 0;

  return (
    <div className="flex flex-col gap-3">
      {/* Header Card */}
      <section className="poke-card-active rounded-2xl p-3 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-black text-amber-200 flex items-center gap-1.5">
              <span>🗼</span>
              <span className="truncate">对战塔车轮战</span>
            </div>
            <div className="mt-0.5 text-[10.5px] text-slate-300 tabular-nums flex items-center gap-1.5 flex-wrap">
              <span className="text-sky-300 font-bold">历史最高 第 {bestFloor} 层</span>
              <span className="text-slate-500">·</span>
              <span>全箱无回复连战</span>
            </div>
          </div>
          <div className="px-2.5 py-1.5 rounded-xl bg-amber-400/15 border border-amber-400/45 text-right shrink-0">
            <div className="text-[9px] font-bold text-amber-200/80 leading-none">对战点数</div>
            <div className="mt-0.5 text-sm font-black text-amber-300 tabular-nums leading-none">
              🎖 {bp} BP
            </div>
          </div>
        </div>
        <div className="px-2.5 py-1 rounded-xl bg-indigo-500/15 border border-indigo-400/35 text-[9.5px] font-bold text-indigo-100 leading-snug tabular-nums">
          📅 本周固定塔层 ({weekKey}) · 本周最高 {weeklyBestFloor} 层 · 80/150/200层每周再领✨必闪蛋
        </div>
        <div
          className={`px-2.5 py-1 rounded-xl border text-[9.5px] font-black leading-snug tabular-nums ${
            (activeRun?.floor ?? 0) >= 180 || bestFloor >= 180
              ? 'bg-amber-400/20 border-amber-300/65 text-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.22)]'
              : 'bg-fuchsia-500/12 border-fuchsia-400/35 text-fuchsia-200'
          }`}
        >
          ✨ 201层+ 异色强敌出没（全属性 +15%：201+ 1只 / 211+ 2只 / 221+ 3只）
        </div>
      </section>

      {/* Active Run Card / Start Card */}
      {!activeRun ? (
        <section className="poke-card rounded-2xl p-3.5 flex flex-col gap-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-black text-white flex items-center gap-1.5">
                <Swords className="w-3.5 h-3.5 text-amber-400" />
                准备开启新一轮冲塔
              </div>
              <div className="mt-1 text-[10.5px] text-slate-300 leading-relaxed">
                将按战力降序编组全箱 <span className="text-amber-300 font-bold tabular-nums">{state.collection.length}</span> 只宝可梦车轮迎战。
                每层结束<span className="text-rose-300 font-bold">不自动回血</span>，每 10 层遭遇神兽 / Mega Boss！
              </div>
            </div>
          </div>

          {lastTowerLog && (
            <div className="rounded-xl bg-black/40 border border-white/10 px-2.5 py-1.5 text-[10px] text-slate-300">
              {lastTowerLog}
            </div>
          )}

          <button
            type="button"
            disabled={state.collection.length === 0}
            onClick={onStartTower}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500/90 to-orange-500/90 hover:from-amber-400 hover:to-orange-400 disabled:opacity-40 text-xs font-black text-slate-950 flex items-center justify-center gap-1.5 shadow-lg shadow-amber-900/30 active:scale-[0.98] transition"
          >
            <Swords className="w-4 h-4" />
            开始冲塔（第 1 层）
          </button>
        </section>
      ) : (
        <section className="poke-card rounded-2xl p-3 flex flex-col gap-2.5">
          {/* Floor & Roster Count */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-base font-black text-white tabular-nums">
                第 {activeRun.floor} 层
              </span>
              {isBossFloor && (
                <span className="px-1.5 py-0.5 rounded-md bg-rose-500/25 border border-rose-400/60 text-[9px] font-black text-rose-200 flex items-center gap-0.5">
                  <Flame className="w-2.5 h-2.5" />
                  BOSS
                </span>
              )}
            </div>
            <div
              className={`text-[10.5px] font-black tabular-nums ${
                alivePct > 50
                  ? 'text-emerald-300'
                  : alivePct > 25
                    ? 'text-amber-300'
                    : 'text-rose-300'
              }`}
            >
              存活 {aliveCount} / 总数 {totalCount}
            </div>
          </div>

          {/* Front 3 Surviving Mini Cards */}
          <div className="grid grid-cols-3 gap-1.5">
            {frontThree.length > 0 ? (
              frontThree.map((entry, idx) => {
                const pct = Math.max(0, Math.min(100, Math.round((entry.hp / entry.maxHp) * 100)));
                return (
                  <div
                    key={entry.mon.uid}
                    className={`rounded-xl p-1.5 flex flex-col items-center min-w-0 border ${
                      idx === 0
                        ? 'bg-amber-950/35 border-amber-400/45'
                        : 'bg-black/35 border-white/10'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between text-[8.5px] leading-none mb-0.5">
                      <span
                        className={`font-black ${idx === 0 ? 'text-amber-300' : 'text-slate-400'}`}
                      >
                        {idx === 0 ? '先锋' : `第${idx + 1}位`}
                      </span>
                      <span className="text-slate-400 tabular-nums">Lv.{entry.mon.level}</span>
                    </div>
                    <PokemonSprite
                      speciesId={entry.mon.speciesId}
                      megaId={entry.mon.megaId}
                      formId={entry.mon.formId}
                      shiny={Boolean(entry.mon.shiny && !entry.mon.useNormalVisual)}
                      size={40}
                    />
                    <div className="w-full text-center text-[9.5px] font-bold text-slate-100 truncate mt-0.5">
                      {entry.name}
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden mt-1">
                      <div
                        className={`h-full transition-all duration-300 ${hpBarColor(pct)}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-0.5 text-[8.5px] text-slate-300 tabular-nums leading-none">
                      {entry.hp}/{entry.maxHp}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="col-span-3 rounded-xl bg-black/35 border border-white/10 py-3 text-center text-[10.5px] text-slate-400">
                当前队伍已全部倒下，请重开冲塔
              </div>
            )}
          </div>

          {/* Last Log Status Line */}
          <div className="rounded-xl bg-black/45 border border-white/10 px-2.5 py-1.5 text-[10px] text-slate-200 leading-snug min-h-[28px] flex items-center">
            {activeRun.lastLog || '整备就绪，随时发起挑战！'}
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={aliveCount === 0}
              onClick={onFightFloor}
              className="py-2 px-2 rounded-xl bg-gradient-to-r from-amber-500/90 to-orange-500/90 disabled:opacity-40 text-[11px] font-black text-slate-950 flex items-center justify-center gap-1 active:scale-95 transition"
            >
              <Swords className="w-3.5 h-3.5" />
              挑战第 {activeRun.floor} 层
            </button>
            <button
              type="button"
              disabled={aliveCount === 0}
              onClick={onClimbBatch}
              className="py-2 px-2 rounded-xl bg-gradient-to-r from-sky-500/35 to-indigo-500/35 border border-sky-400/50 disabled:opacity-40 text-[11px] font-black text-sky-100 flex items-center justify-center gap-1 active:scale-95 transition"
            >
              <Zap className="w-3.5 h-3.5 text-sky-300" />
              连爬 10 层
            </button>
            <button
              type="button"
              disabled={activeRun.emergencyHealUsed || aliveCount === 0}
              onClick={onEmergencyHeal}
              className="py-1.5 px-2 rounded-xl bg-emerald-500/20 border border-emerald-400/45 disabled:opacity-40 text-[10.5px] font-black text-emerald-200 flex items-center justify-center gap-1 active:scale-95 transition"
            >
              <Pill className="w-3.5 h-3.5" />
              {activeRun.emergencyHealUsed ? '急救已使用' : '急救恢复50%'}
            </button>
            <button
              type="button"
              onClick={onStartTower}
              className="py-1.5 px-2 rounded-xl bg-slate-800/90 border border-white/15 text-[10.5px] font-black text-slate-200 flex items-center justify-center gap-1 active:scale-95 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              重开冲塔
            </button>
          </div>
        </section>
      )}

      {/* Milestone Horizontal Chip Strip */}
      <section className="poke-card rounded-2xl p-2.5">
        <div className="flex items-center justify-between mb-1.5">
          <div className="text-[11px] font-black text-slate-100">🏆 层数里程碑奖励</div>
          <div className="text-[9.5px] text-slate-400 tabular-nums">
            已达成 {TOWER_MILESTONES.filter((m) => claimedSet.has(m.floor)).length}/
            {TOWER_MILESTONES.length}
          </div>
        </div>
        <div className="flex gap-1.5 overflow-x-auto poke-scroll pb-1">
          {TOWER_MILESTONES.map((ms) => {
            const claimed = claimedSet.has(ms.floor);
            const hasShiny = Boolean(ms.shinyEgg);
            return (
              <div
                key={ms.floor}
                className={`shrink-0 w-[92px] rounded-xl p-1.5 border flex flex-col gap-0.5 ${
                  claimed
                    ? 'bg-emerald-950/45 border-emerald-400/45'
                    : hasShiny
                      ? 'bg-fuchsia-950/35 border-fuchsia-400/40'
                      : 'bg-black/35 border-white/12'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-[11px] font-black tabular-nums ${
                      claimed
                        ? 'text-emerald-300'
                        : hasShiny
                          ? 'text-fuchsia-200'
                          : 'text-amber-200'
                    }`}
                  >
                    {ms.floor}
                    {hasShiny ? '✨' : 'F'}
                  </span>
                  {claimed ? (
                    <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-emerald-400/25 text-emerald-300">
                      <Check className="w-2.5 h-2.5" />
                    </span>
                  ) : (
                    <span className="text-[8.5px] text-slate-400">未达</span>
                  )}
                </div>
                <div className="text-[8.5px] text-slate-300 leading-tight tabular-nums">
                  {ms.label}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* BP Shop */}
      <section className="poke-card rounded-2xl p-2.5">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="text-[11.5px] font-black text-amber-200 flex items-center gap-1">
            <ShoppingBag className="w-3.5 h-3.5 text-amber-300" />
            BP 兑换商店
          </div>
          <div className="text-[9.5px] text-slate-400 tabular-nums flex items-center gap-2">
            <span>上限 Lv.{levelCap}</span>
            <span>孵蛋箱 {eggsCount}/6</span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {BP_SHOP_ITEMS.map((item) => {
            const eggFull = item.id === 'shiny_egg' && eggsCount >= 6;
            const atCap = item.id === 'rare_candy' && partyAllAtCap;
            const cantAfford = bp < item.cost;
            const disabled = cantAfford || eggFull || atCap;

            let btnLabel = `🎖 ${item.cost} BP`;
            if (eggFull) btnLabel = '孵蛋箱已满';
            else if (atCap) btnLabel = '已达等级上限';

            return (
              <div
                key={item.id}
                className="rounded-xl bg-black/35 border border-white/10 p-2 flex flex-col justify-between gap-1.5 min-w-0"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-black text-white flex items-center gap-1 truncate">
                    <span>{item.icon}</span>
                    <span className="truncate">{item.name}</span>
                  </div>
                  <div className="mt-0.5 text-[9px] text-slate-400 leading-snug line-clamp-2">
                    {item.desc}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onBuyBpItem(item.id)}
                  className="w-full py-1.5 rounded-lg bg-amber-400/20 border border-amber-400/50 disabled:bg-slate-800/70 disabled:border-white/10 disabled:text-slate-500 text-[10px] font-black text-amber-200 tabular-nums active:scale-95 transition"
                >
                  {btnLabel}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
