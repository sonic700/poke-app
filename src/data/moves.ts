import type { PokemonType, WeatherType } from '../types/game';
import type { AbilityId } from './abilities';
import { typeEffectiveness } from './types';

export interface MoveDef {
  id: string;
  name: string;
  type: PokemonType;
  category: 'physical' | 'special';
  power: number;
  critBonus?: number;
  drainPct?: number;
  priority?: boolean;
  desc: string;
}

/**
 * 36 authentic Pokémon moves: 2 per type across all 18 types
 * (1 fast reliable STAB move + 1 heavy nuke move).
 */
export const TYPE_MOVES: Record<PokemonType, { fast: MoveDef; heavy: MoveDef }> = {
  normal: {
    fast: {
      id: 'quick_attack',
      name: '电光一闪',
      type: 'normal',
      category: 'physical',
      power: 58,
      priority: true,
      desc: '以迅雷不及掩耳之势先手撞击对手。',
    },
    heavy: {
      id: 'giga_impact',
      name: '终极冲击',
      type: 'normal',
      category: 'physical',
      power: 118,
      critBonus: 0.05,
      desc: '倾尽全身力量猛冲撞击，造成震撼重创。',
    },
  },
  fire: {
    fast: {
      id: 'flamethrower',
      name: '喷射火焰',
      type: 'fire',
      category: 'special',
      power: 85,
      desc: '喷射烈焰灼烧对手，稳定高效的火系主力招式。',
    },
    heavy: {
      id: 'fire_blast',
      name: '大字爆炎',
      type: 'fire',
      category: 'special',
      power: 118,
      critBonus: 0.05,
      desc: '释放大字形炽热爆炎，焚尽眼前一切目标。',
    },
  },
  water: {
    fast: {
      id: 'surf',
      name: '冲浪',
      type: 'water',
      category: 'special',
      power: 85,
      desc: '掀起汹涌巨浪席卷战场，水系经典可靠绝招。',
    },
    heavy: {
      id: 'hydro_pump',
      name: '水炮',
      type: 'water',
      category: 'special',
      power: 118,
      critBonus: 0.05,
      desc: '以超高水压猛烈轰击对手，威力惊人。',
    },
  },
  electric: {
    fast: {
      id: 'thunderbolt',
      name: '十万伏特',
      type: 'electric',
      category: 'special',
      power: 85,
      desc: '释放高伏特强力电击，精准打击敌方要害。',
    },
    heavy: {
      id: 'thunder',
      name: '打雷',
      type: 'electric',
      category: 'special',
      power: 118,
      critBonus: 0.06,
      desc: '引动苍穹暴雷直劈对手，电系重炮级招式。',
    },
  },
  grass: {
    fast: {
      id: 'giga_drain',
      name: '终极吸取',
      type: 'grass',
      category: 'special',
      power: 80,
      drainPct: 0.25,
      desc: '汲取对手养分造成伤害，并回复自身体力。',
    },
    heavy: {
      id: 'leaf_storm',
      name: '飞叶风暴',
      type: 'grass',
      category: 'special',
      power: 122,
      desc: '卷起锐利叶刃风暴吞噬目标，爆发极致草系威力。',
    },
  },
  ice: {
    fast: {
      id: 'ice_beam',
      name: '冰冻光束',
      type: 'ice',
      category: 'special',
      power: 85,
      desc: '发射极寒冰霜光束，瞬间冰封对手防线。',
    },
    heavy: {
      id: 'blizzard',
      name: '暴风雪',
      type: 'ice',
      category: 'special',
      power: 118,
      critBonus: 0.05,
      desc: '召唤凛冽暴风雪横扫全场，冰系毁灭奥义。',
    },
  },
  fighting: {
    fast: {
      id: 'drain_punch',
      name: '吸取拳',
      type: 'fighting',
      category: 'physical',
      power: 80,
      drainPct: 0.25,
      desc: '凝聚斗志挥出重拳，同时吸收敌方气力回血。',
    },
    heavy: {
      id: 'close_combat',
      name: '近身战',
      type: 'fighting',
      category: 'physical',
      power: 120,
      critBonus: 0.06,
      desc: '贴身展开疾风骤雨般的舍身连打，威力绝伦。',
    },
  },
  poison: {
    fast: {
      id: 'sludge_bomb',
      name: '污泥炸弹',
      type: 'poison',
      category: 'special',
      power: 85,
      desc: '投掷剧毒污泥爆裂侵蚀目标护甲。',
    },
    heavy: {
      id: 'gunk_shot',
      name: '垃圾射击',
      type: 'poison',
      category: 'physical',
      power: 118,
      critBonus: 0.05,
      desc: '倾泻高浓度剧毒猛轰对手，爆发惊人伤害。',
    },
  },
  ground: {
    fast: {
      id: 'earth_power',
      name: '大地之力',
      type: 'ground',
      category: 'special',
      power: 85,
      desc: '引爆脚下地脉能量喷涌冲击目标。',
    },
    heavy: {
      id: 'earthquake',
      name: '地震',
      type: 'ground',
      category: 'physical',
      power: 112,
      critBonus: 0.05,
      desc: '引发剧烈地壳震荡，地面系最具代表性的王牌。',
    },
  },
  flying: {
    fast: {
      id: 'air_slash',
      name: '空气斩',
      type: 'flying',
      category: 'special',
      power: 80,
      critBonus: 0.08,
      desc: '斩出连绵锐利风刃切裂长空。',
    },
    heavy: {
      id: 'brave_bird',
      name: '勇鸟猛攻',
      type: 'flying',
      category: 'physical',
      power: 120,
      critBonus: 0.05,
      desc: '收拢双翼化作流光高速俯冲，重创敌方主力。',
    },
  },
  psychic: {
    fast: {
      id: 'psychic',
      name: '精神强念',
      type: 'psychic',
      category: 'special',
      power: 85,
      desc: '释放强大念力直接压碎对手精神防线。',
    },
    heavy: {
      id: 'future_sight',
      name: '预知未来',
      type: 'psychic',
      category: 'special',
      power: 118,
      critBonus: 0.06,
      desc: '汇聚超越时空的精神能量精准引爆。',
    },
  },
  bug: {
    fast: {
      id: 'leech_life',
      name: '吸血',
      type: 'bug',
      category: 'physical',
      power: 80,
      drainPct: 0.25,
      desc: '疾速突袭吸取对手体力，持续续航作战。',
    },
    heavy: {
      id: 'megahorn',
      name: '超级角击',
      type: 'bug',
      category: 'physical',
      power: 120,
      critBonus: 0.06,
      desc: '以坚不可摧的巨角全力冲撞，虫系最强爆发。',
    },
  },
  rock: {
    fast: {
      id: 'power_gem',
      name: '力量宝石',
      type: 'rock',
      category: 'special',
      power: 80,
      desc: '发射如宝石般璀璨的岩石光束稳定打击。',
    },
    heavy: {
      id: 'stone_edge',
      name: '尖石攻击',
      type: 'rock',
      category: 'physical',
      power: 105,
      critBonus: 0.18,
      desc: '突刺锋利岩柱贯穿对手，极易击中要害！',
    },
  },
  ghost: {
    fast: {
      id: 'shadow_ball',
      name: '暗影球',
      type: 'ghost',
      category: 'special',
      power: 85,
      desc: '投掷浓缩黑影能量球侵蚀对手灵体。',
    },
    heavy: {
      id: 'phantom_force',
      name: '潜灵奇袭',
      type: 'ghost',
      category: 'physical',
      power: 112,
      critBonus: 0.08,
      desc: '隐入异次元暗影后瞬间现身奇袭。',
    },
  },
  dragon: {
    fast: {
      id: 'dragon_claw',
      name: '龙爪',
      type: 'dragon',
      category: 'physical',
      power: 85,
      critBonus: 0.06,
      desc: '以锐利苍蓝龙爪迅猛撕裂对手。',
    },
    heavy: {
      id: 'draco_meteor',
      name: '流星群',
      type: 'dragon',
      category: 'special',
      power: 126,
      desc: '召唤天外流星群倾泻而下，龙系究极奥义。',
    },
  },
  dark: {
    fast: {
      id: 'dark_pulse',
      name: '恶之波动',
      type: 'dark',
      category: 'special',
      power: 85,
      desc: '从体内迸发充满恶意的黑暗冲击波。',
    },
    heavy: {
      id: 'crunch',
      name: '咬碎',
      type: 'dark',
      category: 'physical',
      power: 108,
      critBonus: 0.08,
      desc: '以锋利獠牙狠狠咬碎对手防御。',
    },
  },
  steel: {
    fast: {
      id: 'bullet_punch',
      name: '子弹拳',
      type: 'steel',
      category: 'physical',
      power: 72,
      priority: true,
      desc: '疾如子弹的钢铁连拳，先制压制对手。',
    },
    heavy: {
      id: 'meteor_mash',
      name: '彗星拳',
      type: 'steel',
      category: 'physical',
      power: 112,
      critBonus: 0.08,
      desc: '宛如彗星坠落般轰出沉重钢拳。',
    },
  },
  fairy: {
    fast: {
      id: 'draining_kiss',
      name: '吸取之吻',
      type: 'fairy',
      category: 'special',
      power: 75,
      drainPct: 0.3,
      desc: '轻吻目标汲取生命光辉，大幅回复自身体力。',
    },
    heavy: {
      id: 'moonblast',
      name: '月亮之力',
      type: 'fairy',
      category: 'special',
      power: 112,
      critBonus: 0.05,
      desc: '借取皓月光华轰击对手，妖精系主力大招。',
    },
  },
};

