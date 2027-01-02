import { BookOpen, CloudDownload, Download, RefreshCw, Settings, ShoppingBag, Sparkles, Star, Upload, Volume2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  BALLS,
  BERRIES,
  BERRY_ORDER,
} from '../data/items';
import { POKEDEX } from '../data/pokedex';
import { REGIONS } from '../data/regions';
import {
  countRegionDex,
  countTotalDex,
  getPokedexMilestoneBonus,
} from '../engine/stats';
import { EXP_CANDY_TIERS, type ExpCandyTierId } from '../engine/candyFactory';
import { ItemIcon } from './AssetIcons';
import { countClaimableCelebrityDailyGifts } from '../engine/celebrities';
import { playVolumePreviewSfx, setMasterVolume } from '../engine/soundFx';
import { exportSaveCode, exportSaveJson } from '../engine/storage';
import {
  getAppInfo,
  saveUpdateConfig,
  triggerCheckUpdate,
  triggerDownloadAndInstall,
  type UpdateCheckResult,
} from '../engine/updater';
import type {
  AutoCatchSettings,
  BallId,
  BerryId,
  CelebrityGiftKind,
  GameState,
  RaidJumpTarget,
  RegionId,
  UpgradeId,
  WeatherType,
} from '../types/game';
import { CandyFactoryPanel } from './CandyFactoryPanel';
import { CelebrityDexPanel } from './CelebrityDexPanel';
import { PokedexDetailModal } from './PokedexDetailModal';
import { PokeballIcon, PokemonSprite } from './PokemonSprite';

export type ShopSubTab = 'shop' | 'candy' | 'dex' | 'celebrity' | 'settings';

interface ShopDexTabProps {
  state: GameState;
  subTab?: ShopSubTab;
  onChangeSubTab?: (t: ShopSubTab) => void;
  updateCheck: UpdateCheckResult | null;
  updateChecking: boolean;
  downloadProgress: { percent: number; text: string } | null;
  updateMessage: string | null;
  onStartCheckUpdate: () => void;
  onToggleSound: () => void;
  onSetSoundVolume: (vol: number) => void;
  onToggleReducedBattleVfx?: () => void;
  onRenameTrainer: (name: string) => void;
  onBuyBall?: (ballId: BallId, qty: number) => void;
  onBuyBerry: (berryId: BerryId, qty: number) => void;
  onActivateBerry: (berryId: BerryId) => void;
  onToggleAutoRefillBerry?: () => void;
  onToggleAutoBuyBerry?: () => void;
  onBuyExpCandy?: (qty: number) => void;
  onBuyTieredExpCandy?: (tier: ExpCandyTierId, qty: number) => void;
  onBuyUpgrade?: (id: UpgradeId) => void;
  onUpgradeFactory: (kind: 'speed' | 'storage') => void;
  onFeedCandy: (uid: string, candyType: 'rare' | 'exp') => void;
  onFeedCandyBulk?: (uid: string, candyType: 'rare' | 'exp') => void;
  onUpdateState?: (nextState: GameState) => void;
  onUpdateAutoCatch: (patch: Partial<AutoCatchSettings>) => void;
  onImportSave: (code: string) => boolean;
  onImportSaveJson?: (rawText: string) => boolean;
  onResetSave: () => void;
  onSimulateOffline: () => void;
  onTravelRoute?: (routeId: string) => void;
  onTrackPokemon?: (routeId: string, speciesId: number, requiredWeather?: WeatherType) => void;
  onOpenRaids?: (target?: RaidJumpTarget) => void;
  onOpenTrainerCard?: () => void;
  onToggleRegionLock?: () => void;
  onGiftCelebrity?: (celebId: string, giftKind: CelebrityGiftKind) => void;
  onSummonCelebrityAssist?: (celebId: string) => void;
  onSelectCelebrityOutfit?: (celebId: string, outfitId: string) => void;
  onClaimAllCelebrityGifts?: () => void;
  onCraftSupremeGem?: () => void;
  onShatterGem?: () => void;
  onCraftShardsCandy?: () => void;
}

