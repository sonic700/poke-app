export type PokemonType =
  | 'normal'
  | 'fire'
  | 'water'
  | 'electric'
  | 'grass'
  | 'ice'
  | 'fighting'
  | 'poison'
  | 'ground'
  | 'flying'
  | 'psychic'
  | 'bug'
  | 'rock'
  | 'ghost'
  | 'dragon'
  | 'dark'
  | 'steel'
  | 'fairy';

export type RegionId = 'kanto' | 'johto' | 'hoenn' | 'sinnoh' | 'unova' | 'kalos' | 'alola';

export type WeatherType = 'clear' | 'rain' | 'thunderstorm' | 'gale' | 'blizzard' | 'sandstorm';

export type BallId = 'poke' | 'great' | 'ultra' | 'dusk' | 'timer' | 'master';

export type BerryId = 'razz' | 'golden_razz' | 'nanab' | 'enigma' | 'starf' | 'lucky_egg';

export type UpgradeId =
  | 'catch_charm'
  | 'shiny_charm'
  | 'exp_share'
  | 'battle_speed'
  | 'ball_saver'
  | 'raid_power';

export type HeldItemId =
  | 'life_orb'
  | 'choice_band'
  | 'choice_specs'
  | 'leftovers'
  | 'amulet_coin'
  | 'focus_sash'
  | 'expert_belt'
  | 'quick_claw'
  | 'lucky_egg_item';

export type StatTuple = [number, number, number, number, number, number];

export type NatureId =
  | 'hardy'
  | 'lonely'
  | 'brave'
  | 'adamant'
  | 'naughty'
  | 'bold'
  | 'docile'
  | 'relaxed'
  | 'impish'
  | 'lax'
  | 'timid'
  | 'hasty'
  | 'serious'
  | 'jolly'
  | 'naive'
  | 'modest'
  | 'mild'
  | 'quiet'
  | 'bashful'
  | 'rash'
  | 'calm'
  | 'gentle'
  | 'sassy'
  | 'careful'
  | 'quirky';

export interface OwnedPokemon {
  uid: string;
  speciesId: number;
  level: number;
  exp: number;
  shiny: boolean;
  /** Cosmetic override: when true on a shiny Pokémon, render normal colors while retaining full +10% shiny stats */
  useNormalVisual?: boolean;
  /** Fusion star rank 1..10 (gained automatically when catching duplicates!) */
  stars: number;
  /** Equipped Mega Stone ID (only 1 Mega allowed in active party of 6!) */
  megaId: string | null;
  /** Active special form ID (Arceus plates, Kyurem fusions, Rotom appliances, etc.; does NOT use Mega slot!) */
  formId?: string | null;
  /** Supreme Gem enhancement rank for Legendary Megas (0..5) */
  supremeRank: number;
  /** Gem Rank enhancement (0..5, authentic 1.15^rank all stats) */
  gemRank?: number;
  /** Pokéblock / Taste points [atk, def, spa, spd, spe], 0..25 each, max 2 raised stats */
  tastePoints?: [number, number, number, number, number];
  caughtAt: number;
  caughtRegion: RegionId;
  locked: boolean;
  heldItem?: HeldItemId | null;
  pokerus?: boolean;
  nature?: NatureId;
  ivs?: StatTuple;
  evs?: StatTuple;
  /** When true, wild battles won't automatically add EVs (manual vitamins still work) */
  evLocked?: boolean;
}

export interface RaidJumpTarget {
  tab: 'legendary' | 'mega' | 'world_boss' | 'tower' | 'elite';
  raidId?: string;
  megaId?: string;
}

export interface EnemyUnit {
  speciesId: number;
  name: string;
  types: PokemonType[];
  level: number;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  spAttack?: number;
  spDefense?: number;
  speed: number;
  shiny: boolean;
  megaId?: string | null;
  formId?: string | null;
  isLegendary: boolean;
  isMythical: boolean;
  catchRate: number;
  /** Label e.g. '野生' / '道馆馆主·小刚' / '四天王·科拿' / '传说团体战' */
  tag: string;
}

