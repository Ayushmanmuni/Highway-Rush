import {
  ActivePhenomenonId,
  BikeClassId,
  BikeSpec,
  BiomeId,
  GameMode,
  LiveryId,
  LiverySpec,
  PhenomenonSpec,
  RoadZoneId,
  SeasonId,
  SeasonSpec,
  UpgradeStatKey,
  WeatherPhenomenonId,
  ZoneDefinition,
} from './types';

export const BIKE_SPECS: Record<BikeClassId, BikeSpec> = {
  commuter: {
    id: 'commuter',
    category: 'bike',
    name: 'Commuter 150',
    subtitle: 'Nimble 5-speed street-fighter built for tight bazaar gaps & daily chaos',
    displacement: '149 cc',
    gears: 5,
    topSpeedKmh: 132,
    boostSpeedKmh: 152,
    accelProfile: 1.0,
    handling: 11.2,
    maxHealth: 105,
    slipstreamGain: 32,
    bodyColor: 0xd94626,
    accentColor: 0xf59e0b,
    leanMaxRad: 0.48,
    halfWidth: 0.42,
    halfLength: 1.05,
    engineBaseHz: 68,
    engineCharacter: 'commuter',
    statBars: {
      speed: 64,
      handling: 94,
      durability: 74,
      draft: 85,
    },
  },
  cruiser: {
    id: 'cruiser',
    category: 'bike',
    name: 'Highway Cruiser 350',
    subtitle: 'Heavy 5-speed iron thumper with strong low-end torque & impact resilience',
    displacement: '349 cc',
    gears: 5,
    topSpeedKmh: 156,
    boostSpeedKmh: 178,
    accelProfile: 0.94,
    handling: 8.6,
    maxHealth: 140,
    slipstreamGain: 26,
    bodyColor: 0x1e3a5f,
    accentColor: 0xe2e8f0,
    leanMaxRad: 0.38,
    halfWidth: 0.46,
    halfLength: 1.15,
    engineBaseHz: 46,
    engineCharacter: 'cruiser',
    statBars: {
      speed: 76,
      handling: 72,
      durability: 92,
      draft: 70,
    },
  },
  sport: {
    id: 'sport',
    category: 'bike',
    name: 'Track Sport 600',
    subtitle: '6-speed supersport engineered to break 195+ km/h on open National Highways',
    displacement: '599 cc',
    gears: 6,
    topSpeedKmh: 198,
    boostSpeedKmh: 226,
    accelProfile: 1.08,
    handling: 10.2,
    maxHealth: 85,
    slipstreamGain: 40,
    bodyColor: 0xeab308,
    accentColor: 0x0f172a,
    leanMaxRad: 0.54,
    halfWidth: 0.44,
    halfLength: 1.08,
    engineBaseHz: 94,
    engineCharacter: 'sport',
    statBars: {
      speed: 92,
      handling: 86,
      durability: 60,
      draft: 96,
    },
  },
  superbike: {
    id: 'superbike',
    category: 'bike',
    name: 'Apex Litre 1000R',
    subtitle: 'Track-bred 998 cc twin-spar superbike with blistering top-end & aero winglets',
    displacement: '998 cc',
    gears: 6,
    topSpeedKmh: 228,
    boostSpeedKmh: 258,
    accelProfile: 1.16,
    handling: 10.6,
    maxHealth: 90,
    slipstreamGain: 44,
    bodyColor: 0xdc2626,
    accentColor: 0xf8fafc,
    leanMaxRad: 0.5585,
    halfWidth: 0.45,
    halfLength: 1.1,
    engineBaseHz: 106,
    engineCharacter: 'sport',
    statBars: {
      speed: 100,
      handling: 90,
      durability: 64,
      draft: 100,
    },
  },
  hatch_gt: {
    id: 'hatch_gt',
    category: 'car',
    name: 'Swift GT Turbo',
    subtitle: 'Compact 5-speed hot-hatchback tuned for nimble city & ghat apex carving',
    displacement: '1.2L Turbo',
    gears: 5,
    topSpeedKmh: 168,
    boostSpeedKmh: 194,
    accelProfile: 1.02,
    handling: 9.8,
    maxHealth: 165,
    slipstreamGain: 30,
    bodyColor: 0x0284c7,
    accentColor: 0xf8fafc,
    leanMaxRad: 0.045,
    halfWidth: 0.88,
    halfLength: 1.92,
    engineBaseHz: 62,
    engineCharacter: 'commuter',
    statBars: {
      speed: 82,
      handling: 84,
      durability: 88,
      draft: 76,
    },
  },
  sedan_turbo: {
    id: 'sedan_turbo',
    category: 'car',
    name: 'Vento RS Sedan',
    subtitle: 'Sleek 6-speed expressway sport sedan with planted aerodynamics & high cruise speed',
    displacement: '1.5L TSI',
    gears: 6,
    topSpeedKmh: 204,
    boostSpeedKmh: 232,
    accelProfile: 1.08,
    handling: 9.0,
    maxHealth: 175,
    slipstreamGain: 34,
    bodyColor: 0xf8fafc,
    accentColor: 0x0f172a,
    leanMaxRad: 0.035,
    halfWidth: 0.92,
    halfLength: 2.15,
    engineBaseHz: 74,
    engineCharacter: 'sport',
    statBars: {
      speed: 95,
      handling: 78,
      durability: 92,
      draft: 84,
    },
  },
  suv_4x4: {
    id: 'suv_4x4',
    category: 'car',
    name: 'Ghat Scorpio 4x4',
    subtitle: 'Armored ladder-frame SUV that shrugs off ghat grades, wind gusts & traffic scrapes',
    displacement: '2.2L mHawk',
    gears: 6,
    topSpeedKmh: 180,
    boostSpeedKmh: 204,
    accelProfile: 0.98,
    handling: 8.1,
    maxHealth: 220,
    slipstreamGain: 24,
    bodyColor: 0x1f2937,
    accentColor: 0xd97706,
    leanMaxRad: 0.055,
    halfWidth: 0.98,
    halfLength: 2.22,
    engineBaseHz: 44,
    engineCharacter: 'cruiser',
    statBars: {
      speed: 86,
      handling: 68,
      durability: 100,
      draft: 66,
    },
  },
};

