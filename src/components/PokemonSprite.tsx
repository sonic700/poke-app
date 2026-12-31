import { BALLS } from '../data/items';
import { MEGA_FORMS, SPRITE_SHEETS } from '../data/pokedex';
import { SPECIAL_FORMS } from '../data/specialForms';
import type { BallId } from '../types/game';

interface PokemonSpriteProps {
  speciesId: number;
  megaId?: string | null;
  formId?: string | null;
  shiny?: boolean;
  size?: number;
  flip?: boolean;
  silhouette?: boolean;
  className?: string;
}

export function PokemonSprite({
  speciesId,
  megaId,
  formId,
  shiny = false,
  size = 64,
  flip = false,
  silhouette = false,
  className = '',
}: PokemonSpriteProps) {
  let sheetUrl = './sprites/kanto_normal.png';
  let col = 0;
  let row = 0;
  let cols = 16;
  let rows = 10;

  let isFallbackMega = false;
  let fallbackBadge: { text: string; className: string } | null = null;
  let fallbackGlow: string | null = null;
  let megaAura: string | null = null;

  const megaDef = megaId ? MEGA_FORMS[megaId] : undefined;
  const specialForm = !megaDef && formId ? SPECIAL_FORMS[formId] : undefined;

  if (megaDef && megaDef.spriteIndex >= 0 && megaDef.spriteIndex < SPRITE_SHEETS.mega.count) {
    sheetUrl = shiny ? './sprites/mega_shiny.png' : './sprites/mega_normal.png';
    cols = SPRITE_SHEETS.mega.cols;
    rows = SPRITE_SHEETS.mega.rows;
    col = megaDef.spriteIndex % cols;
    row = Math.floor(megaDef.spriteIndex / cols);
    if (megaDef.id === 'primal_groudon') {
      megaAura =
        'drop-shadow(0 0 6px rgba(249,115,22,0.82)) drop-shadow(0 0 11px rgba(220,38,38,0.55))';
    } else if (megaDef.id === 'primal_kyogre') {
      megaAura =
        'drop-shadow(0 0 6px rgba(56,189,248,0.82)) drop-shadow(0 0 11px rgba(37,99,235,0.55))';
    } else {
      megaAura =
        'drop-shadow(0 0 5px rgba(192,132,252,0.72)) drop-shadow(0 0 9px rgba(56,189,248,0.45))';
    }
  } else if (
    !megaDef &&
    specialForm &&
    typeof specialForm.spriteIndex === 'number' &&
    specialForm.spriteIndex >= 0 &&
    specialForm.spriteIndex < SPRITE_SHEETS.forms.count
  ) {
    sheetUrl = shiny ? './sprites/forms_shiny.png' : './sprites/forms_normal.png';
    cols = SPRITE_SHEETS.forms.cols;
    rows = SPRITE_SHEETS.forms.rows;
    col = specialForm.spriteIndex % cols;
    row = Math.floor(specialForm.spriteIndex / cols);
  } else {
    if (megaDef && megaDef.spriteIndex < 0) {
      isFallbackMega = true;
      if (megaDef.id === 'primal_groudon') {
        fallbackGlow =
          'drop-shadow(0 0 8px rgba(249,115,22,0.95)) drop-shadow(0 0 14px rgba(220,38,38,0.75))';
        fallbackBadge = {
          text: 'Ω',
          className: 'bg-gradient-to-br from-red-600 to-amber-500 text-amber-50 border-amber-200/80',
        };
      } else if (megaDef.id === 'primal_kyogre') {
        fallbackGlow =
          'drop-shadow(0 0 8px rgba(56,189,248,0.95)) drop-shadow(0 0 14px rgba(37,99,235,0.8))';
        fallbackBadge = {
          text: 'α',
          className: 'bg-gradient-to-br from-sky-500 to-blue-700 text-sky-50 border-sky-200/80',
        };
      } else {
        fallbackGlow =
          'drop-shadow(0 0 7px rgba(192,132,252,0.9)) drop-shadow(0 0 12px rgba(56,189,248,0.6))';
        fallbackBadge = {
          text: 'M',
          className: 'bg-gradient-to-br from-purple-600 to-cyan-500 text-white border-purple-200/80',
        };
      }
    }
    const regEntries = Object.entries(SPRITE_SHEETS.regions) as Array<
      [string, { startId: number; endId: number; cols: number; rows: number }]
    >;
    const match =
      regEntries.find(([, m]) => speciesId >= m.startId && speciesId <= m.endId) ?? regEntries[0];
    const [regKey, meta] = match;
    sheetUrl = `./sprites/${regKey}_${shiny ? 'shiny' : 'normal'}.png`;
    cols = meta.cols;
    rows = meta.rows;
    const offset = Math.max(0, speciesId - meta.startId);
    col = offset % cols;
    row = Math.floor(offset / cols);
  }

  const baseFilter = silhouette
    ? 'brightness(0) invert(0.18)'
    : megaAura
      ? shiny
        ? `${megaAura} drop-shadow(0 0 6px rgba(250, 204, 21, 0.72))`
        : megaAura
      : isFallbackMega && fallbackGlow
        ? shiny
          ? `${fallbackGlow} drop-shadow(0 0 6px rgba(250, 204, 21, 0.72))`
          : fallbackGlow
        : specialForm
          ? shiny
            ? `drop-shadow(0 0 8px ${specialForm.glowColor}) drop-shadow(0 0 6px rgba(250, 204, 21, 0.72))`
            : `drop-shadow(0 0 8px ${specialForm.glowColor})`
          : shiny
            ? 'drop-shadow(0 0 6px rgba(250, 204, 21, 0.72))'
            : 'drop-shadow(0 3px 4px rgba(0,0,0,0.45))';

  return (
    <div
      className={`relative inline-block shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
    >
      <div
        className="w-full h-full pixelated"
        style={{
          backgroundImage: `url(${sheetUrl})`,
          backgroundSize: `${cols * size}px ${rows * size}px`,
          backgroundPosition: `${-col * size}px ${-row * size}px`,
          backgroundRepeat: 'no-repeat',
          transform: flip ? 'scaleX(-1)' : undefined,
          filter: baseFilter,
        }}
      />
      {isFallbackMega && fallbackBadge && !silhouette && (
        <span
          className={`pointer-events-none absolute -bottom-0.5 -left-0.5 inline-flex items-center justify-center rounded-full border font-black leading-none shadow-sm ${fallbackBadge.className}`}
          style={{
            minWidth: Math.max(13, Math.round(size * 0.24)),
            height: Math.max(13, Math.round(size * 0.24)),
            fontSize: Math.max(8, Math.round(size * 0.16)),
            padding: '0 2px',
          }}
        >
          {fallbackBadge.text}
        </span>
      )}
      {!isFallbackMega && specialForm && !silhouette && (
        <span
          className={`pointer-events-none absolute -bottom-0.5 -left-0.5 inline-flex items-center justify-center rounded-full border font-black leading-none shadow-sm ${specialForm.badgeClass}`}
          style={{
            minWidth: Math.max(13, Math.round(size * 0.24)),
            height: Math.max(13, Math.round(size * 0.24)),
            fontSize: Math.max(8, Math.round(size * 0.16)),
            padding: '0 2px',
          }}
        >
          {specialForm.badgeText}
        </span>
      )}
      {shiny && !silhouette && (
        <span className="pointer-events-none absolute -top-0.5 -right-0.5 text-[10px] leading-none animate-shiny-sparkle">
          ✨
        </span>
      )}
    </div>
  );
}

export function PokeballIcon({
  ballId,
  size = 24,
  className = '',
}: {
  ballId: BallId;
  size?: number;
  className?: string;
}) {
  const b = BALLS[ballId];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      className={`shrink-0 ${className}`}
      aria-label={b.name}
    >
      <circle cx="16" cy="16" r="14" fill="#f8fafc" stroke="#0f172a" strokeWidth="2.4" />
      <path d="M2 16 A14 14 0 0 1 30 16 Z" fill={b.topColor} stroke="#0f172a" strokeWidth="2.2" />
      {ballId === 'master' && (
        <>
          <circle cx="9.5" cy="9.5" r="3" fill={b.accentColor} />
          <circle cx="22.5" cy="9.5" r="3" fill={b.accentColor} />
        </>
      )}
      {ballId === 'great' && (
        <>
          <rect x="6" y="7" width="4" height="5" rx="1" fill={b.accentColor} transform="rotate(-24 8 9.5)" />
          <rect x="22" y="7" width="4" height="5" rx="1" fill={b.accentColor} transform="rotate(24 24 9.5)" />
        </>
      )}
      {ballId === 'ultra' && (
        <path d="M11 4 L11 11 L21 11 L21 4" fill="none" stroke={b.accentColor} strokeWidth="2.8" />
      )}
      <line x1="2" y1="16" x2="30" y2="16" stroke="#0f172a" strokeWidth="2.6" />
      <circle cx="16" cy="16" r="4.8" fill="#f8fafc" stroke="#0f172a" strokeWidth="2.4" />
      <circle cx="16" cy="16" r="2" fill={ballId === 'master' ? '#c084fc' : '#cbd5e1'} />
    </svg>
  );
}
