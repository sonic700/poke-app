import { ChevronDown, ChevronUp, Egg, Lock, Plus, Sparkles, Users, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { MEGA_FORMS, POKEDEX } from '../data/pokedex';
import { SPECIAL_FORMS } from '../data/specialForms';
import {
  DAYCARE_EGG_BATTLES,
  DAYCARE_MAX_QUEUE,
  DAYCARE_MAX_SLOTS,
  DAYCARE_MYTHICAL_HELPER_IDS,
  DAYCARE_SLOT_UNLOCK_COSTS,
  EGG_SHOP_COSTS,
  HATCHERY_MAX_EGGS,
  MANAPHY_QUEST_TIERS,
  getDaycareCandyIntervalMs,
  getDaycareHelperBonuses,
  getUnlockedDaycareSlots,
} from '../engine/daycare';
import { playCatchSuccessSfx, playShinySparkleSfx } from '../engine/soundFx';
import { computePokemonStats } from '../engine/stats';
import type { EggItem, EggKind, GameState } from '../types/game';
import { PokemonSprite } from './PokemonSprite';

interface DaycarePanelProps {
  state: GameState;
  onToggleDaycareSlot: (uid: string) => void;
  onUnlockDaycareSlot?: () => void;
  onSetDaycareDitto?: (uid: string | null) => void;
  onToggleDaycareHelper?: (uid: string) => void;
  onPetDaycare?: () => void;
  onClaimManaphyQuest?: () => void;
  onBuyEgg: (kind: 'baby' | 'rare' | 'shiny') => void;
  onHatchEgg: (eggId: string) => { speciesId: number; shiny: boolean; wasNewDex: boolean; wasFusion: boolean } | null;
  onAutoFillDaycare?: () => void;
  onToggleDaycareAutoHatch?: () => void;
  onToggleDaycareAutoFill?: () => void;
  onCycleDaycareRotateMode?: () => void;
  onToggleDaycareQueue?: (uid: string) => void;
  onMoveDaycareQueueItem?: (uid: string, dir: -1 | 1) => void;
  onSmartFillDaycareQueue?: () => void;
  onClearDaycareQueue?: () => void;
  onHatchAllReadyEggs?: () => void;
}

function formatCandyRate(intervalMs: number): string {
  const sec = Math.round(intervalMs / 1000);
  if (sec < 60) return `${sec}秒/颗`;
  if (sec % 60 === 0) return `${sec / 60}分/颗`;
  return `${Math.floor(sec / 60)}分${sec % 60}秒/颗`;
}

function formatUnlockCost(coins: number): string {
  if (coins >= 10_000) return `${Math.round(coins / 10_000)}万金`;
  return `${coins}金`;
}

interface HatchResult {
  speciesId: number;
  shiny: boolean;
  wasNewDex: boolean;
  wasFusion: boolean;
}

const EGG_META: Record<
  EggKind,
  {
    label: string;
    ringClass: string;
    bgClass: string;
    barClass: string;
    badgeTextClass: string;
    shellBase: string;
    spotColor: string;
    stripeColor: string;
  }
> = {
  normal: {
    label: '普通蛋',
    ringClass: 'border-emerald-400/50',
    bgClass: 'bg-emerald-500/10',
    barClass: 'bg-emerald-400',
    badgeTextClass: 'text-emerald-200',
    shellBase: '#f8fafc',
    spotColor: '#34d399',
    stripeColor: '#10b981',
  },
  baby: {
    label: '幼年蛋',
    ringClass: 'border-sky-400/55',
    bgClass: 'bg-sky-500/12',
    barClass: 'bg-sky-400',
    badgeTextClass: 'text-sky-200',
    shellBase: '#f0f9ff',
    spotColor: '#38bdf8',
    stripeColor: '#0284c7',
  },
  rare: {
    label: '稀有蛋',
    ringClass: 'border-purple-400/60',
    bgClass: 'bg-purple-500/14',
    barClass: 'bg-gradient-to-r from-purple-400 to-fuchsia-400',
    badgeTextClass: 'text-purple-200',
    shellBase: '#faf5ff',
    spotColor: '#c084fc',
    stripeColor: '#9333ea',
  },
  shiny: {
    label: '必闪蛋',
    ringClass: 'border-amber-300/90 shadow-[0_0_16px_rgba(251,191,36,0.35)]',
    bgClass: 'bg-amber-400/16',
    barClass: 'bg-gradient-to-r from-amber-300 via-yellow-200 to-orange-300',
    badgeTextClass: 'text-amber-200',
    shellBase: '#fef9c3',
    spotColor: '#f59e0b',
    stripeColor: '#d97706',
  },
};

function EggGraphic({ kind, ready }: { kind: EggKind; ready: boolean }) {
  const meta = EGG_META[kind];
  return (
    <div className={`relative flex items-center justify-center ${ready ? 'animate-ball-wobble' : ''}`}>
      <svg width={44} height={50} viewBox="0 0 44 50" aria-label={meta.label}>
        <defs>
          <radialGradient id={`egg-shine-${kind}`} cx="35%" cy="28%" r="60%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="100%" stopColor={meta.shellBase} stopOpacity="1" />
          </radialGradient>
        </defs>
        <path
          d="M22 4 C32 4 39 18 39 30 C39 40 31.5 46 22 46 C12.5 46 5 40 5 30 C5 18 12 4 22 4 Z"
          fill={`url(#egg-shine-${kind})`}
          stroke={meta.stripeColor}
          strokeWidth="2.4"
        />
        <ellipse cx="15.5" cy="24" rx="4.2" ry="5.5" fill={meta.spotColor} opacity="0.82" transform="rotate(-14 15.5 24)" />
        <ellipse cx="29.5" cy="33" rx="5" ry="4" fill={meta.spotColor} opacity="0.82" transform="rotate(18 29.5 33)" />
        <circle cx="27" cy="17" r="3.2" fill={meta.spotColor} opacity="0.72" />
        <path d="M14 13 Q18 9 23 11" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
        {ready && (
          <path
            d="M11 28 L16 25 L21 30 L26 24 L31 29 L35 26"
            fill="none"
            stroke="#0f172a"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
      {kind === 'shiny' && (
        <span className="pointer-events-none absolute -top-0.5 -right-0.5 text-[11px] leading-none animate-shiny-sparkle">
          ✨
        </span>
      )}
    </div>
  );
}

export function DaycarePanel({
  state,
  onToggleDaycareSlot,
  onUnlockDaycareSlot,
  onSetDaycareDitto,
  onToggleDaycareHelper,
  onPetDaycare,
  onClaimManaphyQuest,
  onBuyEgg,
  onHatchEgg,
  onAutoFillDaycare,
  onToggleDaycareAutoHatch,
  onToggleDaycareAutoFill,
  onCycleDaycareRotateMode,
  onToggleDaycareQueue,
  onMoveDaycareQueueItem,
  onSmartFillDaycareQueue,
  onClearDaycareQueue,
  onHatchAllReadyEggs,
}: DaycarePanelProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [dittoPickerOpen, setDittoPickerOpen] = useState(false);
  const [helperPickerOpen, setHelperPickerOpen] = useState(false);
  const [queuePickerOpen, setQueuePickerOpen] = useState(false);
  const [sortBy, setSortBy] = useState<'level' | 'dex'>('level');
  const [lastHatched, setLastHatched] = useState<HatchResult | null>(null);

  const daycare = state.daycare ?? {
    slotUids: [],
    dittoUid: null,
    helperUids: [],
    queueUids: [],
    autoFillSlots: false,
    autoHatchEggs: false,
    rotateMode: 'none' as const,
    eggProgressBattles: 0,
    eggs: [],
    totalHatched: 0,
  };

  const partySet = useMemo(() => new Set(state.partyUids), [state.partyUids]);
  const slotSet = useMemo(() => new Set(daycare.slotUids), [daycare.slotUids]);
  const helperUids = useMemo(() => daycare.helperUids ?? [], [daycare.helperUids]);
  const helperSet = useMemo(() => new Set(helperUids), [helperUids]);
  const queueUids = useMemo(() => daycare.queueUids ?? [], [daycare.queueUids]);
  const queueSet = useMemo(() => new Set(queueUids), [queueUids]);
  const autoHatchEggs = Boolean(daycare.autoHatchEggs);
  const autoFillSlots = Boolean(daycare.autoFillSlots);
  const rotateMode = daycare.rotateMode ?? 'none';
  const rotateLabel =
    rotateMode === 'on_cap_or_max_star'
      ? '满级满星'
      : rotateMode === 'every_3_eggs'
        ? '每3蛋'
        : '关';
  const mythicalIdSet = useMemo(
    () => new Set<number>(DAYCARE_MYTHICAL_HELPER_IDS),
    []
  );

  const monByUid = useMemo(
    () => new Map(state.collection.map((p) => [p.uid, p])),
    [state.collection]
  );

  const queuedMons = useMemo(
    () =>
      queueUids
        .map((id) => monByUid.get(id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [queueUids, monByUid]
  );

  const eligibleQueueMons = useMemo(
    () =>
      state.collection
        .filter(
          (p) =>
            !partySet.has(p.uid) &&
            !slotSet.has(p.uid) &&
            p.uid !== daycare.dittoUid &&
            !helperSet.has(p.uid) &&
            !p.megaId
        )
        .sort((a, b) => {
          const qDiff = Number(queueSet.has(b.uid)) - Number(queueSet.has(a.uid));
          if (qDiff !== 0) return qDiff;
          const shinyDiff = Number(Boolean(b.shiny)) - Number(Boolean(a.shiny));
          if (shinyDiff !== 0) return shinyDiff;
          return b.level - a.level || a.speciesId - b.speciesId;
        }),
    [state.collection, partySet, slotSet, daycare.dittoUid, helperSet, queueSet]
  );

  const readyEggsCount = useMemo(
    () => daycare.eggs.filter((e) => e.steps >= e.stepsRequired).length,
    [daycare.eggs]
  );

  const slottedMons = useMemo(
    () =>
      daycare.slotUids
        .map((id) => monByUid.get(id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [daycare.slotUids, monByUid]
  );

  const assignedDitto = useMemo(
    () => (daycare.dittoUid ? monByUid.get(daycare.dittoUid) ?? null : null),
    [daycare.dittoUid, monByUid]
  );

  const eligibleDittos = useMemo(
    () =>
      state.collection.filter(
        (p) =>
          p.speciesId === 132 &&
          !partySet.has(p.uid) &&
          !slotSet.has(p.uid) &&
          !helperSet.has(p.uid) &&
          !p.megaId
      ),
    [state.collection, partySet, slotSet, helperSet]
  );

  const assignedHelpers = useMemo(
    () =>
      helperUids
        .map((id) => monByUid.get(id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [helperUids, monByUid]
  );

  const eligibleHelpers = useMemo(
    () =>
      state.collection.filter(
        (p) =>
          mythicalIdSet.has(p.speciesId) &&
          !partySet.has(p.uid) &&
          !slotSet.has(p.uid) &&
          p.uid !== daycare.dittoUid &&
          !p.megaId
      ),
    [state.collection, mythicalIdSet, partySet, slotSet, daycare.dittoUid]
  );

  const helperBonuses = useMemo(() => getDaycareHelperBonuses(state), [state]);
  const helperSummaryBadges = helperBonuses.helperSummary;

  const hasShinyParent = slottedMons.some((p) => p.shiny);
  const unlockedSlots = getUnlockedDaycareSlots(state);
  const slotsFull = slottedMons.length >= unlockedSlots;
  const hatcheryFull = daycare.eggs.length >= HATCHERY_MAX_EGGS;

  const boxList = useMemo(() => {
    return [...state.collection].sort((a, b) => {
      const slotDiff = Number(slotSet.has(b.uid)) - Number(slotSet.has(a.uid));
      if (slotDiff !== 0) return slotDiff;
      const lockDiff = Number(Boolean(b.locked)) - Number(Boolean(a.locked));
      if (lockDiff !== 0) return lockDiff;
      if (sortBy === 'dex') {
        return a.speciesId - b.speciesId || a.level - b.level;
      }
      return a.level - b.level || a.speciesId - b.speciesId;
    });
  }, [state.collection, slotSet, sortBy]);

  const handleHatch = (egg: EggItem) => {
    if (egg.steps < egg.stepsRequired) return;
    const res = onHatchEgg(egg.id);
    if (!res) return;
    setLastHatched(res);
    if (res.shiny) {
      playShinySparkleSfx(state.soundEnabled);
    } else {
      playCatchSuccessSfx(res.wasNewDex, state.soundEnabled);
    }
  };

  const hatchedSp = lastHatched ? POKEDEX[lastHatched.speciesId] : null;
  const eggGenPct = Math.min(100, (daycare.eggProgressBattles / DAYCARE_EGG_BATTLES) * 100);
  const interactions = daycare.interactions ?? 0;
  const manaphyClaimedTier = daycare.manaphyClaimedTier ?? 0;
  const nextManaphyTier =
    MANAPHY_QUEST_TIERS.find((t) => t.tier === manaphyClaimedTier + 1) ?? null;
  const manaphyAllDone = manaphyClaimedTier >= 3;
  const manaphyPct = nextManaphyTier
    ? Math.min(100, Math.round((daycare.totalHatched / nextManaphyTier.eggs) * 100))
    : 100;
  const canClaimManaphy = Boolean(
    nextManaphyTier && daycare.totalHatched >= nextManaphyTier.eggs
  );

  return (
    <div className="flex flex-col gap-3">
      {/* 1. Header Card */}
      <section className="poke-card-active rounded-2xl p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-sm font-black text-amber-200 flex items-center gap-1.5">
              <Egg className="w-4 h-4 text-amber-300" />
              培育屋与孵蛋中心
            </div>
            <div className="mt-0.5 text-[10px] text-slate-300 tabular-nums">
              寄养每胜 +18 经验 · 闪光 5× 产糖速度 · 宝可梦永不消失
            </div>
          </div>
          <div className="text-right shrink-0 px-2.5 py-1 rounded-xl bg-black/35 border border-amber-400/30">
            <div className="text-[9px] text-slate-400 font-bold">累计孵化</div>
            <div className="text-xs font-black text-amber-300 tabular-nums">
              {daycare.totalHatched} 只
            </div>
          </div>
        </div>

        <div className="mt-2.5">
          <div className="flex items-center justify-between text-[9.5px] mb-1">
            <span className="text-emerald-200 font-bold">
              {slottedMons.length > 0
                ? `产蛋进度：每满 ${DAYCARE_EGG_BATTLES} 场胜利自动产蛋`
                : '请放入至少 1 只宝可梦开始自动产蛋'}
            </span>
            <span className="font-black text-amber-300 tabular-nums">
              {daycare.eggProgressBattles}/{DAYCARE_EGG_BATTLES}
            </span>
          </div>
          <div className="h-2 rounded-full bg-black/50 overflow-hidden border border-white/10">
            <div
              className="h-full bg-gradient-to-r from-emerald-400 via-sky-400 to-amber-300 transition-all"
              style={{ width: `${eggGenPct}%` }}
            />
          </div>
          {hasShinyParent && (
            <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/18 border border-amber-400/45 text-[9px] font-black text-amber-200">
              <Sparkles className="w-2.5 h-2.5" />
              闪光亲代加成：普通蛋闪率提升至 1/12
            </div>
          )}
        </div>
      </section>

      {/* 1.2 Auto-Management & Breeding Queue Card */}
      <section className="rounded-2xl p-2.5 border border-amber-400/45 bg-gradient-to-br from-amber-950/35 via-slate-900/95 to-emerald-950/30 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[11px] font-black text-amber-200 truncate">
            ⚡ 自动托管与培育队列
          </div>
          <span className="text-[9px] font-bold text-slate-400 tabular-nums shrink-0">
            队列 {queueUids.length}/{DAYCARE_MAX_QUEUE}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            disabled={!onToggleDaycareAutoHatch}
            onClick={() => onToggleDaycareAutoHatch?.()}
            className={`py-1.5 px-1 rounded-xl border text-[9.5px] font-black transition active:scale-95 disabled:opacity-45 truncate ${
              autoHatchEggs
                ? 'bg-emerald-500/22 border-emerald-400/60 text-emerald-100'
                : 'bg-black/35 border-white/12 text-slate-300'
            }`}
          >
            {`🥚 自动孵化:${autoHatchEggs ? '开' : '关'}`}
          </button>
          <button
            type="button"
            disabled={!onToggleDaycareAutoFill}
            onClick={() => onToggleDaycareAutoFill?.()}
            className={`py-1.5 px-1 rounded-xl border text-[9.5px] font-black transition active:scale-95 disabled:opacity-45 truncate ${
              autoFillSlots
                ? 'bg-sky-500/22 border-sky-400/60 text-sky-100'
                : 'bg-black/35 border-white/12 text-slate-300'
            }`}
          >
            {`🔄 自动补位:${autoFillSlots ? '开' : '关'}`}
          </button>
          <button
            type="button"
            disabled={!onCycleDaycareRotateMode}
            onClick={() => onCycleDaycareRotateMode?.()}
            className={`py-1.5 px-1 rounded-xl border text-[9.5px] font-black transition active:scale-95 disabled:opacity-45 truncate ${
              rotateMode !== 'none'
                ? 'bg-purple-500/22 border-purple-400/60 text-purple-100'
                : 'bg-black/35 border-white/12 text-slate-300'
            }`}
          >
            {`🔁 轮换:${rotateLabel}`}
          </button>
        </div>

        <button
          type="button"
          disabled={!onAutoFillDaycare}
          onClick={() => onAutoFillDaycare?.()}
          className="w-full py-2 px-2 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-200 to-emerald-300 disabled:opacity-45 text-slate-950 text-[10.5px] font-black active:scale-[0.98] transition shadow-[0_0_14px_rgba(251,191,36,0.28)]"
        >
          ⚡ 一键自动填满全部槽位（培育+百变怪+幻兽）
        </button>

        <div className="pt-1.5 border-t border-white/10 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-1.5 flex-wrap">
            <span className="text-[10px] font-black text-slate-200 tabular-nums shrink-0">
              {`📋 培育队列 (${queueUids.length}/${DAYCARE_MAX_QUEUE})`}
            </span>
            <div className="flex items-center gap-1 flex-wrap">
              <button
                type="button"
                disabled={!onSmartFillDaycareQueue}
                onClick={() => onSmartFillDaycareQueue?.()}
                className="px-2 py-0.5 rounded-lg bg-amber-400/20 border border-amber-400/50 disabled:opacity-40 text-[9px] font-black text-amber-100 active:scale-95"
              >
                ✨ 智能排队列
              </button>
              <button
                type="button"
                onClick={() => setQueuePickerOpen((v) => !v)}
                className="px-2 py-0.5 rounded-lg bg-sky-500/20 border border-sky-400/45 text-[9px] font-black text-sky-100 active:scale-95"
              >
                {queuePickerOpen ? '收起选择' : '+ 选宠入队'}
              </button>
              {queueUids.length > 0 && (
                <button
                  type="button"
                  disabled={!onClearDaycareQueue}
                  onClick={() => onClearDaycareQueue?.()}
                  className="px-2 py-0.5 rounded-lg bg-rose-500/18 border border-rose-400/45 disabled:opacity-40 text-[9px] font-black text-rose-200 active:scale-95"
                >
                  清空
                </button>
              )}
            </div>
          </div>

          {queuedMons.length > 0 ? (
            <div className="flex gap-1.5 overflow-x-auto poke-scroll pb-1">
              {queuedMons.map((mon, idx) => {
                const spName =
                  (mon.formId && SPECIAL_FORMS[mon.formId]?.name) ||
                  (mon.megaId && MEGA_FORMS[mon.megaId]?.name) ||
                  POKEDEX[mon.speciesId]?.name ||
                  `#${mon.speciesId}`;
                return (
                  <div
                    key={mon.uid}
                    className={`relative shrink-0 w-[86px] p-1.5 rounded-xl border flex flex-col items-center ${
                      mon.shiny
                        ? 'bg-amber-400/12 border-amber-300/55'
                        : 'bg-black/35 border-white/12'
                    }`}
                  >
                    <span className="absolute top-1 left-1 px-1 rounded bg-white/12 text-[7.5px] font-black text-amber-200 tabular-nums leading-tight">
                      {`#${idx + 1}`}
                    </span>
                    <button
                      type="button"
                      disabled={!onToggleDaycareQueue}
                      onClick={() => onToggleDaycareQueue?.(mon.uid)}
                      aria-label={`移出队列 ${spName}`}
                      className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-rose-500/25 border border-rose-400/50 text-[9px] font-black text-rose-200 flex items-center justify-center leading-none active:scale-95 disabled:opacity-40"
                    >
                      ×
                    </button>
                    <PokemonSprite
                      speciesId={mon.speciesId}
                      megaId={mon.megaId}
                      formId={mon.formId}
                      shiny={Boolean(mon.shiny && !mon.useNormalVisual)}
                      size={36}
                    />
                    <span className="text-[9px] font-bold text-white truncate max-w-full leading-tight">
                      {mon.shiny ? '✨' : ''}
                      {spName}
                    </span>
                    <span className="text-[8px] text-slate-300 tabular-nums leading-tight">
                      Lv.{mon.level}{(mon.gemRank ?? 0) > 0 ? ` R${mon.gemRank}` : ''}
                    </span>
                    <div className="mt-1 grid grid-cols-2 gap-1 w-full">
                      <button
                        type="button"
                        disabled={!onMoveDaycareQueueItem || idx === 0}
                        onClick={() => onMoveDaycareQueueItem?.(mon.uid, -1)}
                        aria-label="前移"
                        className="py-0.5 rounded bg-slate-800/85 border border-white/12 disabled:opacity-30 text-[9px] font-black text-slate-200 active:scale-95 leading-none"
                      >
                        ⬅
                      </button>
                      <button
                        type="button"
                        disabled={!onMoveDaycareQueueItem || idx === queuedMons.length - 1}
                        onClick={() => onMoveDaycareQueueItem?.(mon.uid, 1)}
                        aria-label="后移"
                        className="py-0.5 rounded bg-slate-800/85 border border-white/12 disabled:opacity-30 text-[9px] font-black text-slate-200 active:scale-95 leading-none"
                      >
                        ➡
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-2 text-center text-[9px] text-slate-400 rounded-xl bg-black/25 border border-dashed border-white/10">
              队列为空 · 点「智能排队列」或「+ 选宠入队」自动替补轮换
            </div>
          )}

          {queuePickerOpen && (
            <div className="pt-1.5 border-t border-white/10">
              {eligibleQueueMons.length === 0 ? (
                <div className="py-2 text-center text-[9.5px] text-slate-400">
                  暂无符合条件的闲置宝可梦（需不在队伍/寄养/百变怪/幻兽位且未Mega）
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-1.5 max-h-[168px] overflow-y-auto poke-scroll">
                  {eligibleQueueMons.map((mon) => {
                    const isQueued = queueSet.has(mon.uid);
                    const disabled = !isQueued && queueUids.length >= DAYCARE_MAX_QUEUE;
                    const spName =
                      (mon.formId && SPECIAL_FORMS[mon.formId]?.name) ||
                      POKEDEX[mon.speciesId]?.name ||
                      `#${mon.speciesId}`;
                    return (
                      <button
                        key={mon.uid}
                        type="button"
                        disabled={disabled || !onToggleDaycareQueue}
                        onClick={() => onToggleDaycareQueue?.(mon.uid)}
                        className={`relative p-1.5 rounded-xl border flex flex-col items-center transition active:scale-95 disabled:opacity-40 ${
                          isQueued
                            ? 'bg-amber-400/20 border-amber-300'
                            : 'bg-black/35 border-white/10'
                        }`}
                      >
                        {isQueued && (
                          <span className="absolute top-0.5 left-0.5 px-1 rounded bg-amber-400 text-slate-950 text-[7px] font-black leading-tight tabular-nums">
                            {`#${queueUids.indexOf(mon.uid) + 1}`}
                          </span>
                        )}
                        <PokemonSprite
                          speciesId={mon.speciesId}
                          formId={mon.formId}
                          shiny={Boolean(mon.shiny && !mon.useNormalVisual)}
                          size={34}
                        />
                        <span className="text-[8.5px] font-bold text-slate-100 truncate max-w-full leading-tight">
                          {mon.shiny ? '✨' : ''}
                          {spName}
                        </span>
                        <span className="text-[7.5px] text-slate-400 tabular-nums">
                          {isQueued ? '已入队' : `Lv.${mon.level}${(mon.gemRank ?? 0) > 0 ? ` R${mon.gemRank}` : ''}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 1.5 Compact Park Interaction & Manaphy 100-Egg Legend Quest Card */}
      <section className="rounded-2xl p-2.5 border border-cyan-400/40 bg-gradient-to-br from-sky-950/55 via-slate-900/90 to-rose-950/35 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[11px] font-black text-cyan-200 truncate">
            💕 公园互动 & 🌊 玛纳霏 100 蛋传说任务
          </div>
          {manaphyAllDone && (
            <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-[8.5px] font-black text-emerald-200 shrink-0">
              ✓ 全部完成
            </span>
          )}
        </div>

        <div className="p-2 rounded-xl bg-black/35 border border-rose-300/25 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-black text-rose-100 tabular-nums">
              {`互动 ${interactions}/50`}
            </div>
            <div className="text-[8.5px] text-slate-300 font-bold truncate">
              {interactions >= 50 ? '✓ 已解锁【开心果头像框】' : '满 50 次解锁【开心果头像框】'}
            </div>
          </div>
          <button
            type="button"
            disabled={!onPetDaycare}
            onClick={() => onPetDaycare?.()}
            className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-rose-400 to-pink-400 disabled:opacity-40 text-slate-950 text-[10px] font-black shrink-0 active:scale-95 transition"
          >
            💕 抚摸互动
          </button>
        </div>

        <div className="p-2 rounded-xl bg-black/35 border border-cyan-300/25 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2 text-[9.5px]">
            <span className="font-bold text-cyan-100 tabular-nums">
              {`已孵蛋 ${daycare.totalHatched} 枚`}
              {nextManaphyTier ? ` · 下一档 ${nextManaphyTier.eggs} 枚` : ''}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              {MANAPHY_QUEST_TIERS.map((t) => {
                const claimed = manaphyClaimedTier >= t.tier;
                const ready = !claimed && daycare.totalHatched >= t.eggs;
                return (
                  <span
                    key={t.tier}
                    title={t.label}
                    className={`px-1.5 py-[1px] rounded text-[8px] font-black tabular-nums border ${
                      claimed
                        ? 'bg-emerald-500/25 border-emerald-400/55 text-emerald-200'
                        : ready
                          ? 'bg-amber-400/30 border-amber-300 text-amber-100 animate-pulse'
                          : 'bg-black/40 border-white/10 text-slate-400'
                    }`}
                  >
                    {claimed ? `✓${t.eggs}` : t.eggs}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="h-1.5 rounded-full bg-black/55 overflow-hidden border border-white/10">
            <div
              className={`h-full transition-all ${
                manaphyAllDone
                  ? 'bg-gradient-to-r from-emerald-400 to-cyan-300'
                  : 'bg-gradient-to-r from-cyan-400 via-sky-300 to-amber-300'
              }`}
              style={{ width: `${manaphyPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[9px] font-bold text-slate-300 truncate">
              {manaphyAllDone
                ? '✓ 全部完成（霏欧纳 · 玛纳霏 · 必闪玛纳霏蛋）'
                : `目标：${nextManaphyTier?.label ?? ''}`}
            </span>
            {canClaimManaphy && (
              <button
                type="button"
                disabled={!onClaimManaphyQuest}
                onClick={() => onClaimManaphyQuest?.()}
                className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-200 to-cyan-300 disabled:opacity-40 text-slate-950 text-[9.5px] font-black shrink-0 active:scale-95 shadow-[0_0_12px_rgba(251,191,36,0.35)]"
              >
                🎁 领取奖励
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Hatch Reveal Banner */}
      {lastHatched && hatchedSp && (
        <section
          className={`rounded-2xl p-2.5 border flex items-center justify-between gap-2 ${
            lastHatched.shiny
              ? 'bg-gradient-to-r from-amber-500/25 via-yellow-400/18 to-orange-500/25 border-amber-300/80 shadow-[0_0_20px_rgba(251,191,36,0.28)]'
              : 'bg-gradient-to-r from-emerald-500/20 to-sky-500/20 border-emerald-400/60'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <PokemonSprite
              speciesId={lastHatched.speciesId}
              shiny={lastHatched.shiny}
              size={52}
            />
            <div className="min-w-0">
              <div className="text-[9.5px] font-bold text-amber-200">
                🐣 孵化成功！
              </div>
              <div className="text-xs font-black text-white truncate">
                {lastHatched.shiny ? '✨ ' : ''}
                {hatchedSp.name}
                <span className="ml-1 text-[10px] font-bold text-slate-300 tabular-nums">
                  Lv.5
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap gap-1 text-[8.5px] font-black">
                {lastHatched.shiny && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-400/25 text-amber-200">
                    ✨ 闪光!
                  </span>
                )}
                {lastHatched.wasNewDex && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/25 text-emerald-200">
                    📖 新图鉴!
                  </span>
                )}
                {lastHatched.wasFusion && (
                  <span className="px-1.5 py-0.5 rounded bg-purple-500/25 text-purple-200">
                    ✓ 重复融合 +20星尘
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLastHatched(null)}
            className="p-1.5 rounded-xl bg-black/35 text-slate-300 active:scale-95 shrink-0"
            aria-label="关闭孵化提示"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </section>
      )}

      {/* 2. Daycare Slots (4 slots in 2x2 grid) + Expandable Box Picker */}
      <section className="poke-card rounded-2xl p-2.5">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="text-xs font-black text-white flex items-center gap-1.5 min-w-0">
            <span className="truncate">寄养位 ({slottedMons.length}/{unlockedSlots})</span>
            {unlockedSlots < DAYCARE_MAX_SLOTS && (
              <span className="text-[9px] font-bold text-amber-300/80 shrink-0">
                可扩至{DAYCARE_MAX_SLOTS}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setPickerOpen((v) => !v)}
            className="px-2 py-1 rounded-lg bg-sky-500/18 border border-sky-400/40 text-[9.5px] font-black text-sky-200 flex items-center gap-1 active:scale-95 shrink-0"
          >
            {pickerOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            {pickerOpen ? '收起宝可梦列表' : '选择寄养宝可梦'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {[0, 1, 2, 3].map((idx) => {
            const slotNumber = idx + 1;
            const isLocked = slotNumber > unlockedSlots;

            if (isLocked) {
              const unlockCost = DAYCARE_SLOT_UNLOCK_COSTS[slotNumber as 3 | 4];
              const isNextToUnlock = slotNumber === unlockedSlots + 1;
              const affordable = state.coins >= unlockCost;
              const canUnlock = Boolean(onUnlockDaycareSlot) && isNextToUnlock && affordable;
              return (
                <div
                  key={`locked-${slotNumber}`}
                  className="p-2 rounded-2xl border border-dashed border-amber-400/30 bg-black/35 min-h-[116px] flex flex-col items-center justify-between gap-1.5 text-center"
                >
                  <div className="flex flex-col items-center gap-0.5 mt-1">
                    <div className="w-8 h-8 rounded-full bg-amber-400/12 border border-amber-400/35 flex items-center justify-center text-amber-300">
                      <Lock className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-[10px] font-black text-slate-200">
                      第 {slotNumber} 槽 · 未解锁
                    </span>
                    <span className="text-[9px] text-amber-200/80 font-bold tabular-nums">
                      需 {formatUnlockCost(unlockCost)}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={!canUnlock}
                    onClick={() => onUnlockDaycareSlot?.()}
                    className="w-full py-1 px-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 disabled:bg-slate-800/80 disabled:from-slate-800/80 disabled:to-slate-800/80 disabled:text-slate-400 text-[9px] font-black text-slate-950 active:scale-95 transition leading-tight"
                  >
                    {isNextToUnlock
                      ? `🔓 解锁第${slotNumber}槽 (${formatUnlockCost(unlockCost)})`
                      : `先解锁第${slotNumber - 1}槽`}
                  </button>
                </div>
              );
            }

            const mon = slottedMons[idx] ?? null;
            if (mon) {
              const st = computePokemonStats(mon);
              const candyIntervalMs = getDaycareCandyIntervalMs(mon);
              const rateText = formatCandyRate(candyIntervalMs);
              return (
                <button
                  key={mon.uid}
                  type="button"
                  onClick={() => onToggleDaycareSlot(mon.uid)}
                  className={`p-2 rounded-2xl border flex flex-col items-center justify-center min-h-[116px] transition active:scale-95 min-w-0 ${
                    mon.shiny
                      ? 'bg-amber-400/12 border-amber-400/60 shadow-[0_0_12px_rgba(251,191,36,0.16)]'
                      : 'bg-emerald-500/10 border-emerald-400/40'
                  }`}
                >
                  <PokemonSprite
                    speciesId={mon.speciesId}
                    megaId={mon.megaId}
                    formId={mon.formId}
                    shiny={Boolean(mon.shiny && !mon.useNormalVisual)}
                    size={46}
                  />
                  <div className="text-[11px] font-black text-white truncate max-w-full">
                    {mon.shiny ? '✨ ' : ''}
                    {st.name}
                  </div>
                  <div className="text-[9px] text-slate-300 tabular-nums">
                    Lv.{mon.level}{(mon.gemRank ?? 0) > 0 ? ` · R${mon.gemRank}` : ''}
                  </div>
                  <div
                    className={`mt-1 px-1.5 py-0.5 rounded-full text-[8px] font-black tabular-nums leading-tight max-w-full truncate ${
                      mon.shiny
                        ? 'bg-amber-400/25 border border-amber-300/75 text-amber-100 shadow-[0_0_10px_rgba(251,191,36,0.45)]'
                        : 'bg-sky-500/18 border border-sky-400/35 text-sky-200'
                    }`}
                  >
                    {mon.shiny ? `✨ 闪光×5 · ${rateText}` : `🍬 ${rateText}`}
                  </div>
                  <span className="mt-0.5 text-[8px] font-bold text-rose-300/90">
                    点击接回
                  </span>
                </button>
              );
            }

            return (
              <button
                key={`empty-${idx}`}
                type="button"
                onClick={() => setPickerOpen(true)}
                className="p-2 rounded-2xl border border-dashed border-white/20 bg-black/30 min-h-[116px] flex flex-col items-center justify-center gap-1 text-slate-400 hover:border-sky-400/50 hover:text-sky-200 transition active:scale-95"
              >
                <div className="w-8 h-8 rounded-full bg-white/6 border border-white/15 flex items-center justify-center">
                  <Plus className="w-4 h-4" />
                </div>
                <span className="text-[10px] font-bold">+ 放入寄养</span>
                <span className="text-[8.5px] text-slate-500 leading-tight text-center">
                  产糖 · 离队 · 满级自动进化
                </span>
              </button>
            );
          })}
        </div>

        {pickerOpen && (
          <div className="mt-2.5 pt-2.5 border-t border-white/10">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[10px] font-bold text-slate-300">
                全部拥有 ({boxList.length} 只)
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSortBy('level')}
                  className={`px-2 py-0.5 rounded-lg text-[9px] font-bold border ${
                    sortBy === 'level'
                      ? 'bg-sky-500/22 border-sky-400/60 text-sky-200'
                      : 'bg-black/30 border-white/10 text-slate-400'
                  }`}
                >
                  等级↑
                </button>
                <button
                  type="button"
                  onClick={() => setSortBy('dex')}
                  className={`px-2 py-0.5 rounded-lg text-[9px] font-bold border ${
                    sortBy === 'dex'
                      ? 'bg-sky-500/22 border-sky-400/60 text-sky-200'
                      : 'bg-black/30 border-white/10 text-slate-400'
                  }`}
                >
                  图鉴#
                </button>
              </div>
            </div>

            {boxList.length === 0 ? (
              <div className="py-4 text-center text-[10px] text-slate-500">
                暂无可寄养的宝可梦
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-1.5 max-h-[210px] overflow-y-auto poke-scroll">
                {boxList.map((mon) => {
                  const spName =
                    (mon.formId && SPECIAL_FORMS[mon.formId]?.name) ||
                    (mon.megaId && MEGA_FORMS[mon.megaId]?.name) ||
                    POKEDEX[mon.speciesId]?.name ||
                    `#${mon.speciesId}`;
                  const isSlotted = slotSet.has(mon.uid);
                  const inParty = partySet.has(mon.uid);
                  const disabled = !isSlotted && slotsFull;
                  return (
                    <button
                      key={mon.uid}
                      type="button"
                      disabled={disabled}
                      onClick={() => onToggleDaycareSlot(mon.uid)}
                      className={`relative p-1.5 rounded-xl border flex flex-col items-center transition active:scale-95 disabled:opacity-40 ${
                        isSlotted
                          ? 'bg-emerald-500/20 border-emerald-400'
                          : 'bg-black/35 border-white/10'
                      }`}
                    >
                      {(inParty || mon.locked) && (
                        <div className="absolute top-0.5 left-0.5 flex items-center gap-0.5">
                          {inParty && (
                            <span className="px-1 rounded bg-sky-500/35 text-sky-100 text-[7px] font-black leading-tight">
                              <Users className="w-2 h-2 inline -mt-0.5" />
                            </span>
                          )}
                          {mon.locked && (
                            <span className="px-1 rounded bg-amber-500/35 text-amber-100 text-[7px] font-black leading-tight">
                              <Lock className="w-2 h-2 inline -mt-0.5" />
                            </span>
                          )}
                        </div>
                      )}
                      <PokemonSprite
                        speciesId={mon.speciesId}
                        megaId={mon.megaId}
                        formId={mon.formId}
                        shiny={Boolean(mon.shiny && !mon.useNormalVisual)}
                        size={36}
                      />
                      <span className="text-[9px] font-bold text-slate-100 truncate max-w-full leading-tight">
                        {spName}
                      </span>
                      <span className="text-[8px] text-slate-400 tabular-nums">
                        {isSlotted ? '寄养中' : `Lv.${mon.level}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2.5 Dedicated Ditto Breeding Slot */}
      <section className="rounded-2xl p-2.5 border border-fuchsia-400/45 bg-gradient-to-br from-fuchsia-950/35 via-slate-900/90 to-purple-950/35">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="min-w-0">
            <div className="text-xs font-black text-fuchsia-200 truncate">
              🧬 百变怪专属生蛋位 (不占普通槽位!)
            </div>
            <div className="text-[9px] text-slate-300 leading-tight mt-0.5">
              独立额外生蛋槽 · 闪光百变怪额外提升产蛋闪率
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDittoPickerOpen((v) => !v)}
            className="px-2 py-1 rounded-lg bg-fuchsia-500/20 border border-fuchsia-400/45 text-[9.5px] font-black text-fuchsia-100 flex items-center gap-1 active:scale-95 shrink-0"
          >
            {dittoPickerOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            {dittoPickerOpen ? '收起' : assignedDitto ? '更换' : '放入'}
          </button>
        </div>

        {assignedDitto ? (
          <div
            className={`p-2 rounded-xl border flex items-center justify-between gap-2 ${
              assignedDitto.shiny
                ? 'bg-amber-400/14 border-amber-300/70 shadow-[0_0_12px_rgba(251,191,36,0.2)]'
                : 'bg-fuchsia-500/12 border-fuchsia-400/45'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <PokemonSprite
                speciesId={assignedDitto.speciesId}
                shiny={Boolean(assignedDitto.shiny && !assignedDitto.useNormalVisual)}
                size={46}
              />
              <div className="min-w-0">
                <div className="text-xs font-black text-white truncate">
                  {assignedDitto.shiny ? '✨ ' : ''}
                  {POKEDEX[assignedDitto.speciesId]?.name ?? '百变怪'}
                  <span className="ml-1 text-[9.5px] font-bold text-slate-300 tabular-nums">
                    Lv.{assignedDitto.level}
                  </span>
                </div>
                <div className="mt-0.5 flex flex-wrap gap-1">
                  {assignedDitto.shiny ? (
                    <span className="px-1.5 py-0.5 rounded-full bg-amber-400/25 border border-amber-300/65 text-[8.5px] font-black text-amber-100 tabular-nums">
                      ✨ 闪光百变怪 · 闪蛋率×{helperBonuses.shinyEggMult.toFixed(2)}
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.5 rounded-full bg-fuchsia-500/20 border border-fuchsia-400/45 text-[8.5px] font-bold text-fuchsia-200">
                      🧬 稳定辅助生蛋中 · 产蛋+50%
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSetDaycareDitto?.(null)}
              className="px-2.5 py-1.5 rounded-xl bg-rose-500/20 border border-rose-400/50 text-[9.5px] font-black text-rose-200 active:scale-95 shrink-0"
            >
              接回
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setDittoPickerOpen(true)}
            className="w-full p-2.5 rounded-xl border border-dashed border-fuchsia-400/40 bg-black/30 flex items-center justify-center gap-1.5 text-[10px] font-bold text-fuchsia-200/85 hover:border-fuchsia-300 active:scale-[0.99] transition"
          >
            <Plus className="w-3.5 h-3.5" />
            一键放入 #132 百变怪（不占用寄养槽位）
          </button>
        )}

        {dittoPickerOpen && (
          <div className="mt-2 pt-2 border-t border-white/10">
            {eligibleDittos.length === 0 ? (
              <div className="py-2 text-center text-[9.5px] text-slate-400">
                暂无闲置的 #132 百变怪（需不在队伍/寄养/辅助位且未Mega）
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-1.5 max-h-[150px] overflow-y-auto poke-scroll">
                {eligibleDittos.map((mon) => {
                  const isCurrent = mon.uid === daycare.dittoUid;
                  return (
                    <button
                      key={mon.uid}
                      type="button"
                      onClick={() => {
                        onSetDaycareDitto?.(isCurrent ? null : mon.uid);
                        setDittoPickerOpen(false);
                      }}
                      className={`p-1.5 rounded-xl border flex flex-col items-center transition active:scale-95 ${
                        isCurrent
                          ? 'bg-fuchsia-500/25 border-fuchsia-300'
                          : mon.shiny
                            ? 'bg-amber-400/15 border-amber-300/65'
                            : 'bg-black/35 border-white/12'
                      }`}
                    >
                      <PokemonSprite
                        speciesId={mon.speciesId}
                        shiny={Boolean(mon.shiny && !mon.useNormalVisual)}
                        size={34}
                      />
                      <span className="text-[8.5px] font-bold text-white truncate max-w-full">
                        {mon.shiny ? '✨百变怪' : '百变怪'}
                      </span>
                      <span className="text-[7.5px] text-slate-300 tabular-nums">
                        {isCurrent ? '当前' : `Lv.${mon.level}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2.6 Mythical Helpers (2 Slots) */}
      <section className="rounded-2xl p-2.5 border border-cyan-400/45 bg-gradient-to-br from-cyan-950/35 via-slate-900/90 to-indigo-950/35">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="min-w-0">
            <div className="text-xs font-black text-cyan-200 truncate">
              ✨ 幻兽辅助位 ({assignedHelpers.length}/2)
            </div>
            <div className="text-[9px] text-slate-300 leading-tight mt-0.5">
              梦幻 / 雪拉比 / 谢米 / 比克提尼 / 蒂安希
            </div>
          </div>
          <button
            type="button"
            onClick={() => setHelperPickerOpen((v) => !v)}
            className="px-2 py-1 rounded-lg bg-cyan-500/20 border border-cyan-400/45 text-[9.5px] font-black text-cyan-100 flex items-center gap-1 active:scale-95 shrink-0"
          >
            {helperPickerOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            {helperPickerOpen ? '收起' : '选择幻兽'}
          </button>
        </div>

        {helperSummaryBadges.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1">
            {helperSummaryBadges.map((perk, i) => (
              <span
                key={`perk-${i}`}
                className="px-2 py-0.5 rounded-full bg-cyan-400/18 border border-cyan-300/50 text-[8.5px] font-black text-cyan-100"
              >
                {perk}
              </span>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          {[0, 1].map((idx) => {
            const mon = assignedHelpers[idx] ?? null;
            if (mon) {
              const name = POKEDEX[mon.speciesId]?.name ?? `#${mon.speciesId}`;
              return (
                <div
                  key={mon.uid}
                  className="p-2 rounded-xl border border-cyan-300/50 bg-cyan-500/12 flex items-center justify-between gap-1.5 min-w-0"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <PokemonSprite
                      speciesId={mon.speciesId}
                      formId={mon.formId}
                      shiny={Boolean(mon.shiny && !mon.useNormalVisual)}
                      size={38}
                    />
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-black text-white truncate">
                        {mon.shiny ? '✨' : ''}
                        {name}
                      </div>
                      <div className="text-[8.5px] text-cyan-200 tabular-nums">
                        Lv.{mon.level}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleDaycareHelper?.(mon.uid)}
                    className="px-1.5 py-1 rounded-lg bg-rose-500/20 border border-rose-400/50 text-[8.5px] font-black text-rose-200 active:scale-95 shrink-0"
                  >
                    移出
                  </button>
                </div>
              );
            }
            return (
              <button
                key={`empty-helper-${idx}`}
                type="button"
                onClick={() => setHelperPickerOpen(true)}
                className="p-2 rounded-xl border border-dashed border-cyan-400/35 bg-black/30 min-h-[56px] flex flex-col items-center justify-center gap-0.5 text-cyan-200/75 hover:border-cyan-300 transition active:scale-95"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="text-[9px] font-bold">空幻兽辅助槽</span>
              </button>
            );
          })}
        </div>

        {helperPickerOpen && (
          <div className="mt-2 pt-2 border-t border-white/10">
            {eligibleHelpers.length === 0 ? (
              <div className="py-2 text-center text-[9.5px] text-slate-400">
                暂无闲置的符合条件幻兽（梦幻/雪拉比/谢米/比克提尼/蒂安希）
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-1.5 max-h-[150px] overflow-y-auto poke-scroll">
                {eligibleHelpers.map((mon) => {
                  const isAssigned = helperSet.has(mon.uid);
                  const disabled = !isAssigned && assignedHelpers.length >= 2;
                  const name = POKEDEX[mon.speciesId]?.name ?? `#${mon.speciesId}`;
                  return (
                    <button
                      key={mon.uid}
                      type="button"
                      disabled={disabled}
                      onClick={() => onToggleDaycareHelper?.(mon.uid)}
                      className={`p-1.5 rounded-xl border flex flex-col items-center transition active:scale-95 disabled:opacity-40 ${
                        isAssigned
                          ? 'bg-cyan-500/25 border-cyan-300'
                          : 'bg-black/35 border-white/12'
                      }`}
                    >
                      <PokemonSprite
                        speciesId={mon.speciesId}
                        formId={mon.formId}
                        shiny={Boolean(mon.shiny && !mon.useNormalVisual)}
                        size={34}
                      />
                      <span className="text-[8.5px] font-bold text-white truncate max-w-full">
                        {mon.shiny ? '✨' : ''}
                        {name}
                      </span>
                      <span className="text-[7.5px] text-slate-300 tabular-nums">
                        {isAssigned ? '辅助中' : `Lv.${mon.level}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 3. 6-Slot Hatchery Egg Incubator Grid */}
      <section className="poke-card rounded-2xl p-2.5">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="text-xs font-black text-white">
            孵蛋培养槽 ({daycare.eggs.length}/{HATCHERY_MAX_EGGS})
          </div>
          {readyEggsCount > 0 && onHatchAllReadyEggs ? (
            <button
              type="button"
              onClick={() => onHatchAllReadyEggs()}
              className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-200 to-emerald-300 text-slate-950 text-[9.5px] font-black active:scale-95 shadow-[0_0_12px_rgba(251,191,36,0.35)] shrink-0 tabular-nums"
            >
              {`⚡ 一键孵化全部 (${readyEggsCount})`}
            </button>
          ) : (
            <span className="text-[9.5px] text-slate-400">
              战斗胜利自动积步
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: HATCHERY_MAX_EGGS }).map((_, idx) => {
            const egg = daycare.eggs[idx];
            if (!egg) {
              return (
                <div
                  key={`empty-egg-${idx}`}
                  className="p-2 rounded-2xl border border-dashed border-white/12 bg-black/25 min-h-[128px] flex flex-col items-center justify-center text-center text-slate-500"
                >
                  <Egg className="w-6 h-6 opacity-30 mb-1" />
                  <span className="text-[9px] font-bold">空孵蛋槽</span>
                </div>
              );
            }

            const meta = EGG_META[egg.kind];
            const ready = egg.steps >= egg.stepsRequired;
            const pct = Math.min(100, (egg.steps / egg.stepsRequired) * 100);
            const remain = Math.max(0, egg.stepsRequired - egg.steps);

            return (
              <div
                key={egg.id}
                className={`p-2 rounded-2xl border min-h-[128px] flex flex-col items-center justify-between text-center ${
                  meta.bgClass
                } ${meta.ringClass} ${egg.kind === 'shiny' ? 'animate-pulse' : ''}`}
              >
                <span className={`text-[9px] font-black leading-none ${meta.badgeTextClass}`}>
                  {meta.label}
                </span>

                <div className="my-1">
                  <EggGraphic kind={egg.kind} ready={ready} />
                </div>

                {ready ? (
                  <button
                    type="button"
                    onClick={() => handleHatch(egg)}
                    className={`w-full py-1.5 px-1 rounded-xl text-[9.5px] font-black text-slate-950 active:scale-95 shadow-lg ${
                      egg.kind === 'shiny'
                        ? 'bg-gradient-to-r from-amber-300 via-yellow-200 to-orange-300'
                        : 'bg-gradient-to-r from-emerald-300 to-amber-300'
                    }`}
                  >
                    🐣 破壳孵化
                  </button>
                ) : (
                  <div className="w-full">
                    <div className="h-1.5 rounded-full bg-black/50 overflow-hidden border border-white/10">
                      <div
                        className={`h-full transition-all ${meta.barClass}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-1 text-[8.5px] text-slate-200 font-bold tabular-nums">
                      {egg.steps}/{egg.stepsRequired} · 差{remain}胜
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Quick Egg Shop (3 Cards) */}
      <section className="poke-card rounded-2xl p-2.5">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-xs font-black text-purple-200">🏪 快捷购蛋商店</span>
          <span className="text-[9.5px] text-slate-400 tabular-nums">
            💰 {state.coins} · ✨ {state.stardust}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {/* Baby Egg */}
          {(() => {
            const cost = EGG_SHOP_COSTS.baby;
            const affordable = state.coins >= cost.amount;
            const disabled = hatcheryFull || !affordable;
            return (
              <button
                type="button"
                disabled={disabled}
                onClick={() => onBuyEgg('baby')}
                className="p-2 rounded-2xl bg-sky-500/12 border border-sky-400/45 disabled:opacity-40 flex flex-col items-center justify-between gap-1 text-center active:scale-95 min-h-[112px]"
              >
                <span className="text-[10px] font-black text-sky-200 leading-tight">
                  幼年蛋
                </span>
                <span className="text-[8.5px] text-slate-300 leading-tight">
                  10胜 · 幼年池
                </span>
                <span className="w-full py-1 px-1 rounded-xl bg-gradient-to-r from-sky-400 to-cyan-400 text-slate-950 text-[9px] font-black tabular-nums">
                  {hatcheryFull ? '槽位已满' : `${cost.amount} 金`}
                </span>
              </button>
            );
          })()}

          {/* Rare Egg */}
          {(() => {
            const cost = EGG_SHOP_COSTS.rare;
            const affordable = state.stardust >= cost.amount;
            const disabled = hatcheryFull || !affordable;
            return (
              <button
                type="button"
                disabled={disabled}
                onClick={() => onBuyEgg('rare')}
                className="p-2 rounded-2xl bg-purple-500/14 border border-purple-400/50 disabled:opacity-40 flex flex-col items-center justify-between gap-1 text-center active:scale-95 min-h-[112px]"
              >
                <span className="text-[9.5px] font-black text-purple-200 leading-tight">
                  稀有御三家准神蛋
                </span>
                <span className="text-[8.5px] text-slate-300 leading-tight">
                  18胜 · 稀缺池
                </span>
                <span className="w-full py-1 px-1 rounded-xl bg-gradient-to-r from-purple-400 to-fuchsia-400 text-slate-950 text-[9px] font-black tabular-nums">
                  {hatcheryFull ? '槽位已满' : `${cost.amount} 星尘`}
                </span>
              </button>
            );
          })()}

          {/* Shiny Egg */}
          {(() => {
            const cost = EGG_SHOP_COSTS.shiny;
            const affordable = state.stardust >= cost.amount;
            const disabled = hatcheryFull || !affordable;
            return (
              <button
                type="button"
                disabled={disabled}
                onClick={() => onBuyEgg('shiny')}
                className="p-2 rounded-2xl bg-amber-400/16 border border-amber-300/75 disabled:opacity-40 flex flex-col items-center justify-between gap-1 text-center active:scale-95 min-h-[112px]"
              >
                <span className="text-[9.5px] font-black text-amber-200 leading-tight">
                  ✨ 必闪奇迹蛋
                </span>
                <span className="text-[8.5px] text-slate-200 leading-tight">
                  24胜 · 100%闪光
                </span>
                <span className="w-full py-1 px-1 rounded-xl bg-gradient-to-r from-amber-300 to-orange-400 text-slate-950 text-[9px] font-black tabular-nums">
                  {hatcheryFull ? '槽位已满' : `${cost.amount} 星尘`}
                </span>
              </button>
            );
          })()}
        </div>
      </section>
    </div>
  );
}
