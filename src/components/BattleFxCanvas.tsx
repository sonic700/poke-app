import { type RefObject, useEffect, useRef, useState } from 'react';
import { TYPE_META } from '../data/types';
import type { PokemonType } from '../types/game';

export type MoveVfxStyle =
  | 'fire_kanji'
  | 'v_flame'
  | 'flame_stream'
  | 'blue_flare'
  | 'sacred_fire'
  | 'magma_dome'
  | 'surf_wave'
  | 'water_cannon'
  | 'origin_pulse'
  | 'water_shuriken'
  | 'waterfall'
  | 'steam_blast'
  | 'bolt_arc'
  | 'sky_thunder'
  | 'volt_dash'
  | 'ice_beam'
  | 'blizzard'
  | 'drain_stream'
  | 'oblivion_wing'
  | 'frenzy_vines'
  | 'leaf_storm'
  | 'slash_rend'
  | 'spacial_rend'
  | 'roar_of_time'
  | 'draco_meteor'
  | 'dragon_ascent'
  | 'dragon_rush'
  | 'earthquake'
  | 'earth_power'
  | 'precipice_blades'
  | 'thousand_arrows'
  | 'punch_flurry'
  | 'comet_punch'
  | 'blaze_kick'
  | 'aura_sphere'
  | 'bite_fangs'
  | 'dark_pulse'
  | 'dark_void'
  | 'shadow_orb'
  | 'phantom_strike'
  | 'psychic_waves'
  | 'psystrike'
  | 'supernova'
  | 'hyperspace_ring'
  | 'light_beam'
  | 'stone_spires'
  | 'diamond_storm'
  | 'moonblast'
  | 'geomancy'
  | 'sludge_splat'
  | 'judgment_pillars'
  | 'speed_dash'
  | 'aero_vortex'
  | 'giga_impact'
  | 'struggle_hit';

export const MOVE_VFX_STYLE_MAP: Record<string, MoveVfxStyle> = {
  // Normal
  quick_attack: 'speed_dash',
  giga_impact: 'giga_impact',
  struggle: 'struggle_hit',
  knock_off: 'slash_rend',
  boss_rage: 'giga_impact',
  // Fire
  flamethrower: 'flame_stream',
  fire_blast: 'fire_kanji',
  sig_blast_burn: 'magma_dome',
  sig_sacred_fire: 'sacred_fire',
  sig_blaze_kick: 'blaze_kick',
  sig_v_create: 'v_flame',
  sig_blue_flare: 'blue_flare',
  // Water
  surf: 'surf_wave',
  hydro_pump: 'water_cannon',
  sig_hydro_cannon: 'water_cannon',
  sig_origin_pulse: 'origin_pulse',
  sig_water_shuriken: 'water_shuriken',
  sig_waterfall: 'waterfall',
  sig_steam_eruption: 'steam_blast',
  // Electric
  thunderbolt: 'bolt_arc',
  thunder: 'sky_thunder',
  sig_volt_tackle: 'volt_dash',
  sig_bolt_strike: 'volt_dash',
  // Grass
  giga_drain: 'drain_stream',
  leaf_storm: 'leaf_storm',
  sig_frenzy_plant: 'frenzy_vines',
  sig_leaf_blade: 'slash_rend',
  // Ice
  ice_beam: 'ice_beam',
  blizzard: 'blizzard',
  sig_glaciate: 'blizzard',
  // Fighting
  drain_punch: 'drain_stream',
  close_combat: 'punch_flurry',
  sig_aura_sphere: 'aura_sphere',
  // Poison
  sludge_bomb: 'sludge_splat',
  gunk_shot: 'sludge_splat',
  // Ground
  earth_power: 'earth_power',
  earthquake: 'earthquake',
  sig_precipice_blades: 'precipice_blades',
  sig_thousand_arrows: 'thousand_arrows',
  // Flying
  air_slash: 'slash_rend',
  brave_bird: 'speed_dash',
  sig_aeroblast: 'aero_vortex',
  sig_dragon_ascent: 'dragon_ascent',
  sig_oblivion_wing: 'oblivion_wing',
  // Psychic
  psychic: 'psychic_waves',
  future_sight: 'psychic_waves',
  sig_psystrike: 'psystrike',
  sig_psycho_boost: 'psystrike',
  sig_genesis_supernova: 'supernova',
  sig_mist_ball: 'shadow_orb',
  sig_luster_purge: 'light_beam',
  sig_hyperspace_hole: 'hyperspace_ring',
  // Bug
  leech_life: 'drain_stream',
  megahorn: 'speed_dash',
  // Rock
  power_gem: 'light_beam',
  stone_edge: 'stone_spires',
  sig_diamond_storm: 'diamond_storm',
  // Ghost
  shadow_ball: 'shadow_orb',
  phantom_force: 'phantom_strike',
  sig_gengar_shadow_force: 'phantom_strike',
  sig_giratina_shadow_force: 'phantom_strike',
  // Dragon
  dragon_claw: 'slash_rend',
  draco_meteor: 'draco_meteor',
  sig_dragon_rush: 'dragon_rush',
  sig_roar_of_time: 'roar_of_time',
  sig_spacial_rend: 'spacial_rend',
  // Dark
  dark_pulse: 'dark_pulse',
  crunch: 'bite_fangs',
  sig_dark_void: 'dark_void',
  // Steel
  bullet_punch: 'punch_flurry',
  meteor_mash: 'comet_punch',
  sig_techno_blast: 'light_beam',
  // Fairy
  draining_kiss: 'drain_stream',
  moonblast: 'moonblast',
  sig_geomancy: 'geomancy',
  // Normal (Arceus Judgment adapts to plate type color)
  sig_extreme_speed: 'speed_dash',
  sig_judgment: 'judgment_pillars',
};

const TYPE_FALLBACK_STYLE: Record<PokemonType, MoveVfxStyle> = {
  normal: 'giga_impact',
  fire: 'flame_stream',
  water: 'surf_wave',
  electric: 'bolt_arc',
  grass: 'leaf_storm',
  ice: 'ice_beam',
  fighting: 'punch_flurry',
  poison: 'sludge_splat',
  ground: 'earthquake',
  flying: 'slash_rend',
  psychic: 'psychic_waves',
  bug: 'speed_dash',
  rock: 'stone_spires',
  ghost: 'shadow_orb',
  dragon: 'draco_meteor',
  dark: 'dark_pulse',
  steel: 'comet_punch',
  fairy: 'moonblast',
};