export type StatusCondition = 'burn' | 'paralyze' | 'poison' | 'freeze' | 'sleep';

export type BattleKind =
  | 'wild'
  | 'gym'
  | 'league'
  | 'raid_legendary'
  | 'raid_mega'
  | 'raid_shiny'
  | 'elite';

export interface FarmLoopRaid {
  kind: 'raid_legendary' | 'raid_mega' | 'raid_shiny';
  raidId: string;
  tier?: number;
  autoClimbTier?: boolean;
}

export interface ActiveBattle {
  id: string;
  kind: BattleKind;
  title: string;
  routeId?: string;
  gymId?: string;
  raidId?: string;
  shinyRaidId?: string;
  eliteChallengeId?: string;
  playerStatus?: StatusCondition | null;
  enemyStatus?: StatusCondition | null;
  /** Multi-Pokémon queue for Gym / League battles */
  enemyQueue: EnemyUnit[];
  enemyIndex: number;
  /** Current active party HP array aligned with state.partyUids */
  partyHp: number[];
  partyMaxHp: number[];
  activeSlot: number;
  elapsedMs: number;
  timeLimitMs: number;
  nextPlayerAttackMs: number;
  nextEnemyAttackMs: number;
  /** Capture animation phase when a wild / legendary enemy is defeated */
  capturePhase: null | {
    ballId: BallId;
    chancePct: number;
    shakesLeft: number;
    timerMs: number;
    result: 'shaking' | 'caught' | 'escaped';
    wasNewDex: boolean;
    wasFusion: boolean;
  };
  lastEffectText?: string;
  lastEffectColor?: string;
  lastPlayerHitAt?: number;
  lastEnemyHitAt?: number;
  rewardSummary?: string;
  pausedForShiny?: boolean;
  zeroDamageStreak?: number;
  raidTier?: number;
  bossRage?: number;
  bossRageMoveName?: string;
  isHorde?: boolean;
  lastMoveType?: PokemonType;
  lastMoveId?: string;
  lastMoveName?: string;
  lastMovePower?: number;
  lastMoveDamage?: number;
  lastMoveEff?: number;
  lastMoveCrit?: boolean;
  lastMoveHeal?: number;
  lastMoveRage?: boolean;
  lastMoveTarget?: 'enemy' | 'player';
  lastMoveSeq?: number;
  victoryPhase?: null | {
    title: string;
    subtitle: string;
    rewardLine: string;
    timerMs: number;
    nextGymId?: string | null;
  };
}

export interface LogEntry {
  id: string;
  ts: number;
  kind: 'catch' | 'shiny' | 'battle' | 'gym' | 'raid' | 'evolve' | 'system';
  text: string;
}

export interface OfflineReport {
  elapsedSec: number;
  battlesWon: number;
  caughtCount: number;
  newDexCount: number;
  shiniesFound: number;
  coinsGained: number;
  stardustGained: number;
  expPerParty: number;
  notableNames: string[];
  modeLabel?: string;
  caughtSpecies?: Array<{
    speciesId: number;
    name: string;
    count: number;
    shinyCount: number;
    isNew: boolean;
  }>;
  partyLevelUps?: Array<{
    speciesId: number;
    name: string;
    fromLv: number;
    toLv: number;
  }>;
  daycareCandies?: number;
  factoryCandies?: number;
  eggsGained?: number;
  expeditionsReady?: number;
  settledAt?: number;
}

export interface AutoCatchSettings {
  enabled: boolean;
  catchUncaught: boolean;
  catchDuplicates: boolean;
  alwaysCatchShiny: boolean;
  alwaysCatchLegendary: boolean;
  autoEvolve: boolean;
  preferredBall: BallId;
  rareBall: BallId;
  autoBuyBalls?: boolean;
  autoBuyReserveCoins?: number;
  autoDexCruise?: boolean;
}

export interface DailyProgress {
  dateKey: string;
  battlesWon: number;
  catches: number;
  raidsWon: number;
  berriesUsed: number;
  gymsWon: number;
}

