import type { PokemonType, RegionId, WeatherType } from '../types/game';

export interface RouteDef {
  id: string;
  regionId: RegionId;
  name: string;
  minLevel: number;
  maxLevel: number;
  /** Number of defeated gyms in this region required to unlock this route */
  requiredBadges: number;
  /** Common/uncommon wild species IDs */
  spawns: number[];
  /** Rare species IDs (lower weight, boosted by Enigma Berry if uncaught!) */
  rareSpawns: number[];
  /** Weather-exclusive bonus spawns */
  weatherSpawns?: Partial<Record<WeatherType, number[]>>;
}

export interface GymDef {
  id: string;
  regionId: RegionId;
  order: number; // 1..8 for Gyms, 9 for Elite Four & Champion League!
  isLeague?: boolean;
  leaderName: string;
  badgeName: string;
  specialty: PokemonType | 'mixed';
  /** Defeating this gym lifts the party level cap to `nextLevelCap`! */
  levelCapBefore: number;
  levelCapAfter: number;
  team: Array<{ speciesId: number; level: number; megaId?: string }>;
  rewardCoins: number;
  rewardStardust: number;
}

export interface RegionDef {
  id: RegionId;
  name: string;
  gen: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  dexStart: number;
  dexEnd: number;
  accent: string;
  unlockRequirement?: RegionId; // Previous region whose League must be cleared
  starters: [number, number, number];
  routes: RouteDef[];
  gyms: GymDef[];
}

