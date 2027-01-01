import { ArrowLeftRight, Globe, Sparkles, Zap } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { POKEDEX } from '../data/pokedex';
import {
  playBallShakeSfx,
  playCatchSuccessSfx,
  playShinySparkleSfx,
} from '../engine/soundFx';
import {
  NORMAL_TRADE_COPY_CAP,
  SHINY_TRADE_COPY_CAP,
  WONDER_TRADE_COIN_COST,
  WONDER_TRADE_MAX_CHARGES,
  WONDER_TRADE_PITY_TARGET,
  WONDER_TRADE_PREMIUM_COIN_COST,
} from '../engine/wonderTrade';
import type { GameState, WonderTradeRecord } from '../types/game';
import { PokeballIcon, PokemonSprite } from './PokemonSprite';

interface WonderTradePanelProps {
  state: GameState;
  onWonderTradeSpecies: (
    speciesId: number,
    tier: 'normal' | 'premium',
    useShinySpare?: boolean
  ) => WonderTradeRecord | null;
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function WonderTradePanel({
  state,
  onWonderTradeSpecies,
}: WonderTradePanelProps) {
  const [useShinySpare, setUseShinySpare] = useState(false);
  const [selectedSpeciesId, setSelectedSpeciesId] = useState<number | null>(null);
  const [trading, setTrading] = useState(false);
  const [lastRecord, setLastRecord] = useState<WonderTradeRecord | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const totalNormalCopies = useMemo(
    () =>
      Object.values(state.tradeCopies ?? {}).reduce(
        (sum, n) => sum + (n > 0 ? n : 0),
        0
      ),
    [state.tradeCopies]
  );
  const totalShinyCopies = useMemo(
    () =>
      Object.values(state.tradeShinyCopies ?? {}).reduce(
        (sum, n) => sum + (n > 0 ? n : 0),
        0
      ),
    [state.tradeShinyCopies]
  );

  const activeTotalCopies = useShinySpare ? totalShinyCopies : totalNormalCopies;

  const ownedBySpecies = useMemo(() => {
    const map = new Map<number, (typeof state.collection)[number]>();
    for (const p of state.collection) {
      if (!map.has(p.speciesId)) map.set(p.speciesId, p);
    }
    return map;
  }, [state.collection]);

  // Build spare inventory directly from tradeShinyCopies / tradeCopies
  // (works even if the main Pokémon evolved, is locked, in party, or in daycare!)
  const spareEntries = useMemo(() => {
    const copyMap = (useShinySpare ? state.tradeShinyCopies : state.tradeCopies) ?? {};
    return Object.entries(copyMap)
      .map(([rawId, rawCount]) => {
        const speciesId = Number(rawId);
        const count = Number(rawCount);
        const species = POKEDEX[speciesId];
        if (!species || !Number.isFinite(count) || count < 1) return null;
        const bst = species.stats.reduce((sum, v) => sum + v, 0);
        return {
          speciesId,
          count,
          species,
          bst,
          ownedMon: ownedBySpecies.get(speciesId) ?? null,
        };
      })
      .filter((e): e is NonNullable<typeof e> => e !== null)
      .sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        return a.bst - b.bst;
      });
  }, [useShinySpare, state.tradeShinyCopies, state.tradeCopies, ownedBySpecies]);

  const selectedEntry = useMemo(
    () =>
      spareEntries.find((e) => e.speciesId === selectedSpeciesId) ??
      spareEntries[0] ??
      null,
    [spareEntries, selectedSpeciesId]
  );

  const charges = state.wonderTradeCharges ?? WONDER_TRADE_MAX_CHARGES;
  const pity = state.wonderTradePity ?? 0;
  const history = state.wonderTradeHistory ?? [];
  const totalTrades = state.stats.totalWonderTrades ?? history.length;

  const canPayNormal = charges > 0 || state.coins >= WONDER_TRADE_COIN_COST;
  const canPayPremium = state.coins >= WONDER_TRADE_PREMIUM_COIN_COST;

  const handleSelectLowestBst = () => {
    if (spareEntries.length === 0) return;
    const pick = [...spareEntries].sort((a, b) => {
      if (a.bst !== b.bst) return a.bst - b.bst;
      return b.count - a.count;
    })[0];
    if (pick) setSelectedSpeciesId(pick.speciesId);
  };

  const handleTrade = (tier: 'normal' | 'premium') => {
    if (trading || !selectedEntry || selectedEntry.count < 1) return;
    if (tier === 'normal' && !canPayNormal) return;
    if (tier === 'premium' && !canPayPremium) return;

    const speciesToTrade = selectedEntry.speciesId;
    const shinyMode = useShinySpare;
    setTrading(true);
    setLastRecord(null);
    playBallShakeSfx(state.soundEnabled);

    timerRef.current = window.setTimeout(() => {
      const rec = onWonderTradeSpecies(speciesToTrade, tier, shinyMode);
      setTrading(false);
      if (rec) {
        setLastRecord(rec);
        if (rec.receivedShiny) {
          playShinySparkleSfx(state.soundEnabled);
        } else {
          playCatchSuccessSfx(rec.wasNewDex, state.soundEnabled);
        }
      }
    }, 950);
  };

  const receivedSp = lastRecord ? POKEDEX[lastRecord.receivedSpeciesId] : null;

  return (
    <div className="flex flex-col gap-2.5">
      {/* Wonder Trade Header: Charges, Copies & Pity */}
      <section className="poke-card-active rounded-2xl p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-black text-sky-200 flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-sky-300 shrink-0" />
              🌐 奇迹交换
            </div>
            <div className="mt-0.5 text-[10px] text-slate-300 tabular-nums">
              仅消耗多余体，绝不扣本体星级 · 累计 {totalTrades} 次
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-xs font-black text-amber-300 tabular-nums">
              ⚡ {charges}/{WONDER_TRADE_MAX_CHARGES}
            </div>
            <div className="text-[9px] text-slate-400 tabular-nums">
              {charges < WONDER_TRADE_MAX_CHARGES
                ? `${formatCountdown(state.wonderTradeCooldownMs ?? 120_000)} +1`
                : '免费充能已满'}
            </div>
          </div>
        </div>

        {/* Spare Mode Toggle */}
        <div className="mt-2.5 grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/40 border border-white/10">
          <button
            type="button"
            disabled={trading}
            onClick={() => setUseShinySpare(false)}
            className={`py-2 px-2 rounded-lg text-[10px] font-black transition active:scale-95 flex flex-col items-center gap-0.5 leading-tight ${
              !useShinySpare
                ? 'bg-sky-500/25 border border-sky-400/65 text-sky-100'
                : 'text-slate-400 border border-transparent'
            }`}
          >
            <span>普通多余体 (最多{NORMAL_TRADE_COPY_CAP}只/种)</span>
            <span className="text-[8.5px] opacity-80 tabular-nums">库存 ×{totalNormalCopies}</span>
          </button>
          <button
            type="button"
            disabled={trading}
            onClick={() => setUseShinySpare(true)}
            className={`py-2 px-2 rounded-lg text-[10px] font-black transition active:scale-95 flex flex-col items-center gap-0.5 leading-tight ${
              useShinySpare
                ? 'bg-amber-400/25 border border-amber-400/75 text-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.22)]'
                : 'text-slate-400 border border-transparent'
            }`}
          >
            <span>✨ 闪光多余体 (最多{SHINY_TRADE_COPY_CAP}只/种 · 必出闪光!)</span>
            <span className="text-[8.5px] opacity-85 tabular-nums">库存 ×{totalShinyCopies}</span>
          </button>
        </div>

        <div className="mt-2.5">
          <div className="flex items-center justify-between text-[9.5px] mb-1">
            <span className="text-purple-200 font-bold flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-300" />
              保底进度：满 {WONDER_TRADE_PITY_TARGET} 次必出高稀有御三家/准神 + 3×闪光率
            </span>
            <span className="font-black text-amber-300 tabular-nums">
              {pity}/{WONDER_TRADE_PITY_TARGET}
            </span>
          </div>
          <div className="h-2 rounded-full bg-black/50 overflow-hidden border border-white/10">
            <div
              className="h-full bg-gradient-to-r from-sky-400 via-purple-400 to-amber-300 transition-all"
              style={{
                width: `${Math.min(100, (pity / WONDER_TRADE_PITY_TARGET) * 100)}%`,
              }}
            />
          </div>
        </div>
      </section>

      {/* Trade Stage */}
      <section className="poke-card rounded-2xl p-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-black text-white flex items-center gap-1.5">
            <span>交换传输台</span>
            {useShinySpare && (
              <span className="px-1.5 py-[0.5px] rounded-full bg-amber-400/22 border border-amber-300/65 text-[8.5px] font-black text-amber-200">
                ✨ 必出闪光
              </span>
            )}
          </span>
          {spareEntries.length > 0 && (
            <button
              type="button"
              disabled={trading}
              onClick={handleSelectLowestBst}
              className="px-2 py-1 rounded-lg bg-amber-400/18 border border-amber-400/45 disabled:opacity-40 text-[9.5px] font-black text-amber-200 flex items-center gap-1 active:scale-95"
            >
              <Zap className="w-3 h-3" />
              优先选低稀有度多余体
            </button>
          )}
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          {/* Left: Outgoing Spare Copy */}
          <div
            className={`p-2 rounded-2xl border min-h-[118px] flex flex-col items-center justify-center text-center ${
              useShinySpare
                ? 'bg-amber-400/8 border-amber-400/35'
                : 'bg-black/40 border-white/10'
            }`}
          >
            {selectedEntry ? (
              <>
                <span
                  className={`text-[8.5px] font-bold mb-0.5 tabular-nums ${
                    useShinySpare ? 'text-amber-300' : 'text-emerald-300'
                  }`}
                >
                  {`${useShinySpare ? '✨闪光多余体' : '多余体'} ×${selectedEntry.count}（耗1）`}
                </span>
                <PokemonSprite
                  speciesId={selectedEntry.speciesId}
                  shiny={useShinySpare || Boolean(selectedEntry.ownedMon?.shiny)}
                  size={56}
                />
                <div className="text-[11px] font-black text-white truncate max-w-full">
                  {useShinySpare ? '✨ ' : ''}
                  {selectedEntry.species.name}
                </div>
                <div className="text-[9px] text-slate-300 tabular-nums">
                  {selectedEntry.ownedMon
                    ? `本体 ★${selectedEntry.ownedMon.stars} 不扣星`
                    : '本体已进化 · 可直接换'}
                </div>
              </>
            ) : (
              <div className="text-[10px] text-slate-500 leading-relaxed px-1">
                {useShinySpare ? '暂无闪光多余体' : '暂无普通多余体'}
              </div>
            )}
          </div>

          {/* Center: Transfer Status */}
          <div className="flex flex-col items-center justify-center w-14 text-center">
            {trading ? (
              <>
                <div className="animate-spin">
                  <PokeballIcon ballId="ultra" size={28} />
                </div>
                <span className="mt-1.5 text-[8.5px] font-bold text-sky-300 leading-tight">
                  跨地区连线交换中...
                </span>
              </>
            ) : (
              <div
                className={`w-9 h-9 rounded-full border flex items-center justify-center animate-pulse ${
                  useShinySpare
                    ? 'bg-amber-400/18 border-amber-400/55 text-amber-300'
                    : 'bg-sky-500/18 border-sky-400/45 text-sky-300'
                }`}
              >
                <ArrowLeftRight className="w-4 h-4" />
              </div>
            )}
          </div>

          {/* Right: Incoming Mystery / Reveal */}
          <div
            className={`p-2 rounded-2xl border min-h-[118px] flex flex-col items-center justify-center text-center ${
              lastRecord?.receivedShiny
                ? 'bg-amber-400/15 border-amber-400/70'
                : lastRecord
                  ? 'bg-sky-500/12 border-sky-400/50'
                  : useShinySpare
                    ? 'bg-amber-400/6 border-dashed border-amber-400/35'
                    : 'bg-black/40 border-dashed border-white/15'
            }`}
          >
            {lastRecord && receivedSp ? (
              <>
                <span className="text-[8px] text-sky-200 font-bold truncate max-w-full">
                  {lastRecord.partnerRegion}·{lastRecord.partnerName}
                </span>
                <div className="my-0.5">
                  <PokemonSprite
                    speciesId={lastRecord.receivedSpeciesId}
                    shiny={lastRecord.receivedShiny}
                    size={56}
                  />
                </div>
                <div className="text-[11px] font-black text-white truncate max-w-full">
                  {lastRecord.receivedShiny ? '✨ ' : ''}
                  {receivedSp.name}
                </div>
                <div className="mt-0.5 flex flex-wrap justify-center gap-0.5 text-[8px] font-black">
                  <span className="text-slate-300 tabular-nums">
                    Lv.{lastRecord.receivedLevel}
                  </span>
                  {lastRecord.receivedShiny && (
                    <span className="px-1 rounded bg-amber-400/25 text-amber-200">
                      ✨ 闪光!
                    </span>
                  )}
                  {lastRecord.wasNewDex && (
                    <span className="px-1 rounded bg-emerald-500/25 text-emerald-200">
                      📖 新图鉴!
                    </span>
                  )}
                  {lastRecord.wasFusion && (
                    <span className="px-1 rounded bg-purple-500/25 text-purple-200">
                      ★融合升星!
                    </span>
                  )}
                </div>
              </>
            ) : (
              <>
                <div
                  className={`w-12 h-12 rounded-full border flex items-center justify-center text-xl font-black ${
                    useShinySpare
                      ? 'bg-gradient-to-br from-amber-400/25 to-purple-500/25 border-amber-300/40 text-amber-200'
                      : 'bg-gradient-to-br from-sky-500/25 to-purple-500/25 border-white/15 text-sky-200'
                  }`}
                >
                  {useShinySpare ? '✨' : '?'}
                </div>
                <span className="mt-1.5 text-[9.5px] font-bold text-slate-400">
                  {trading
                    ? '信号传输中'
                    : useShinySpare
                      ? '等待闪光降临'
                      : '等待奇迹降临'}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Trade Buttons */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={trading || !selectedEntry || selectedEntry.count < 1 || !canPayNormal}
            onClick={() => handleTrade('normal')}
            className="py-2.5 px-2 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 disabled:opacity-40 text-slate-950 font-black text-[11px] flex flex-col items-center justify-center gap-0.5 active:scale-95"
          >
            <span>{useShinySpare ? '✨ 闪光标准交换' : '🌐 标准奇迹交换'}</span>
            <span className="text-[9px] font-bold opacity-85 tabular-nums">
              {!selectedEntry || selectedEntry.count < 1
                ? useShinySpare
                  ? '需闪光多余体 ≥1'
                  : '需多余体 ≥1'
                : charges > 0
                  ? `${useShinySpare ? '1 ✨多余体' : '1 多余体'} + 1 充能`
                  : `${useShinySpare ? '1 ✨多余体' : '1 多余体'} + ${WONDER_TRADE_COIN_COST} 金币`}
            </span>
          </button>

          <button
            type="button"
            disabled={trading || !selectedEntry || selectedEntry.count < 1 || !canPayPremium}
            onClick={() => handleTrade('premium')}
            className="py-2.5 px-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 disabled:opacity-40 text-slate-950 font-black text-[11px] flex flex-col items-center justify-center gap-0.5 active:scale-95"
          >
            <span>{useShinySpare ? '🌟 闪光高级精选' : '🌟 高级精选交换'}</span>
            <span className="text-[9px] font-bold opacity-85 tabular-nums">
              {!selectedEntry || selectedEntry.count < 1
                ? useShinySpare
                  ? '需闪光多余体 ≥1'
                  : '需多余体 ≥1'
                : `${useShinySpare ? '1 ✨多余体' : '1 多余体'} + ${WONDER_TRADE_PREMIUM_COIN_COST.toLocaleString()} 金币`}
            </span>
          </button>
        </div>
      </section>

      {/* Spare Inventory Grid */}
      <section className="poke-card rounded-2xl p-2.5">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-xs font-extrabold text-white">
            {useShinySpare
              ? `✨ 闪光多余体库存 (${spareEntries.length} 种 · 共 ${activeTotalCopies} 只)`
              : `普通多余体库存 (${spareEntries.length} 种 · 共 ${activeTotalCopies} 只)`}
          </span>
        </div>
        <p className="text-[9.5px] text-slate-400 mb-2 leading-snug">
          {useShinySpare
            ? `闪光多余体最多存 ${SHINY_TRADE_COPY_CAP} 只/种；即使本体已进化、锁定或出战中，多余体也可直接交换，必出闪光且不扣星！`
            : `普通宠最多存 ${NORMAL_TRADE_COPY_CAP} 只/种（超出自动转为家族经验/糖果）；多余体可直接交换，不扣本体星级！`}
        </p>

        {spareEntries.length === 0 ? (
          <div className="py-6 px-3 text-center text-[10.5px] text-slate-400 rounded-xl bg-black/30 border border-dashed border-white/10 leading-relaxed">
            {useShinySpare
              ? '当前没有闪光多余体库存（重复捕获已拥有的闪光宝可梦后会自动存入）'
              : '当前没有普通多余体库存（★10满星后重复捕获会自动存入 1 只）'}
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-1.5 max-h-[220px] overflow-y-auto poke-scroll">
            {spareEntries.map((entry) => {
              const active = selectedEntry?.speciesId === entry.speciesId;
              return (
                <button
                  key={entry.speciesId}
                  type="button"
                  disabled={trading}
                  onClick={() => setSelectedSpeciesId(entry.speciesId)}
                  className={`p-1.5 rounded-xl border flex flex-col items-center transition active:scale-95 disabled:opacity-50 ${
                    active
                      ? useShinySpare
                        ? 'bg-amber-400/22 border-amber-400'
                        : 'bg-sky-400/20 border-sky-400'
                      : useShinySpare
                        ? 'bg-amber-400/12 border-amber-400/45'
                        : 'bg-emerald-500/10 border-emerald-400/35'
                  }`}
                >
                  <PokemonSprite
                    speciesId={entry.speciesId}
                    shiny={useShinySpare}
                    size={38}
                  />
                  <span className="text-[9px] font-bold text-slate-100 truncate max-w-full leading-tight">
                    {entry.species.name}
                  </span>
                  <span
                    className={`text-[8px] font-black tabular-nums ${
                      useShinySpare ? 'text-amber-300' : 'text-emerald-300'
                    }`}
                  >
                    {useShinySpare ? `✨×${entry.count}` : `×${entry.count}`}
                  </span>
                  {!entry.ownedMon && (
                    <span className="text-[7px] text-slate-400 leading-tight">已进化</span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent 10 History */}
      <section className="poke-card rounded-2xl p-2.5">
        <div className="text-xs font-extrabold text-amber-200 mb-2">
          📜 最近交换记录 ({Math.min(10, history.length)})
        </div>
        {history.length === 0 ? (
          <div className="py-3 text-center text-[10px] text-slate-500">暂无交换记录</div>
        ) : (
          <div className="flex flex-col gap-1.5 max-h-[190px] overflow-y-auto poke-scroll">
            {history.slice(0, 10).map((rec) => {
              const sName = POKEDEX[rec.sentSpeciesId]?.name ?? `#${rec.sentSpeciesId}`;
              const rName =
                POKEDEX[rec.receivedSpeciesId]?.name ?? `#${rec.receivedSpeciesId}`;
              return (
                <div
                  key={rec.id}
                  className="px-2 py-1.5 rounded-xl bg-black/35 border border-white/8 flex items-center justify-between gap-2 text-[10px]"
                >
                  <div className="min-w-0 truncate text-slate-200">
                    <span>
                      {rec.sentShiny ? '✨' : ''}
                      {sName}
                    </span>
                    <span className="mx-1 text-sky-400 font-black">→</span>
                    <span
                      className={
                        rec.receivedShiny
                          ? 'text-amber-300 font-black'
                          : 'font-bold text-white'
                      }
                    >
                      {rec.receivedShiny ? '✨' : ''}
                      {rName}
                    </span>
                    <span className="ml-1 text-[9px] text-slate-400">
                      Lv.{rec.receivedLevel}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 text-[9px]">
                    {rec.wasNewDex && (
                      <span className="px-1 rounded bg-emerald-500/20 text-emerald-200 font-bold">
                        新
                      </span>
                    )}
                    {rec.wasFusion && (
                      <span className="px-1 rounded bg-purple-500/20 text-purple-200 font-bold">
                        融合
                      </span>
                    )}
                    <span className="text-slate-400">来自 {rec.partnerName}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
