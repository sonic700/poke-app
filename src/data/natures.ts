import type { NatureId } from '../types/game';

export interface NatureDef {
  id: NatureId;
  name: string;
  /** Stat index boosted by 10%: 1=物攻, 2=物防, 3=特攻, 4=特防, 5=速度 (null for neutral) */
  up: number | null;
  /** Stat index lowered by 10%: 1=物攻, 2=物防, 3=特攻, 4=特防, 5=速度 (null for neutral) */
  down: number | null;
  summary: string;
}

export const NATURES: Record<NatureId, NatureDef> = {
  // Neutral (5)
  hardy: { id: 'hardy', name: '勤奋', up: null, down: null, summary: '无修正' },
  docile: { id: 'docile', name: '坦率', up: null, down: null, summary: '无修正' },
  serious: { id: 'serious', name: '认真', up: null, down: null, summary: '无修正' },
  bashful: { id: 'bashful', name: '害羞', up: null, down: null, summary: '无修正' },
  quirky: { id: 'quirky', name: '浮躁', up: null, down: null, summary: '无修正' },

  // +物攻 (1)
  lonely: { id: 'lonely', name: '怕寂寞', up: 1, down: 2, summary: '+物攻 / -物防' },
  brave: { id: 'brave', name: '勇敢', up: 1, down: 5, summary: '+物攻 / -速度' },
  adamant: { id: 'adamant', name: '固执', up: 1, down: 3, summary: '+物攻 / -特攻' },
  naughty: { id: 'naughty', name: '顽皮', up: 1, down: 4, summary: '+物攻 / -特防' },

  // +物防 (2)
  bold: { id: 'bold', name: '大胆', up: 2, down: 1, summary: '+物防 / -物攻' },
  relaxed: { id: 'relaxed', name: '悠闲', up: 2, down: 5, summary: '+物防 / -速度' },
  impish: { id: 'impish', name: '淘气', up: 2, down: 3, summary: '+物防 / -特攻' },
  lax: { id: 'lax', name: '乐天', up: 2, down: 4, summary: '+物防 / -特防' },

  // +速度 (5)
  timid: { id: 'timid', name: '胆小', up: 5, down: 1, summary: '+速度 / -物攻' },
  hasty: { id: 'hasty', name: '急躁', up: 5, down: 2, summary: '+速度 / -物防' },
  jolly: { id: 'jolly', name: '爽朗', up: 5, down: 3, summary: '+速度 / -特攻' },
  naive: { id: 'naive', name: '天真', up: 5, down: 4, summary: '+速度 / -特防' },

  // +特攻 (3)
  modest: { id: 'modest', name: '内敛', up: 3, down: 1, summary: '+特攻 / -物攻' },
  mild: { id: 'mild', name: '慢吞吞', up: 3, down: 2, summary: '+特攻 / -物防' },
  quiet: { id: 'quiet', name: '冷静', up: 3, down: 5, summary: '+特攻 / -速度' },
  rash: { id: 'rash', name: '马虎', up: 3, down: 4, summary: '+特攻 / -特防' },

  // +特防 (4)
  calm: { id: 'calm', name: '温和', up: 4, down: 1, summary: '+特防 / -物攻' },
  gentle: { id: 'gentle', name: '温顺', up: 4, down: 2, summary: '+特防 / -物防' },
  sassy: { id: 'sassy', name: '自大', up: 4, down: 5, summary: '+特防 / -速度' },
  careful: { id: 'careful', name: '慎重', up: 4, down: 3, summary: '+特防 / -特攻' },
};

export const NATURE_ORDER: NatureId[] = [
  'hardy',
  'docile',
  'serious',
  'bashful',
  'quirky',
  'lonely',
  'brave',
  'adamant',
  'naughty',
  'bold',
  'relaxed',
  'impish',
  'lax',
  'timid',
  'hasty',
  'jolly',
  'naive',
  'modest',
  'mild',
  'quiet',
  'rash',
  'calm',
  'gentle',
  'sassy',
  'careful',
];

export function getNatureMultiplier(nature: NatureId | undefined, statIdx: number): number {
  if (!nature) return 1.0;
  const def = NATURES[nature];
  if (!def || def.up === null || def.down === null || def.up === def.down) return 1.0;
  if (def.up === statIdx) return 1.1;
  if (def.down === statIdx) return 0.9;
  return 1.0;
}
