import type { RegionId, WeatherType } from '../types/game';

export interface BattleStageBackdropProps {
  weather: WeatherType;
  regionId: RegionId;
  isBoss?: boolean;
  isShiny?: boolean;
}

interface RegionBackdropTheme {
  skyGradient: string;
  horizonGlow: string;
  hillBack: string;
  hillFront: string;
  accentTint: string;
}

const REGION_THEMES: Record<RegionId, RegionBackdropTheme> = {
  kanto: {
    skyGradient: 'linear-gradient(180deg, rgba(22,36,68,0.82) 0%, rgba(18,43,66,0.58) 54%, rgba(11,22,36,0.88) 100%)',
    horizonGlow: 'rgba(239, 68, 68, 0.16)',
    hillBack: '#152742',
    hillFront: '#0f1c31',
    accentTint: 'rgba(74, 222, 128, 0.11)',
  },
  johto: {
    skyGradient: 'linear-gradient(180deg, rgba(40,26,52,0.84) 0%, rgba(60,36,42,0.54) 55%, rgba(17,18,32,0.9) 100%)',
    horizonGlow: 'rgba(245, 158, 11, 0.2)',
    hillBack: '#271e38',
    hillFront: '#171426',
    accentTint: 'rgba(251, 191, 36, 0.12)',
  },
  hoenn: {
    skyGradient: 'linear-gradient(180deg, rgba(11,44,64,0.84) 0%, rgba(13,64,74,0.56) 55%, rgba(9,24,36,0.9) 100%)',
    horizonGlow: 'rgba(16, 185, 129, 0.18)',
    hillBack: '#113344',
    hillFront: '#0b2230',
    accentTint: 'rgba(45, 212, 191, 0.13)',
  },
  sinnoh: {
    skyGradient: 'linear-gradient(180deg, rgba(16,28,64,0.86) 0%, rgba(28,44,82,0.58) 54%, rgba(10,17,34,0.92) 100%)',
    horizonGlow: 'rgba(59, 130, 246, 0.2)',
    hillBack: '#18284c',
    hillFront: '#101a35',
    accentTint: 'rgba(147, 197, 253, 0.12)',
  },
  unova: {
    skyGradient: 'linear-gradient(180deg, rgba(28,20,56,0.86) 0%, rgba(44,28,74,0.56) 54%, rgba(13,14,30,0.92) 100%)',
    horizonGlow: 'rgba(168, 85, 247, 0.2)',
    hillBack: '#221a42',
    hillFront: '#131029',
    accentTint: 'rgba(192, 132, 252, 0.13)',
  },
  kalos: {
    skyGradient: 'linear-gradient(180deg, rgba(44,20,56,0.84) 0%, rgba(62,28,68,0.52) 54%, rgba(15,15,32,0.92) 100%)',
    horizonGlow: 'rgba(236, 72, 153, 0.2)',
    hillBack: '#2b183d',
    hillFront: '#181129',
    accentTint: 'rgba(244, 114, 182, 0.13)',
  },
  alola: {
    skyGradient: 'linear-gradient(180deg, rgba(56,24,48,0.84) 0%, rgba(154,66,34,0.52) 52%, rgba(16,28,44,0.92) 100%)',
    horizonGlow: 'rgba(249, 115, 22, 0.26)',
    hillBack: '#2e2238',
    hillFront: '#122234',
    accentTint: 'rgba(251, 146, 60, 0.16)',
  },
};

const RAIN_DROPS = Array.from({ length: 20 }, (_, i) => ({
  id: i,
  left: ((i * 19 + 4) % 104) - 2,
  delay: -((i * 0.19) % 1.4),
  duration: 0.62 + (i % 4) * 0.11,
  height: 16 + (i % 3) * 8,
  opacity: 0.34 + (i % 4) * 0.14,
}));

const SNOW_FLAKES = Array.from({ length: 22 }, (_, i) => ({
  id: i,
  left: (i * 17 + 3) % 98,
  delay: -((i * 0.43) % 4.2),
  duration: 3.1 + (i % 5) * 0.65,
  size: i % 3 === 0 ? 4 : i % 2 === 0 ? 3 : 2,
  opacity: 0.45 + (i % 4) * 0.14,
}));

