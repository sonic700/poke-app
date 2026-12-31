import { ChevronDown, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { POKEDEX } from '../data/pokedex';
import { TYPE_META } from '../data/types';
import { playCatchSuccessSfx, playShinySparkleSfx } from '../engine/soundFx';
import {
  FOSSIL_DEFS,
  FOSSIL_MAP,
  UNDERGROUND_FREE_ADVANCE_TILES,
  UNDERGROUND_GRID_SIZE,
  UNDERGROUND_MAX_ENERGY,
  UNDERGROUND_REGEN_MS,
  getDigPatternIndices,
} from '../engine/underground';
import type { GameState, UndergroundTile } from '../types/game';
import { PokemonSprite } from './PokemonSprite';

export interface UndergroundPanelProps {
  state: GameState;
  onDigTile: (index: number, tool: 'pickaxe' | 'hammer') => void;
  onNextLayer: () => void;
  onReviveFossil: (
    fossilId: string
  ) => { speciesId: number; shiny: boolean; wasNewDex: boolean; wasFusion: boolean } | null;
}

interface ReviveBannerState {
  fossilId: string;
  speciesId: number;
  shiny: boolean;
  wasNewDex: boolean;
  wasFusion: boolean;
}

const PLACEHOLDER_GRID: UndergroundTile[] = Array.from(
  { length: UNDERGROUND_GRID_SIZE },
  () => ({ revealed: false, reward: 'empty' })
);

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return min > 0 ? `${min}:${sec.toString().padStart(2, '0')}` : `${sec}s`;
}

function getTileVisual(tile: UndergroundTile): {
  icon: string;
  label: string;
  className: string;
} {
  switch (tile.reward) {
    case 'fossil': {
      const def = tile.fossilId ? FOSSIL_MAP[tile.fossilId] : undefined;
      return {
        icon: def?.icon ?? '🦴',
        label: def ? def.name.slice(0, 2) : '化石',
        className:
          'border-amber-400/75 bg-gradient-to-br from-amber-500/30 via-orange-950/75 to-amber-900/50 text-amber-100 shadow-[inset_0_0_14px_rgba(251,191,36,0.35)]',
      };
    }
    case 'gem':
      return {
        icon: '💎',
        label: '宝石',
        className:
          'border-cyan-300/80 bg-gradient-to-br from-cyan-500/35 via-fuchsia-900/50 to-sky-950/80 text-cyan-100 shadow-[inset_0_0_14px_rgba(34,211,238,0.4)]',
      };
    case 'item':
      return {
        icon: '🎒',
        label: '道具',
        className:
          'border-violet-400/70 bg-gradient-to-br from-violet-500/30 via-indigo-950/70 to-slate-900/85 text-violet-100 shadow-[inset_0_0_12px_rgba(167,139,250,0.3)]',
      };
    case 'candy':
      return {
        icon: '🍬',
        label: '糖果',
        className:
          'border-pink-400/70 bg-gradient-to-br from-pink-500/28 via-rose-950/70 to-slate-900/85 text-pink-100 shadow-[inset_0_0_12px_rgba(244,114,182,0.3)]',
      };
    case 'stardust':
      return {
        icon: '✨',
        label: '星尘',
        className:
          'border-sky-400/60 bg-gradient-to-br from-sky-500/25 via-slate-900/80 to-blue-950/80 text-sky-100',
      };
    case 'coins':
      return {
        icon: '🪙',
        label: '金币',
        className:
          'border-yellow-400/55 bg-gradient-to-br from-yellow-500/22 via-amber-950/65 to-stone-950/85 text-yellow-100',
      };
    case 'empty':
    default:
      return {
        icon: '·',
        label: '碎石',
        className:
          'border-stone-700/45 bg-gradient-to-br from-stone-950/90 to-[#120d0a] text-stone-500',
      };
  }
}