export const BIKE_ORDER: BikeClassId[] = [
  'commuter',
  'cruiser',
  'sport',
  'superbike',
  'hatch_gt',
  'sedan_turbo',
  'suv_4x4',
];

export const MOTORCYCLE_IDS: BikeClassId[] = ['commuter', 'cruiser', 'sport', 'superbike'];
export const CAR_IDS: BikeClassId[] = ['hatch_gt', 'sedan_turbo', 'suv_4x4'];

export const GAME_MODE_META: Record<
  GameMode,
  { id: GameMode; name: string; tagline: string }
> = {
  stage: {
    id: 'stage',
    name: 'Stage Race',
    tagline: 'Cross the finish arch top 3 to advance stage & win ₹ bonus',
  },
  endless: {
    id: 'endless',
    name: 'Endless Rush',
    tagline: 'Endless Indian highways · 1.5 km checkpoints restore HP & ₹',
  },
  time_attack: {
    id: 'time_attack',
    name: '90s Sprint',
    tagline: 'Thread traffic for maximum distance & combo before 00:00',
  },
};

export const GAME_MODE_ORDER: GameMode[] = ['stage', 'endless', 'time_attack'];

export const TIME_ATTACK_DURATION_SEC = 90;

export function getStageTargetMeters(stage: number): number {
  return 2200 + Math.max(0, stage - 1) * 650;
}

export const LIVERY_ORDER: LiveryId[] = ['factory', 'saffron', 'obsidian', 'monsoon', 'alpine'];

export const LIVERIES: Record<LiveryId, LiverySpec> = {
  factory: { id: 'factory', name: 'Factory Stock', bodyColor: 0xd94626, swatchHex: '#d94626', cost: 0 },
  saffron: { id: 'saffron', name: 'Saffron Blaze', bodyColor: 0xea580c, swatchHex: '#ea580c', cost: 350 },
  obsidian: { id: 'obsidian', name: 'Midnight Carbon', bodyColor: 0x18181b, swatchHex: '#27272a', cost: 500 },
  monsoon: { id: 'monsoon', name: 'Monsoon Teal', bodyColor: 0x0284c7, swatchHex: '#0284c7', cost: 650 },
  alpine: { id: 'alpine', name: 'Himalayan Pearl', bodyColor: 0xe2e8f0, swatchHex: '#e2e8f0', cost: 800 },
};

