import { Lock, LogOut, Sparkles, Ticket, Trees, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { POKEDEX } from '../data/pokedex';
import { REGION_MAP } from '../data/regions';
import { TYPE_META } from '../data/types';
import { getTodayDateKey } from '../engine/missions';
import {
  SAFARI_BALLS_PER_RUN,
  SAFARI_DAILY_FREE_PASSES,
  SAFARI_ENTRY_COST,
  SAFARI_ZONE_MAP,
  SAFARI_ZONES,
} from '../engine/safari';
import {
  playBallShakeSfx,
  playCatchSuccessSfx,
  playShinySparkleSfx,
} from '../engine/soundFx';
import { isRegionUnlocked } from '../engine/stats';
import type { GameState, RegionId, SafariRunState } from '../types/game';
import { PokemonSprite } from './PokemonSprite';

interface SafariZonePanelProps {
  state: GameState;
  onEnterSafari: (regionId: RegionId) => void;
  onSafariAction: (action: 'ball' | 'bait' | 'mud' | 'next' | 'exit') => void;
}

interface FinishedSummary {
  zoneName: string;
  caughtList: SafariRunState['caughtList'];
  hadFinalCatch: boolean;
}

export function SafariZonePanel({
  state,
  onEnterSafari,
  onSafariAction,
}: SafariZonePanelProps) {
  const [ballPulse, setBallPulse] = useState(false);
  const [lastSummary, setLastSummary] = useState<FinishedSummary | null>(null);

  const pulseTimerRef = useRef<number | null>(null);
  const prevRunRef = useRef<SafariRunState | null>(null);
  const prevCatchesRef = useRef<number>(state.safari?.totalSafariCatches ?? 0);
  const prevCaughtLenRef = useRef<number>(state.safari?.activeRun?.caughtList.length ?? 0);
  const prevEncKeyRef = useRef<string>('');
  const mountedRef = useRef<boolean>(false);

  const todayKey = getTodayDateKey();
  const safari = state.safari;
  const freePassesLeft =
    !safari || safari.freePassesDateKey !== todayKey
      ? SAFARI_DAILY_FREE_PASSES
      : Math.max(0, safari.freePassesLeft ?? 0);
  const totalSafariCatches = safari?.totalSafariCatches ?? 0;
  const activeRun = safari?.activeRun ?? null;

  const activeRegionId = activeRun?.regionId ?? null;
  const activeBallsLeft = activeRun?.ballsLeft ?? 0;
  const activeCaughtLen = activeRun?.caughtList.length ?? 0;
  const activeEncId = activeRun?.encounter.speciesId ?? 0;
  const activeEncLevel = activeRun?.encounter.level ?? 0;
  const activeEncShiny = activeRun?.encounter.shiny ?? false;
  const soundEnabled = state.soundEnabled;

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      prevRunRef.current = activeRun;
      prevCatchesRef.current = totalSafariCatches;
      prevCaughtLenRef.current = activeCaughtLen;
      prevEncKeyRef.current = activeRun
        ? `${activeRun.regionId}_${activeRun.ballsLeft}_${activeRun.encounter.speciesId}_${activeRun.encounter.level}_${activeRun.encounter.shiny}`
        : '';
      return;
    }

    const prevRun = prevRunRef.current;
    const prevTotal = prevCatchesRef.current;
    const prevLen = prevCaughtLenRef.current;
    const encKey = activeRun
      ? `${activeRun.regionId}_${activeRun.ballsLeft}_${activeRun.encounter.speciesId}_${activeRun.encounter.level}_${activeRun.encounter.shiny}`
      : '';

    let playedShiny = false;

    if (activeRun && activeCaughtLen > prevLen) {
      const latest = activeRun.caughtList[activeRun.caughtList.length - 1];
      if (latest?.shiny) {
        playShinySparkleSfx(soundEnabled);
        playedShiny = true;
      } else if (latest) {
        playCatchSuccessSfx(latest.wasNewDex, soundEnabled);
      }
    }

    if (activeRun && encKey !== prevEncKeyRef.current) {
      if (activeRun.encounter.shiny && !playedShiny) {
        playShinySparkleSfx(soundEnabled);
      }
    }

    // Handle run ending (including final-ball catch where activeRun becomes null immediately)
    if (prevRun && !activeRun) {
      const gainedFinalCatch = totalSafariCatches > prevTotal;
      const finalCaughtList = gainedFinalCatch
        ? [
            ...prevRun.caughtList,
            {
              speciesId: prevRun.encounter.speciesId,
              shiny: prevRun.encounter.shiny,
              level: prevRun.encounter.level,
              wasNewDex: false,
            },
          ]
        : prevRun.caughtList;

      if (gainedFinalCatch) {
        if (prevRun.encounter.shiny) {
          playShinySparkleSfx(soundEnabled);
        } else {
          playCatchSuccessSfx(false, soundEnabled);
        }
      }

      const z = SAFARI_ZONE_MAP[prevRun.regionId];
      setLastSummary({
        zoneName: z?.name ?? '野生原野区',
        caughtList: finalCaughtList,
        hadFinalCatch: gainedFinalCatch,
      });
    }

    prevRunRef.current = activeRun;
    prevCatchesRef.current = totalSafariCatches;
    prevCaughtLenRef.current = activeCaughtLen;
    prevEncKeyRef.current = encKey;
  }, [
    activeRun,
    activeRegionId,
    activeBallsLeft,
    activeCaughtLen,
    activeEncId,
    activeEncLevel,
    activeEncShiny,
    totalSafariCatches,
    soundEnabled,
  ]);

  const handleEnter = (regionId: RegionId) => {
    setLastSummary(null);
    onEnterSafari(regionId);
  };

  const handleThrowBall = () => {
    playBallShakeSfx(soundEnabled);
    setBallPulse(true);
    if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = window.setTimeout(() => setBallPulse(false), 360);
    onSafariAction('ball');
  };

  // ==================== ACTIVE RUN VIEW ====================
  if (activeRun) {
    const zone = SAFARI_ZONE_MAP[activeRun.regionId] ?? SAFARI_ZONES[0];
    const enc = activeRun.encounter;
    const sp = POKEDEX[enc.speciesId];
    const isUncaught = !state.pokedex[enc.speciesId]?.caught;
    const ballRatio = Math.max(0, Math.min(100, (activeRun.ballsLeft / SAFARI_BALLS_PER_RUN) * 100));

    const msgText = activeRun.lastMessage;
    const msgStyle = msgText.includes('闪光') || msgText.includes('✨')
      ? 'border-amber-400/55 bg-amber-500/12 text-amber-200'
      : msgText.includes('成功收服') || msgText.includes('🎉')
        ? 'border-emerald-400/50 bg-emerald-500/12 text-emerald-200'
        : msgText.includes('逃跑') || msgText.includes('💨')
          ? 'border-rose-400/45 bg-rose-500/12 text-rose-200'
          : 'border-white/12 bg-slate-900/80 text-slate-200';

    return (
      <div className="flex flex-col gap-2.5">
        {/* Top Run Status Bar */}
        <section className="poke-card rounded-2xl px-3 py-2 flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <Trees className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
              <span className="text-xs font-black text-white truncate">{zone.name}</span>
              <span
                className="px-1.5 py-0.5 rounded-full text-[9px] font-bold shrink-0"
                style={{ backgroundColor: `${zone.accent}28`, color: zone.accent }}
              >
                Lv.{zone.levelMin}-{zone.levelMax}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <span className="text-[10px] font-black text-emerald-300 tabular-nums shrink-0">
                🟢 原野球剩余 {activeRun.ballsLeft}/{SAFARI_BALLS_PER_RUN}
              </span>
              <div className="flex-1 h-1.5 rounded-full bg-black/60 overflow-hidden border border-white/10">
                <div
                  className={`h-full transition-all duration-300 ${
                    activeRun.ballsLeft <= 3
                      ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                      : 'bg-gradient-to-r from-emerald-500 to-lime-300'
                  }`}
                  style={{ width: `${ballRatio}%` }}
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSafariAction('exit')}
            className="shrink-0 px-2.5 py-1.5 rounded-xl bg-white/8 border border-white/15 text-[10px] font-bold text-slate-200 flex items-center gap-1 active:scale-95"
          >
            <LogOut className="w-3 h-3" />
            退出原野区
          </button>
        </section>

        {/* Live Encounter Grass Stage */}
        <section
          className={`relative rounded-2xl overflow-hidden border p-3 ${
            enc.shiny
              ? 'border-amber-400/75 shadow-[0_0_26px_rgba(250,204,21,0.28)]'
              : 'border-emerald-400/35'
          }`}
          style={{
            background: enc.shiny
              ? 'linear-gradient(180deg, #1b281c 0%, #113a2d 42%, #1d4d2c 74%, #0f2918 100%)'
              : 'linear-gradient(180deg, #0b241c 0%, #0f3b2b 46%, #164e2e 78%, #0a2215 100%)',
          }}
        >
          {/* Ambient Grass Silhouettes & Shiny Aura */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 opacity-35"
            style={{
              backgroundImage:
                'radial-gradient(ellipse 140% 80% at 50% 100%, rgba(16,185,129,0.55) 0%, rgba(6,78,59,0) 70%)',
            }}
          />
          {enc.shiny && (
            <>
              <div
                className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-44 h-44 rounded-full blur-2xl opacity-40"
                style={{ backgroundColor: '#facc15' }}
              />
              <span className="pointer-events-none absolute top-11 left-12 text-base animate-shiny-sparkle">
                ✨
              </span>
              <span
                className="pointer-events-none absolute top-16 right-11 text-sm animate-shiny-sparkle"
                style={{ animationDelay: '0.45s' }}
              >
                🌟
              </span>
              <span
                className="pointer-events-none absolute bottom-20 left-16 text-xs animate-shiny-sparkle"
                style={{ animationDelay: '0.8s' }}
              >
                ✨
              </span>
            </>
          )}

          {/* Top Row: Name, Types & Bait/Mud Counters */}
          <div className="relative z-10 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[15px] font-black text-white drop-shadow">
                  {enc.shiny ? '✨ ' : ''}
                  {sp?.name ?? `#${enc.speciesId}`}
                </span>
                <span className="text-[11px] font-black text-emerald-200 tabular-nums">
                  Lv.{enc.level}
                </span>
                {enc.shiny && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black">
                    闪光
                  </span>
                )}
                {isUncaught ? (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-400/90 text-slate-950 text-[9px] font-black">
                    NEW
                  </span>
                ) : (
                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/35 text-emerald-200 text-[9px] font-bold">
                    已收服
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-center gap-1 flex-wrap">
                {(sp?.types ?? []).map((t) => (
                  <span
                    key={t}
                    className="px-1.5 py-0.5 rounded text-[9px] font-bold"
                    style={{
                      color: TYPE_META[t].color,
                      backgroundColor: TYPE_META[t].bg,
                    }}
                  >
                    {TYPE_META[t].name}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-col items-end gap-1 shrink-0">
              <span className="px-1.5 py-0.5 rounded-lg bg-black/45 border border-amber-300/25 text-[9.5px] font-bold text-amber-200 tabular-nums">
                🍎 诱饵 {enc.baitCount}
              </span>
              <span className="px-1.5 py-0.5 rounded-lg bg-black/45 border border-sky-300/25 text-[9.5px] font-bold text-sky-200 tabular-nums">
                🪨 泥巴 {enc.mudCount}
              </span>
            </div>
          </div>

          {/* Center Wild Sprite & Grass Mound */}
          <div className="relative z-10 my-3 flex flex-col items-center justify-center">
            <div className={ballPulse ? 'animate-ball-wobble' : 'animate-poke-bob'}>
              <PokemonSprite speciesId={enc.speciesId} shiny={enc.shiny} size={112} />
            </div>
            <div className="-mt-3 w-28 h-5 rounded-full bg-emerald-950/75 border border-emerald-300/20 shadow-inner" />
          </div>

          {/* Live Catch & Flee Gauges */}
          <div className="relative z-10 grid grid-cols-2 gap-2.5 rounded-xl bg-black/45 border border-white/10 px-2.5 py-2 backdrop-blur-xs">
            <div>
              <div className="flex items-center justify-between text-[10px] mb-1">
                <span className="font-bold text-emerald-300">捕获率</span>
                <span className="font-black text-emerald-200 tabular-nums">{enc.catchPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-950/80 overflow-hidden border border-emerald-400/25">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-lime-300 transition-all duration-300"
                  style={{ width: `${Math.max(0, Math.min(100, enc.catchPct))}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between text-[10px] mb-1">
                <span className="font-bold text-rose-300">逃跑率</span>
                <span className="font-black text-rose-200 tabular-nums">{enc.fleePct}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-950/80 overflow-hidden border border-rose-400/25">
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-orange-400 transition-all duration-300"
                  style={{ width: `${Math.max(0, Math.min(100, enc.fleePct))}%` }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Status Toast Message */}
        <section className={`rounded-xl border px-3 py-2 text-[11px] font-bold leading-snug ${msgStyle}`}>
          {msgText}
        </section>

        {/* 4 Crisp Thumb Action Buttons */}
        <section className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={activeRun.ballsLeft <= 0}
            onClick={handleThrowBall}
            className="py-3 px-2 rounded-xl bg-gradient-to-r from-emerald-500 to-green-400 disabled:opacity-40 text-slate-950 font-black text-xs flex flex-col items-center justify-center gap-0.5 shadow-md active:scale-95 transition"
          >
            <span>🟢 投原野球</span>
            <span className="text-[9.5px] font-bold opacity-85 tabular-nums">
              剩余 {activeRun.ballsLeft} 枚 · 捕获 {enc.catchPct}%
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSafariAction('bait')}
            className="py-3 px-2 rounded-xl bg-amber-500/18 border border-amber-400/45 text-amber-200 font-black text-xs flex flex-col items-center justify-center gap-0.5 active:scale-95 transition"
          >
            <span>🍎 扔诱饵(降逃跑)</span>
            <span className="text-[9.5px] font-semibold text-amber-300/85">
              逃跑 -18% · 捕获 -5%
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSafariAction('mud')}
            className="py-3 px-2 rounded-xl bg-sky-500/18 border border-sky-400/45 text-sky-200 font-black text-xs flex flex-col items-center justify-center gap-0.5 active:scale-95 transition"
          >
            <span>🪨 扔泥巴(提捕获)</span>
            <span className="text-[9.5px] font-semibold text-sky-300/85">
              捕获 +22% · 逃跑 +12%
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSafariAction('next')}
            className="py-3 px-2 rounded-xl bg-slate-800/90 border border-white/15 text-slate-100 font-black text-xs flex flex-col items-center justify-center gap-0.5 active:scale-95 transition"
          >
            <span>👣 换一只</span>
            <span className="text-[9.5px] font-semibold text-slate-400">
              不消耗原野球
            </span>
          </button>
        </section>

        {/* Caught Haul Strip */}
        <section className="poke-card rounded-2xl p-2.5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-black text-emerald-200">
              🎒 本轮收获 ({activeRun.caughtList.length})
            </span>
            <span className="text-[9.5px] text-slate-400">重复捕获自动融合★ +18星尘</span>
          </div>
          {activeRun.caughtList.length === 0 ? (
            <div className="py-2 text-center text-[10px] text-slate-500 rounded-xl bg-black/30 border border-dashed border-white/10">
              暂未收服宝可梦，扔诱饵/泥巴调整概率后再投球吧！
            </div>
          ) : (
            <div className="flex items-center gap-1.5 overflow-x-auto poke-scroll pb-0.5">
              {activeRun.caughtList.map((item, idx) => (
                <div
                  key={`${item.speciesId}_${idx}`}
                  className={`relative shrink-0 w-14 p-1 rounded-xl border flex flex-col items-center ${
                    item.shiny
                      ? 'bg-amber-400/18 border-amber-400/65'
                      : 'bg-black/35 border-white/10'
                  }`}
                >
                  {item.wasNewDex && (
                    <span className="absolute -top-1 -left-1 px-1 rounded bg-amber-400 text-slate-950 text-[7px] font-black leading-tight">
                      NEW
                    </span>
                  )}
                  <PokemonSprite speciesId={item.speciesId} shiny={item.shiny} size={36} />
                  <span className="text-[8px] font-bold text-slate-200 truncate max-w-full leading-tight">
                    {POKEDEX[item.speciesId]?.name ?? `#${item.speciesId}`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  // ==================== IDLE / ZONE SELECT VIEW ====================
  return (
    <div className="flex flex-col gap-3">
      {/* Recent Run Settlement Banner */}
      {lastSummary && (
        <section className="rounded-2xl border border-emerald-400/45 bg-emerald-950/55 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-emerald-200">
              🎉 {lastSummary.zoneName} · 本次结算 ({lastSummary.caughtList.length} 只)
            </span>
            <button
              type="button"
              onClick={() => setLastSummary(null)}
              className="p-0.5 rounded-lg text-slate-400 hover:text-white"
              aria-label="关闭结算"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {lastSummary.caughtList.length > 0 ? (
            <div className="mt-1.5 flex items-center gap-1.5 overflow-x-auto poke-scroll">
              {lastSummary.caughtList.map((item, idx) => (
                <div
                  key={`${item.speciesId}_${idx}`}
                  className={`shrink-0 px-1.5 py-1 rounded-xl border flex flex-col items-center ${
                    item.shiny
                      ? 'bg-amber-400/20 border-amber-400/65'
                      : 'bg-black/35 border-white/10'
                  }`}
                >
                  <PokemonSprite speciesId={item.speciesId} shiny={item.shiny} size={34} />
                  <span className="text-[8px] font-bold text-slate-100 leading-tight">
                    {item.shiny ? '✨' : ''}
                    {POKEDEX[item.speciesId]?.name ?? `#${item.speciesId}`}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-1 text-[10px] text-slate-300">
              本次原野区未捕获宝可梦，下次试试先扔泥巴或诱饵吧！
            </p>
          )}
        </section>
      )}

      {/* Header Summary Card */}
      <section
        className="rounded-2xl p-3 border border-emerald-400/40"
        style={{
          background:
            'linear-gradient(135deg, rgba(6,78,59,0.55) 0%, rgba(15,23,42,0.94) 65%, rgba(20,30,48,0.96) 100%)',
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-sm font-black text-emerald-200 flex items-center gap-1.5">
              <span>🌿 六大地区野生原野区</span>
            </div>
            <div className="mt-1 text-[10px] font-bold text-amber-200 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
              <span>✨ 原野区闪光概率 ×2.2 · {SAFARI_BALLS_PER_RUN} 枚原野球</span>
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-xs font-black text-emerald-200 tabular-nums">
              <Ticket className="w-3 h-3" />
              <span>🎫 {freePassesLeft}/{SAFARI_DAILY_FREE_PASSES}</span>
            </div>
            <div className="mt-1 text-[9.5px] text-slate-300 tabular-nums">
              原野累计捕获 <span className="font-black text-white">{totalSafariCatches}</span> 只
            </div>
          </div>
        </div>
      </section>

      {/* 6 Regional Safari Zone Cards */}
      <div className="flex flex-col gap-2.5">
        {SAFARI_ZONES.map((zone) => {
          const reg = REGION_MAP[zone.regionId];
          const unlocked = isRegionUnlocked(state, zone.regionId);
          const reqReg = reg.unlockRequirement ? REGION_MAP[reg.unlockRequirement] : null;
          const previewIds = zone.species.slice(0, 4);
          const caughtInZone = zone.species.filter((id) => state.pokedex[id]?.caught).length;
          const canAfford = freePassesLeft > 0 || state.coins >= SAFARI_ENTRY_COST;
          const isFree = freePassesLeft > 0;

          return (
            <section
              key={zone.regionId}
              className={`rounded-2xl border p-2.5 transition ${
                unlocked ? 'poke-card' : 'bg-black/45 border-white/8 opacity-70'
              }`}
              style={
                unlocked
                  ? { borderColor: `${zone.accent}55` }
                  : undefined
              }
            >
              {/* Zone Title Row */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className="px-1.5 py-0.5 rounded text-[9px] font-black text-white shrink-0"
                      style={{ backgroundColor: `${zone.accent}99` }}
                    >
                      {reg.name}
                    </span>
                    <span className="text-xs font-black text-white">{zone.name}</span>
                    <span className="text-[9.5px] text-slate-400 tabular-nums">
                      Lv.{zone.levelMin}-{zone.levelMax}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[9.5px] text-slate-300 leading-snug">{zone.desc}</p>
                </div>

                <div className="shrink-0 text-right">
                  {unlocked ? (
                    <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/18 border border-emerald-400/35 text-[9px] font-black text-emerald-300 tabular-nums">
                      已收 {caughtInZone}/{zone.species.length}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-slate-800 border border-white/15 text-[9px] font-bold text-slate-300">
                      <Lock className="w-2.5 h-2.5" />
                      未解锁
                    </span>
                  )}
                </div>
              </div>

              {/* 4 Preview Pokémon Sprites */}
              <div className="mt-2 grid grid-cols-4 gap-1.5">
                {previewIds.map((spId) => {
                  const isNew = !state.pokedex[spId]?.caught;
                  const spName = POKEDEX[spId]?.name ?? `#${spId}`;
                  return (
                    <div
                      key={spId}
                      className={`relative rounded-xl border p-1 flex flex-col items-center ${
                        isNew
                          ? 'bg-amber-400/10 border-amber-400/50'
                          : 'bg-black/35 border-white/8'
                      }`}
                    >
                      {isNew && (
                        <span className="absolute -top-1.5 right-0.5 px-1 py-[1px] rounded bg-amber-400 text-slate-950 text-[7.5px] font-black leading-none shadow">
                          NEW
                        </span>
                      )}
                      <PokemonSprite speciesId={spId} size={42} />
                      <span className="text-[9px] font-bold text-slate-200 truncate max-w-full leading-tight">
                        {spName}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Enter Button */}
              <button
                type="button"
                disabled={!unlocked || !canAfford}
                onClick={() => handleEnter(zone.regionId)}
                className={`mt-2 w-full py-2 rounded-xl font-black text-[11px] flex items-center justify-center gap-1 transition active:scale-[0.98] disabled:opacity-45 ${
                  !unlocked
                    ? 'bg-slate-800 text-slate-400 border border-white/10'
                    : isFree
                      ? 'bg-gradient-to-r from-emerald-500 to-lime-400 text-slate-950 shadow'
                      : 'bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 shadow'
                }`}
              >
                {!unlocked ? (
                  <>
                    <Lock className="w-3 h-3" />
                    <span>需先通关{reqReg ? reqReg.name : '前序地区'}联盟</span>
                  </>
                ) : isFree ? (
                  <span>进入原野区（免费）</span>
                ) : (
                  <span>
                    进入原野区（{SAFARI_ENTRY_COST}金{state.coins < SAFARI_ENTRY_COST ? '·金币不足' : ''}）
                  </span>
                )}
              </button>
            </section>
          );
        })}
      </div>
    </div>
  );
}
