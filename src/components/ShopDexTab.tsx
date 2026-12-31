import { BookOpen, CloudDownload, Download, RefreshCw, Settings, ShoppingBag, Sparkles, Star, Upload, Volume2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { HELD_ITEM_ORDER, HELD_ITEMS } from '../data/heldItems';
import {
  BALL_ORDER,
  BALLS,
  BERRIES,
  BERRY_ORDER,
  UPGRADE_ORDER,
  UPGRADES,
  upgradeCost,
} from '../data/items';
import { POKEDEX } from '../data/pokedex';
import { REGIONS } from '../data/regions';
import {
  countRegionDex,
  countTotalDex,
  getPokedexMilestoneBonus,
} from '../engine/stats';
import { playVolumePreviewSfx, setMasterVolume } from '../engine/soundFx';
import { exportSaveCode } from '../engine/storage';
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
  HeldItemId,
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
  onRenameTrainer: (name: string) => void;
  onBuyBall: (ballId: BallId, qty: number) => void;
  onBuyBerry: (berryId: BerryId, qty: number) => void;
  onActivateBerry: (berryId: BerryId) => void;
  onBuyUpgrade: (id: UpgradeId) => void;
  onBuyHeldItem: (itemId: HeldItemId) => void;
  onUpgradeFactory: (kind: 'speed' | 'storage') => void;
  onFeedCandy: (uid: string, candyType: 'rare' | 'exp') => void;
  onFeedCandyBulk?: (uid: string, candyType: 'rare' | 'exp') => void;
  onUpdateAutoCatch: (patch: Partial<AutoCatchSettings>) => void;
  onImportSave: (code: string) => boolean;
  onResetSave: () => void;
  onSimulateOffline: () => void;
  onTravelRoute?: (routeId: string) => void;
  onTrackPokemon?: (routeId: string, speciesId: number, requiredWeather?: WeatherType) => void;
  onOpenRaids?: (target?: RaidJumpTarget) => void;
  onOpenTrainerCard?: () => void;
  onToggleRegionLock?: () => void;
  onGiftCelebrity?: (celebId: string, giftKind: CelebrityGiftKind) => void;
  onChatCelebrity?: (celebId: string) => { quote: string; leveledUp: boolean } | null;
  onSetShowcaseCelebrity?: (celebId: string | null) => void;
  onSummonCelebrityAssist?: (celebId: string) => void;
  onSelectCelebrityOutfit?: (celebId: string, outfitId: string) => void;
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
  onRenameTrainer,
  onBuyBall,
  onBuyBerry,
  onActivateBerry,
  onBuyUpgrade,
  onBuyHeldItem,
  onUpgradeFactory,
  onFeedCandy,
  onFeedCandyBulk,
  onUpdateAutoCatch,
  onImportSave,
  onResetSave,
  onSimulateOffline,
  onTravelRoute,
  onTrackPokemon,
  onOpenRaids,
  onOpenTrainerCard,
  onToggleRegionLock,
  onGiftCelebrity,
  onChatCelebrity,
  onSetShowcaseCelebrity,
  onSummonCelebrityAssist,
  onSelectCelebrityOutfit,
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
          className={`py-2 px-0.5 rounded-xl text-[9.5px] font-black flex items-center justify-center gap-0.5 whitespace-nowrap ${
            sub === 'celebrity'
              ? 'bg-gradient-to-r from-rose-500/30 to-amber-400/25 border border-rose-300/65 text-rose-100 shadow-[0_0_12px_rgba(251,113,133,0.22)]'
              : 'text-slate-400'
          }`}
        >
          <Star className="w-2.5 h-2.5 shrink-0 text-amber-300" />
          名人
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

      {/* ===== CELEBRITY DEX & BOND ===== */}
      {sub === 'celebrity' && (
        <CelebrityDexPanel
          state={state}
          onGift={(celebId, giftKind) => onGiftCelebrity?.(celebId, giftKind)}
          onChat={(celebId) => onChatCelebrity?.(celebId) ?? null}
          onSetShowcase={(celebId) => onSetShowcaseCelebrity?.(celebId)}
          onSummonAssist={(celebId) => onSummonCelebrityAssist?.(celebId)}
          onSelectOutfit={onSelectCelebrityOutfit}
        />
      )}

      {/* ===== CANDY FACTORY & SHINY AURA ===== */}
      {sub === 'candy' && (
        <CandyFactoryPanel
          state={state}
          onUpgradeFactory={onUpgradeFactory}
          onFeedCandy={onFeedCandy}
          onFeedCandyBulk={onFeedCandyBulk}
        />
      )}

      {/* ===== SHOP & TRAINER UPGRADES ===== */}
      {sub === 'shop' && (
        <>
          {/* Pokéballs */}
          <section className="poke-card rounded-2xl p-2.5">
            <div className="text-xs font-black text-amber-200 mb-0.5">🔴 精灵球补给</div>
            <div className="text-[10px] text-emerald-300/90 mb-2 leading-snug">
              普通精灵球已免费无限自动投掷，无需购买；以下为可选进阶球（提升捕获率）
            </div>
            <div className="flex flex-col gap-1.5">
              {BALL_ORDER.map((bid) => {
                const b = BALLS[bid];
                const isPoke = bid === 'poke';
                const isMaster = bid === 'master';
                const qty = state.balls[bid] ?? 0;
                const price1 = isMaster ? 220 : b.price;
                const can1 = isMaster ? state.stardust >= price1 : state.coins >= price1;
                const can10 = !isMaster && state.coins >= price1 * 10;
                return (
                  <div
                    key={bid}
                    className="p-2 rounded-xl bg-black/35 border border-white/8 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <PokeballIcon ballId={bid} size={26} />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
                          <span>{b.name}</span>
                          {!isPoke && (
                            <span className="text-[10px] text-emerald-300 tabular-nums">持有 {qty}</span>
                          )}
                        </div>
                        <div className="text-[9.5px] text-slate-400 truncate">{b.desc}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {isPoke ? (
                        <span className="px-2 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/55 text-[9.5px] font-black text-emerald-200 whitespace-nowrap">
                          免费无限 ∞（默认自动投掷）
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={!can1}
                            onClick={() => onBuyBall(bid, 1)}
                            className="px-2 py-1 rounded-lg bg-amber-400/20 border border-amber-400/50 disabled:opacity-35 text-[9.5px] font-bold text-amber-200 tabular-nums active:scale-95"
                          >
                            ×1 ({price1}{isMaster ? '星尘' : '金'})
                          </button>
                          {!isMaster && (
                            <button
                              type="button"
                              disabled={!can10}
                              onClick={() => onBuyBall(bid, 10)}
                              className="px-2 py-1 rounded-lg bg-amber-400 text-slate-950 disabled:opacity-35 text-[9.5px] font-black tabular-nums active:scale-95"
                            >
                              ×10
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Berries */}
          <section className="poke-card rounded-2xl p-2.5">
            <div className="text-xs font-black text-emerald-200 mb-2">🍓 狙击树果与道具</div>
            <div className="flex flex-col gap-1.5">
              {BERRY_ORDER.map((bid) => {
                const b = BERRIES[bid];
                const qty = state.berries[bid] ?? 0;
                return (
                  <div
                    key={bid}
                    className="p-2 rounded-xl bg-black/35 border border-white/8 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-white flex items-center gap-1">
                        <span>{b.icon}</span>
                        <span>{b.name}</span>
                        <span className="text-[10px] text-sky-300 tabular-nums">持有 {qty}</span>
                      </div>
                      <div className="text-[9.5px] text-slate-400 leading-snug">{b.desc}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {qty > 0 && (
                        <button
                          type="button"
                          onClick={() => onActivateBerry(bid)}
                          className="px-2 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-[9.5px] font-bold text-emerald-200 active:scale-95"
                        >
                          使用
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={state.coins < b.price}
                        onClick={() => onBuyBerry(bid, 1)}
                        className="px-2 py-1 rounded-lg bg-amber-400/20 border border-amber-400/50 disabled:opacity-35 text-[9.5px] font-bold text-amber-200 tabular-nums active:scale-95"
                      >
                        买({b.price}金)
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Permanent Trainer Upgrades */}
          <section className="poke-card rounded-2xl p-2.5">
            <div className="text-xs font-black text-purple-200 mb-2 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              训练家永久升级
            </div>
            <div className="flex flex-col gap-1.5">
              {UPGRADE_ORDER.map((uid) => {
                const u = UPGRADES[uid];
                const lv = state.upgrades[uid] ?? 0;
                const maxed = lv >= u.maxLevel;
                const cost = upgradeCost(uid, lv);
                const canAfford =
                  !maxed && (u.currency === 'coins' ? state.coins >= cost : state.stardust >= cost);
                return (
                  <div
                    key={uid}
                    className="p-2 rounded-xl bg-black/35 border border-white/8 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-white flex items-center gap-1">
                        <span>{u.icon}</span>
                        <span>{u.name}</span>
                        <span className="text-[10px] text-amber-300 tabular-nums">
                          Lv.{lv}/{u.maxLevel}
                        </span>
                      </div>
                      <div className="text-[9.5px] text-slate-400 leading-snug">{u.desc(lv)}</div>
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyUpgrade(uid)}
                      className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 disabled:opacity-35 text-slate-950 text-[10px] font-black shrink-0 tabular-nums active:scale-95"
                    >
                      {maxed ? '已满级' : `${cost}${u.currency === 'coins' ? '金' : '星尘'}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
          {/* Held Items Boutique */}
          <section className="poke-card rounded-2xl p-2.5">
            <div className="text-xs font-black text-sky-200 mb-2">🎒 携带道具专柜（前往队伍装备）</div>
            <div className="flex flex-col gap-1.5">
              {HELD_ITEM_ORDER.map((hid) => {
                const it = HELD_ITEMS[hid];
                const qty = state.heldItems?.[hid] ?? 0;
                const canAfford = state.coins >= it.price;
                return (
                  <div
                    key={hid}
                    className="p-2 rounded-xl bg-black/35 border border-white/8 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-white flex items-center gap-1">
                        <span>{it.icon}</span>
                        <span>{it.name}</span>
                        <span className="text-[10px] text-sky-300 tabular-nums">库存 {qty}</span>
                      </div>
                      <div className="text-[9.5px] text-slate-400 leading-snug">{it.desc}</div>
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyHeldItem(hid)}
                      className="px-2.5 py-1.5 rounded-xl bg-sky-500/25 border border-sky-400/55 disabled:opacity-35 text-sky-100 text-[10px] font-black shrink-0 tabular-nums active:scale-95"
                    >
                      {it.price}金
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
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
            {(
              [
                ['enabled', '开启自动投球抓宠'],
                ['autoBuyBalls', '进阶球不足时自动用金币补购（默认关，标准精灵球免费无限）'],
                ['catchUncaught', '自动抓未收录新图鉴'],
                ['catchDuplicates', '自动抓重复宠（自动融合升 ★星 + 星尘）'],
                ['alwaysCatchShiny', '遇到 ✨闪光必用稀有球抓捕'],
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

            <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-300">自动补球保留金币底线：</span>
              <select
                value={state.autoCatch.autoBuyReserveCoins ?? 0}
                onChange={(e) =>
                  onUpdateAutoCatch({ autoBuyReserveCoins: Number(e.target.value) })
                }
                className="px-2 py-1 rounded-lg bg-slate-900 border border-white/15 text-amber-200 font-bold"
              >
                <option value={0}>不保留 (0金)</option>
                <option value={500}>保留 500 金</option>
                <option value={2000}>保留 2,000 金</option>
                <option value={5000}>保留 5,000 金</option>
              </select>
            </div>

            <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-300">稀有/闪光/传说优先球：</span>
              <select
                value={state.autoCatch.rareBall}
                onChange={(e) => onUpdateAutoCatch({ rareBall: e.target.value as BallId })}
                className="px-2 py-1 rounded-lg bg-slate-900 border border-white/15 text-amber-200 font-bold"
              >
                {BALL_ORDER.map((bid) => (
                  <option key={bid} value={bid}>
                    {BALLS[bid].name} ({state.balls[bid]})
                  </option>
                ))}
              </select>
            </div>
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
