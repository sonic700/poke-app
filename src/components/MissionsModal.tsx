import { CalendarCheck, Check, Gift, Sparkles, Trophy, X } from 'lucide-react';
import { useMemo, useState } from 'react';

export interface MissionViewItem {
  id: string;
  category: 'daily' | 'achievement';
  title: string;
  desc: string;
  current: number;
  target: number;
  claimed: boolean;
  rewardText: string;
}

export interface MissionsModalProps {
  items: MissionViewItem[];
  onClaim: (id: string) => void;
  onClaimAll: () => void;
  onClose: () => void;
}

type MissionTab = 'daily' | 'achievement';

function isClaimable(item: MissionViewItem): boolean {
  return !item.claimed && item.current >= item.target;
}

function splitRewardBadges(rewardText: string): string[] {
  const tokens = rewardText
    .split(/[+·、,|/]+/)
    .map((part) => part.trim())
    .filter(Boolean);
  return tokens.length > 0 ? tokens : [rewardText];
}

function getRewardBadgeStyle(token: string): string {
  if (token.includes('大师球') || token.includes('🟣')) {
    return 'bg-purple-500/22 border-purple-400/50 text-purple-200';
  }
  if (token.includes('星尘') || token.includes('✨')) {
    return 'bg-fuchsia-500/20 border-fuchsia-400/45 text-fuchsia-200';
  }
  if (token.includes('团战券') || token.includes('🎫')) {
    return 'bg-rose-500/20 border-rose-400/45 text-rose-200';
  }
  if (token.includes('星桃果') || token.includes('⭐') || token.includes('果')) {
    return 'bg-yellow-500/20 border-yellow-400/45 text-yellow-200';
  }
  if (token.includes('金币') || token.includes('🪙')) {
    return 'bg-amber-500/20 border-amber-400/45 text-amber-200';
  }
  return 'bg-sky-500/18 border-sky-400/40 text-sky-200';
}

function sortMissions(list: MissionViewItem[]): MissionViewItem[] {
  return [...list].sort((a, b) => {
    const aReady = isClaimable(a) ? 0 : a.claimed ? 2 : 1;
    const bReady = isClaimable(b) ? 0 : b.claimed ? 2 : 1;
    if (aReady !== bReady) return aReady - bReady;
    const aRatio = a.current / Math.max(1, a.target);
    const bRatio = b.current / Math.max(1, b.target);
    return bRatio - aRatio;
  });
}