export function resolveMoveVfxStyle(moveId?: string, moveType?: PokemonType): MoveVfxStyle {
  if (moveId && MOVE_VFX_STYLE_MAP[moveId]) {
    return MOVE_VFX_STYLE_MAP[moveId];
  }
  return TYPE_FALLBACK_STYLE[moveType ?? 'normal'] ?? 'giga_impact';
}

interface BattleFxCanvasProps {
  seq: number;
  moveId?: string;
  moveName?: string;
  moveType?: PokemonType;
  movePower?: number;
  target: 'enemy' | 'player';
  damage?: number;
  eff?: number;
  isCrit?: boolean;
  heal?: number;
  isRage?: boolean;
  reducedVfx?: boolean;
  arenaRef?: RefObject<HTMLElement | null>;
  enemyAnchorRef?: RefObject<HTMLElement | null>;
  playerAnchorRef?: RefObject<HTMLElement | null>;
}

interface CalloutCoords {
  seq: number;
  tx: number;
  ty: number;
  ax: number;
  ay: number;
}

const MAX_ALPHA = 0.78;
const SOFT_WHITE = '#e2e8f0';
const RAINBOW = ['#f87171', '#fb923c', '#facc15', '#4ade80', '#38bdf8', '#818cf8', '#e879f9'];

function clampAlpha(a: number): number {
  return Math.max(0, Math.min(MAX_ALPHA, a));
}

function pxRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  alpha = MAX_ALPHA
) {
  ctx.globalAlpha = clampAlpha(alpha);
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
}

function pxCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  alpha = MAX_ALPHA
) {
  const ir = Math.max(1, Math.round(r));
  ctx.globalAlpha = clampAlpha(alpha);
  ctx.fillStyle = color;
  for (let dy = -ir; dy <= ir; dy += 2) {
    const dx = Math.floor(Math.sqrt(ir * ir - dy * dy));
    ctx.fillRect(Math.round(cx - dx), Math.round(cy + dy), Math.max(2, dx * 2), 2);
  }
}

function pxRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  thickness: number,
  color: string,
  alpha = MAX_ALPHA
) {
  const steps = Math.max(16, Math.round(r * 2.2));
  ctx.globalAlpha = clampAlpha(alpha);
  ctx.fillStyle = color;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    ctx.fillRect(
      Math.round(cx + Math.cos(a) * r - thickness / 2),
      Math.round(cy + Math.sin(a) * r - thickness / 2),
      Math.max(1, Math.round(thickness)),
      Math.max(1, Math.round(thickness))
    );
  }
}

function pxLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  size: number,
  color: string,
  alpha = MAX_ALPHA
) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const steps = Math.max(1, Math.ceil(dist / Math.max(1, size * 0.65)));
  ctx.globalAlpha = clampAlpha(alpha);
  ctx.fillStyle = color;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    ctx.fillRect(
      Math.round(x0 + dx * t - size / 2),
      Math.round(y0 + dy * t - size / 2),
      Math.max(1, Math.round(size)),
      Math.max(1, Math.round(size))
    );
  }
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function pxBurst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  p: number,
  count: number,
  radius: number,
  colors: string[],
  seed: number,
  pixelSize = 2
) {
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + seededRand(seed + i) * 0.6;
    const dist = radius * (0.2 + 0.8 * p) * (0.65 + seededRand(seed + i * 3) * 0.5);
    const x = cx + Math.cos(ang) * dist;
    const y = cy + Math.sin(ang) * dist;
    pxRect(ctx, x, y, pixelSize, pixelSize, colors[i % colors.length], (1 - p * 0.85) * 0.72);
  }
}

function pxStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  alpha = MAX_ALPHA
) {
  pxRect(ctx, cx - r, cy - 1, r * 2, 2, color, alpha);
  pxRect(ctx, cx - 1, cy - r, 2, r * 2, color, alpha);
  pxRect(ctx, cx - Math.round(r * 0.45), cy - Math.round(r * 0.45), 2, 2, color, alpha);
  pxRect(ctx, cx + Math.round(r * 0.45) - 2, cy - Math.round(r * 0.45), 2, 2, color, alpha);
  pxRect(ctx, cx - Math.round(r * 0.45), cy + Math.round(r * 0.45) - 2, 2, 2, color, alpha);
  pxRect(ctx, cx + Math.round(r * 0.45) - 2, cy + Math.round(r * 0.45) - 2, 2, 2, color, alpha);
}

