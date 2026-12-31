import type { RegionId } from '../types/game';

export interface ShinyRaidDef {
  id: string;
  speciesId: number;
  regionId: RegionId;
  level: number;
  hpMult: number;
  shinyChance: number;
  ticketCost: number;
  rewardCoins: number;
  rewardStardust: number;
  flavor: string;
}

export const SHINY_RAID_POOL: ShinyRaidDef[] = [
  {
    id: 'shiny_ralts',
    speciesId: 280,
    regionId: 'hoenn',
    level: 36,
    hpMult: 3.2,
    shinyChance: 0.25,
    ticketCost: 1,
    rewardCoins: 1800,
    rewardStardust: 65,
    flavor: '蔚蓝发梢在月光下泛着微光的拉鲁拉丝，沙奈朵迷梦首选！',
  },
  {
    id: 'shiny_beldum',
    speciesId: 374,
    regionId: 'hoenn',
    level: 40,
    hpMult: 3.5,
    shinyChance: 0.25,
    ticketCost: 1,
    rewardCoins: 2100,
    rewardStardust: 75,
    flavor: '银白合金躯体的铁哑铃，进化成闪光巨金怪气场拉满！',
  },
  {
    id: 'shiny_eevee',
    speciesId: 133,
    regionId: 'kanto',
    level: 34,
    hpMult: 3.0,
    shinyChance: 0.25,
    ticketCost: 1,
    rewardCoins: 1700,
    rewardStardust: 60,
    flavor: '罕见的银灰毛色伊布，拥有无限进化可能！',
  },
  {
    id: 'shiny_gible',
    speciesId: 443,
    regionId: 'sinnoh',
    level: 42,
    hpMult: 3.6,
    shinyChance: 0.25,
    ticketCost: 1,
    rewardCoins: 2200,
    rewardStardust: 80,
    flavor: '潜伏在洞窟深处的异色圆陆鲨，神奥准神血脉！',
  },
  {
    id: 'shiny_larvitar',
    speciesId: 246,
    regionId: 'johto',
    level: 42,
    hpMult: 3.6,
    shinyChance: 0.25,
    ticketCost: 1,
    rewardCoins: 2200,
    rewardStardust: 80,
    flavor: '背负砂砾的翠绿幼基拉斯，未来沙暴之王！',
  },
  {
    id: 'shiny_dratini',
    speciesId: 147,
    regionId: 'kanto',
    level: 38,
    hpMult: 3.4,
    shinyChance: 0.25,
    ticketCost: 1,
    rewardCoins: 2000,
    rewardStardust: 70,
    flavor: '如樱花般粉嫩的迷你龙，传说中的水边奇遇！',
  },
  {
    id: 'shiny_riolu',
    speciesId: 447,
    regionId: 'sinnoh',
    level: 38,
    hpMult: 3.3,
    shinyChance: 0.25,
    ticketCost: 1,
    rewardCoins: 1950,
    rewardStardust: 70,
    flavor: '周身环绕金辉波导的利欧路，训练家最佳拍档！',
  },
  {
    id: 'shiny_gastly',
    speciesId: 92,
    regionId: 'kanto',
    level: 35,
    hpMult: 3.1,
    shinyChance: 0.25,
    ticketCost: 1,
    rewardCoins: 1750,
    rewardStardust: 60,
    flavor: '幽蓝雾气笼罩的鬼斯，白色 Mega 耿鬼的起点！',
  },
  {
    id: 'shiny_magikarp',
    speciesId: 129,
    regionId: 'kanto',
    level: 30,
    hpMult: 2.8,
    shinyChance: 0.25,
    ticketCost: 1,
    rewardCoins: 1600,
    rewardStardust: 55,
    flavor: '通体赤金的鲤鱼王，跃龙门即为经典红暴鲤龙！',
  },
  {
    id: 'shiny_charmander',
    speciesId: 4,
    regionId: 'kanto',
    level: 36,
    hpMult: 3.2,
    shinyChance: 0.25,
    ticketCost: 1,
    rewardCoins: 1900,
    rewardStardust: 70,
    flavor: '燃着金焰的小火龙，最终化作梦寐以求的漆黑喷火龙！',
  },
  {
    id: 'shiny_honedge',
    speciesId: 679,
    regionId: 'kalos',
    level: 40,
    hpMult: 3.5,
    shinyChance: 0.25,
    ticketCost: 1,
    rewardCoins: 2150,
    rewardStardust: 75,
    flavor: '剑刃泛着绯红幽光的独剑鞘，卡洛斯王牌钢幽灵！',
  },
  {
    id: 'shiny_goomy',
    speciesId: 704,
    regionId: 'kalos',
    level: 38,
    hpMult: 3.4,
    shinyChance: 0.25,
    ticketCost: 1,
    rewardCoins: 2050,
    rewardStardust: 75,
    flavor: '软乎乎的奶油金黏黏宝，雨夜里闪闪发亮！',
  },
];

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getDailyShinyRaids(now = Date.now()): ShinyRaidDef[] {
  const utc8Date = new Date(now + 8 * 3600_000);
  const key = `${utc8Date.getUTCFullYear()}-${utc8Date.getUTCMonth() + 1}-${utc8Date.getUTCDate()}`;
  let seed = hashSeed(`shiny_raid_${key}`);
  const indices = SHINY_RAID_POOL.map((_, i) => i);

  for (let i = indices.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }

  return indices.slice(0, 3).map((idx) => SHINY_RAID_POOL[idx]);
}
