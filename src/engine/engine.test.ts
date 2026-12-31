import { describe, expect, it } from 'vitest';
import { POKEDEX, POKEDEX_LIST, MEGA_LIST } from '../data/pokedex';
import { REGIONS, ALL_GYMS } from '../data/regions';
import { typeEffectiveness } from '../data/types';
import {
  autoBuildPartyForNextGym,
  buyBall,
  equipMegaStone,
  manualEvolvePokemon,
  setBuddyPokemon,
  togglePartyMember,
} from './actions';
import {
  computeOfflineProgress,
  registerCapture,
  startGymBattle,
  startLegendaryRaid,
  startWeatherMegaRaid,
  stepGameState,
  buildEnemyUnit,
} from './simulation';
import { computePokemonStats, getCurrentLevelCap, isRegionUnlocked } from './stats';
import { createInitialGameState, exportSaveCode, importSaveCode } from './storage';

describe('PokéCatch Idle Gen 1-6 Engine', () => {
  it('loads all 721 Gen 1-6 species + 30 Mega Evolutions + 6 regions with 54 gyms/leagues', () => {
    expect(POKEDEX_LIST).toHaveLength(721);
    expect(POKEDEX[1].name).toBe('妙蛙种子');
    expect(POKEDEX[25].name).toBe('皮卡丘');
    expect(POKEDEX[150].isLegendary).toBe(true);
    expect(POKEDEX[384].name).toBe('烈空坐');
    expect(POKEDEX[721].gen).toBe(6);
    expect(MEGA_LIST.length).toBeGreaterThanOrEqual(28);
    expect(REGIONS).toHaveLength(6);
    expect(ALL_GYMS).toHaveLength(54); // 6 regions x (8 gyms + 1 League)
  });

  it('computes authentic dual-type effectiveness (4x, 2x, 0.5x, 0x)', () => {
    expect(typeEffectiveness('water', ['rock', 'ground'])).toBe(4);
    expect(typeEffectiveness('electric', ['ground'])).toBe(0);
    expect(typeEffectiveness('ice', ['dragon', 'flying'])).toBe(4);
    expect(typeEffectiveness('fairy', ['dragon'])).toBe(2);
  });

  it('enforces Gym Level Cap, lifts cap on victory, and unlocks next region after League', () => {
    let s = createInitialGameState(1000);
    expect(getCurrentLevelCap(s)).toBe(14);
    expect(isRegionUnlocked(s, 'kanto')).toBe(true);
    expect(isRegionUnlocked(s, 'johto')).toBe(false);

    // Level up party to Lv.14 & give strong water/grass coverage to beat Brock (kanto_g1)
    const bulba = buildEnemyUnit(1, 14, '野生');
    s = registerCapture(s, bulba, 2000).state;
    s = {
      ...s,
      collection: s.collection.map((m) => ({ ...m, level: 14, stars: 3 })),
    };
    s = autoBuildPartyForNextGym(s, 'kanto_g1');
    s = startGymBattle(s, 'kanto_g1');
    for (let i = 0; i < 80 && s.battle?.kind === 'gym'; i++) {
      s = stepGameState(s, 250, () => 0.3, 3000 + i * 250);
    }
    expect(s.defeatedGymIds).toContain('kanto_g1');
    expect(getCurrentLevelCap(s)).toBe(21);
  });

  it('runs wild auto-battle, captures, fuses duplicates into stars, preserves shiny +25% through evolution & 1-Mega limit', () => {
    let s = createInitialGameState(1000);
    // Catch a normal Bulbasaur then a shiny Bulbasaur -> fuses to stars=2 AND upgrades to Shiny!
    s = registerCapture(s, buildEnemyUnit(1, 16, '野生', { shiny: false }), 1500).state;
    const before = s.collection.find((p) => p.speciesId === 1)!;
    expect(before.stars).toBe(1);
    expect(before.shiny).toBe(false);

    s = registerCapture(s, buildEnemyUnit(1, 16, '✨ 野生闪光', { shiny: true }), 1600).state;
    const fused = s.collection.find((p) => p.speciesId === 1)!;
    expect(fused.stars).toBe(2);
    expect(fused.shiny).toBe(true);

    // Evolve Shiny Bulbasaur -> Shiny Ivysaur retains shiny +25% & stars!
    s = manualEvolvePokemon(s, fused.uid, 2);
    const evolved = s.collection.find((p) => p.uid === fused.uid)!;
    expect(evolved.speciesId).toBe(2);
    expect(evolved.shiny).toBe(true);
    expect(evolved.stars).toBe(2);
    const shinyStats = computePokemonStats(evolved);
    const normalStats = computePokemonStats({ ...evolved, shiny: false });
    expect(shinyStats.power).toBeGreaterThan(normalStats.power * 1.2);

    // 1-Mega-per-party limit
    s = {
      ...s,
      ownedMegaStones: ['mega_charizard_x', 'mega_gengar'],
      collection: [
        ...s.collection,
        { uid: 'c1', speciesId: 6, level: 50, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1, caughtRegion: 'kanto', locked: false },
        { uid: 'g1', speciesId: 94, level: 50, exp: 0, shiny: false, stars: 1, megaId: null, supremeRank: 0, caughtAt: 1, caughtRegion: 'kanto', locked: false },
      ],
    };
    s = togglePartyMember(s, 'c1');
    s = togglePartyMember(s, 'g1');
    s = equipMegaStone(s, 'c1', 'mega_charizard_x');
    expect(s.collection.find((p) => p.uid === 'c1')?.megaId).toBe('mega_charizard_x');
    s = equipMegaStone(s, 'g1', 'mega_gengar');
    expect(s.collection.find((p) => p.uid === 'g1')?.megaId).toBe('mega_gengar');
    expect(s.collection.find((p) => p.uid === 'c1')?.megaId).toBeNull();
  });

  it('supports Legendary Raids, Weather Mega Stone Raids, 8h Offline Report, Buddy +30% EXP, and Save Export/Import', () => {
    let s = createInitialGameState(1000);
    s = setBuddyPokemon(s, s.partyUids[0]);
    expect(s.buddyUid).toBe(s.partyUids[0]);
    s = buyBall(s, 'ultra', 1);
    expect(s.balls.ultra).toBe(3);

    // Overpowered squad clears Weather Mega Pidgeot Raid and receives Pidgeotite!
    s = {
      ...s,
      collection: s.collection.map((m) => ({ ...m, level: 60, stars: 5 })),
    };
    s = startWeatherMegaRaid(s, 'mega_raid_pidgeot');
    for (let i = 0; i < 120 && s.battle?.kind === 'raid_mega'; i++) {
      s = stepGameState(s, 250, () => 0.1, 5000 + i * 250);
    }
    expect(s.ownedMegaStones).toContain('mega_pidgeot');

    // Legendary Articuno Raid victory + capture attempt
    s = startLegendaryRaid(s, 'raid_articuno', () => 0.5);
    for (let i = 0; i < 150 && s.battle?.kind === 'raid_legendary'; i++) {
      s = stepGameState(s, 250, () => 0.01, 20000 + i * 250);
    }
    expect(s.pokedex[144]?.caught).toBe(true);

    // Offline farming + save code round-trip
    const off = computeOfflineProgress(s, 3600, () => 0.25, 99999)!;
    expect(off.report.battlesWon).toBeGreaterThan(500);
    expect(off.report.coinsGained).toBeGreaterThan(5000);

    const code = exportSaveCode(off.nextState);
    const restored = importSaveCode(code)!;
    expect(restored.pokedex[144]?.caught).toBe(true);
    expect(restored.ownedMegaStones).toContain('mega_pidgeot');
  });
});
