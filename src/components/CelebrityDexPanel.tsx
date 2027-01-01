import { Crown, Heart, Lock, MessageCircle, Sparkles, Swords, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CELEBRITIES,
  CELEBRITY_MAP,
  TOTAL_PORTRAIT_ARTWORKS,
  type CelebrityBuffType,
  type CelebrityDef,
  type CelebrityOutfit,
} from '../data/celebrities';
import { REGION_MAP, REGIONS } from '../data/regions';
import { TYPE_META } from '../data/types';
import {
  CELEBRITY_LEVEL_THRESHOLDS,
  countClaimableCelebrityDailyGifts,
  getCelebrityActivePortrait,
  getCelebrityBonuses,
  getCelebrityOutfits,
  getCelebrityProgress,
  isCelebrityOutfitUnlocked,
  isCelebrityUnlocked,
} from '../engine/celebrities';
import { getTodayDateKey } from '../engine/missions';
import type { CelebrityGiftKind, GameState, RegionId } from '../types/game';
import { PokemonSprite } from './PokemonSprite';

interface CelebrityDexPanelProps {
  state: GameState;
  onGift: (celebId: string, giftKind: CelebrityGiftKind) => void;
  onChat: (celebId: string) => { quote: string; leveledUp: boolean } | null;
  onSetShowcase: (celebId: string | null) => void;
  onSummonAssist: (celebId: string) => void;
  onSelectOutfit?: (celebId: string, outfitId: string) => void;
  onClaimAllCelebrityGifts?: () => void;
}

type CelebFilter = 'all' | 'female' | 'male' | 'outfit' | 'champion' | RegionId;

interface LightboxArtwork {
  key: string;
  celeb: CelebrityDef;
  outfit: CelebrityOutfit;
  outfitLabel: string;
  portraitFile: string;
}

const BUFF_META: Record<CelebrityBuffType, { icon: string; label: string; colorClass: string }> = {
  power: { icon: '⚔️', label: '战力', colorClass: 'text-rose-200 border-rose-300/35 bg-rose-500/12' },
  coins: { icon: '🪙', label: '金币', colorClass: 'text-amber-200 border-amber-300/35 bg-amber-400/12' },
  exp: { icon: '📘', label: '经验', colorClass: 'text-sky-200 border-sky-300/35 bg-sky-500/12' },
  shiny: { icon: '✨', label: '闪光', colorClass: 'text-yellow-200 border-yellow-300/40 bg-yellow-400/12' },
  catch: { icon: '🔴', label: '捕获', colorClass: 'text-emerald-200 border-emerald-300/35 bg-emerald-500/12' },
  raid: { icon: '🔥', label: '团战', colorClass: 'text-purple-200 border-purple-300/35 bg-purple-500/12' },
};

const GIFT_META: Array<{ kind: CelebrityGiftKind; icon: string; label: string; costHint: string }> = [
  { kind: 'berry', icon: '🍓', label: '树果', costHint: '消耗1颗' },
  { kind: 'candy', icon: '🍭', label: '经验糖果', costHint: '消耗1颗' },
  { kind: 'stardust', icon: '✨', label: '30星尘', costHint: '消耗30' },
];

function isChampionCeleb(celeb: CelebrityDef): boolean {
  return celeb.id.endsWith('_league') || celeb.id === 'kanto_red' || celeb.id.includes('_e4_');
}

