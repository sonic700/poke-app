import { Sparkles, X, Zap } from 'lucide-react';
import { useMemo, useState } from 'react';
import { POKEDEX } from '../data/pokedex';
import {
  executeMaxCandyFeed,
  planMaxCandyFeed,
} from '../engine/candyFactory';
import { getCurrentLevelCap } from '../engine/stats';
import type { GameState, OwnedPokemon } from '../types/game';
import { ItemIcon } from './AssetIcons';
import { PokemonSprite } from './PokemonSprite';

interface MaxCandyFeedModalProps {
  state: GameState;
  mon: OwnedPokemon;
  onConfirm: (nextState: GameState) => void;
  onClose: () => void;
}

export function MaxCandyFeedModal({
  state,
  mon,
  onConfirm,
  onClose,
}: MaxCandyFeedModalProps) {
  const cap = Math.min(100, getCurrentLevelCap(state));
  const [targetLv, setTargetLv] = useState<number>(cap);
  const [strategy, setStrategy] = useState<'small_first' | 'big_first'>('big_first');
  const [allowRare, setAllowRare] = useState<boolean>(false);

  const clampedTarget = Math.max(mon.level, Math.min(cap, targetLv));
  const plan = useMemo(
    () => planMaxCandyFeed(state, mon.uid, clampedTarget, strategy, allowRare),
    [state, mon.uid, clampedTarget, strategy, allowRare]
  );

  const name = POKEDEX[mon.speciesId]?.name ?? `#${mon.speciesId}`;
  const cf = state.candyFactory;

  const breakdown = [
    { key: 'big', label: 'BIG 糖', itemKey: 'exp-candy-big', used: plan.counts.big, stock: cf.expCandiesBig ?? 0 },
    { key: 'xl', label: 'XL 糖', itemKey: 'exp-candy-xl', used: plan.counts.xl, stock: cf.expCandiesXL ?? 0 },
    { key: 'm', label: 'M 糖', itemKey: 'exp-candy-m', used: plan.counts.m, stock: cf.expCandiesM ?? 0 },
    { key: 'legacy', label: '经验糖', itemKey: 'exp-candy-m', used: plan.counts.legacy, stock: cf.expCandies },
    { key: 's', label: 'S 糖', itemKey: 'exp-candy-s', used: plan.counts.s, stock: cf.expCandiesS ?? 0 },
    { key: 'rare', label: '神奇糖', itemKey: 'rare-candy', used: plan.counts.rare, stock: cf.rareCandies },
  ];

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end justify-center bg-black/75 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="一键批量喂糖"
    >
      <div
        className="w-full max-w-[412px] max-h-[82dvh] rounded-t-3xl xiaomi-sheet animate-sheet-up flex flex-col overflow-hidden"
        style={{ paddingBottom: 'max(var(--safe-bottom), 14px)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-white/20" />
        </div>

        <div className="shrink-0 px-4 pb-2.5 border-b border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-black/45 border border-white/10 flex items-center justify-center shrink-0">
              <PokemonSprite
                speciesId={mon.speciesId}
                megaId={mon.megaId}
                formId={mon.formId}
                shiny={Boolean(mon.shiny && !mon.useNormalVisual)}
                size={38}
              />
            </div>
            <div className="min-w-0">
              <h3 className="text-[13.5px] font-black text-amber-100 truncate">
                ⚡ 一键喂糖 · {mon.shiny ? '✨' : ''}{name}
              </h3>
              <div className="text-[10.5px] text-slate-400 tabular-nums">
                当前 Lv.{mon.level} · 上限 Lv.{cap} · 阶 {mon.gemRank ?? 0}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="w-8 h-8 rounded-full bg-white/8 flex items-center justify-center text-slate-300 active:scale-95 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto poke-scroll p-3.5 flex flex-col gap-3">
          {/* Target Level */}
          <section className="rounded-2xl p-3 bg-black/35 border border-white/10 flex flex-col gap-2">
            <div className="flex items-center justify-between text-[11px] tabular-nums">
              <span className="font-bold text-slate-200">目标等级：Lv.{clampedTarget}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setTargetLv(Math.min(cap, mon.level + 10))}
                  className="px-2 py-1 rounded-lg bg-white/8 border border-white/12 text-[9.5px] font-black text-slate-200 active:scale-95"
                >
                  +10
                </button>
                <button
                  type="button"
                  onClick={() => setTargetLv(cap)}
                  className="px-2 py-1 rounded-lg bg-amber-400/20 border border-amber-300/55 text-[9.5px] font-black text-amber-100 active:scale-95"
                >
                  上限 {cap}
                </button>
              </div>
            </div>
            <input
              type="range"
              min={mon.level}
              max={Math.max(mon.level, cap)}
              value={clampedTarget}
              onChange={(e) => setTargetLv(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </section>

          {/* Strategy & Rare Candy */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setStrategy('big_first')}
              className={`py-2 rounded-xl border text-[11px] font-black transition active:scale-95 ${
                strategy === 'big_first'
                  ? 'bg-sky-500/25 border-sky-400/60 text-sky-100'
                  : 'bg-black/35 border-white/10 text-slate-400'
              }`}
            >
              大糖优先
            </button>
            <button
              type="button"
              onClick={() => setStrategy('small_first')}
              className={`py-2 rounded-xl border text-[11px] font-black transition active:scale-95 ${
                strategy === 'small_first'
                  ? 'bg-sky-500/25 border-sky-400/60 text-sky-100'
                  : 'bg-black/35 border-white/10 text-slate-400'
              }`}
            >
              小糖优先
            </button>
          </div>

          <button
            type="button"
            onClick={() => setAllowRare((v) => !v)}
            className={`w-full py-2 px-3 rounded-xl border text-[11px] font-black flex items-center justify-between transition active:scale-[0.99] ${
              allowRare
                ? 'bg-fuchsia-500/22 border-fuchsia-400/55 text-fuchsia-100'
                : 'bg-black/35 border-white/10 text-slate-300'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              不足时混用神奇糖果（存 {cf.rareCandies}）
            </span>
            <span>{allowRare ? '已开启' : '已关闭'}</span>
          </button>

          {/* Candy Consumption Breakdown */}
          <section className="rounded-2xl p-2.5 bg-slate-900/75 border border-white/10 flex flex-col gap-2">
            <div className="flex items-center justify-between text-[10.5px] tabular-nums">
              <span className="font-bold text-slate-300">预计升级</span>
              <span className="font-black text-emerald-300">
                Lv.{plan.fromLv} → Lv.{plan.toLv}
                {!plan.canReachTarget && plan.totalCandiesUsed > 0 && (
                  <span className="ml-1 text-[9.5px] text-amber-300">（库存可升至此）</span>
                )}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {breakdown.map((it) => (
                <div
                  key={it.key}
                  className={`rounded-xl p-1.5 border flex items-center gap-1.5 tabular-nums ${
                    it.used > 0
                      ? 'bg-amber-400/14 border-amber-300/50'
                      : 'bg-black/35 border-white/6 opacity-60'
                  }`}
                >
                  <ItemIcon itemKey={it.itemKey} fallback="🍬" size={18} />
                  <div className="min-w-0">
                    <div className="text-[8.5px] text-slate-400 truncate">{it.label}</div>
                    <div className="text-[10px] font-black text-white leading-tight">
                      {it.used > 0 ? `-${it.used}` : `存${it.stock}`}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <button
            type="button"
            disabled={plan.totalCandiesUsed <= 0}
            onClick={() => {
              const next = executeMaxCandyFeed(state, mon.uid, clampedTarget, strategy, allowRare);
              onConfirm(next);
              onClose();
            }}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 disabled:opacity-40 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 active:scale-[0.98]"
          >
            <Zap className="w-4 h-4" />
            {plan.totalCandiesUsed > 0
              ? `确认一键喂糖（共 ${plan.totalCandiesUsed} 颗）`
              : mon.level >= cap
                ? '已达当前等级上限'
                : '暂无可用糖果'}
          </button>
        </div>
      </div>
    </div>
  );
}
