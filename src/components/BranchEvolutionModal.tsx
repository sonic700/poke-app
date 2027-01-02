import { X } from 'lucide-react';
import { POKEDEX } from '../data/pokedex';
import { TYPE_META } from '../data/types';
import type { GameState, OwnedPokemon } from '../types/game';
import { PokemonSprite } from './PokemonSprite';

const STAT_SHORT = ['HP', '物攻', '物防', '特攻', '特防', '速度'] as const;

interface BranchEvolutionModalProps {
  state: GameState;
  mon: OwnedPokemon;
  onSelectEvolution: (targetSpeciesId: number) => void;
  onClose: () => void;
}

export function BranchEvolutionModal({
  state,
  mon,
  onSelectEvolution,
  onClose,
}: BranchEvolutionModalProps) {
  const curSp = POKEDEX[mon.speciesId];
  const branches = curSp?.evolvesTo ?? [];
  if (!curSp || branches.length < 2) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[380px] max-h-[84vh] rounded-2xl border border-emerald-400/45 bg-gradient-to-b from-[#131d33] to-[#0b101b] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-3.5 py-2.5 border-b border-white/10 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-black text-emerald-200 truncate">
              🌿 选择进化分支 · {curSp.name}
            </h3>
            <div className="text-[9.5px] text-slate-400">
              当前 Lv.{mon.level} · 对比各分支属性与核心种族值变化
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/8 text-slate-300 hover:text-white active:scale-95"
            aria-label="关闭"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto poke-scroll p-3 flex flex-col gap-2">
          {branches.map((evo) => {
            const targetSp = POKEDEX[evo.to];
            if (!targetSp) return null;
            const ready = mon.level >= evo.level;
            const ownedInDex = Boolean(state.pokedex[evo.to]?.caught);
            const deltas = targetSp.stats
              .map((val, idx) => ({ label: STAT_SHORT[idx], val, diff: val - curSp.stats[idx] }))
              .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
              .slice(0, 4);

            return (
              <div
                key={evo.to}
                className={`rounded-xl p-2.5 border flex flex-col gap-2 ${
                  ready
                    ? 'bg-emerald-500/10 border-emerald-400/50'
                    : 'bg-black/35 border-white/10 opacity-75'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-14 h-14 rounded-xl bg-black/45 border border-white/10 flex items-center justify-center shrink-0">
                    <PokemonSprite speciesId={evo.to} shiny={mon.shiny && !mon.useNormalVisual} size={48} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-black text-white">{targetSp.name}</span>
                      <span
                        className={`px-1.5 py-[1px] rounded text-[8.5px] font-black ${
                          ownedInDex
                            ? 'bg-sky-500/20 border border-sky-400/45 text-sky-200'
                            : 'bg-amber-400 text-slate-950'
                        }`}
                      >
                        {ownedInDex ? '✓ 图鉴已有' : 'NEW 未收录'}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-1 flex-wrap">
                      {targetSp.types.map((t) => (
                        <span
                          key={t}
                          className="px-1.5 py-[1px] rounded text-[8.5px] font-bold"
                          style={{ color: TYPE_META[t].color, backgroundColor: TYPE_META[t].bg }}
                        >
                          {TYPE_META[t].name}
                        </span>
                      ))}
                      <span className="ml-auto text-[9.5px] font-bold text-slate-300 tabular-nums">
                        需 Lv.{evo.level}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Top changing base stats */}
                <div className="grid grid-cols-4 gap-1 text-center tabular-nums">
                  {deltas.map((d) => (
                    <div
                      key={d.label}
                      className="rounded-lg bg-black/40 border border-white/8 py-1 px-1"
                    >
                      <div className="text-[8.5px] text-slate-400 font-bold">{d.label}</div>
                      <div className="text-[10px] font-black text-white leading-tight">
                        {d.val}
                        <span
                          className={`ml-0.5 text-[8.5px] ${
                            d.diff > 0
                              ? 'text-emerald-300'
                              : d.diff < 0
                                ? 'text-rose-300'
                                : 'text-slate-400'
                          }`}
                        >
                          {d.diff > 0 ? `+${d.diff}` : d.diff}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={!ready}
                  onClick={() => {
                    onSelectEvolution(evo.to);
                    onClose();
                  }}
                  className={`w-full py-1.5 rounded-xl text-[11px] font-black transition active:scale-[0.98] ${
                    ready
                      ? 'bg-gradient-to-r from-emerald-400 to-teal-300 text-slate-950 shadow'
                      : 'bg-slate-800/80 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {ready ? `✨ 进化为 ${targetSp.name}` : `等级不足（当前 Lv.${mon.level}/${evo.level}）`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
