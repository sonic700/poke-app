import { Coins, Gift, Sparkles, Trophy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  GAME_CORNER_PRIZES,
  SLOT_SYMBOLS,
  type GameCornerPrizeDef,
  type PachinkoBet,
  type PusherBet,
  type SlotBet,
} from '../engine/gameCorner';
import {
  playBallShakeSfx,
  playCatchSuccessSfx,
  playShinySparkleSfx,
} from '../engine/soundFx';
import type { GameState } from '../types/game';
import { PokemonSprite } from './PokemonSprite';

interface GameCornerPanelProps {
  state: GameState;
  onBuyTokens: (coins: number) => void;
  onSpinSlots: (
    bet: 10 | 50 | 100
  ) => { reels: string[]; payout: number; isJackpot: boolean; message: string } | null;
  onPlayPachinko?: (
    bet: 20 | 50 | 100
  ) => { pocketIdx: number; pocketLabel: string; rewardText: string; isJackpot: boolean } | null;
  onDropCoinPusher?: (
    bet: 15 | 50
  ) => { coinsPushed: number; rewardText: string; jackpotTriggered: boolean; meterAfter: number } | null;
  onRedeemPrize: (prizeId: string) => void;
}

type CornerMode = 'slots' | 'pachinko' | 'pusher';

const BET_OPTIONS: readonly SlotBet[] = [10, 50, 100];
const PACHINKO_BETS: readonly PachinkoBet[] = [20, 50, 100];
const SPIN_DURATION_MS = 450;
const SPIN_CYCLE_MS = 55;
const PACHINKO_DROP_MS = 380;
const HATCHERY_MAX_EGGS = 6;

const PACHINKO_POCKETS: ReadonlyArray<{
  label: string;
  sub: string;
  idleCls: string;
  hitCls: string;
}> = [
  {
    label: '再接再厉',
    sub: '返20%币',
    idleCls: 'border-slate-500/40 bg-slate-900/80 text-slate-300',
    hitCls: 'border-slate-200 bg-slate-700/90 text-white shadow-[0_0_16px_rgba(226,232,240,0.55)] scale-105',
  },
  {
    label: '双倍连击',
    sub: '2×代币',
    idleCls: 'border-cyan-400/40 bg-cyan-950/55 text-cyan-200',
    hitCls: 'border-cyan-200 bg-cyan-500/45 text-white shadow-[0_0_18px_rgba(34,211,238,0.75)] scale-105',
  },
  {
    label: '树果盲盒',
    sub: '随机×2',
    idleCls: 'border-emerald-400/40 bg-emerald-950/55 text-emerald-200',
    hitCls: 'border-emerald-200 bg-emerald-500/45 text-white shadow-[0_0_18px_rgba(52,211,153,0.75)] scale-105',
  },
  {
    label: '糖果锦囊',
    sub: '糖果包',
    idleCls: 'border-fuchsia-400/45 bg-fuchsia-950/55 text-fuchsia-200',
    hitCls: 'border-fuchsia-200 bg-fuchsia-500/50 text-white shadow-[0_0_18px_rgba(232,121,249,0.8)] scale-105',
  },
  {
    label: '头奖大奖',
    sub: '10×+尘',
    idleCls: 'border-amber-400/55 bg-amber-950/60 text-amber-200',
    hitCls: 'border-amber-200 bg-gradient-to-b from-amber-400/75 to-fuchsia-500/65 text-white shadow-[0_0_22px_rgba(251,191,36,0.9)] scale-105',
  },
];

const PAYOUT_TABLE: ReadonlyArray<{ combo: string; mult: string; accent: string }> = [
  { combo: '7️⃣×3', mult: '25×', accent: 'text-amber-300 border-amber-400/50 bg-amber-500/15' },
  { combo: '✨×3', mult: '15×', accent: 'text-fuchsia-200 border-fuchsia-400/45 bg-fuchsia-500/15' },
  { combo: '🐉×3', mult: '10×', accent: 'text-cyan-200 border-cyan-400/45 bg-cyan-500/15' },
  { combo: '其它×3', mult: '5×', accent: 'text-emerald-200 border-emerald-400/35 bg-emerald-500/12' },
  { combo: '任意×2', mult: '1.6×', accent: 'text-slate-200 border-white/15 bg-white/8' },
];

function randomSymbol(): string {
  return SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];
}