export const REGIONS: RegionDef[] = [
  // ==================== 1. 关都地区 (Kanto #1~#151) ====================
  {
    id: 'kanto',
    name: '关都地区',
    gen: 1,
    dexStart: 1,
    dexEnd: 151,
    accent: '#ef4444',
    starters: [1, 4, 7],
    routes: [
      {
        id: 'kanto_r1',
        regionId: 'kanto',
        name: '1号道路 · 常磐森林',
        minLevel: 3,
        maxLevel: 8,
        requiredBadges: 0,
        spawns: [16, 19, 10, 13, 21, 29, 32],
        rareSpawns: [25, 1, 4, 7],
        weatherSpawns: { gale: [17, 12], thunderstorm: [25, 81] },
      },
      {
        id: 'kanto_r2',
        regionId: 'kanto',
        name: '月见山 · 华蓝郊外',
        minLevel: 9,
        maxLevel: 15,
        requiredBadges: 0,
        spawns: [41, 74, 46, 35, 39, 27, 56, 43, 69],
        rareSpawns: [54, 60, 63, 133],
        weatherSpawns: { rain: [60, 118, 129], sandstorm: [74, 95] },
      },
      {
        id: 'kanto_r3',
        regionId: 'kanto',
        name: '枯叶港 · 岩山隧道',
        minLevel: 16,
        maxLevel: 23,
        requiredBadges: 1,
        spawns: [52, 58, 37, 81, 100, 50, 66, 95, 84],
        rareSpawns: [125, 126, 123, 127],
        weatherSpawns: { thunderstorm: [100, 125], rain: [72, 79, 90] },
      },
      {
        id: 'kanto_r4',
        regionId: 'kanto',
        name: '紫苑塔 · 彩虹荒野',
        minLevel: 23,
        maxLevel: 30,
        requiredBadges: 3,
        spawns: [92, 104, 96, 88, 109, 23, 48, 77, 102],
        rareSpawns: [93, 143, 137, 113, 122],
        weatherSpawns: { clear: [77, 126], gale: [83, 123] },
      },
      {
        id: 'kanto_r5',
        regionId: 'kanto',
        name: '狩猎地带 · 浅红海岸',
        minLevel: 31,
        maxLevel: 39,
        requiredBadges: 4,
        spawns: [111, 115, 128, 114, 116, 120, 98, 79, 108],
        rareSpawns: [147, 131, 138, 140, 142],
        weatherSpawns: { rain: [80, 131, 130], sandstorm: [111, 105] },
      },
      {
        id: 'kanto_r6',
        regionId: 'kanto',
        name: '红莲火山 · 双子岛',
        minLevel: 40,
        maxLevel: 48,
        requiredBadges: 6,
        spawns: [58, 77, 86, 90, 124, 126, 112, 67, 75],
        rareSpawns: [131, 148, 132, 134, 135, 136],
        weatherSpawns: { blizzard: [87, 124, 131], clear: [59, 126] },
      },
      {
        id: 'kanto_r7',
        regionId: 'kanto',
        name: '冠军之路 · 华蓝洞窟',
        minLevel: 48,
        maxLevel: 58,
        requiredBadges: 7,
        spawns: [42, 67, 75, 82, 93, 112, 105, 128, 115],
        rareSpawns: [148, 143, 130, 142, 149],
        weatherSpawns: { thunderstorm: [125, 135], gale: [149, 18] },
      },
    ],
    gyms: [
      { id: 'kanto_g1', regionId: 'kanto', order: 1, leaderName: '小刚', badgeName: '灰色徽章', specialty: 'rock', levelCapBefore: 14, levelCapAfter: 21, team: [{ speciesId: 74, level: 12 }, { speciesId: 95, level: 14 }], rewardCoins: 450, rewardStardust: 10 },
      { id: 'kanto_g2', regionId: 'kanto', order: 2, leaderName: '小霞', badgeName: '蓝色徽章', specialty: 'water', levelCapBefore: 21, levelCapAfter: 26, team: [{ speciesId: 120, level: 18 }, { speciesId: 121, level: 21 }], rewardCoins: 750, rewardStardust: 14 },
      { id: 'kanto_g3', regionId: 'kanto', order: 3, leaderName: '马志士', badgeName: '橙色徽章', specialty: 'electric', levelCapBefore: 26, levelCapAfter: 32, team: [{ speciesId: 100, level: 22 }, { speciesId: 25, level: 24 }, { speciesId: 26, level: 26 }], rewardCoins: 1100, rewardStardust: 18 },
      { id: 'kanto_g4', regionId: 'kanto', order: 4, leaderName: '莉佳', badgeName: '彩虹徽章', specialty: 'grass', levelCapBefore: 32, levelCapAfter: 40, team: [{ speciesId: 71, level: 29 }, { speciesId: 114, level: 30 }, { speciesId: 45, level: 32 }], rewardCoins: 1500, rewardStardust: 22 },
      { id: 'kanto_g5', regionId: 'kanto', order: 5, leaderName: '阿桔', badgeName: '粉红徽章', specialty: 'poison', levelCapBefore: 40, levelCapAfter: 46, team: [{ speciesId: 110, level: 37 }, { speciesId: 89, level: 38 }, { speciesId: 49, level: 40 }], rewardCoins: 2000, rewardStardust: 28 },
      { id: 'kanto_g6', regionId: 'kanto', order: 6, leaderName: '娜姿', badgeName: '金色徽章', specialty: 'psychic', levelCapBefore: 46, levelCapAfter: 52, team: [{ speciesId: 122, level: 42 }, { speciesId: 64, level: 44 }, { speciesId: 65, level: 46 }], rewardCoins: 2600, rewardStardust: 34 },
      { id: 'kanto_g7', regionId: 'kanto', order: 7, leaderName: '夏伯', badgeName: '深红徽章', specialty: 'fire', levelCapBefore: 52, levelCapAfter: 58, team: [{ speciesId: 78, level: 48 }, { speciesId: 126, level: 50 }, { speciesId: 59, level: 52 }], rewardCoins: 3400, rewardStardust: 40 },
      { id: 'kanto_g8', regionId: 'kanto', order: 8, leaderName: '坂木', badgeName: '绿色徽章', specialty: 'ground', levelCapBefore: 58, levelCapAfter: 66, team: [{ speciesId: 51, level: 53 }, { speciesId: 31, level: 55 }, { speciesId: 34, level: 56 }, { speciesId: 112, level: 58 }], rewardCoins: 4500, rewardStardust: 50 },
      { id: 'kanto_league', regionId: 'kanto', order: 9, isLeague: true, leaderName: '石英联盟 · 冠军青绿', badgeName: '关都冠军杯', specialty: 'mixed', levelCapBefore: 66, levelCapAfter: 74, team: [{ speciesId: 131, level: 60 }, { speciesId: 68, level: 61 }, { speciesId: 94, level: 62 }, { speciesId: 149, level: 64 }, { speciesId: 6, level: 66, megaId: 'mega_charizard_y' }], rewardCoins: 10000, rewardStardust: 120 },
    ],
  },

  // ==================== 2. 城都地区 (Johto #152~#251) ====================
  {
    id: 'johto',
    name: '城都地区',
    gen: 2,
    dexStart: 152,
    dexEnd: 251,
    accent: '#f59e0b',
    unlockRequirement: 'kanto',
    starters: [152, 155, 158],
    routes: [
      {
        id: 'johto_r1',
        regionId: 'johto',
        name: '29号道路 · 桔梗郊外',
        minLevel: 54,
        maxLevel: 60,
        requiredBadges: 0,
        spawns: [161, 163, 165, 167, 179, 187, 194, 183],
        rareSpawns: [152, 155, 158, 175],
        weatherSpawns: { thunderstorm: [179, 180], rain: [194, 183] },
      },
      {
        id: 'johto_r2',
        regionId: 'johto',
        name: '桐树林 · 满金草原',
        minLevel: 60,
        maxLevel: 66,
        requiredBadges: 1,
        spawns: [190, 193, 198, 200, 204, 209, 214, 216, 241],
        rareSpawns: [196, 197, 212, 235],
        weatherSpawns: { gale: [198, 227], clear: [191, 241] },
      },
      {
        id: 'johto_r3',
        regionId: 'johto',
        name: '烧焦塔 · 湛蓝海峡',
        minLevel: 66,
        maxLevel: 72,
        requiredBadges: 3,
        spawns: [218, 220, 222, 223, 226, 228, 231, 170, 211],
        rareSpawns: [230, 212, 208, 233],
        weatherSpawns: { rain: [171, 226, 230], blizzard: [220, 225, 215] },
      },
      {
        id: 'johto_r4',
        regionId: 'johto',
        name: '愤怒之湖 · 龙穴白银山',
        minLevel: 72,
        maxLevel: 80,
        requiredBadges: 6,
        spawns: [207, 215, 227, 229, 232, 246, 247, 208, 214],
        rareSpawns: [248, 242, 230, 212],
        weatherSpawns: { sandstorm: [246, 247, 248], blizzard: [215, 221] },
      },
    ],
    gyms: [
      { id: 'johto_g1', regionId: 'johto', order: 1, leaderName: '阿速', badgeName: '飞翼徽章', specialty: 'flying', levelCapBefore: 68, levelCapAfter: 71, team: [{ speciesId: 164, level: 65 }, { speciesId: 18, level: 68 }], rewardCoins: 5500, rewardStardust: 55 },
      { id: 'johto_g2', regionId: 'johto', order: 2, leaderName: '阿笔', badgeName: '昆虫徽章', specialty: 'bug', levelCapBefore: 71, levelCapAfter: 74, team: [{ speciesId: 214, level: 69 }, { speciesId: 212, level: 71 }], rewardCoins: 6500, rewardStardust: 60 },
      { id: 'johto_g3', regionId: 'johto', order: 3, leaderName: '小茜', badgeName: '标准徽章', specialty: 'normal', levelCapBefore: 74, levelCapAfter: 77, team: [{ speciesId: 210, level: 72 }, { speciesId: 241, level: 74 }], rewardCoins: 7500, rewardStardust: 65 },
      { id: 'johto_g4', regionId: 'johto', order: 4, leaderName: '松叶', badgeName: '魅影徽章', specialty: 'ghost', levelCapBefore: 77, levelCapAfter: 80, team: [{ speciesId: 200, level: 75 }, { speciesId: 94, level: 77 }], rewardCoins: 8500, rewardStardust: 72 },
      { id: 'johto_g5', regionId: 'johto', order: 5, leaderName: '阿四', badgeName: '打击徽章', specialty: 'fighting', levelCapBefore: 80, levelCapAfter: 83, team: [{ speciesId: 237, level: 78 }, { speciesId: 62, level: 80 }], rewardCoins: 9500, rewardStardust: 80 },
      { id: 'johto_g6', regionId: 'johto', order: 6, leaderName: '阿蜜', badgeName: '钢铁徽章', specialty: 'steel', levelCapBefore: 83, levelCapAfter: 86, team: [{ speciesId: 227, level: 81 }, { speciesId: 208, level: 83 }], rewardCoins: 11000, rewardStardust: 88 },
      { id: 'johto_g7', regionId: 'johto', order: 7, leaderName: '柳伯', badgeName: '冰冻徽章', specialty: 'ice', levelCapBefore: 86, levelCapAfter: 89, team: [{ speciesId: 221, level: 84 }, { speciesId: 131, level: 86 }], rewardCoins: 12500, rewardStardust: 96 },
      { id: 'johto_g8', regionId: 'johto', order: 8, leaderName: '小椿', badgeName: '升龙徽章', specialty: 'dragon', levelCapBefore: 89, levelCapAfter: 92, team: [{ speciesId: 148, level: 87 }, { speciesId: 230, level: 89 }], rewardCoins: 14500, rewardStardust: 110 },
      { id: 'johto_league', regionId: 'johto', order: 9, isLeague: true, leaderName: '城都冠军 · 渡', badgeName: '城都冠军杯', specialty: 'dragon', levelCapBefore: 92, levelCapAfter: 96, team: [{ speciesId: 130, level: 88 }, { speciesId: 142, level: 89 }, { speciesId: 248, level: 90, megaId: 'mega_tyranitar' }, { speciesId: 149, level: 92 }], rewardCoins: 24000, rewardStardust: 200 },
    ],
  },

  // ==================== 3. 丰缘地区 (Hoenn #252~#386) ====================
  {
    id: 'hoenn',
    name: '丰缘地区',
    gen: 3,
    dexStart: 252,
    dexEnd: 386,
    accent: '#10b981',
    unlockRequirement: 'johto',
    starters: [252, 255, 258],
    routes: [
      {
        id: 'hoenn_r1',
        regionId: 'hoenn',
        name: '橙华森林 · 卡那兹山道',
        minLevel: 82,
        maxLevel: 88,
        requiredBadges: 0,
        spawns: [261, 263, 265, 270, 273, 276, 278, 280, 285, 287],
        rareSpawns: [252, 255, 258, 282, 289],
        weatherSpawns: { rain: [271, 279, 283], clear: [285, 274] },
      },
      {
        id: 'hoenn_r2',
        regionId: 'hoenn',
        name: '烟囱山 · 111号沙漠',
        minLevel: 88,
        maxLevel: 94,
        requiredBadges: 2,
        spawns: [304, 309, 318, 322, 324, 328, 331, 333, 335, 336],
        rareSpawns: [306, 330, 334, 359],
        weatherSpawns: { sandstorm: [328, 329, 330, 344], clear: [323, 324] },
      },
      {
        id: 'hoenn_r3',
        regionId: 'hoenn',
        name: '送神火山 · 彩幽深海',
        minLevel: 94,
        maxLevel: 100,
        requiredBadges: 4,
        spawns: [341, 349, 353, 355, 357, 359, 361, 363, 369],
        rareSpawns: [350, 371, 374, 373, 376],
        weatherSpawns: { rain: [349, 350, 369], gale: [371, 373, 334], blizzard: [362, 365] },
      },
    ],
    gyms: [
      { id: 'hoenn_g1', regionId: 'hoenn', order: 1, leaderName: '杜娟', badgeName: '岩石徽章', specialty: 'rock', levelCapBefore: 94, levelCapAfter: 96, team: [{ speciesId: 299, level: 92 }, { speciesId: 306, level: 94 }], rewardCoins: 16000, rewardStardust: 115 },
      { id: 'hoenn_g2', regionId: 'hoenn', order: 2, leaderName: '藤树', badgeName: '拳击徽章', specialty: 'fighting', levelCapBefore: 96, levelCapAfter: 98, team: [{ speciesId: 297, level: 95 }, { speciesId: 308, level: 96 }], rewardCoins: 18000, rewardStardust: 125 },
      { id: 'hoenn_g3', regionId: 'hoenn', order: 3, leaderName: '铁旋', badgeName: '电力徽章', specialty: 'electric', levelCapBefore: 98, levelCapAfter: 100, team: [{ speciesId: 310, level: 97 }, { speciesId: 82, level: 98 }], rewardCoins: 20000, rewardStardust: 135 },
      { id: 'hoenn_g4', regionId: 'hoenn', order: 4, leaderName: '亚莎', badgeName: '烈焰徽章', specialty: 'fire', levelCapBefore: 100, levelCapAfter: 102, team: [{ speciesId: 323, level: 99 }, { speciesId: 324, level: 100 }], rewardCoins: 22000, rewardStardust: 145 },
      { id: 'hoenn_g5', regionId: 'hoenn', order: 5, leaderName: '千里', badgeName: '天秤徽章', specialty: 'normal', levelCapBefore: 102, levelCapAfter: 104, team: [{ speciesId: 288, level: 100 }, { speciesId: 289, level: 102 }], rewardCoins: 24000, rewardStardust: 155 },
      { id: 'hoenn_g6', regionId: 'hoenn', order: 6, leaderName: '娜琪', badgeName: '白羽徽章', specialty: 'flying', levelCapBefore: 104, levelCapAfter: 106, team: [{ speciesId: 277, level: 102 }, { speciesId: 334, level: 104 }], rewardCoins: 26000, rewardStardust: 165 },
      { id: 'hoenn_g7', regionId: 'hoenn', order: 7, leaderName: '枫与南', badgeName: '心灵徽章', specialty: 'psychic', levelCapBefore: 106, levelCapAfter: 108, team: [{ speciesId: 337, level: 104 }, { speciesId: 338, level: 106 }], rewardCoins: 28000, rewardStardust: 175 },
      { id: 'hoenn_g8', regionId: 'hoenn', order: 8, leaderName: '米可利', badgeName: '雨滴徽章', specialty: 'water', levelCapBefore: 108, levelCapAfter: 110, team: [{ speciesId: 272, level: 106 }, { speciesId: 350, level: 108 }], rewardCoins: 32000, rewardStardust: 190 },
      { id: 'hoenn_league', regionId: 'hoenn', order: 9, isLeague: true, leaderName: '丰缘冠军 · 大吾', badgeName: '丰缘冠军杯', specialty: 'steel', levelCapBefore: 110, levelCapAfter: 115, team: [{ speciesId: 227, level: 107 }, { speciesId: 306, level: 108 }, { speciesId: 373, level: 109 }, { speciesId: 376, level: 110, megaId: 'mega_metagross' }], rewardCoins: 50000, rewardStardust: 320 },
    ],
  },

  // ==================== 4. 神奥地区 (Sinnoh #387~#493) ====================
  {
    id: 'sinnoh',
    name: '神奥地区',
    gen: 4,
    dexStart: 387,
    dexEnd: 493,
    accent: '#3b82f6',
    unlockRequirement: 'hoenn',
    starters: [387, 390, 393],
    routes: [
      {
        id: 'sinnoh_r1',
        regionId: 'sinnoh',
        name: '201号道路 · 百代森林',
        minLevel: 102,
        maxLevel: 110,
        requiredBadges: 0,
        spawns: [396, 399, 403, 406, 412, 417, 418, 425, 427],
        rareSpawns: [387, 390, 393, 443, 446, 447],
        weatherSpawns: { thunderstorm: [404, 405, 479], rain: [418, 422] },
      },
      {
        id: 'sinnoh_r2',
        regionId: 'sinnoh',
        name: '216号暴雪道 · 冠凤雪原',
        minLevel: 110,
        maxLevel: 118,
        requiredBadges: 3,
        spawns: [434, 436, 441, 449, 451, 453, 459, 460, 473],
        rareSpawns: [444, 445, 448, 461, 462, 468],
        weatherSpawns: { blizzard: [459, 460, 471, 478], sandstorm: [443, 445, 450] },
      },
      {
        id: 'sinnoh_r3',
        regionId: 'sinnoh',
        name: '天冠山巅 · 枪之柱',
        minLevel: 118,
        maxLevel: 126,
        requiredBadges: 6,
        spawns: [437, 442, 452, 464, 466, 467, 474, 475, 477],
        rareSpawns: [445, 448, 468, 472, 479],
        weatherSpawns: { thunderstorm: [462, 466, 479], gale: [398, 468] },
      },
    ],
    gyms: [
      { id: 'sinnoh_g1', regionId: 'sinnoh', order: 1, leaderName: '瓢太', badgeName: '石炭徽章', specialty: 'rock', levelCapBefore: 114, levelCapAfter: 116, team: [{ speciesId: 409, level: 114 }], rewardCoins: 35000, rewardStardust: 200 },
      { id: 'sinnoh_g2', regionId: 'sinnoh', order: 2, leaderName: '菜种', badgeName: '森林徽章', specialty: 'grass', levelCapBefore: 116, levelCapAfter: 118, team: [{ speciesId: 407, level: 116 }], rewardCoins: 38000, rewardStardust: 215 },
      { id: 'sinnoh_g3', regionId: 'sinnoh', order: 3, leaderName: '阿李', badgeName: '铺石徽章', specialty: 'fighting', levelCapBefore: 118, levelCapAfter: 120, team: [{ speciesId: 448, level: 118 }], rewardCoins: 42000, rewardStardust: 230 },
      { id: 'sinnoh_g4', regionId: 'sinnoh', order: 4, leaderName: '吉宪', badgeName: '湿地徽章', specialty: 'water', levelCapBefore: 120, levelCapAfter: 122, team: [{ speciesId: 419, level: 120 }], rewardCoins: 46000, rewardStardust: 245 },
      { id: 'sinnoh_g5', regionId: 'sinnoh', order: 5, leaderName: '梅丽莎', badgeName: '遗迹徽章', specialty: 'ghost', levelCapBefore: 122, levelCapAfter: 124, team: [{ speciesId: 429, level: 122 }], rewardCoins: 50000, rewardStardust: 260 },
      { id: 'sinnoh_g6', regionId: 'sinnoh', order: 6, leaderName: '东瓜', badgeName: '矿山徽章', specialty: 'steel', levelCapBefore: 124, levelCapAfter: 126, team: [{ speciesId: 411, level: 124 }], rewardCoins: 55000, rewardStardust: 280 },
      { id: 'sinnoh_g7', regionId: 'sinnoh', order: 7, leaderName: '小菘', badgeName: '冰河徽章', specialty: 'ice', levelCapBefore: 126, levelCapAfter: 128, team: [{ speciesId: 460, level: 126 }], rewardCoins: 60000, rewardStardust: 300 },
      { id: 'sinnoh_g8', regionId: 'sinnoh', order: 8, leaderName: '电磁', badgeName: '灯塔徽章', specialty: 'electric', levelCapBefore: 128, levelCapAfter: 130, team: [{ speciesId: 405, level: 126 }, { speciesId: 466, level: 128 }], rewardCoins: 68000, rewardStardust: 330 },
      { id: 'sinnoh_league', regionId: 'sinnoh', order: 9, isLeague: true, leaderName: '神奥冠军 · 竹兰', badgeName: '神奥冠军杯', specialty: 'mixed', levelCapBefore: 130, levelCapAfter: 136, team: [{ speciesId: 442, level: 127 }, { speciesId: 468, level: 128 }, { speciesId: 448, level: 129 }, { speciesId: 445, level: 130, megaId: 'mega_garchomp' }], rewardCoins: 95000, rewardStardust: 520 },
    ],
  },

  // ==================== 5. 合众地区 (Unova #494~#649) ====================
  {
    id: 'unova',
    name: '合众地区',
    gen: 5,
    dexStart: 494,
    dexEnd: 649,
    accent: '#a855f7',
    unlockRequirement: 'sinnoh',
    starters: [495, 498, 501],
    routes: [
      {
        id: 'unova_r1',
        regionId: 'unova',
        name: '矢车森林 · 荒野度假地',
        minLevel: 126,
        maxLevel: 134,
        requiredBadges: 0,
        spawns: [506, 519, 522, 524, 529, 532, 540, 543, 551, 554],
        rareSpawns: [495, 498, 501, 530, 555, 570, 636],
        weatherSpawns: { sandstorm: [529, 530, 551, 553], clear: [554, 555, 636] },
      },
      {
        id: 'unova_r2',
        regionId: 'unova',
        name: '电气石洞穴 · 螺旋山',
        minLevel: 134,
        maxLevel: 142,
        requiredBadges: 3,
        spawns: [595, 597, 602, 607, 610, 613, 619, 622, 624, 627],
        rareSpawns: [609, 612, 625, 633, 637],
        weatherSpawns: { thunderstorm: [596, 604], blizzard: [614, 615] },
      },
      {
        id: 'unova_r3',
        regionId: 'unova',
        name: '巨人洞窟 · 龙螺旋之塔',
        minLevel: 142,
        maxLevel: 150,
        requiredBadges: 6,
        spawns: [534, 560, 567, 571, 579, 593, 612, 621, 628, 634],
        rareSpawns: [635, 637, 598, 625],
        weatherSpawns: { gale: [628, 635], clear: [637, 612] },
      },
    ],
    gyms: [
      { id: 'unova_g1', regionId: 'unova', order: 1, leaderName: '天桐三兄弟', badgeName: '三元徽章', specialty: 'mixed', levelCapBefore: 136, levelCapAfter: 138, team: [{ speciesId: 512, level: 135 }, { speciesId: 514, level: 136 }], rewardCoins: 75000, rewardStardust: 350 },
      { id: 'unova_g2', regionId: 'unova', order: 2, leaderName: '芦荟', badgeName: '基础徽章', specialty: 'normal', levelCapBefore: 138, levelCapAfter: 140, team: [{ speciesId: 508, level: 138 }], rewardCoins: 82000, rewardStardust: 380 },
      { id: 'unova_g3', regionId: 'unova', order: 3, leaderName: '亚堤', badgeName: '甲虫徽章', specialty: 'bug', levelCapBefore: 140, levelCapAfter: 142, team: [{ speciesId: 542, level: 140 }], rewardCoins: 90000, rewardStardust: 410 },
      { id: 'unova_g4', regionId: 'unova', order: 4, leaderName: '小菊儿', badgeName: '伏特徽章', specialty: 'electric', levelCapBefore: 142, levelCapAfter: 144, team: [{ speciesId: 523, level: 142 }], rewardCoins: 98000, rewardStardust: 440 },
      { id: 'unova_g5', regionId: 'unova', order: 5, leaderName: '菊老大', badgeName: '震动徽章', specialty: 'ground', levelCapBefore: 144, levelCapAfter: 146, team: [{ speciesId: 530, level: 144 }], rewardCoins: 108000, rewardStardust: 470 },
      { id: 'unova_g6', regionId: 'unova', order: 6, leaderName: '风露', badgeName: '喷射徽章', specialty: 'flying', levelCapBefore: 146, levelCapAfter: 148, team: [{ speciesId: 581, level: 146 }], rewardCoins: 118000, rewardStardust: 500 },
      { id: 'unova_g7', regionId: 'unova', order: 7, leaderName: '哈奇库', badgeName: '冰柱徽章', specialty: 'ice', levelCapBefore: 148, levelCapAfter: 150, team: [{ speciesId: 614, level: 148 }], rewardCoins: 130000, rewardStardust: 540 },
      { id: 'unova_g8', regionId: 'unova', order: 8, leaderName: '夏卡', badgeName: '传说徽章', specialty: 'dragon', levelCapBefore: 150, levelCapAfter: 154, team: [{ speciesId: 612, level: 150 }], rewardCoins: 145000, rewardStardust: 580 },
      { id: 'unova_league', regionId: 'unova', order: 9, isLeague: true, leaderName: '合众冠军 · 艾莉丝', badgeName: '合众冠军杯', specialty: 'dragon', levelCapBefore: 154, levelCapAfter: 160, team: [{ speciesId: 635, level: 151 }, { speciesId: 637, level: 152 }, { speciesId: 530, level: 153 }, { speciesId: 612, level: 154 }], rewardCoins: 195000, rewardStardust: 820 },
    ],
  },

  // ==================== 6. 卡洛斯地区 (Kalos #650~#721) ====================
  {
    id: 'kalos',
    name: '卡洛斯地区',
    gen: 6,
    dexStart: 650,
    dexEnd: 721,
    accent: '#ec4899',
    unlockRequirement: 'unova',
    starters: [650, 653, 656],
    routes: [
      {
        id: 'kalos_r1',
        regionId: 'kalos',
        name: '白檀森林 · 密阿雷大道',
        minLevel: 150,
        maxLevel: 158,
        requiredBadges: 0,
        spawns: [659, 661, 664, 667, 669, 672, 674, 677, 679],
        rareSpawns: [650, 653, 656, 681, 700],
        weatherSpawns: { clear: [668, 673], gale: [663, 701] },
      },
      {
        id: 'kalos_r2',
        regionId: 'kalos',
        name: '映镜洞窟 · 14号湿地',
        minLevel: 158,
        maxLevel: 168,
        requiredBadges: 3,
        spawns: [684, 686, 688, 690, 692, 694, 696, 698, 701, 704],
        rareSpawns: [706, 707, 709, 714, 715],
        weatherSpawns: { rain: [704, 705, 706], blizzard: [699, 713] },
      },
      {
        id: 'kalos_r3',
        regionId: 'kalos',
        name: '终结洞窟 · 卡洛斯冠军路',
        minLevel: 168,
        maxLevel: 180,
        requiredBadges: 6,
        spawns: [663, 675, 681, 687, 695, 697, 706, 713, 715],
        rareSpawns: [700, 681, 706, 715],
        weatherSpawns: { gale: [715, 663], thunderstorm: [695, 702] },
      },
    ],
    gyms: [
      { id: 'kalos_g1', regionId: 'kalos', order: 1, leaderName: '紫罗兰', badgeName: '虫虫徽章', specialty: 'bug', levelCapBefore: 160, levelCapAfter: 163, team: [{ speciesId: 666, level: 160 }], rewardCoins: 150000, rewardStardust: 620 },
      { id: 'kalos_g2', regionId: 'kalos', order: 2, leaderName: '查克洛', badgeName: '岩壁徽章', specialty: 'rock', levelCapBefore: 163, levelCapAfter: 166, team: [{ speciesId: 697, level: 163 }], rewardCoins: 165000, rewardStardust: 660 },
      { id: 'kalos_g3', regionId: 'kalos', order: 3, leaderName: '可尔妮', badgeName: '战斗徽章', specialty: 'fighting', levelCapBefore: 166, levelCapAfter: 169, team: [{ speciesId: 701, level: 164 }, { speciesId: 448, level: 166, megaId: 'mega_lucario' }], rewardCoins: 180000, rewardStardust: 700 },
      { id: 'kalos_g4', regionId: 'kalos', order: 4, leaderName: '福爷', badgeName: '植物徽章', specialty: 'grass', levelCapBefore: 169, levelCapAfter: 172, team: [{ speciesId: 673, level: 169 }], rewardCoins: 195000, rewardStardust: 750 },
      { id: 'kalos_g5', regionId: 'kalos', order: 5, leaderName: '希特隆', badgeName: '电压徽章', specialty: 'electric', levelCapBefore: 172, levelCapAfter: 175, team: [{ speciesId: 695, level: 172 }], rewardCoins: 215000, rewardStardust: 800 },
      { id: 'kalos_g6', regionId: 'kalos', order: 6, leaderName: '玛绣', badgeName: '妖精徽章', specialty: 'fairy', levelCapBefore: 175, levelCapAfter: 178, team: [{ speciesId: 700, level: 175 }], rewardCoins: 240000, rewardStardust: 860 },
      { id: 'kalos_g7', regionId: 'kalos', order: 7, leaderName: '葛吉花', badgeName: '超能徽章', specialty: 'psychic', levelCapBefore: 178, levelCapAfter: 182, team: [{ speciesId: 678, level: 178 }], rewardCoins: 270000, rewardStardust: 930 },
      { id: 'kalos_g8', regionId: 'kalos', order: 8, leaderName: '得抚', badgeName: '冰山徽章', specialty: 'ice', levelCapBefore: 182, levelCapAfter: 188, team: [{ speciesId: 713, level: 182 }], rewardCoins: 300000, rewardStardust: 1000 },
      { id: 'kalos_league', regionId: 'kalos', order: 9, isLeague: true, leaderName: '卡洛斯冠军 · 卡露妮', badgeName: '卡洛斯冠军杯', specialty: 'fairy', levelCapBefore: 188, levelCapAfter: 250, team: [{ speciesId: 701, level: 184 }, { speciesId: 697, level: 185 }, { speciesId: 706, level: 186 }, { speciesId: 282, level: 188, megaId: 'mega_gardevoir' }], rewardCoins: 500000, rewardStardust: 1800 },
    ],
  },

  // ==================== 7. 阿罗拉地区 (Alola #722~#809) ====================
  {
    id: 'alola',
    name: '阿罗拉地区',
    gen: 7,
    dexStart: 722,
    dexEnd: 809,
    accent: '#f97316',
    unlockRequirement: 'kalos',
    starters: [722, 725, 728],
    routes: [
      {
        id: 'alola_r1',
        regionId: 'alola',
        name: '美乐美乐1号路 · 葱郁洞窟',
        minLevel: 188,
        maxLevel: 195,
        requiredBadges: 0,
        spawns: [731, 734, 736, 739, 741, 742, 744],
        rareSpawns: [722, 725, 728, 735, 745],
        weatherSpawns: { gale: [731, 732, 741], thunderstorm: [736, 737] },
      },
      {
        id: 'alola_r2',
        regionId: 'alola',
        name: '阿卡拉潺潺之丘 · 维拉火山',
        minLevel: 195,
        maxLevel: 202,
        requiredBadges: 1,
        spawns: [746, 747, 749, 751, 753, 755, 757],
        rareSpawns: [748, 752, 754, 758, 776],
        weatherSpawns: { rain: [746, 747, 751, 752], sandstorm: [749, 750] },
      },
      {
        id: 'alola_r3',
        regionId: 'alola',
        name: '树荫丛林 · 豪诺豪诺海滩',
        minLevel: 202,
        maxLevel: 208,
        requiredBadges: 3,
        spawns: [759, 761, 764, 765, 766, 767, 771],
        rareSpawns: [760, 762, 763, 768, 779],
        weatherSpawns: { rain: [767, 768, 771], gale: [764, 762] },
      },
      {
        id: 'alola_r4',
        regionId: 'alola',
        name: '乌拉乌拉辉克拉尼山 · 哈伊纳沙漠',
        minLevel: 208,
        maxLevel: 215,
        requiredBadges: 4,
        spawns: [737, 743, 769, 774, 775, 777, 778],
        rareSpawns: [738, 770, 772, 773, 780],
        weatherSpawns: { thunderstorm: [737, 738, 777], sandstorm: [769, 770, 774] },
      },
      {
        id: 'alola_r5',
        regionId: 'alola',
        name: '波尼海洋 · 破破舵轮之湾',
        minLevel: 215,
        maxLevel: 222,
        requiredBadges: 6,
        spawns: [733, 748, 750, 752, 768, 779, 781],
        rareSpawns: [724, 727, 730, 763, 780],
        weatherSpawns: { rain: [779, 781, 748], blizzard: [740] },
      },
      {
        id: 'alola_r6',
        regionId: 'alola',
        name: '波尼大峡谷 · 拉纳基拉山',
        minLevel: 222,
        maxLevel: 228,
        requiredBadges: 7,
        spawns: [740, 745, 754, 758, 760, 770, 776, 782],
        rareSpawns: [773, 778, 781, 783, 784],
        weatherSpawns: { blizzard: [740, 784], sandstorm: [745, 782, 783], thunderstorm: [738, 777] },
      },
    ],
    gyms: [
      { id: 'alola_g1', regionId: 'alola', order: 1, leaderName: '伊利马', badgeName: '一般Z纯晶', specialty: 'normal', levelCapBefore: 250, levelCapAfter: 250, team: [{ speciesId: 735, level: 194 }, { speciesId: 775, level: 196 }], rewardCoins: 320000, rewardStardust: 1080 },
      { id: 'alola_g2', regionId: 'alola', order: 2, leaderName: '水莲', badgeName: '水Z纯晶', specialty: 'water', levelCapBefore: 250, levelCapAfter: 250, team: [{ speciesId: 752, level: 198 }, { speciesId: 746, level: 200 }], rewardCoins: 350000, rewardStardust: 1160 },
      { id: 'alola_g3', regionId: 'alola', order: 3, leaderName: '卡奇', badgeName: '火Z纯晶', specialty: 'fire', levelCapBefore: 250, levelCapAfter: 250, team: [{ speciesId: 776, level: 202 }, { speciesId: 758, level: 204 }], rewardCoins: 380000, rewardStardust: 1240 },
      { id: 'alola_g4', regionId: 'alola', order: 4, leaderName: '玛奥', badgeName: '草Z纯晶', specialty: 'grass', levelCapBefore: 250, levelCapAfter: 250, team: [{ speciesId: 763, level: 206 }, { speciesId: 754, level: 208 }], rewardCoins: 420000, rewardStardust: 1320 },
      { id: 'alola_g5', regionId: 'alola', order: 5, leaderName: '马玛内', badgeName: '电Z纯晶', specialty: 'electric', levelCapBefore: 250, levelCapAfter: 250, team: [{ speciesId: 777, level: 210 }, { speciesId: 738, level: 212 }], rewardCoins: 460000, rewardStardust: 1400 },
      { id: 'alola_g6', regionId: 'alola', order: 6, leaderName: '阿塞萝拉', badgeName: '幽灵Z纯晶', specialty: 'ghost', levelCapBefore: 250, levelCapAfter: 250, team: [{ speciesId: 770, level: 214 }, { speciesId: 778, level: 216 }], rewardCoins: 510000, rewardStardust: 1500 },
      { id: 'alola_g7', regionId: 'alola', order: 7, leaderName: '丽姿', badgeName: '阿卡拉大考验章', specialty: 'rock', levelCapBefore: 250, levelCapAfter: 250, team: [{ speciesId: 774, level: 218 }, { speciesId: 745, level: 220 }], rewardCoins: 560000, rewardStardust: 1620 },
      { id: 'alola_g8', regionId: 'alola', order: 8, leaderName: '哈普乌', badgeName: '波尼大考验章', specialty: 'ground', levelCapBefore: 250, levelCapAfter: 250, team: [{ speciesId: 770, level: 222 }, { speciesId: 750, level: 224 }], rewardCoins: 620000, rewardStardust: 1750 },
      { id: 'alola_league', regionId: 'alola', order: 9, isLeague: true, leaderName: '阿罗拉冠军 · 库库伊博士', badgeName: '阿罗拉冠军杯', specialty: 'mixed', levelCapBefore: 250, levelCapAfter: 250, team: [{ speciesId: 745, level: 224 }, { speciesId: 738, level: 225 }, { speciesId: 784, level: 227 }, { speciesId: 727, level: 228 }], rewardCoins: 900000, rewardStardust: 2600 },
    ],
  },
];

export const REGION_MAP: Record<RegionId, RegionDef> = Object.fromEntries(
  REGIONS.map((r) => [r.id, r])
) as Record<RegionId, RegionDef>;

export const ALL_ROUTES: RouteDef[] = REGIONS.flatMap((r) => r.routes);
export const ROUTE_MAP: Record<string, RouteDef> = Object.fromEntries(
  ALL_ROUTES.map((rt) => [rt.id, rt])
);

export const ALL_GYMS: GymDef[] = REGIONS.flatMap((r) => r.gyms);
export const GYM_MAP: Record<string, GymDef> = Object.fromEntries(
  ALL_GYMS.map((g) => [g.id, g])
);