export function MissionsModal({
  items,
  onClaim,
  onClaimAll,
  onClose,
}: MissionsModalProps) {
  const dailyItems = useMemo(
    () => sortMissions(items.filter((m) => m.category === 'daily')),
    [items]
  );
  const achievementItems = useMemo(
    () => sortMissions(items.filter((m) => m.category === 'achievement')),
    [items]
  );

  const dailyClaimable = dailyItems.filter(isClaimable).length;
  const achievementClaimable = achievementItems.filter(isClaimable).length;
  const totalClaimable = dailyClaimable + achievementClaimable;
  const totalClaimed = items.filter((m) => m.claimed).length;

  const [activeTab, setActiveTab] = useState<MissionTab>(() =>
    dailyClaimable === 0 && achievementClaimable > 0 ? 'achievement' : 'daily'
  );

  const visibleItems = activeTab === 'daily' ? dailyItems : achievementItems;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-2.5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="missions-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[388px] max-h-[85dvh] flex flex-col rounded-3xl border border-amber-400/30 bg-gradient-to-b from-[#172139] via-[#11182b] to-[#0b101d] shadow-[0_24px_60px_rgba(0,0,0,0.75)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="shrink-0 px-3.5 pt-3.5 pb-2.5 border-b border-white/10 bg-gradient-to-r from-[#1a2644] via-[#18223d] to-[#231b3b]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-amber-400/18 border border-amber-400/45 flex items-center justify-center text-amber-300 shrink-0">
                <Gift className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2
                  id="missions-modal-title"
                  className="text-sm font-black text-white truncate flex items-center gap-1.5"
                >
                  <span>任务与成长成就</span>
                  <span className="px-1.5 py-[0.5px] rounded-full bg-white/10 text-[9.5px] font-bold text-slate-300 tabular-nums">
                    {totalClaimed}/{items.length}
                  </span>
                </h2>
                <div className="text-[10px] text-slate-400">
                  {totalClaimable > 0
                    ? `当前有 ${totalClaimable} 项奖励等待领取`
                    : '完成日常探索与图鉴里程碑赢取丰厚补给'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="关闭任务窗口"
              className="w-8 h-8 rounded-xl bg-white/6 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white active:scale-95 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Top One-Tap Claim All CTA */}
          <button
            type="button"
            disabled={totalClaimable === 0}
            onClick={onClaimAll}
            className={`mt-2.5 w-full py-2.5 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 transition ${
              totalClaimable > 0
                ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-400 text-slate-950 shadow-[0_6px_20px_rgba(251,191,36,0.35)] active:scale-[0.985]'
                : 'bg-white/6 border border-white/10 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              ✨ 一键全部领取{totalClaimable > 0 ? ` (${totalClaimable})` : ''}
            </span>
          </button>

          {/* Segmented Category Switcher */}
          <div className="mt-2.5 grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-black/35 border border-white/8">
            <button
              type="button"
              onClick={() => setActiveTab('daily')}
              className={`relative py-1.5 px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 transition active:scale-95 ${
                activeTab === 'daily'
                  ? 'bg-amber-400/20 border border-amber-400/50 text-amber-200'
                  : 'text-slate-400 border border-transparent'
              }`}
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              <span>每日任务</span>
              <span className="text-[9.5px] opacity-80 tabular-nums">
                ({dailyItems.filter((m) => m.claimed).length}/{dailyItems.length})
              </span>
              {dailyClaimable > 0 && (
                <span className="px-1.5 py-[0.5px] rounded-full bg-rose-500 text-white text-[9px] font-black tabular-nums">
                  {dailyClaimable}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('achievement')}
              className={`relative py-1.5 px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 transition active:scale-95 ${
                activeTab === 'achievement'
                  ? 'bg-purple-500/24 border border-purple-400/55 text-purple-200'
                  : 'text-slate-400 border border-transparent'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>成长成就</span>
              <span className="text-[9.5px] opacity-80 tabular-nums">
                ({achievementItems.filter((m) => m.claimed).length}/{achievementItems.length})
              </span>
              {achievementClaimable > 0 && (
                <span className="px-1.5 py-[0.5px] rounded-full bg-rose-500 text-white text-[9px] font-black tabular-nums">
                  {achievementClaimable}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Scrollable Mission List */}
        <div className="flex-1 overflow-y-auto poke-scroll p-3 flex flex-col gap-2">
          {visibleItems.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              当前分类暂无任务项目
            </div>
          ) : (
            visibleItems.map((item) => {
              const ready = isClaimable(item);
              const safeTarget = Math.max(1, item.target);
              const clampedCurrent = Math.min(item.current, safeTarget);
              const pct = Math.min(100, Math.round((clampedCurrent / safeTarget) * 100));
              const rewardBadges = splitRewardBadges(item.rewardText);

              return (
                <div
                  key={item.id}
                  className={`rounded-2xl p-2.5 transition ${
                    ready
                      ? 'poke-card-active'
                      : item.claimed
                        ? 'bg-slate-900/55 border border-white/8 opacity-65'
                        : 'poke-card'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-xs font-black truncate ${
                            item.claimed ? 'text-slate-400 line-through' : 'text-white'
                          }`}
                        >
                          {item.title}
                        </span>
                        {ready && (
                          <span className="px-1.5 py-[0.5px] rounded bg-amber-400 text-slate-950 text-[8.5px] font-black shrink-0">
                            可领
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[10.5px] text-slate-400 leading-snug">
                        {item.desc}
                      </p>
                    </div>

                    {/* Individual Claim / Status Button */}
                    <div className="shrink-0">
                      {item.claimed ? (
                        <span className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[10px] font-black inline-flex items-center gap-1">
                          <Check className="w-3 h-3" strokeWidth={2.8} />
                          已领取
                        </span>
                      ) : ready ? (
                        <button
                          type="button"
                          onClick={() => onClaim(item.id)}
                          className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 text-[11px] font-black shadow-[0_4px_14px_rgba(251,191,36,0.32)] active:scale-95 transition"
                        >
                          领取
                        </button>
                      ) : (
                        <span className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10 text-slate-400 text-[10px] font-bold tabular-nums inline-block">
                          {pct}%
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-2 flex items-center gap-2">
                    <div className="flex-1 h-2 rounded-full bg-slate-950/90 border border-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          background: item.claimed
                            ? 'linear-gradient(90deg, #10b981, #34d399)'
                            : ready
                              ? 'linear-gradient(90deg, #f59e0b, #fde047)'
                              : activeTab === 'daily'
                                ? 'linear-gradient(90deg, #38bdf8, #818cf8)'
                                : 'linear-gradient(90deg, #a855f7, #ec4899)',
                        }}
                      />
                    </div>
                    <span className="text-[10px] font-bold text-slate-300 tabular-nums shrink-0">
                      {clampedCurrent.toLocaleString()}/{safeTarget.toLocaleString()}
                    </span>
                  </div>

                  {/* Reward Badges */}
                  <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                    <span className="text-[9.5px] font-bold text-slate-500">奖励</span>
                    {rewardBadges.map((token, idx) => (
                      <span
                        key={`${item.id}-rw-${idx}`}
                        className={`px-1.5 py-[1px] rounded-md border text-[9.5px] font-extrabold ${getRewardBadgeStyle(
                          token
                        )}`}
                      >
                        {token}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