function drawMoveEffect(
  ctx: CanvasRenderingContext2D,
  style: MoveVfxStyle,
  p: number,
  ax: number,
  ay: number,
  dx: number,
  dy: number,
  tier: number,
  baseColor: string,
  seed: number,
  ch: number
) {
  const fade = (p < 0.65 ? 1 : Math.max(0, 1 - (p - 0.65) / 0.35)) * MAX_ALPHA;
  // Tighter scale so VFX sits cleanly on the sprite without spilling over HP bars/headers
  const scale = (0.72 + tier * 0.08);
  // Safe sky start ~48-56 canvas px above the target sprite (never y=0 on the header)
  const skyTopY = Math.max(4, Math.min(ch - 20, dy - 50));

  switch (style) {
    case 'fire_kanji': {
      const r = 17 * scale;
      const fireC = p < 0.5 ? '#f97316' : '#ef4444';
      pxCircle(ctx, dx, dy, r * 0.65 * (0.4 + p * 0.7), '#f97316', 0.28 * fade);
      if (p < 0.34) {
        const bp = p / 0.34;
        pxLine(ctx, ax, ay, ax + (dx - ax) * bp, ay + (dy - ay) * bp, 4, '#fde047', fade);
        pxLine(ctx, ax, ay, ax + (dx - ax) * bp, ay + (dy - ay) * bp, 7, '#f97316', fade * 0.5);
      } else {
        const sp = (p - 0.34) / 0.66;
        const grow = Math.min(1, sp * 2.2);
        pxLine(ctx, dx - r * grow, dy - 3, dx + r * grow, dy - 3, 4, fireC, fade);
        pxLine(ctx, dx - r * grow, dy - 3, dx + r * grow, dy - 3, 2, '#fef08a', fade * 0.85);
        pxLine(ctx, dx, dy - r * 0.9 * grow, dx, dy + 3, 4, fireC, fade);
        pxLine(ctx, dx, dy - 2, dx - r * 0.8 * grow, dy + r * 0.9 * grow, 4, fireC, fade);
        pxLine(ctx, dx, dy - 2, dx + r * 0.8 * grow, dy + r * 0.9 * grow, 4, fireC, fade);
        pxLine(ctx, dx, dy - 2, dx - r * 0.75 * grow, dy + r * 0.85 * grow, 2, '#fef08a', fade * 0.85);
        pxLine(ctx, dx, dy - 2, dx + r * 0.75 * grow, dy + r * 0.85 * grow, 2, '#fef08a', fade * 0.85);
        pxBurst(ctx, dx, dy, sp, 10 + tier * 2, r * 1.25, ['#fde047', '#fb923c', '#ef4444'], seed, 2);
      }
      break;
    }

    case 'v_flame': {
      const r = 17 * scale;
      const grow = Math.min(1, p * 2.2);
      pxCircle(ctx, dx, dy, r * 0.75 * p, '#ef4444', 0.24 * fade);
      pxLine(ctx, dx - r * 0.75, dy - r * 0.65, dx, dy + r * 0.7 * grow, 5, '#f97316', fade);
      pxLine(ctx, dx + r * 0.75, dy - r * 0.65, dx, dy + r * 0.7 * grow, 5, '#f97316', fade);
      pxLine(ctx, dx - r * 0.75, dy - r * 0.65, dx, dy + r * 0.7 * grow, 2, '#fef08a', fade * 0.9);
      pxLine(ctx, dx + r * 0.75, dy - r * 0.65, dx, dy + r * 0.7 * grow, 2, '#fef08a', fade * 0.9);
      pxBurst(ctx, dx, dy, p, 12, r * 1.25, ['#fde047', '#f97316', '#dc2626'], seed, 2);
      break;
    }

    case 'flame_stream':
    case 'blue_flare': {
      const isBlue = style === 'blue_flare';
      const c1 = isBlue ? '#38bdf8' : '#f97316';
      const c2 = isBlue ? '#e0f2fe' : '#fde047';
      const c3 = isBlue ? '#2563eb' : '#ef4444';
      const reach = Math.min(1, p * 2.1);
      const count = 12 + tier * 2;
      for (let i = 0; i < count; i++) {
        const t = (i / count) * reach;
        const wob = Math.sin(p * 14 + i * 1.1) * (2.5 + t * 5);
        const px = ax + (dx - ax) * t + wob * 0.35;
        const py = ay + (dy - ay) * t + wob * 0.5;
        const r = (3 + t * 4) * (0.85 + seededRand(seed + i) * 0.25);
        pxCircle(ctx, px, py, r, i % 3 === 0 ? c2 : i % 2 === 0 ? c1 : c3, fade * 0.8);
      }
      if (p > 0.38) {
        pxBurst(ctx, dx, dy, (p - 0.38) / 0.62, 10, 18, [c2, c1, c3], seed, 2);
      }
      break;
    }

    case 'sacred_fire': {
      const reach = Math.min(1, p * 2.0);
      for (let i = 0; i < 14; i++) {
        const t = (i / 14) * reach;
        const wob = Math.sin(p * 12 + i * 1.3) * 4.5;
        pxCircle(
          ctx,
          ax + (dx - ax) * t + wob * 0.4,
          ay + (dy - ay) * t - wob * 0.4,
          4 + t * 4,
          RAINBOW[i % RAINBOW.length],
          fade * 0.78
        );
      }
      pxBurst(ctx, dx, dy, p, 12, 22, RAINBOW, seed, 2);
      break;
    }

    case 'magma_dome': {
      const r = 20 * scale * Math.min(1, p * 1.5);
      pxRing(ctx, dx, dy, r, 4, '#ef4444', fade);
      pxRing(ctx, dx, dy, r * 0.7, 2, '#facc15', fade * 0.9);
      pxBurst(ctx, dx, dy, p, 14, r * 1.2, ['#fde047', '#f97316', '#dc2626'], seed, 3);
      for (let i = -2; i <= 2; i++) {
        const px = dx + i * 7;
        const h = 16 * Math.sin(Math.min(1, p * 1.4) * Math.PI);
        pxRect(ctx, px - 2, dy + 11 - h, 3, h, i % 2 === 0 ? '#f97316' : '#fde047', fade * 0.85);
      }
      break;
    }

    case 'surf_wave':
    case 'waterfall': {
      const dir = dx >= ax ? 1 : -1;
      const startX = style === 'waterfall' ? dx : dx - dir * 24;
      const curX = style === 'waterfall' ? dx : startX + dir * 48 * p;
      const w = 26 * scale;
      for (let i = 0; i < 9; i++) {
        const yOff = (i - 4) * 4;
        const crest = style === 'waterfall' ? dy - 26 + p * 46 : dy + yOff * 0.6;
        const xPos = style === 'waterfall' ? dx + (i - 4) * 3.2 : curX - Math.abs(i - 4) * 2.5 * dir;
        pxRect(ctx, xPos - w * 0.25, crest, w * 0.5, 4, i % 3 === 0 ? '#bae6fd' : '#0ea5e9', fade * 0.78);
      }
      pxBurst(ctx, dx, dy, p, 10, 18, ['#e0f2fe', '#7dd3fc', '#0284c7'], seed, 2);
      break;
    }

    case 'water_cannon':
    case 'origin_pulse': {
      const reach = Math.min(1, p * 2.4);
      const ex = ax + (dx - ax) * reach;
      const ey = ay + (dy - ay) * reach;
      if (style === 'origin_pulse') {
        pxRing(ctx, dx, dy, 8 + p * 22, 3, '#38bdf8', fade);
        pxRing(ctx, dx, dy, 4 + p * 14, 2, '#bae6fd', fade);
      }
      pxLine(ctx, ax, ay, ex, ey, 7 * scale, '#0284c7', fade * 0.78);
      pxLine(ctx, ax, ay, ex, ey, 4 * scale, '#7dd3fc', fade * 0.88);
      pxLine(ctx, ax, ay, ex, ey, 2, SOFT_WHITE, fade * 0.9);
      pxBurst(ctx, dx, dy, p, 10 + tier * 2, 18, ['#e0f2fe', '#38bdf8', '#0284c7'], seed, 2);
      break;
    }

    case 'water_shuriken': {
      for (let i = 0; i < 3; i++) {
        const sp = Math.max(0, Math.min(1, (p - i * 0.14) / 0.62));
        if (sp <= 0) continue;
        const x = ax + (dx - ax) * sp;
        const y = ay + (dy - ay) * sp + (i - 1) * 4;
        pxStar(ctx, x, y, 5, i % 2 === 0 ? '#38bdf8' : '#e0f2fe', sp >= 1 ? fade * 0.4 : fade);
      }
      if (p > 0.55) {
        pxBurst(ctx, dx, dy, (p - 0.55) / 0.45, 8, 16, ['#e0f2fe', '#38bdf8'], seed, 2);
      }
      break;
    }

    case 'steam_blast': {
      pxCircle(ctx, dx, dy, 7 + p * 16, '#cbd5e1', 0.55 * fade);
      pxCircle(ctx, dx - 8, dy + 4, 5 + p * 11, '#bae6fd', 0.45 * fade);
      pxCircle(ctx, dx + 9, dy - 4, 5 + p * 11, SOFT_WHITE, 0.45 * fade);
      pxLine(ctx, ax, ay, dx, dy, 4, '#e2e8f0', fade * 0.65);
      pxBurst(ctx, dx, dy, p, 10, 18, [SOFT_WHITE, '#cbd5e1', '#7dd3fc'], seed, 2);
      break;
    }

    case 'bolt_arc':
    case 'sky_thunder': {
      const startX = style === 'sky_thunder' ? dx : ax;
      const startY = style === 'sky_thunder' ? skyTopY : ay;
      const segs = 6;
      // Smooth steady fade — NO strobe flicker
      if (style === 'sky_thunder') {
        pxRect(ctx, dx - 6, skyTopY, 12, dy + 10 - skyTopY, '#fef08a', 0.18 * fade);
      }
      let px = startX;
      let py = startY;
      for (let i = 1; i <= segs; i++) {
        const t = i / segs;
        const jx = i === segs ? 0 : (seededRand(seed + i * 7) - 0.5) * 18;
        const jy = i === segs ? 0 : (seededRand(seed + i * 11) - 0.5) * 9;
        const nx = startX + (dx - startX) * t + jx;
        const ny = startY + (dy - startY) * t + jy;
        pxLine(ctx, px, py, nx, ny, 4, '#facc15', fade);
        pxLine(ctx, px, py, nx, ny, 2, '#fef9c3', fade * 0.9);
        px = nx;
        py = ny;
      }
      pxBurst(ctx, dx, dy, p, 10, 18, ['#fef08a', '#facc15', '#38bdf8'], seed, 2);
      break;
    }

    case 'volt_dash': {
      const reach = Math.min(1, p * 2.2);
      const x = ax + (dx - ax) * reach;
      const y = ay + (dy - ay) * reach;
      pxLine(ctx, ax, ay, x, y, 6, '#facc15', fade * 0.72);
      pxLine(ctx, ax, ay, x, y, 2, '#fef9c3', fade);
      pxRing(ctx, x, y, 8 + p * 11, 2, '#fde047', fade);
      pxBurst(ctx, dx, dy, p, 12, 20, ['#fef9c3', '#facc15', '#eab308'], seed, 2);
      break;
    }

    case 'ice_beam': {
      const reach = Math.min(1, p * 2.1);
      const ex = ax + (dx - ax) * reach;
      const ey = ay + (dy - ay) * reach;
      pxLine(ctx, ax, ay, ex, ey, 5, '#06b6d4', fade * 0.8);
      pxLine(ctx, ax, ay, ex, ey, 2, '#cffafe', fade);
      for (let i = 0; i < 5; i++) {
        const t = ((i + 1) / 5) * reach;
        pxStar(ctx, ax + (dx - ax) * t, ay + (dy - ay) * t, 3, '#cffafe', fade);
      }
      if (p > 0.35) {
        pxStar(ctx, dx, dy, 10 * (p - 0.1), '#cffafe', fade);
        pxBurst(ctx, dx, dy, (p - 0.35) / 0.65, 8, 17, ['#ecfeff', '#67e8f9'], seed, 2);
      }
      break;
    }

    case 'blizzard': {
      const dir = dx >= ax ? 1 : -1;
      for (let i = 0; i < 16; i++) {
        const sx = dx + (seededRand(seed + i * 2) - 0.5) * 60 + (p - 0.5) * 24 * dir;
        const sy = dy + (seededRand(seed + i * 5) - 0.5) * 44 + (p - 0.5) * 14;
        pxStar(ctx, sx, sy, i % 3 === 0 ? 4 : 2, i % 2 === 0 ? '#ecfeff' : '#67e8f9', fade * 0.85);
      }
      pxCircle(ctx, dx, dy, 14 * p * scale, '#a5f3fc', 0.28 * fade);
      break;
    }

    case 'drain_stream':
    case 'oblivion_wing': {
      if (style === 'oblivion_wing') {
        pxLine(ctx, ax, ay, dx, dy, 6, '#be123c', fade * 0.78);
        pxLine(ctx, ax, ay, dx, dy, 2, '#fda4af', fade);
      }
      const orbColor = style === 'oblivion_wing' ? '#fb7185' : baseColor;
      for (let i = 0; i < 7; i++) {
        const tp = Math.max(0, Math.min(1, p * 1.4 - i * 0.09));
        const x = dx + (ax - dx) * tp + Math.sin(tp * Math.PI * 2 + i) * 7;
        const y = dy + (ay - dy) * tp + Math.cos(tp * Math.PI * 2 + i) * 6;
        pxCircle(ctx, x, y, 3, i % 2 === 0 ? '#bbf7d0' : orbColor, fade);
      }
      break;
    }

    case 'frenzy_vines': {
      for (let i = -2; i <= 2; i++) {
        const vineX = dx + i * 7;
        const h = 30 * Math.sin(Math.min(1, p * 1.4) * Math.PI);
        pxLine(ctx, vineX, dy + 14, vineX + Math.sin(p * 10 + i) * 5, dy + 14 - h, 4, '#16a34a', fade);
        pxLine(ctx, vineX, dy + 14, vineX + Math.sin(p * 10 + i) * 5, dy + 14 - h, 2, '#86efac', fade);
      }
      pxBurst(ctx, dx, dy, p, 10, 20, ['#4ade80', '#22c55e', '#dcfce7'], seed, 2);
      break;
    }

    case 'leaf_storm': {
      for (let i = 0; i < 14; i++) {
        const t = Math.min(1, p * 1.35 - seededRand(seed + i) * 0.35);
        if (t <= 0) continue;
        const x = ax + (dx - ax) * t + Math.sin(t * 10 + i) * 9;
        const y = ay + (dy - ay) * t + Math.cos(t * 8 + i) * 7;
        pxRect(ctx, x, y, 5, 2, i % 3 === 0 ? '#bbf7d0' : i % 2 === 0 ? '#4ade80' : '#15803d', fade);
      }
      pxBurst(ctx, dx, dy, p, 10, 18, ['#4ade80', '#86efac', '#16a34a'], seed, 2);
      break;
    }

    case 'slash_rend':
    case 'spacial_rend': {
      const isSpace = style === 'spacial_rend';
      const c1 = isSpace ? '#e879f9' : baseColor;
      const c2 = isSpace ? '#f5d0fe' : SOFT_WHITE;
      if (isSpace) {
        pxCircle(ctx, dx, dy, 18 * Math.sin(p * Math.PI), '#701a75', 0.36);
      }
      const len = 18 * scale * Math.min(1, p * 2.6);
      const offsets = [-6, 0, 6];
      offsets.forEach((off, idx) => {
        const sp = Math.max(0, Math.min(1, p * 2.2 - idx * 0.22));
        if (sp <= 0) return;
        const x0 = dx - len + off * 0.6;
        const y0 = dy - len * 0.75 + off;
        const x1 = x0 + len * 2 * sp;
        const y1 = y0 + len * 1.5 * sp;
        pxLine(ctx, x0, y0, x1, y1, isSpace ? 5 : 3, c1, fade);
        pxLine(ctx, x0, y0, x1, y1, 1.5, c2, fade);
      });
      if (p > 0.3) pxBurst(ctx, dx, dy, (p - 0.3) / 0.7, 8, 17, [c2, c1], seed, 2);
      break;
    }

    case 'roar_of_time': {
      const reach = Math.min(1, p * 2.1);
      pxLine(ctx, ax, ay, ax + (dx - ax) * reach, ay + (dy - ay) * reach, 7, '#38bdf8', fade * 0.8);
      pxLine(ctx, ax, ay, ax + (dx - ax) * reach, ay + (dy - ay) * reach, 3, '#e0f2fe', fade);
      for (let i = 0; i < 3; i++) {
        const rp = Math.max(0, p - i * 0.16);
        if (rp <= 0) continue;
        pxRing(ctx, dx, dy, rp * 26 * scale, 2, i % 2 === 0 ? '#7dd3fc' : '#f0abfc', (1 - rp) * fade);
      }
      break;
    }

    case 'draco_meteor': {
      for (let i = 0; i < 5; i++) {
        const mp = Math.max(0, Math.min(1, (p - i * 0.1) / 0.56));
        if (mp <= 0) continue;
        const startX = dx - 28 + i * 14;
        const startY = skyTopY;
        const ex = dx - 12 + i * 6;
        const ey = dy - 4 + (i % 2) * 8;
        const cx = startX + (ex - startX) * mp;
        const cy = startY + (ey - startY) * mp;
        pxLine(ctx, startX, startY, cx, cy, 3, '#a855f7', (1 - mp * 0.5) * fade);
        pxCircle(ctx, cx, cy, 5, '#f97316', fade);
        pxCircle(ctx, cx, cy, 3, '#fde047', fade);
        if (mp >= 0.85) {
          pxBurst(ctx, ex, ey, (mp - 0.85) / 0.15, 6, 13, ['#fde047', '#fb923c', '#818cf8'], seed + i, 2);
        }
      }
      break;
    }

    case 'dragon_ascent': {
      const diveP = Math.min(1, p * 1.9);
      const sx = dx + 18;
      const sy = skyTopY;
      const x = sx + (dx - sx) * diveP;
      const y = sy + (dy - sy) * diveP;
      pxLine(ctx, sx, sy, x, y, 7, '#10b981', fade * 0.8);
      pxLine(ctx, sx, sy, x, y, 3, '#d1fae5', fade);
      pxRing(ctx, dx, dy, 6 + p * 22, 2, '#fde047', fade);
      pxBurst(ctx, dx, dy, p, 12, 22, ['#34d399', '#fde047', SOFT_WHITE], seed, 2);
      break;
    }

    case 'dragon_rush': {
      const reach = Math.min(1, p * 2.2);
      const x = ax + (dx - ax) * reach;
      const y = ay + (dy - ay) * reach;
      pxLine(ctx, ax, ay, x, y, 8, '#6366f1', fade * 0.78);
      pxLine(ctx, ax, ay, x, y, 3, '#e0e7ff', fade);
      pxBurst(ctx, dx, dy, p, 12, 20, ['#818cf8', '#c084fc', '#e0e7ff'], seed, 2);
      break;
    }

    case 'earthquake': {
      pxRect(ctx, dx - 26, dy + 10, 52, 3, '#d97706', fade);
      for (let i = -3; i <= 3; i++) {
        const crackX = dx + i * 7;
        const h = (9 + (i === 0 ? 8 : 3)) * Math.sin(Math.min(1, p * 1.5) * Math.PI);
        pxRect(ctx, crackX - 1, dy + 10 - h, 3, h, i % 2 === 0 ? '#b45309' : '#fde68a', fade);
      }
      pxBurst(ctx, dx, dy + 6, p, 12, 22, ['#d97706', '#92400e', '#fde68a'], seed, 3);
      break;
    }

    case 'earth_power': {
      const h = 26 * Math.sin(Math.min(1, p * 1.45) * Math.PI);
      pxRect(ctx, dx - 11, dy + 12 - h, 22, h, '#f59e0b', fade * 0.76);
      pxRect(ctx, dx - 5, dy + 12 - h, 10, h, '#fde68a', fade);
      pxRing(ctx, dx, dy + 10, 8 + p * 18, 2, '#b45309', fade);
      pxBurst(ctx, dx, dy, p, 10, 18, ['#fde68a', '#f59e0b', '#b45309'], seed, 2);
      break;
    }

    case 'precipice_blades': {
      for (let i = -2; i <= 2; i++) {
        const delay = Math.abs(i) * 0.1;
        const bp = Math.max(0, Math.min(1, (p - delay) * 1.8));
        if (bp <= 0) continue;
        const bx = dx + i * 8;
        const topY = dy + 14 - 30 * bp;
        pxLine(ctx, bx, dy + 14, bx, topY, 4, '#dc2626', fade);
        pxLine(ctx, bx, dy + 14, bx, topY, 2, '#fecaca', fade);
      }
      pxBurst(ctx, dx, dy, p, 12, 22, ['#ef4444', '#f97316', '#fde047'], seed, 3);
      break;
    }

    case 'thousand_arrows': {
      for (let i = 0; i < 8; i++) {
        const ap = Math.max(0, Math.min(1, (p - i * 0.06) * 1.6));
        if (ap <= 0) continue;
        const sx = dx - 26 + i * 7.5;
        const sy = skyTopY;
        const ex = dx - 14 + i * 4;
        const ey = dy + 5;
        pxLine(
          ctx,
          sx,
          sy + (ey - sy) * Math.max(0, ap - 0.35),
          sx + (ex - sx) * ap,
          sy + (ey - sy) * ap,
          2,
          '#4ade80',
          fade
        );
        pxRect(ctx, sx + (ex - sx) * ap - 1, sy + (ey - sy) * ap - 1, 2, 2, '#dcfce7', fade);
      }
      break;
    }

    case 'punch_flurry': {
      for (let i = 0; i < 6; i++) {
        const fp = Math.max(0, Math.min(1, p * 2.1 - i * 0.2));
        if (fp <= 0) continue;
        const ox = (seededRand(seed + i * 5) - 0.5) * 20;
        const oy = (seededRand(seed + i * 9) - 0.5) * 16;
        pxCircle(ctx, dx + ox, dy + oy, 6 * Math.sin(fp * Math.PI), i % 2 === 0 ? '#fde047' : baseColor, fade);
      }
      break;
    }

    case 'comet_punch': {
      const reach = Math.min(1, p * 2.2);
      const x = ax + (dx - ax) * reach;
      const y = ay + (dy - ay) * reach;
      pxLine(ctx, ax, ay, x, y, 4, '#cbd5e1', fade * 0.65);
      pxStar(ctx, dx, dy, 11 * p * scale, SOFT_WHITE, fade);
      pxBurst(ctx, dx, dy, p, 10, 18, [SOFT_WHITE, '#cbd5e1', '#94a3b8'], seed, 2);
      break;
    }

    case 'blaze_kick': {
      pxRing(ctx, dx, dy, 6 + p * 18, 3, '#f97316', fade);
      pxLine(ctx, dx - 16, dy + 12, dx + 16, dy - 12, 4, '#f97316', fade);
      pxLine(ctx, dx - 16, dy + 12, dx + 16, dy - 12, 2, '#fde047', fade);
      pxBurst(ctx, dx, dy, p, 10, 18, ['#fde047', '#fb923c', '#ef4444'], seed, 2);
      break;
    }

    case 'aura_sphere': {
      const reach = Math.min(1, p * 1.9);
      const x = ax + (dx - ax) * reach;
      const y = ay + (dy - ay) * reach;
      pxCircle(ctx, x, y, 7, '#38bdf8', fade);
      pxCircle(ctx, x, y, 4, '#e0f2fe', fade);
      pxRing(ctx, x, y, 10, 2, '#93c5fd', fade);
      if (p > 0.5) pxBurst(ctx, dx, dy, (p - 0.5) * 2, 10, 18, ['#e0f2fe', '#38bdf8', '#2563eb'], seed, 2);
      break;
    }

    case 'bite_fangs': {
      const jaw = 13 * (1 - Math.abs(Math.sin(p * Math.PI)));
      for (let i = -2; i <= 2; i++) {
        const fx = dx + i * 6;
        pxRect(ctx, fx - 1, dy - 13 + (13 - jaw), 3, 8, SOFT_WHITE, fade);
        pxRect(ctx, fx - 1, dy + 5 - (13 - jaw), 3, 8, SOFT_WHITE, fade);
      }
      pxRing(ctx, dx, dy, 11 + p * 9, 2, '#475569', fade * 0.65);
      break;
    }

    case 'dark_pulse':
    case 'dark_void': {
      for (let i = 0; i < 4; i++) {
        const rp = Math.max(0, p - i * 0.14);
        if (rp <= 0) continue;
        pxRing(ctx, dx, dy, rp * 25 * scale, 3, i % 2 === 0 ? '#312e81' : '#94a3b8', (1 - rp) * fade);
      }
      if (style === 'dark_void') {
        pxCircle(ctx, dx, dy, 12 * Math.sin(p * Math.PI), '#020617', fade);
      }
      break;
    }

    case 'shadow_orb': {
      const reach = Math.min(1, p * 1.9);
      const x = ax + (dx - ax) * reach;
      const y = ay + (dy - ay) * reach;
      pxCircle(ctx, x, y, 7, '#4c1d95', fade);
      pxRing(ctx, x, y, 9, 2, '#c4b5fd', fade);
      pxBurst(ctx, dx, dy, Math.max(0, (p - 0.45) / 0.55), 8, 17, ['#c4b5fd', '#7c3aed'], seed, 2);
      break;
    }

    case 'phantom_strike': {
      pxCircle(ctx, dx, dy, 18 * Math.sin(p * Math.PI), '#1e1b4b', 0.45);
      pxLine(ctx, dx - 18, dy - 12, dx + 18, dy + 12, 4, '#a78bfa', fade);
      pxLine(ctx, dx + 18, dy - 12, dx - 18, dy + 12, 4, '#a78bfa', fade);
      pxLine(ctx, dx - 18, dy - 12, dx + 18, dy + 12, 2, '#ede9fe', fade);
      break;
    }

    case 'psychic_waves':
    case 'psystrike': {
      for (let i = 0; i < 4; i++) {
        const rp = Math.max(0, p - i * 0.14);
        if (rp <= 0) continue;
        pxRing(ctx, dx, dy, rp * 25 * scale, 2, i % 2 === 0 ? '#f472b6' : '#fbcfe8', (1 - rp) * fade);
      }
      if (style === 'psystrike') {
        pxBurst(ctx, dx, dy, p, 12, 22, ['#fdf2f8', '#f472b6', '#c026d3'], seed, 2);
      }
      break;
    }

    case 'supernova': {
      const r = 24 * scale * Math.sin(p * Math.PI);
      pxCircle(ctx, dx, dy, r * 0.6, '#fce7f3', fade * 0.8);
      pxRing(ctx, dx, dy, r, 3, '#f472b6', fade);
      pxBurst(ctx, dx, dy, p, 14, 26, RAINBOW, seed, 2);
      break;
    }

    case 'hyperspace_ring': {
      pxRing(ctx, dx, dy, 12 + p * 6, 3, '#facc15', fade);
      pxCircle(ctx, dx, dy, 9 * Math.sin(p * Math.PI), '#3b0764', 0.72);
      pxBurst(ctx, dx, dy, p, 10, 20, ['#fde047', '#f472b6', '#c084fc'], seed, 2);
      break;
    }

    case 'light_beam': {
      const reach = Math.min(1, p * 2.2);
      pxLine(ctx, ax, ay, ax + (dx - ax) * reach, ay + (dy - ay) * reach, 6, baseColor, fade * 0.78);
      pxLine(ctx, ax, ay, ax + (dx - ax) * reach, ay + (dy - ay) * reach, 2, SOFT_WHITE, fade);
      pxStar(ctx, dx, dy, 9 * p, SOFT_WHITE, fade);
      break;
    }

    case 'stone_spires':
    case 'diamond_storm': {
      const isDiamond = style === 'diamond_storm';
      const c1 = isDiamond ? '#f0abfc' : '#a8a29e';
      const c2 = isDiamond ? '#e0f2fe' : '#e7e5e4';
      for (let i = -2; i <= 2; i++) {
        const sx = dx + i * 7;
        const h = 20 * Math.sin(Math.min(1, p * 1.6) * Math.PI);
        pxRect(ctx, sx - 2, dy + 11 - h, 4, h, c1, fade);
        pxRect(ctx, sx - 1, dy + 11 - h, 2, h * 0.55, c2, fade);
      }
      if (isDiamond) {
        pxBurst(ctx, dx, dy, p, 12, 22, ['#e0f2fe', '#f0abfc', SOFT_WHITE], seed, 2);
      }
      break;
    }

    case 'moonblast': {
      pxCircle(ctx, dx - 16, Math.max(8, dy - 22), 9, '#fce7f3', fade * 0.85);
      pxLine(ctx, dx - 16, Math.max(8, dy - 22), dx, dy, 6 * Math.min(1, p * 2), '#f472b6', fade * 0.7);
      pxLine(ctx, dx - 16, Math.max(8, dy - 22), dx, dy, 2, '#fdf2f8', fade);
      pxBurst(ctx, dx, dy, p, 10, 18, ['#fdf2f8', '#f9a8d4', '#f472b6'], seed, 2);
      break;
    }

    case 'geomancy': {
      for (let i = -3; i <= 3; i++) {
        const x = dx + i * 6.5;
        const h = 32 * Math.sin(Math.min(1, p * 1.4) * Math.PI);
        pxRect(ctx, x - 2, dy + 15 - h, 3, h, RAINBOW[(i + 3) % RAINBOW.length], fade * 0.8);
      }
      pxRing(ctx, dx, dy, 8 + p * 20, 2, '#fdf2f8', fade);
      break;
    }

    case 'sludge_splat': {
      const reach = Math.min(1, p * 1.85);
      const x = ax + (dx - ax) * reach;
      const y = ay + (dy - ay) * reach - Math.sin(reach * Math.PI) * 12;
      pxCircle(ctx, x, y, 6, '#a855f7', fade);
      if (p > 0.45) {
        pxBurst(ctx, dx, dy, (p - 0.45) / 0.55, 10, 18, ['#c084fc', '#9333ea', '#e879f9'], seed, 3);
      }
      break;
    }

    case 'judgment_pillars': {
      for (let i = -2; i <= 2; i++) {
        const delay = Math.abs(i) * 0.08;
        const jp = Math.max(0, Math.min(1, (p - delay) * 1.6));
        if (jp <= 0) continue;
        const x = dx + i * 9;
        pxRect(ctx, x - 2, skyTopY, 4, (dy + 12 - skyTopY) * jp, baseColor, fade * 0.8);
        pxRect(ctx, x - 1, skyTopY, 2, (dy + 12 - skyTopY) * jp, '#fef9c3', fade * 0.9);
      }
      pxBurst(ctx, dx, dy, p, 12, 22, ['#fef9c3', '#facc15', baseColor], seed, 2);
      break;
    }

    case 'speed_dash': {
      const reach = Math.min(1, p * 2.6);
      for (let i = 0; i < 4; i++) {
        const off = (i - 1.5) * 4;
        pxLine(
          ctx,
          ax + off,
          ay - off,
          ax + (dx - ax) * reach + off,
          ay + (dy - ay) * reach - off,
          2,
          i % 2 === 0 ? SOFT_WHITE : baseColor,
          fade
        );
      }
      pxBurst(ctx, dx, dy, p, 8, 16, [SOFT_WHITE, baseColor], seed, 2);
      break;
    }

    case 'aero_vortex': {
      for (let i = 0; i < 4; i++) {
        const rp = (p * 1.3 + i * 0.2) % 1;
        pxRing(ctx, dx, dy - 6 + i * 4, 6 + rp * 16, 2, i % 2 === 0 ? '#e0f2fe' : '#7dd3fc', (1 - rp) * fade);
      }
      pxLine(ctx, ax, ay, dx, dy, 4, '#bae6fd', fade * 0.7);
      break;
    }

    case 'struggle_hit': {
      pxBurst(ctx, dx, dy, p, 6, 14, ['#e2e8f0', '#94a3b8'], seed, 2);
      break;
    }

    case 'giga_impact':
    default: {
      pxRing(ctx, dx, dy, 6 + p * 22 * scale, 3, baseColor, fade);
      pxStar(ctx, dx, dy, 11 * Math.sin(p * Math.PI) * scale, '#fde047', fade);
      pxBurst(ctx, dx, dy, p, 10 + tier * 2, 19, [SOFT_WHITE, '#fde047', baseColor], seed, 2);
      break;
    }
  }

  ctx.globalAlpha = 1;
}

