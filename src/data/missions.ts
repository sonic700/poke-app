import type { BallId, BerryId, RegionId } from '../types/game';

export type MissionCategory = 'daily' | 'achievement';

export type MissionMetric =
  | 'daily_battles'
  | 'daily_catches'
  | 'daily_raids'
  | 'daily_berries'
  | 'daily_gyms'
  | 'dex_caught'
  | 'shiny_caught'
  | 'gyms_defeated'
  | 'region_cleared'
  | 'mega_stones'
  | 'legendary_caught'
  | 'total_catches';

export interface MissionReward {
  coins?: number;
  stardust?: number;
  raidTickets?: number;
  supremeGems?: number;
  balls?: Partial<Record<BallId, number>>;
  berries?: Partial<Record<BerryId, number>>;
}

export interface MissionDef {
  id: string;
  category: MissionCategory;
  title: string;
  desc: string;
  icon: string;
  metric: MissionMetric;
  target: number;
  /** Required when metric === 'region_cleared' */
  regionId?: RegionId;
  reward: MissionReward;
}

/** Daily rotating-reset quests (reset at local midnight via getTodayDateKey) */
export const DAILY_MISSIONS: MissionDef[] = [
  {
    id: 'daily_battles_15',
    category: 'daily',
    title: '每日野外巡逻',
    desc: '今日赢得 15 场宝可梦战斗',
    icon: '⚔️',
    metric: 'daily_battles',
    target: 15,
    reward: {
      coins: 1500,
      stardust: 25,
      balls: { ultra: 3 },
    },
  },
  {
    id: 'daily_catches_10',
    category: 'daily',
    title: '每日抓宠行动',
    desc: '今日成功捕获 10 只宝可梦',
    icon: '🔴',
    metric: 'daily_catches',
    target: 10,
    reward: {
      coins: 1800,
      stardust: 35,
      berries: { golden_razz: 1 },
    },
  },
  {
    id: 'daily_raid_1',
    category: 'daily',
    title: '每日团体战讨伐',
    desc: '今日赢得 1 场传说或 Mega 团体战',
    icon: '🐉',
    metric: 'daily_raids',
    target: 1,
    reward: {
      coins: 3500,
      stardust: 80,
      raidTickets: 2,
      berries: { starf: 1 },
    },
  },
  {
    id: 'daily_berry_1',
    category: 'daily',
    title: '树果调配师',
    desc: '今日使用 1 次树果或幸运蛋增益',
    icon: '🍓',
    metric: 'daily_berries',
    target: 1,
    reward: {
      coins: 1200,
      stardust: 25,
      balls: { ultra: 2 },
      berries: { enigma: 1 },
    },
  },
  {
    id: 'daily_gym_1',
    category: 'daily',
    title: '道馆挑战者',
    desc: '今日击败任意 1 位道馆馆主或联盟冠军',
    icon: '🏅',
    metric: 'daily_gyms',
    target: 1,
    reward: {
      coins: 2800,
      stardust: 60,
      raidTickets: 1,
      berries: { golden_razz: 1 },
    },
  },
];