/** Universal Dark-type coverage move so no Pokémon is ever stuck at 0× immunity. */
export const COVERAGE_MOVE: MoveDef = {
  id: 'knock_off',
  name: '拍落',
  type: 'dark',
  category: 'physical',
  power: 68,
  desc: '泛用补盲招式，专破属性免疫防线。',
};

/** Last-resort immunity-ignoring move when all pool moves and coverage are blocked. */
export const STRUGGLE_MOVE: MoveDef = {
  id: 'struggle',
  name: '挣扎',
  type: 'normal',
  category: 'physical',
  power: 50,
  desc: '所有属性招式均被免疫时的无视免疫拼死一击。',
};

/**
 * Iconic species-specific Signature Moves mapped by National Pokédex speciesId.
 */
export const SIGNATURE_MOVES: Record<number, MoveDef> = {
  3: {
    id: 'sig_frenzy_plant',
    name: '疯狂植物',
    type: 'grass',
    category: 'special',
    power: 138,
    drainPct: 0.15,
    desc: '妙蛙花专属奥义：召唤参天巨藤破土狂袭并汲取生机。',
  },
  6: {
    id: 'sig_blast_burn',
    name: '爆炸烈焰',
    type: 'fire',
    category: 'special',
    power: 138,
    critBonus: 0.08,
    desc: '喷火龙专属奥义：引爆毁天灭地的灼热火海。',
  },
  9: {
    id: 'sig_hydro_cannon',
    name: '加农水炮',
    type: 'water',
    category: 'special',
    power: 138,
    critBonus: 0.06,
    desc: '水箭龟专属奥义：双肩重炮齐射超高压激流。',
  },
  25: {
    id: 'sig_volt_tackle',
    name: '伏特攻击',
    type: 'electric',
    category: 'physical',
    power: 126,
    priority: true,
    critBonus: 0.1,
    desc: '皮卡丘专属奥义：身披万钧雷霆高速冲锋撞击！',
  },
  94: {
    id: 'sig_gengar_shadow_force',
    name: '暗影潜袭',
    type: 'ghost',
    category: 'physical',
    power: 128,
    critBonus: 0.12,
    desc: '耿鬼专属奥义：化作诡谲影潮吞没对手要害。',
  },
  130: {
    id: 'sig_waterfall',
    name: '攀瀑',
    type: 'water',
    category: 'physical',
    power: 120,
    critBonus: 0.1,
    desc: '暴鲤龙专属奥义：如逆流飞瀑般狂暴碾压目标。',
  },
  149: {
    id: 'sig_extreme_speed',
    name: '神速',
    type: 'normal',
    category: 'physical',
    power: 112,
    priority: true,
    critBonus: 0.1,
    desc: '快龙专属奥义：超越音障的极速突袭，必定先制出招！',
  },
  150: {
    id: 'sig_psystrike',
    name: '精神击破',
    type: 'psychic',
    category: 'special',
    power: 142,
    critBonus: 0.12,
    desc: '超梦专属奥义：将极致念力具象化为毁灭冲击波。',
  },
  151: {
    id: 'sig_genesis_supernova',
    name: '起源超新星',
    type: 'psychic',
    category: 'special',
    power: 136,
    critBonus: 0.1,
    drainPct: 0.15,
    desc: '梦幻专属奥义：汇聚万千基因之力引爆星辰光辉。',
  },
  249: {
    id: 'sig_aeroblast',
    name: '气旋攻击',
    type: 'flying',
    category: 'special',
    power: 132,
    critBonus: 0.22,
    desc: '洛奇亚专属奥义：发射真空高压气旋，极高几率命中要害！',
  },
  250: {
    id: 'sig_sacred_fire',
    name: '神圣之火',
    type: 'fire',
    category: 'physical',
    power: 132,
    critBonus: 0.1,
    drainPct: 0.15,
    desc: '凤王专属奥义：释放七彩圣火净灭敌手并焕发生机。',
  },
  254: {
    id: 'sig_leaf_blade',
    name: '叶刃',
    type: 'grass',
    category: 'physical',
    power: 118,
    critBonus: 0.2,
    desc: '蜥蜴王专属奥义：双臂化作翠绿利刃疾风斩击。',
  },
  257: {
    id: 'sig_blaze_kick',
    name: '火焰踢',
    type: 'fire',
    category: 'physical',
    power: 120,
    critBonus: 0.18,
    desc: '火焰鸡专属奥义：缠绕烈焰的凌空回旋踢，暴击率拔群。',
  },
  380: {
    id: 'sig_mist_ball',
    name: '薄雾球',
    type: 'psychic',
    category: 'special',
    power: 105,
    critBonus: 0.08,
    desc: '拉帝亚斯专属奥义：释放包裹光雾的羽毛光弹削弱对手。',
  },
  381: {
    id: 'sig_luster_purge',
    name: '洁净光芒',
    type: 'psychic',
    category: 'special',
    power: 105,
    critBonus: 0.08,
    desc: '拉帝欧斯专属奥义：绽放耀眼纯净光辉贯穿敌方防线。',
  },
  382: {
    id: 'sig_origin_pulse',
    name: '根源波动',
    type: 'water',
    category: 'special',
    power: 142,
    critBonus: 0.08,
    desc: '盖欧卡专属奥义：唤起原始海洋的蔚蓝光柱席卷全场。',
  },
  383: {
    id: 'sig_precipice_blades',
    name: '断崖之剑',
    type: 'ground',
    category: 'physical',
    power: 142,
    critBonus: 0.1,
    desc: '固拉多专属奥义：撕裂大地召唤赤红巨岩利刃刺穿苍穹。',
  },
  384: {
    id: 'sig_dragon_ascent',
    name: '画龙点睛',
    type: 'flying',
    category: 'physical',
    power: 148,
    priority: true,
    critBonus: 0.12,
    desc: '烈空坐专属奥义：冲破大气层化作苍穹陨龙俯冲一击！',
  },
  386: {
    id: 'sig_psycho_boost',
    name: '精神突进',
    type: 'psychic',
    category: 'special',
    power: 130,
    critBonus: 0.1,
    desc: '代欧奇希斯专属奥义：倾尽宇宙生命体全部念力爆发突袭！',
  },
  445: {
    id: 'sig_dragon_rush',
    name: '龙神俯冲',
    type: 'dragon',
    category: 'physical',
    power: 132,
    critBonus: 0.1,
    desc: '烈咬陆鲨专属奥义：挟带骇人威压如龙神降世般俯冲碾压。',
  },
  448: {
    id: 'sig_aura_sphere',
    name: '波导弹',
    type: 'fighting',
    category: 'special',
    power: 124,
    priority: true,
    critBonus: 0.12,
    desc: '路卡利欧专属奥义：凝聚纯净波导能量精准必中轰击！',
  },
  483: {
    id: 'sig_roar_of_time',
    name: '时光咆哮',
    type: 'dragon',
    category: 'special',
    power: 146,
    critBonus: 0.1,
    desc: '帝牙卢卡专属奥义：扭曲时间洪流释放震撼时空的龙吟。',
  },
  484: {
    id: 'sig_spacial_rend',
    name: '亚空裂斩',
    type: 'dragon',
    category: 'special',
    power: 134,
    critBonus: 0.22,
    desc: '帕路奇亚专属奥义：将对手连同周围空间一并斩裂！',
  },
  487: {
    id: 'sig_giratina_shadow_force',
    name: '暗影潜袭',
    type: 'ghost',
    category: 'physical',
    power: 138,
    critBonus: 0.12,
    desc: '骑拉帝纳专属奥义：穿越反转世界骤然袭杀。',
  },
  491: {
    id: 'sig_dark_void',
    name: '暗黑洞',
    type: 'dark',
    category: 'special',
    power: 110,
    critBonus: 0.1,
    desc: '达克莱伊专属奥义：将对手拖入无尽噩梦的漆黑深渊！',
  },
  493: {
    id: 'sig_judgment',
    name: '制裁光砾',
    type: 'normal',
    category: 'special',
    power: 150,
    critBonus: 0.12,
    desc: '阿尔宙斯专属奥义：降下创世圣光弹幕，裁决一切存在。',
  },
  494: {
    id: 'sig_v_create',
    name: 'V热焰',
    type: 'fire',
    category: 'physical',
    power: 135,
    critBonus: 0.1,
    desc: '比克提尼专属奥义：燃烧象征胜利的V字炽热爆炎全力撞击！',
  },
  643: {
    id: 'sig_blue_flare',
    name: '青焰',
    type: 'fire',
    category: 'special',
    power: 142,
    critBonus: 0.1,
    desc: '莱希拉姆专属奥义：以炽烈瑰丽的青色真焰焚烧天地。',
  },
  644: {
    id: 'sig_bolt_strike',
    name: '雷击',
    type: 'electric',
    category: 'physical',
    power: 142,
    critBonus: 0.1,
    desc: '捷克罗姆专属奥义：包裹庞大理想雷能猛烈撞击敌手。',
  },
  646: {
    id: 'sig_glaciate',
    name: '冰封世界',
    type: 'ice',
    category: 'special',
    power: 138,
    critBonus: 0.1,
    desc: '酋雷姆专属奥义：释放绝对零度寒潮冻结整片天地。',
  },
  649: {
    id: 'sig_techno_blast',
    name: '高科技光炮',
    type: 'steel',
    category: 'special',
    power: 120,
    critBonus: 0.08,
    desc: '盖诺赛克特专属奥义：背部重炮发射凝聚古代科技的光束炮。',
  },
  658: {
    id: 'sig_water_shuriken',
    name: '飞水手里剑',
    type: 'water',
    category: 'physical',
    power: 120,
    priority: true,
    critBonus: 0.16,
    desc: '甲贺忍蛙专属奥义：高速连掷凝水手里剑，先制破敌！',
  },
  716: {
    id: 'sig_geomancy',
    name: '大地掌控',
    type: 'fairy',
    category: 'special',
    power: 138,
    drainPct: 0.2,
    desc: '哲尔尼亚斯专属奥义：绽放七彩生命光华重创对手并回复体力。',
  },
  717: {
    id: 'sig_oblivion_wing',
    name: '死亡之翼',
    type: 'flying',
    category: 'special',
    power: 134,
    drainPct: 0.35,
    desc: '伊裴尔塔尔专属奥义：张开毁灭之翼汲取海量生命力！',
  },
  718: {
    id: 'sig_thousand_arrows',
    name: '千箭齐发',
    type: 'ground',
    category: 'physical',
    power: 138,
    critBonus: 0.1,
    desc: '基格尔德专属奥义：碧绿秩序箭雨倾泻，连飞行目标亦可击落。',
  },
  719: {
    id: 'sig_diamond_storm',
    name: '钻石风暴',
    type: 'rock',
    category: 'physical',
    power: 138,
    critBonus: 0.14,
    desc: '蒂安希专属奥义：卷起无数璀璨金刚石风暴横扫敌阵！',
  },
  720: {
    id: 'sig_hyperspace_hole',
    name: '异次元洞',
    type: 'psychic',
    category: 'special',
    power: 115,
    critBonus: 0.1,
    desc: '胡帕专属奥义：开启金色圆环从异次元瞬间发动奇袭！',
  },
  721: {
    id: 'sig_steam_eruption',
    name: '蒸汽爆炸',
    type: 'water',
    category: 'special',
    power: 120,
    critBonus: 0.1,
    desc: '波尔凯尼恩专属奥义：喷射超高温滚烫蒸汽吞没一切！',
  },
};

