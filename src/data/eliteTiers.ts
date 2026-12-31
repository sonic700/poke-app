export interface EliteTierMeta {
  tier: 1 | 2 | 3 | 4 | 5;
  roman: 'I' | 'II' | 'III' | 'IV' | 'V';
  name: string;
  level: number;
  buffSummary: string;
  accentColor: string;
  borderClass: string;
}

export interface EliteTeamMember {
  speciesId: number;
  level: number;
  megaId?: string | null;
  shiny?: boolean;
}

export interface EliteChallengeDef {
  id: string;
  tier: 1 | 2 | 3 | 4 | 5;
  title: string;
  subtitle: string;
  flavor: string;
  level: number;
  team: EliteTeamMember[];
  rewardCoins: number;
  rewardStardust: number;
  rewardSupremeGems: number;
  rewardBp: number;
  firstClearMasterBall?: boolean;
  firstClearShinyEgg?: boolean;
}

/** Per-tier permanent global account buff: +8% statMult / +20% coinMult / +15% shinyMult */
export const ELITE_TIER_META: EliteTierMeta[] = [
  {
    tier: 1,
    roman: 'I',
    name: '精英 I',
    level: 100,
    buffSummary: '通关永久 +8% 全队战力 · +20% 金币 · +15% 闪光率',
    accentColor: '#34d399',
    borderClass: 'border-emerald-400/45',
  },
  {
    tier: 2,
    roman: 'II',
    name: '精英 II',
    level: 130,
    buffSummary: '累计永久 +16% 全队战力 · +40% 金币 · +30% 闪光率',
    accentColor: '#38bdf8',
    borderClass: 'border-sky-400/45',
  },
  {
    tier: 3,
    roman: 'III',
    name: '大师 III',
    level: 160,
    buffSummary: '累计永久 +24% 全队战力 · +60% 金币 · +45% 闪光率',
    accentColor: '#a78bfa',
    borderClass: 'border-violet-400/45',
  },
  {
    tier: 4,
    roman: 'IV',
    name: '传奇 IV',
    level: 200,
    buffSummary: '累计永久 +32% 全队战力 · +80% 金币 · +60% 闪光率',
    accentColor: '#fb7185',
    borderClass: 'border-rose-400/50',
  },
  {
    tier: 5,
    roman: 'V',
    name: '巅峰 V',
    level: 250,
    buffSummary: '累计永久 +40% 全队战力 · +100% 金币 · +75% 闪光率',
    accentColor: '#fde047',
    borderClass: 'border-amber-300/60',
  },
];