export const UPGRADE_MAX_LEVEL = 4;

export const UPGRADE_DEFS: Record<
  UpgradeStatKey,
  { key: UpgradeStatKey; label: string; bonusDesc: string; baseCost: number; stepCost: number }
> = {
  engine: { key: 'engine', label: 'Engine', bonusDesc: '+6 km/h & Accel', baseCost: 300, stepCost: 260 },
  handling: { key: 'handling', label: 'Suspension', bonusDesc: '+7% Corner Grip', baseCost: 250, stepCost: 220 },
  brakes: { key: 'brakes', label: 'ABS Brakes', bonusDesc: '+10% Stopping Power', baseCost: 240, stepCost: 210 },
  armor: { key: 'armor', label: 'Frame Guard', bonusDesc: '+15 Max Health', baseCost: 280, stepCost: 240 },
};

export function getUpgradeCost(key: UpgradeStatKey, currentLevel: number): number {
  const def = UPGRADE_DEFS[key];
  return def.baseCost + currentLevel * def.stepCost;
}

export function getRiderLevelInfo(xp: number): {
  level: number;
  title: string;
  progressPct: number;
  xpIntoLevel: number;
  xpForNext: number;
} {
  const level = Math.floor(Math.sqrt(Math.max(0, xp) / 180)) + 1;
  const curThreshold = (level - 1) * (level - 1) * 180;
  const nextThreshold = level * level * 180;
  const xpIntoLevel = Math.max(0, xp - curThreshold);
  const xpForNext = Math.max(180, nextThreshold - curThreshold);
  const progressPct = Math.min(100, Math.round((xpIntoLevel / xpForNext) * 100));

  const titles = [
    'Street Rookie',
    'Highway Runner',
    'Ghat Striker',
    'Apex Rider',
    'Monsoon King',
    'NH-48 Legend',
  ];
  const title = titles[Math.min(titles.length - 1, Math.floor((level - 1) / 2))];
  return { level, title, progressPct, xpIntoLevel, xpForNext };
}

export const HORN_COOLDOWN_SEC = 0;
export const HIGH_BEAM_COOLDOWN_SEC = 2.5;

export const ZONE_SEQUENCE: RoadZoneId[] = [
  'national_highway',
  'state_highway',
  'district_road',
  'marketplace',
];

export const ZONE_DEFINITIONS: Record<RoadZoneId, ZoneDefinition> = {
  national_highway: {
    id: 'national_highway',
    name: 'National Highway',
    shortLabel: 'NH-48 · 4-Lane',
    alertText: 'Entering 4-Lane National Highway — Watch for Parked Trucks',
    roadHalfWidth: 9.2,
    hasMedian: true,
    hasOncoming: false,
    lengthMeters: 2200,
    trafficDensity: 0.72,
    curveScale: 0.85,
    speedLimitHint: 'High-Speed Corridor',
  },
  state_highway: {
    id: 'state_highway',
    name: 'State Highway',
    shortLabel: 'SH-17 · 2-Lane',
    alertText: 'Entering 2-Lane State Highway — Oncoming Traffic Ahead',
    roadHalfWidth: 6.4,
    hasMedian: false,
    hasOncoming: true,
    lengthMeters: 1800,
    trafficDensity: 0.85,
    curveScale: 1.15,
    speedLimitHint: 'Undivided 2-Way',
  },
  district_road: {
    id: 'district_road',
    name: 'District Road & Chowks',
    shortLabel: 'District · Chowks',
    alertText: 'Village Chowks Ahead — Slow Down for Speed Breakers, Cattle & Cross-Bikes',
    roadHalfWidth: 5.7,
    hasMedian: false,
    hasOncoming: true,
    lengthMeters: 1650,
    trafficDensity: 0.78,
    curveScale: 1.0,
    speedLimitHint: 'Unpainted Breakers',
  },
  marketplace: {
    id: 'marketplace',
    name: 'Crowded Marketplace',
    shortLabel: 'Bazaar · Narrow',
    alertText: 'Entering Crowded Bazaar — Brake & Weave Through Tight Gaps',
    roadHalfWidth: 4.7,
    hasMedian: false,
    hasOncoming: false,
    lengthMeters: 1400,
    trafficDensity: 1.0,
    curveScale: 0.55,
    speedLimitHint: 'Tight Weaving',
  },
};