/** Lookup table of all moves indexed by MoveDef.id */
export const ALL_MOVES: Record<string, MoveDef> = (() => {
  const map: Record<string, MoveDef> = {
    [COVERAGE_MOVE.id]: COVERAGE_MOVE,
    [STRUGGLE_MOVE.id]: STRUGGLE_MOVE,
  };
  for (const pair of Object.values(TYPE_MOVES)) {
    map[pair.fast.id] = pair.fast;
    map[pair.heavy.id] = pair.heavy;
  }
  for (const sig of Object.values(SIGNATURE_MOVES)) {
    map[sig.id] = sig;
  }
  return map;
})();

/**
 * Returns 2~4 unlocked moves for a Pokémon based on its speciesId, types, and level.
 * Guarantees at least 2 moves at Lv.1 and up to 4 moves as heavier & signature moves unlock.
 */
export function getPokemonMovePool(
  speciesId: number,
  types: PokemonType[],
  level: number
): MoveDef[] {
  const safeTypes: PokemonType[] = types.length > 0 ? types : ['normal'];
  const primary = safeTypes[0];
  const secondary = safeTypes.length > 1 && safeTypes[1] !== primary ? safeTypes[1] : null;
  const rawSigMove = SIGNATURE_MOVES[speciesId];
  const sigMove =
    speciesId === 493 && rawSigMove && types[0]
      ? { ...rawSigMove, type: types[0] }
      : rawSigMove;

  const pool: MoveDef[] = [];
  const pushUnique = (move: MoveDef | undefined) => {
    if (!move) return;
    if (pool.some((m) => m.id === move.id)) return;
    if (pool.length < 4) pool.push(move);
  };

  // Slot 1: Primary reliable STAB move (Lv.1+)
  pushUnique(TYPE_MOVES[primary].fast);

  // Slot 2: Secondary STAB move (dual-type) or universal coverage (mono-type)
  if (secondary) {
    pushUnique(TYPE_MOVES[secondary].fast);
  } else {
    pushUnique(primary === 'dark' ? TYPE_MOVES.normal.fast : COVERAGE_MOVE);
  }

  // Slot 3: Heavy primary nuke (unlocks at Lv.16+)
  if (level >= 16) {
    pushUnique(TYPE_MOVES[primary].heavy);
  }

  // Slot 4: Bespoke iconic signature move (unlocks at Lv.20+) or heavy secondary nuke (Lv.28+)
  if (sigMove && level >= 20) {
    pushUnique(sigMove);
  } else if (secondary && level >= 28) {
    pushUnique(TYPE_MOVES[secondary].heavy);
  }

  return pool;
}

