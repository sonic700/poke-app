import type { PokemonType } from '../types/game';

export const TYPE_META: Record<
  PokemonType,
  { name: string; color: string; bg: string; moveName: string }
> = {
  normal: { name: '一般', color: '#cbd5e1', bg: 'rgba(148,163,184,0.22)', moveName: '终极冲击' },
  fire: { name: '火', color: '#fb923c', bg: 'rgba(249,115,22,0.24)', moveName: '喷射火焰' },
  water: { name: '水', color: '#60a5fa', bg: 'rgba(59,130,246,0.24)', moveName: '冲浪水炮' },
  electric: { name: '电', color: '#facc15', bg: 'rgba(234,179,8,0.24)', moveName: '十万伏特' },
  grass: { name: '草', color: '#4ade80', bg: 'rgba(34,197,94,0.24)', moveName: '飞叶风暴' },
  ice: { name: '冰', color: '#67e8f9', bg: 'rgba(6,182,212,0.24)', moveName: '冰冻光束' },
  fighting: { name: '格斗', color: '#f87171', bg: 'rgba(239,68,68,0.24)', moveName: '近身战' },
  poison: { name: '毒', color: '#c084fc', bg: 'rgba(168,85,247,0.24)', moveName: '污泥炸弹' },
  ground: { name: '地面', color: '#eab308', bg: 'rgba(202,138,4,0.24)', moveName: '地震' },
  flying: { name: '飞行', color: '#93c5fd', bg: 'rgba(96,165,250,0.24)', moveName: '勇鸟猛攻' },
  psychic: { name: '超能', color: '#f472b6', bg: 'rgba(236,72,153,0.24)', moveName: '精神强念' },
  bug: { name: '虫', color: '#a3e635', bg: 'rgba(132,204,22,0.24)', moveName: '虫鸣' },
  rock: { name: '岩石', color: '#d6b47e', bg: 'rgba(180,140,80,0.24)', moveName: '尖石攻击' },
  ghost: { name: '幽灵', color: '#a78bfa', bg: 'rgba(139,92,246,0.24)', moveName: '暗影球' },
  dragon: { name: '龙', color: '#818cf8', bg: 'rgba(99,102,241,0.24)', moveName: '流星群' },
  dark: { name: '恶', color: '#94a3b8', bg: 'rgba(71,85,105,0.34)', moveName: '恶之波动' },
  steel: { name: '钢', color: '#bae6fd', bg: 'rgba(125,211,252,0.22)', moveName: '加农光炮' },
  fairy: { name: '妖精', color: '#f9a8d4', bg: 'rgba(244,114,182,0.24)', moveName: '月亮之力' },
};

/** Authentic Gen 6+ 18-Type Effectiveness Chart (only non-1.0 entries listed) */
const CHART: Record<PokemonType, Partial<Record<PokemonType, number>>> = {
  normal: { rock: 0.5, ghost: 0, steel: 0.5 },
  fire: { fire: 0.5, water: 0.5, grass: 2, ice: 2, bug: 2, rock: 0.5, dragon: 0.5, steel: 2 },
  water: { fire: 2, water: 0.5, grass: 0.5, ground: 2, rock: 2, dragon: 0.5 },
  electric: { water: 2, electric: 0.5, grass: 0.5, ground: 0, flying: 2, dragon: 0.5 },
  grass: { fire: 0.5, water: 2, grass: 0.5, poison: 0.5, ground: 2, flying: 0.5, bug: 0.5, rock: 2, dragon: 0.5, steel: 0.5 },
  ice: { fire: 0.5, water: 0.5, grass: 2, ice: 0.5, ground: 2, flying: 2, dragon: 2, steel: 0.5 },
  fighting: { normal: 2, ice: 2, poison: 0.5, flying: 0.5, psychic: 0.5, bug: 0.5, rock: 2, ghost: 0, dark: 2, steel: 2, fairy: 0.5 },
  poison: { grass: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, steel: 0, fairy: 2 },
  ground: { fire: 2, electric: 2, grass: 0.5, poison: 2, flying: 0, bug: 0.5, rock: 2, steel: 2 },
  flying: { electric: 0.5, grass: 2, fighting: 2, bug: 2, rock: 0.5, steel: 0.5 },
  psychic: { fighting: 2, poison: 2, psychic: 0.5, dark: 0, steel: 0.5 },
  bug: { fire: 0.5, grass: 2, fighting: 0.5, poison: 0.5, flying: 0.5, psychic: 2, ghost: 0.5, dark: 2, steel: 0.5, fairy: 0.5 },
  rock: { fire: 2, ice: 2, fighting: 0.5, ground: 0.5, flying: 2, bug: 2, steel: 0.5 },
  ghost: { normal: 0, psychic: 2, ghost: 2, dark: 0.5 },
  dragon: { dragon: 2, steel: 0.5, fairy: 0 },
  dark: { fighting: 0.5, psychic: 2, ghost: 2, dark: 0.5, fairy: 0.5 },
  steel: { fire: 0.5, water: 0.5, electric: 0.5, ice: 2, rock: 2, steel: 0.5, fairy: 2 },
  fairy: { fire: 0.5, fighting: 2, poison: 0.5, dragon: 2, dark: 2, steel: 0.5 },
};

export function typeEffectiveness(attackType: PokemonType, defenderTypes: PokemonType[]): number {
  let mult = 1;
  const row = CHART[attackType];
  for (const defType of defenderTypes) {
    mult *= row[defType] ?? 1;
  }
  return mult;
}

export function bestAttackType(
  attackerTypes: PokemonType[],
  defenderTypes: PokemonType[]
): { type: PokemonType; mult: number; moveName: string } {
  let best = attackerTypes[0] ?? 'normal';
  let bestMult = typeEffectiveness(best, defenderTypes);
  for (const t of attackerTypes) {
    const m = typeEffectiveness(t, defenderTypes);
    if (m > bestMult) {
      bestMult = m;
      best = t;
    }
  }
  // If all STAB types are 0x immune (e.g. Normal vs Ghost or Ground vs Flying), fall back to a neutral coverage move!
  if (bestMult === 0) {
    return { type: 'dark', mult: 0.75, moveName: '拍落' };
  }
  return { type: best, mult: bestMult, moveName: TYPE_META[best].moveName };
}