/** Permanent milestone achievements rewarding generous currencies, Master Balls & rare Berries */
export const ACHIEVEMENT_MISSIONS: MissionDef[] = [
  // Pokédex milestones (15 / 50 / 150 / 350)
  {
    id: 'ach_dex_15',
    category: 'achievement',
    title: '图鉴新星',
    desc: '全国图鉴累计收录 15 种宝可梦',
    icon: '📖',
    metric: 'dex_caught',
    target: 15,
    reward: {
      coins: 2200,
      stardust: 45,
      balls: { ultra: 5 },
      berries: { enigma: 1 },
    },
  },
  {
    id: 'ach_dex_50',
    category: 'achievement',
    title: '地区博物学家',
    desc: '全国图鉴累计收录 50 种宝可梦',
    icon: '📚',
    metric: 'dex_caught',
    target: 50,
    reward: {
      coins: 8500,
      stardust: 130,
      raidTickets: 2,
      balls: { ultra: 10 },
      berries: { enigma: 2 },
    },
  },
  {
    id: 'ach_dex_150',
    category: 'achievement',
    title: '关都级图鉴大师',
    desc: '全国图鉴累计收录 150 种宝可梦',
    icon: '🏆',
    metric: 'dex_caught',
    target: 150,
    reward: {
      coins: 36000,
      stardust: 380,
      raidTickets: 3,
      balls: { master: 1, ultra: 12 },
      berries: { starf: 3 },
    },
  },
  {
    id: 'ach_dex_350',
    category: 'achievement',
    title: '跨世代宝可梦博士',
    desc: '全国图鉴累计收录 350 种宝可梦',
    icon: '🎓',
    metric: 'dex_caught',
    target: 350,
    reward: {
      coins: 120000,
      stardust: 950,
      raidTickets: 5,
      balls: { master: 2 },
      berries: { starf: 5, enigma: 3 },
    },
  },

  // Shiny milestones (1 / 5)
  {
    id: 'ach_shiny_1',
    category: 'achievement',
    title: '初见异色星光',
    desc: '捕获你的第 1 只 ✨ 闪光宝可梦',
    icon: '✨',
    metric: 'shiny_caught',
    target: 1,
    reward: {
      coins: 5500,
      stardust: 120,
      balls: { ultra: 5 },
      berries: { starf: 2 },
    },
  },
  {
    id: 'ach_shiny_5',
    category: 'achievement',
    title: '闪光猎人大师',
    desc: '累计拥有或收录 5 只 ✨ 闪光宝可梦',
    icon: '🌟',
    metric: 'shiny_caught',
    target: 5,
    reward: {
      coins: 48000,
      stardust: 520,
      balls: { master: 1 },
      berries: { starf: 4 },
    },
  },

  // Gym & Champion milestones
  {
    id: 'ach_gym_1',
    category: 'achievement',
    title: '首枚道馆徽章',
    desc: '首次击败道馆馆主并突破等级上限',
    icon: '🛡️',
    metric: 'gyms_defeated',
    target: 1,
    reward: {
      coins: 2500,
      stardust: 50,
      raidTickets: 2,
      balls: { ultra: 5 },
    },
  },
  {
    id: 'ach_champ_kanto',
    category: 'achievement',
    title: '关都联盟冠军',
    desc: '称霸关都石英高原联盟，开启城都远征',
    icon: '👑',
    metric: 'region_cleared',
    regionId: 'kanto',
    target: 1,
    reward: {
      coins: 16000,
      stardust: 240,
      raidTickets: 3,
      balls: { master: 1 },
      berries: { golden_razz: 2 },
    },
  },
  {
    id: 'ach_champ_hoenn',
    category: 'achievement',
    title: '丰缘联盟冠军',
    desc: '制霸丰缘彩幽市联盟，扬名超古代之地',
    icon: '🌊',
    metric: 'region_cleared',
    regionId: 'hoenn',
    target: 1,
    reward: {
      coins: 65000,
      stardust: 580,
      raidTickets: 4,
      balls: { master: 1 },
      berries: { golden_razz: 3, starf: 2 },
    },
  },
  {
    id: 'ach_champ_kalos',
    category: 'achievement',
    title: '卡洛斯巅峰冠军',
    desc: '制霸卡洛斯联盟，解锁终局传说 Mega 团体战',
    icon: '💎',
    metric: 'region_cleared',
    regionId: 'kalos',
    target: 1,
    reward: {
      coins: 260000,
      stardust: 1500,
      raidTickets: 6,
      supremeGems: 5,
      balls: { master: 2 },
      berries: { starf: 5, golden_razz: 5 },
    },
  },

  // Mega & Legendary milestones
  {
    id: 'ach_mega_1',
    category: 'achievement',
    title: '超级进化觉醒',
    desc: '获得你的第 1 颗 Mega 进化石',
    icon: '🧬',
    metric: 'mega_stones',
    target: 1,
    reward: {
      coins: 10000,
      stardust: 180,
      raidTickets: 2,
      berries: { golden_razz: 2 },
    },
  },
  {
    id: 'ach_legendary_1',
    category: 'achievement',
    title: '传说缔约者',
    desc: '首次成功捕获传说或幻之宝可梦',
    icon: '⚡',
    metric: 'legendary_caught',
    target: 1,
    reward: {
      coins: 22000,
      stardust: 320,
      raidTickets: 3,
      balls: { master: 1 },
      berries: { golden_razz: 2 },
    },
  },

  // Total catches milestones (50 / 250)
  {
    id: 'ach_catch_50',
    category: 'achievement',
    title: '熟练捕手',
    desc: '累计成功捕获 50 只宝可梦',
    icon: '🎯',
    metric: 'total_catches',
    target: 50,
    reward: {
      coins: 4200,
      stardust: 75,
      balls: { ultra: 8 },
      berries: { enigma: 1 },
    },
  },
  {
    id: 'ach_catch_250',
    category: 'achievement',
    title: '远征捕手王',
    desc: '累计成功捕获 250 只宝可梦',
    icon: '🔥',
    metric: 'total_catches',
    target: 250,
    reward: {
      coins: 26000,
      stardust: 340,
      raidTickets: 3,
      balls: { master: 1, ultra: 15 },
      berries: { starf: 3 },
    },
  },
];

export const ALL_MISSIONS: MissionDef[] = [...DAILY_MISSIONS, ...ACHIEVEMENT_MISSIONS];

export const MISSION_MAP: Record<string, MissionDef> = Object.fromEntries(
  ALL_MISSIONS.map((m) => [m.id, m])
);