/**
 * Returns true if the defender's ability or primal form completely blocks the move's type.
 */
export function isMoveBlockedByDefender(
  moveType: PokemonType,
  options?: { defenderAbilityId?: AbilityId; defenderMegaId?: string | null; weather?: WeatherType }
): boolean {
  if (!options) return false;
  if (options.defenderAbilityId === 'levitate' && moveType === 'ground') return true;
  if (options.defenderAbilityId === 'water_absorb' && moveType === 'water') return true;
  if (options.defenderAbilityId === 'flash_fire' && moveType === 'fire') return true;
  if (options.defenderAbilityId === 'volt_absorb' && moveType === 'electric') return true;
  if (options.defenderMegaId === 'primal_groudon' && moveType === 'water') return true;
  if (options.defenderMegaId === 'primal_kyogre' && moveType === 'fire') return true;
  return false;
}

/**
 * Picks the highest-expected-value move from the attacker's unlocked pool against the defender.
 * Automatically avoids ability/primal-blocked moves and falls back to coverage or Struggle.
 */
export function pickBestMoveForTarget(
  speciesId: number,
  attackerTypes: PokemonType[],
  level: number,
  defenderTypes: PokemonType[],
  stats?: { attack?: number; spAttack?: number; defense?: number; spDefense?: number },
  options?: { defenderAbilityId?: AbilityId; defenderMegaId?: string | null; weather?: WeatherType }
): { move: MoveDef; effectiveness: number; stab: number; ignoreImmunity?: boolean } {
  const pool = getPokemonMovePool(speciesId, attackerTypes, level);

  const evaluate = (move: MoveDef) => {
    const blocked = isMoveBlockedByDefender(move.type, options);
    const effectiveness = blocked ? 0 : typeEffectiveness(move.type, defenderTypes);
    const stab = attackerTypes.includes(move.type) ? 1.5 : 1.0;
    const critWeight = 1 + (move.critBonus ?? 0) * 0.5;
    const priorityWeight = move.priority ? 1.04 : 1.0;
    const drainWeight = 1 + (move.drainPct ?? 0) * 0.15;
    let statRatio = 1.0;
    if (stats && stats.attack !== undefined && stats.defense !== undefined) {
      const offStat =
        move.category === 'special' ? (stats.spAttack ?? stats.attack) : stats.attack;
      const defStat =
        move.category === 'special' ? (stats.spDefense ?? stats.defense) : stats.defense;
      statRatio = offStat / Math.max(1, defStat);
    }
    const score =
      move.power * statRatio * effectiveness * stab * critWeight * priorityWeight * drainWeight;
    return { move, effectiveness, stab, score };
  };

  let best = evaluate(pool[0] ?? COVERAGE_MOVE);
  for (let i = 1; i < pool.length; i++) {
    const candidate = evaluate(pool[i]);
    if (candidate.score > best.score) {
      best = candidate;
    }
  }

  // If every unlocked move is 0× type-immune or blocked by defender ability/primal weather, try Knock Off coverage then Struggle
  if (best.score <= 0) {
    const fallback = evaluate(COVERAGE_MOVE);
    if (fallback.effectiveness > 0 && !isMoveBlockedByDefender(COVERAGE_MOVE.type, options)) {
      return {
        move: fallback.move,
        effectiveness: fallback.effectiveness,
        stab: fallback.stab,
      };
    }
    return {
      move: STRUGGLE_MOVE,
      effectiveness: 1,
      stab: 1,
      ignoreImmunity: true,
    };
  }

  return {
    move: best.move,
    effectiveness: best.effectiveness,
    stab: best.stab,
  };
}
