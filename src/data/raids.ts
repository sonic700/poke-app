import type { RegionId, WeatherType } from '../types/game';

export interface LegendaryRaidDef {
  id: string;
  speciesId: number;
  megaId?: string;
  regionId: RegionId;
  tier: 'legendary' | 'mythical' | 'legendary_mega';
  level: number;
  hpMult: number;
  /** Required defeated badges in region (or Kalos League for Legendary Megas) */
  requiresKalosLeague?: boolean;
  requiredBadges?: number;
  ticketCost: number;
  rewardCoins: number;
  rewardStardust: number;
  rewardSupremeGems: number;
  baseCatchPct: number;
  flavor: string;
}

export interface WeatherMegaRaidDef {
  id: string;
  megaId: string;
  speciesId: number;
  regionId: RegionId;
  routeId: string;
  weather: WeatherType;
  level: number;
  hpMult: number;
  ticketCost: number;
  rewardCoins: number;
  rewardStardust: number;
}

/** Iconic Gen 1-6 Legendary, Mythical & Legendary Mega Raids */
export const LEGENDARY_RAIDS: LegendaryRaidDef[] = [
  // Kanto
  { id: 'raid_articuno', speciesId: 144, regionId: 'kanto', tier: 'legendary', level: 48, hpMult: 5.5, requiredBadges: 5, ticketCost: 1, rewardCoins: 4500, rewardStardust: 70, rewardSupremeGems: 0, baseCatchPct: 16, flavor: '关都三圣鸟·冰之神，暴雪中降临双子岛！' },
  { id: 'raid_zapdos', speciesId: 145, regionId: 'kanto', tier: 'legendary', level: 50, hpMult: 5.8, requiredBadges: 5, ticketCost: 1, rewardCoins: 4800, rewardStardust: 75, rewardSupremeGems: 0, baseCatchPct: 16, flavor: '关都三圣鸟·雷之神，掌控雷暴云层！' },
  { id: 'raid_moltres', speciesId: 146, regionId: 'kanto', tier: 'legendary', level: 52, hpMult: 6.0, requiredBadges: 6, ticketCost: 1, rewardCoins: 5200, rewardStardust: 80, rewardSupremeGems: 0, baseCatchPct: 16, flavor: '关都三圣鸟·火之神，挥翼燃尽天际！' },
  { id: 'raid_mewtwo', speciesId: 150, regionId: 'kanto', tier: 'legendary', level: 68, hpMult: 7.5, requiredBadges: 8, ticketCost: 2, rewardCoins: 12000, rewardStardust: 160, rewardSupremeGems: 1, baseCatchPct: 12, flavor: '华蓝洞窟最强超能基因神兽！' },
  { id: 'raid_mew', speciesId: 151, regionId: 'kanto', tier: 'mythical', level: 65, hpMult: 6.8, requiredBadges: 8, ticketCost: 2, rewardCoins: 11000, rewardStardust: 150, rewardSupremeGems: 1, baseCatchPct: 14, flavor: '拥有全部宝可梦基因的幻之宝可梦！' },

  // Johto
  { id: 'raid_raikou', speciesId: 243, regionId: 'johto', tier: 'legendary', level: 74, hpMult: 6.5, requiredBadges: 2, ticketCost: 1, rewardCoins: 9500, rewardStardust: 110, rewardSupremeGems: 0, baseCatchPct: 15, flavor: '城都三圣兽·雷公，如落雷般疾驰！' },
  { id: 'raid_suicune', speciesId: 245, regionId: 'johto', tier: 'legendary', level: 76, hpMult: 6.8, requiredBadges: 3, ticketCost: 1, rewardCoins: 10000, rewardStardust: 115, rewardSupremeGems: 0, baseCatchPct: 15, flavor: '城都三圣兽·水君，北风化身净化浊水！' },
  { id: 'raid_lugia', speciesId: 249, regionId: 'johto', tier: 'legendary', level: 92, hpMult: 8.2, requiredBadges: 7, ticketCost: 2, rewardCoins: 22000, rewardStardust: 220, rewardSupremeGems: 1, baseCatchPct: 11, flavor: '海之神洛奇亚，一挥双翼便卷起四十日风暴！' },
  { id: 'raid_hooh', speciesId: 250, regionId: 'johto', tier: 'legendary', level: 92, hpMult: 8.2, requiredBadges: 7, ticketCost: 2, rewardCoins: 22000, rewardStardust: 220, rewardSupremeGems: 1, baseCatchPct: 11, flavor: '虹之神凤王，七彩羽翼点亮城都天穹！' },

  // Hoenn
  { id: 'raid_kyogre', speciesId: 382, regionId: 'hoenn', tier: 'legendary', level: 108, hpMult: 8.8, requiredBadges: 6, ticketCost: 2, rewardCoins: 38000, rewardStardust: 310, rewardSupremeGems: 1, baseCatchPct: 11, flavor: '丰缘海洋化身盖欧卡，暴雨吞没大陆！' },
  { id: 'raid_groudon', speciesId: 383, regionId: 'hoenn', tier: 'legendary', level: 108, hpMult: 8.8, requiredBadges: 6, ticketCost: 2, rewardCoins: 38000, rewardStardust: 310, rewardSupremeGems: 1, baseCatchPct: 11, flavor: '丰缘大地化身固拉多，熔岩重塑陆地！' },
  { id: 'raid_rayquaza', speciesId: 384, regionId: 'hoenn', tier: 'legendary', level: 114, hpMult: 9.5, requiredBadges: 8, ticketCost: 2, rewardCoins: 48000, rewardStardust: 380, rewardSupremeGems: 2, baseCatchPct: 10, flavor: '天空之柱主宰烈空坐，平息超古代双神！' },

  // Sinnoh
  { id: 'raid_dialga', speciesId: 483, regionId: 'sinnoh', tier: 'legendary', level: 128, hpMult: 9.2, requiredBadges: 6, ticketCost: 2, rewardCoins: 65000, rewardStardust: 450, rewardSupremeGems: 1, baseCatchPct: 10, flavor: '时间之神帝牙卢卡，时光咆哮撼动枪之柱！' },
  { id: 'raid_palkia', speciesId: 484, regionId: 'sinnoh', tier: 'legendary', level: 128, hpMult: 9.2, requiredBadges: 6, ticketCost: 2, rewardCoins: 65000, rewardStardust: 450, rewardSupremeGems: 1, baseCatchPct: 10, flavor: '空间之神帕路奇亚，亚空裂斩撕裂维度！' },
  { id: 'raid_giratina', speciesId: 487, regionId: 'sinnoh', tier: 'legendary', level: 132, hpMult: 9.8, requiredBadges: 8, ticketCost: 2, rewardCoins: 78000, rewardStardust: 520, rewardSupremeGems: 2, baseCatchPct: 10, flavor: '反转世界主宰骑拉帝纳！' },
  { id: 'raid_arceus', speciesId: 493, regionId: 'sinnoh', tier: 'mythical', level: 138, hpMult: 10.5, requiredBadges: 8, ticketCost: 3, rewardCoins: 110000, rewardStardust: 700, rewardSupremeGems: 3, baseCatchPct: 9, flavor: '创世神阿尔宙斯，千手开辟宝可梦宇宙！' },

  // Unova
  { id: 'raid_reshiram', speciesId: 643, regionId: 'unova', tier: 'legendary', level: 152, hpMult: 9.8, requiredBadges: 6, ticketCost: 2, rewardCoins: 130000, rewardStardust: 680, rewardSupremeGems: 2, baseCatchPct: 10, flavor: '真实白龙莱希拉姆，青焰焚尽虚妄！' },
  { id: 'raid_zekrom', speciesId: 644, regionId: 'unova', tier: 'legendary', level: 152, hpMult: 9.8, requiredBadges: 6, ticketCost: 2, rewardCoins: 130000, rewardStardust: 680, rewardSupremeGems: 2, baseCatchPct: 10, flavor: '理想黑龙捷克罗姆，雷击劈裂苍穹！' },
  { id: 'raid_kyurem', speciesId: 646, regionId: 'unova', tier: 'legendary', level: 158, hpMult: 10.5, requiredBadges: 8, ticketCost: 3, rewardCoins: 165000, rewardStardust: 820, rewardSupremeGems: 2, baseCatchPct: 9, flavor: '境界冰龙酋雷姆，绝对零度封锁巨人洞窟！' },

  // Kalos
  { id: 'raid_xerneas', speciesId: 716, regionId: 'kalos', tier: 'legendary', level: 184, hpMult: 10.5, requiredBadges: 6, ticketCost: 2, rewardCoins: 240000, rewardStardust: 1100, rewardSupremeGems: 2, baseCatchPct: 10, flavor: '生命之神哲尔尼亚斯，七彩巨角赐予永恒生机！' },
  { id: 'raid_yveltal', speciesId: 717, regionId: 'kalos', tier: 'legendary', level: 184, hpMult: 10.5, requiredBadges: 6, ticketCost: 2, rewardCoins: 240000, rewardStardust: 1100, rewardSupremeGems: 2, baseCatchPct: 10, flavor: '破坏之神伊裴尔塔尔，死亡之翼笼罩卡洛斯！' },
  { id: 'raid_zygarde', speciesId: 718, regionId: 'kalos', tier: 'legendary', level: 192, hpMult: 11.2, requiredBadges: 8, ticketCost: 3, rewardCoins: 300000, rewardStardust: 1350, rewardSupremeGems: 3, baseCatchPct: 9, flavor: '秩序守护者基格尔德，于终结洞窟监视生态！' },

  // Endgame Legendary Mega Raids (unlocked after clearing Kalos League — authentic Poke'Catch endgame!)
  { id: 'raid_mega_mewtwo_y', speciesId: 150, megaId: 'mega_mewtwo_y', regionId: 'kalos', tier: 'legendary_mega', level: 205, hpMult: 13.0, requiresKalosLeague: true, ticketCost: 3, rewardCoins: 420000, rewardStardust: 1800, rewardSupremeGems: 4, baseCatchPct: 12, flavor: '【终局传说Mega】超级超梦Y，特攻突破天际的究极超能神！' },
  { id: 'raid_mega_rayquaza', speciesId: 384, megaId: 'mega_rayquaza', regionId: 'kalos', tier: 'legendary_mega', level: 215, hpMult: 14.0, requiresKalosLeague: true, ticketCost: 3, rewardCoins: 500000, rewardStardust: 2200, rewardSupremeGems: 5, baseCatchPct: 11, flavor: '【终局传说Mega】超级烈空坐，画龙点睛横扫六大地区！' },
  { id: 'raid_mega_diancie', speciesId: 719, megaId: 'mega_diancie', regionId: 'kalos', tier: 'legendary_mega', level: 210, hpMult: 13.2, requiresKalosLeague: true, ticketCost: 3, rewardCoins: 460000, rewardStardust: 2000, rewardSupremeGems: 4, baseCatchPct: 12, flavor: '【终局传说Mega】超级蒂安希，钻石风暴闪耀全场！' },
];