export const ELITE_CHALLENGES: EliteChallengeDef[] = [
  // Tier 1: 精英 I (Lv.100)
  {
    id: 'elite_t1_1',
    tier: 1,
    title: '双龙冠军·赤红 & 阿渡',
    subtitle: '关都 × 城都宿命双冠',
    flavor: '白银山巅的无言王者与龙之使者联手设下第一道二周目试炼！',
    level: 100,
    team: [
      { speciesId: 6, level: 98, megaId: 'mega_charizard_x' },
      { speciesId: 143, level: 98 },
      { speciesId: 149, level: 100 },
    ],
    rewardCoins: 80000,
    rewardStardust: 240,
    rewardSupremeGems: 1,
    rewardBp: 25,
  },
  {
    id: 'elite_t1_2',
    tier: 1,
    title: '御三家重装·水火草之试',
    subtitle: '关都初代王牌联军',
    flavor: '超级妙蛙花坐镇中场，水箭龟与喷火龙轮番发动克制强袭。',
    level: 100,
    team: [
      { speciesId: 3, level: 98, megaId: 'mega_venusaur' },
      { speciesId: 9, level: 99 },
      { speciesId: 6, level: 100 },
    ],
    rewardCoins: 85000,
    rewardStardust: 260,
    rewardSupremeGems: 1,
    rewardBp: 25,
  },
  {
    id: 'elite_t1_3',
    tier: 1,
    title: '银山之巅·三圣鸟 & 水君',
    subtitle: '关都城都气象传说',
    flavor: '冰雷火三圣鸟撕裂天幕，北风化身水君守卫阶梯关底！',
    level: 100,
    team: [
      { speciesId: 144, level: 99 },
      { speciesId: 145, level: 99 },
      { speciesId: 146, level: 100 },
      { speciesId: 245, level: 100 },
    ],
    rewardCoins: 95000,
    rewardStardust: 300,
    rewardSupremeGems: 1,
    rewardBp: 35,
    firstClearMasterBall: true,
  },

  // Tier 2: 精英 II (Lv.130)
  {
    id: 'elite_t2_1',
    tier: 2,
    title: '钢之霸主·大吾 & 米可利',
    subtitle: '丰缘双冠军王牌阵',
    flavor: '闪耀钢甲的超级巨金怪领衔丰缘水钢联军，坚不可摧。',
    level: 130,
    team: [
      { speciesId: 376, level: 130, megaId: 'mega_metagross' },
      { speciesId: 350, level: 128 },
      { speciesId: 306, level: 128 },
      { speciesId: 260, level: 130 },
    ],
    rewardCoins: 140000,
    rewardStardust: 400,
    rewardSupremeGems: 1,
    rewardBp: 40,
  },
  {
    id: 'elite_t2_2',
    tier: 2,
    title: '暗影沙暴·班基拉斯 & 耿鬼',
    subtitle: '暴风砂与幽冥双核',
    flavor: '沙暴巨兽与暗影杀手交替压境，考验全队耐久与抗性。',
    level: 130,
    team: [
      { speciesId: 248, level: 130, megaId: 'mega_tyranitar' },
      { speciesId: 94, level: 128 },
      { speciesId: 212, level: 129 },
      { speciesId: 130, level: 130 },
    ],
    rewardCoins: 150000,
    rewardStardust: 420,
    rewardSupremeGems: 2,
    rewardBp: 40,
  },
  {
    id: 'elite_t2_3',
    tier: 2,
    title: '圣兽双翼·洛奇亚 & 凤王',
    subtitle: '城都传说双塔守卫',
    flavor: '海神与异色虹神齐鸣，击败后首通获赠✨必闪宝可梦蛋！',
    level: 130,
    team: [
      { speciesId: 243, level: 128 },
      { speciesId: 244, level: 128 },
      { speciesId: 249, level: 130 },
      { speciesId: 250, level: 130, shiny: true },
    ],
    rewardCoins: 170000,
    rewardStardust: 480,
    rewardSupremeGems: 2,
    rewardBp: 50,
    firstClearShinyEgg: true,
  },

  // Tier 3: 大师 III (Lv.160)
  {
    id: 'elite_t3_1',
    tier: 3,
    title: '神奥女皇·竹兰 & 科尔尼',
    subtitle: '烈咬陆鲨与波导之刃',
    flavor: '超级烈咬陆鲨携带神奥黄金阵容登场，压迫感拉满！',
    level: 160,
    team: [
      { speciesId: 445, level: 160, megaId: 'mega_garchomp' },
      { speciesId: 448, level: 158 },
      { speciesId: 468, level: 158 },
      { speciesId: 442, level: 157 },
    ],
    rewardCoins: 240000,
    rewardStardust: 620,
    rewardSupremeGems: 2,
    rewardBp: 60,
  },
  {
    id: 'elite_t3_2',
    tier: 3,
    title: '超古代气象·盖欧卡 & 固拉多',
    subtitle: '丰缘暴雨与终结大地',
    flavor: '海洋与大陆之神并肩作战，伴随超级蜥蜴王撕裂防线。',
    level: 160,
    team: [
      { speciesId: 382, level: 160 },
      { speciesId: 383, level: 160 },
      { speciesId: 254, level: 158, megaId: 'mega_sceptile' },
      { speciesId: 257, level: 158 },
    ],
    rewardCoins: 260000,
    rewardStardust: 680,
    rewardSupremeGems: 2,
    rewardBp: 65,
  },
  {
    id: 'elite_t3_3',
    tier: 3,
    title: '无限双龙·拉帝亚斯 & 拉帝欧斯',
    subtitle: '水都传说 Mega 守护神',
    flavor: '传说 Mega 双翼共振星穹，异色基拉祈静候最强挑战者。',
    level: 160,
    team: [
      { speciesId: 380, level: 160, megaId: 'mega_latias' },
      { speciesId: 381, level: 160, megaId: 'mega_latios' },
      { speciesId: 373, level: 158 },
      { speciesId: 385, level: 160, shiny: true },
    ],
    rewardCoins: 290000,
    rewardStardust: 760,
    rewardSupremeGems: 3,
    rewardBp: 75,
    firstClearMasterBall: true,
  },

  // Tier 4: 传奇 IV (Lv.200)
  {
    id: 'elite_t4_1',
    tier: 4,
    title: '卡洛斯与合众·双星交辉',
    subtitle: '超级沙奈朵与双龙之誓',
    flavor: '妖精女王携合众龙虫王牌齐出，兼顾极速爆发与钢盾反击。',
    level: 200,
    team: [
      { speciesId: 282, level: 200, megaId: 'mega_gardevoir' },
      { speciesId: 637, level: 196 },
      { speciesId: 635, level: 198 },
      { speciesId: 681, level: 198 },
      { speciesId: 706, level: 198 },
    ],
    rewardCoins: 420000,
    rewardStardust: 980,
    rewardSupremeGems: 3,
    rewardBp: 85,
  },
  {
    id: 'elite_t4_2',
    tier: 4,
    title: '枪之柱·时空与反转之主',
    subtitle: '神奥创造三柱神',
    flavor: '帝牙卢卡、帕路奇亚与骑拉帝纳破界而至，异色噩梦神随行！',
    level: 200,
    team: [
      { speciesId: 483, level: 200 },
      { speciesId: 484, level: 200 },
      { speciesId: 487, level: 200 },
      { speciesId: 491, level: 198, shiny: true },
    ],
    rewardCoins: 460000,
    rewardStardust: 1100,
    rewardSupremeGems: 3,
    rewardBp: 90,
  },
  {
    id: 'elite_t4_3',
    tier: 4,
    title: '合众究极·真实与理想',
    subtitle: '阴阳双龙与绝对冰龙',
    flavor: '青焰雷霆与绝对零度交错轰鸣，首通赐予✨必闪宝可梦蛋！',
    level: 200,
    team: [
      { speciesId: 643, level: 200 },
      { speciesId: 644, level: 200 },
      { speciesId: 646, level: 200 },
      { speciesId: 649, level: 198, shiny: true },
    ],
    rewardCoins: 500000,
    rewardStardust: 1200,
    rewardSupremeGems: 4,
    rewardBp: 100,
    firstClearShinyEgg: true,
  },

  // Tier 5: 巅峰 V (Lv.250)
  {
    id: 'elite_t5_1',
    tier: 5,
    title: '生命破坏·卡洛斯终章',
    subtitle: '哲尔尼亚斯 & 超级蒂安希',
    flavor: '生命、破坏、秩序与异色钻石公主联袂降临巅峰舞台！',
    level: 250,
    team: [
      { speciesId: 716, level: 248 },
      { speciesId: 717, level: 248 },
      { speciesId: 718, level: 250 },
      { speciesId: 719, level: 250, megaId: 'mega_diancie', shiny: true },
    ],
    rewardCoins: 750000,
    rewardStardust: 1600,
    rewardSupremeGems: 4,
    rewardBp: 120,
  },
  {
    id: 'elite_t5_2',
    tier: 5,
    title: '基因双极·超级超梦 X & Y',
    subtitle: '华蓝洞窟究极神格',
    flavor: '双形态超级超梦齐登巅峰，异色梦幻与胡帕撕开维度裂隙！',
    level: 250,
    team: [
      { speciesId: 150, level: 250, megaId: 'mega_mewtwo_x' },
      { speciesId: 150, level: 250, megaId: 'mega_mewtwo_y', shiny: true },
      { speciesId: 151, level: 248, shiny: true },
      { speciesId: 720, level: 248 },
    ],
    rewardCoins: 820000,
    rewardStardust: 1800,
    rewardSupremeGems: 5,
    rewardBp: 135,
    firstClearMasterBall: true,
  },
  {
    id: 'elite_t5_3',
    tier: 5,
    title: '创世神·阿尔宙斯 & 终极 Mega 烈空坐',
    subtitle: '六大地区最终试炼',
    flavor: '异色创世神与异色超级烈空坐坐镇至高神座，加冕巅峰训练家！',
    level: 250,
    team: [
      { speciesId: 493, level: 250, shiny: true },
      { speciesId: 384, level: 250, megaId: 'mega_rayquaza', shiny: true },
      { speciesId: 150, level: 248, megaId: 'mega_mewtwo_y' },
      { speciesId: 487, level: 248 },
      { speciesId: 719, level: 248, megaId: 'mega_diancie' },
    ],
    rewardCoins: 1200000,
    rewardStardust: 2500,
    rewardSupremeGems: 6,
    rewardBp: 200,
    firstClearMasterBall: true,
    firstClearShinyEgg: true,
  },
];

export const ELITE_CHALLENGE_MAP: Record<string, EliteChallengeDef> = Object.fromEntries(
  ELITE_CHALLENGES.map((c) => [c.id, c])
);