export function BattleFxCanvas({
  seq,
  moveId,
  moveName,
  moveType = 'normal',
  movePower = 80,
  target,
  damage,
  eff = 1,
  isCrit = false,
  heal = 0,
  isRage = false,
  reducedVfx = false,
  arenaRef,
  enemyAnchorRef,
  playerAnchorRef,
}: BattleFxCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [coords, setCoords] = useState<CalloutCoords | null>(null);

  const style = resolveMoveVfxStyle(moveId, moveType);
  const color = TYPE_META[moveType]?.color ?? '#f8fafc';
  const isSig = Boolean(moveId?.startsWith('sig_')) || isRage;
  const tier = isRage || isSig || movePower >= 120 ? 4 : movePower >= 96 ? 3 : movePower >= 70 ? 2 : 1;
  const durationMs = tier >= 4 ? 600 : tier === 3 ? 520 : tier === 2 ? 440 : 380;

  useEffect(() => {
    const arenaEl = arenaRef?.current;
    const enemyEl = enemyAnchorRef?.current;
    const playerEl = playerAnchorRef?.current;

    let stageW = 360;
    let stageH = 260;
    let playerCss = { x: 64, y: 190 };
    let enemyCss = { x: 296, y: 92 };

    if (arenaEl) {
      const aRect = arenaEl.getBoundingClientRect();
      if (aRect.width > 0 && aRect.height > 0) {
        stageW = aRect.width;
        stageH = aRect.height;
        if (enemyEl) {
          const eRect = enemyEl.getBoundingClientRect();
          enemyCss = {
            x: eRect.left + eRect.width * 0.5 - aRect.left,
            y: eRect.top + eRect.height * 0.52 - aRect.top,
          };
        }
        if (playerEl) {
          const pRect = playerEl.getBoundingClientRect();
          playerCss = {
            x: pRect.left + pRect.width * 0.5 - aRect.left,
            y: pRect.top + pRect.height * 0.52 - aRect.top,
          };
        }
      }
    }

    const atkCss = target === 'enemy' ? playerCss : enemyCss;
    const defCss = target === 'enemy' ? enemyCss : playerCss;

    setCoords({
      seq,
      tx: Math.round(defCss.x),
      ty: Math.round(Math.max(18, defCss.y - 36)),
      ax: Math.round(atkCss.x),
      ay: Math.round(Math.max(18, atkCss.y - 36)),
    });

    if (reducedVfx) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cw = Math.max(120, Math.round(stageW / 2));
    const ch = Math.max(120, Math.round(stageH / 2));
    if (canvas.width !== cw) canvas.width = cw;
    if (canvas.height !== ch) canvas.height = ch;

    const atk = { x: (atkCss.x / stageW) * cw, y: (atkCss.y / stageH) * ch };
    const def = { x: (defCss.x / stageW) * cw, y: (defCss.y / stageH) * ch };
    const start = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      ctx.clearRect(0, 0, cw, ch);
      drawMoveEffect(ctx, style, p, atk.x, atk.y, def.x, def.y, tier, color, seq * 13 + 7, ch);
      if (p < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, cw, ch);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, cw, ch);
    };
  }, [seq, style, target, color, tier, durationMs, reducedVfx, arenaRef, enemyAnchorRef, playerAnchorRef]);

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-2xl">
      {!reducedVfx && (
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full pixelated"
        />
      )}

      {coords && coords.seq === seq && typeof damage === 'number' && damage > 0 && (
        <div
          key={`dmg-${seq}`}
          style={{ left: `${coords.tx}px`, top: `${coords.ty}px` }}
          className="absolute vfx-float-dmg flex flex-col items-center whitespace-nowrap"
        >
          {moveName && (
            <span
              className="px-1.5 py-[1px] rounded-full text-[8px] font-black leading-tight mb-0.5 border"
              style={{
                color: isSig ? '#fde047' : color,
                backgroundColor: 'rgba(10, 14, 24, 0.9)',
                borderColor: `${isSig ? '#facc15' : color}99`,
                textShadow: '0 1px 3px rgba(0,0,0,0.95)',
              }}
            >
              {isSig ? `✦${moveName}` : moveName}
            </span>
          )}
          <span
            className={`${isCrit ? 'text-base' : 'text-sm'} font-black tabular-nums leading-none`}
            style={{
              color: isCrit ? '#fde047' : eff >= 1.5 ? '#fbbf24' : eff <= 0.5 ? '#cbd5e1' : '#f1f5f9',
              textShadow: '0 2px 6px rgba(0,0,0,0.95), 0 0 2px rgba(0,0,0,0.95)',
            }}
          >
            {isCrit ? `-${damage}!` : `-${damage}`}
          </span>
          {isCrit && (
            <span
              className="text-[8.5px] font-black text-yellow-300 leading-tight mt-0.5"
              style={{ textShadow: '0 1px 4px rgba(0,0,0,0.95)' }}
            >
              暴击!
            </span>
          )}
          {!isCrit && eff >= 1.5 && (
            <span
              className="text-[8.5px] font-black text-amber-300 leading-tight mt-0.5"
              style={{ textShadow: '0 1px 4px rgba(0,0,0,0.95)' }}
            >
              效果拔群!
            </span>
          )}
          {!isCrit && eff <= 0.5 && (
            <span
              className="text-[8.5px] font-bold text-slate-300 leading-tight mt-0.5"
              style={{ textShadow: '0 1px 4px rgba(0,0,0,0.95)' }}
            >
              效果微弱
            </span>
          )}
        </div>
      )}

      {coords && coords.seq === seq && heal > 0 && (
        <div
          key={`heal-${seq}`}
          style={{ left: `${coords.ax}px`, top: `${coords.ay}px` }}
          className="absolute vfx-float-dmg flex flex-col items-center whitespace-nowrap"
        >
          <span
            className="text-xs font-black tabular-nums text-emerald-300 leading-none"
            style={{ textShadow: '0 2px 5px rgba(0,0,0,0.95)' }}
          >
            +{heal}
          </span>
        </div>
      )}
    </div>
  );
}