export interface WonderTradeRecord {
  id: string;
  ts: number;
  sentSpeciesId: number;
  sentShiny: boolean;
  sentLevel: number;
  receivedSpeciesId: number;
  receivedShiny: boolean;
  receivedLevel: number;
  partnerName: string;
  partnerRegion: string;
  wasNewDex: boolean;
  wasFusion: boolean;
  tier: 'normal' | 'premium';
}

export interface TradeMarketOrder {
  id: string;
  pool: 'normal' | 'shiny';
  offerSpeciesId: number;
  offerQty: number;
  wantSpeciesId: number;
  partnerName: string;
  partnerRegion: string;
  createdAt: number;
  durationMs: number;
  elapsedMs: number;
  completed: boolean;
}

export type EggKind = 'normal' | 'baby' | 'rare' | 'shiny';

export interface EggItem {
  id: string;
  kind: EggKind;
  speciesId: number;
  steps: number;
  stepsRequired: number;
  createdAt: number;
  guaranteedShiny: boolean;
}

export type DaycareRotateMode = 'none' | 'on_cap_or_max_star' | 'every_3_eggs';

export interface DaycareState {
  slotUids: string[];
  unlockedSlots?: number;
  dittoUid?: string | null;
  helperUids?: string[];
  queueUids?: string[];
  autoFillSlots?: boolean;
  autoHatchEggs?: boolean;
  rotateMode?: DaycareRotateMode;
  eggsLaidByUid?: Record<string, number>;
  interactions?: number;
  manaphyClaimedTier?: number;
  candyTimersMs?: Record<string, number>;
  eggProgressBattles: number;
  eggs: EggItem[];
  totalHatched: number;
}

export interface SafariEncounter {
  speciesId: number;
  level: number;
  shiny: boolean;
  catchPct: number;
  fleePct: number;
  baitCount: number;
  mudCount: number;
}

export interface SafariRunState {
  regionId: RegionId;
  ballsLeft: number;
  encounter: SafariEncounter;
  caughtList: Array<{ speciesId: number; shiny: boolean; level: number; wasNewDex: boolean }>;
  lastMessage: string;
}

export interface SafariState {
  freePassesDateKey: string;
  freePassesLeft: number;
  activeRun: SafariRunState | null;
  totalSafariCatches: number;
}

export interface BattleTowerRunState {
  floor: number;
  rosterUids: string[];
  rosterHp: Record<string, number>;
  emergencyHealUsed: boolean;
  lastLog: string;
}

export interface BattleTowerState {
  bp: number;
  bestFloor: number;
  weekKey?: string;
  weeklyBestFloor?: number;
  claimedMilestones: number[];
  activeRun: BattleTowerRunState | null;
}

export interface WorldBossState {
  dateKey: string;
  plateType: PokemonType;
  shieldMax: number;
  shieldHp: number;
  attacksUsedToday: number;
  usedPokemonUidsToday: string[];
  shieldBroken: boolean;
  caughtToday: boolean;
  captureThrowsToday: number;
  totalShieldsBroken: number;
  lastBattleLog?: string;
  phase?: 1 | 2;
  secondPlateType?: PokemonType;
  secondShieldMax?: number;
  secondShieldHp?: number;
  secondShieldBroken?: boolean;
  arceusEliteCleared?: number;
}

export interface EliteState {
  clearedChallengeIds: string[];
  highestTierCleared: number;
}

export interface UndergroundTile {
  revealed: boolean;
  reward: 'empty' | 'coins' | 'stardust' | 'fossil' | 'candy' | 'item' | 'gem';
  fossilId?: string;
  claimed?: boolean;
}

export interface UndergroundExpeditionRun {
  id: string;
  routeId: string;
  partyUids: string[];
  startedAt: number;
  durationMs: number;
  elapsedMs: number;
  completed: boolean;
}

export type GeodeTier = 'common' | 'rare' | 'radiant' | 'legendary' | 'supreme';
export type TimeOfDay = 'morning' | 'day' | 'night';

