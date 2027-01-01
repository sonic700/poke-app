import { countTotalDex } from './stats';
import type { GameState, TrainerProfileState } from '../types/game';

export interface TrainerAvatarDef {
  id: string;
  name: string;
  icon: string;
  bg: string;
}

export const TRAINER_AVATARS: TrainerAvatarDef[] = [
  { id: 'red', name: '赤红', icon: '🧢', bg: 'linear-gradient(135deg, #ef4444 0%, #991b1b 100%)' },
  { id: 'serena', name: '莎莉娜', icon: '🎀', bg: 'linear-gradient(135deg, #ec4899 0%, #9d174d 100%)' },
  { id: 'steven', name: '大吾', icon: '💠', bg: 'linear-gradient(135deg, #38bdf8 0%, #1e3a8a 100%)' },
  { id: 'cynthia', name: '竹兰', icon: '🖤', bg: 'linear-gradient(135deg, #f59e0b 0%, #1e1b4b 100%)' },
  { id: 'n', name: 'N', icon: '🌿', bg: 'linear-gradient(135deg, #10b981 0%, #064e3b 100%)' },
  { id: 'champion', name: '冠军', icon: '👑', bg: 'linear-gradient(135deg, #facc15 0%, #b45309 100%)' },
  { id: 'shiny_hunter', name: '闪光猎人', icon: '✨', bg: 'linear-gradient(135deg, #a855f7 0%, #3b0764 100%)' },
  { id: 'professor', name: '博士', icon: '🔬', bg: 'linear-gradient(135deg, #64748b 0%, #1e293b 100%)' },
];

export const TRAINER_AVATAR_MAP: Record<string, TrainerAvatarDef> = Object.fromEntries(
  TRAINER_AVATARS.map((a) => [a.id, a])
);

export interface TrainerBorderDef {
  id: string;
  name: string;
  desc: string;
  borderClass: string;
  glowClass: string;
  title: string;
  checkUnlocked: (state: GameState) => boolean;
}

export const TRAINER_BORDERS: TrainerBorderDef[] = [
  {
    id: 'classic',
    name: '经典训练家',
    desc: '始终解锁',
    borderClass: 'border-slate-400/55',
    glowClass: 'shadow-[0_0_20px_rgba(148,163,184,0.18)]',
    title: '新手训练家',
    checkUnlocked: () => true,
  },
  {
    id: 'kanto_gold',
    name: '关都金辉',
    desc: '击败关都联盟',
    borderClass: 'border-amber-400/80',
    glowClass: 'shadow-[0_0_28px_rgba(251,191,36,0.38)]',
    title: '关都冠军',
    checkUnlocked: (state) =>
      state.clearedRegions.includes('kanto') || state.defeatedGymIds.includes('kanto_league'),
  },
  {
    id: 'johto_silver',
    name: '城都银月',
    desc: '击败城都联盟',
    borderClass: 'border-slate-200/80',
    glowClass: 'shadow-[0_0_26px_rgba(226,232,240,0.35)]',
    title: '城都冠军',
    checkUnlocked: (state) =>
      state.clearedRegions.includes('johto') || state.defeatedGymIds.includes('johto_league'),
  },
  {
    id: 'hoenn_emerald',
    name: '丰缘翠玉',
    desc: '击败丰缘联盟',
    borderClass: 'border-emerald-400/80',
    glowClass: 'shadow-[0_0_28px_rgba(52,211,153,0.36)]',
    title: '丰缘冠军',
    checkUnlocked: (state) =>
      state.clearedRegions.includes('hoenn') || state.defeatedGymIds.includes('hoenn_league'),
  },
  {
    id: 'kalos_prism',
    name: '卡洛斯棱镜',
    desc: '击败卡洛斯联盟',
    borderClass: 'border-pink-400/85',
    glowClass: 'shadow-[0_0_30px_rgba(244,114,182,0.4)]',
    title: '卡洛斯霸主',
    checkUnlocked: (state) =>
      state.clearedRegions.includes('kalos') || state.defeatedGymIds.includes('kalos_league'),
  },
  {
    id: 'shiny_hunter',
    name: '闪光星环',
    desc: '收集 ≥10 只闪光图鉴',
    borderClass: 'border-purple-400/85',
    glowClass: 'shadow-[0_0_30px_rgba(192,132,252,0.42)]',
    title: '✨闪光猎人',
    checkUnlocked: (state) => countTotalDex(state).shiny >= 10,
  },
  {
    id: 'elite_crimson',
    name: '巅峰绯焰',
    desc: '任意传说 Boss 通关 E-V✨',
    borderClass: 'border-rose-400/90',
    glowClass: 'shadow-[0_0_32px_rgba(251,113,133,0.45)]',
    title: '🔥巅峰征服者',
    checkUnlocked: (state) =>
      Object.values(state.raidTierCleared ?? {}).some((tier) => typeof tier === 'number' && tier >= 5),
  },
  {
    id: 'dex_master',
    name: '图鉴皇冠',
    desc: '全国图鉴 ≥300',
    borderClass: 'border-yellow-300/90',
    glowClass: 'shadow-[0_0_34px_rgba(253,224,71,0.45)]',
    title: '👑图鉴大师',
    checkUnlocked: (state) => countTotalDex(state).caught >= 300,
  },
  {
    id: 'happy_park',
    name: '开心果',
    desc: '培育屋抚摸互动满 50 次',
    borderClass: 'border-lime-400/85',
    glowClass: 'shadow-[0_0_28px_rgba(163,230,53,0.4)]',
    title: '公园开心果',
    checkUnlocked: (s) => (s.daycare?.interactions ?? 0) >= 50,
  },
  {
    id: 'god_of_gods',
    name: '众神之神',
    desc: '通关阿尔宙斯精英模式 E-V✨',
    borderClass: 'border-amber-200/95',
    glowClass: 'shadow-[0_0_38px_rgba(253,230,138,0.58)]',
    title: '众神之神',
    checkUnlocked: (s) => (s.worldBoss?.arceusEliteCleared ?? 0) >= 5,
  },
];

export const TRAINER_BORDER_MAP: Record<string, TrainerBorderDef> = Object.fromEntries(
  TRAINER_BORDERS.map((b) => [b.id, b])
);

export const DEFAULT_TRAINER_PROFILE: TrainerProfileState = {
  avatarId: 'red',
  borderId: 'classic',
};

export function getUnlockedBorderIds(state: GameState): string[] {
  return TRAINER_BORDERS.filter((b) => b.checkUnlocked(state)).map((b) => b.id);
}

export function selectTrainerAvatar(state: GameState, avatarId: string): GameState {
  if (!TRAINER_AVATAR_MAP[avatarId]) {
    return state;
  }
  const current = state.trainerProfile ?? DEFAULT_TRAINER_PROFILE;
  if (current.avatarId === avatarId) {
    return state;
  }
  return {
    ...state,
    trainerProfile: {
      avatarId,
      borderId: current.borderId || 'classic',
    },
  };
}

export function selectTrainerBorder(state: GameState, borderId: string): GameState {
  const def = TRAINER_BORDER_MAP[borderId];
  if (!def || !def.checkUnlocked(state)) {
    return state;
  }
  const current = state.trainerProfile ?? DEFAULT_TRAINER_PROFILE;
  if (current.borderId === borderId) {
    return state;
  }
  return {
    ...state,
    trainerProfile: {
      avatarId: current.avatarId || 'red',
      borderId,
    },
  };
}
