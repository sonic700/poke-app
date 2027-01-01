import type { BallId, BerryId, UpgradeId, WeatherType } from '../types/game';

export interface BallDef {
  id: BallId;
  name: string;
  price: number;
  /** Catch multiplier on standard wilds */
  multiplier: number;
  /** Color theme for animated Pokéball SVG */
  topColor: string;
  accentColor: string;
  desc: string;
}

export const BALLS: Record<BallId, BallDef> = {
  poke: {
    id: 'poke',
    name: '精灵球',
    price: 0,
    multiplier: 1.0,
    topColor: '#ef4444',
    accentColor: '#ffffff',
    desc: '全自动免费无限投球！无需买球换球，搭配树果与捕获护符提升概率。',
  },
  great: {
    id: 'great',
    name: '超级球',
    price: 160,
    multiplier: 1.5,
    topColor: '#3b82f6',
    accentColor: '#ef4444',
    desc: '捕获率 1.5×，中后期高稀有度路线必备。',
  },
  ultra: {
    id: 'ultra',
    name: '高级球',
    price: 420,
    multiplier: 2.0,
    topColor: '#1e293b',
    accentColor: '#facc15',
    desc: '捕获率 2.0×，狙击未收录与闪光宠利器！',
  },
  dusk: {
    id: 'dusk',
    name: '黑暗球',
    price: 580,
    multiplier: 2.5,
    topColor: '#15803d',
    accentColor: '#f97316',
    desc: '捕获率 2.5×，特殊天气/传说团体战下飙升至 3.0×！',
  },
  timer: {
    id: 'timer',
    name: '计时球',
    price: 680,
    multiplier: 2.7,
    topColor: '#f8fafc',
    accentColor: '#dc2626',
    desc: '持久战神球，常规 2.7×，团体战与高难首领 3.0×！',
  },
  master: {
    id: 'master',
    name: '大师球',
    price: 0, // Sold for Stardust / Raid rewards!
    multiplier: 999,
    topColor: '#7e22ce',
    accentColor: '#ec4899',
    desc: '100% 必中捕获！专留给野生闪光神兽或终极传说！',
  },
};

export const BALL_ORDER: BallId[] = ['poke', 'great', 'ultra', 'dusk', 'timer', 'master'];

export interface BerryDef {
  id: BerryId;
  name: string;
  icon: string;
  price: number;
  charges: number;
  color: string;
  desc: string;
}

export const BERRIES: Record<BerryId, BerryDef> = {
  razz: {
    id: 'razz',
    name: '蔓莓果',
    icon: '🍓',
    price: 180,
    charges: 15,
    color: '#fb7185',
    desc: '接下来 15 场遭遇捕获率 ×1.25（传说战亦生效！）',
  },
  golden_razz: {
    id: 'golden_razz',
    name: '金蔓莓果',
    icon: '🍍',
    price: 520,
    charges: 12,
    color: '#fbbf24',
    desc: '接下来 12 场遭遇捕获率 ×1.5（传说战亦生效！）',
  },
  nanab: {
    id: 'nanab',
    name: '蕉香果',
    icon: '🍌',
    price: 320,
    charges: 20,
    color: '#fde047',
    desc: '接下来 20 场遭遇区域稀有宠权重 ×2 · 群战波次概率翻倍！',
  },
  enigma: {
    id: 'enigma',
    name: '谜芝果',
    icon: '🫐',
    price: 450,
    charges: 20,
    color: '#818cf8',
    desc: '接下来 20 场遭遇未收录图鉴宝可梦出现率 ×3！',
  },
  starf: {
    id: 'starf',
    name: '星桃果',
    icon: '⭐',
    price: 780,
    charges: 25,
    color: '#fde047',
    desc: '接下来 25 场野生遭遇 ✨ 闪光概率 ×2！',
  },
  lucky_egg: {
    id: 'lucky_egg',
    name: '幸运蛋',
    icon: '🥚',
    price: 620,
    charges: 20,
    color: '#34d399',
    desc: '接下来 20 场战斗获得经验 ×1.5！',
  },
};