export function ShopDexTab({
  state,
  subTab,
  onChangeSubTab,
  updateCheck,
  updateChecking,
  downloadProgress,
  updateMessage,
  onStartCheckUpdate,
  onToggleSound,
  onSetSoundVolume,
  onToggleReducedBattleVfx,
  onRenameTrainer,
  onBuyBall,
  onBuyBerry,
  onActivateBerry,
  onToggleAutoRefillBerry,
  onToggleAutoBuyBerry,
  onBuyExpCandy,
  onBuyTieredExpCandy,
  onUpgradeFactory,
  onFeedCandy,
  onFeedCandyBulk,
  onUpdateState,
  onUpdateAutoCatch,
  onImportSave,
  onImportSaveJson,
  onResetSave,
  onSimulateOffline,
  onTravelRoute,
  onTrackPokemon,
  onOpenRaids,
  onOpenTrainerCard,
  onToggleRegionLock,
  onGiftCelebrity,
  onSummonCelebrityAssist,
  onSelectCelebrityOutfit,
  onClaimAllCelebrityGifts,
}: ShopDexTabProps) {
  const [internalSub, setInternalSub] = useState<ShopSubTab>('shop');
  const sub = subTab ?? internalSub;
  const setSub = (t: ShopSubTab) => {
    setInternalSub(t);
    onChangeSubTab?.(t);
  };
  const [dexRegion, setDexRegion] = useState<RegionId>('kanto');
  const [dexFilter, setDexFilter] = useState<'all' | 'uncaught' | 'shiny'>('all');
  const [detailSpeciesId, setDetailSpeciesId] = useState<number | null>(null);
  const [saveCodeInput, setSaveCodeInput] = useState('');
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState(state.trainerName);
  const [repoSource, setRepoSource] = useState(() => getAppInfo().source);
  const appInfo = getAppInfo();

  useEffect(() => {
    setNameInput(state.trainerName);
  }, [state.trainerName]);

  const totalDex = countTotalDex(state);
  const claimableCelebGifts = countClaimableCelebrityDailyGifts(state);
  const dexMilestone = getPokedexMilestoneBonus(state);
  const dexMilestonePct =
    dexMilestone.nextThreshold && dexMilestone.nextThreshold > 0
      ? Math.min(100, Math.round((dexMilestone.caught / dexMilestone.nextThreshold) * 100))
      : 100;
  const activeRegDef = REGIONS.find((r) => r.id === dexRegion) ?? REGIONS[0];
  const regDex = countRegionDex(state, dexRegion);

  const dexIds = useMemo(() => {
    const out: number[] = [];
    for (let id = activeRegDef.dexStart; id <= activeRegDef.dexEnd; id++) {
      const rec = state.pokedex[id];
      if (dexFilter === 'uncaught' && rec?.caught) continue;
      if (dexFilter === 'shiny' && !rec?.shinyCaught) continue;
      out.push(id);
    }
    return out;
  }, [activeRegDef, dexFilter, state.pokedex]);

  return (
    <div className="flex flex-col gap-3 p-3 pb-4">
      {/* 5 Sub-Tabs */}
      <div className="sticky top-0 z-20 bg-[#0b101b]/95 backdrop-blur-md py-1 -mx-2.5 px-2.5">
        <div className="grid grid-cols-5 gap-1 p-1 rounded-2xl bg-slate-900/90 border border-white/10">
          <button
            type="button"
            onClick={() => setSub('shop')}
            className={`py-2 px-0.5 rounded-xl text-[9.5px] font-black flex items-center justify-center gap-0.5 whitespace-nowrap ${
              sub === 'shop' ? 'bg-amber-400/22 border border-amber-400/55 text-amber-100' : 'text-slate-400'
            }`}
          >
            <ShoppingBag className="w-2.5 h-2.5 shrink-0" />
            商店
          </button>
          <button
            type="button"
            onClick={() => setSub('candy')}
            className={`py-2 px-0.5 rounded-xl text-[9.5px] font-black flex items-center justify-center gap-0.5 whitespace-nowrap ${
              sub === 'candy' ? 'bg-pink-500/22 border border-pink-400/55 text-pink-100' : 'text-slate-400'
            }`}
          >
            🍬糖果
          </button>
          <button
            type="button"
            onClick={() => setSub('dex')}
            title={`全国图鉴 ${totalDex.caught}/${totalDex.total}`}
            className={`py-2 px-0.5 rounded-xl text-[9.5px] font-black flex items-center justify-center gap-0.5 whitespace-nowrap ${
              sub === 'dex' ? 'bg-sky-500/22 border border-sky-400/55 text-sky-100' : 'text-slate-400'
            }`}
          >
            <BookOpen className="w-2.5 h-2.5 shrink-0" />
            图鉴
          </button>
          <button
            type="button"
            onClick={() => setSub('celebrity')}
            className={`relative py-2 px-0.5 rounded-xl text-[9.5px] font-black flex items-center justify-center gap-0.5 whitespace-nowrap ${
              sub === 'celebrity'
                ? 'bg-gradient-to-r from-rose-500/30 to-amber-400/25 border border-rose-300/65 text-rose-100 shadow-[0_0_12px_rgba(251,113,133,0.22)]'
                : 'text-slate-400'
            }`}
          >
            <Star className="w-2.5 h-2.5 shrink-0 text-amber-300" />
            名人
            {claimableCelebGifts > 0 && (
              <span
                className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-400 animate-pulse shadow-[0_0_6px_rgba(251,191,36,0.9)]"
                aria-label={`${claimableCelebGifts}位名人回礼可领`}
              />
            )}
          </button>
          <button
            type="button"
            onClick={() => setSub('settings')}
            className={`py-2 px-0.5 rounded-xl text-[9.5px] font-black flex items-center justify-center gap-0.5 whitespace-nowrap ${
              sub === 'settings' ? 'bg-purple-500/22 border border-purple-400/55 text-purple-100' : 'text-slate-400'
            }`}
          >
            <Settings className="w-2.5 h-2.5 shrink-0" />
            设置
          </button>
        </div>
      </div>

      {/* ===== CELEBRITY DEX & BOND ===== */}
      {sub === 'celebrity' && (
        <CelebrityDexPanel
          state={state}
          onGift={(celebId, giftKind) => onGiftCelebrity?.(celebId, giftKind)}
          onSummonAssist={(celebId) => onSummonCelebrityAssist?.(celebId)}
          onSelectOutfit={onSelectCelebrityOutfit}
          onClaimAllCelebrityGifts={onClaimAllCelebrityGifts}
        />
      )}

      {/* ===== CANDY FACTORY & SHINY AURA ===== */}
      {sub === 'candy' && (
        <CandyFactoryPanel
          state={state}
          onUpgradeFactory={onUpgradeFactory}
          onFeedCandy={onFeedCandy}
          onFeedCandyBulk={onFeedCandyBulk}
          onUpdateState={onUpdateState}
        />
      )}

      {/* ===== SHOP & TRAINER UPGRADES ===== */}
      {sub === 'shop' && (
        <>
          {/* Pokéballs */}
          <section className="poke-card rounded-2xl p-2.5 flex flex-col gap-2">
            <div className="text-xs font-black text-amber-200">🔴 精灵球补给</div>
            {(() => {
              const b = BALLS.master;
              const qty = state.balls.master ?? 0;
              const price1 = 220;
              const can1 = state.stardust >= price1 && Boolean(onBuyBall);
              return (
                <div className="p-2 rounded-xl bg-gradient-to-r from-purple-950/60 via-slate-900/80 to-fuchsia-950/50 border border-purple-400/40 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <PokeballIcon ballId="master" size={28} />
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
                        <span>🔮 {b.name}（星尘兑换）</span>
                        <span className="text-[10px] text-purple-200 tabular-nums">持有 {qty}</span>
                      </div>
                      <div className="text-[9.5px] text-slate-300 truncate">{b.desc}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!can1}
                    onClick={() => onBuyBall?.('master', 1)}
                    className="px-2.5 py-1.5 min-h-[30px] rounded-xl bg-gradient-to-r from-purple-500/40 to-fuchsia-500/40 border border-purple-300/60 disabled:opacity-35 text-[10px] font-black text-purple-100 tabular-nums shrink-0 active:scale-95"
                  >
                    兑换 ({price1}星尘)
                  </button>
                </div>
              );
            })()}
          </section>

          {/* Authentic 4-tier PokéCatch EXP Candy Shop */}
          <section className="poke-card rounded-2xl p-2.5 flex flex-col gap-2">
            <div className="text-xs font-black text-cyan-200 flex items-center gap-1.5">
              <ItemIcon itemKey="exp-candy-big" fallback="🍭" size={16} />
              <span>经验糖果商店</span>
            </div>
            <div className="flex flex-col gap-1.5">
              {(['s', 'm', 'xl', 'big'] as const).map((tier) => {
                const def = EXP_CANDY_TIERS[tier];
                const badgeCount = state.defeatedGymIds?.length ?? 0;
                const unlocked = badgeCount >= def.requiredBadges;
                const stock =
                  tier === 's'
                    ? (state.candyFactory?.expCandiesS ?? 0)
                    : tier === 'm'
                      ? (state.candyFactory?.expCandiesM ?? 0)
                      : tier === 'xl'
                        ? (state.candyFactory?.expCandiesXL ?? 0)
                        : (state.candyFactory?.expCandiesBig ?? 0);
                return (
                  <div
                    key={tier}
                    className="p-2 rounded-xl bg-black/35 border border-white/8 flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <ItemIcon itemKey={def.iconKey} fallback="🍭" size={22} />
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
                            <span>{def.name}</span>
                            <span className="text-[10px] text-sky-300 tabular-nums">持有 {stock}</span>
                          </div>
                          <div className="text-[9.5px] text-slate-400 tabular-nums">
                            {unlocked
                              ? `+${def.exp.toLocaleString()} EXP · ${def.price.toLocaleString()} 金/颗`
                              : `击败 ${def.requiredBadges} 座道馆解锁（${badgeCount}/${def.requiredBadges}）`}
                          </div>
                        </div>
                      </div>
                    </div>
                    {unlocked && (
                      <div className="grid grid-cols-3 gap-1">
                        {([1, 10, 50] as const).map((qty) => {
                          const cost = def.price * qty;
                          return (
                            <button
                              key={qty}
                              type="button"
                              disabled={state.coins < cost}
                              onClick={() => {
                                if (onBuyTieredExpCandy) onBuyTieredExpCandy(tier, qty);
                                else onBuyExpCandy?.(qty);
                              }}
                              className="py-1 px-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/50 disabled:opacity-35 text-[9.5px] font-black text-cyan-100 tabular-nums active:scale-95"
                            >
                              {qty === 1 ? `买1` : `×${qty}`} ({cost >= 10000 ? `${(cost / 10000).toFixed(cost % 10000 === 0 ? 0 : 1)}万` : cost.toLocaleString()})
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Berries */}
          <section className="poke-card rounded-2xl p-2.5">
            <div className="flex items-center justify-between gap-1.5 flex-wrap mb-2">
              <div className="text-xs font-black text-emerald-200">🍓 狙击树果</div>
              <div className="flex items-center gap-1">
                {onToggleAutoRefillBerry && (
                  <button
                    type="button"
                    onClick={onToggleAutoRefillBerry}
                    className={`px-2 py-0.5 rounded-lg border text-[9px] font-black active:scale-95 whitespace-nowrap ${
                      state.autoRefillBerry
                        ? 'bg-emerald-500/22 border-emerald-400/60 text-emerald-100'
                        : 'bg-slate-800/80 border-white/15 text-slate-300'
                    }`}
                  >
                    {`🔁自动续吃:${state.autoRefillBerry ? '开' : '关'}`}
                  </button>
                )}
                {onToggleAutoBuyBerry && (
                  <button
                    type="button"
                    onClick={onToggleAutoBuyBerry}
                    className={`px-2 py-0.5 rounded-lg border text-[9px] font-black active:scale-95 whitespace-nowrap ${
                      state.autoBuyBerry
                        ? 'bg-amber-400/25 border-amber-300/65 text-amber-100'
                        : 'bg-slate-800/80 border-white/15 text-slate-300'
                    }`}
                  >
                    {`🛒没了自动买:${state.autoBuyBerry ? '开' : '关'}`}
                  </button>
                )}
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              {BERRY_ORDER.map((bid) => {
                const b = BERRIES[bid];
                const qty = state.berries[bid] ?? 0;
                return (
                  <div
                    key={bid}
                    className="p-2 rounded-xl bg-black/35 border border-white/8 flex flex-col gap-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-extrabold text-white flex items-center gap-1 flex-wrap">
                          <span>{b.icon}</span>
                          <span>{b.name}</span>
                          <span className="text-[10px] text-sky-300 tabular-nums">持有 {qty}</span>
                        </div>
                        <div className="text-[9.5px] text-slate-400 leading-snug">{b.desc}</div>
                      </div>
                      {qty > 0 && (
                        <button
                          type="button"
                          onClick={() => onActivateBerry(bid)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-[9.5px] font-bold text-emerald-200 shrink-0 active:scale-95"
                        >
                          使用
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      <button
                        type="button"
                        disabled={state.coins < b.price}
                        onClick={() => onBuyBerry(bid, 1)}
                        className="py-1 px-1.5 rounded-lg bg-amber-400/20 border border-amber-400/50 disabled:opacity-35 text-[9.5px] font-bold text-amber-200 tabular-nums active:scale-95"
                      >
                        买1 ({b.price}金)
                      </button>
                      <button
                        type="button"
                        disabled={state.coins < b.price * 5}
                        onClick={() => onBuyBerry(bid, 5)}
                        className="py-1 px-1.5 rounded-lg bg-amber-400/20 border border-amber-400/50 disabled:opacity-35 text-[9.5px] font-bold text-amber-200 tabular-nums active:scale-95"
                      >
                        ×5 ({b.price * 5}金)
                      </button>
                      <button
                        type="button"
                        disabled={state.coins < b.price * 20}
                        onClick={() => onBuyBerry(bid, 20)}
                        className="py-1 px-1.5 rounded-lg bg-amber-400/25 border border-amber-400/60 disabled:opacity-35 text-[9.5px] font-black text-amber-100 tabular-nums active:scale-95"
                      >
                        ×20 ({b.price * 20}金)
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Note: v5.0.0 removed non-original Permanent Upgrade Shop (coins/stardust auto-refunded on load) */}
        </>
      )}

      {/* ===== REGIONAL POKEDEX ===== */}
      {sub === 'dex' && (
        <section className="poke-card rounded-2xl p-2.5 flex flex-col gap-2">
          {/* Pokedex Milestone & Shiny Charm Card */}
          <div
            className={`rounded-2xl p-2.5 border flex flex-col gap-2 ${
              dexMilestone.hasShinyCharm
                ? 'bg-gradient-to-br from-amber-500/18 via-purple-500/14 to-slate-950/80 border-amber-300/65 shadow-[0_0_18px_rgba(251,191,36,0.22)]'
                : 'bg-gradient-to-br from-sky-500/12 via-slate-900/80 to-purple-500/12 border-sky-400/35'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-black text-amber-100 truncate">
                  📖 图鉴里程碑 & ✨ 闪耀护符
                </div>
                <div className="text-[9.5px] font-bold text-slate-300 tabular-nums mt-0.5">
                  当前：{dexMilestone.currentTierLabel}（{dexMilestone.caught}
                  {dexMilestone.nextThreshold ? `/${dexMilestone.nextThreshold}` : ' · 已全满'}）
                </div>
              </div>
              {dexMilestone.hasShinyCharm && (
                <span className="px-2 py-0.5 rounded-full bg-amber-400/25 border border-amber-300 text-[9px] font-black text-amber-100 shadow-[0_0_10px_rgba(251,191,36,0.45)] animate-pulse shrink-0 whitespace-nowrap">
                  ✨ 闪耀护符已激活
                </span>
              )}
            </div>

            <div className="h-2 rounded-full bg-black/55 border border-white/10 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  dexMilestone.hasShinyCharm
                    ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-fuchsia-400'
                    : 'bg-gradient-to-r from-sky-400 to-amber-300'
                }`}
                style={{ width: `${dexMilestonePct}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-1 text-[9px] font-bold tabular-nums">
              <div className="rounded-lg bg-black/35 border border-white/8 px-1.5 py-1 text-center text-emerald-200">
                捕获 +{dexMilestone.catchBonusPct}%
              </div>
              <div className="rounded-lg bg-black/35 border border-white/8 px-1.5 py-1 text-center text-amber-200">
                金/经 ×{dexMilestone.coinExpMult.toFixed(2)}
              </div>
              <div className="rounded-lg bg-black/35 border border-white/8 px-1.5 py-1 text-center text-fuchsia-200">
                闪光 ×{dexMilestone.shinyMult.toFixed(2)}
              </div>
            </div>

            {dexMilestone.tiers.length > 0 && (
              <div className="flex items-center gap-1 overflow-x-auto poke-scroll pb-0.5">
                {dexMilestone.tiers.map((tier) => (
                  <div
                    key={tier.count}
                    title={`${tier.label}：${tier.rewardDesc}`}
                    className={`shrink-0 px-1.5 py-1 rounded-lg border text-[8.5px] font-bold tabular-nums ${
                      tier.unlocked
                        ? 'bg-amber-400/20 border-amber-300/60 text-amber-100'
                        : 'bg-black/30 border-white/10 text-slate-400'
                    }`}
                  >
                    {tier.unlocked ? '✓' : '🔒'} {tier.count} {tier.label}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <div className="font-black text-white">
                全国图鉴 {totalDex.caught}/{totalDex.total} · ✨闪光 {totalDex.shiny}
              </div>
              <div className="text-[9.5px] text-amber-300 font-bold">
                集齐单地区 → 该地区闪光率 ×2!
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenTrainerCard?.()}
              className="px-2 py-1 rounded-xl bg-amber-400/20 border border-amber-400/55 text-[10px] font-black text-amber-200 shrink-0 active:scale-95"
            >
              🪪 训练家名片
            </button>
          </div>

          <div className="text-[9.5px] text-sky-300/90 font-semibold">
            点击任意宝可梦查看出没路线/进化链
          </div>

          <div className="grid grid-cols-4 gap-1">
            {REGIONS.map((r) => {
              const d = countRegionDex(state, r.id);
              const act = dexRegion === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setDexRegion(r.id)}
                  className={`py-1 px-1 rounded-lg border text-[9px] font-bold leading-tight text-center ${
                    act
                      ? 'bg-sky-500/25 border-sky-400 text-sky-100'
                      : 'bg-black/35 border-white/8 text-slate-400'
                  }`}
                >
                  <div className="truncate">{r.name.replace('地区', '')}</div>
                  <div className="text-[8px] tabular-nums opacity-85">{d.caught}/{d.total}</div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-1 text-[10px]">
            <div className="flex gap-1">
              {(
                [
                  ['all', `全部(${regDex.total})`],
                  ['uncaught', `未收录(${regDex.total - regDex.caught})`],
                  ['shiny', `✨闪光(${regDex.shiny})`],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setDexFilter(k)}
                  className={`px-2 py-0.5 rounded-lg border font-bold ${
                    dexFilter === k
                      ? 'bg-amber-400/20 border-amber-400/55 text-amber-200'
                      : 'bg-black/30 border-white/8 text-slate-400'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-5 gap-1.5 max-h-[430px] overflow-y-auto poke-scroll">
            {dexIds.map((id) => {
              const rec = state.pokedex[id];
              const caught = Boolean(rec?.caught);
              const shinyCaught = Boolean(rec?.shinyCaught);
              const sp = POKEDEX[id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setDetailSpeciesId(id)}
                  className={`p-1 rounded-xl border flex flex-col items-center transition active:scale-95 hover:border-sky-400/60 ${
                    shinyCaught
                      ? 'bg-amber-400/15 border-amber-400/60'
                      : caught
                        ? 'bg-slate-800/70 border-white/12'
                        : 'bg-black/35 border-white/5 opacity-60'
                  }`}
                >
                  <PokemonSprite
                    speciesId={id}
                    shiny={shinyCaught}
                    silhouette={!caught}
                    size={40}
                  />
                  <span className="text-[8px] text-slate-300 truncate max-w-full leading-tight">
                    {caught ? sp?.name : `#${id}`}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* ===== AUTO-CATCH SETTINGS & SAVE BACKUP ===== */}
      {sub === 'settings' && (
        <>
          <section className="poke-card rounded-2xl p-3 flex flex-col gap-2 text-xs">
            <div className="font-black text-sky-200">👤 训练家名称</div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={nameInput}
                maxLength={14}
                onChange={(e) => setNameInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && nameInput.trim()) {
                    onRenameTrainer(nameInput);
                    setSaveMsg('已更新训练家名称！');
                  }
                }}
                placeholder="输入新的训练家名称"
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-black/50 border border-white/10 text-[11px] font-bold text-white"
              />
              <button
                type="button"
                disabled={!nameInput.trim() || nameInput.trim().slice(0, 14) === state.trainerName}
                onClick={() => {
                  onRenameTrainer(nameInput);
                  setSaveMsg('已更新训练家名称！');
                }}
                className="px-3 py-1.5 rounded-xl bg-sky-500/20 border border-sky-400/50 disabled:opacity-35 text-[10.5px] font-bold text-sky-200 shrink-0 active:scale-95"
              >
                修改名称
              </button>
            </div>
            <button
              type="button"
              onClick={() => onOpenTrainerCard?.()}
              className="w-full py-2 rounded-xl bg-amber-400/18 border border-amber-400/50 text-[11px] font-black text-amber-200 active:scale-95"
            >
              🪪 查看训练家名片 & 48 徽章墙
            </button>
            <label className="pt-1.5 border-t border-white/10 flex items-center justify-between gap-2 cursor-pointer text-[11px] text-slate-200">
              <span>🔒 硬核地区锁宠（通卡洛斯前仅限本地区宠出战）</span>
              <input
                type="checkbox"
                checked={Boolean(state.hardcoreRegionLock)}
                onChange={() => onToggleRegionLock?.()}
              />
            </label>
          </section>

          <section className="poke-card rounded-2xl p-3 flex flex-col gap-2 text-xs">
            <div className="font-black text-amber-200">☁️ 在线自动更新 & 音效</div>
            <div className="flex items-center justify-between text-[11px] text-slate-300">
              <span>当前版本</span>
              <span className="font-bold text-amber-300 tabular-nums">
                v{appInfo.versionName} (code {appInfo.versionCode})
              </span>
            </div>
            <label className="flex items-center justify-between gap-2 cursor-pointer text-[11px] text-slate-200">
              <span className="flex items-center gap-1">
                <Volume2 className="w-3.5 h-3.5 text-sky-300" />
                启用宝可梦战斗/抓捕/闪光音效
              </span>
              <input type="checkbox" checked={state.soundEnabled} onChange={onToggleSound} />
            </label>
            {onToggleReducedBattleVfx && (
              <label className="flex items-center justify-between text-[11px] text-slate-300">
                <span className="flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  ✨ 战斗技能特效：{state.reducedBattleVfx ? '精简（省电）' : '完整（像素动画）'}
                </span>
                <input
                  type="checkbox"
                  checked={!state.reducedBattleVfx}
                  onChange={onToggleReducedBattleVfx}
                />
              </label>
            )}
            <div className="flex flex-col gap-1.5 rounded-xl bg-black/35 border border-white/8 p-2">
              <div className="flex items-center justify-between text-[10.5px]">
                <span className="font-bold text-slate-300">音效音量</span>
                <span className="font-black text-amber-300 tabular-nums">
                  {Math.round((state.soundEnabled ? state.soundVolume : 0) * 100)}%
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={Math.round((state.soundEnabled ? state.soundVolume : 0) * 100)}
                  onChange={(e) => onSetSoundVolume(Number(e.target.value) / 100)}
                  aria-label="设置页音效音量滑块"
                  className="flex-1 min-w-0 accent-sky-400 h-2 rounded-lg bg-slate-800 cursor-pointer"
                />
                <button
                  type="button"
                  disabled={!state.soundEnabled || state.soundVolume <= 0}
                  onClick={() => {
                    const vol = state.soundEnabled ? state.soundVolume : 0;
                    setMasterVolume(vol);
                    playVolumePreviewSfx();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-400/20 border border-amber-400/50 disabled:opacity-35 text-[10px] font-black text-amber-200 shrink-0 active:scale-95"
                >
                  试听
                </button>
              </div>
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={repoSource}
                onChange={(e) => setRepoSource(e.target.value)}
                placeholder={`更新源（默认 ${appInfo.defaultSource}）`}
                className="flex-1 min-w-0 px-2 py-1.5 rounded-xl bg-black/50 border border-white/10 text-[10px] text-slate-200"
              />
              <button
                type="button"
                onClick={() => {
                  saveUpdateConfig(repoSource.trim(), '');
                  setSaveMsg('已保存更新源配置。');
                }}
                className="px-2.5 py-1.5 rounded-xl bg-white/10 border border-white/15 text-[10px] font-bold text-slate-200 shrink-0"
              >
                保存
              </button>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={updateChecking}
                onClick={() => {
                  onStartCheckUpdate();
                  void triggerCheckUpdate();
                }}
                className="flex-1 py-2 rounded-xl bg-sky-500/20 border border-sky-400/50 disabled:opacity-45 text-sky-200 font-bold flex items-center justify-center gap-1 active:scale-95"
              >
                <CloudDownload className="w-3.5 h-3.5" />
                {updateChecking ? '检查中...' : '检查更新'}
              </button>
              {updateCheck?.hasUpdate && (
                <button
                  type="button"
                  onClick={() => triggerDownloadAndInstall()}
                  className="flex-1 py-2 rounded-xl bg-amber-400 text-slate-950 font-black active:scale-95"
                >
                  一键更新 v{updateCheck.info?.versionName}
                </button>
              )}
            </div>
            {(downloadProgress || updateMessage || updateCheck?.errorMessage) && (
              <div className="text-[10px] text-amber-200 leading-snug">
                {downloadProgress
                  ? `${downloadProgress.text} (${downloadProgress.percent}%)`
                  : updateMessage ?? updateCheck?.errorMessage}
              </div>
            )}
          </section>

          <section className="poke-card rounded-2xl p-3 flex flex-col gap-2 text-xs">
            <div className="font-black text-amber-200">🤖 自动挂机抓宠规则</div>
            <div className="px-2.5 py-1.5 rounded-xl bg-emerald-500/12 border border-emerald-400/35 text-[10px] font-bold text-emerald-200 leading-snug">
              战斗结束自动投球；🔮 大师球自动留用于保底团战或闪光传说。
            </div>
            {(
              [
                ['enabled', '开启自动投球抓宠'],
                ['catchUncaught', '自动抓未收录新图鉴'],
                ['catchDuplicates', '自动抓重复宠（存交换体 / 转化经验与星尘）'],
                ['alwaysCatchShiny', '遇到 ✨闪光必抓'],
                ['autoEvolve', '达到进化等级自动进化'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center justify-between gap-2 cursor-pointer text-[11px] text-slate-200">
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(state.autoCatch[key])}
                  onChange={(e) => onUpdateAutoCatch({ [key]: e.target.checked })}
                />
              </label>
            ))}
          </section>

          <section className="poke-card rounded-2xl p-3 flex flex-col gap-2 text-xs">
            <div className="font-black text-sky-200">💾 本地存档与离线测试</div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={async () => {
                  const code = exportSaveCode(state);
                  setSaveCodeInput(code);
                  try {
                    await navigator.clipboard.writeText(code);
                    setSaveMsg('已复制存档码到剪贴板！');
                  } catch {
                    setSaveMsg('已生成存档码，请手动复制。');
                  }
                }}
                className="py-2 rounded-xl bg-sky-500/20 border border-sky-400/50 text-sky-200 font-bold flex items-center justify-center gap-1 active:scale-95"
              >
                <Download className="w-3.5 h-3.5" />
                导出存档码
              </button>
              <button
                type="button"
                onClick={onSimulateOffline}
                className="py-2 rounded-xl bg-purple-500/20 border border-purple-400/50 text-purple-200 font-bold flex items-center justify-center gap-1 active:scale-95"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                模拟离线 1h
              </button>
            </div>
            <textarea
              rows={2}
              value={saveCodeInput}
              onChange={(e) => setSaveCodeInput(e.target.value)}
              placeholder="在此粘贴存档码以恢复..."
              className="w-full p-2 rounded-xl bg-black/50 border border-white/10 text-[10px] text-slate-200 font-mono"
            />
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const ok = onImportSave(saveCodeInput);
                  setSaveMsg(ok ? '✓ 存档恢复成功！' : '✗ 存档码无效');
                }}
                className="py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-bold flex items-center justify-center gap-1 active:scale-95"
              >
                <Upload className="w-3.5 h-3.5" />
                导入存档
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('确定清空存档从真新镇重新开始？')) {
                    onResetSave();
                    setSaveMsg('已重置新存档。');
                  }
                }}
                className="py-2 rounded-xl bg-rose-500/20 border border-rose-400/45 text-rose-200 font-bold active:scale-95"
              >
                清空重开
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  try {
                    const json = exportSaveJson(state);
                    const blob = new Blob([json], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `pokecatch-save-${new Date().toISOString().slice(0, 10)}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                    setSaveMsg('已导出 JSON 存档文件！');
                  } catch {
                    setSaveMsg('导出 JSON 失败，请改用存档码备份。');
                  }
                }}
                className="py-2 rounded-xl bg-indigo-500/20 border border-indigo-400/50 text-indigo-100 font-bold text-[10.5px] active:scale-95"
              >
                📄 导出 JSON 文件
              </button>
              <label className="py-2 rounded-xl bg-cyan-500/20 border border-cyan-400/50 text-cyan-100 font-bold text-[10.5px] text-center cursor-pointer active:scale-95">
                📂 导入 JSON 文件
                <input
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file || !onImportSaveJson) return;
                    const text = await file.text();
                    const ok = onImportSaveJson(text);
                    setSaveMsg(ok ? '✓ JSON 存档导入成功！' : '✗ JSON 文件无效');
                  }}
                />
              </label>
            </div>
            {saveMsg && <div className="text-[10px] text-amber-200">{saveMsg}</div>}
          </section>
        </>
      )}

      {detailSpeciesId !== null && (
        <PokedexDetailModal
          state={state}
          speciesId={detailSpeciesId}
          onClose={() => setDetailSpeciesId(null)}
          onTravelRoute={onTravelRoute}
          onTrackPokemon={onTrackPokemon}
          onOpenRaids={onOpenRaids}
        />
      )}
    </div>
  );
}