function formatPct(pct: number): string {
  if (!Number.isFinite(pct) || pct <= 0) return '0%';
  const rounded = Math.round(pct * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

function getBuffPctPerLevel(celeb: CelebrityDef): number {
  if (celeb.buffType === 'catch') return celeb.buffPerLevel;
  // Support either decimal multipliers (e.g. 0.005 -> 0.5%) or direct percentages (e.g. 0.5 -> 0.5%)
  return celeb.buffPerLevel > 0 && celeb.buffPerLevel < 0.05
    ? celeb.buffPerLevel * 100
    : celeb.buffPerLevel;
}

function getSpecialtyMeta(specialty: CelebrityDef['specialty']): {
  label: string;
  color: string;
  bg: string;
} {
  if (specialty === 'mixed') {
    return {
      label: '全属性',
      color: '#fde68a',
      bg: 'rgba(245, 158, 11, 0.22)',
    };
  }
  const meta = TYPE_META[specialty];
  return {
    label: `${meta.name}系`,
    color: meta.color,
    bg: meta.bg,
  };
}

export function CelebrityDexPanel({
  state,
  onGift,
  onChat,
  onSetShowcase,
  onSummonAssist,
  onSelectOutfit,
  onClaimAllCelebrityGifts,
}: CelebrityDexPanelProps) {
  const [filter, setFilter] = useState<CelebFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [previewOutfitId, setPreviewOutfitId] = useState<string | null>(null);
  const [tapIdx, setTapIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [chatBubble, setChatBubble] = useState<{ celebId: string; text: string; leveledUp: boolean } | null>(null);
  const [brokenPortraits, setBrokenPortraits] = useState<Record<string, boolean>>({});
  const [todayKey] = useState(() => getTodayDateKey());

  const bonuses = getCelebrityBonuses(state);
  const claimableDailyGifts = countClaimableCelebrityDailyGifts(state);
  const dailyGiftsClaimedToday = state.celebrities?.dailyGiftsClaimedDateKey === todayKey;
  const showcaseId = state.celebrities?.showcaseId ?? null;
  const activeAssist = state.celebrities?.activeAssist ?? null;

  const counts = useMemo(() => {
    let female = 0;
    let male = 0;
    let portrait = 0;
    let outfit = 0;
    let champion = 0;
    for (const c of CELEBRITIES) {
      if (c.gender === 'female') female += 1;
      else male += 1;
      const outfits = getCelebrityOutfits(c);
      if (outfits.length > 0) portrait += 1;
      if (outfits.length >= 2) outfit += 1;
      if (isChampionCeleb(c)) champion += 1;
    }
    return { female, male, portrait, outfit, champion, all: CELEBRITIES.length };
  }, []);

  const filteredList = useMemo(() => {
    return CELEBRITIES.filter((c) => {
      if (filter === 'all') return true;
      if (filter === 'female') return c.gender === 'female';
      if (filter === 'male') return c.gender === 'male';
      if (filter === 'outfit') return getCelebrityOutfits(c).length >= 2;
      if (filter === 'champion') return isChampionCeleb(c);
      return c.regionId === filter;
    });
  }, [filter]);

  const totalBerries = Object.values(state.berries ?? {}).reduce((sum, n) => sum + (n ?? 0), 0);
  const expCandies = state.candyFactory?.expCandies ?? 0;

  const selectedCeleb = selectedId ? CELEBRITY_MAP[selectedId] ?? null : null;
  const selectedUnlocked = selectedCeleb ? isCelebrityUnlocked(state, selectedCeleb.id) : false;
  const selectedProgress = selectedCeleb ? getCelebrityProgress(state, selectedCeleb.id) : null;
  const selectedOutfits = useMemo(
    () => (selectedCeleb ? getCelebrityOutfits(selectedCeleb) : []),
    [selectedCeleb]
  );
  const selectedActivePortrait = selectedCeleb
    ? getCelebrityActivePortrait(state, selectedCeleb.id)
    : undefined;
  const selectedEffectiveOutfit = useMemo(() => {
    if (selectedOutfits.length === 0) return null;
    if (previewOutfitId) {
      const matched = selectedOutfits.find((o) => o.id === previewOutfitId);
      if (matched) return matched;
    }
    if (selectedActivePortrait) {
      const matched = selectedOutfits.find((o) => o.portraitFile === selectedActivePortrait);
      if (matched) return matched;
    }
    return selectedOutfits[0];
  }, [selectedOutfits, previewOutfitId, selectedActivePortrait]);
  const selectedPortraitFile = selectedEffectiveOutfit?.portraitFile ?? selectedCeleb?.portraitFile;
  const selectedHasPortrait = Boolean(
    selectedPortraitFile && !brokenPortraits[selectedPortraitFile]
  );

  const selectedIdx = useMemo(
    () => (selectedCeleb ? filteredList.findIndex((c) => c.id === selectedCeleb.id) : -1),
    [selectedCeleb, filteredList]
  );

  const allArtworks = useMemo<LightboxArtwork[]>(() => {
    const items: LightboxArtwork[] = [];
    for (const c of filteredList) {
      for (const o of getCelebrityOutfits(c)) {
        if (!brokenPortraits[o.portraitFile]) {
          items.push({
            key: `${c.id}:${o.id}`,
            celeb: c,
            outfit: o,
            outfitLabel: o.label,
            portraitFile: o.portraitFile,
          });
        }
      }
    }
    return items;
  }, [filteredList, brokenPortraits]);

  const artIdx = useMemo(() => {
    if (!selectedCeleb || !selectedEffectiveOutfit) return -1;
    return allArtworks.findIndex(
      (a) => a.celeb.id === selectedCeleb.id && a.outfit.id === selectedEffectiveOutfit.id
    );
  }, [selectedCeleb, selectedEffectiveOutfit, allArtworks]);

  const markPortraitBroken = (portraitFile: string) => {
    setBrokenPortraits((prev) =>
      prev[portraitFile] ? prev : { ...prev, [portraitFile]: true }
    );
  };

  const stepSelected = (delta: number) => {
    if (filteredList.length === 0) return;
    const nextIdx =
      selectedIdx === -1
        ? 0
        : (selectedIdx + delta + filteredList.length) % filteredList.length;
    setSelectedId(filteredList[nextIdx].id);
    setPreviewOutfitId(null);
    setTapIdx(0);
    setChatBubble(null);
  };

  const stepLightboxArtwork = (delta: number) => {
    if (allArtworks.length === 0) return;
    const nextIdx =
      artIdx === -1
        ? 0
        : (artIdx + delta + allArtworks.length) % allArtworks.length;
    const next = allArtworks[nextIdx];
    setSelectedId(next.celeb.id);
    setPreviewOutfitId(next.outfit.id);
    setTapIdx(0);
    setChatBubble(null);
  };

  const openDetail = (celebId: string) => {
    setSelectedId(celebId);
    setPreviewOutfitId(null);
    setTapIdx(0);
    setLightboxOpen(false);
    setChatBubble(null);
  };

  const handleGiftClick = (celebId: string, kind: CelebrityGiftKind) => {
    onGift(celebId, kind);
  };

  const handleChatClick = (celeb: CelebrityDef) => {
    const res = onChat(celeb.id);
    if (res) {
      setChatBubble({ celebId: celeb.id, text: res.quote, leveledUp: res.leveledUp });
    }
  };

  const canAffordGift = (kind: CelebrityGiftKind): boolean => {
    if (kind === 'berry') return totalBerries > 0;
    if (kind === 'candy') return expCandies > 0;
    return state.stardust >= 30;
  };

  const getGiftOwnedLabel = (kind: CelebrityGiftKind): string => {
    if (kind === 'berry') return `持有${totalBerries}`;
    if (kind === 'candy') return `持有${expCandies}`;
    return `拥有${state.stardust}`;
  };

  const maxThreshold = CELEBRITY_LEVEL_THRESHOLDS[CELEBRITY_LEVEL_THRESHOLDS.length - 1];

  return (
    <div className="flex flex-col gap-2.5">
      {/* Daily Celebrity Gifts Card */}
      <section className="rounded-2xl p-2.5 border border-amber-300/40 bg-gradient-to-r from-amber-950/45 via-[#221933] to-rose-950/40 shadow-[0_6px_20px_rgba(0,0,0,0.4)]">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="text-xs font-black text-amber-200 flex items-center gap-1.5">
            <span>🎁 羁绊名人每日回礼</span>
          </div>
          {claimableDailyGifts > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-400/25 border border-amber-300/65 text-[9px] font-black text-amber-100 tabular-nums animate-pulse">
              {claimableDailyGifts} 位可领
            </span>
          )}
        </div>
        {claimableDailyGifts > 0 ? (
          <button
            type="button"
            disabled={!onClaimAllCelebrityGifts}
            onClick={() => onClaimAllCelebrityGifts?.()}
            className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-rose-300 disabled:opacity-45 text-slate-950 text-[11px] font-black shadow-[0_0_16px_rgba(251,191,36,0.35)] active:scale-[0.98] transition"
          >
            {`🎁 一键收齐 ${claimableDailyGifts} 位名人回礼（挚友5%出✨闪蛋）`}
          </button>
        ) : dailyGiftsClaimedToday ? (
          <div className="py-1.5 px-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-center text-[10.5px] font-black text-emerald-200">
            ✓ 今日名人回礼已全部收齐
          </div>
        ) : (
          <div className="py-1.5 px-2.5 rounded-xl bg-black/35 border border-white/10 text-center text-[10px] font-bold text-slate-300">
            提升任意名人至 Lv.2 羁绊即可每日领礼
          </div>
        )}
      </section>

      {/* Top Aura Summary Card */}
      <section className="rounded-2xl p-3 border border-rose-300/35 bg-gradient-to-br from-[#231630] via-[#151b30] to-[#0f1322] shadow-[0_8px_28px_rgba(0,0,0,0.45)]">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="min-w-0">
            <div className="text-xs font-black text-transparent bg-clip-text bg-gradient-to-r from-rose-200 via-amber-200 to-rose-100 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="truncate">名人图鉴 · 羁绊光环</span>
            </div>
            <div className="text-[9.5px] text-rose-200/75 mt-0.5 tabular-nums">
              {`解锁 ${bonuses.unlockedCount}/${counts.all} · 总羁绊 ♥ ${bonuses.totalBondLevels}${
                bonuses.maxLevelCount > 0 ? ` · 满级 ${bonuses.maxLevelCount}` : ''
              }`}
            </div>
          </div>
          <div className="px-2 py-1 rounded-xl bg-rose-400/18 border border-rose-300/45 text-[10px] font-black text-amber-200 tabular-nums shrink-0 flex items-center gap-1">
            <Heart className="w-3 h-3 text-rose-300 fill-rose-300" />
            {bonuses.totalBondLevels}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-[9.5px] font-extrabold tabular-nums">
          <div className={`px-2 py-1 rounded-xl border text-center ${BUFF_META.power.colorClass}`}>
            {`战力+${formatPct((bonuses.powerMult - 1) * 100)}`}
          </div>
          <div className={`px-2 py-1 rounded-xl border text-center ${BUFF_META.coins.colorClass}`}>
            {`金币+${formatPct((bonuses.coinMult - 1) * 100)}`}
          </div>
          <div className={`px-2 py-1 rounded-xl border text-center ${BUFF_META.exp.colorClass}`}>
            {`经验+${formatPct((bonuses.expMult - 1) * 100)}`}
          </div>
          <div className={`px-2 py-1 rounded-xl border text-center ${BUFF_META.shiny.colorClass}`}>
            {`闪光+${formatPct((bonuses.shinyMult - 1) * 100)}`}
          </div>
          <div className={`px-2 py-1 rounded-xl border text-center ${BUFF_META.catch.colorClass}`}>
            {`捕获+${formatPct(bonuses.catchBonusPct)}`}
          </div>
          <div className={`px-2 py-1 rounded-xl border text-center ${BUFF_META.raid.colorClass}`}>
            {`团战+${formatPct((bonuses.raidMult - 1) * 100)}`}
          </div>
        </div>
      </section>

      {/* Filter Pills */}
      <section className="rounded-2xl p-2 bg-slate-900/85 border border-white/10 flex flex-col gap-1.5">
        <div className="grid grid-cols-5 gap-1">
          {(
            [
              ['all', `全部(${counts.all})`],
              ['female', `💖 女(${counts.female})`],
              ['male', `⚡ 男(${counts.male})`],
              ['outfit', `✨ 换装(${counts.outfit})`],
              ['champion', '👑 冠/天王'],
            ] as const
          ).map(([key, label]) => {
            const active = filter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`py-1.5 px-0.5 rounded-xl border text-[9px] font-black whitespace-nowrap transition active:scale-95 ${
                  active
                    ? key === 'female'
                      ? 'bg-gradient-to-r from-rose-500/35 to-amber-400/25 border-rose-300/75 text-rose-50 shadow-[0_0_12px_rgba(251,113,133,0.28)]'
                      : key === 'male'
                        ? 'bg-gradient-to-r from-sky-500/35 to-indigo-400/25 border-sky-300/75 text-sky-50 shadow-[0_0_12px_rgba(56,189,248,0.28)]'
                        : 'bg-amber-400/22 border-amber-300/70 text-amber-100'
                    : 'bg-black/35 border-white/8 text-slate-400'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {REGIONS.map((r) => {
            const active = filter === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setFilter(r.id)}
                className={`py-1 px-0.5 rounded-lg border text-[9px] font-extrabold transition active:scale-95 ${
                  active
                    ? 'bg-slate-800 border-amber-300/75 text-amber-100'
                    : 'bg-black/30 border-white/8 text-slate-400'
                }`}
                style={active ? { boxShadow: `0 0 10px ${r.accent}44` } : undefined}
              >
                {r.name.replace('地区', '')}
              </button>
            );
          })}
        </div>
      </section>

      {/* Portrait Hint Banner */}
      <div className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-rose-500/12 via-amber-400/10 to-rose-500/12 border border-rose-300/25 text-[9.5px] font-bold text-rose-100/90 text-center truncate">
        {`✨ 共 ${TOTAL_PORTRAIT_ARTWORKS} 张精绘立绘（${counts.portrait}位角色 + ${counts.outfit}套盛装）· 详情可切换`}
      </div>

      {/* 2-Column Vertical Aspect 3/4 Gacha Cards */}
      <section className="grid grid-cols-2 gap-2">
        {filteredList.map((celeb) => {
          const unlocked = isCelebrityUnlocked(state, celeb.id);
          const progress = getCelebrityProgress(state, celeb.id);
          const isShowcase = showcaseId === celeb.id;
          const isAssisting =
            activeAssist?.celebrityId === celeb.id && activeAssist.remainingBattles > 0;
          const isMaxLv = progress.level >= 10;
          const spec = getSpecialtyMeta(celeb.specialty);
          const nextThreshold =
            progress.level >= 10
              ? maxThreshold
              : CELEBRITY_LEVEL_THRESHOLDS[progress.level] ?? maxThreshold;
          const curFloor = CELEBRITY_LEVEL_THRESHOLDS[Math.max(0, progress.level - 1)] ?? 0;
          const barPct =
            progress.level >= 10
              ? 100
              : Math.max(
                  0,
                  Math.min(
                    100,
                    Math.round(
                      ((progress.affinityExp - curFloor) / Math.max(1, nextThreshold - curFloor)) * 100
                    )
                  )
                );

          const cardOutfits = getCelebrityOutfits(celeb);
          const cardPortrait = getCelebrityActivePortrait(state, celeb.id);
          const cardHasMultiOutfit = cardOutfits.length >= 2;
          const cardShowPortrait = Boolean(cardPortrait && !brokenPortraits[cardPortrait]);

          return (
            <div
              key={celeb.id}
              role="button"
              tabIndex={0}
              onClick={() => openDetail(celeb.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openDetail(celeb.id);
                }
              }}
              className={`group relative w-full h-[240px] rounded-2xl overflow-hidden text-left cursor-pointer select-none transition active:scale-[0.98] ${
                isMaxLv && unlocked
                  ? 'border-2 border-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.42)]'
                  : isShowcase && unlocked
                    ? 'border-2 border-rose-300 shadow-[0_0_18px_rgba(251,113,133,0.4)]'
                    : unlocked
                      ? 'border border-rose-200/35 shadow-[0_8px_22px_rgba(0,0,0,0.45)]'
                      : 'border border-white/15 bg-[#0d111d]'
              }`}
            >
              {/* Visual Layer: Portrait or Gradient Crest + Ace Sprite */}
              {cardShowPortrait && cardPortrait ? (
                <img
                  src={cardPortrait}
                  alt={celeb.name}
                  loading="eager"
                  decoding="async"
                  onError={() => markPortraitBroken(cardPortrait)}
                  className="block absolute inset-0 w-full h-full object-cover object-top transition duration-300 group-hover:scale-[1.03]"
                />
              ) : (
                <div
                  className={`absolute inset-0 flex flex-col items-center justify-center pb-10 ${
                    unlocked ? '' : 'opacity-60'
                  }`}
                  style={{
                    background: `radial-gradient(circle at 50% 34%, ${celeb.accentColor}45 0%, rgba(23,20,42,0.92) 56%, rgba(10,13,24,1) 100%)`,
                  }}
                >
                  <div
                    className="w-24 h-24 rounded-full border border-white/15 flex items-center justify-center shadow-inner"
                    style={{
                      background: `radial-gradient(circle, ${celeb.accentColor}30 0%, transparent 72%)`,
                    }}
                  >
                    <PokemonSprite
                      speciesId={celeb.aceSpeciesId}
                      megaId={celeb.aceMegaId}
                      size={72}
                      silhouette={!unlocked}
                    />
                  </div>
                  <span className="mt-1 text-[8.5px] font-bold text-slate-300/80 tracking-wider">
                    {celeb.aceName}
                  </span>
                  {cardPortrait && brokenPortraits[cardPortrait] && (
                    <span className="mt-0.5 px-1.5 py-[1px] rounded bg-rose-500/25 border border-rose-300/35 text-[7.5px] font-bold text-rose-200">
                      立绘加载失败
                    </span>
                  )}
                </div>
              )}

              {/* Subtle Top Vignette */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-[#090d18]/75 to-transparent" />

              {/* Top Overlay Badges */}
              <div className="absolute top-1.5 inset-x-1.5 flex items-start justify-between gap-1">
                <div className="flex flex-col gap-1 items-start min-w-0">
                  {isShowcase && unlocked ? (
                    <span className="px-1.5 py-0.5 rounded-full bg-gradient-to-r from-rose-500/90 to-amber-400/90 text-[#1c0c14] text-[8.5px] font-black shadow">
                      💖看板
                    </span>
                  ) : isChampionCeleb(celeb) ? (
                    <span className="px-1.5 py-0.5 rounded-full bg-amber-400/25 border border-amber-300/70 text-amber-100 text-[8px] font-black flex items-center gap-0.5 backdrop-blur-sm">
                      <Crown className="w-2.5 h-2.5" />
                      {celeb.id.includes('_e4_') ? '天王' : '冠军'}
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.5 rounded-full bg-black/55 border border-white/15 text-slate-200 text-[8px] font-bold backdrop-blur-sm">
                      {REGION_MAP[celeb.regionId].name.replace('地区', '')}
                    </span>
                  )}
                  {cardHasMultiOutfit && (
                    <span className="px-1.5 py-0.5 rounded-full bg-gradient-to-r from-fuchsia-500/80 to-amber-400/80 text-white text-[7.5px] font-black shadow backdrop-blur-sm">
                      {`✨${cardOutfits.length}套`}
                    </span>
                  )}
                  {isAssisting && (
                    <span className="px-1.5 py-0.5 rounded-full bg-rose-500/85 text-white text-[8px] font-black shadow">
                      ⚔️助战
                    </span>
                  )}
                </div>

                {unlocked ? (
                  <span
                    className={`px-1.5 py-0.5 rounded-full border text-[8.5px] font-black tabular-nums backdrop-blur-sm shrink-0 ${
                      isMaxLv
                        ? 'bg-amber-400/90 border-amber-200 text-[#1e1202] shadow-[0_0_10px_rgba(251,191,36,0.7)]'
                        : 'bg-[#120f1e]/80 border-rose-300/60 text-rose-100'
                    }`}
                  >
                    {`♥ Lv.${progress.level}`}
                  </span>
                ) : (
                  <span className="px-1.5 py-0.5 rounded-full bg-black/75 border border-white/20 text-slate-300 text-[8.5px] font-black flex items-center gap-0.5 shrink-0">
                    <Lock className="w-2.5 h-2.5" />
                    未解锁
                  </span>
                )}
              </div>

              {/* Bottom Dark Glass Gradient Overlay */}
              <div className="absolute inset-x-0 bottom-0 pt-10 px-2 pb-2 bg-gradient-to-t from-[#080b14] via-[#090d18]/90 to-transparent">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-black text-white truncate drop-shadow">
                    {celeb.name}
                  </span>
                  <span
                    className="px-1.5 py-[1px] rounded-md text-[7.5px] font-black shrink-0 border border-white/10"
                    style={{ color: spec.color, backgroundColor: spec.bg }}
                  >
                    {spec.label}
                  </span>
                </div>
                <div className="text-[9px] text-rose-100/80 truncate mt-0.5">
                  {celeb.title}
                </div>

                {unlocked ? (
                  <div className="mt-1.5">
                    <div className="flex items-center justify-between text-[8px] font-bold tabular-nums mb-0.5">
                      <span className="text-amber-200 truncate">{celeb.buffLabel}</span>
                      <span className="text-rose-200/80 shrink-0">
                        {isMaxLv ? 'MAX' : `${barPct}%`}
                      </span>
                    </div>
                    <div className="h-1 rounded-full bg-white/12 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isMaxLv
                            ? 'bg-gradient-to-r from-amber-300 via-yellow-200 to-rose-300'
                            : 'bg-gradient-to-r from-rose-400 to-amber-300'
                        }`}
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="mt-1 text-[8px] text-amber-200/85 font-bold truncate">
                    {`🔒 ${celeb.unlockHint}`}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Full-Screen Portrait & Bond Detail Modal */}
      {selectedCeleb && selectedProgress && (() => {
        const spec = getSpecialtyMeta(selectedCeleb.specialty);
        const buffMeta = BUFF_META[selectedCeleb.buffType];
        const perLvPct = getBuffPctPerLevel(selectedCeleb);
        const curPct = selectedUnlocked ? perLvPct * selectedProgress.level : 0;
        const isMaxLv = selectedProgress.level >= 10;
        const nextThreshold = isMaxLv
          ? maxThreshold
          : CELEBRITY_LEVEL_THRESHOLDS[selectedProgress.level] ?? maxThreshold;
        const prevThreshold = CELEBRITY_LEVEL_THRESHOLDS[Math.max(0, selectedProgress.level - 1)] ?? 0;
        const lvExpPct = isMaxLv
          ? 100
          : Math.max(
              0,
              Math.min(
                100,
                Math.round(
                  ((selectedProgress.affinityExp - prevThreshold) /
                    Math.max(1, nextThreshold - prevThreshold)) *
                    100
                )
              )
            );
        const isShowcase = showcaseId === selectedCeleb.id;
        const chattedToday = selectedProgress.chattedDateKey === todayKey;
        const assistUsedToday = selectedProgress.assistUsedDateKey === todayKey;
        const isThisAssisting =
          activeAssist?.celebrityId === selectedCeleb.id && activeAssist.remainingBattles > 0;
        const canSummonAssist =
          selectedUnlocked &&
          selectedProgress.level >= 5 &&
          !assistUsedToday &&
          !isThisAssisting;

        const tapLines = selectedCeleb.quotes.tap;
        const displayedQuote =
          chatBubble && chatBubble.celebId === selectedCeleb.id
            ? chatBubble.text
            : tapLines.length > 0
              ? tapLines[tapIdx % tapLines.length]
              : selectedCeleb.quotes.intro;

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/84 backdrop-blur-sm p-2"
            role="dialog"
            aria-modal="true"
            aria-labelledby="celeb-detail-title"
            onClick={() => setSelectedId(null)}
          >
            <div
              className="w-full max-w-[392px] max-h-[90dvh] flex flex-col rounded-3xl border border-rose-300/40 bg-gradient-to-b from-[#1f162e] via-[#121629] to-[#0a0d18] shadow-[0_24px_64px_rgba(0,0,0,0.85)] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="shrink-0 px-3.5 py-2.5 border-b border-white/10 flex items-center justify-between gap-2 bg-gradient-to-r from-[#291834] via-[#1a1a32] to-[#261c22]">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 id="celeb-detail-title" className="text-sm font-black text-white truncate">
                      {selectedCeleb.name}
                    </h2>
                    <span
                      className="px-1.5 py-[1px] rounded text-[8.5px] font-black shrink-0"
                      style={{ color: spec.color, backgroundColor: spec.bg }}
                    >
                      {spec.label}
                    </span>
                  </div>
                  <div className="text-[10px] text-rose-200/80 truncate">
                    {`${REGION_MAP[selectedCeleb.regionId].name} · ${selectedCeleb.title}`}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {selectedHasPortrait && (
                    <button
                      type="button"
                      onClick={() => setLightboxOpen(true)}
                      className="px-2 py-1 rounded-xl bg-rose-500/25 border border-rose-300/55 text-[10px] font-black text-rose-100 active:scale-95 shrink-0"
                    >
                      🔍 全图
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setLightboxOpen(false);
                      setSelectedId(null);
                    }}
                    aria-label="关闭名人详情"
                    className="w-8 h-8 rounded-xl bg-white/8 border border-white/15 flex items-center justify-center text-slate-300 hover:text-white active:scale-95 shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Detail Modal Prev / Next Character Bar */}
              {filteredList.length > 0 && (
                <div className="shrink-0 px-3 py-1.5 border-b border-white/8 bg-black/30 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={filteredList.length <= 1}
                    onClick={() => stepSelected(-1)}
                    className="px-2.5 py-1 rounded-xl bg-white/8 border border-white/15 text-[10.5px] font-black text-rose-100 active:scale-95 disabled:opacity-35 shrink-0"
                  >
                    ◀ 上一位
                  </button>
                  <span className="text-[10.5px] font-black text-amber-200 tabular-nums">
                    {selectedIdx >= 0
                      ? `${selectedIdx + 1}/${filteredList.length}`
                      : `—/${filteredList.length}`}
                  </span>
                  <button
                    type="button"
                    disabled={filteredList.length <= 1}
                    onClick={() => stepSelected(1)}
                    className="px-2.5 py-1 rounded-xl bg-white/8 border border-white/15 text-[10.5px] font-black text-rose-100 active:scale-95 disabled:opacity-35 shrink-0"
                  >
                    下一位 ▶
                  </button>
                </div>
              )}

              {/* Scrollable Modal Body */}
              <div className="flex-1 overflow-y-auto poke-scroll p-3 flex flex-col gap-2.5">
                {/* Outfit Toggle Pills (when character has 2+ outfits) */}
                {selectedOutfits.length >= 2 && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {selectedOutfits.map((outfit) => {
                      const isActivePreview = selectedEffectiveOutfit?.id === outfit.id;
                      const unlockedOutfit = isCelebrityOutfitUnlocked(
                        state,
                        selectedCeleb.id,
                        outfit.id
                      );
                      const isSelectedOutfit =
                        (state.celebrities?.selectedOutfits?.[selectedCeleb.id] ?? 'default') ===
                          outfit.id ||
                        (!state.celebrities?.selectedOutfits?.[selectedCeleb.id] &&
                          outfit.id === 'default');
                      return (
                        <button
                          key={outfit.id}
                          type="button"
                          onClick={() => {
                            setPreviewOutfitId(outfit.id);
                            if (unlockedOutfit) {
                              onSelectOutfit?.(selectedCeleb.id, outfit.id);
                            }
                          }}
                          className={`flex-1 min-w-0 py-1.5 px-2.5 rounded-xl border text-[10.5px] font-black flex items-center justify-center gap-1 transition active:scale-95 ${
                            isActivePreview
                              ? outfit.id === 'default'
                                ? 'bg-gradient-to-r from-sky-500/30 to-rose-400/25 border-sky-300/75 text-white shadow-[0_0_12px_rgba(56,189,248,0.28)]'
                                : 'bg-gradient-to-r from-fuchsia-500/35 to-amber-400/30 border-amber-300/80 text-amber-50 shadow-[0_0_14px_rgba(251,191,36,0.32)]'
                              : 'bg-black/40 border-white/15 text-slate-300 hover:border-white/30'
                          }`}
                        >
                          <span className="truncate">
                            {outfit.id === 'default'
                              ? `👗 ${outfit.label}`
                              : `✨ ${outfit.label}${unlockedOutfit ? '' : ` · Lv.${outfit.unlockLevel}`}`}
                          </span>
                          {unlockedOutfit && isSelectedOutfit && selectedUnlocked && (
                            <span className="text-[9px] text-emerald-300 shrink-0">✓</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Large Tappable 3/4 Portrait Card */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setChatBubble(null);
                    setTapIdx((prev) => prev + 1);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setChatBubble(null);
                      setTapIdx((prev) => prev + 1);
                    }
                  }}
                  className={`relative w-full h-[380px] shrink-0 rounded-2xl overflow-hidden text-left cursor-pointer select-none border-2 ${
                    isMaxLv && selectedUnlocked
                      ? 'border-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.38)]'
                      : 'border-rose-300/45 shadow-[0_12px_32px_rgba(0,0,0,0.55)]'
                  }`}
                >
                  {selectedHasPortrait && selectedPortraitFile ? (
                    <img
                      key={selectedPortraitFile}
                      src={selectedPortraitFile}
                      alt={
                        selectedEffectiveOutfit
                          ? `${selectedCeleb.name} · ${selectedEffectiveOutfit.label}`
                          : selectedCeleb.name
                      }
                      loading="eager"
                      decoding="async"
                      onError={() => markPortraitBroken(selectedPortraitFile)}
                      className="block w-full h-full object-cover object-top"
                    />
                  ) : (
                    <div
                      className="w-full h-full flex flex-col items-center justify-center pb-16"
                      style={{
                        background: `radial-gradient(circle at 50% 35%, ${selectedCeleb.accentColor}55 0%, rgba(25,20,44,0.94) 55%, rgba(10,12,24,1) 100%)`,
                      }}
                    >
                      <PokemonSprite
                        speciesId={selectedCeleb.aceSpeciesId}
                        megaId={selectedCeleb.aceMegaId}
                        size={128}
                        silhouette={!selectedUnlocked}
                      />
                      {selectedPortraitFile && brokenPortraits[selectedPortraitFile] && (
                        <span className="mt-2 px-2 py-0.5 rounded-full bg-rose-500/25 border border-rose-300/40 text-[9.5px] font-bold text-rose-200">
                          立绘加载失败，已切换至王牌徽章
                        </span>
                      )}
                    </div>
                  )}

                  {/* Top status pills */}
                  <div className="absolute top-2 inset-x-2 flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1 flex-wrap min-w-0">
                      {isShowcase && selectedUnlocked && (
                        <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-rose-400 to-amber-300 text-[#1d0d13] text-[9px] font-black shadow">
                          💖 当前看板娘
                        </span>
                      )}
                      {isThisAssisting && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-500/90 text-white text-[9px] font-black shadow">
                          {`⚔️ 助战剩${activeAssist?.remainingBattles ?? 0}场`}
                        </span>
                      )}
                      {selectedEffectiveOutfit &&
                        selectedEffectiveOutfit.id !== 'default' &&
                        !isCelebrityOutfitUnlocked(
                          state,
                          selectedCeleb.id,
                          selectedEffectiveOutfit.id
                        ) && (
                          <span className="px-2 py-0.5 rounded-full bg-[#1a1026]/88 border border-amber-300/70 text-amber-200 text-[8.5px] font-black shadow backdrop-blur-sm">
                            {`预览中 · 羁绊 Lv.${selectedEffectiveOutfit.unlockLevel} 可设为看板装扮`}
                          </span>
                        )}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full border text-[9.5px] font-black tabular-nums backdrop-blur-sm shrink-0 ${
                        selectedUnlocked
                          ? isMaxLv
                            ? 'bg-amber-400 text-[#1f1202] border-amber-200'
                            : 'bg-black/70 border-rose-300/65 text-rose-100'
                          : 'bg-black/75 border-white/20 text-slate-300'
                      }`}
                    >
                      {selectedUnlocked ? `♥ Lv.${selectedProgress.level}/10` : '🔒 未解锁'}
                    </span>
                  </div>

                  {/* Tappable Dialogue Bubble */}
                  <div className="absolute inset-x-2 bottom-2 rounded-2xl bg-[#0b0e1a]/88 backdrop-blur-md border border-rose-300/35 px-3 py-2 shadow-xl">
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <span className="text-[9px] font-black text-rose-200">
                        {chatBubble && chatBubble.celebId === selectedCeleb.id
                          ? chatBubble.leveledUp
                            ? '🎉 羁绊升级！'
                            : '💬 每日互动'
                          : '轻触立绘切换台词'}
                      </span>
                      {tapLines.length > 0 && (
                        <span className="text-[8.5px] text-amber-200/80 tabular-nums">
                          {`${(tapIdx % tapLines.length) + 1}/${tapLines.length}`}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-bold text-amber-50 leading-snug">
                      {`「${displayedQuote}」`}
                    </p>
                  </div>
                </div>

                {/* Ace Pokémon & Unlock / Bond Bar */}
                <div className="rounded-2xl p-2.5 bg-black/38 border border-white/10 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-slate-900/90 border border-white/12 flex items-center justify-center shrink-0">
                      <PokemonSprite
                        speciesId={selectedCeleb.aceSpeciesId}
                        megaId={selectedCeleb.aceMegaId}
                        size={34}
                        silhouette={!selectedUnlocked}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[9px] font-bold text-slate-400">王牌宝可梦</div>
                      <div className="text-[11px] font-black text-white truncate">
                        {selectedCeleb.aceName}
                      </div>
                    </div>
                  </div>

                  <div className={`px-2 py-1 rounded-xl border text-[9.5px] font-black shrink-0 ${buffMeta.colorClass}`}>
                    {`${buffMeta.icon} 每级+${formatPct(perLvPct)}`}
                  </div>
                </div>

                {/* Personal Aura & Bond Level Progress */}
                {selectedUnlocked ? (
                  <div className="rounded-2xl p-2.5 bg-gradient-to-r from-rose-950/45 via-[#18192e]/80 to-amber-950/35 border border-rose-300/30 flex flex-col gap-2">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-black text-rose-100 tabular-nums">
                        {`♥ 羁绊等级 Lv.${selectedProgress.level}/10`}
                      </span>
                      <span className="font-bold text-amber-200 tabular-nums">
                        {isMaxLv
                          ? '满级 MAX · 永恒羁绊'
                          : `${selectedProgress.affinityExp} / ${nextThreshold} 好感`}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-black/55 border border-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isMaxLv
                            ? 'bg-gradient-to-r from-amber-300 via-yellow-200 to-rose-300'
                            : 'bg-gradient-to-r from-rose-400 via-pink-300 to-amber-300'
                        }`}
                        style={{ width: `${lvExpPct}%` }}
                      />
                    </div>
                    <div className="text-[10px] text-amber-100/90 font-bold">
                      {`专属光环：每级${selectedCeleb.buffLabel} +${formatPct(perLvPct)}，当前已加成 +${formatPct(curPct)}`}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl p-2.5 bg-amber-950/35 border border-amber-400/40 text-[10.5px] font-bold text-amber-200 flex items-center gap-2">
                    <Lock className="w-4 h-4 shrink-0 text-amber-300" />
                    <span>{`解锁条件：${selectedCeleb.unlockHint}`}</span>
                  </div>
                )}

                {/* Unlocked Interactive Controls */}
                {selectedUnlocked && (
                  <div className="flex flex-col gap-2">
                    {/* Free Daily Chat */}
                    <button
                      type="button"
                      disabled={chattedToday}
                      onClick={() => handleChatClick(selectedCeleb)}
                      className={`w-full py-2.5 px-3 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition active:scale-[0.98] ${
                        chattedToday
                          ? 'bg-slate-900/70 border-white/10 text-slate-400 cursor-not-allowed'
                          : 'bg-gradient-to-r from-rose-500/35 via-pink-400/30 to-amber-400/30 border-rose-300/70 text-rose-50 shadow-[0_0_16px_rgba(251,113,133,0.22)]'
                      }`}
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      {chattedToday ? '✓ 今日已互动' : '💬 每日互动 (+30好感)'}
                    </button>

                    {/* 3 Gift Buttons */}
                    <div className="grid grid-cols-3 gap-1.5">
                      {GIFT_META.map((gift) => {
                        const isFav = selectedCeleb.favoriteGift === gift.kind;
                        const affordable = canAffordGift(gift.kind);
                        return (
                          <button
                            key={gift.kind}
                            type="button"
                            disabled={!affordable}
                            onClick={() => handleGiftClick(selectedCeleb.id, gift.kind)}
                            className={`relative rounded-xl p-2 border flex flex-col items-center gap-0.5 transition active:scale-95 disabled:opacity-35 ${
                              isFav
                                ? 'bg-gradient-to-b from-amber-400/24 to-rose-500/16 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.26)]'
                                : 'bg-black/40 border-white/12 text-slate-200'
                            }`}
                          >
                            {isFav && (
                              <span className="absolute -top-2 px-1.5 py-[1px] rounded-full bg-amber-400 text-[#1d1103] text-[8px] font-black shadow">
                                最爱×2
                              </span>
                            )}
                            <span className="text-base leading-none mt-0.5">{gift.icon}</span>
                            <span className="text-[10px] font-black text-white">{gift.label}</span>
                            <span className="text-[8.5px] font-bold text-slate-300/85 tabular-nums">
                              {getGiftOwnedLabel(gift.kind)}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Showcase & Ace Assist */}
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSetShowcase(isShowcase ? null : selectedCeleb.id)}
                        className={`py-2 px-2 rounded-xl border text-[10.5px] font-black transition active:scale-95 ${
                          isShowcase
                            ? 'bg-rose-500/28 border-rose-300 text-rose-100'
                            : 'bg-gradient-to-r from-rose-500/20 to-amber-400/20 border-rose-300/50 text-amber-100'
                        }`}
                      >
                        {isShowcase ? '取消看板' : '💖 设为看板娘'}
                      </button>

                      <button
                        type="button"
                        disabled={!canSummonAssist}
                        onClick={() => onSummonAssist(selectedCeleb.id)}
                        className={`py-2 px-2 rounded-xl border text-[10px] font-black flex flex-col items-center justify-center leading-tight transition active:scale-95 disabled:opacity-45 ${
                          isThisAssisting
                            ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                            : canSummonAssist
                              ? 'bg-purple-500/25 border-purple-300/65 text-purple-100'
                              : 'bg-slate-900/70 border-white/12 text-slate-400'
                        }`}
                      >
                        <span className="flex items-center gap-0.5">
                          <Swords className="w-3 h-3" />
                          {isThisAssisting
                            ? `助战中(剩${activeAssist?.remainingBattles ?? 0}场)`
                            : assistUsedToday
                              ? '今日已助战'
                              : '王牌助战'}
                        </span>
                        <span className="text-[8px] font-bold opacity-85 mt-0.5">
                          Lv.5解锁 · 5场伤害+22%
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Unlocked & Preview Quotes */}
                <div className="rounded-2xl p-2.5 bg-black/38 border border-white/10 flex flex-col gap-1.5">
                  <div className="text-[10px] font-black text-rose-200 flex items-center gap-1">
                    <Heart className="w-3 h-3 text-rose-300" />
                    羁绊物语
                  </div>

                  <div className="rounded-xl p-2 bg-white/4 border border-white/8 text-[10px]">
                    <div className="text-[8.5px] font-black text-amber-200 mb-0.5">初次相遇</div>
                    <div className="text-slate-100 leading-snug">{`「${selectedCeleb.quotes.intro}」`}</div>
                  </div>

                  {(
                    [
                      { lv: 3, label: 'Lv.3 默契初成', text: selectedCeleb.quotes.lv3 },
                      { lv: 6, label: 'Lv.6 心意相通', text: selectedCeleb.quotes.lv6 },
                      { lv: 10, label: 'Lv.10 永恒羁绊', text: selectedCeleb.quotes.lv10 },
                    ] as const
                  ).map((q) => {
                    const reached = selectedUnlocked && selectedProgress.level >= q.lv;
                    return (
                      <div
                        key={q.lv}
                        className={`rounded-xl p-2 border text-[10px] transition ${
                          reached
                            ? q.lv === 10
                              ? 'bg-gradient-to-r from-amber-500/18 to-rose-500/16 border-amber-300/55 text-amber-50'
                              : 'bg-rose-500/10 border-rose-300/35 text-rose-50'
                            : 'bg-black/35 border-white/6 text-slate-500 opacity-65'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[8.5px] font-black mb-0.5">
                          <span className={reached ? 'text-amber-200' : 'text-slate-400'}>
                            {q.label}
                          </span>
                          <span>{reached ? '✓ 已解锁' : `🔒 Lv.${q.lv}解锁`}</span>
                        </div>
                        <div className="leading-snug">{`「${q.text}」`}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Full-Screen Unobstructed Portrait Lightbox */}
      {lightboxOpen && selectedCeleb && selectedPortraitFile && (() => {
        const currentArt = artIdx >= 0 ? allArtworks[artIdx] : null;
        const displayName = currentArt ? currentArt.celeb.name : selectedCeleb.name;
        const displayOutfitLabel = currentArt
          ? currentArt.outfitLabel
          : selectedEffectiveOutfit?.label ?? '常服';
        const displayFile = currentArt ? currentArt.portraitFile : selectedPortraitFile;
        const displayHasPortrait = !brokenPortraits[displayFile];
        return (
        <div
          className="fixed inset-0 z-[60] bg-black/95 flex flex-col items-center justify-center p-3 gap-2.5"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxOpen(false)}
        >
          {displayHasPortrait ? (
            <img
              key={displayFile}
              src={displayFile}
              alt={`${displayName} · ${displayOutfitLabel}`}
              loading="eager"
              decoding="async"
              onError={() => markPortraitBroken(displayFile)}
              className="w-full max-w-[392px] max-h-[78dvh] object-contain rounded-2xl shadow-2xl border border-rose-300/35"
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <div
              className="w-full max-w-[392px] h-[360px] rounded-2xl border border-rose-300/35 flex flex-col items-center justify-center gap-2 shadow-2xl"
              style={{
                background: `radial-gradient(circle at 50% 38%, ${selectedCeleb.accentColor}55 0%, rgba(25,20,44,0.94) 58%, rgba(10,12,24,1) 100%)`,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <PokemonSprite
                speciesId={selectedCeleb.aceSpeciesId}
                megaId={selectedCeleb.aceMegaId}
                size={132}
                silhouette={!selectedUnlocked}
              />
              <span className="px-2.5 py-0.5 rounded-full bg-rose-500/25 border border-rose-300/40 text-[10px] font-bold text-rose-200">
                立绘加载失败
              </span>
            </div>
          )}
          <div
            className="text-xs font-black text-rose-100 text-center truncate max-w-[380px]"
            onClick={(e) => e.stopPropagation()}
          >
            {`${displayName} · ${displayOutfitLabel}`}
          </div>
          <div
            className="w-full max-w-[392px] flex items-center justify-between gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              disabled={allArtworks.length === 0 || (allArtworks.length === 1 && artIdx !== -1)}
              onClick={() => stepLightboxArtwork(-1)}
              className="px-2.5 py-1.5 rounded-full bg-white/12 border border-white/25 text-[11px] font-black text-rose-100 active:scale-95 disabled:opacity-35 shrink-0"
            >
              ◀ 上一张
            </button>
            <span className="text-[11px] font-black text-amber-200 tabular-nums shrink-0">
              {artIdx >= 0
                ? `${artIdx + 1}/${allArtworks.length}`
                : `0/${allArtworks.length}`}
            </span>
            <button
              type="button"
              disabled={allArtworks.length === 0 || (allArtworks.length === 1 && artIdx !== -1)}
              onClick={() => stepLightboxArtwork(1)}
              className="px-2.5 py-1.5 rounded-full bg-white/12 border border-white/25 text-[11px] font-black text-rose-100 active:scale-95 disabled:opacity-35 shrink-0"
            >
              下一张 ▶
            </button>
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              className="px-2.5 py-1.5 rounded-full bg-rose-500/25 border border-rose-300/45 text-[11px] font-bold text-white active:scale-95 shrink-0"
            >
              收起全图
            </button>
          </div>
        </div>
        );
      })()}
    </div>
  );
}
