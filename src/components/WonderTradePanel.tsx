import { ArrowLeftRight, Globe, Sparkles, Zap } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { POKEDEX } from '../data/pokedex';
import {
  playBallShakeSfx,
  playCatchSuccessSfx,
  playShinySparkleSfx,
} from '../engine/soundFx';
import { computePokemonStats } from '../engine/stats';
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
  onWonderTrade: (
    uid: string,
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
  onWonderTrade,
}: WonderTradePanelProps) {
  const [useShinySpare, setUseShinySpare] = useState(false);
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [trading, setTrading] = useState(false);
  const [lastRecord, setLastRecord] = useState<WonderTradeRecord | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const tradeCopies = state.tradeCopies ?? {};
  const tradeShinyCopies = state.tradeShinyCopies ?? {};

  const totalNormalCopies = useMemo(
    () => Object.values(tradeCopies).reduce((sum, n) => sum + (n > 0 ? n : 0), 0),
    [tradeCopies]
  );
  const totalShinyCopies = useMemo(
    () => Object.values(tradeShinyCopies).reduce((sum, n) => sum + (n > 0 ? n : 0), 0),
    [tradeShinyCopies]
  );

  const activeCopyMap = useShinySpare ? tradeShinyCopies : tradeCopies;
  const activeTotalCopies = useShinySpare ? totalShinyCopies : totalNormalCopies;

  // Wonder Trade box eligibility
  const partySet = useMemo(() => new Set(state.partyUids), [state.partyUids]);
  const daycareSet = useMemo(
    () =>
      new Set([
        ...(state.daycare?.slotUids ?? []),
        ...(state.daycare?.dittoUid ? [state.daycare.dittoUid] : []),
        ...(state.daycare?.helperUids ?? []),
      ]),
    [state.daycare?.slotUids, state.daycare?.dittoUid, state.daycare?.helperUids]
  );

  const eligibleBox = useMemo(() => {
    return state.collection
      .filter((p) => !partySet.has(p.uid) && !daycareSet.has(p.uid) && !p.locked)
      .sort((a, b) => {
        const aHas = (activeCopyMap[a.speciesId] ?? 0) > 0 ? 1 : 0;
        const bHas = (activeCopyMap[b.speciesId] ?? 0) > 0 ? 1 : 0;
        if (aHas !== bHas) return bHas - aHas;
        return computePokemonStats(a).power - computePokemonStats(b).power;
      });
  }, [state.collection, partySet, daycareSet, activeCopyMap]);

  const selectedMon = useMemo(
    () => eligibleBox.find((p) => p.uid === selectedUid) ?? eligibleBox[0] ?? null,
    [eligibleBox, selectedUid]
  );
  const selectedMonCopies = selectedMon ? (activeCopyMap[selectedMon.speciesId] ?? 0) : 0;

  const charges = state.wonderTradeCharges ?? WONDER_TRADE_MAX_CHARGES;
  const pity = state.wonderTradePity ?? 0;
  const history = state.wonderTradeHistory ?? [];
  const totalTrades = state.stats.totalWonderTrades ?? history.length;

  const canPayNormal = charges > 0 || state.coins >= WONDER_TRADE_COIN_COST;
  const canPayPremium = state.coins >= WONDER_TRADE_PREMIUM_COIN_COST;

  const handleSelectLowest = () => {
    const firstWithCopy = eligibleBox.find((p) => (activeCopyMap[p.speciesId] ?? 0) > 0);
    const pick = firstWithCopy ?? eligibleBox[0];
    if (pick) setSelectedUid(pick.uid);
  };

  const handleTrade = (tier: 'normal' | 'premium') => {
    if (trading || !selectedMon || selectedMonCopies < 1) return;
    if (tier === 'normal' && !canPayNormal) return;
    if (tier === 'premium' && !canPayPremium) return;

    const uidToTrade = selectedMon.uid;
    const shinyMode = useShinySpare;
    setTrading(true);
    setLastRecord(null);
    playBallShakeSfx(state.soundEnabled);

    timerRef.current = window.setTimeout(() => {
      const rec = onWonderTrade(uidToTrade, tier, shinyMode);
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
  const sentStats = selectedMon ? computePokemonStats(selectedMon) : null;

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
          {eligibleBox.length > 0 && (
            <button
              type="button"
              disabled={trading}
              onClick={handleSelectLowest}
              className="px-2 py-1 rounded-lg bg-amber-400/18 border border-amber-400/45 disabled:opacity-40 text-[9.5px] font-black text-amber-200 flex items-center gap-1 active:scale-95"
            >
              <Zap className="w-3 h-3" />
              {useShinySpare ? '优先选闪光多余体' : '优先选有多余体'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          {/* Left: Outgoing Pokémon */}
          <div
            className={`p-2 rounded-2xl border min-h-[118px] flex flex-col items-center justify-center text-center ${
              useShinySpare
                ? 'bg-amber-400/8 border-amber-400/35'
                : 'bg-black/40 border-white/10'
            }`}
          >
            {selectedMon && sentStats ? (
              <>
                <span
                  className={`text-[8.5px] font-bold mb-0.5 tabular-nums ${
                    selectedMonCopies > 0
                      ? useShinySpare
                        ? 'text-amber-300'
                        : 'text-emerald-300'
                      : 'text-rose-300'
                  }`}
                >
                  {selectedMonCopies > 0
                    ? `${useShinySpare ? '✨闪光多余体' : '多余体'} ×${selectedMonCopies}（耗1）`
                    : useShinySpare
                      ? '暂无闪光多余体'
                      : '暂无多余体'}
                </span>
                <PokemonSprite
                  speciesId={selectedMon.speciesId}
                  megaId={selectedMon.megaId}
                  formId={selectedMon.formId}
                  shiny={useShinySpare || Boolean(selectedMon.shiny && !selectedMon.useNormalVisual)}
                  size={56}
                />
                <div className="text-[11px] font-black text-white truncate max-w-full">
                  {useShinySpare || selectedMon.shiny ? '✨ ' : ''}
                  {sentStats.name}
                </div>
                <div className="text-[9px] text-slate-300 tabular-nums">
                  Lv.{selectedMon.level} · ★{selectedMon.stars} 不扣星
                </div>
              </>
            ) : (
              <div className="text-[10px] text-slate-500 leading-relaxed px-1">
                暂无可选宝可梦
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
            disabled={trading || !selectedMon || selectedMonCopies < 1 || !canPayNormal}
            onClick={() => handleTrade('normal')}
            className="py-2.5 px-2 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 disabled:opacity-40 text-slate-950 font-black text-[11px] flex flex-col items-center justify-center gap-0.5 active:scale-95"
          >
            <span>{useShinySpare ? '✨ 闪光标准交换' : '🌐 标准奇迹交换'}</span>
            <span className="text-[9px] font-bold opacity-85 tabular-nums">
              {selectedMonCopies < 1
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
            disabled={trading || !selectedMon || selectedMonCopies < 1 || !canPayPremium}
            onClick={() => handleTrade('premium')}
            className="py-2.5 px-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 disabled:opacity-40 text-slate-950 font-black text-[11px] flex flex-col items-center justify-center gap-0.5 active:scale-95"
          >
            <span>{useShinySpare ? '🌟 闪光高级精选' : '🌟 高级精选交换'}</span>
            <span className="text-[9px] font-bold opacity-85 tabular-nums">
              {selectedMonCopies < 1
                ? useShinySpare
                  ? '需闪光多余体 ≥1'
                  : '需多余体 ≥1'
                : `${useShinySpare ? '1 ✨多余体' : '1 多余体'} + ${WONDER_TRADE_PREMIUM_COIN_COST.toLocaleString()} 金币`}
            </span>
          </button>
        </div>
      </section>

      {/* Eligible Box Grid */}
      <section className="poke-card rounded-2xl p-2.5">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-xs font-extrabold text-white">
            多余体参照箱 ({eligibleBox.length} 只)
          </span>
          <span className="text-[9.5px] font-bold text-amber-300 tabular-nums">
            {useShinySpare
              ? `✨闪光多余体 ×${activeTotalCopies}`
              : `普通多余体 ×${activeTotalCopies}`}
          </span>
        </div>
        <p className="text-[9.5px] text-slate-400 mb-2 leading-snug">
          {useShinySpare
            ? `闪光多余体最多可存 ${SHINY_TRADE_COPY_CAP} 只/种，交换必出闪光且不扣本体星级！`
            : `普通宠最多保留 ${NORMAL_TRADE_COPY_CAP} 只多余体（超出自动转为家族经验/糖果），不扣本体星级！`}
        </p>

        {eligibleBox.length === 0 ? (
          <div className="py-6 px-3 text-center text-[10.5px] text-slate-400 rounded-xl bg-black/30 border border-dashed border-white/10 leading-relaxed">
            暂无空闲未锁定宝可梦可供参照（请先解锁一只箱子里的宝可梦或从队伍/培育屋移出）
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-1.5 max-h-[220px] overflow-y-auto poke-scroll">
            {eligibleBox.map((mon) => {
              const st = computePokemonStats(mon);
              const active = selectedMon?.uid === mon.uid;
              const copies = activeCopyMap[mon.speciesId] ?? 0;
              return (
                <button
                  key={mon.uid}
                  type="button"
                  disabled={trading}
                  onClick={() => setSelectedUid(mon.uid)}
                  className={`p-1.5 rounded-xl border flex flex-col items-center transition active:scale-95 disabled:opacity-50 ${
                    active
                      ? useShinySpare
                        ? 'bg-amber-400/22 border-amber-400'
                        : 'bg-sky-400/20 border-sky-400'
                      : copies > 0
                        ? useShinySpare
                          ? 'bg-amber-400/12 border-amber-400/45'
                          : 'bg-emerald-500/10 border-emerald-400/35'
                        : 'bg-black/35 border-white/8 opacity-75'
                  }`}
                >
                  <PokemonSprite
                    speciesId={mon.speciesId}
                    megaId={mon.megaId}
                    formId={mon.formId}
                    shiny={useShinySpare || Boolean(mon.shiny && !mon.useNormalVisual)}
                    size={38}
                  />
                  <span className="text-[9px] font-bold text-slate-100 truncate max-w-full leading-tight">
                    {st.name}
                  </span>
                  <span className="text-[8px] text-slate-400 tabular-nums">
                    Lv.{mon.level} ★{mon.stars}
                  </span>
                  <span
                    className={`text-[7.5px] font-bold tabular-nums ${
                      copies > 0
                        ? useShinySpare
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                        : 'text-slate-500'
                    }`}
                  >
                    {copies > 0
                      ? `${useShinySpare ? '✨×' : '多余体 ×'}${copies}`
                      : '无多余体'}
                  </span>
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