export interface RivalTemplate {
  id: string;
  name: string;
  bikeClass: BikeClassId;
  color: number;
  cruiseKmh: number;
  spawnOffsetMeters: number;
  aggression: number;
}

export const RIVAL_TEMPLATES: RivalTemplate[] = [
  { id: 'r1', name: 'Kabir NH48', bikeClass: 'sport', color: 0x22c55e, cruiseKmh: 152, spawnOffsetMeters: 42, aggression: 0.96 },
  { id: 'r2', name: 'Vikram Apex', bikeClass: 'sport', color: 0x06b6d4, cruiseKmh: 144, spawnOffsetMeters: 28, aggression: 0.9 },
  { id: 'r3', name: 'Rhea Bullet', bikeClass: 'cruiser', color: 0xec4899, cruiseKmh: 136, spawnOffsetMeters: 16, aggression: 0.84 },
  { id: 'r4', name: 'Meera Drift', bikeClass: 'commuter', color: 0xf97316, cruiseKmh: 128, spawnOffsetMeters: 6, aggression: 0.82 },
  { id: 'r5', name: 'Arjun Chowk', bikeClass: 'commuter', color: 0xa855f7, cruiseKmh: 118, spawnOffsetMeters: -8, aggression: 0.8 },
];

export const START_HOUR_24 = 7.0;
// Slow, natural 24-hour cycle (40 real minutes per full in-game day — ~1.67s per in-game minute)
export const IN_GAME_HOURS_PER_SECOND = 24 / 2400;

export const SEASON_ORDER: SeasonId[] = ['spring', 'summer', 'monsoon', 'winter'];
export const SEASON_CYCLE_METERS = 3200;

export const SEASON_SPECS: Record<SeasonId, SeasonSpec> = {
  spring: {
    id: 'spring',
    name: 'Spring',
    indianName: 'Basant Ritu',
    tagline: 'Crisp Skies · Peak Grip',
    gripMult: 1.0,
    brakeMult: 1.0,
    crosswindAdd: 0,
    fogMult: 0.78,
    rainIntensity: 0,
    dustIntensity: 0,
    wetRoad: 0,
    cloudCoverage: 0.34,
    skyTint: 0xfff8eb,
    fogTint: 0xbae6fd,
    sunMult: 1.06,
    exposure: 1.13,
  },
  summer: {
    id: 'summer',
    name: 'Summer',
    indianName: 'Grishma Ritu',
    tagline: 'Bright Sun · Warm Crosswinds',
    gripMult: 0.96,
    brakeMult: 0.96,
    crosswindAdd: 0.3,
    fogMult: 0.74,
    rainIntensity: 0,
    dustIntensity: 0.45,
    wetRoad: 0,
    cloudCoverage: 0.22,
    skyTint: 0xfde68a,
    fogTint: 0xe6a15c,
    sunMult: 1.16,
    exposure: 1.15,
  },
  monsoon: {
    id: 'monsoon',
    name: 'Monsoon',
    indianName: 'Varsha Ritu',
    tagline: 'Heavy Rain · Wet Braking',
    gripMult: 0.84,
    brakeMult: 0.78,
    crosswindAdd: 0.44,
    fogMult: 1.12,
    rainIntensity: 1.0,
    dustIntensity: 0,
    wetRoad: 1.0,
    cloudCoverage: 0.86,
    skyTint: 0x64748b,
    fogTint: 0x475569,
    sunMult: 0.65,
    exposure: 1.05,
  },
  winter: {
    id: 'winter',
    name: 'Winter',
    indianName: 'Sheet Ritu',
    tagline: 'Cool Air · Light Mist',
    gripMult: 0.92,
    brakeMult: 0.9,
    crosswindAdd: -0.08,
    fogMult: 1.35,
    rainIntensity: 0,
    dustIntensity: 0,
    wetRoad: 0.16,
    cloudCoverage: 0.48,
    skyTint: 0xcbd5e1,
    fogTint: 0xcbd5e1,
    sunMult: 0.88,
    exposure: 1.08,
  },
};

