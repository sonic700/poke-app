import type { HeldItemId } from '../types/game';

export interface HeldItemDef {
  id: HeldItemId;
  name: string;
  icon: string;
  price: number;
  color: string;
  shortTag: string;
  desc: string;
}

export const HELD_ITEMS: Record<HeldItemId, HeldItemDef> = {
  life_orb: {
    id: 'life_orb',
    name: '生命宝珠',
    icon: '🔮',
    price: 2800,
    color: '#f43f5e',
    shortTag: '伤+30%/-10%HP',
    desc: '攻击伤害 +30%，每次出手自损 10% 最大 HP（保底剩 1 HP）',
  },
  choice_band: {
    id: 'choice_band',
    name: '讲究头带',
    icon: '🎗️',
    price: 2400,
    color: '#f97316',
    shortTag: '物攻+50%',
    desc: '携带者物攻永久提升 +50%',
  },
  choice_specs: {
    id: 'choice_specs',
    name: '讲究眼镜',
    icon: '👓',
    price: 2400,
    color: '#38bdf8',
    shortTag: '特攻+50%',
    desc: '携带者特攻永久提升 +50%',
  },
  leftovers: {
    id: 'leftovers',
    name: '吃剩的东西',
    icon: '🍎',
    price: 2600,
    color: '#4ade80',
    shortTag: '回血6.25%/回合',
    desc: '每次攻击回合自动回复 1/16（6.25%）最大 HP',
  },
  amulet_coin: {
    id: 'amulet_coin',
    name: '护符金币',
    icon: '🧿',
    price: 2200,
    color: '#facc15',
    shortTag: '金币×2.0',
    desc: '出战队伍任一成员携带时，战斗与离线金币 ×2.0（+100%）',
  },
  focus_sash: {
    id: 'focus_sash',
    name: '气势披带',
    icon: '🧣',
    price: 2500,
    color: '#38bdf8',
    shortTag: '锁血1HP',
    desc: '满血受到致命一击时保留 1 HP 绝境反击',
  },
  expert_belt: {
    id: 'expert_belt',
    name: '达人带',
    icon: '🥋',
    price: 2200,
    color: '#a855f7',
    shortTag: '克制+20%',
    desc: '触发效果绝佳（2×/4×）时伤害额外 +20%',
  },
  quick_claw: {
    id: 'quick_claw',
    name: '先制之爪',
    icon: '🪝',
    price: 2000,
    color: '#fbbf24',
    shortTag: '攻速+20%',
    desc: '携带者攻击间隔缩短 20%',
  },
  lucky_egg_item: {
    id: 'lucky_egg_item',
    name: '幸运蛋挂坠',
    icon: '🥚',
    price: 3000,
    color: '#fef08a',
    shortTag: '经验+50%',
    desc: '携带者每次战斗获得经验 +50%',
  },
};

export const HELD_ITEM_ORDER: HeldItemId[] = [
  'life_orb',
  'choice_band',
  'choice_specs',
  'leftovers',
  'amulet_coin',
  'focus_sash',
  'expert_belt',
  'quick_claw',
  'lucky_egg_item',
];
