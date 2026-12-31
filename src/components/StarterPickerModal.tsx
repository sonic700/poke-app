import { Check, Sparkles, User } from 'lucide-react';
import { useRef, useState } from 'react';
import { TYPE_META } from '../data/types';
import type { PokemonType } from '../types/game';
import { PokeballIcon, PokemonSprite } from './PokemonSprite';

export type StarterSpeciesId = 1 | 4 | 7;

export interface StarterPickerModalProps {
  onSelectStarter: (speciesId: StarterSpeciesId, trainerName: string) => void;
}

interface StarterOption {
  speciesId: StarterSpeciesId;
  dexLabel: string;
  name: string;
  types: PokemonType[];
  playstyleTag: string;
  evoLine: string;
  accent: string;
  glowBg: string;
  borderActive: string;
}

const RANDOM_TRAINER_NAMES = ['赤红', '青绿', '小智', '竹兰', '大吾', '小遥', '希罗娜', '阿渡'];

const STARTER_OPTIONS: StarterOption[] = [
  {
    speciesId: 1,
    dexLabel: '#001',
    name: '妙蛙种子',
    types: ['grass', 'poison'],
    playstyleTag: '稳健克制小刚小霞',
    evoLine: '妙蛙草 → 妙蛙花 · 可Mega进化',
    accent: '#4ade80',
    glowBg: 'radial-gradient(circle, rgba(74,222,128,0.28) 0%, transparent 72%)',
    borderActive: 'rgba(74, 222, 128, 0.72)',
  },
  {
    speciesId: 4,
    dexLabel: '#004',
    name: '小火龙',
    types: ['fire'],
    playstyleTag: '高攻速推暴走喷火龙',
    evoLine: '火恐龙 → 喷火龙 · X/Y双Mega',
    accent: '#fb923c',
    glowBg: 'radial-gradient(circle, rgba(251,146,60,0.3) 0%, transparent 72%)',
    borderActive: 'rgba(251, 146, 60, 0.76)',
  },
  {
    speciesId: 7,
    dexLabel: '#007',
    name: '杰尼龟',
    types: ['water'],
    playstyleTag: '铁壁水炮全能水箭龟',
    evoLine: '卡咪龟 → 水箭龟 · 攻防兼备',
    accent: '#60a5fa',
    glowBg: 'radial-gradient(circle, rgba(96,165,250,0.28) 0%, transparent 72%)',
    borderActive: 'rgba(96, 165, 250, 0.75)',
  },
];