export const WEATHER_PHENOMENON_ORDER: WeatherPhenomenonId[] = [
  'auto',
  'clear',
  'cyclone',
  'rainbow',
  'snowfall',
  'lightning',
  'autumn_leaves',
  'indian_sakura',
];

export const PHENOMENON_SPECS: Record<ActivePhenomenonId, PhenomenonSpec> = {
  clear: {
    id: 'clear',
    name: 'Clear Sky',
    tagline: 'Drifting clouds pass over sun & moon',
    rainMult: 0,
    snowIntensity: 0,
    leafIntensity: 0,
    sakuraIntensity: 0,
    cycloneIntensity: 0,
    lightningFreq: 0,
    rainbowStrength: 0,
    cloudAdd: 0,
    windAdd: 0,
    fogMult: 0.85,
  },
  cyclone: {
    id: 'cyclone',
    name: 'Cyclone Vortex',
    tagline: 'Swirling storm funnel · Fierce gusts & downpour',
    rainMult: 1.45,
    snowIntensity: 0,
    leafIntensity: 0.35,
    sakuraIntensity: 0,
    cycloneIntensity: 1.0,
    lightningFreq: 0.45,
    rainbowStrength: 0,
    cloudAdd: 0.58,
    windAdd: 1.25,
    fogMult: 1.18,
  },
  rainbow: {
    id: 'rainbow',
    name: 'Sunlit Rainbow',
    tagline: 'Post-rain vivid arc spanning across the horizon',
    rainMult: 0.15,
    snowIntensity: 0,
    leafIntensity: 0,
    sakuraIntensity: 0,
    cycloneIntensity: 0,
    lightningFreq: 0,
    rainbowStrength: 1.0,
    cloudAdd: 0.14,
    windAdd: 0.05,
    fogMult: 0.82,
  },
  snowfall: {
    id: 'snowfall',
    name: 'Himalayan Snowfall',
    tagline: 'Drifting snow crystals · Cold alpine crosswind',
    rainMult: 0,
    snowIntensity: 1.0,
    leafIntensity: 0,
    sakuraIntensity: 0,
    cycloneIntensity: 0,
    lightningFreq: 0,
    rainbowStrength: 0,
    cloudAdd: 0.35,
    windAdd: -0.25,
    fogMult: 1.08,
  },
  lightning: {
    id: 'lightning',
    name: 'Lightning Storm',
    tagline: 'Cloud-to-ground thunderbolts & rolling thunder',
    rainMult: 0.95,
    snowIntensity: 0,
    leafIntensity: 0,
    sakuraIntensity: 0,
    cycloneIntensity: 0,
    lightningFreq: 1.0,
    rainbowStrength: 0,
    cloudAdd: 0.54,
    windAdd: 0.45,
    fogMult: 1.05,
  },
  autumn_leaves: {
    id: 'autumn_leaves',
    name: 'Autumn Leaf Fall',
    tagline: 'Golden & crimson chinar leaves tumbling in breeze',
    rainMult: 0,
    snowIntensity: 0,
    leafIntensity: 1.0,
    sakuraIntensity: 0,
    cycloneIntensity: 0,
    lightningFreq: 0,
    rainbowStrength: 0.25,
    cloudAdd: 0.08,
    windAdd: 0.18,
    fogMult: 0.88,
  },
  indian_sakura: {
    id: 'indian_sakura',
    name: 'Indian Sakura Fall',
    tagline: 'Shillong cherry blossom petals drifting across road',
    rainMult: 0,
    snowIntensity: 0,
    leafIntensity: 0,
    sakuraIntensity: 1.0,
    cycloneIntensity: 0,
    lightningFreq: 0,
    rainbowStrength: 0.35,
    cloudAdd: 0.05,
    windAdd: 0.12,
    fogMult: 0.82,
  },
};

export const BIOME_POOL: BiomeId[] = [
  'agra_taj',
  'delhi_capital',
  'jaipur_pink',
  'mumbai_gateway',
  'hyderabad_charminar',
  'amritsar_golden',
  'kolkata_howrah',
  'gujarat_kutch',
  'ladakh_pangong',
  'kerala_backwaters',
  'mountain_ghats',
  'metropolis',
  'tea_hills',
  'farmlands',
  'temple_town',
  'railway_corridor',
  'airport_corridor',
  'coastal_port',
  'forest',
  'jungle',
  'himalayas',
  'snow_peaks',
  'desert',
  'river_fountains',
  'sea_beach',
  'countryside',
];