export const BERRY_ORDER: BerryId[] = ['razz', 'golden_razz', 'nanab', 'enigma', 'starf', 'lucky_egg'];

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  icon: string;
  maxLevel: number;
  baseCost: number;
  costMult: number;
  currency: 'coins' | 'stardust';
  desc: (lv: number) => string;
}

export const UPGRADES: Record<UpgradeId, UpgradeDef> = {
  catch_charm: {
    id: 'catch_charm',
    name: '捕获护符',
    icon: '🎯',
    maxLevel: 10,
    baseCost: 350,
    costMult: 1.65,
    currency: 'coins',
    desc: (lv) => `基础捕获率 +${lv * 3}%（上限同步抬升）`,
  },
  shiny_charm: {
    id: 'shiny_charm',
    name: '闪耀护符',
    icon: '✨',
    maxLevel: 8,
    baseCost: 60,
    costMult: 1.75,
    currency: 'stardust',
    desc: (lv) => `全地区 ✨ 闪光遭遇率 ×${(1 + lv * 0.45).toFixed(2)}`,
  },
  exp_share: {
    id: 'exp_share',
    name: '全体学习装置',
    icon: '📘',
    maxLevel: 10,
    baseCost: 300,
    costMult: 1.6,
    currency: 'coins',
    desc: (lv) => `全队 6 只宝可梦战斗经验 +${lv * 14}%`,
  },
  battle_speed: {
    id: 'battle_speed',
    name: '疾风跑鞋',
    icon: '👟',
    maxLevel: 6,
    baseCost: 500,
    costMult: 1.85,
    currency: 'coins',
    desc: (lv) => `野外遭遇与自动出招节奏加快 +${lv * 10}%`,
  },
  ball_saver: {
    id: 'ball_saver',
    name: '精准投球手套',
    icon: '🧤',
    maxLevel: 8,
    baseCost: 420,
    costMult: 1.65,
    currency: 'coins',
    desc: (lv) => `抓捕失败时 ${lv * 8}% 概率回收精灵球不消耗`,
  },
  raid_power: {
    id: 'raid_power',
    name: '传说讨伐徽章',
    icon: '🔥',
    maxLevel: 10,
    baseCost: 50,
    costMult: 1.7,
    currency: 'stardust',
    desc: (lv) => `团体战全队输出 +${lv * 12}% · 传说捕获率 +${(lv * 0.8).toFixed(1)}%`,
  },
};

export const UPGRADE_ORDER: UpgradeId[] = [
  'catch_charm',
  'shiny_charm',
  'exp_share',
  'battle_speed',
  'ball_saver',
  'raid_power',
];

export function upgradeCost(id: UpgradeId, currentLv: number): number {
  const def = UPGRADES[id];
  return Math.round(def.baseCost * Math.pow(def.costMult, currentLv));
}

export const WEATHER_META: Record<
  WeatherType,
  { name: string; icon: string; color: string; bonusDesc: string }
> = {
  clear: { name: '晴朗', icon: '☀️', color: '#fbbf24', bonusDesc: '火/草属性招式伤害 +10%' },
  rain: { name: '雨天', icon: '🌧️', color: '#60a5fa', bonusDesc: '水属性伤害 +15% · 解锁雨天限定怪与 Mega 战' },
  thunderstorm: { name: '雷暴', icon: '⛈️', color: '#facc15', bonusDesc: '电属性伤害 +15% · 雷系稀有宠与电龙 Mega 现身' },
  gale: { name: '强风', icon: '🌪️', color: '#34d399', bonusDesc: '飞行/龙属性伤害 +15% · 大比鸟/暴飞龙 Mega 现身' },
  blizzard: { name: '暴雪', icon: '❄️', color: '#67e8f9', bonusDesc: '冰属性伤害 +15% · 暴雪王 Mega 与冰系稀有宠现身' },
  sandstorm: { name: '沙暴', icon: '🏜️', color: '#d6b47e', bonusDesc: '岩石/地面/钢伤害 +15% · 班基拉斯/烈咬陆鲨 Mega 现身' },
};

export const ALL_WEATHERS: WeatherType[] = [
  'clear',
  'rain',
  'thunderstorm',
  'gale',
  'blizzard',
  'sandstorm',
];