export interface UndergroundGemOffer {
  id: string;
  itemKind: 'legendaryGem' | 'supremeGem' | 'rareCandy' | 'geode_rare' | 'geode_supreme';
  label: string;
  costShards: number;
  bought?: boolean;
}

export interface UndergroundState {
  energy: number;
  energyCooldownMs: number;
  layer: number;
  grid: UndergroundTile[];
  fossils: Record<string, number>;
  gemShards?: number;
  legendaryGems?: number;
  geodes?: Partial<Record<GeodeTier, number>>;
  arceusPlates?: PokemonType[];
  themeOverrideId?: string | null;
  gemShopOffers?: UndergroundGemOffer[];
  gemShopRefreshSlot?: number;
  totalDigs: number;
  totalRevived: number;
  expeditions?: UndergroundExpeditionRun[];
  autoRepeatExpeditions?: boolean;
}

export interface TrainerProfileState {
  avatarId: string;
  borderId: string;
}

export interface CandyFactoryState {
  speedLevel: number;
  storageLevel: number;
  rareCandies: number;
  expCandies: number;
  expCandiesS?: number;
  expCandiesM?: number;
  expCandiesXL?: number;
  expCandiesBig?: number;
  candyRunBestFloor?: number;
  candyRunCurrentFloor?: number;
  blocBossDateKey?: string;
  blocBossClearsToday?: number;
  rainbowPokeblocks?: number;
  progressMs: number;
  totalProduced: number;
}

export interface GameCornerState {
  tokens: number;
  totalSpins: number;
  jackpotsWon: number;
  lastReels: string[];
  lastPayout: number;
  lastMessage: string;
  pusherCoins?: number;
  pusherMeter?: number;
  totalPachinkoDrops?: number;
  totalPusherDrops?: number;
}

export interface TeamPreset {
  id: string;
  name: string;
  partyUids: string[];
  pinnedPartyUids: string[];
  buddyUid: string | null;
  megaByUid: Record<string, string | null>;
  formByUid: Record<string, string | null>;
  heldItemByUid: Record<string, HeldItemId | null>;
  savedAt: number;
}

export interface HuntingState {
  speciesId: number | null;
  chain: number;
  bestChain: number;
}

export interface RecentCatchRecord {
  speciesId: number;
  shiny: boolean;
  formId?: string | null;
  megaId?: string | null;
  wasNewDex: boolean;
  wasFusion: boolean;
  ts: number;
}

export interface BattleTelemetryState {
  startedAt: number;
  battlesWon: number;
  catches: number;
  shinies: number;
  coinsEarned: number;
  expEarned: number;
  damageByUid: Record<string, number>;
  recentCatches: RecentCatchRecord[];
}

export type CelebrityGiftKind = 'berry' | 'candy' | 'stardust';

export interface CelebrityProgress {
  affinityExp: number;
  level: number;
  giftedToday: number;
  lastDateKey: string;
  chattedDateKey?: string;
  assistUsedDateKey?: string;
}

export interface BossBattleRecord {
  id: string;
  ts: number;
  kind: BattleKind;
  title: string;
  won: boolean;
  durationMs: number;
  mvpName?: string;
  mvpSpeciesId?: number;
  mvpDamage?: number;
}

export interface CelebrityState {
  progress: Record<string, CelebrityProgress>;
  showcaseId: string | null;
  selectedOutfits?: Record<string, string>;
  dailyGiftsClaimedDateKey?: string;
  activeAssist?: {
    celebrityId: string;
    remainingBattles: number;
  } | null;
}

export interface GameState {
  version: number;
  trainerName: string;
  trainerProfile?: TrainerProfileState;
  hardcoreRegionLock?: boolean;
  starterChosen?: boolean;
  startedAt: number;
  lastTickAt: number;
  gameSpeed: 1 | 2;

  coins: number;
  stardust: number;
  raidTickets: number;
  supremeGems: number;

