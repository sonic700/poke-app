import { useEffect, useRef } from 'react';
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
}

const CW = 240;
const CH = 144;
const PLAYER_PT = { x: 44, y: 108 };
const ENEMY_PT = { x: 196, y: 38 };
const RAINBOW = ['#ef4444', '#f97316', '#facc15', '#4ade80', '#38bdf8', '#818cf8', '#e879f9'];

function pxRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, alpha = 1) {
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
}

function pxCircle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, alpha = 1) {
  const ir = Math.max(1, Math.round(r));
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.fillStyle = color;
  for (let dy = -ir; dy <= ir; dy += 2) {
    const dx = Math.floor(Math.sqrt(ir * ir - dy * dy));
    ctx.fillRect(Math.round(cx - dx), Math.round(cy + dy), Math.max(2, dx * 2), 2);
  }
}

function pxRing(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, thickness: number, color: string, alpha = 1) {
  const steps = Math.max(16, Math.round(r * 2.2));
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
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
  alpha = 1
) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const steps = Math.max(1, Math.ceil(dist / Math.max(1, size * 0.65)));
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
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
  pixelSize = 3
) {
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + seededRand(seed + i) * 0.6;
    const dist = radius * (0.25 + 0.75 * p) * (0.65 + seededRand(seed + i * 3) * 0.65);
    const x = cx + Math.cos(ang) * dist;
    const y = cy + Math.sin(ang) * dist;
    pxRect(ctx, x, y, pixelSize, pixelSize, colors[i % colors.length], 1 - p * 0.85);
  }
}

function pxStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, alpha = 1) {
  pxRect(ctx, cx - r, cy - 1, r * 2, 2, color, alpha);
  pxRect(ctx, cx - 1, cy - r, 2, r * 2, color, alpha);
  pxRect(ctx, cx - Math.round(r * 0.5), cy - Math.round(r * 0.5), 2, 2, color, alpha);
  pxRect(ctx, cx + Math.round(r * 0.5) - 2, cy - Math.round(r * 0.5), 2, 2, color, alpha);
  pxRect(ctx, cx - Math.round(r * 0.5), cy + Math.round(r * 0.5) - 2, 2, 2, color, alpha);
  pxRect(ctx, cx + Math.round(r * 0.5) - 2, cy + Math.round(r * 0.5) - 2, 2, 2, color, alpha);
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
  seed: number
) {
  const fade = p < 0.7 ? 1 : Math.max(0, 1 - (p - 0.7) / 0.3);
  const scale = 0.9 + tier * 0.16;

  // Dramatic backdrop dim/tint for Tier 3-4 / signature moves
  if (tier >= 3 && style !== 'struggle_hit') {
    const dimAlpha = (tier >= 4 ? 0.36 : 0.2) * Math.sin(p * Math.PI);
    ctx.globalAlpha = dimAlpha;
    ctx.fillStyle = style === 'dark_void' || style === 'phantom_strike' ? '#020617' : '#0f172a';
    ctx.fillRect(0, 0, CW, CH);
  }

  switch (style) {
    case 'fire_kanji': {
      // Blazing 5-stroke 大 kanji around target
      const r = 24 * scale;
      const fireC = p < 0.5 ? '#f97316' : '#ef4444';
      pxCircle(ctx, dx, dy, r * 0.7 * (0.4 + p * 0.8), '#f97316', 0.38 * fade);
      if (p < 0.35) {
        const bp = p / 0.35;
        pxLine(ctx, ax, ay, ax + (dx - ax) * bp, ay + (dy - ay) * bp, 5, '#fef08a', 0.95);
        pxLine(ctx, ax, ay, ax + (dx - ax) * bp, ay + (dy - ay) * bp, 9, '#f97316', 0.5);
      } else {
        const sp = (p - 0.35) / 0.65;
        const grow = Math.min(1, sp * 2.2);
        // Horizontal bar of 大
        pxLine(ctx, dx - r * grow, dy - 4, dx + r * grow, dy - 4, 5, fireC, fade);
        pxLine(ctx, dx - r * grow, dy - 4, dx + r * grow, dy - 4, 2, '#fef08a', fade);
        // Center vertical spine
        pxLine(ctx, dx, dy - r * 0.95 * grow, dx, dy + 4, 5, fireC, fade);
        // Left & right legs
        pxLine(ctx, dx, dy - 2, dx - r * 0.85 * grow, dy + r * 0.95 * grow, 5, fireC, fade);
        pxLine(ctx, dx, dy - 2, dx + r * 0.85 * grow, dy + r * 0.95 * grow, 5, fireC, fade);
        pxLine(ctx, dx, dy - 2, dx - r * 0.8 * grow, dy + r * 0.9 * grow, 2, '#fef08a', fade);
        pxLine(ctx, dx, dy - 2, dx + r * 0.8 * grow, dy + r * 0.9 * grow, 2, '#fef08a', fade);
        pxBurst(ctx, dx, dy, sp, 14 + tier * 3, r * 1.35, ['#fef08a', '#fb923c', '#ef4444'], seed, 3);
      }
      break;
    }

    case 'v_flame': {
      // Flaming crimson-gold V emblem (Victini V-Create)
      const r = 24 * scale;
      const grow = Math.min(1, p * 2.2);
      pxCircle(ctx, dx, dy, r * 0.9 * p, '#ef4444', 0.3 * fade);
      pxLine(ctx, dx - r * 0.8, dy - r * 0.7, dx, dy + r * 0.75 * grow, 6, '#f97316', fade);
      pxLine(ctx, dx + r * 0.8, dy - r * 0.7, dx, dy + r * 0.75 * grow, 6, '#f97316', fade);
      pxLine(ctx, dx - r * 0.8, dy - r * 0.7, dx, dy + r * 0.75 * grow, 3, '#fef08a', fade);
      pxLine(ctx, dx + r * 0.8, dy - r * 0.7, dx, dy + r * 0.75 * grow, 3, '#fef08a', fade);
      pxBurst(ctx, dx, dy, p, 16, r * 1.4, ['#fef08a', '#f97316', '#dc2626'], seed, 3);
      break;
    }

    case 'flame_stream':
    case 'blue_flare': {
      const isBlue = style === 'blue_flare';
      const c1 = isBlue ? '#38bdf8' : '#f97316';
      const c2 = isBlue ? '#e0f2fe' : '#fef08a';
      const c3 = isBlue ? '#1d4ed8' : '#ef4444';
      const reach = Math.min(1, p * 2.1);
      const ex = ax + (dx - ax) * reach;
      const ey = ay + (dy - ay) * reach;
      const count = 14 + tier * 4;
      for (let i = 0; i < count; i++) {
        const t = (i / count) * reach;
        const wob = Math.sin(p * 18 + i * 1.1) * (4 + t * 8);
        const px = ax + (dx - ax) * t + wob * 0.4;
        const py = ay + (dy - ay) * t + wob * 0.6;
        const r = (4 + t * 6) * (0.85 + seededRand(seed + i) * 0.35);
        pxCircle(ctx, px, py, r, i % 3 === 0 ? c2 : i % 2 === 0 ? c1 : c3, fade * 0.88);
      }
      if (p > 0.35) {
        pxBurst(ctx, ex, ey, (p - 0.35) / 0.65, 12, 26, [c2, c1, c3], seed, 3);
      }
      break;
    }

    case 'sacred_fire': {
      const reach = Math.min(1, p * 2.0);
      for (let i = 0; i < 18; i++) {
        const t = (i / 18) * reach;
        const wob = Math.sin(p * 16 + i * 1.4) * 7;
        pxCircle(
          ctx,
          ax + (dx - ax) * t + wob * 0.5,
          ay + (dy - ay) * t - wob * 0.5,
          6 + t * 6,
          RAINBOW[i % RAINBOW.length],
          fade * 0.85
        );
      }
      pxBurst(ctx, dx, dy, p, 16, 32, RAINBOW, seed, 3);
      break;
    }

    case 'magma_dome': {
      const r = 30 * scale * Math.min(1, p * 1.5);
      pxRing(ctx, dx, dy, r, 5, '#ef4444', fade);
      pxRing(ctx, dx, dy, r * 0.72, 3, '#facc15', fade);
      pxBurst(ctx, dx, dy, p, 20, r * 1.3, ['#fef08a', '#f97316', '#dc2626'], seed, 4);
      for (let i = -2; i <= 2; i++) {
        const px = dx + i * 10;
        const h = 24 * Math.sin(Math.min(1, p * 1.4) * Math.PI);
        pxRect(ctx, px - 2, dy + 16 - h, 4, h, i % 2 === 0 ? '#f97316' : '#fef08a', fade);
      }
      break;
    }

    case 'surf_wave':
    case 'waterfall': {
      const dir = dx >= ax ? 1 : -1;
      const startX = style === 'waterfall' ? dx : ax - dir * 20;
      const curX = style === 'waterfall' ? dx : startX + (dx - startX + dir * 28) * p;
      const w = 44 * scale;
      for (let i = 0; i < 12; i++) {
        const yOff = (i - 6) * 5;
        const crest = style === 'waterfall' ? dy - 38 + p * 68 : dy + yOff * 0.6;
        const xPos = style === 'waterfall' ? dx + (i - 6) * 4 : curX - Math.abs(i - 6) * 3 * dir;
        pxRect(ctx, xPos - w * 0.25, crest, w * 0.5, 5, i % 3 === 0 ? '#e0f2fe' : '#0ea5e9', fade * 0.85);
      }
      pxBurst(ctx, dx, dy, p, 14, 28, ['#e0f2fe', '#7dd3fc', '#0284c7'], seed, 3);
      break;
    }

    case 'water_cannon':
    case 'origin_pulse': {
      const reach = Math.min(1, p * 2.4);
      const ex = ax + (dx - ax) * reach;
      const ey = ay + (dy - ay) * reach;
      if (style === 'origin_pulse') {
        pxRing(ctx, dx, dy, 12 + p * 34, 4, '#38bdf8', fade);
        pxRing(ctx, dx, dy, 6 + p * 22, 3, '#e0f2fe', fade);
      }
      pxLine(ctx, ax, ay, ex, ey, 11 * scale, '#0284c7', fade * 0.82);
      pxLine(ctx, ax, ay, ex, ey, 6 * scale, '#7dd3fc', fade * 0.92);
      pxLine(ctx, ax, ay, ex, ey, 3, '#ffffff', fade);
      pxBurst(ctx, dx, dy, p, 14 + tier * 3, 28, ['#e0f2fe', '#38bdf8', '#0284c7'], seed, 3);
      break;
    }

    case 'water_shuriken': {
      for (let i = 0; i < 3; i++) {
        const sp = Math.max(0, Math.min(1, (p - i * 0.14) / 0.62));
        if (sp <= 0) continue;
        const x = ax + (dx - ax) * sp;
        const y = ay + (dy - ay) * sp + (i - 1) * 5;
        pxStar(ctx, x, y, 7, i % 2 === 0 ? '#38bdf8' : '#e0f2fe', sp >= 1 ? fade * 0.5 : 1);
      }
      if (p > 0.55) {
        pxBurst(ctx, dx, dy, (p - 0.55) / 0.45, 10, 24, ['#e0f2fe', '#38bdf8'], seed, 3);
      }
      break;
    }

    case 'steam_blast': {
      pxCircle(ctx, dx, dy, 10 + p * 26, '#e2e8f0', 0.65 * fade);
      pxCircle(ctx, dx - 12, dy + 6, 8 + p * 18, '#bae6fd', 0.55 * fade);
      pxCircle(ctx, dx + 14, dy - 6, 8 + p * 18, '#f8fafc', 0.55 * fade);
      pxLine(ctx, ax, ay, dx, dy, 6, '#e2e8f0', fade * 0.7);
      pxBurst(ctx, dx, dy, p, 12, 28, ['#ffffff', '#cbd5e1', '#7dd3fc'], seed, 3);
      break;
    }

    case 'bolt_arc':
    case 'sky_thunder': {
      const startX = style === 'sky_thunder' ? dx : ax;
      const startY = style === 'sky_thunder' ? 0 : ay;
      const segs = style === 'sky_thunder' ? 7 : 8;
      const flicker = Math.floor(p * 12) % 2 === 0 ? 1 : 0.45;
      if (style === 'sky_thunder') {
        pxRect(ctx, dx - 10, 0, 20, dy + 16, '#fef08a', 0.25 * fade * flicker);
      }
      let px = startX;
      let py = startY;
      for (let i = 1; i <= segs; i++) {
        const t = i / segs;
        const jx = i === segs ? 0 : (seededRand(seed + i * 7 + Math.floor(p * 8)) - 0.5) * 26;
        const jy = i === segs ? 0 : (seededRand(seed + i * 11 + Math.floor(p * 8)) - 0.5) * 14;
        const nx = startX + (dx - startX) * t + jx;
        const ny = startY + (dy - startY) * t + jy;
        pxLine(ctx, px, py, nx, ny, 5, '#facc15', fade * flicker);
        pxLine(ctx, px, py, nx, ny, 2, '#fef9c3', fade);
        px = nx;
        py = ny;
      }
      pxBurst(ctx, dx, dy, p, 12, 28, ['#fef9c3', '#facc15', '#38bdf8'], seed, 3);
      break;
    }

    case 'volt_dash': {
      const reach = Math.min(1, p * 2.2);
      const x = ax + (dx - ax) * reach;
      const y = ay + (dy - ay) * reach;
      pxLine(ctx, ax, ay, x, y, 8, '#facc15', fade * 0.78);
      pxLine(ctx, ax, ay, x, y, 3, '#ffffff', fade);
      pxRing(ctx, x, y, 12 + p * 16, 3, '#fef08a', fade);
      pxBurst(ctx, dx, dy, p, 16, 32, ['#fef9c3', '#facc15', '#eab308'], seed, 3);
      break;
    }

    case 'ice_beam': {
      const reach = Math.min(1, p * 2.1);
      const ex = ax + (dx - ax) * reach;
      const ey = ay + (dy - ay) * reach;
      pxLine(ctx, ax, ay, ex, ey, 7, '#06b6d4', fade * 0.85);
      pxLine(ctx, ax, ay, ex, ey, 3, '#ecfeff', fade);
      for (let i = 0; i < 6; i++) {
        const t = ((i + 1) / 6) * reach;
        pxStar(ctx, ax + (dx - ax) * t, ay + (dy - ay) * t, 4, '#cffafe', fade);
      }
      if (p > 0.35) {
        pxStar(ctx, dx, dy, 14 * (p - 0.1), '#cffafe', fade);
        pxBurst(ctx, dx, dy, (p - 0.35) / 0.65, 10, 26, ['#ecfeff', '#67e8f9'], seed, 3);
      }
      break;
    }

    case 'blizzard': {
      for (let i = 0; i < 24; i++) {
        const sx = (seededRand(seed + i * 2) * CW + p * 160 * (dx >= ax ? 1 : -1) + CW * 2) % CW;
        const sy = (seededRand(seed + i * 5) * CH + p * 90) % CH;
        pxStar(ctx, sx, sy, i % 3 === 0 ? 5 : 3, i % 2 === 0 ? '#ecfeff' : '#67e8f9', fade * 0.88);
      }
      pxCircle(ctx, dx, dy, 18 * p * scale, '#a5f3fc', 0.35 * fade);
      break;
    }

    case 'drain_stream':
    case 'oblivion_wing': {
      if (style === 'oblivion_wing') {
        pxLine(ctx, ax, ay, dx, dy, 9, '#be123c', fade * 0.8);
        pxLine(ctx, ax, ay, dx, dy, 3, '#fda4af', fade);
      }
      const orbColor = style === 'oblivion_wing' ? '#fb7185' : baseColor;
      for (let i = 0; i < 8; i++) {
        const tp = Math.max(0, Math.min(1, p * 1.4 - i * 0.08));
        // Travel BACKWARD from defender to attacker!
        const x = dx + (ax - dx) * tp + Math.sin(tp * Math.PI * 2 + i) * 10;
        const y = dy + (ay - dy) * tp + Math.cos(tp * Math.PI * 2 + i) * 8;
        pxCircle(ctx, x, y, 4, i % 2 === 0 ? '#bbf7d0' : orbColor, fade);
      }
      break;
    }

    case 'frenzy_vines': {
      for (let i = -2; i <= 2; i++) {
        const vineX = dx + i * 11;
        const h = 44 * Math.sin(Math.min(1, p * 1.4) * Math.PI);
        pxLine(ctx, vineX, dy + 22, vineX + Math.sin(p * 10 + i) * 8, dy + 22 - h, 5, '#16a34a', fade);
        pxLine(ctx, vineX, dy + 22, vineX + Math.sin(p * 10 + i) * 8, dy + 22 - h, 2, '#86efac', fade);
      }
      pxBurst(ctx, dx, dy, p, 12, 30, ['#4ade80', '#22c55e', '#dcfce7'], seed, 3);
      break;
    }

    case 'leaf_storm': {
      for (let i = 0; i < 20; i++) {
        const t = Math.min(1, p * 1.35 - seededRand(seed + i) * 0.35);
        if (t <= 0) continue;
        const x = ax + (dx - ax) * t + Math.sin(t * 10 + i) * 14;
        const y = ay + (dy - ay) * t + Math.cos(t * 8 + i) * 10;
        pxRect(ctx, x, y, 6, 3, i % 3 === 0 ? '#bbf7d0' : i % 2 === 0 ? '#4ade80' : '#15803d', fade);
      }
      pxBurst(ctx, dx, dy, p, 14, 28, ['#4ade80', '#86efac', '#16a34a'], seed, 3);
      break;
    }

    case 'slash_rend':
    case 'spacial_rend': {
      const isSpace = style === 'spacial_rend';
      const c1 = isSpace ? '#e879f9' : baseColor;
      const c2 = isSpace ? '#f5d0fe' : '#ffffff';
      if (isSpace) {
        pxCircle(ctx, dx, dy, 28 * Math.sin(p * Math.PI), '#701a75', 0.45);
      }
      const len = 30 * scale * Math.min(1, p * 2.6);
      const offsets = [-9, 0, 9];
      offsets.forEach((off, idx) => {
        const sp = Math.max(0, Math.min(1, p * 2.2 - idx * 0.22));
        if (sp <= 0) return;
        const x0 = dx - len + off * 0.7;
        const y0 = dy - len * 0.75 + off;
        const x1 = x0 + len * 2 * sp;
        const y1 = y0 + len * 1.5 * sp;
        pxLine(ctx, x0, y0, x1, y1, isSpace ? 6 : 4, c1, fade);
        pxLine(ctx, x0, y0, x1, y1, 2, c2, fade);
      });
      if (p > 0.3) pxBurst(ctx, dx, dy, (p - 0.3) / 0.7, 10, 26, [c2, c1], seed, 3);
      break;
    }

    case 'roar_of_time': {
      const reach = Math.min(1, p * 2.1);
      pxLine(ctx, ax, ay, ax + (dx - ax) * reach, ay + (dy - ay) * reach, 10, '#38bdf8', fade * 0.85);
      pxLine(ctx, ax, ay, ax + (dx - ax) * reach, ay + (dy - ay) * reach, 4, '#e0f2fe', fade);
      for (let i = 0; i < 3; i++) {
        const rp = Math.max(0, p - i * 0.16);
        if (rp <= 0) continue;
        pxRing(ctx, dx, dy, rp * 42 * scale, 3, i % 2 === 0 ? '#7dd3fc' : '#f0abfc', (1 - rp) * 0.95);
      }
      break;
    }

    case 'draco_meteor': {
      for (let i = 0; i < 5; i++) {
        const mp = Math.max(0, Math.min(1, (p - i * 0.1) / 0.56));
        if (mp <= 0) continue;
        const startX = dx - 44 + i * 24;
        const startY = -10;
        const ex = dx - 16 + i * 8;
        const ey = dy - 6 + (i % 2) * 10;
        const cx = startX + (ex - startX) * mp;
        const cy = startY + (ey - startY) * mp;
        pxLine(ctx, startX, startY, cx, cy, 4, '#a855f7', (1 - mp * 0.5) * fade);
        pxCircle(ctx, cx, cy, 7, '#f97316', fade);
        pxCircle(ctx, cx, cy, 4, '#fef08a', fade);
        if (mp >= 0.85) {
          pxBurst(ctx, ex, ey, (mp - 0.85) / 0.15, 8, 20, ['#fef08a', '#fb923c', '#818cf8'], seed + i, 3);
        }
      }
      break;
    }

    case 'dragon_ascent': {
      const diveP = Math.min(1, p * 1.9);
      const sx = dx + 26;
      const sy = 0;
      const x = sx + (dx - sx) * diveP;
      const y = sy + (dy - sy) * diveP;
      pxLine(ctx, sx, sy, x, y, 11, '#10b981', fade * 0.85);
      pxLine(ctx, sx, sy, x, y, 4, '#d1fae5', fade);
      pxRing(ctx, dx, dy, 10 + p * 34, 3, '#fde047', fade);
      pxBurst(ctx, dx, dy, p, 18, 34, ['#34d399', '#fef08a', '#ffffff'], seed, 3);
      break;
    }

    case 'dragon_rush': {
      const reach = Math.min(1, p * 2.2);
      const x = ax + (dx - ax) * reach;
      const y = ay + (dy - ay) * reach;
      pxLine(ctx, ax, ay, x, y, 12, '#6366f1', fade * 0.8);
      pxLine(ctx, ax, ay, x, y, 5, '#e0e7ff', fade);
      pxBurst(ctx, dx, dy, p, 16, 30, ['#818cf8', '#c084fc', '#e0e7ff'], seed, 3);
      break;
    }

    case 'earthquake': {
      pxRect(ctx, dx - 38, dy + 14, 76, 4, '#d97706', fade);
      for (let i = -3; i <= 3; i++) {
        const crackX = dx + i * 11;
        const h = (14 + (i === 0 ? 12 : 4)) * Math.sin(Math.min(1, p * 1.5) * Math.PI);
        pxRect(ctx, crackX - 2, dy + 14 - h, 4, h, i % 2 === 0 ? '#b45309' : '#fde68a', fade);
      }
      pxBurst(ctx, dx, dy + 8, p, 16, 36, ['#d97706', '#92400e', '#fde68a'], seed, 4);
      break;
    }

    case 'earth_power': {
      const h = 38 * Math.sin(Math.min(1, p * 1.45) * Math.PI);
      pxRect(ctx, dx - 16, dy + 16 - h, 32, h, '#f59e0b', fade * 0.8);
      pxRect(ctx, dx - 8, dy + 16 - h, 16, h, '#fef08a', fade);
      pxRing(ctx, dx, dy + 14, 12 + p * 26, 3, '#b45309', fade);
      pxBurst(ctx, dx, dy, p, 12, 28, ['#fde68a', '#f59e0b', '#b45309'], seed, 3);
      break;
    }

    case 'precipice_blades': {
      for (let i = -2; i <= 2; i++) {
        const delay = Math.abs(i) * 0.1;
        const bp = Math.max(0, Math.min(1, (p - delay) * 1.8));
        if (bp <= 0) continue;
        const bx = dx + i * 12;
        const topY = dy + 20 - 44 * bp;
        pxLine(ctx, bx, dy + 20, bx, topY, 6, '#dc2626', fade);
        pxLine(ctx, bx, dy + 20, bx, topY, 2, '#fecaca', fade);
      }
      pxBurst(ctx, dx, dy, p, 18, 34, ['#ef4444', '#f97316', '#fde047'], seed, 4);
      break;
    }

    case 'thousand_arrows': {
      for (let i = 0; i < 10; i++) {
        const ap = Math.max(0, Math.min(1, (p - i * 0.05) * 1.6));
        if (ap <= 0) continue;
        const sx = dx - 40 + i * 9;
        const sy = 0;
        const ex = dx - 20 + i * 4.5;
        const ey = dy + 6;
        pxLine(ctx, sx, sy + (ey - sy) * Math.max(0, ap - 0.35), sx + (ex - sx) * ap, sy + (ey - sy) * ap, 3, '#4ade80', fade);
        pxRect(ctx, sx + (ex - sx) * ap - 1, sy + (ey - sy) * ap - 1, 3, 3, '#dcfce7', fade);
      }
      break;
    }

    case 'punch_flurry': {
      const count = 6;
      for (let i = 0; i < count; i++) {
        const fp = Math.max(0, Math.min(1, p * 2.1 - i * 0.2));
        if (fp <= 0) continue;
        const ox = (seededRand(seed + i * 5) - 0.5) * 28;
        const oy = (seededRand(seed + i * 9) - 0.5) * 22;
        pxCircle(ctx, dx + ox, dy + oy, 8 * Math.sin(fp * Math.PI), i % 2 === 0 ? '#fef08a' : baseColor, fade);
      }
      break;
    }

    case 'comet_punch': {
      const reach = Math.min(1, p * 2.2);
      const x = ax + (dx - ax) * reach;
      const y = ay + (dy - ay) * reach;
      pxLine(ctx, ax, ay, x, y, 5, '#cbd5e1', fade * 0.7);
      pxStar(ctx, dx, dy, 16 * p * scale, '#f8fafc', fade);
      pxBurst(ctx, dx, dy, p, 14, 28, ['#ffffff', '#cbd5e1', '#94a3b8'], seed, 3);
      break;
    }

    case 'blaze_kick': {
      pxRing(ctx, dx, dy, 8 + p * 28, 4, '#f97316', fade);
      pxLine(ctx, dx - 22, dy + 16, dx + 22, dy - 16, 6, '#f97316', fade);
      pxLine(ctx, dx - 22, dy + 16, dx + 22, dy - 16, 2, '#fef08a', fade);
      pxBurst(ctx, dx, dy, p, 14, 28, ['#fef08a', '#fb923c', '#ef4444'], seed, 3);
      break;
    }

    case 'aura_sphere': {
      const reach = Math.min(1, p * 1.9);
      const x = ax + (dx - ax) * reach;
      const y = ay + (dy - ay) * reach;
      pxCircle(ctx, x, y, 10, '#38bdf8', fade);
      pxCircle(ctx, x, y, 6, '#e0f2fe', fade);
      pxRing(ctx, x, y, 14, 2, '#93c5fd', fade);
      if (p > 0.5) pxBurst(ctx, dx, dy, (p - 0.5) * 2, 12, 28, ['#e0f2fe', '#38bdf8', '#2563eb'], seed, 3);
      break;
    }

    case 'bite_fangs': {
      const jaw = 18 * (1 - Math.abs(Math.sin(p * Math.PI)));
      for (let i = -2; i <= 2; i++) {
        const fx = dx + i * 9;
        // Upper fangs
        pxRect(ctx, fx - 2, dy - 18 + (18 - jaw), 4, 11, '#f8fafc', fade);
        pxRect(ctx, fx - 1, dy - 9 + (18 - jaw), 2, 4, '#e2e8f0', fade);
        // Lower fangs
        pxRect(ctx, fx - 2, dy + 7 - (18 - jaw), 4, 11, '#f8fafc', fade);
      }
      pxRing(ctx, dx, dy, 16 + p * 12, 3, '#475569', fade * 0.7);
      break;
    }

    case 'dark_pulse':
    case 'dark_void': {
      for (let i = 0; i < 4; i++) {
        const rp = Math.max(0, p - i * 0.14);
        if (rp <= 0) continue;
        pxRing(ctx, dx, dy, rp * 38 * scale, 4, i % 2 === 0 ? '#1e1b4b' : '#94a3b8', (1 - rp) * 0.95);
      }
      if (style === 'dark_void') {
        pxCircle(ctx, dx, dy, 18 * Math.sin(p * Math.PI), '#020617', 0.95);
      }
      break;
    }

    case 'shadow_orb': {
      const reach = Math.min(1, p * 1.9);
      const x = ax + (dx - ax) * reach;
      const y = ay + (dy - ay) * reach;
      pxCircle(ctx, x, y, 10, '#4c1d95', fade);
      pxRing(ctx, x, y, 12, 2, '#c4b5fd', fade);
      pxBurst(ctx, dx, dy, Math.max(0, (p - 0.45) / 0.55), 10, 26, ['#c4b5fd', '#7c3aed'], seed, 3);
      break;
    }

    case 'phantom_strike': {
      pxCircle(ctx, dx, dy, 26 * Math.sin(p * Math.PI), '#1e1b4b', 0.58);
      pxLine(ctx, dx - 28, dy - 18, dx + 28, dy + 18, 6, '#a78bfa', fade);
      pxLine(ctx, dx + 28, dy - 18, dx - 28, dy + 18, 6, '#a78bfa', fade);
      pxLine(ctx, dx - 28, dy - 18, dx + 28, dy + 18, 2, '#f5f3ff', fade);
      break;
    }

    case 'psychic_waves':
    case 'psystrike': {
      for (let i = 0; i < 4; i++) {
        const rp = Math.max(0, p - i * 0.14);
        if (rp <= 0) continue;
        pxRing(ctx, dx, dy, rp * 38 * scale, 3, i % 2 === 0 ? '#f472b6' : '#fbcfe8', (1 - rp) * 0.95);
      }
      if (style === 'psystrike') {
        pxBurst(ctx, dx, dy, p, 18, 36, ['#fdf2f8', '#f472b6', '#c026d3'], seed, 3);
      }
      break;
    }

    case 'supernova': {
      const r = 40 * scale * Math.sin(p * Math.PI);
      pxCircle(ctx, dx, dy, r * 0.65, '#fdf2f8', fade);
      pxRing(ctx, dx, dy, r, 4, '#f472b6', fade);
      pxBurst(ctx, dx, dy, p, 22, 42, RAINBOW, seed, 3);
      break;
    }

    case 'hyperspace_ring': {
      pxRing(ctx, dx, dy, 18 + p * 8, 4, '#facc15', fade);
      pxCircle(ctx, dx, dy, 13 * Math.sin(p * Math.PI), '#3b0764', 0.88);
      pxBurst(ctx, dx, dy, p, 12, 30, ['#fde047', '#f472b6', '#c084fc'], seed, 3);
      break;
    }

    case 'light_beam': {
      const reach = Math.min(1, p * 2.2);
      pxLine(ctx, ax, ay, ax + (dx - ax) * reach, ay + (dy - ay) * reach, 8, baseColor, fade * 0.85);
      pxLine(ctx, ax, ay, ax + (dx - ax) * reach, ay + (dy - ay) * reach, 3, '#ffffff', fade);
      pxStar(ctx, dx, dy, 13 * p, '#ffffff', fade);
      break;
    }

    case 'stone_spires':
    case 'diamond_storm': {
      const isDiamond = style === 'diamond_storm';
      const c1 = isDiamond ? '#f0abfc' : '#a8a29e';
      const c2 = isDiamond ? '#e0f2fe' : '#f5f5f4';
      for (let i = -2; i <= 2; i++) {
        const sx = dx + i * 11;
        const h = 28 * Math.sin(Math.min(1, p * 1.6) * Math.PI);
        pxRect(ctx, sx - 3, dy + 16 - h, 6, h, c1, fade);
        pxRect(ctx, sx - 1, dy + 16 - h, 2, h * 0.6, c2, fade);
      }
      if (isDiamond) {
        pxBurst(ctx, dx, dy, p, 18, 36, ['#e0f2fe', '#f0abfc', '#ffffff'], seed, 3);
      }
      break;
    }

    case 'moonblast': {
      pxCircle(ctx, dx - 22, 18, 13, '#fce7f3', fade * 0.92);
      pxLine(ctx, dx - 22, 18, dx, dy, 8 * Math.min(1, p * 2), '#f472b6', fade * 0.72);
      pxLine(ctx, dx - 22, 18, dx, dy, 3, '#fdf2f8', fade);
      pxBurst(ctx, dx, dy, p, 14, 28, ['#fdf2f8', '#f9a8d4', '#f472b6'], seed, 3);
      break;
    }

    case 'geomancy': {
      for (let i = -3; i <= 3; i++) {
        const x = dx + i * 10;
        const h = 48 * Math.sin(Math.min(1, p * 1.4) * Math.PI);
        pxRect(ctx, x - 2, dy + 22 - h, 4, h, RAINBOW[(i + 3) % RAINBOW.length], fade * 0.86);
      }
      pxRing(ctx, dx, dy, 12 + p * 30, 3, '#fdf2f8', fade);
      break;
    }

    case 'sludge_splat': {
      const reach = Math.min(1, p * 1.85);
      const x = ax + (dx - ax) * reach;
      const y = ay + (dy - ay) * reach - Math.sin(reach * Math.PI) * 18;
      pxCircle(ctx, x, y, 8, '#a855f7', fade);
      if (p > 0.45) {
        pxBurst(ctx, dx, dy, (p - 0.45) / 0.55, 14, 28, ['#c084fc', '#9333ea', '#e879f9'], seed, 4);
      }
      break;
    }

    case 'judgment_pillars': {
      for (let i = -2; i <= 2; i++) {
        const delay = Math.abs(i) * 0.08;
        const jp = Math.max(0, Math.min(1, (p - delay) * 1.6));
        if (jp <= 0) continue;
        const x = dx + i * 14;
        pxRect(ctx, x - 3, 0, 6, (dy + 18) * jp, baseColor, fade * 0.85);
        pxRect(ctx, x - 1, 0, 2, (dy + 18) * jp, '#fefce8', fade);
      }
      pxBurst(ctx, dx, dy, p, 18, 36, ['#fefce8', '#facc15', baseColor], seed, 3);
      break;
    }

    case 'speed_dash': {
      const reach = Math.min(1, p * 2.6);
      for (let i = 0; i < 4; i++) {
        const off = (i - 1.5) * 6;
        pxLine(ctx, ax + off, ay - off, ax + (dx - ax) * reach + off, ay + (dy - ay) * reach - off, 3, i % 2 === 0 ? '#ffffff' : baseColor, fade);
      }
      pxBurst(ctx, dx, dy, p, 10, 24, ['#ffffff', baseColor], seed, 3);
      break;
    }

    case 'aero_vortex': {
      for (let i = 0; i < 4; i++) {
        const rp = (p * 1.3 + i * 0.2) % 1;
        pxRing(ctx, dx, dy - 8 + i * 6, 8 + rp * 26, 3, i % 2 === 0 ? '#e0f2fe' : '#7dd3fc', (1 - rp) * 0.9);
      }
      pxLine(ctx, ax, ay, dx, dy, 5, '#bae6fd', fade * 0.75);
      break;
    }

    case 'struggle_hit': {
      pxBurst(ctx, dx, dy, p, 8, 20, ['#e2e8f0', '#94a3b8'], seed, 3);
      break;
    }

    case 'giga_impact':
    default: {
      pxRing(ctx, dx, dy, 8 + p * 36 * scale, 4, baseColor, fade);
      pxStar(ctx, dx, dy, 16 * Math.sin(p * Math.PI) * scale, '#fef08a', fade);
      pxBurst(ctx, dx, dy, p, 12 + tier * 3, 30, ['#ffffff', '#fef08a', baseColor], seed, 3);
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
}: BattleFxCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const style = resolveMoveVfxStyle(moveId, moveType);
  const color = TYPE_META[moveType]?.color ?? '#f8fafc';
  const isSig = Boolean(moveId?.startsWith('sig_')) || isRage;
  const tier = isRage || isSig || movePower >= 120 ? 4 : movePower >= 96 ? 3 : movePower >= 70 ? 2 : 1;
  const durationMs = tier >= 4 ? 720 : tier === 3 ? 620 : tier === 2 ? 520 : 440;

  useEffect(() => {
    if (reducedVfx) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const atk = target === 'enemy' ? PLAYER_PT : ENEMY_PT;
    const def = target === 'enemy' ? ENEMY_PT : PLAYER_PT;
    const start = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      ctx.clearRect(0, 0, CW, CH);
      drawMoveEffect(ctx, style, p, atk.x, atk.y, def.x, def.y, tier, color, seq * 13 + 7);
      if (p < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, CW, CH);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, CW, CH);
    };
  }, [seq, style, target, color, tier, durationMs, reducedVfx]);

  const targetAnchorClass = target === 'enemy' ? 'right-12 top-16' : 'left-12 bottom-20';
  const attackerAnchorClass = target === 'enemy' ? 'left-12 bottom-20' : 'right-12 top-16';

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-2xl">
      {!reducedVfx && (
        <canvas
          ref={canvasRef}
          width={CW}
          height={CH}
          className="absolute inset-0 w-full h-full pixelated"
        />
      )}

      {typeof damage === 'number' && damage > 0 && (
        <div
          className={`absolute ${targetAnchorClass} vfx-float-dmg flex flex-col items-center whitespace-nowrap`}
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
              color: isCrit ? '#fde047' : eff >= 1.5 ? '#fbbf24' : eff <= 0.5 ? '#cbd5e1' : '#ffffff',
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

      {heal > 0 && (
        <div
          className={`absolute ${attackerAnchorClass} vfx-float-dmg flex flex-col items-center whitespace-nowrap`}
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