export const BIOME_LABELS: Record<BiomeId, string> = {
  jungle: 'Dense Jungle',
  forest: 'Sal & Teak Forest',
  himalayas: 'Himalayan Foothills',
  snow_peaks: 'Snow Mountains',
  mountain_ghats: 'Western Ghat Switchbacks',
  desert: 'Thar Desert',
  river_fountains: 'River & Fountains',
  sea_beach: 'Konkan Sea Beach',
  coastal_port: 'Mumbai Coastal Port',
  countryside: 'Green Countryside',
  tea_hills: 'Munnar Tea & Coffee Hills',
  farmlands: 'Punjab Rice & Wheat Fields',
  temple_town: 'Ancient Temple Corridor',
  metropolis: 'Metro Skyline & Flyover',
  airport_corridor: 'International Airport Strip',
  railway_corridor: 'Konkan Railway Track',
  agra_taj: 'Taj Mahal, Agra',
  delhi_capital: 'India Gate & Qutub, Delhi',
  jaipur_pink: 'Hawa Mahal, Jaipur',
  mumbai_gateway: 'Gateway of India, Mumbai',
  hyderabad_charminar: 'Charminar, Hyderabad',
  amritsar_golden: 'Golden Temple, Amritsar',
  kolkata_howrah: 'Howrah Bridge, Kolkata',
  gujarat_kutch: 'Rann of Kutch & Unity, Gujarat',
  ladakh_pangong: 'Ladakh & Pangong Lake',
  kerala_backwaters: 'Kerala Backwaters',
};

export interface BiomePhysicsSpec {
  grip: number;
  brakeMult: number;
  shoulderDrag: number;
  crosswind: number;
  surfaceHint: string;
}

