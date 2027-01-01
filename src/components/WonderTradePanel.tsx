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
  WONDER_TRADE_COIN_COST,
  WONDER_TRADE_MAX_CHARGES,
  WONDER_TRADE_PITY_TARGET,
  WONDER_TRADE_PREMIUM_COIN_COST,
} from '../engine/wonderTrade';
import type { GameState, WonderTradeRecord } from '../types/game';
import { PokeballIcon, PokemonSprite } from './PokemonSprite';

interface WonderTradePanelProps {
  state: GameState;
  onWonderTrade: (uid: string, tier: 'normal' | 'premium') => WonderTradeRecord | null;
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function WonderTradePanel({ state, onWonderTrade }: WonderTradePanelProps) {
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [trading, setTrading] = useState(false);
  const [lastRecord, setLastRecord] = useState<WonderTradeRecord | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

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
      .filter(
        (p) =>
          !partySet.has(p.uid) &&
          !daycareSet.has(p.uid) &&
          !p.locked
      )
      .sort(
        (a, b) =>
          computePokemonStats(a).power - computePokemonStats(b).power
      );
  }, [state.collection, partySet, daycareSet]);

  const selectedMon = useMemo(
    () => eligibleBox.find((p) => p.uid === selectedUid) ?? eligibleBox[0] ?? null,
    [eligibleBox, selectedUid]
  );

  const charges = state.wonderTradeCharges ?? WONDER_TRADE_MAX_CHARGES;
  const pity = state.wonderTradePity ?? 0;
  const history = state.wonderTradeHistory ?? [];
  const totalTrades = state.stats.totalWonderTrades ?? history.length;

  const canPayNormal = charges > 0 || state.coins >= WONDER_TRADE_COIN_COST;
  const canPayPremium = state.raidTickets > 0 || state.coins >= WONDER_TRADE_PREMIUM_COIN_COST;

  const handleSelectLowest = () => {
    if (eligibleBox.length > 0) setSelectedUid(eligibleBox[0].uid);
  };

  const handleTrade = (tier: 'normal' | 'premium') => {
    if (trading || !selectedMon) return;
    if (tier === 'normal' && !canPayNormal) return;
    if (tier === 'premium' && !canPayPremium) return;

    const uidToTrade = selectedMon.uid;
    setTrading(true);
    setLastRecord(null);
    playBallShakeSfx(state.soundEnabled);

    timerRef.current = window.setTimeout(() => {
      const rec = onWonderTrade(uidToTrade, tier);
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
    <div className="flex flex-col gap-3">
      {/* Header & Pity Bar */}
      <section className="poke-card-active rounded-2xl p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-sm font-black text-sky-200 flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-sky-300" />
              奇迹交换中心
            </div>
            <div className="mt-0.5 text-[10px] text-slate-300 tabular-nums">
              保证换回更稀有的非传说宝可梦 · 累计交换 {totalTrades} 次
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

      {/* Zero-Loss Wonder Trade Banner */}
      <section className="rounded-2xl p-2.5 bg-emerald-500/12 border border-emerald-400/45 text-[10px] text-emerald-100 leading-snug font-bold">
        🛡️ 零损耗保护：奇迹交换仅消耗免费充能/金币，以选中宝可梦为稀有度参照换回更稀有非传说宠，不扣星、不丢本体，完全无需回去重抓！
      </section>

      {/* Trade Stage */}
      <section className="poke-card rounded-2xl p-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-black text-white">交换传输台</span>
          {eligibleBox.length > 0 && (
            <button
              type="button"
              disabled={trading}
              onClick={handleSelectLowest}
              className="px-2 py-1 rounded-lg bg-amber-400/18 border border-amber-400/45 disabled:opacity-40 text-[9.5px] font-black text-amber-200 flex items-center gap-1 active:scale-95"
            >
              <Zap className="w-3 h-3" />
              选最低战力参照宠
            </button>
          )}
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          {/* Left: Outgoing Pokémon */}
          <div className="p-2 rounded-2xl bg-black/40 border border-white/10 min-h-[118px] flex flex-col items-center justify-center text-center">
            {selectedMon && sentStats ? (
              <>
                <span className="text-[8.5px] text-emerald-300 font-bold mb-0.5">仅扣 1★（保留本体）</span>
                <PokemonSprite
                  speciesId={selectedMon.speciesId}
                  megaId={selectedMon.megaId}
                  formId={selectedMon.formId}
                  shiny={Boolean(selectedMon.shiny && !selectedMon.useNormalVisual)}
                  size={56}
                />
                <div className="text-[11px] font-black text-white truncate max-w-full">
                  {selectedMon.shiny ? '✨ ' : ''}
                  {sentStats.name}
                </div>
                <div className="text-[9px] text-slate-300 tabular-nums">
                  Lv.{selectedMon.level} · ★{selectedMon.stars}→★{Math.max(1, selectedMon.stars - 1)}
                </div>
              </>
            ) : (
              <div className="text-[10px] text-slate-500 leading-relaxed px-1">
                暂无 ★2+ 多余星宠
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
              <div className="w-9 h-9 rounded-full bg-sky-500/18 border border-sky-400/45 flex items-center justify-center text-sky-300 animate-pulse">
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
                  <span className="text-slate-300 tabular-nums">Lv.{lastRecord.receivedLevel}</span>
                  {lastRecord.receivedShiny && (
                    <span className="px-1 rounded bg-amber-400/25 text-amber-200">✨ 闪光!</span>
                  )}
                  {lastRecord.wasNewDex && (
                    <span className="px-1 rounded bg-emerald-500/25 text-emerald-200">📖 新图鉴!</span>
                  )}
                  {lastRecord.wasFusion && (
                    <span className="px-1 rounded bg-purple-500/25 text-purple-200">★融合升星!</span>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-sky-500/25 to-purple-500/25 border border-white/15 flex items-center justify-center text-xl font-black text-sky-200">
                  ?
                </div>
                <span className="mt-1.5 text-[9.5px] font-bold text-slate-400">
                  {trading ? '信号传输中' : '等待奇迹降临'}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Trade Buttons */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={trading || !selectedMon || !canPayNormal}
            onClick={() => handleTrade('normal')}
            className="py-2.5 px-2 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 disabled:opacity-40 text-slate-950 font-black text-[11px] flex flex-col items-center justify-center gap-0.5 active:scale-95"
          >
            <span>🌐 标准奇迹交换</span>
            <span className="text-[9px] font-bold opacity-85 tabular-nums">
              {charges > 0 ? '消耗 1 充能' : `${WONDER_TRADE_COIN_COST} 金币`}
            </span>
          </button>

          <button
            type="button"
            disabled={trading || !selectedMon || !canPayPremium}
            onClick={() => handleTrade('premium')}
            className="py-2.5 px-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 disabled:opacity-40 text-slate-950 font-black text-[11px] flex flex-col items-center justify-center gap-0.5 active:scale-95"
          >
            <span>🌟 高级精选交换</span>
            <span className="text-[9px] font-bold opacity-85 tabular-nums">
              {state.raidTickets > 0
                ? '1 团体战券'
                : `${WONDER_TRADE_PREMIUM_COIN_COST} 金币`}
            </span>
          </button>
        </div>
      </section>

      {/* Eligible Box Grid */}
      <section className="poke-card rounded-2xl p-2.5">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-xs font-extrabold text-white">
            可交换宝可梦 ({eligibleBox.length} 只)
          </span>
        </div>
        <p className="text-[9.5px] text-slate-400 mb-2 leading-snug">
          显示不在出战队伍、不在培育屋且未锁定的宝可梦（仅作为稀有度参照，不扣星、不丢本体）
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
              return (
                <button
                  key={mon.uid}
                  type="button"
                  disabled={trading}
                  onClick={() => setSelectedUid(mon.uid)}
                  className={`p-1.5 rounded-xl border flex flex-col items-center transition active:scale-95 disabled:opacity-50 ${
                    active
                      ? 'bg-sky-400/20 border-sky-400'
                      : 'bg-black/35 border-white/8'
                  }`}
                >
                  <PokemonSprite
                    speciesId={mon.speciesId}
                    megaId={mon.megaId}
                    formId={mon.formId}
                    shiny={Boolean(mon.shiny && !mon.useNormalVisual)}
                    size={38}
                  />
                  <span className="text-[9px] font-bold text-slate-100 truncate max-w-full leading-tight">
                    {st.name}
                  </span>
                  <span className="text-[8px] text-slate-400 tabular-nums">
                    Lv.{mon.level} ★{mon.stars}
                  </span>
                  <span className="text-[7.5px] text-emerald-300 font-bold tabular-nums">
                    零损耗参照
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
              const rName = POKEDEX[rec.receivedSpeciesId]?.name ?? `#${rec.receivedSpeciesId}`;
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
                    <span className={rec.receivedShiny ? 'text-amber-300 font-black' : 'font-bold text-white'}>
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