const GALE_STREAKS = Array.from({ length: 9 }, (_, i) => ({
  id: i,
  top: 10 + ((i * 11) % 76),
  width: 72 + (i % 3) * 34,
  delay: -((i * 0.37) % 2.1),
  duration: 1.35 + (i % 3) * 0.32,
  opacity: 0.28 + (i % 3) * 0.14,
}));

const SAND_MOTES = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  top: (i * 13 + 5) % 92,
  size: i % 4 === 0 ? 4 : i % 2 === 0 ? 3 : 2,
  delay: -((i * 0.23) % 2.6),
  duration: 1.7 + (i % 4) * 0.42,
  opacity: 0.32 + (i % 4) * 0.15,
}));

const SUN_MOTES = Array.from({ length: 10 }, (_, i) => ({
  id: i,
  left: 10 + ((i * 19) % 82),
  top: 14 + ((i * 23) % 68),
  size: i % 3 === 0 ? 4 : 2.5,
  delay: -((i * 0.55) % 3.2),
  duration: 2.8 + (i % 3) * 0.7,
}));

const SCOPED_KEYFRAMES = `
@keyframes bsb-rain {
  0% { transform: translate3d(14px, -28px, 0) rotate(14deg); opacity: 0; }
  12% { opacity: 1; }
  88% { opacity: 1; }
  100% { transform: translate3d(-26px, 235px, 0) rotate(14deg); opacity: 0; }
}
@keyframes bsb-lightning-flash {
  0%, 72%, 77%, 81%, 100% { opacity: 0; }
  74% { opacity: 0.36; }
  79% { opacity: 0.22; }
}
@keyframes bsb-lightning-bolt {
  0%, 72%, 77%, 82%, 100% { opacity: 0; }
  74% { opacity: 0.92; }
  79% { opacity: 0.55; }
}
@keyframes bsb-snow {
  0% { transform: translate3d(0, -14px, 0); opacity: 0; }
  12% { opacity: 1; }
  50% { transform: translate3d(-14px, 110px, 0); }
  88% { opacity: 0.95; }
  100% { transform: translate3d(10px, 235px, 0); opacity: 0; }
}
@keyframes bsb-gale {
  0% { transform: translate3d(-130px, 6px, 0) skewX(-18deg); opacity: 0; }
  18% { opacity: 1; }
  82% { opacity: 0.9; }
  100% { transform: translate3d(420px, -16px, 0) skewX(-18deg); opacity: 0; }
}
@keyframes bsb-sand {
  0% { transform: translate3d(-30px, 12px, 0); opacity: 0; }
  18% { opacity: 1; }
  82% { opacity: 0.85; }
  100% { transform: translate3d(410px, -18px, 0); opacity: 0; }
}
@keyframes bsb-sun-pulse {
  0%, 100% { opacity: 0.38; transform: scale(1); }
  50% { opacity: 0.62; transform: scale(1.06); }
}
@keyframes bsb-mote-float {
  0%, 100% { transform: translate3d(0, 0, 0) scale(0.85); opacity: 0.2; }
  50% { transform: translate3d(4px, -9px, 0) scale(1.25); opacity: 0.82; }
}
@keyframes bsb-shiny-spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
@keyframes bsb-shiny-twinkle {
  0%, 100% { opacity: 0.35; transform: scale(0.75) rotate(0deg); }
  50% { opacity: 1; transform: scale(1.22) rotate(22deg); }
}
@keyframes bsb-boss-pulse {
  0%, 100% { opacity: 0.65; }
  50% { opacity: 1; }
}
`;

