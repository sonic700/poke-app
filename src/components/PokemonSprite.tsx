import { BALLS } from '../data/items';
import { MEGA_FORMS, SPRITE_SHEETS } from '../data/pokedex';
import type { BallId } from '../types/game';

interface PokemonSpriteProps {
  speciesId: number;
  megaId?: string | null;
  shiny?: boolean;
  size?: number;
  flip?: boolean;
  silhouette?: boolean;
  className?: string;
}

export function PokemonSprite({
  speciesId,
  megaId,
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

  if (megaId && MEGA_FORMS[megaId]) {
    const mega = MEGA_FORMS[megaId];
    sheetUrl = shiny ? './sprites/mega_shiny.png' : './sprites/mega_normal.png';
    cols = SPRITE_SHEETS.mega.cols;
    rows = SPRITE_SHEETS.mega.rows;
    col = mega.spriteIndex % cols;
    row = Math.floor(mega.spriteIndex / cols);
  } else {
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
          filter: silhouette
            ? 'brightness(0) invert(0.18)'
            : shiny
              ? 'drop-shadow(0 0 6px rgba(250, 204, 21, 0.72))'
              : 'drop-shadow(0 3px 4px rgba(0,0,0,0.45))',
        }}
      />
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
