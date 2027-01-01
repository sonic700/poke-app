export type MoonPhaseId = 'new_moon' | 'waxing' | 'full_moon' | 'waning';

export interface MoonState {
  isNight: boolean;
  phase: MoonPhaseId;
  phaseName: string;
  icon: string;
  shinyMult: number;
  duskBallBoost: boolean;
  minutesToNext: number;
  bonusText: string;
}

const WINDOW_MS = 30 * 60_000;

const PHASE_DEFS: ReadonlyArray<{ phase: MoonPhaseId; phaseName: string; icon: string }> = [
  { phase: 'new_moon', phaseName: '新月', icon: '🌑' },
  { phase: 'waxing', phaseName: '上弦月', icon: '🌓' },
  { phase: 'full_moon', phaseName: '满月', icon: '🌕' },
  { phase: 'waning', phaseName: '下弦月', icon: '🌗' },
];

export function getMoonPhaseState(now = Date.now()): MoonState {
  const slot = Math.floor(now / WINDOW_MS);
  const isNight = ((slot % 2) + 2) % 2 === 1;
  const phaseIdx = ((slot % 4) + 4) % 4;
  const def = PHASE_DEFS[phaseIdx];
  const shinyMult = def.phase === 'full_moon' ? 1.5 : 1.0;
  const duskBallBoost = isNight;
  const elapsedInWindow = ((now % WINDOW_MS) + WINDOW_MS) % WINDOW_MS;
  const minutesToNext = Math.max(1, Math.ceil((WINDOW_MS - elapsedInWindow) / 60_000));

  const bonusParts: string[] = [];
  if (shinyMult > 1) bonusParts.push('闪光概率 1.5×');
  if (duskBallBoost) bonusParts.push('夜间捕获率 +10%');
  const bonusText =
    bonusParts.length > 0
      ? `${def.phaseName} · ${isNight ? '夜晚' : '白昼'}（${bonusParts.join(' · ')}）`
      : `${def.phaseName} · ${isNight ? '夜晚' : '白昼'}（常规概率）`;

  return {
    isNight,
    phase: def.phase,
    phaseName: def.phaseName,
    icon: isNight ? def.icon : '☀️',
    shinyMult,
    duskBallBoost,
    minutesToNext,
    bonusText,
  };
}