export function UndergroundPanel({
  state,
  onDigTile,
  onNextLayer,
  onReviveFossil,
}: UndergroundPanelProps) {
  const [tool, setTool] = useState<'pickaxe' | 'hammer'>('pickaxe');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [pulsingIndices, setPulsingIndices] = useState<number[]>([]);
  const [reviveBanner, setReviveBanner] = useState<ReviveBannerState | null>(null);
  const pulseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
    };
  }, []);

  const ug = state.underground;
  const energy = Math.max(0, Math.min(UNDERGROUND_MAX_ENERGY, ug?.energy ?? UNDERGROUND_MAX_ENERGY));
  const cooldownMs = Math.max(0, Math.min(UNDERGROUND_REGEN_MS, ug?.energyCooldownMs ?? UNDERGROUND_REGEN_MS));
  const layer = Math.max(1, ug?.layer ?? 1);
  const grid =
    ug && Array.isArray(ug.grid) && ug.grid.length === UNDERGROUND_GRID_SIZE
      ? ug.grid
      : PLACEHOLDER_GRID;
  const fossils = ug?.fossils ?? {};
  const totalDigs = ug?.totalDigs ?? 0;
  const totalRevived = ug?.totalRevived ?? 0;

  const toolCost = tool === 'hammer' ? 2 : 1;
  const revealedCount = grid.filter((t) => t.revealed).length;
  const freeAdvance = revealedCount >= UNDERGROUND_FREE_ADVANCE_TILES;
  const advanceCost = freeAdvance ? 0 : 1;
  const canAdvance = energy >= advanceCost;
  const energyRatio = (energy / UNDERGROUND_MAX_ENERGY) * 100;

  const hasLiveGrid = Boolean(ug && Array.isArray(ug.grid) && ug.grid.length === UNDERGROUND_GRID_SIZE);
  const unrevealedFossils = hasLiveGrid
    ? grid.filter((t) => !t.revealed && t.reward === 'fossil').length
    : null;
  const unrevealedGems = hasLiveGrid
    ? grid.filter((t) => !t.revealed && t.reward === 'gem').length
    : 0;
  const unrevealedItems = hasLiveGrid
    ? grid.filter((t) => !t.revealed && t.reward === 'item').length
    : null;
  const unrevealedCandies = hasLiveGrid
    ? grid.filter((t) => !t.revealed && t.reward === 'candy').length
    : null;

  const previewSet = new Set(
    hoveredIdx !== null ? getDigPatternIndices(hoveredIdx, tool) : []
  );
  const pulsingSet = new Set(pulsingIndices);

  const totalFossilStock = FOSSIL_DEFS.reduce(
    (sum, def) => sum + Math.max(0, fossils[def.id] ?? 0),
    0
  );

  const latestMineLog = state.logs.find(
    (l) => l.text.startsWith('⛏️') || l.text.startsWith('🧬')
  );

  const handleTileClick = (index: number) => {
    if (energy < toolCost) return;
    const targets = getDigPatternIndices(index, tool);
    const unrevealedTargets = targets.filter((i) => !grid[i]?.revealed);
    if (unrevealedTargets.length === 0) return;

    setPulsingIndices(unrevealedTargets);
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
    }
    pulseTimerRef.current = window.setTimeout(() => {
      setPulsingIndices([]);
    }, 340);

    onDigTile(index, tool);
  };

  const handleRevive = (fossilId: string) => {
    const res = onReviveFossil(fossilId);
    if (!res) return;
    setReviveBanner({
      fossilId,
      speciesId: res.speciesId,
      shiny: res.shiny,
      wasNewDex: res.wasNewDex,
      wasFusion: res.wasFusion,
    });
    if (res.shiny) {
      playShinySparkleSfx(state.soundEnabled);
    } else {
      playCatchSuccessSfx(res.wasNewDex, state.soundEnabled);
    }
  };

  const bannerSpecies = reviveBanner ? POKEDEX[reviveBanner.speciesId] : undefined;

  return (
    <div className="flex flex-col gap-2.5">
      {/* Header Status Card */}
      <section
        className="rounded-2xl p-3 border border-amber-500/35"
        style={{
          background:
            'linear-gradient(135deg, rgba(120,53,15,0.45) 0%, rgba(28,25,23,0.95) 55%, rgba(15,20,32,0.96) 100%)',
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-black text-amber-100 flex items-center gap-1.5">
              <span>⛏️ 地下大洞窟 · 第 {layer} 层</span>
            </div>
            <div className="mt-1 text-[10px] text-amber-200/80 tabular-nums">
              累计挖掘 <span className="font-black text-white">{totalDigs}</span> 次 · 已复活化石{' '}
              <span className="font-black text-white">{totalRevived}</span> 只
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/45 text-xs font-black text-amber-200 tabular-nums">
              <span>
                ⚡ {energy}/{UNDERGROUND_MAX_ENERGY}
              </span>
            </div>
            <div className="mt-1 text-[9.5px] font-bold text-stone-300 tabular-nums">
              {energy < UNDERGROUND_MAX_ENERGY
                ? `${formatCountdown(cooldownMs)} 后 +1⚡`
                : '体力已回满'}
            </div>
          </div>
        </div>

        {/* Energy Gauge */}
        <div className="mt-2 h-1.5 rounded-full bg-black/60 overflow-hidden border border-amber-400/20">
          <div
            className="h-full transition-all duration-300 bg-gradient-to-r from-amber-500 via-yellow-400 to-lime-300"
            style={{ width: `${energyRatio}%` }}
          />
        </div>
      </section>

      {/* Tool Toggle & Advance Layer Row */}
      <section className="poke-card rounded-2xl p-2 flex flex-col gap-2">
        <div className="flex items-center gap-1.5">
          <div className="grid grid-cols-2 gap-1 flex-1 p-0.5 rounded-xl bg-black/45 border border-white/10">
            <button
              type="button"
              onClick={() => setTool('pickaxe')}
              className={`py-2 px-1.5 rounded-lg text-[10.5px] font-black flex items-center justify-center transition active:scale-95 ${
                tool === 'pickaxe'
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <span className="truncate">⛏️ 镐子 1⚡单格</span>
            </button>
            <button
              type="button"
              onClick={() => setTool('hammer')}
              className={`py-2 px-1.5 rounded-lg text-[10.5px] font-black flex items-center justify-center transition active:scale-95 ${
                tool === 'hammer'
                  ? 'bg-gradient-to-r from-orange-500 to-rose-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <span className="truncate">🔨 大锤 2⚡十字5格</span>
            </button>
          </div>

          <button
            type="button"
            disabled={!canAdvance}
            onClick={onNextLayer}
            className={`shrink-0 px-2.5 py-2 rounded-xl font-black text-[10.5px] flex flex-col items-center justify-center leading-tight transition active:scale-95 disabled:opacity-40 ${
              freeAdvance
                ? 'bg-gradient-to-r from-emerald-500 to-lime-400 text-slate-950 shadow-[0_0_14px_rgba(52,211,153,0.28)]'
                : 'bg-amber-500/20 border border-amber-400/50 text-amber-200'
            }`}
          >
            <span className="flex items-center gap-0.5">
              <ChevronDown className="w-3 h-3" />
              <span>下潜下一层</span>
            </span>
            <span className="text-[9px] font-bold opacity-90">
              {freeAdvance ? '免费' : '1⚡'}
            </span>
          </button>
        </div>

        {/* Layer Progress & Hidden Treasure Radar */}
        <div className="flex items-center justify-between gap-2 px-1 text-[9.5px]">
          <span className="text-stone-300 tabular-nums truncate">
            {freeAdvance
              ? `✨ 已凿开 ${revealedCount}/${UNDERGROUND_GRID_SIZE} · 可免费下潜`
              : `已凿开 ${revealedCount}/${UNDERGROUND_GRID_SIZE} · 再挖 ${
                  UNDERGROUND_FREE_ADVANCE_TILES - revealedCount
                } 格免费下潜`}
          </span>
          {hasLiveGrid && (
            <div className="flex items-center gap-1.5 shrink-0 text-[9px] font-bold text-amber-200 tabular-nums">
              <span>🦴{unrevealedFossils}</span>
              <span>🎒{unrevealedItems}</span>
              <span>🍬{unrevealedCandies}</span>
              {unrevealedGems > 0 && <span className="text-cyan-200">💎{unrevealedGems}</span>}
            </div>
          )}
        </div>
      </section>

      {/* 5×4 Interactive Rocky Tile Grid */}
      <section
        className="rounded-2xl p-2 border border-amber-700/40 shadow-inner"
        style={{
          background:
            'linear-gradient(180deg, #1b140f 0%, #140f0b 55%, #1c1510 100%)',
        }}
        onMouseLeave={() => setHoveredIdx(null)}
      >
        <div className="grid grid-cols-5 gap-1.5">
          {grid.map((tile, idx) => {
            const isPulsing = pulsingSet.has(idx);
            const isInPreview = previewSet.has(idx);

            if (tile.revealed) {
              const vis = getTileVisual(tile);
              return (
                <button
                  key={idx}
                  type="button"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onClick={() => handleTileClick(idx)}
                  aria-label={`第${idx + 1}格已挖开：${vis.label}`}
                  className={`aspect-square rounded-xl border flex flex-col items-center justify-center transition-all duration-200 ${
                    vis.className
                  } ${
                    isPulsing ? 'scale-105 ring-2 ring-amber-300/80' : ''
                  } ${
                    isInPreview && tool === 'hammer' && energy >= toolCost
                      ? 'ring-1 ring-amber-400/40'
                      : ''
                  }`}
                >
                  <span
                    className={`leading-none ${
                      tile.reward === 'empty' ? 'text-lg font-black opacity-45' : 'text-[22px]'
                    }`}
                  >
                    {vis.icon}
                  </span>
                  <span
                    className={`mt-0.5 text-[8.5px] font-black leading-none ${
                      tile.reward === 'empty' ? 'opacity-50' : ''
                    }`}
                  >
                    {vis.label}
                  </span>
                </button>
              );
            }

            const disabled = energy < toolCost;
            return (
              <button
                key={idx}
                type="button"
                disabled={disabled}
                onMouseEnter={() => setHoveredIdx(idx)}
                onClick={() => handleTileClick(idx)}
                aria-label={`挖掘第${idx + 1}格岩层`}
                className={`relative aspect-square rounded-xl overflow-hidden border transition-all duration-150 flex items-center justify-center active:scale-90 disabled:opacity-55 ${
                  isInPreview && !disabled
                    ? 'border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.45)] brightness-125'
                    : 'border-stone-500/50 shadow-[inset_0_2px_0_rgba(255,255,255,0.14),inset_0_-3px_0_rgba(0,0,0,0.45)]'
                } ${isPulsing ? 'scale-90 brightness-150' : ''}`}
                style={{
                  background:
                    (idx * 7 + layer) % 3 === 0
                      ? 'linear-gradient(145deg, #59493d 0%, #3d3027 52%, #291f18 100%)'
                      : (idx * 5 + layer) % 2 === 0
                        ? 'linear-gradient(145deg, #51443a 0%, #352a23 55%, #241b15 100%)'
                        : 'linear-gradient(145deg, #4c3e33 0%, #382c23 48%, #261d17 100%)',
                }}
              >
                {/* Tactile rock chisel lines */}
                <svg
                  viewBox="0 0 40 40"
                  className="w-full h-full opacity-28 pointer-events-none"
                  aria-hidden="true"
                >
                  <path
                    d={
                      idx % 3 === 0
                        ? 'M7 11 L16 15 L23 12 M18 27 L27 25 L32 30'
                        : idx % 3 === 1
                          ? 'M9 28 L17 22 L22 26 M21 9 L30 14'
                          : 'M10 14 L18 19 L14 28 M24 22 L32 18'
                    }
                    stroke="#d6c5b3"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <circle cx={idx % 2 === 0 ? 29 : 11} cy={idx % 2 === 0 ? 11 : 29} r="1.4" fill="#a89078" />
                  <circle cx={idx % 2 === 0 ? 12 : 28} cy={idx % 2 === 0 ? 29 : 27} r="1" fill="#f5deb3" />
                </svg>
                {isInPreview && !disabled && (
                  <span className="pointer-events-none absolute inset-0 bg-amber-300/14" />
                )}
              </button>
            );
          })}
        </div>

        {/* Latest Dig Log Strip */}
        <div className="mt-2 px-2.5 py-1.5 rounded-xl bg-black/45 border border-white/8 text-[10px] font-bold text-amber-100/90 leading-snug truncate">
          {latestMineLog
            ? latestMineLog.text
            : '💡 点击岩层开始挖掘！挖开 ≥8 格即可免费下潜下一层（深层化石更多且可出💎宝石）。'}
        </div>
      </section>

      {/* Fossil Revival Reveal Banner */}
      {reviveBanner && (
        <section
          className={`rounded-2xl p-2.5 border flex items-center gap-2.5 relative ${
            reviveBanner.shiny
              ? 'border-amber-400/80 bg-gradient-to-r from-amber-500/25 via-yellow-900/45 to-slate-900/95 shadow-[0_0_24px_rgba(250,204,21,0.3)]'
              : reviveBanner.wasNewDex
                ? 'border-emerald-400/65 bg-gradient-to-r from-emerald-500/22 via-slate-900/92 to-slate-900/95'
                : 'border-indigo-400/60 bg-gradient-to-r from-indigo-500/22 via-slate-900/92 to-slate-900/95'
          }`}
        >
          <div className="shrink-0 relative">
            <PokemonSprite
              speciesId={reviveBanner.speciesId}
              shiny={reviveBanner.shiny}
              size={60}
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-black text-white">
                {reviveBanner.shiny ? '✨ ' : '🧬 '}
                复活成功：{bannerSpecies?.name ?? `#${reviveBanner.speciesId}`}
              </span>
              {reviveBanner.shiny && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[8.5px] font-black">
                  闪光!
                </span>
              )}
              {reviveBanner.wasNewDex && (
                <span className="px-1.5 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[8.5px] font-black">
                  NEW 图鉴
                </span>
              )}
              {reviveBanner.wasFusion && (
                <span className="px-1.5 py-0.5 rounded-full bg-indigo-400/30 border border-indigo-300/50 text-indigo-100 text-[8.5px] font-black">
                  ★ 融合升星 +20星尘
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center gap-1 flex-wrap">
              {(bannerSpecies?.types ?? []).map((t) => (
                <span
                  key={t}
                  className="px-1.5 py-0.5 rounded text-[8.5px] font-bold"
                  style={{
                    color: TYPE_META[t].color,
                    backgroundColor: TYPE_META[t].bg,
                  }}
                >
                  {TYPE_META[t].name}
                </span>
              ))}
              <span className="text-[9px] text-slate-300">
                来自 {FOSSIL_MAP[reviveBanner.fossilId]?.name ?? '化石'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReviveBanner(null)}
            className="shrink-0 p-1 rounded-lg text-slate-400 hover:text-white"
            aria-label="关闭复活提示"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </section>
      )}

      {/* Fossil Revival Lab */}
      <section className="poke-card rounded-2xl p-2.5">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-black text-amber-100">🦴 化石复活实验室</span>
            <span className="px-1.5 py-0.5 rounded-full bg-amber-500/18 border border-amber-400/35 text-[9px] font-black text-amber-200 tabular-nums">
              库存 {totalFossilStock}
            </span>
          </div>
          <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-amber-300/90">
            <Sparkles className="w-2.5 h-2.5" />
            <span>闪光率 1/20</span>
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          {FOSSIL_DEFS.map((def) => {
            const sp = POKEDEX[def.speciesId];
            const count = Math.max(0, fossils[def.id] ?? 0);
            const dexRec = state.pokedex[def.speciesId];
            const isUncaught = !dexRec?.caught;
            const hasShiny = Boolean(dexRec?.shinyCaught);

            return (
              <div
                key={def.id}
                className={`rounded-xl px-2 py-1.5 border flex items-center gap-2 transition ${
                  count > 0
                    ? 'poke-card-active'
                    : 'bg-black/35 border-white/8'
                }`}
              >
                {/* Sprite Preview */}
                <div className="relative shrink-0 w-11 h-11 rounded-lg bg-black/45 border border-white/10 flex items-center justify-center">
                  <PokemonSprite
                    speciesId={def.speciesId}
                    size={40}
                    silhouette={isUncaught && count === 0}
                  />
                  <span
                    className="absolute -bottom-1 -right-1 text-[11px] leading-none drop-shadow"
                    aria-hidden="true"
                  >
                    {def.icon}
                  </span>
                </div>

                {/* Info */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="text-[11px] font-black text-white leading-tight">
                      {def.name}
                    </span>
                    <span className="text-[9.5px] font-bold text-slate-300 leading-tight">
                      → {sp?.name ?? `#${def.speciesId}`}
                    </span>
                    {isUncaught ? (
                      <span className="px-1 py-[1px] rounded bg-amber-400 text-slate-950 text-[7.5px] font-black leading-none">
                        NEW
                      </span>
                    ) : hasShiny ? (
                      <span className="text-[9.5px] leading-none" title="已收录闪光">
                        ✨
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1 flex items-center gap-1 flex-wrap">
                    {(sp?.types ?? []).map((t) => (
                      <span
                        key={t}
                        className="px-1 py-[1px] rounded text-[8px] font-bold leading-tight"
                        style={{
                          color: TYPE_META[t].color,
                          backgroundColor: TYPE_META[t].bg,
                        }}
                      >
                        {TYPE_META[t].name}
                      </span>
                    ))}
                    <span
                      className={`ml-auto text-[10px] font-black tabular-nums ${
                        count > 0 ? 'text-amber-300' : 'text-slate-500'
                      }`}
                    >
                      ×{count}
                    </span>
                  </div>
                </div>

                {/* Revive Button */}
                <button
                  type="button"
                  disabled={count <= 0}
                  onClick={() => handleRevive(def.id)}
                  className={`shrink-0 px-2.5 py-2 rounded-xl text-[10.5px] font-black flex items-center justify-center transition active:scale-95 ${
                    count > 0
                      ? 'bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950 shadow'
                      : 'bg-slate-800/80 border border-white/10 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <span>🧬 复活</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