export function BattleStageBackdrop({
  weather,
  regionId,
  isBoss = false,
  isShiny = false,
}: BattleStageBackdropProps) {
  const theme = REGION_THEMES[regionId] ?? REGION_THEMES.kanto;
  const isStormy = weather === 'rain' || weather === 'thunderstorm';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
      }}
    >
      <style>{SCOPED_KEYFRAMES}</style>

      {/* 1. Region Atmospheric Sky Base */}
      <div className="absolute inset-0" style={{ background: theme.skyGradient }} />

      {/* Subtle Horizon Ambient Radial Glow */}
      <div
        className="absolute inset-x-0 bottom-0 h-[62%]"
        style={{
          background: `radial-gradient(ellipse 85% 60% at 50% 82%, ${theme.horizonGlow}, transparent 72%)`,
        }}
      />
      <div
        className="absolute -top-10 -right-10 w-52 h-52 rounded-full blur-2xl"
        style={{ background: theme.accentTint }}
      />

      {/* 2. Region Landscape Horizon Silhouette (SVG) */}
      <svg
        viewBox="0 0 400 160"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 w-full h-[56%] opacity-80"
      >
        {regionId === 'unova' ? (
          <>
            <path
              d="M0 160 L0 105 L28 105 L28 84 L52 84 L52 98 L80 98 L80 68 L108 68 L108 96 L152 96 L168 78 L186 96 L246 96 L246 62 L274 62 L274 88 L308 88 L308 74 L334 74 L334 102 L368 102 L368 86 L400 86 L400 160 Z"
              fill={theme.hillBack}
              opacity="0.72"
            />
            <path
              d="M0 160 L0 124 Q100 108 200 122 T400 116 L400 160 Z"
              fill={theme.hillFront}
            />
          </>
        ) : regionId === 'sinnoh' ? (
          <>
            <path
              d="M0 160 L0 112 L55 82 L112 104 L182 52 L248 98 L314 66 L365 96 L400 86 L400 160 Z"
              fill={theme.hillBack}
              opacity="0.78"
            />
            <path
              d="M0 160 L0 128 L86 106 L168 124 L256 100 L340 124 L400 112 L400 160 Z"
              fill={theme.hillFront}
            />
          </>
        ) : regionId === 'kalos' ? (
          <>
            <path
              d="M0 160 L0 116 Q80 94 160 110 L194 110 L200 50 L206 110 L240 110 Q320 92 400 114 L400 160 Z"
              fill={theme.hillBack}
              opacity="0.75"
            />
            <path
              d="M0 160 L0 126 Q110 110 215 126 T400 120 L400 160 Z"
              fill={theme.hillFront}
            />
          </>
        ) : regionId === 'alola' ? (
          <>
            {/* Tropical volcanic island silhouette + shimmering ocean horizon */}
            <path
              d="M0 160 L0 122 L38 118 L72 90 L98 92 L134 120 L210 124 L256 76 L278 74 L298 62 L318 76 L354 112 L400 120 L400 160 Z"
              fill={theme.hillBack}
              opacity="0.82"
            />
            {/* Palm silhouette accent */}
            <path
              d="M52 128 L55 96 M55 96 Q40 90 30 98 M55 96 Q46 84 36 84 M55 96 Q68 88 78 96 M55 96 Q66 84 74 82"
              stroke={theme.hillFront}
              strokeWidth="2.4"
              fill="none"
              strokeLinecap="round"
            />
            <path
              d="M0 160 L0 130 Q100 122 200 130 T400 126 L400 160 Z"
              fill={theme.hillFront}
            />
          </>
        ) : (
          <>
            <path
              d="M0 160 L0 110 Q68 82 138 102 T284 94 T400 108 L400 160 Z"
              fill={theme.hillBack}
              opacity="0.76"
            />
            <path
              d="M0 160 L0 124 Q96 104 202 122 T400 118 L400 160 Z"
              fill={theme.hillFront}
            />
          </>
        )}
        {/* Subtle Arena Ground Horizon Line */}
        <ellipse cx="322" cy="116" rx="54" ry="11" fill="rgba(255,255,255,0.045)" />
        <ellipse cx="86" cy="144" rx="64" ry="12" fill="rgba(255,255,255,0.04)" />
      </svg>

      {/* 3. Weather Layers */}

      {/* CLEAR: Warm sunbeams + glowing sky horizon + floating light motes */}
      {weather === 'clear' && (
        <div className="absolute inset-0">
          <div
            className="absolute -top-12 -right-8 w-56 h-56 rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(253,224,71,0.34) 0%, rgba(251,191,36,0.14) 40%, transparent 72%)',
              animation: 'bsb-sun-pulse 4.6s ease-in-out infinite',
            }}
          />
          <div
            className="absolute -top-6 right-4 w-64 h-64 origin-top-right"
            style={{
              background:
                'conic-gradient(from 192deg at 90% 8%, transparent 0deg, rgba(253,224,71,0.16) 10deg, transparent 22deg, rgba(254,240,138,0.12) 34deg, transparent 48deg, rgba(251,191,36,0.14) 60deg, transparent 74deg)',
              animation: 'bsb-sun-pulse 5.4s ease-in-out infinite',
            }}
          />
          <div
            className="absolute inset-x-0 bottom-0 h-16"
            style={{
              background:
                'linear-gradient(0deg, rgba(251,191,36,0.11) 0%, transparent 100%)',
            }}
          />
          {SUN_MOTES.map((m) => (
            <span
              key={m.id}
              className="absolute rounded-full bg-amber-200/80"
              style={{
                left: `${m.left}%`,
                top: `${m.top}%`,
                width: m.size,
                height: m.size,
                boxShadow: '0 0 6px rgba(253,224,71,0.75)',
                animation: `bsb-mote-float ${m.duration}s ease-in-out ${m.delay}s infinite`,
              }}
            />
          ))}
        </div>
      )}

      {/* RAIN & THUNDERSTORM: Slanted shimmering blue raindrops */}
      {isStormy && (
        <div className="absolute inset-0">
          <div
            className="absolute inset-0"
            style={{
              background:
                weather === 'thunderstorm'
                  ? 'linear-gradient(180deg, rgba(15,23,56,0.44) 0%, rgba(30,41,82,0.22) 60%, rgba(12,24,48,0.34) 100%)'
                  : 'linear-gradient(180deg, rgba(14,38,74,0.32) 0%, rgba(30,64,118,0.16) 100%)',
            }}
          />
          {RAIN_DROPS.map((d) => (
            <span
              key={d.id}
              className="absolute top-0 rounded-full"
              style={{
                left: `${d.left}%`,
                width: d.id % 3 === 0 ? 1.8 : 1.2,
                height: d.height,
                opacity: d.opacity,
                background:
                  'linear-gradient(180deg, rgba(147,197,253,0) 0%, rgba(125,211,252,0.85) 65%, rgba(224,242,254,0.95) 100%)',
                animation: `bsb-rain ${d.duration}s linear ${d.delay}s infinite`,
              }}
            />
          ))}
        </div>
      )}

      {/* THUNDERSTORM EXTRA: Periodic lightning flash glow + crisp bolt */}
      {weather === 'thunderstorm' && (
        <div className="absolute inset-0">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 72% 18%, rgba(254,249,195,0.68) 0%, rgba(147,197,253,0.32) 45%, transparent 80%)',
              animation: 'bsb-lightning-flash 5.2s linear infinite',
            }}
          />
          <svg
            viewBox="0 0 100 120"
            className="absolute top-0 right-10 w-14 h-28"
            style={{ animation: 'bsb-lightning-bolt 5.2s linear infinite' }}
          >
            <polyline
              points="58,0 38,44 54,48 28,106 44,58 29,54 46,0"
              fill="#fef08a"
              opacity="0.9"
            />
          </svg>
        </div>
      )}

      {/* BLIZZARD: Drifting pixel snowflakes + icy veil */}
      {weather === 'blizzard' && (
        <div className="absolute inset-0">
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(103,232,249,0.16) 0%, rgba(56,189,248,0.06) 55%, rgba(186,230,253,0.14) 100%)',
            }}
          />
          {SNOW_FLAKES.map((f) => (
            <span
              key={f.id}
              className="absolute top-0"
              style={{
                left: `${f.left}%`,
                width: f.size,
                height: f.size,
                opacity: f.opacity,
                backgroundColor: f.id % 3 === 0 ? '#e0f2fe' : '#bae6fd',
                boxShadow: '0 0 4px rgba(103,232,249,0.75)',
                animation: `bsb-snow ${f.duration}s linear ${f.delay}s infinite`,
              }}
            />
          ))}
        </div>
      )}

      {/* GALE: Sweeping emerald wind streaks */}
      {weather === 'gale' && (
        <div className="absolute inset-0">
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(125deg, rgba(16,185,129,0.14) 0%, transparent 52%, rgba(52,211,153,0.12) 100%)',
            }}
          />
          {GALE_STREAKS.map((g) => (
            <svg
              key={g.id}
              viewBox="0 0 120 18"
              className="absolute left-0"
              style={{
                top: `${g.top}%`,
                width: g.width,
                height: 14,
                opacity: g.opacity,
                animation: `bsb-gale ${g.duration}s linear ${g.delay}s infinite`,
              }}
            >
              <path
                d="M2 11 Q34 3 66 9 T116 6"
                fill="none"
                stroke="#6ee7b7"
                strokeWidth={g.id % 2 === 0 ? '2.2' : '1.4'}
                strokeLinecap="round"
              />
            </svg>
          ))}
        </div>
      )}

      {/* SANDSTORM: Warm golden haze + drifting sand motes */}
      {weather === 'sandstorm' && (
        <div className="absolute inset-0">
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(170deg, rgba(217,119,6,0.22) 0%, rgba(180,140,80,0.16) 55%, rgba(120,53,15,0.24) 100%)',
            }}
          />
          {SAND_MOTES.map((s) => (
            <span
              key={s.id}
              className="absolute left-0 rounded-[1px]"
              style={{
                top: `${s.top}%`,
                width: s.size + (s.id % 3 === 0 ? 4 : 0),
                height: s.size,
                opacity: s.opacity,
                backgroundColor: s.id % 2 === 0 ? '#fde68a' : '#d6b47e',
                animation: `bsb-sand ${s.duration}s linear ${s.delay}s infinite`,
              }}
            />
          ))}
        </div>
      )}

      {/* 4. Shiny Enemy Overlay: Rotating golden starlight burst behind enemy (top-right) */}
      {isShiny && (
        <div className="absolute top-3 right-1 w-36 h-36 flex items-center justify-center">
          <div
            className="w-36 h-36 rounded-full opacity-55"
            style={{
              background:
                'conic-gradient(from 0deg, transparent 0deg, rgba(250,204,21,0.55) 14deg, transparent 28deg, transparent 60deg, rgba(254,240,138,0.5) 74deg, transparent 90deg, transparent 120deg, rgba(250,204,21,0.55) 134deg, transparent 150deg, transparent 180deg, rgba(254,240,138,0.5) 194deg, transparent 210deg, transparent 240deg, rgba(250,204,21,0.55) 254deg, transparent 270deg, transparent 300deg, rgba(254,240,138,0.5) 314deg, transparent 330deg)',
              maskImage: 'radial-gradient(circle, black 18%, transparent 72%)',
              WebkitMaskImage: 'radial-gradient(circle, black 18%, transparent 72%)',
              animation: 'bsb-shiny-spin 11s linear infinite',
            }}
          />
          <div
            className="absolute w-20 h-20 rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(254,240,138,0.42) 0%, rgba(250,204,21,0.12) 55%, transparent 76%)',
            }}
          />
          {/* Crisp 4-point golden starlights */}
          <svg
            viewBox="0 0 24 24"
            className="absolute top-3 left-5 w-4 h-4 text-amber-200"
            style={{ animation: 'bsb-shiny-twinkle 1.6s ease-in-out infinite' }}
          >
            <path d="M12 1 L14.4 9.6 L23 12 L14.4 14.4 L12 23 L9.6 14.4 L1 12 L9.6 9.6 Z" fill="currentColor" />
          </svg>
          <svg
            viewBox="0 0 24 24"
            className="absolute bottom-5 right-3 w-3.5 h-3.5 text-yellow-300"
            style={{ animation: 'bsb-shiny-twinkle 1.9s ease-in-out 0.6s infinite' }}
          >
            <path d="M12 1 L14.4 9.6 L23 12 L14.4 14.4 L12 23 L9.6 14.4 L1 12 L9.6 9.6 Z" fill="currentColor" />
          </svg>
        </div>
      )}

      {/* 5. Boss Aura Overlay: Dramatic crimson/purple pulsing border */}
      {isBoss && (
        <div
          className="absolute inset-0 rounded-[inherit]"
          style={{
            boxShadow:
              'inset 0 0 0 2px rgba(244,63,94,0.62), inset 0 0 28px rgba(168,85,247,0.42), inset 0 0 46px rgba(225,29,72,0.28)',
            animation: 'bsb-boss-pulse 2.2s ease-in-out infinite',
          }}
        >
          <div
            className="absolute inset-x-0 top-0 h-1"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(244,63,94,0.85) 28%, rgba(192,132,252,0.95) 50%, rgba(244,63,94,0.85) 72%, transparent 100%)',
            }}
          />
          <div
            className="absolute inset-x-0 bottom-0 h-1"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(168,85,247,0.85) 30%, rgba(244,63,94,0.9) 50%, rgba(168,85,247,0.85) 70%, transparent 100%)',
            }}
          />
        </div>
      )}
    </div>
  );
}