export const BIOME_PHYSICS: Record<BiomeId, BiomePhysicsSpec> = {
  agra_taj: {
    grip: 1.0,
    brakeMult: 1.0,
    shoulderDrag: 1.0,
    crosswind: 0.04,
    surfaceHint: 'Agra Heritage Corridor · White Marble Taj Mahal',
  },
  delhi_capital: {
    grip: 1.0,
    brakeMult: 1.0,
    shoulderDrag: 1.0,
    crosswind: 0.06,
    surfaceHint: 'Kartavya Path · India Gate & Qutub Minar',
  },
  jaipur_pink: {
    grip: 0.98,
    brakeMult: 0.98,
    shoulderDrag: 1.0,
    crosswind: 0.14,
    surfaceHint: 'Pink City Boulevard · Hawa Mahal & Aravalli Hills',
  },
  mumbai_gateway: {
    grip: 0.98,
    brakeMult: 0.97,
    shoulderDrag: 1.0,
    crosswind: -0.38,
    surfaceHint: 'Marine Drive · Gateway of India & Arabian Sea',
  },
  hyderabad_charminar: {
    grip: 0.99,
    brakeMult: 0.98,
    shoulderDrag: 1.0,
    crosswind: 0.05,
    surfaceHint: 'Deccan Heritage · Charminar Archways',
  },
  amritsar_golden: {
    grip: 1.0,
    brakeMult: 0.99,
    shoulderDrag: 1.0,
    crosswind: 0.02,
    surfaceHint: 'Amritsar Corridor · Golden Temple & Sacred Sarovar',
  },
  kolkata_howrah: {
    grip: 0.98,
    brakeMult: 0.96,
    shoulderDrag: 1.0,
    crosswind: -0.18,
    surfaceHint: 'Hooghly Riverbank · Iconic Howrah Bridge Truss',
  },
  gujarat_kutch: {
    grip: 0.95,
    brakeMult: 0.94,
    shoulderDrag: 1.0,
    crosswind: 0.3,
    surfaceHint: 'White Rann Salt Flats · Statue of Unity',
  },
  ladakh_pangong: {
    grip: 0.93,
    brakeMult: 0.91,
    shoulderDrag: 1.0,
    crosswind: -0.28,
    surfaceHint: 'Khardungla & Pangong Lake · High Himalayan Pass',
  },
  kerala_backwaters: {
    grip: 0.97,
    brakeMult: 0.96,
    shoulderDrag: 1.0,
    crosswind: -0.16,
    surfaceHint: 'Alleppey Lagoons · Palm Groves & Houseboats',
  },
  desert: {
    grip: 0.96,
    brakeMult: 0.95,
    shoulderDrag: 1.0,
    crosswind: 0.25,
    surfaceHint: 'Thar Highway · Clear Visibility & Distant Dunes',
  },
  snow_peaks: {
    grip: 0.92,
    brakeMult: 0.9,
    shoulderDrag: 1.0,
    crosswind: -0.2,
    surfaceHint: 'High Alpine Pass · Snow Peaks',
  },
  himalayas: {
    grip: 0.95,
    brakeMult: 0.94,
    shoulderDrag: 1.0,
    crosswind: 0.15,
    surfaceHint: 'Himalayan Climb · Rolling Grades',
  },
  mountain_ghats: {
    grip: 0.94,
    brakeMult: 0.94,
    shoulderDrag: 1.0,
    crosswind: 0.22,
    surfaceHint: 'Mountain Ghat Curves · Elevated Switchbacks',
  },
  jungle: {
    grip: 0.96,
    brakeMult: 0.95,
    shoulderDrag: 1.0,
    crosswind: 0,
    surfaceHint: 'Tropical Jungle Canopy · Shaded Bends',
  },
  forest: {
    grip: 0.97,
    brakeMult: 0.96,
    shoulderDrag: 1.0,
    crosswind: 0,
    surfaceHint: 'Deep Reserve Forest · Tall Timber & Blossoms',
  },
  river_fountains: {
    grip: 0.96,
    brakeMult: 0.95,
    shoulderDrag: 1.0,
    crosswind: 0.1,
    surfaceHint: 'Riverbank Drive · Stone Fountains',
  },
  sea_beach: {
    grip: 0.96,
    brakeMult: 0.95,
    shoulderDrag: 1.0,
    crosswind: -0.5,
    surfaceHint: 'Konkan Coast · Ocean Breeze',
  },
  coastal_port: {
    grip: 0.98,
    brakeMult: 0.98,
    shoulderDrag: 1.0,
    crosswind: -0.42,
    surfaceHint: 'Harbor Expressway · Cranes & Cargo Ships',
  },
  countryside: {
    grip: 1.0,
    brakeMult: 1.0,
    shoulderDrag: 1.0,
    crosswind: 0,
    surfaceHint: 'Green Plains · Smooth Tarmac',
  },
  tea_hills: {
    grip: 0.97,
    brakeMult: 0.96,
    shoulderDrag: 1.0,
    crosswind: 0.12,
    surfaceHint: 'Terraced Tea & Coffee Estates · Winding Hill Road',
  },
  farmlands: {
    grip: 1.0,
    brakeMult: 1.0,
    shoulderDrag: 1.0,
    crosswind: 0.08,
    surfaceHint: 'Lush Rice Paddies & Golden Wheat Plots',
  },
  temple_town: {
    grip: 0.99,
    brakeMult: 0.98,
    shoulderDrag: 1.0,
    crosswind: 0,
    surfaceHint: 'Heritage Stone Temples · Sacred Shikhara Towers',
  },
  metropolis: {
    grip: 1.0,
    brakeMult: 1.0,
    shoulderDrag: 1.0,
    crosswind: 0.06,
    surfaceHint: 'Metropolitan City · Glass Towers & Neon Billboards',
  },
  airport_corridor: {
    grip: 1.0,
    brakeMult: 1.0,
    shoulderDrag: 1.0,
    crosswind: -0.32,
    surfaceHint: 'Airport Perimeter · Low-Flying Passenger Jets',
  },
  railway_corridor: {
    grip: 0.99,
    brakeMult: 0.99,
    shoulderDrag: 1.0,
    crosswind: 0.12,
    surfaceHint: 'Parallel Broad-Gauge Rail · Express Train Crossing',
  },
};

export interface DayKeyframe {
  hour: number;
  label: string;
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sunElevationDeg: number;
  sunAzimuthDeg: number;
  lightFactor: number;
}

