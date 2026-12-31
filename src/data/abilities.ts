import { SPECIAL_FORMS } from './specialForms';
import type { PokemonType, StatusCondition } from '../types/game';

export type AbilityId =
  | 'intimidate'
  | 'levitate'
  | 'water_absorb'
  | 'flash_fire'
  | 'volt_absorb'
  | 'thick_fat'
  | 'huge_power'
  | 'adaptability'
  | 'technician'
  | 'guts'
  | 'marvel_scale'
  | 'sturdy'
  | 'chlorophyll'
  | 'swift_swim'
  | 'sand_rush'
  | 'desolate_land'
  | 'primordial_sea'
  | 'delta_stream';

export interface AbilityDef {
  id: AbilityId;
  name: string;
  desc: string;
}

export const ABILITIES: Record<AbilityId, AbilityDef> = {
  intimidate: { id: 'intimidate', name: '威吓', desc: '受到的物理招式伤害 -15%' },
  levitate: { id: 'levitate', name: '飘浮', desc: '免疫地面属性招式' },
  water_absorb: { id: 'water_absorb', name: '储水', desc: '免疫水属性招式' },
  flash_fire: { id: 'flash_fire', name: '引火', desc: '免疫火属性招式' },
  volt_absorb: { id: 'volt_absorb', name: '蓄电', desc: '免疫电属性招式' },
  thick_fat: { id: 'thick_fat', name: '厚脂肪', desc: '受到的火/冰招式伤害减半' },
  huge_power: { id: 'huge_power', name: '大力士', desc: '物理招式伤害 +35%' },
  adaptability: { id: 'adaptability', name: '适应力', desc: '本系加成从 1.5× 提升至 2.0×' },
  technician: { id: 'technician', name: '技术高手', desc: '威力 ≤85 的招式伤害 +25%' },
  guts: { id: 'guts', name: '毅力', desc: '异常状态下无视灼伤且物攻 +30%' },
  marvel_scale: { id: 'marvel_scale', name: '神奇鳞片', desc: '异常状态下防御/特防 +25%' },
  sturdy: { id: 'sturdy', name: '结实', desc: '坚固护甲，提升耐久表现' },
  chlorophyll: { id: 'chlorophyll', name: '叶绿素', desc: '草系自然亲和特性' },
  swift_swim: { id: 'swift_swim', name: '悠游自如', desc: '水系疾速亲和特性' },
  sand_rush: { id: 'sand_rush', name: '拨沙', desc: '砂砾岩石亲和特性' },
  desolate_land: { id: 'desolate_land', name: '终结之地', desc: '蒸发所有水属性招式' },
  primordial_sea: { id: 'primordial_sea', name: '始源之海', desc: '熄灭所有火属性招式' },
  delta_stream: { id: 'delta_stream', name: '德尔塔气流', desc: '飞行系弱点招式伤害减半' },
};

const MEGA_ABILITY_MAP: Record<string, AbilityId> = {
  primal_groudon: 'desolate_land',
  primal_kyogre: 'primordial_sea',
  mega_rayquaza: 'delta_stream',
  mega_mawile: 'huge_power',
  mega_medicham: 'huge_power',
  mega_venusaur: 'thick_fat',
  mega_gengar: 'levitate',
  mega_lucario: 'adaptability',
  mega_beedrill: 'adaptability',
  mega_salamence: 'intimidate',
  mega_gyarados: 'intimidate',
  mega_scizor: 'technician',
};

const SPECIES_ABILITY_MAP: Record<number, AbilityId> = {
  // levitate
  94: 'levitate',
  380: 'levitate',
  381: 'levitate',
  330: 'levitate',
  437: 'levitate',
  479: 'levitate',
  635: 'levitate',
  // intimidate
  130: 'intimidate',
  373: 'intimidate',
  59: 'intimidate',
  405: 'intimidate',
  398: 'intimidate',
  553: 'intimidate',
  303: 'intimidate',
  // huge_power
  184: 'huge_power',
  308: 'huge_power',
  660: 'huge_power',
  // thick_fat
  143: 'thick_fat',
  3: 'thick_fat',
  473: 'thick_fat',
  365: 'thick_fat',
  297: 'thick_fat',
  // water_absorb
  134: 'water_absorb',
  131: 'water_absorb',
  195: 'water_absorb',
  593: 'water_absorb',
  // flash_fire
  38: 'flash_fire',
  229: 'flash_fire',
  485: 'flash_fire',
  609: 'flash_fire',
  136: 'flash_fire',
  // volt_absorb
  135: 'volt_absorb',
  171: 'volt_absorb',
  642: 'volt_absorb',
  // technician
  212: 'technician',
  286: 'technician',
  407: 'technician',
  // adaptability
  448: 'adaptability',
  15: 'adaptability',
  474: 'adaptability',
  133: 'adaptability',
  // guts
  68: 'guts',
  214: 'guts',
  534: 'guts',
  // marvel_scale
  350: 'marvel_scale',
  149: 'marvel_scale',
  // sturdy
  76: 'sturdy',
  208: 'sturdy',
  306: 'sturdy',
  227: 'sturdy',
  462: 'sturdy',
};

export function getPokemonAbility(
  speciesId: number,
  types: PokemonType[],
  megaId?: string | null,
  formId?: string | null
): AbilityDef {
  if (megaId && MEGA_ABILITY_MAP[megaId]) {
    return ABILITIES[MEGA_ABILITY_MAP[megaId]];
  }
  const formOverride = formId ? SPECIAL_FORMS[formId]?.abilityOverride : undefined;
  if (formOverride) {
    return ABILITIES[formOverride];
  }
  const sig = SPECIES_ABILITY_MAP[speciesId];
  if (sig) return ABILITIES[sig];

  if (types.includes('grass')) return ABILITIES.chlorophyll;
  if (types.includes('water')) return ABILITIES.swift_swim;
  if (types.includes('ground') || types.includes('rock') || types.includes('steel')) {
    return ABILITIES.sand_rush;
  }
  if (types.includes('ghost') || types.includes('psychic')) return ABILITIES.levitate;
  if (types.includes('fire')) return ABILITIES.flash_fire;
  if (types.includes('electric')) return ABILITIES.volt_absorb;
  if (types.includes('dragon') || types.includes('dark') || types.includes('fighting')) {
    return ABILITIES.intimidate;
  }
  return ABILITIES.adaptability;
}

export const STATUS_META: Record<
  StatusCondition,
  { name: string; icon: string; color: string; desc: string }
> = {
  burn: {
    name: '灼伤',
    icon: '🔥',
    color: '#fb923c',
    desc: '物理伤害 -25%，每回合损失 1/16 最大 HP',
  },
  paralyze: {
    name: '麻痹',
    icon: '⚡',
    color: '#facc15',
    desc: '18% 概率本回合无法动弹',
  },
  poison: {
    name: '中毒',
    icon: '☠️',
    color: '#c084fc',
    desc: '每回合损失 1/12 最大 HP',
  },
  freeze: {
    name: '冰冻',
    icon: '🧊',
    color: '#67e8f9',
    desc: '跳过下一次攻击并解除冰冻',
  },
  sleep: {
    name: '睡眠',
    icon: '💤',
    color: '#93c5fd',
    desc: '跳过下一次攻击并苏醒',
  },
};