export function StarterPickerModal({ onSelectStarter }: StarterPickerModalProps) {
  const [selectedId, setSelectedId] = useState<StarterSpeciesId>(4);
  const [trainerName, setTrainerName] = useState<string>('');
  const [nameError, setNameError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const selectedStarter =
    STARTER_OPTIONS.find((item) => item.speciesId === selectedId) ?? STARTER_OPTIONS[0];

  const handleRandomName = () => {
    const pick =
      RANDOM_TRAINER_NAMES[Math.floor(Math.random() * RANDOM_TRAINER_NAMES.length)] ?? '赤红';
    setTrainerName(pick);
    setNameError(null);
  };

  const handleConfirm = () => {
    const cleanName = trainerName.trim();
    if (!cleanName) {
      setNameError('请先输入你的训练家名称，或点击右侧随机生成');
      inputRef.current?.focus();
      return;
    }
    setNameError(null);
    onSelectStarter(selectedId, cleanName);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04070e]/90 backdrop-blur-sm p-3"
      role="dialog"
      aria-modal="true"
      aria-labelledby="starter-picker-title"
    >
      <div className="relative w-full max-w-[382px] max-h-[92dvh] overflow-y-auto poke-scroll rounded-3xl border border-amber-400/35 bg-gradient-to-b from-[#17213a] via-[#11192d] to-[#0b101d] shadow-[0_24px_64px_rgba(0,0,0,0.75)]">
        {/* Top Accent Ribbon */}
        <div
          className="h-1.5 w-full"
          style={{
            background:
              'linear-gradient(90deg, #4ade80 0%, #facc15 35%, #fb923c 66%, #60a5fa 100%)',
          }}
        />

        <div className="p-4">
          {/* Professor Oak Lab Welcome Header */}
          <div className="relative rounded-2xl border border-white/10 bg-gradient-to-br from-[#1d2b4c]/90 to-[#11192d]/95 p-3 overflow-hidden">
            {/* Subtle Pokéball Watermark */}
            <svg
              viewBox="0 0 80 80"
              className="pointer-events-none absolute -right-3 -bottom-4 w-24 h-24 opacity-[0.07]"
              aria-hidden="true"
            >
              <circle cx="40" cy="40" r="34" fill="none" stroke="#f8fafc" strokeWidth="6" />
              <line x1="6" y1="40" x2="74" y2="40" stroke="#f8fafc" strokeWidth="6" />
              <circle cx="40" cy="40" r="10" fill="none" stroke="#f8fafc" strokeWidth="6" />
            </svg>

            <div className="flex items-start gap-2.5 relative">
              {/* Professor Oak Crest Emblem */}
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-300/25 via-amber-500/20 to-red-500/20 border border-amber-300/40 flex flex-col items-center justify-center shrink-0 shadow-inner">
                <PokeballIcon ballId="poke" size={24} />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="px-1.5 py-[1px] rounded-md bg-amber-400/20 border border-amber-400/45 text-[9.5px] font-black text-amber-200 tracking-wide">
                    大木博士研究所
                  </span>
                  <span className="text-[9.5px] text-slate-400 font-semibold">关都 · 真新镇</span>
                </div>
                <h2
                  id="starter-picker-title"
                  className="mt-1 text-sm font-black text-white tracking-tight flex items-center gap-1"
                >
                  <span>欢迎来到宝可梦的世界！</span>
                  <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                </h2>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-300">
                  桌面上的 3 枚精灵球里藏着你的第一位初始伙伴。选定搭档后，即刻踏上横跨六大地区的图鉴远征！
                </p>
              </div>
            </div>
          </div>

          {/* Step 1: Custom Trainer Name Input (Prominent) */}
          <div className="mt-3 rounded-2xl border border-sky-400/30 bg-black/35 p-2.5">
            <label
              htmlFor="starter-trainer-name"
              className="flex items-center justify-between text-[11px] font-black text-sky-200"
            >
              <span className="flex items-center gap-1">
                <User className="w-3.5 h-3.5 text-sky-300" />
                步骤 1 · 自定义训练家名称
              </span>
              <span className="text-[9.5px] font-bold text-slate-400">最多 14 字</span>
            </label>
            <div className="mt-1.5 flex items-center gap-1.5">
              <input
                ref={inputRef}
                id="starter-trainer-name"
                type="text"
                value={trainerName}
                maxLength={14}
                placeholder="请输入你的训练家名称（如：小智）"
                onChange={(e) => {
                  setTrainerName(e.target.value);
                  if (nameError) setNameError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleConfirm();
                }}
                className={`min-w-0 flex-1 rounded-xl border bg-[#0d1424] px-3 py-2 text-xs font-bold text-white placeholder:text-slate-500 focus:outline-none ${
                  nameError
                    ? 'border-rose-400/80 focus:border-rose-400'
                    : 'border-white/15 focus:border-amber-400/75'
                }`}
              />
              <button
                type="button"
                onClick={handleRandomName}
                className="shrink-0 rounded-xl border border-amber-400/45 bg-amber-400/18 px-2.5 py-2 text-[11px] font-black text-amber-200 active:scale-95 transition"
              >
                🎲 随机
              </button>
            </div>
            {nameError && (
              <p className="mt-1.5 text-[10px] font-bold text-rose-300">{nameError}</p>
            )}
          </div>

          {/* Step 2: 3 Starter Selection Cards */}
          <div className="mt-3 flex items-center justify-between px-0.5 text-[11px] font-black text-amber-200">
            <span>步骤 2 · 选择初始伙伴</span>
            <span className="text-[9.5px] font-bold text-slate-400">点击卡片切换</span>
          </div>
          <div className="mt-1.5 flex flex-col gap-2">
            {STARTER_OPTIONS.map((starter) => {
              const isSelected = starter.speciesId === selectedId;
              return (
                <button
                  key={starter.speciesId}
                  type="button"
                  onClick={() => setSelectedId(starter.speciesId)}
                  aria-pressed={isSelected}
                  className="group relative w-full rounded-2xl p-2.5 text-left transition-all active:scale-[0.985]"
                  style={{
                    background: isSelected
                      ? 'linear-gradient(135deg, rgba(31,44,72,0.98) 0%, rgba(18,26,44,0.98) 100%)'
                      : 'linear-gradient(180deg, rgba(22,30,48,0.84) 0%, rgba(14,20,34,0.9) 100%)',
                    border: `1.5px solid ${
                      isSelected ? starter.borderActive : 'rgba(148,163,184,0.16)'
                    }`,
                    boxShadow: isSelected
                      ? `0 0 22px -4px ${starter.borderActive}`
                      : 'none',
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    {/* Sprite Stage Pedestal */}
                    <div className="relative w-[80px] h-[80px] rounded-2xl bg-black/35 border border-white/8 flex items-center justify-center shrink-0 overflow-hidden">
                      <div
                        className="pointer-events-none absolute inset-0 transition-opacity"
                        style={{
                          background: starter.glowBg,
                          opacity: isSelected ? 1 : 0.45,
                        }}
                      />
                      <div className="pointer-events-none absolute bottom-2 w-12 h-2.5 rounded-full bg-black/50 blur-[2px]" />
                      <div className={isSelected ? 'animate-poke-bob' : ''}>
                        <PokemonSprite speciesId={starter.speciesId} size={76} />
                      </div>
                    </div>

                    {/* Starter Info & Playstyle Tag */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-baseline gap-1.5 min-w-0">
                          <span className="text-[14px] font-black text-white truncate">
                            {starter.name}
                          </span>
                          <span className="text-[10px] font-bold text-slate-400 tabular-nums shrink-0">
                            {starter.dexLabel}
                          </span>
                        </div>

                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all ${
                            isSelected
                              ? 'text-slate-950 scale-100'
                              : 'border border-white/20 bg-white/5 text-transparent scale-90'
                          }`}
                          style={isSelected ? { backgroundColor: starter.accent } : undefined}
                        >
                          <Check className="w-3.5 h-3.5" strokeWidth={3} />
                        </span>
                      </div>

                      {/* Authentic TYPE_META Badges */}
                      <div className="mt-1 flex items-center gap-1 flex-wrap">
                        {starter.types.map((t) => (
                          <span
                            key={t}
                            className="px-1.5 py-[1px] rounded text-[9.5px] font-extrabold"
                            style={{
                              color: TYPE_META[t].color,
                              backgroundColor: TYPE_META[t].bg,
                            }}
                          >
                            {TYPE_META[t].name}
                          </span>
                        ))}
                        <span
                          className="px-1.5 py-[1px] rounded-md text-[9.5px] font-extrabold border"
                          style={{
                            color: starter.accent,
                            backgroundColor: 'rgba(15,23,42,0.72)',
                            borderColor: `${starter.accent}44`,
                          }}
                        >
                          {starter.playstyleTag}
                        </span>
                      </div>

                      <div className="mt-1.5 text-[10px] text-slate-400 truncate">
                        {starter.evoLine}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Confirmation Hint & Bold CTA */}
          <div className="mt-3">
            <div className="mb-1.5 flex items-center justify-between px-1 text-[10px] text-slate-400">
              <span>
                已选初始伙伴：
                <strong className="font-black" style={{ color: selectedStarter.accent }}>
                  {selectedStarter.name}
                </strong>
              </span>
              <span>初始 Lv.5 · 附赠皮卡丘 + 35 精灵球</span>
            </div>
            <button
              type="button"
              onClick={handleConfirm}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-rose-500 via-red-500 to-amber-500 text-white text-[13.5px] font-black tracking-wide shadow-[0_8px_24px_rgba(239,68,68,0.38)] active:scale-[0.98] transition"
            >
              🔴 带上伙伴出发！
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