export const DAY_KEYFRAMES: DayKeyframe[] = [
  {
    hour: 0,
    label: 'Midnight',
    skyTop: 0x040711,
    skyHorizon: 0x0e172a,
    fogColor: 0x0b1222,
    fogDensity: 0.0048,
    sunColor: 0x8ea8d8,
    sunIntensity: 0.45,
    hemiSky: 0x1e293b,
    hemiGround: 0x090d16,
    hemiIntensity: 0.5,
    sunElevationDeg: 28,
    sunAzimuthDeg: 220,
    lightFactor: 1.0,
  },
  {
    hour: 5.5,
    label: 'Pre-Dawn',
    skyTop: 0x121b33,
    skyHorizon: 0x4b3b5a,
    fogColor: 0x2d2942,
    fogDensity: 0.0044,
    sunColor: 0xfdba74,
    sunIntensity: 0.68,
    hemiSky: 0x475569,
    hemiGround: 0x1f1d2b,
    hemiIntensity: 0.58,
    sunElevationDeg: 6,
    sunAzimuthDeg: 75,
    lightFactor: 0.72,
  },
  {
    hour: 7.5,
    label: 'Dawn',
    skyTop: 0x3b76a8,
    skyHorizon: 0xf7b277,
    fogColor: 0xdca57c,
    fogDensity: 0.0036,
    sunColor: 0xffd29d,
    sunIntensity: 1.65,
    hemiSky: 0x93c5fd,
    hemiGround: 0x5c4738,
    hemiIntensity: 0.78,
    sunElevationDeg: 22,
    sunAzimuthDeg: 90,
    lightFactor: 0.15,
  },
  {
    hour: 12.5,
    label: 'Midday',
    skyTop: 0x2477c4,
    skyHorizon: 0xbae6fd,
    fogColor: 0xaad4ec,
    fogDensity: 0.0028,
    sunColor: 0xfff8e8,
    sunIntensity: 2.15,
    hemiSky: 0x7dd3fc,
    hemiGround: 0x6c5a49,
    hemiIntensity: 0.92,
    sunElevationDeg: 68,
    sunAzimuthDeg: 145,
    lightFactor: 0.0,
  },
  {
    hour: 17.5,
    label: 'Golden Hour',
    skyTop: 0x2a4a78,
    skyHorizon: 0xf59e42,
    fogColor: 0xd98a4b,
    fogDensity: 0.0038,
    sunColor: 0xffa94d,
    sunIntensity: 1.95,
    hemiSky: 0xfdba74,
    hemiGround: 0x573b28,
    hemiIntensity: 0.82,
    sunElevationDeg: 16,
    sunAzimuthDeg: 245,
    lightFactor: 0.18,
  },
  {
    hour: 19.25,
    label: 'Dusk',
    skyTop: 0x121933,
    skyHorizon: 0x9a463d,
    fogColor: 0x392538,
    fogDensity: 0.0046,
    sunColor: 0xf97316,
    sunIntensity: 0.78,
    hemiSky: 0x475569,
    hemiGround: 0x1e1620,
    hemiIntensity: 0.56,
    sunElevationDeg: 4,
    sunAzimuthDeg: 265,
    lightFactor: 0.78,
  },
  {
    hour: 21.0,
    label: 'Night',
    skyTop: 0x050914,
    skyHorizon: 0x111a30,
    fogColor: 0x0c1324,
    fogDensity: 0.0048,
    sunColor: 0x8ea8d8,
    sunIntensity: 0.45,
    hemiSky: 0x1e293b,
    hemiGround: 0x090d16,
    hemiIntensity: 0.5,
    sunElevationDeg: 30,
    sunAzimuthDeg: 230,
    lightFactor: 1.0,
  },
  {
    hour: 24.0,
    label: 'Midnight',
    skyTop: 0x040711,
    skyHorizon: 0x0e172a,
    fogColor: 0x0b1222,
    fogDensity: 0.0048,
    sunColor: 0x8ea8d8,
    sunIntensity: 0.45,
    hemiSky: 0x1e293b,
    hemiGround: 0x090d16,
    hemiIntensity: 0.5,
    sunElevationDeg: 28,
    sunAzimuthDeg: 220,
    lightFactor: 1.0,
  },
];

export const STORAGE_KEY = 'highway_rush_india_records_v1';