/**
 * Authentic Poke'Catch Weather Mega Stone Raids:
 * Specific region + weather unlocks Mega Stone boss fights (non-catchable, rewards the Mega Stone directly!).
 */
export const WEATHER_MEGA_RAIDS: WeatherMegaRaidDef[] = [
  { id: 'mega_raid_pidgeot', megaId: 'mega_pidgeot', speciesId: 18, regionId: 'kanto', routeId: 'kanto_r1', weather: 'gale', level: 34, hpMult: 4.5, ticketCost: 1, rewardCoins: 2400, rewardStardust: 40 },
  { id: 'mega_raid_charizard_x', megaId: 'mega_charizard_x', speciesId: 6, regionId: 'kanto', routeId: 'kanto_r6', weather: 'clear', level: 50, hpMult: 6.2, ticketCost: 1, rewardCoins: 5200, rewardStardust: 80 },
  { id: 'mega_raid_slowbro', megaId: 'mega_slowbro', speciesId: 80, regionId: 'kanto', routeId: 'kanto_r5', weather: 'rain', level: 42, hpMult: 5.5, ticketCost: 1, rewardCoins: 3800, rewardStardust: 60 },
  { id: 'mega_raid_gengar', megaId: 'mega_gengar', speciesId: 94, regionId: 'kanto', routeId: 'kanto_r4', weather: 'thunderstorm', level: 46, hpMult: 5.8, ticketCost: 1, rewardCoins: 4400, rewardStardust: 70 },
  { id: 'mega_raid_gyarados', megaId: 'mega_gyarados', speciesId: 130, regionId: 'johto', routeId: 'johto_r3', weather: 'rain', level: 74, hpMult: 6.8, ticketCost: 1, rewardCoins: 11000, rewardStardust: 130 },
  { id: 'mega_raid_tyranitar', megaId: 'mega_tyranitar', speciesId: 248, regionId: 'johto', routeId: 'johto_r4', weather: 'sandstorm', level: 82, hpMult: 7.4, ticketCost: 1, rewardCoins: 14000, rewardStardust: 160 },
  { id: 'mega_raid_blaziken', megaId: 'mega_blaziken', speciesId: 257, regionId: 'hoenn', routeId: 'hoenn_r2', weather: 'clear', level: 96, hpMult: 7.8, ticketCost: 1, rewardCoins: 24000, rewardStardust: 220 },
  { id: 'mega_raid_salamence', megaId: 'mega_salamence', speciesId: 373, regionId: 'hoenn', routeId: 'hoenn_r3', weather: 'gale', level: 104, hpMult: 8.5, ticketCost: 2, rewardCoins: 32000, rewardStardust: 280 },
  { id: 'mega_raid_garchomp', megaId: 'mega_garchomp', speciesId: 445, regionId: 'sinnoh', routeId: 'sinnoh_r2', weather: 'sandstorm', level: 122, hpMult: 9.0, ticketCost: 2, rewardCoins: 55000, rewardStardust: 400 },
  { id: 'mega_raid_abomasnow', megaId: 'mega_abomasnow', speciesId: 460, regionId: 'sinnoh', routeId: 'sinnoh_r2', weather: 'blizzard', level: 118, hpMult: 8.6, ticketCost: 1, rewardCoins: 46000, rewardStardust: 350 },
  { id: 'mega_raid_lucario', megaId: 'mega_lucario', speciesId: 448, regionId: 'kalos', routeId: 'kalos_r1', weather: 'clear', level: 164, hpMult: 9.6, ticketCost: 2, rewardCoins: 180000, rewardStardust: 850 },
  { id: 'mega_raid_gardevoir', megaId: 'mega_gardevoir', speciesId: 282, regionId: 'kalos', routeId: 'kalos_r3', weather: 'gale', level: 176, hpMult: 10.2, ticketCost: 2, rewardCoins: 220000, rewardStardust: 1000 },
];