  activeRegionId: RegionId;
  activeRouteId: string;
  farmLoopGymId?: string | null;
  farmLoopRaid?: FarmLoopRaid | null;
  autoBuyRaidTickets?: boolean;
  weatherByRegion: Record<RegionId, WeatherType>;
  weatherTimerMs: number;

  /** Owned Pokémon collection (active party + unlimited PC box) */
  collection: OwnedPokemon[];
  /** Up to 6 UIDs forming the active party */
  partyUids: string[];
  /** Pinned active-party UIDs preserved by auto-team / tactical advisor */
  pinnedPartyUids?: string[];
  /** Optional Buddy UID (+30% EXP boost, iconic Poke'Catch mechanic!) */
  buddyUid: string | null;

  /** Pokédex tracking: speciesId -> { caught, shinyCaught, seen, count } */
  pokedex: Record<number, { seen: boolean; caught: boolean; shinyCaught: boolean; count: number }>;

  /** Defeated Gym IDs (each lifts the Level Cap!) and Cleared Region League IDs */
  defeatedGymIds: string[];
  clearedRegions: RegionId[];
  /** Unlocked Mega Stone IDs */
  ownedMegaStones: string[];
  /** Highest cleared raid tier per raidId (-1/absent=uncleared, 0=Normal, 1..5=Elite I..V) */
  raidTierCleared?: Record<string, number>;
  /** Raid Master Ball pity gauge (0..100; +5 per failed raid catch, 100 = next raid catch guaranteed 100%!) */
  raidMasterGauge?: number;
  /** Up to 5 saved team presets (party + Mega + Special Form + Held Items + Pins + Buddy) */
  teamPresets?: TeamPreset[];
  /** Active wild Shiny Chain hunting target */
  hunting?: HuntingState;
  /** Live session battle telemetry & DPS tracker */
  telemetry?: BattleTelemetryState;
  /** Celebrity Dex, affinity bond levels, showcase companion & ace assist */
  celebrities?: CelebrityState;

  /** Inventory */
  balls: Record<BallId, number>;
  berries: Record<BerryId, number>;
  activeBerry: BerryId | null;
  activeBerryRemaining: number;
  upgrades: Record<UpgradeId, number>;

  autoCatch: AutoCatchSettings;
  battle: ActiveBattle | null;
  raidCooldownMs: number;
  raidRotationSeed: number;
  wonderTradeCharges: number;
  wonderTradeCooldownMs: number;
  wonderTradePity: number;
  wonderTradeHistory: WonderTradeRecord[];
  tradeCopies?: Record<number, number>;
  tradeShinyCopies?: Record<number, number>;
  tradeMarketOrders?: TradeMarketOrder[];
  tradeWishlist?: number[];

  daycare: DaycareState;
  safari: SafariState;
  battleTower: BattleTowerState;
  worldBoss?: WorldBossState;
  elite: EliteState;
  heldItems: Partial<Record<HeldItemId, number>>;
  underground: UndergroundState;
  candyFactory: CandyFactoryState;
  gameCorner: GameCornerState;

  stats: {
    totalBattles: number;
    totalCaught: number;
    totalShinies: number;
    totalRaidsWon: number;
    totalWonderTrades?: number;
  };
  daily?: DailyProgress;
  claimedMissions?: string[];

  logs: LogEntry[];
  bossHistory?: BossBattleRecord[];
  pendingOfflineReport: OfflineReport | null;
  lastOfflineReport?: OfflineReport | null;
  autoRefillBerry?: boolean;
  autoBuyBerry?: boolean;
  reducedBattleVfx?: boolean;
  claimedLeagueShinyEggs?: RegionId[];
  migratedToV5?: boolean;
  jirachiWishDateKey?: string;
  buddyKoCount?: number;
  buddyKoUid?: string | null;
  zygardeCells?: number;
  spiritombSouls?: number;
  roamingEncounter?: { speciesId: number; regionId: RegionId; expiresAt: number } | null;
  soundEnabled: boolean;
  soundVolume: number;
}
