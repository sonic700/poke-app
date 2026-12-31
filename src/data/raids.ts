import type { PokemonType, RegionId, WeatherType } from '../types/game';

export interface LegendaryRaidDef {
  id: string;
  speciesId: number;
  megaId?: string;
  formId?: string;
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
  rageMoveName?: string;
  rageMoveType?: PokemonType;
  primalAbility?: 'desolate_land' | 'primordial_sea' | 'delta_stream';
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

/** All 54 Gen 1-6 + 16 Gen 7 Legendary/Mythical/UB species + 8 Legendary Mega/Primal Raids + 6 Special Form Raids = 84 total */
export const LEGENDARY_RAIDS: LegendaryRaidDef[] = [
  // Kanto (5)
  { id: 'raid_articuno', speciesId: 144, regionId: 'kanto', tier: 'legendary', level: 48, hpMult: 5.5, requiredBadges: 5, ticketCost: 1, rewardCoins: 4500, rewardStardust: 70, rewardSupremeGems: 0, baseCatchPct: 16, flavor: '关都三圣鸟·冰之神，暴雪中降临双子岛！', rageMoveName: '暴风雪', rageMoveType: 'ice' },
  { id: 'raid_zapdos', speciesId: 145, regionId: 'kanto', tier: 'legendary', level: 50, hpMult: 5.8, requiredBadges: 5, ticketCost: 1, rewardCoins: 4800, rewardStardust: 75, rewardSupremeGems: 0, baseCatchPct: 16, flavor: '关都三圣鸟·雷之神，掌控雷暴云层！', rageMoveName: '打雷', rageMoveType: 'electric' },
  { id: 'raid_moltres', speciesId: 146, regionId: 'kanto', tier: 'legendary', level: 52, hpMult: 6.0, requiredBadges: 6, ticketCost: 1, rewardCoins: 5200, rewardStardust: 80, rewardSupremeGems: 0, baseCatchPct: 16, flavor: '关都三圣鸟·火之神，挥翼燃尽天际！', rageMoveName: '大字爆炎', rageMoveType: 'fire' },
  { id: 'raid_mewtwo', speciesId: 150, regionId: 'kanto', tier: 'legendary', level: 68, hpMult: 7.5, requiredBadges: 8, ticketCost: 2, rewardCoins: 12000, rewardStardust: 160, rewardSupremeGems: 1, baseCatchPct: 12, flavor: '华蓝洞窟最强超能基因神兽！', rageMoveName: '精神击破', rageMoveType: 'psychic' },
  { id: 'raid_mew', speciesId: 151, regionId: 'kanto', tier: 'mythical', level: 65, hpMult: 6.8, requiredBadges: 8, ticketCost: 2, rewardCoins: 11000, rewardStardust: 150, rewardSupremeGems: 1, baseCatchPct: 14, flavor: '拥有全部宝可梦基因的幻之宝可梦！', rageMoveName: '起源超新星', rageMoveType: 'psychic' },

  // Johto (6)
  { id: 'raid_raikou', speciesId: 243, regionId: 'johto', tier: 'legendary', level: 74, hpMult: 6.5, requiredBadges: 2, ticketCost: 1, rewardCoins: 9500, rewardStardust: 110, rewardSupremeGems: 0, baseCatchPct: 15, flavor: '城都三圣兽·雷公，如落雷般疾驰！', rageMoveName: '打雷', rageMoveType: 'electric' },
  { id: 'raid_entei', speciesId: 244, regionId: 'johto', tier: 'legendary', level: 75, hpMult: 6.6, requiredBadges: 2, ticketCost: 1, rewardCoins: 9800, rewardStardust: 112, rewardSupremeGems: 0, baseCatchPct: 15, flavor: '城都三圣兽·炎帝，咆哮之际火山喷涌！', rageMoveName: '神圣之火', rageMoveType: 'fire' },
  { id: 'raid_suicune', speciesId: 245, regionId: 'johto', tier: 'legendary', level: 76, hpMult: 6.8, requiredBadges: 3, ticketCost: 1, rewardCoins: 10000, rewardStardust: 115, rewardSupremeGems: 0, baseCatchPct: 15, flavor: '城都三圣兽·水君，北风化身净化浊水！', rageMoveName: '水炮', rageMoveType: 'water' },
  { id: 'raid_lugia', speciesId: 249, regionId: 'johto', tier: 'legendary', level: 92, hpMult: 8.2, requiredBadges: 7, ticketCost: 2, rewardCoins: 22000, rewardStardust: 220, rewardSupremeGems: 1, baseCatchPct: 11, flavor: '海之神洛奇亚，一挥双翼便卷起四十日风暴！', rageMoveName: '气旋攻击', rageMoveType: 'flying' },
  { id: 'raid_hooh', speciesId: 250, regionId: 'johto', tier: 'legendary', level: 92, hpMult: 8.2, requiredBadges: 7, ticketCost: 2, rewardCoins: 22000, rewardStardust: 220, rewardSupremeGems: 1, baseCatchPct: 11, flavor: '虹之神凤王，七彩羽翼点亮城都天穹！', rageMoveName: '神圣之火', rageMoveType: 'fire' },
  { id: 'raid_celebi', speciesId: 251, regionId: 'johto', tier: 'mythical', level: 88, hpMult: 7.4, requiredBadges: 8, ticketCost: 2, rewardCoins: 18500, rewardStardust: 195, rewardSupremeGems: 1, baseCatchPct: 14, flavor: '穿越时空之森的守护神时拉比！', rageMoveName: '飞叶风暴', rageMoveType: 'grass' },

  // Hoenn (10)
  { id: 'raid_regirock', speciesId: 377, regionId: 'hoenn', tier: 'legendary', level: 96, hpMult: 7.4, requiredBadges: 3, ticketCost: 1, rewardCoins: 24000, rewardStardust: 210, rewardSupremeGems: 0, baseCatchPct: 14, flavor: '丰缘古代遗迹·岩神柱，浑身由坚硬岩石构成！', rageMoveName: '尖石攻击', rageMoveType: 'rock' },
  { id: 'raid_regice', speciesId: 378, regionId: 'hoenn', tier: 'legendary', level: 96, hpMult: 7.4, requiredBadges: 3, ticketCost: 1, rewardCoins: 24000, rewardStardust: 210, rewardSupremeGems: 0, baseCatchPct: 14, flavor: '丰缘古代遗迹·冰神柱，散发零下两百度的寒气！', rageMoveName: '暴风雪', rageMoveType: 'ice' },
  { id: 'raid_registeel', speciesId: 379, regionId: 'hoenn', tier: 'legendary', level: 98, hpMult: 7.6, requiredBadges: 4, ticketCost: 1, rewardCoins: 26000, rewardStardust: 225, rewardSupremeGems: 0, baseCatchPct: 14, flavor: '丰缘古代遗迹·钢神柱，身躯比世上任何金属都坚硬！', rageMoveName: '彗星拳', rageMoveType: 'steel' },
  { id: 'raid_latias', speciesId: 380, regionId: 'hoenn', tier: 'legendary', level: 102, hpMult: 8.0, requiredBadges: 5, ticketCost: 2, rewardCoins: 30000, rewardStardust: 260, rewardSupremeGems: 1, baseCatchPct: 12, flavor: '南岛无限宝可梦拉帝亚斯，折射光芒隐匿身形！', rageMoveName: '薄雾球', rageMoveType: 'psychic' },
  { id: 'raid_latios', speciesId: 381, regionId: 'hoenn', tier: 'legendary', level: 102, hpMult: 8.0, requiredBadges: 5, ticketCost: 2, rewardCoins: 30000, rewardStardust: 260, rewardSupremeGems: 1, baseCatchPct: 12, flavor: '南岛无限宝可梦拉帝欧斯，飞翔速度超越喷气机！', rageMoveName: '洁净光芒', rageMoveType: 'psychic' },
  { id: 'raid_kyogre', speciesId: 382, regionId: 'hoenn', tier: 'legendary', level: 108, hpMult: 8.8, requiredBadges: 6, ticketCost: 2, rewardCoins: 38000, rewardStardust: 310, rewardSupremeGems: 1, baseCatchPct: 11, flavor: '丰缘海洋化身盖欧卡，暴雨吞没大陆！', rageMoveName: '根源波动', rageMoveType: 'water' },
  { id: 'raid_groudon', speciesId: 383, regionId: 'hoenn', tier: 'legendary', level: 108, hpMult: 8.8, requiredBadges: 6, ticketCost: 2, rewardCoins: 38000, rewardStardust: 310, rewardSupremeGems: 1, baseCatchPct: 11, flavor: '丰缘大地化身固拉多，熔岩重塑陆地！', rageMoveName: '断崖之剑', rageMoveType: 'ground' },
  { id: 'raid_rayquaza', speciesId: 384, regionId: 'hoenn', tier: 'legendary', level: 114, hpMult: 9.5, requiredBadges: 8, ticketCost: 2, rewardCoins: 48000, rewardStardust: 380, rewardSupremeGems: 2, baseCatchPct: 10, flavor: '天空之柱主宰烈空坐，平息超古代双神！', rageMoveName: '画龙点睛', rageMoveType: 'flying' },
  { id: 'raid_jirachi', speciesId: 385, regionId: 'hoenn', tier: 'mythical', level: 106, hpMult: 8.2, requiredBadges: 7, ticketCost: 2, rewardCoins: 36000, rewardStardust: 300, rewardSupremeGems: 1, baseCatchPct: 13, flavor: '千年苏醒一次的祈愿星基拉祈！', rageMoveName: '预知未来', rageMoveType: 'psychic' },
  { id: 'raid_deoxys', speciesId: 386, regionId: 'hoenn', tier: 'mythical', level: 112, hpMult: 9.0, requiredBadges: 8, ticketCost: 2, rewardCoins: 45000, rewardStardust: 360, rewardSupremeGems: 2, baseCatchPct: 11, flavor: '来自外太空宇宙病毒异变的幻之宝可梦代欧奇希斯！', rageMoveName: '精神突进', rageMoveType: 'psychic' },

  // Sinnoh (14)
  { id: 'raid_uxie', speciesId: 480, regionId: 'sinnoh', tier: 'legendary', level: 118, hpMult: 8.0, requiredBadges: 3, ticketCost: 1, rewardCoins: 46000, rewardStardust: 340, rewardSupremeGems: 0, baseCatchPct: 14, flavor: '神奥三湖神·知识之神由克希，镇守睿智湖！', rageMoveName: '预知未来', rageMoveType: 'psychic' },
  { id: 'raid_mesprit', speciesId: 481, regionId: 'sinnoh', tier: 'legendary', level: 118, hpMult: 8.0, requiredBadges: 3, ticketCost: 1, rewardCoins: 46000, rewardStardust: 340, rewardSupremeGems: 0, baseCatchPct: 14, flavor: '神奥三湖神·感情之神艾姆利多，镇守心齐湖！', rageMoveName: '精神强念', rageMoveType: 'psychic' },
  { id: 'raid_azelf', speciesId: 482, regionId: 'sinnoh', tier: 'legendary', level: 120, hpMult: 8.2, requiredBadges: 4, ticketCost: 1, rewardCoins: 49000, rewardStardust: 360, rewardSupremeGems: 0, baseCatchPct: 14, flavor: '神奥三湖神·意志之神亚克诺姆，镇守立志湖！', rageMoveName: '预知未来', rageMoveType: 'psychic' },
  { id: 'raid_dialga', speciesId: 483, regionId: 'sinnoh', tier: 'legendary', level: 128, hpMult: 9.2, requiredBadges: 6, ticketCost: 2, rewardCoins: 65000, rewardStardust: 450, rewardSupremeGems: 1, baseCatchPct: 10, flavor: '时间之神帝牙卢卡，时光咆哮撼动枪之柱！', rageMoveName: '时光咆哮', rageMoveType: 'dragon' },
  { id: 'raid_palkia', speciesId: 484, regionId: 'sinnoh', tier: 'legendary', level: 128, hpMult: 9.2, requiredBadges: 6, ticketCost: 2, rewardCoins: 65000, rewardStardust: 450, rewardSupremeGems: 1, baseCatchPct: 10, flavor: '空间之神帕路奇亚，亚空裂斩撕裂维度！', rageMoveName: '亚空裂斩', rageMoveType: 'dragon' },
  { id: 'raid_heatran', speciesId: 485, regionId: 'sinnoh', tier: 'legendary', level: 124, hpMult: 8.6, requiredBadges: 5, ticketCost: 2, rewardCoins: 58000, rewardStardust: 410, rewardSupremeGems: 1, baseCatchPct: 12, flavor: '栖息于严酷火山深处的熔岩巨兽席多蓝恩！', rageMoveName: '大字爆炎', rageMoveType: 'fire' },
  { id: 'raid_regigigas', speciesId: 486, regionId: 'sinnoh', tier: 'legendary', level: 130, hpMult: 9.4, requiredBadges: 7, ticketCost: 2, rewardCoins: 72000, rewardStardust: 480, rewardSupremeGems: 1, baseCatchPct: 11, flavor: '传说中以绳索拖曳大陆的巨神雷吉奇卡斯！', rageMoveName: '终极冲击', rageMoveType: 'normal' },
  { id: 'raid_giratina', speciesId: 487, regionId: 'sinnoh', tier: 'legendary', level: 132, hpMult: 9.8, requiredBadges: 8, ticketCost: 2, rewardCoins: 78000, rewardStardust: 520, rewardSupremeGems: 2, baseCatchPct: 10, flavor: '反转世界主宰骑拉帝纳！', rageMoveName: '暗影潜袭', rageMoveType: 'ghost' },
  { id: 'raid_cresselia', speciesId: 488, regionId: 'sinnoh', tier: 'legendary', level: 122, hpMult: 8.5, requiredBadges: 5, ticketCost: 1, rewardCoins: 54000, rewardStardust: 390, rewardSupremeGems: 1, baseCatchPct: 13, flavor: '满月岛的新月化身克雷色利亚，驱散一切噩梦！', rageMoveName: '月亮之力', rageMoveType: 'fairy' },
  { id: 'raid_phione', speciesId: 489, regionId: 'sinnoh', tier: 'mythical', level: 116, hpMult: 7.4, requiredBadges: 4, ticketCost: 1, rewardCoins: 42000, rewardStardust: 310, rewardSupremeGems: 0, baseCatchPct: 16, flavor: '随温热海流漂游的海洋妖精霏欧纳！', rageMoveName: '冲浪', rageMoveType: 'water' },
  { id: 'raid_manaphy', speciesId: 490, regionId: 'sinnoh', tier: 'mythical', level: 124, hpMult: 8.6, requiredBadges: 6, ticketCost: 2, rewardCoins: 60000, rewardStardust: 420, rewardSupremeGems: 1, baseCatchPct: 13, flavor: '沧海王子玛纳霏，拥有与任何宝可梦心灵相通的力量！', rageMoveName: '水炮', rageMoveType: 'water' },
  { id: 'raid_darkrai', speciesId: 491, regionId: 'sinnoh', tier: 'mythical', level: 128, hpMult: 9.2, requiredBadges: 7, ticketCost: 2, rewardCoins: 70000, rewardStardust: 470, rewardSupremeGems: 1, baseCatchPct: 11, flavor: '新月之夜降临的噩梦神达克莱伊！', rageMoveName: '暗黑洞', rageMoveType: 'dark' },
  { id: 'raid_shaymin', speciesId: 492, regionId: 'sinnoh', tier: 'mythical', level: 122, hpMult: 8.4, requiredBadges: 5, ticketCost: 2, rewardCoins: 56000, rewardStardust: 400, rewardSupremeGems: 1, baseCatchPct: 13, flavor: '葛拉西蒂亚花海的感恩宝可梦谢米！', rageMoveName: '飞叶风暴', rageMoveType: 'grass' },
  { id: 'raid_arceus', speciesId: 493, regionId: 'sinnoh', tier: 'mythical', level: 138, hpMult: 10.5, requiredBadges: 8, ticketCost: 3, rewardCoins: 110000, rewardStardust: 700, rewardSupremeGems: 3, baseCatchPct: 9, flavor: '创世神阿尔宙斯，千手开辟宝可梦宇宙！', rageMoveName: '制裁光砾', rageMoveType: 'normal' },

  // Unova (13)
  { id: 'raid_victini', speciesId: 494, regionId: 'unova', tier: 'mythical', level: 142, hpMult: 8.8, requiredBadges: 4, ticketCost: 2, rewardCoins: 98000, rewardStardust: 540, rewardSupremeGems: 1, baseCatchPct: 13, flavor: '自由庭园的胜利宝可梦比克提尼，为伙伴带来无穷胜机！', rageMoveName: 'V热焰', rageMoveType: 'fire' },
  { id: 'raid_cobalion', speciesId: 638, regionId: 'unova', tier: 'legendary', level: 140, hpMult: 8.6, requiredBadges: 3, ticketCost: 1, rewardCoins: 92000, rewardStardust: 510, rewardSupremeGems: 0, baseCatchPct: 13, flavor: '合众三剑客之首·勾帕路翁，拥有钢铁般的身躯与意志！', rageMoveName: '近身战', rageMoveType: 'fighting' },
  { id: 'raid_terrakion', speciesId: 639, regionId: 'unova', tier: 'legendary', level: 142, hpMult: 8.8, requiredBadges: 4, ticketCost: 1, rewardCoins: 95000, rewardStardust: 525, rewardSupremeGems: 0, baseCatchPct: 13, flavor: '合众三剑客·代拉基翁，冲锋足以撞碎宏伟城堡！', rageMoveName: '尖石攻击', rageMoveType: 'rock' },
  { id: 'raid_virizion', speciesId: 640, regionId: 'unova', tier: 'legendary', level: 140, hpMult: 8.6, requiredBadges: 3, ticketCost: 1, rewardCoins: 92000, rewardStardust: 510, rewardSupremeGems: 0, baseCatchPct: 13, flavor: '合众三剑客·毕力吉翁，以疾风般迅捷的脚步戏弄敌人！', rageMoveName: '飞叶风暴', rageMoveType: 'grass' },
  { id: 'raid_tornadus', speciesId: 641, regionId: 'unova', tier: 'legendary', level: 144, hpMult: 8.8, requiredBadges: 4, ticketCost: 1, rewardCoins: 102000, rewardStardust: 555, rewardSupremeGems: 1, baseCatchPct: 12, flavor: '丰饶之神·龙卷云，掀起足以掀翻房屋的暴烈飓风！', rageMoveName: '勇鸟猛攻', rageMoveType: 'flying' },
  { id: 'raid_thundurus', speciesId: 642, regionId: 'unova', tier: 'legendary', level: 144, hpMult: 8.8, requiredBadges: 4, ticketCost: 1, rewardCoins: 102000, rewardStardust: 555, rewardSupremeGems: 1, baseCatchPct: 12, flavor: '丰饶之神·雷电云，飞过之地必降下狂暴落雷！', rageMoveName: '打雷', rageMoveType: 'electric' },
  { id: 'raid_reshiram', speciesId: 643, regionId: 'unova', tier: 'legendary', level: 152, hpMult: 9.8, requiredBadges: 6, ticketCost: 2, rewardCoins: 130000, rewardStardust: 680, rewardSupremeGems: 2, baseCatchPct: 10, flavor: '真实白龙莱希拉姆，青焰焚尽虚妄！', rageMoveName: '青焰', rageMoveType: 'fire' },
  { id: 'raid_zekrom', speciesId: 644, regionId: 'unova', tier: 'legendary', level: 152, hpMult: 9.8, requiredBadges: 6, ticketCost: 2, rewardCoins: 130000, rewardStardust: 680, rewardSupremeGems: 2, baseCatchPct: 10, flavor: '理想黑龙捷克罗姆，雷击劈裂苍穹！', rageMoveName: '雷击', rageMoveType: 'electric' },
  { id: 'raid_landorus', speciesId: 645, regionId: 'unova', tier: 'legendary', level: 148, hpMult: 9.3, requiredBadges: 5, ticketCost: 2, rewardCoins: 118000, rewardStardust: 620, rewardSupremeGems: 1, baseCatchPct: 11, flavor: '丰饶之神·土地云，掌管大地丰收的至高云神！', rageMoveName: '地震', rageMoveType: 'ground' },
  { id: 'raid_kyurem', speciesId: 646, regionId: 'unova', tier: 'legendary', level: 158, hpMult: 10.5, requiredBadges: 8, ticketCost: 3, rewardCoins: 165000, rewardStardust: 820, rewardSupremeGems: 2, baseCatchPct: 9, flavor: '境界冰龙酋雷姆，绝对零度封锁巨人洞窟！', rageMoveName: '冰封世界', rageMoveType: 'ice' },
  { id: 'raid_keldeo', speciesId: 647, regionId: 'unova', tier: 'mythical', level: 146, hpMult: 9.0, requiredBadges: 5, ticketCost: 2, rewardCoins: 110000, rewardStardust: 590, rewardSupremeGems: 1, baseCatchPct: 12, flavor: '圣剑士继承者凯路迪欧，踏水疾驰斩破迷惘！', rageMoveName: '水炮', rageMoveType: 'water' },
  { id: 'raid_meloetta', speciesId: 648, regionId: 'unova', tier: 'mythical', level: 148, hpMult: 9.2, requiredBadges: 6, ticketCost: 2, rewardCoins: 118000, rewardStardust: 620, rewardSupremeGems: 1, baseCatchPct: 12, flavor: '以美妙歌声拨动世人心弦的旋律宝可梦美洛耶塔！', rageMoveName: '预知未来', rageMoveType: 'psychic' },
  { id: 'raid_genesect', speciesId: 649, regionId: 'unova', tier: 'mythical', level: 154, hpMult: 9.8, requiredBadges: 7, ticketCost: 2, rewardCoins: 145000, rewardStardust: 740, rewardSupremeGems: 2, baseCatchPct: 11, flavor: '经等离子队改造复活的三亿年前终极兵器盖诺赛克特！', rageMoveName: '高科技光炮', rageMoveType: 'steel' },

  // Kalos (6)
  { id: 'raid_xerneas', speciesId: 716, regionId: 'kalos', tier: 'legendary', level: 184, hpMult: 10.5, requiredBadges: 6, ticketCost: 2, rewardCoins: 240000, rewardStardust: 1100, rewardSupremeGems: 2, baseCatchPct: 10, flavor: '生命之神哲尔尼亚斯，七彩巨角赐予永恒生机！', rageMoveName: '大地掌控', rageMoveType: 'fairy' },
  { id: 'raid_yveltal', speciesId: 717, regionId: 'kalos', tier: 'legendary', level: 184, hpMult: 10.5, requiredBadges: 6, ticketCost: 2, rewardCoins: 240000, rewardStardust: 1100, rewardSupremeGems: 2, baseCatchPct: 10, flavor: '破坏之神伊裴尔塔尔，死亡之翼笼罩卡洛斯！', rageMoveName: '死亡之翼', rageMoveType: 'flying' },
  { id: 'raid_zygarde', speciesId: 718, regionId: 'kalos', tier: 'legendary', level: 192, hpMult: 11.2, requiredBadges: 8, ticketCost: 3, rewardCoins: 300000, rewardStardust: 1350, rewardSupremeGems: 3, baseCatchPct: 9, flavor: '秩序守护者基格尔德，于终结洞窟监视生态！', rageMoveName: '千箭齐发', rageMoveType: 'ground' },
  { id: 'raid_diancie', speciesId: 719, regionId: 'kalos', tier: 'mythical', level: 186, hpMult: 10.6, requiredBadges: 7, ticketCost: 2, rewardCoins: 260000, rewardStardust: 1180, rewardSupremeGems: 2, baseCatchPct: 12, flavor: '钻石矿国公主蒂安希，双手轻合即可凝结璀璨金刚石！', rageMoveName: '钻石风暴', rageMoveType: 'rock' },
  { id: 'raid_hoopa', speciesId: 720, regionId: 'kalos', tier: 'mythical', level: 188, hpMult: 10.8, requiredBadges: 8, ticketCost: 2, rewardCoins: 280000, rewardStardust: 1260, rewardSupremeGems: 2, baseCatchPct: 11, flavor: '操控金色圆环扭曲空间的调皮幻兽胡帕！', rageMoveName: '异次元洞', rageMoveType: 'psychic' },
  { id: 'raid_volcanion', speciesId: 721, regionId: 'kalos', tier: 'mythical', level: 190, hpMult: 11.0, requiredBadges: 8, ticketCost: 3, rewardCoins: 295000, rewardStardust: 1320, rewardSupremeGems: 2, baseCatchPct: 11, flavor: '背负双臂蒸汽巨炮的雾之幻兽波尔凯尼恩！', rageMoveName: '蒸汽爆炸', rageMoveType: 'water' },

  // Endgame Legendary Mega & Primal Raids (8 — unlocked after clearing Kalos League!)
  { id: 'raid_mega_mewtwo_x', speciesId: 150, megaId: 'mega_mewtwo_x', regionId: 'kalos', tier: 'legendary_mega', level: 206, hpMult: 13.0, requiresKalosLeague: true, ticketCost: 3, rewardCoins: 420000, rewardStardust: 1800, rewardSupremeGems: 4, baseCatchPct: 12, flavor: '【终局传说Mega】超级超梦X，兼具巅峰物攻与格斗之力的战神！', rageMoveName: '波导弹', rageMoveType: 'fighting' },
  { id: 'raid_mega_mewtwo_y', speciesId: 150, megaId: 'mega_mewtwo_y', regionId: 'kalos', tier: 'legendary_mega', level: 205, hpMult: 13.0, requiresKalosLeague: true, ticketCost: 3, rewardCoins: 420000, rewardStardust: 1800, rewardSupremeGems: 4, baseCatchPct: 12, flavor: '【终局传说Mega】超级超梦Y，特攻突破天际的究极超能神！', rageMoveName: '精神击破', rageMoveType: 'psychic' },
  { id: 'raid_mega_latias', speciesId: 380, megaId: 'mega_latias', regionId: 'kalos', tier: 'legendary_mega', level: 202, hpMult: 12.6, requiresKalosLeague: true, ticketCost: 3, rewardCoins: 390000, rewardStardust: 1700, rewardSupremeGems: 4, baseCatchPct: 12, flavor: '【终局传说Mega】超级拉帝亚斯，流线型苍穹守护者！', rageMoveName: '薄雾球', rageMoveType: 'psychic' },
  { id: 'raid_mega_latios', speciesId: 381, megaId: 'mega_latios', regionId: 'kalos', tier: 'legendary_mega', level: 202, hpMult: 12.6, requiresKalosLeague: true, ticketCost: 3, rewardCoins: 390000, rewardStardust: 1700, rewardSupremeGems: 4, baseCatchPct: 12, flavor: '【终局传说Mega】超级拉帝欧斯，音速突进的无限龙王！', rageMoveName: '洁净光芒', rageMoveType: 'psychic' },
  { id: 'raid_primal_groudon', speciesId: 383, megaId: 'primal_groudon', regionId: 'kalos', tier: 'legendary_mega', level: 220, hpMult: 14.5, requiresKalosLeague: true, ticketCost: 3, rewardCoins: 560000, rewardStardust: 2400, rewardSupremeGems: 5, baseCatchPct: 10, flavor: '【终局原始回归】原始固拉多，终结之地蒸发一切水系攻击！', rageMoveName: '断崖之剑', rageMoveType: 'ground', primalAbility: 'desolate_land' },
  { id: 'raid_primal_kyogre', speciesId: 382, megaId: 'primal_kyogre', regionId: 'kalos', tier: 'legendary_mega', level: 220, hpMult: 14.5, requiresKalosLeague: true, ticketCost: 3, rewardCoins: 560000, rewardStardust: 2400, rewardSupremeGems: 5, baseCatchPct: 10, flavor: '【终局原始回归】原始盖欧卡，始源之海熄灭一切火系攻击！', rageMoveName: '根源波动', rageMoveType: 'water', primalAbility: 'primordial_sea' },
  { id: 'raid_mega_rayquaza', speciesId: 384, megaId: 'mega_rayquaza', regionId: 'kalos', tier: 'legendary_mega', level: 215, hpMult: 14.0, requiresKalosLeague: true, ticketCost: 3, rewardCoins: 500000, rewardStardust: 2200, rewardSupremeGems: 5, baseCatchPct: 11, flavor: '【终局传说Mega】超级烈空坐，画龙点睛横扫六大地区！', rageMoveName: '画龙点睛', rageMoveType: 'flying', primalAbility: 'delta_stream' },
  { id: 'raid_mega_diancie', speciesId: 719, megaId: 'mega_diancie', regionId: 'kalos', tier: 'legendary_mega', level: 210, hpMult: 13.2, requiresKalosLeague: true, ticketCost: 3, rewardCoins: 460000, rewardStardust: 2000, rewardSupremeGems: 4, baseCatchPct: 12, flavor: '【终局传说Mega】超级蒂安希，钻石风暴闪耀全场！', rageMoveName: '钻石风暴', rageMoveType: 'rock' },

  // Special Form Legendary & Mythical Raids (6 — unlocked after clearing Kalos League!)
  { id: 'raid_kyurem_black', speciesId: 646, formId: 'kyurem_black', regionId: 'unova', tier: 'legendary', level: 186, hpMult: 12.2, requiresKalosLeague: true, ticketCost: 3, rewardCoins: 240000, rewardStardust: 1100, rewardSupremeGems: 2, baseCatchPct: 8, rageMoveName: '冰冻伏特', rageMoveType: 'electric', flavor: '合体暗黑酋雷姆，雷电冰龙降临！' },
  { id: 'raid_kyurem_white', speciesId: 646, formId: 'kyurem_white', regionId: 'unova', tier: 'legendary', level: 186, hpMult: 12.2, requiresKalosLeague: true, ticketCost: 3, rewardCoins: 240000, rewardStardust: 1100, rewardSupremeGems: 2, baseCatchPct: 8, rageMoveName: '极寒冷焰', rageMoveType: 'fire', flavor: '合体焰白酋雷姆，烈焰冰龙降临！' },
  { id: 'raid_giratina_origin', speciesId: 487, formId: 'giratina_origin', regionId: 'sinnoh', tier: 'legendary', level: 182, hpMult: 12.0, requiresKalosLeague: true, ticketCost: 3, rewardCoins: 225000, rewardStardust: 1050, rewardSupremeGems: 2, baseCatchPct: 8, rageMoveName: '暗影潜袭', rageMoveType: 'ghost', flavor: '反转世界真姿·起源骑拉帝纳！' },
  { id: 'raid_deoxys_attack', speciesId: 386, formId: 'deoxys_attack', regionId: 'hoenn', tier: 'mythical', level: 180, hpMult: 11.5, requiresKalosLeague: true, ticketCost: 3, rewardCoins: 215000, rewardStardust: 1000, rewardSupremeGems: 2, baseCatchPct: 8, rageMoveName: '精神突进', rageMoveType: 'psychic', flavor: '双攻180极限爆发·代欧奇希斯攻击形态！' },
  { id: 'raid_hoopa_unbound', speciesId: 720, formId: 'hoopa_unbound', regionId: 'kalos', tier: 'mythical', level: 190, hpMult: 12.8, requiresKalosLeague: true, ticketCost: 3, rewardCoins: 265000, rewardStardust: 1250, rewardSupremeGems: 3, baseCatchPct: 7, rageMoveName: '异次元猛攻', rageMoveType: 'dark', flavor: '惩戒之壶解放·魔神胡帕！' },
  { id: 'raid_landorus_therian', speciesId: 645, formId: 'landorus_therian', regionId: 'unova', tier: 'legendary', level: 176, hpMult: 11.6, requiresKalosLeague: true, ticketCost: 3, rewardCoins: 205000, rewardStardust: 960, rewardSupremeGems: 2, baseCatchPct: 9, rageMoveName: '地震', rageMoveType: 'ground', flavor: '灵兽威吓之姿·土地云灵兽形态！' },

  // Alola (16 — Tapus, Cover Legends, Ultra Beasts, Necrozma & Mythicals)
  { id: 'raid_tapu_koko', speciesId: 785, regionId: 'alola', tier: 'legendary', level: 202, hpMult: 11.4, requiredBadges: 2, ticketCost: 2, rewardCoins: 340000, rewardStardust: 1450, rewardSupremeGems: 2, baseCatchPct: 10, flavor: '美乐美乐岛守护神卡璞・鸣鸣，电气场地劈落狂雷！', rageMoveName: '自然之怒', rageMoveType: 'electric' },
  { id: 'raid_tapu_lele', speciesId: 786, regionId: 'alola', tier: 'legendary', level: 204, hpMult: 11.5, requiredBadges: 3, ticketCost: 2, rewardCoins: 350000, rewardStardust: 1480, rewardSupremeGems: 2, baseCatchPct: 10, flavor: '阿卡拉岛守护神卡璞・蝶蝶，挥洒奇异闪耀鳞粉！', rageMoveName: '月亮之力', rageMoveType: 'fairy' },
  { id: 'raid_tapu_bulu', speciesId: 787, regionId: 'alola', tier: 'legendary', level: 206, hpMult: 11.6, requiredBadges: 4, ticketCost: 2, rewardCoins: 360000, rewardStardust: 1520, rewardSupremeGems: 2, baseCatchPct: 10, flavor: '乌拉乌拉岛守护神卡璞・哞哞，木角撼动丛林大地！', rageMoveName: '木槌', rageMoveType: 'grass' },
  { id: 'raid_tapu_fini', speciesId: 788, regionId: 'alola', tier: 'legendary', level: 208, hpMult: 11.8, requiredBadges: 5, ticketCost: 2, rewardCoins: 375000, rewardStardust: 1560, rewardSupremeGems: 2, baseCatchPct: 10, flavor: '波尼岛守护神卡璞・鳍鳍，浓雾净化浊海万象！', rageMoveName: '浊流', rageMoveType: 'water' },
  { id: 'raid_nihilego', speciesId: 793, regionId: 'alola', tier: 'legendary', level: 210, hpMult: 11.8, requiredBadges: 4, ticketCost: 2, rewardCoins: 385000, rewardStardust: 1600, rewardSupremeGems: 2, baseCatchPct: 10, flavor: '究极异兽·虚吾伊德（UB01 寄生物），来自究极之洞！', rageMoveName: '污泥波', rageMoveType: 'poison' },
  { id: 'raid_buzzwole', speciesId: 794, regionId: 'alola', tier: 'legendary', level: 212, hpMult: 12.0, requiredBadges: 5, ticketCost: 2, rewardCoins: 395000, rewardStardust: 1650, rewardSupremeGems: 2, baseCatchPct: 10, flavor: '究极异兽·爆肌蚊（UB02 膨胀），肌肉澎湃足以击碎卡车！', rageMoveName: '蛮力', rageMoveType: 'fighting' },
  { id: 'raid_pheromosa', speciesId: 795, regionId: 'alola', tier: 'legendary', level: 212, hpMult: 11.6, requiredBadges: 5, ticketCost: 2, rewardCoins: 395000, rewardStardust: 1650, rewardSupremeGems: 2, baseCatchPct: 10, flavor: '究极异兽·费洛美螂（UB02 美丽），疾如闪电的优雅踢击！', rageMoveName: '飞膝踢', rageMoveType: 'fighting' },
  { id: 'raid_xurkitree', speciesId: 796, regionId: 'alola', tier: 'legendary', level: 214, hpMult: 12.0, requiredBadges: 6, ticketCost: 2, rewardCoins: 410000, rewardStardust: 1700, rewardSupremeGems: 2, baseCatchPct: 9, flavor: '究极异兽·电束木（UB03 雷电），释放高达百万伏特的电击！', rageMoveName: '打雷', rageMoveType: 'electric' },
  { id: 'raid_celesteela', speciesId: 797, regionId: 'alola', tier: 'legendary', level: 216, hpMult: 12.4, requiredBadges: 6, ticketCost: 2, rewardCoins: 425000, rewardStardust: 1750, rewardSupremeGems: 2, baseCatchPct: 9, flavor: '究极异兽·铁火辉夜（UB04 喷射器），双臂喷焰直冲云霄！', rageMoveName: '重磅冲撞', rageMoveType: 'steel' },
  { id: 'raid_kartana', speciesId: 798, regionId: 'alola', tier: 'legendary', level: 216, hpMult: 12.0, requiredBadges: 6, ticketCost: 2, rewardCoins: 425000, rewardStardust: 1750, rewardSupremeGems: 2, baseCatchPct: 9, flavor: '究极异兽·纸御剑（UB04 劈斩），锋利纸刃一刀斩断高塔！', rageMoveName: '叶刃', rageMoveType: 'grass' },
  { id: 'raid_solgaleo', speciesId: 791, regionId: 'alola', tier: 'legendary', level: 222, hpMult: 13.0, requiredBadges: 7, ticketCost: 3, rewardCoins: 520000, rewardStardust: 2100, rewardSupremeGems: 3, baseCatchPct: 9, flavor: '吞噬太阳之兽·索尔迦雷欧，流星闪冲照耀日轮祭坛！', rageMoveName: '流星闪冲', rageMoveType: 'steel' },
  { id: 'raid_lunala', speciesId: 792, regionId: 'alola', tier: 'legendary', level: 222, hpMult: 13.0, requiredBadges: 7, ticketCost: 3, rewardCoins: 520000, rewardStardust: 2100, rewardSupremeGems: 3, baseCatchPct: 9, flavor: '邀引月亮之兽·露奈雅拉，暗影之光笼罩月轮祭坛！', rageMoveName: '暗影之光', rageMoveType: 'ghost' },
  { id: 'raid_necrozma', speciesId: 800, regionId: 'alola', tier: 'legendary', level: 228, hpMult: 13.8, requiredBadges: 8, ticketCost: 3, rewardCoins: 600000, rewardStardust: 2400, rewardSupremeGems: 4, baseCatchPct: 8, flavor: '吞噬光芒的黑色棱镜·奈克洛兹玛，棱镜镭射贯穿维度！', rageMoveName: '棱镜镭射', rageMoveType: 'psychic' },
  { id: 'raid_marshadow', speciesId: 802, regionId: 'alola', tier: 'mythical', level: 224, hpMult: 12.8, requiredBadges: 8, ticketCost: 3, rewardCoins: 540000, rewardStardust: 2200, rewardSupremeGems: 3, baseCatchPct: 10, flavor: '潜行影子中的幻之武者玛夏多，暗影偷盗无影无踪！', rageMoveName: '暗影偷盗', rageMoveType: 'ghost' },
  { id: 'raid_zeraora', speciesId: 807, regionId: 'alola', tier: 'mythical', level: 226, hpMult: 13.2, requiredBadges: 8, ticketCost: 3, rewardCoins: 560000, rewardStardust: 2280, rewardSupremeGems: 3, baseCatchPct: 10, flavor: '雷鸣疾驰的幻兽捷拉奥拉，等离子闪电拳撕裂长空！', rageMoveName: '等离子闪电拳', rageMoveType: 'electric' },
  { id: 'raid_melmetal', speciesId: 809, regionId: 'alola', tier: 'mythical', level: 230, hpMult: 14.0, requiredBadges: 8, ticketCost: 3, rewardCoins: 620000, rewardStardust: 2500, rewardSupremeGems: 4, baseCatchPct: 9, flavor: '沉睡三千年苏醒的钢铁巨神美录梅塔，钢拳双击震撼群岛！', rageMoveName: '钢拳双击', rageMoveType: 'steel' },
];

/**
 * Weather Mega Stone Raids: ALL 42 ordinary Mega Evolutions have their own Mega Stone boss fight
 * distributed across all 6 regions and all 6 weather types!
 */
export const WEATHER_MEGA_RAIDS: WeatherMegaRaidDef[] = [
  // Kanto (12)
  { id: 'mega_raid_pidgeot', megaId: 'mega_pidgeot', speciesId: 18, regionId: 'kanto', routeId: 'kanto_r1', weather: 'gale', level: 34, hpMult: 4.5, ticketCost: 1, rewardCoins: 2400, rewardStardust: 40 },
  { id: 'mega_raid_beedrill', megaId: 'mega_beedrill', speciesId: 15, regionId: 'kanto', routeId: 'kanto_r1', weather: 'clear', level: 32, hpMult: 4.4, ticketCost: 1, rewardCoins: 2200, rewardStardust: 38 },
  { id: 'mega_raid_aerodactyl', megaId: 'mega_aerodactyl', speciesId: 142, regionId: 'kanto', routeId: 'kanto_r3', weather: 'sandstorm', level: 40, hpMult: 5.2, ticketCost: 1, rewardCoins: 3400, rewardStardust: 55 },
  { id: 'mega_raid_pinsir', megaId: 'mega_pinsir', speciesId: 127, regionId: 'kanto', routeId: 'kanto_r3', weather: 'gale', level: 41, hpMult: 5.3, ticketCost: 1, rewardCoins: 3500, rewardStardust: 58 },
  { id: 'mega_raid_gengar', megaId: 'mega_gengar', speciesId: 94, regionId: 'kanto', routeId: 'kanto_r4', weather: 'thunderstorm', level: 46, hpMult: 5.8, ticketCost: 1, rewardCoins: 4400, rewardStardust: 70 },
  { id: 'mega_raid_venusaur', megaId: 'mega_venusaur', speciesId: 3, regionId: 'kanto', routeId: 'kanto_r4', weather: 'rain', level: 48, hpMult: 6.0, ticketCost: 1, rewardCoins: 4800, rewardStardust: 75 },
  { id: 'mega_raid_slowbro', megaId: 'mega_slowbro', speciesId: 80, regionId: 'kanto', routeId: 'kanto_r5', weather: 'rain', level: 42, hpMult: 5.5, ticketCost: 1, rewardCoins: 3800, rewardStardust: 60 },
  { id: 'mega_raid_blastoise', megaId: 'mega_blastoise', speciesId: 9, regionId: 'kanto', routeId: 'kanto_r5', weather: 'rain', level: 49, hpMult: 6.1, ticketCost: 1, rewardCoins: 5000, rewardStardust: 78 },
  { id: 'mega_raid_kangaskhan', megaId: 'mega_kangaskhan', speciesId: 115, regionId: 'kanto', routeId: 'kanto_r5', weather: 'clear', level: 45, hpMult: 5.7, ticketCost: 1, rewardCoins: 4200, rewardStardust: 68 },
  { id: 'mega_raid_charizard_x', megaId: 'mega_charizard_x', speciesId: 6, regionId: 'kanto', routeId: 'kanto_r6', weather: 'clear', level: 50, hpMult: 6.2, ticketCost: 1, rewardCoins: 5200, rewardStardust: 80 },
  { id: 'mega_raid_charizard_y', megaId: 'mega_charizard_y', speciesId: 6, regionId: 'kanto', routeId: 'kanto_r6', weather: 'gale', level: 50, hpMult: 6.2, ticketCost: 1, rewardCoins: 5200, rewardStardust: 80 },
  { id: 'mega_raid_alakazam', megaId: 'mega_alakazam', speciesId: 65, regionId: 'kanto', routeId: 'kanto_r7', weather: 'thunderstorm', level: 54, hpMult: 6.4, ticketCost: 1, rewardCoins: 6000, rewardStardust: 90 },

  // Johto (6)
  { id: 'mega_raid_ampharos', megaId: 'mega_ampharos', speciesId: 181, regionId: 'johto', routeId: 'johto_r1', weather: 'thunderstorm', level: 68, hpMult: 6.4, ticketCost: 1, rewardCoins: 8800, rewardStardust: 110 },
  { id: 'mega_raid_heracross', megaId: 'mega_heracross', speciesId: 214, regionId: 'johto', routeId: 'johto_r2', weather: 'clear', level: 70, hpMult: 6.6, ticketCost: 1, rewardCoins: 9600, rewardStardust: 118 },
  { id: 'mega_raid_scizor', megaId: 'mega_scizor', speciesId: 212, regionId: 'johto', routeId: 'johto_r2', weather: 'gale', level: 72, hpMult: 6.7, ticketCost: 1, rewardCoins: 10200, rewardStardust: 124 },
  { id: 'mega_raid_gyarados', megaId: 'mega_gyarados', speciesId: 130, regionId: 'johto', routeId: 'johto_r3', weather: 'rain', level: 74, hpMult: 6.8, ticketCost: 1, rewardCoins: 11000, rewardStardust: 130 },
  { id: 'mega_raid_steelix', megaId: 'mega_steelix', speciesId: 208, regionId: 'johto', routeId: 'johto_r4', weather: 'sandstorm', level: 78, hpMult: 7.1, ticketCost: 1, rewardCoins: 12500, rewardStardust: 145 },
  { id: 'mega_raid_tyranitar', megaId: 'mega_tyranitar', speciesId: 248, regionId: 'johto', routeId: 'johto_r4', weather: 'sandstorm', level: 82, hpMult: 7.4, ticketCost: 1, rewardCoins: 14000, rewardStardust: 160 },

  // Hoenn (12)
  { id: 'mega_raid_sceptile', megaId: 'mega_sceptile', speciesId: 254, regionId: 'hoenn', routeId: 'hoenn_r1', weather: 'clear', level: 92, hpMult: 7.6, ticketCost: 1, rewardCoins: 21000, rewardStardust: 200 },
  { id: 'mega_raid_medicham', megaId: 'mega_medicham', speciesId: 308, regionId: 'hoenn', routeId: 'hoenn_r1', weather: 'gale', level: 90, hpMult: 7.3, ticketCost: 1, rewardCoins: 19500, rewardStardust: 185 },
  { id: 'mega_raid_blaziken', megaId: 'mega_blaziken', speciesId: 257, regionId: 'hoenn', routeId: 'hoenn_r2', weather: 'clear', level: 96, hpMult: 7.8, ticketCost: 1, rewardCoins: 24000, rewardStardust: 220 },
  { id: 'mega_raid_aggron', megaId: 'mega_aggron', speciesId: 306, regionId: 'hoenn', routeId: 'hoenn_r2', weather: 'sandstorm', level: 98, hpMult: 8.0, ticketCost: 1, rewardCoins: 26000, rewardStardust: 235 },
  { id: 'mega_raid_camerupt', megaId: 'mega_camerupt', speciesId: 323, regionId: 'hoenn', routeId: 'hoenn_r2', weather: 'sandstorm', level: 95, hpMult: 7.7, ticketCost: 1, rewardCoins: 23000, rewardStardust: 215 },
  { id: 'mega_raid_manectric', megaId: 'mega_manectric', speciesId: 310, regionId: 'hoenn', routeId: 'hoenn_r2', weather: 'thunderstorm', level: 94, hpMult: 7.5, ticketCost: 1, rewardCoins: 22500, rewardStardust: 210 },
  { id: 'mega_raid_sableye', megaId: 'mega_sableye', speciesId: 302, regionId: 'hoenn', routeId: 'hoenn_r2', weather: 'thunderstorm', level: 91, hpMult: 7.4, ticketCost: 1, rewardCoins: 20000, rewardStardust: 190 },
  { id: 'mega_raid_swampert', megaId: 'mega_swampert', speciesId: 260, regionId: 'hoenn', routeId: 'hoenn_r3', weather: 'rain', level: 100, hpMult: 8.2, ticketCost: 2, rewardCoins: 28000, rewardStardust: 250 },
  { id: 'mega_raid_sharpedo', megaId: 'mega_sharpedo', speciesId: 319, regionId: 'hoenn', routeId: 'hoenn_r3', weather: 'rain', level: 99, hpMult: 8.0, ticketCost: 1, rewardCoins: 26500, rewardStardust: 240 },
  { id: 'mega_raid_salamence', megaId: 'mega_salamence', speciesId: 373, regionId: 'hoenn', routeId: 'hoenn_r3', weather: 'gale', level: 104, hpMult: 8.5, ticketCost: 2, rewardCoins: 32000, rewardStardust: 280 },
  { id: 'mega_raid_metagross', megaId: 'mega_metagross', speciesId: 376, regionId: 'hoenn', routeId: 'hoenn_r3', weather: 'sandstorm', level: 106, hpMult: 8.6, ticketCost: 2, rewardCoins: 34000, rewardStardust: 295 },
  { id: 'mega_raid_glalie', megaId: 'mega_glalie', speciesId: 362, regionId: 'hoenn', routeId: 'hoenn_r3', weather: 'blizzard', level: 102, hpMult: 8.2, ticketCost: 1, rewardCoins: 29500, rewardStardust: 265 },

  // Sinnoh (4)
  { id: 'mega_raid_lopunny', megaId: 'mega_lopunny', speciesId: 428, regionId: 'sinnoh', routeId: 'sinnoh_r1', weather: 'gale', level: 112, hpMult: 8.2, ticketCost: 1, rewardCoins: 40000, rewardStardust: 315 },
  { id: 'mega_raid_abomasnow', megaId: 'mega_abomasnow', speciesId: 460, regionId: 'sinnoh', routeId: 'sinnoh_r2', weather: 'blizzard', level: 118, hpMult: 8.6, ticketCost: 1, rewardCoins: 46000, rewardStardust: 350 },
  { id: 'mega_raid_garchomp', megaId: 'mega_garchomp', speciesId: 445, regionId: 'sinnoh', routeId: 'sinnoh_r2', weather: 'sandstorm', level: 122, hpMult: 9.0, ticketCost: 2, rewardCoins: 55000, rewardStardust: 400 },
  { id: 'mega_raid_gallade', megaId: 'mega_gallade', speciesId: 475, regionId: 'sinnoh', routeId: 'sinnoh_r3', weather: 'clear', level: 125, hpMult: 9.1, ticketCost: 2, rewardCoins: 60000, rewardStardust: 430 },

  // Unova (4)
  { id: 'mega_raid_audino', megaId: 'mega_audino', speciesId: 531, regionId: 'unova', routeId: 'unova_r1', weather: 'clear', level: 132, hpMult: 8.6, ticketCost: 1, rewardCoins: 76000, rewardStardust: 480 },
  { id: 'mega_raid_banette', megaId: 'mega_banette', speciesId: 354, regionId: 'unova', routeId: 'unova_r2', weather: 'thunderstorm', level: 138, hpMult: 8.9, ticketCost: 2, rewardCoins: 88000, rewardStardust: 530 },
  { id: 'mega_raid_absol', megaId: 'mega_absol', speciesId: 359, regionId: 'unova', routeId: 'unova_r2', weather: 'blizzard', level: 140, hpMult: 9.0, ticketCost: 2, rewardCoins: 92000, rewardStardust: 550 },
  { id: 'mega_raid_houndoom', megaId: 'mega_houndoom', speciesId: 229, regionId: 'unova', routeId: 'unova_r3', weather: 'clear', level: 146, hpMult: 9.3, ticketCost: 2, rewardCoins: 108000, rewardStardust: 610 },

  // Kalos (4)
  { id: 'mega_raid_lucario', megaId: 'mega_lucario', speciesId: 448, regionId: 'kalos', routeId: 'kalos_r1', weather: 'clear', level: 164, hpMult: 9.6, ticketCost: 2, rewardCoins: 180000, rewardStardust: 850 },
  { id: 'mega_raid_mawile', megaId: 'mega_mawile', speciesId: 303, regionId: 'kalos', routeId: 'kalos_r2', weather: 'rain', level: 168, hpMult: 9.8, ticketCost: 2, rewardCoins: 195000, rewardStardust: 900 },
  { id: 'mega_raid_altaria', megaId: 'mega_altaria', speciesId: 334, regionId: 'kalos', routeId: 'kalos_r2', weather: 'gale', level: 170, hpMult: 9.9, ticketCost: 2, rewardCoins: 205000, rewardStardust: 940 },
  { id: 'mega_raid_gardevoir', megaId: 'mega_gardevoir', speciesId: 282, regionId: 'kalos', routeId: 'kalos_r3', weather: 'gale', level: 176, hpMult: 10.2, ticketCost: 2, rewardCoins: 220000, rewardStardust: 1000 },
];