export function GameCornerPanel({
  state,
  onBuyTokens,
  onSpinSlots,
  onPlayPachinko,
  onDropCoinPusher,
  onRedeemPrize,
}: GameCornerPanelProps) {
  const gc = state.gameCorner;
  const tokens = gc?.tokens ?? 0;
  const totalSpins = gc?.totalSpins ?? 0;
  const jackpotsWon = gc?.jackpotsWon ?? 0;
  const pusherCoins = gc?.pusherCoins ?? 0;
  const pusherMeter = gc?.pusherMeter ?? 0;
  const totalPachinkoDrops = gc?.totalPachinkoDrops ?? 0;
  const totalPusherDrops = gc?.totalPusherDrops ?? 0;
  const savedReels =
    Array.isArray(gc?.lastReels) && gc.lastReels.length === 3
      ? gc.lastReels
      : ['7️⃣', '7️⃣', '7️⃣'];
  const savedMessage =
    gc?.lastMessage ??
    '欢迎来到玉虹游戏城！每 500 金币可兑换 100 代币，拉杆赢取闪光多边兽与珍稀道具！';
  const savedPayout = gc?.lastPayout ?? 0;
  const eggCount = state.daycare?.eggs?.length ?? 0;
  const hatcheryFull = eggCount >= HATCHERY_MAX_EGGS;

  const [mode, setMode] = useState<CornerMode>('slots');
  const [bet, setBet] = useState<SlotBet>(10);
  const [pachinkoBet, setPachinkoBet] = useState<PachinkoBet>(20);
  const [isSpinning, setIsSpinning] = useState(false);
  const [isDropping, setIsDropping] = useState(false);
  const [displayReels, setDisplayReels] = useState<string[]>(savedReels);
  const [activePocketIdx, setActivePocketIdx] = useState<number | null>(null);
  const [lastSpinOutcome, setLastSpinOutcome] = useState<{
    payout: number;
    isJackpot: boolean;
    message: string;
  } | null>(null);
  const [lastPachinkoOutcome, setLastPachinkoOutcome] = useState<{
    pocketIdx: number;
    pocketLabel: string;
    rewardText: string;
    isJackpot: boolean;
  } | null>(null);
  const [lastPusherOutcome, setLastPusherOutcome] = useState<{
    coinsPushed: number;
    rewardText: string;
    jackpotTriggered: boolean;
    meterAfter: number;
  } | null>(null);
  const [pusherPulse, setPusherPulse] = useState(false);

  const intervalRef = useRef<number | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const pachinkoIntervalRef = useRef<number | null>(null);
  const pachinkoTimeoutRef = useRef<number | null>(null);
  const pusherTimeoutRef = useRef<number | null>(null);
  const spinTokenRef = useRef(0);
  const pachinkoTokenRef = useRef(0);

  const clearTimers = () => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  const clearPachinkoTimers = () => {
    if (pachinkoIntervalRef.current !== null) {
      window.clearInterval(pachinkoIntervalRef.current);
      pachinkoIntervalRef.current = null;
    }
    if (pachinkoTimeoutRef.current !== null) {
      window.clearTimeout(pachinkoTimeoutRef.current);
      pachinkoTimeoutRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearTimers();
      clearPachinkoTimers();
      if (pusherTimeoutRef.current !== null) {
        window.clearTimeout(pusherTimeoutRef.current);
        pusherTimeoutRef.current = null;
      }
    };
  }, []);

  const handleSpin = () => {
    if (isSpinning || tokens < bet) return;
    const result = onSpinSlots(bet);
    if (!result) return;

    const soundOn = state.soundEnabled;
    playBallShakeSfx(soundOn);
    clearTimers();
    spinTokenRef.current += 1;
    const activeToken = spinTokenRef.current;

    setIsSpinning(true);
    setLastSpinOutcome(null);
    setDisplayReels([randomSymbol(), randomSymbol(), randomSymbol()]);

    intervalRef.current = window.setInterval(() => {
      setDisplayReels([randomSymbol(), randomSymbol(), randomSymbol()]);
    }, SPIN_CYCLE_MS);

    timeoutRef.current = window.setTimeout(() => {
      if (spinTokenRef.current !== activeToken) return;
      clearTimers();
      setDisplayReels(result.reels);
      setIsSpinning(false);
      setLastSpinOutcome({
        payout: result.payout,
        isJackpot: result.isJackpot,
        message: result.message,
      });
      if (result.isJackpot) {
        playShinySparkleSfx(soundOn);
      } else if (result.payout > 0) {
        playCatchSuccessSfx(result.payout >= bet * 5, soundOn);
      }
    }, SPIN_DURATION_MS);
  };

  const handlePachinko = () => {
    if (isDropping || tokens < pachinkoBet || !onPlayPachinko) return;
    const result = onPlayPachinko(pachinkoBet);
    if (!result) return;

    const soundOn = state.soundEnabled;
    playBallShakeSfx(soundOn);
    clearPachinkoTimers();
    pachinkoTokenRef.current += 1;
    const activeToken = pachinkoTokenRef.current;

    setIsDropping(true);
    setLastPachinkoOutcome(null);
    let step = 0;
    setActivePocketIdx(0);

    pachinkoIntervalRef.current = window.setInterval(() => {
      step = (step + 1) % PACHINKO_POCKETS.length;
      setActivePocketIdx(step);
    }, 65);

    pachinkoTimeoutRef.current = window.setTimeout(() => {
      if (pachinkoTokenRef.current !== activeToken) return;
      clearPachinkoTimers();
      setActivePocketIdx(result.pocketIdx);
      setIsDropping(false);
      setLastPachinkoOutcome(result);
      if (result.isJackpot) {
        playShinySparkleSfx(soundOn);
      } else if (result.pocketIdx >= 1) {
        playCatchSuccessSfx(result.pocketIdx === 3, soundOn);
      }
    }, PACHINKO_DROP_MS);
  };

  const handleDropPusher = (dropBet: PusherBet) => {
    if (tokens < dropBet || !onDropCoinPusher) return;
    const result = onDropCoinPusher(dropBet);
    if (!result) return;

    const soundOn = state.soundEnabled;
    playBallShakeSfx(soundOn);
    setLastPusherOutcome(result);
    setPusherPulse(true);
    if (pusherTimeoutRef.current !== null) {
      window.clearTimeout(pusherTimeoutRef.current);
    }
    pusherTimeoutRef.current = window.setTimeout(() => {
      setPusherPulse(false);
      pusherTimeoutRef.current = null;
    }, 420);

    if (result.jackpotTriggered) {
      playShinySparkleSfx(soundOn);
    } else if (result.coinsPushed >= dropBet) {
      playCatchSuccessSfx(false, soundOn);
    }
  };

  const handleBuy = (coins: number) => {
    if (state.coins < coins) return;
    onBuyTokens(coins);
    setLastSpinOutcome(null);
  };

  const handleRedeem = (prize: GameCornerPrizeDef) => {
    if (tokens < prize.cost) return;
    if (prize.kind === 'shiny_egg' && hatcheryFull) return;
    onRedeemPrize(prize.id);
    setLastSpinOutcome(null);
    if (prize.shiny || prize.kind === 'shiny_egg') {
      playShinySparkleSfx(state.soundEnabled);
    } else if (prize.kind === 'pokemon') {
      const isNew = prize.speciesId !== undefined && !state.pokedex[prize.speciesId]?.caught;
      playCatchSuccessSfx(isNew, state.soundEnabled);
    } else {
      playCatchSuccessSfx(false, state.soundEnabled);
    }
  };

  const bannerText = isSpinning
    ? '🎰 转盘飞旋中，祝你好运…'
    : (lastSpinOutcome?.message ?? savedMessage);
  const bannerPayout = isSpinning ? 0 : (lastSpinOutcome?.payout ?? savedPayout);
  const isJackpotBanner =
    !isSpinning && Boolean(lastSpinOutcome?.isJackpot || bannerText.includes('JACKPOT'));

  const bannerStyle = isSpinning
    ? 'border-fuchsia-400/55 bg-fuchsia-500/15 text-fuchsia-100'
    : isJackpotBanner
      ? 'border-amber-300 bg-gradient-to-r from-amber-500/30 via-fuchsia-500/25 to-amber-500/30 text-amber-100 shadow-[0_0_20px_rgba(251,191,36,0.32)]'
      : bannerPayout > 0
        ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-100'
        : 'border-white/12 bg-slate-900/80 text-slate-200';

  const getOwnedCountLabel = (prize: GameCornerPrizeDef): string | null => {
    if (prize.kind === 'stardust') {
      return `拥有 ${state.stardust.toLocaleString()}`;
    }
    if (prize.kind === 'master_ball') {
      return `拥有 ${state.balls.master ?? 0}`;
    }
    if (prize.kind === 'candy') {
      const cnt = state.candyFactory?.rareCandies ?? 0;
      return `库存 ${cnt}`;
    }
    if (prize.kind === 'shiny_egg') {
      return `孵化屋 ${eggCount}/${HATCHERY_MAX_EGGS}`;
    }
    return null;
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Header Card */}
      <section
        className="relative overflow-hidden rounded-2xl border border-fuchsia-400/55 p-3 shadow-[0_0_24px_rgba(217,70,239,0.18)]"
        style={{
          background:
            'linear-gradient(135deg, rgba(112,26,117,0.72) 0%, rgba(30,27,75,0.95) 52%, rgba(120,53,15,0.58) 100%)',
        }}
      >
        <div
          className="pointer-events-none absolute -top-10 -right-8 w-28 h-28 rounded-full blur-2xl opacity-35"
          style={{ backgroundColor: '#f59e0b' }}
        />
        <div
          className="pointer-events-none absolute -bottom-10 -left-8 w-28 h-28 rounded-full blur-2xl opacity-35"
          style={{ backgroundColor: '#e879f9' }}
        />

        <div className="relative z-10 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[15px] font-black text-white flex items-center gap-1.5 drop-shadow">
              <span>🎰 玉虹游戏城</span>
            </div>
            <div className="mt-0.5 text-[10px] font-semibold text-fuchsia-200/90 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
              <span>霓虹老虎机 · 闪光多边兽奖品屋</span>
            </div>
            <div className="mt-1.5 flex items-center gap-2 flex-wrap text-[10px] font-bold">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/55 text-amber-200 tabular-nums">
                🪙 {tokens.toLocaleString()} 代币
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-fuchsia-500/20 border border-fuchsia-300/45 text-fuchsia-100 tabular-nums">
                <Trophy className="w-2.5 h-2.5 text-amber-300" />
                大奖 {jackpotsWon}
              </span>
              <span className="text-slate-300/90 tabular-nums">总转 {totalSpins}</span>
            </div>
          </div>

          <div className="shrink-0 text-right">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-black/45 border border-white/15 text-[10px] font-bold text-amber-200 tabular-nums">
              <Coins className="w-3 h-3 text-amber-300" />
              {state.coins.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Token Exchange Buttons */}
        <div className="relative z-10 mt-2.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={state.coins < 500}
            onClick={() => handleBuy(500)}
            className="py-2 px-2 rounded-xl bg-gradient-to-r from-amber-500/90 to-yellow-400/90 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 disabled:border disabled:border-white/10 text-slate-950 font-black text-[11px] shadow active:scale-95 transition"
          >
            换100币(500金)
          </button>
          <button
            type="button"
            disabled={state.coins < 2500}
            onClick={() => handleBuy(2500)}
            className="py-2 px-2 rounded-xl bg-gradient-to-r from-fuchsia-500 to-amber-400 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 disabled:border disabled:border-white/10 text-slate-950 font-black text-[11px] shadow active:scale-95 transition"
          >
            换500币(2500金)
          </button>
        </div>
      </section>

      {/* 3-Tab Mode Switcher */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-900/90 border border-white/10">
        {(
          [
            ['slots', '🎰 老虎机'],
            ['pachinko', '🟣 柏青哥'],
            ['pusher', '🪙 推币机'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setMode(k)}
            className={`py-2 px-1 rounded-xl text-[11px] font-black transition active:scale-95 ${
              mode === k
                ? 'bg-gradient-to-r from-fuchsia-500/40 via-amber-400/30 to-cyan-500/35 border border-amber-300/60 text-white shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Slot Machine Stage */}
      {mode === 'slots' && (
      <section
        className={`rounded-2xl border p-3 transition ${
          isJackpotBanner
            ? 'border-amber-300 shadow-[0_0_28px_rgba(250,204,21,0.34)]'
            : 'border-cyan-400/45 shadow-[0_0_22px_rgba(34,211,238,0.14)]'
        }`}
        style={{
          background:
            'linear-gradient(180deg, rgba(15,23,42,0.96) 0%, rgba(30,18,58,0.97) 55%, rgba(12,17,32,0.98) 100%)',
        }}
      >
        {/* Decorative Marquee Lights */}
        <div className="flex items-center justify-between mb-2 px-1">
          <div className="flex items-center gap-1.5">
            {[0, 1, 2, 3].map((i) => (
              <span
                key={`lm_${i}`}
                className={`w-2 h-2 rounded-full ${
                  isSpinning || isJackpotBanner
                    ? i % 2 === 0
                      ? 'bg-amber-300 animate-pulse shadow-[0_0_8px_#fcd34d]'
                      : 'bg-fuchsia-400 animate-pulse shadow-[0_0_8px_#e879f9]'
                    : i % 2 === 0
                      ? 'bg-amber-400/70'
                      : 'bg-cyan-400/65'
                }`}
              />
            ))}
          </div>
          <span className="text-[10px] font-black tracking-wider text-amber-200 uppercase">
            CELADON 777 SLOTS
          </span>
          <div className="flex items-center gap-1.5">
            {[0, 1, 2, 3].map((i) => (
              <span
                key={`rm_${i}`}
                className={`w-2 h-2 rounded-full ${
                  isSpinning || isJackpotBanner
                    ? i % 2 === 0
                      ? 'bg-cyan-300 animate-pulse shadow-[0_0_8px_#67e8f9]'
                      : 'bg-amber-300 animate-pulse shadow-[0_0_8px_#fcd34d]'
                    : i % 2 === 0
                      ? 'bg-cyan-400/65'
                      : 'bg-amber-400/70'
                }`}
              />
            ))}
          </div>
        </div>

        {/* 3 Glowing Spinning Reels */}
        <div className="rounded-2xl bg-black/70 border border-fuchsia-400/35 p-2.5 shadow-inner">
          <div className="grid grid-cols-3 gap-2.5">
            {displayReels.map((sym, idx) => (
              <div
                key={`reel_${idx}`}
                className={`relative h-20 rounded-xl border-2 flex items-center justify-center overflow-hidden select-none transition ${
                  isSpinning
                    ? 'border-fuchsia-400 bg-gradient-to-b from-fuchsia-950/90 via-slate-900 to-fuchsia-950/90 shadow-[0_0_16px_rgba(232,121,249,0.4)]'
                    : isJackpotBanner
                      ? 'border-amber-300 bg-gradient-to-b from-amber-500/30 via-slate-900 to-amber-500/30 shadow-[0_0_18px_rgba(250,204,21,0.5)]'
                      : 'border-cyan-400/50 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 shadow-[inset_0_0_16px_rgba(34,211,238,0.16)]'
                }`}
              >
                <div className="pointer-events-none absolute inset-x-0 top-0 h-4 bg-gradient-to-b from-white/15 to-transparent" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-4 bg-gradient-to-t from-black/60 to-transparent" />
                <span
                  className={`text-4xl leading-none drop-shadow-[0_0_10px_rgba(255,255,255,0.3)] ${
                    isSpinning ? 'scale-110 blur-[0.4px]' : isJackpotBanner ? 'scale-110 animate-shiny-sparkle' : ''
                  }`}
                >
                  {sym}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Bet Pills */}
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-bold text-slate-300 shrink-0">单次押注</span>
          <div className="grid grid-cols-3 gap-1.5 flex-1">
            {BET_OPTIONS.map((amount) => {
              const active = bet === amount;
              return (
                <button
                  key={amount}
                  type="button"
                  disabled={isSpinning}
                  onClick={() => setBet(amount)}
                  className={`py-1.5 rounded-xl text-xs font-black tabular-nums transition active:scale-95 disabled:opacity-50 ${
                    active
                      ? 'bg-gradient-to-r from-amber-400 to-fuchsia-500 text-slate-950 shadow-[0_0_12px_rgba(244,114,182,0.45)]'
                      : 'bg-slate-800/90 border border-white/12 text-slate-300 hover:text-white'
                  }`}
                >
                  {amount} 币
                </button>
              );
            })}
          </div>
        </div>

        {/* Giant Pull Lever Button */}
        <button
          type="button"
          disabled={isSpinning || tokens < bet}
          onClick={handleSpin}
          className="mt-2.5 w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 via-pink-500 to-violet-500 disabled:from-slate-800 disabled:via-slate-800 disabled:to-slate-800 disabled:text-slate-500 disabled:border disabled:border-white/10 text-white font-black text-base tracking-wide shadow-[0_6px_22px_rgba(236,72,153,0.4)] active:scale-[0.98] transition"
        >
          {isSpinning
            ? '🎰 转盘飞旋中…'
            : tokens < bet
              ? `🪙 代币不足（需 ${bet} 代币）`
              : '🎰 拉杆开转！'}
        </button>

        {/* Result Banner */}
        <div
          className={`mt-2.5 rounded-xl border px-3 py-2 text-[11px] font-bold leading-snug text-center transition ${bannerStyle}`}
        >
          {bannerText}
        </div>

        {/* Compact Payout Table */}
        <div className="mt-2.5 grid grid-cols-5 gap-1">
          {PAYOUT_TABLE.map((row) => (
            <div
              key={row.combo}
              className={`rounded-lg border px-1 py-1 text-center ${row.accent}`}
            >
              <div className="text-[9px] font-bold leading-tight whitespace-nowrap">{row.combo}</div>
              <div className="text-[10px] font-black leading-tight tabular-nums">{row.mult}</div>
            </div>
          ))}
        </div>
      </section>
      )}

      {/* Pachinko Stage */}
      {mode === 'pachinko' && (
        <section
          className={`rounded-2xl border p-3 transition ${
            lastPachinkoOutcome?.isJackpot
              ? 'border-amber-300 shadow-[0_0_28px_rgba(250,204,21,0.38)]'
              : 'border-fuchsia-400/50 shadow-[0_0_22px_rgba(217,70,239,0.16)]'
          }`}
          style={{
            background:
              'linear-gradient(180deg, rgba(30,12,54,0.97) 0%, rgba(15,23,42,0.97) 55%, rgba(42,10,56,0.98) 100%)',
          }}
        >
          <div className="flex items-center justify-between mb-2 px-0.5">
            <span className="text-[11px] font-black text-fuchsia-200 tracking-wide">
              🟣 霓虹柏青哥弹珠盘
            </span>
            <span className="text-[10px] font-bold text-slate-300 tabular-nums">
              已发射 {totalPachinkoDrops} 球
            </span>
          </div>

          {/* Visual Pegboard */}
          <div className="rounded-2xl border border-fuchsia-400/35 bg-black/65 p-2.5 shadow-inner relative overflow-hidden">
            <div className="flex flex-col items-center gap-2.5 py-1.5">
              {[7, 6, 7, 6].map((pegCount, rowIdx) => (
                <div key={`peg_row_${rowIdx}`} className="flex items-center justify-center gap-5">
                  {Array.from({ length: pegCount }).map((_, pegIdx) => (
                    <span
                      key={`peg_${rowIdx}_${pegIdx}`}
                      className={`w-2 h-2 rounded-full transition ${
                        isDropping
                          ? (rowIdx + pegIdx) % 2 === 0
                            ? 'bg-fuchsia-300 shadow-[0_0_8px_#e879f9] animate-pulse'
                            : 'bg-cyan-300 shadow-[0_0_8px_#67e8f9]'
                          : 'bg-gradient-to-br from-amber-200 to-fuchsia-400/80 shadow-[0_0_4px_rgba(244,114,182,0.5)]'
                      }`}
                    />
                  ))}
                </div>
              ))}
            </div>

            {isDropping && (
              <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 text-lg animate-bounce">
                🔮
              </div>
            )}

            {/* 5 Glowing Prize Pockets */}
            <div className="mt-2.5 grid grid-cols-5 gap-1">
              {PACHINKO_POCKETS.map((pocket, idx) => {
                const isHit = activePocketIdx === idx;
                return (
                  <div
                    key={pocket.label}
                    className={`rounded-xl border px-1 py-1.5 text-center transition ${
                      isHit ? pocket.hitCls : pocket.idleCls
                    }`}
                  >
                    <div className="text-[9px] font-black leading-tight whitespace-nowrap">
                      {pocket.label}
                    </div>
                    <div className="text-[8.5px] font-bold opacity-90 mt-0.5 tabular-nums whitespace-nowrap">
                      {pocket.sub}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bet Selector */}
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-bold text-slate-300 shrink-0">单球投入</span>
            <div className="grid grid-cols-3 gap-1.5 flex-1">
              {PACHINKO_BETS.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  disabled={isDropping}
                  onClick={() => setPachinkoBet(amount)}
                  className={`py-1.5 rounded-xl text-xs font-black tabular-nums transition active:scale-95 disabled:opacity-50 ${
                    pachinkoBet === amount
                      ? 'bg-gradient-to-r from-fuchsia-400 to-amber-300 text-slate-950 shadow-[0_0_12px_rgba(232,121,249,0.45)]'
                      : 'bg-slate-800/90 border border-white/12 text-slate-300 hover:text-white'
                  }`}
                >
                  {amount} 币
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={isDropping || tokens < pachinkoBet || !onPlayPachinko}
            onClick={handlePachinko}
            className="mt-2.5 w-full py-3.5 rounded-2xl bg-gradient-to-r from-fuchsia-500 via-purple-500 to-amber-400 disabled:from-slate-800 disabled:via-slate-800 disabled:to-slate-800 disabled:text-slate-500 disabled:border disabled:border-white/10 text-white font-black text-base tracking-wide shadow-[0_6px_22px_rgba(192,132,252,0.38)] active:scale-[0.98] transition"
          >
            {isDropping
              ? '🟣 弹珠飞速弹落中…'
              : tokens < pachinkoBet
                ? `🪙 代币不足（需 ${pachinkoBet} 代币）`
                : '🟣 发射弹珠'}
          </button>

          <div
            className={`mt-2.5 rounded-xl border px-3 py-2 text-[11px] font-bold leading-snug text-center transition ${
              isDropping
                ? 'border-fuchsia-400/55 bg-fuchsia-500/15 text-fuchsia-100'
                : lastPachinkoOutcome?.isJackpot
                  ? 'border-amber-300 bg-gradient-to-r from-amber-500/30 via-fuchsia-500/25 to-amber-500/30 text-amber-100 shadow-[0_0_20px_rgba(251,191,36,0.32)]'
                  : lastPachinkoOutcome && lastPachinkoOutcome.pocketIdx >= 1
                    ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-100'
                    : 'border-white/12 bg-slate-900/80 text-slate-200'
            }`}
          >
            {isDropping
              ? '🔮 叮叮当当！正在落入奖励槽…'
              : lastPachinkoOutcome
                ? `【${lastPachinkoOutcome.pocketLabel}】${lastPachinkoOutcome.rewardText}`
                : '投入代币发射弹珠，撞进树果盲盒、糖果锦囊或 10× 头奖槽！'}
          </div>
        </section>
      )}

      {/* Coin Pusher Stage */}
      {mode === 'pusher' && (
        <section
          className={`rounded-2xl border p-3 transition ${
            lastPusherOutcome?.jackpotTriggered
              ? 'border-amber-300 shadow-[0_0_28px_rgba(250,204,21,0.4)]'
              : 'border-amber-400/50 shadow-[0_0_22px_rgba(245,158,11,0.16)]'
          }`}
          style={{
            background:
              'linear-gradient(180deg, rgba(69,26,3,0.88) 0%, rgba(15,23,42,0.97) 58%, rgba(30,27,75,0.96) 100%)',
          }}
        >
          <div className="flex items-center justify-between mb-2 px-0.5">
            <span className="text-[11px] font-black text-amber-200 tracking-wide">
              🪙 黄金狂潮推币机
            </span>
            <span className="text-[10px] font-bold text-amber-300 tabular-nums">
              累计推落 {pusherCoins.toLocaleString()} 币 · {totalPusherDrops} 次
            </span>
          </div>

          {/* Visual Coin Tray & Stacked Gold Deck */}
          <div className="rounded-2xl border border-amber-400/35 bg-black/65 p-3 shadow-inner overflow-hidden">
            {/* Upper Pusher Shelf */}
            <div
              className={`rounded-xl border border-amber-300/45 bg-gradient-to-b from-amber-500/25 to-amber-900/30 px-2 py-2 flex items-center justify-center gap-1.5 transition-transform duration-300 ${
                pusherPulse ? 'translate-y-1.5 shadow-[0_0_16px_rgba(251,191,36,0.55)]' : ''
              }`}
            >
              {Array.from({ length: 8 }).map((_, idx) => (
                <span
                  key={`top_coin_${idx}`}
                  className="text-base leading-none drop-shadow-[0_0_6px_rgba(250,204,21,0.65)]"
                >
                  🪙
                </span>
              ))}
            </div>

            {/* Tray Rim */}
            <div className="my-2 h-1.5 rounded-full bg-gradient-to-r from-amber-600/50 via-yellow-300 to-amber-600/50 shadow-[0_0_10px_rgba(251,191,36,0.5)]" />

            {/* Lower Tray */}
            <div className="rounded-xl border border-white/10 bg-slate-900/85 px-2 py-2 flex items-center justify-between text-[10px]">
              <span className="text-amber-200 font-bold">🎁 25% 惊喜：金蔓莓果 / 星尘</span>
              <span className="text-fuchsia-200 font-black">满100%必爆狂潮</span>
            </div>

            {/* Live Frenzy Progress Meter */}
            <div className="mt-2.5">
              <div className="flex items-center justify-between text-[10px] font-black mb-1">
                <span className="text-amber-200">推落狂潮进度 {pusherMeter}%</span>
                <span className="text-slate-300 tabular-nums">{Math.min(100, pusherMeter)}/100</span>
              </div>
              <div className="h-3 rounded-full bg-slate-900 border border-amber-400/35 overflow-hidden p-0.5">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    pusherMeter >= 75
                      ? 'bg-gradient-to-r from-amber-400 via-orange-400 to-fuchsia-400 shadow-[0_0_12px_rgba(251,191,36,0.8)] animate-pulse'
                      : 'bg-gradient-to-r from-amber-500 to-yellow-300'
                  }`}
                  style={{ width: `${Math.max(4, Math.min(100, pusherMeter))}%` }}
                />
              </div>
            </div>
          </div>

          {/* Bet Buttons */}
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={tokens < 15 || !onDropCoinPusher}
              onClick={() => handleDropPusher(15)}
              className="py-3 px-2 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 disabled:border disabled:border-white/10 text-slate-950 font-black text-sm shadow-[0_4px_16px_rgba(251,191,36,0.35)] active:scale-95 transition"
            >
              🪙 投 15 币
            </button>
            <button
              type="button"
              disabled={tokens < 50 || !onDropCoinPusher}
              onClick={() => handleDropPusher(50)}
              className="py-3 px-2 rounded-2xl bg-gradient-to-r from-orange-500 via-amber-400 to-fuchsia-400 disabled:from-slate-800 disabled:via-slate-800 disabled:to-slate-800 disabled:text-slate-500 disabled:border disabled:border-white/10 text-slate-950 font-black text-sm shadow-[0_4px_18px_rgba(249,115,22,0.4)] active:scale-95 transition"
            >
              💥 投 50 币（猛推）
            </button>
          </div>

          <div
            className={`mt-2.5 rounded-xl border px-3 py-2 text-[11px] font-bold leading-snug text-center transition ${
              lastPusherOutcome?.jackpotTriggered
                ? 'border-amber-300 bg-gradient-to-r from-amber-500/30 via-fuchsia-500/25 to-amber-500/30 text-amber-100 shadow-[0_0_20px_rgba(251,191,36,0.35)]'
                : lastPusherOutcome
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-100'
                  : 'border-white/12 bg-slate-900/80 text-slate-200'
            }`}
          >
            {lastPusherOutcome
              ? lastPusherOutcome.rewardText
              : '投币推动金币堆积台！进度满 100% 触发狂潮：5×币 + 神奇糖果 + 40星尘 + 金蔓莓果！'}
          </div>
        </section>
      )}

      {/* Prize Redemption Room */}
      <section className="poke-card rounded-2xl p-2.5 border border-amber-400/35">
        <div className="flex items-center justify-between gap-2 mb-2 px-0.5">
          <div className="text-xs font-black text-amber-200 flex items-center gap-1.5">
            <Gift className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>🎁 玉虹奖品兑换屋</span>
          </div>
          <span className="text-[9.5px] font-bold text-slate-300 tabular-nums">
            孵化屋 {eggCount}/{HATCHERY_MAX_EGGS}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {GAME_CORNER_PRIZES.map((prize) => {
            const isPokemon = prize.kind === 'pokemon' && prize.speciesId !== undefined;
            const isUncaught =
              isPokemon && prize.speciesId !== undefined && !state.pokedex[prize.speciesId]?.caught;
            const isEggFull = prize.kind === 'shiny_egg' && hatcheryFull;
            const canAfford = tokens >= prize.cost;
            const disabled = !canAfford || isEggFull;
            const ownedLabel = getOwnedCountLabel(prize);

            return (
              <div
                key={prize.id}
                className={`relative rounded-2xl border p-2 flex flex-col justify-between gap-1.5 transition ${
                  prize.shiny || prize.kind === 'shiny_egg'
                    ? 'border-amber-400/65 bg-gradient-to-b from-amber-500/18 via-fuchsia-950/35 to-slate-950/90 shadow-[0_0_14px_rgba(250,204,21,0.16)]'
                    : 'border-white/12 bg-slate-900/75'
                }`}
              >
                {/* Badges */}
                <div className="absolute top-1.5 right-1.5 flex items-center gap-1 z-10">
                  {prize.tag && (
                    <span className="px-1 py-[1px] rounded bg-amber-400 text-slate-950 text-[8px] font-black leading-none shadow">
                      {prize.tag}
                    </span>
                  )}
                  {isUncaught && (
                    <span className="px-1 py-[1px] rounded bg-emerald-400 text-slate-950 text-[8px] font-black leading-none shadow">
                      NEW
                    </span>
                  )}
                </div>

                {/* Sprite or Icon */}
                <div className="flex flex-col items-center text-center pt-1">
                  {isPokemon && prize.speciesId !== undefined ? (
                    <div className={prize.shiny ? 'animate-poke-bob' : ''}>
                      <PokemonSprite speciesId={prize.speciesId} shiny={prize.shiny} size={56} />
                    </div>
                  ) : (
                    <div className="w-14 h-14 rounded-2xl bg-black/45 border border-white/12 flex items-center justify-center text-3xl shadow-inner">
                      {prize.icon ?? '🎁'}
                    </div>
                  )}

                  <div className="mt-1 text-[10.5px] font-black text-white leading-tight line-clamp-2 min-h-[26px]">
                    {prize.name}
                  </div>
                  <div className="mt-0.5 text-[9px] text-slate-300/90 leading-tight line-clamp-2 min-h-[22px]">
                    {prize.desc}
                  </div>
                </div>

                {/* Cost & Redeem Button */}
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[9.5px] px-0.5">
                    <span className="font-black text-amber-300 tabular-nums">
                      🪙 {prize.cost.toLocaleString()}
                    </span>
                    {ownedLabel ? (
                      <span
                        className={`font-bold tabular-nums ${
                          isEggFull ? 'text-rose-300' : 'text-slate-400'
                        }`}
                      >
                        {ownedLabel}
                      </span>
                    ) : (
                      isPokemon &&
                      !isUncaught && (
                        <span className="font-bold text-cyan-300">重复融合</span>
                      )
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleRedeem(prize)}
                    className={`w-full py-1.5 rounded-xl font-black text-[11px] transition active:scale-95 disabled:opacity-45 ${
                      isEggFull
                        ? 'bg-rose-950/70 border border-rose-400/40 text-rose-200'
                        : prize.shiny || prize.kind === 'shiny_egg'
                          ? 'bg-gradient-to-r from-amber-400 to-fuchsia-400 text-slate-950 shadow'
                          : 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 shadow'
                    }`}
                  >
                    {isEggFull ? '孵化屋已满' : '兑换'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
