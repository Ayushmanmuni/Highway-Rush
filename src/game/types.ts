export type GamePhase = 'loading' | 'home' | 'garage' | 'modes' | 'settings' | 'stats' | 'playing' | 'racing' | 'paused' | 'gameover' | 'menu';

export type HubViewMode = 'hub' | 'showroom';

export type GameMode = 'stage' | 'endless' | 'time_attack';

export type TrackId =
  | 'national_highway_circuit'
  | 'mountain_ghat_switchbacks'
  | 'coastal_bay_gp';

export interface TrackConfig {
  id: TrackId;
  name: string;
  shortName: string;
  region: string;
  tagline: string;
  description: string;
  difficulty: 'Fast' | 'Balanced' | 'Technical';
  roadHalfWidth: number;
  barrierHalfWidth: number;
  asphaltHex: number;
  groundHex: number;
  curbPrimaryHex: number;
  curbSecondaryHex: number;
  treeTintHex: number;
  hasCoastalWater: boolean;
  hasMountains: boolean;
  controlPoints: [number, number, number][];
}

export interface ModeConfig {
  id: GameMode;
  name: string;
  shortTag: string;
  tagline: string;
  description: string;
  defaultLaps: number;
}

export type CameraMode = 'cockpit' | 'chase';

export type VehicleCategory = 'bike' | 'car';

export type VehicleClassId =
  | 'commuter'
  | 'cruiser'
  | 'sport'
  | 'superbike'
  | 'hatch_gt'
  | 'sedan_turbo'
  | 'suv_4x4';

export type BikeClassId = VehicleClassId;

export type UpgradeStatKey = 'engine' | 'handling' | 'brakes' | 'armor';

export type BikeUpgradeLevels = Record<UpgradeStatKey, number>;

export type LiveryId = 'factory' | 'saffron' | 'obsidian' | 'monsoon' | 'alpine';

export interface LiverySpec {
  id: LiveryId;
  name: string;
  bodyColor: number;
  swatchHex: string;
  cost: number;
}

export interface BikeSpec {
  id: BikeClassId;
  category: VehicleCategory;
  name: string;
  subtitle: string;
  displacement: string;
  gears: number;
  topSpeedKmh: number;
  boostSpeedKmh: number;
  accelProfile: number;
  handling: number;
  maxHealth: number;
  slipstreamGain: number;
  bodyColor: number;
  accentColor: number;
  leanMaxRad: number;
  halfWidth: number;
  halfLength: number;
  engineBaseHz: number;
  engineCharacter: 'commuter' | 'cruiser' | 'sport';
  statBars: {
    speed: number;
    handling: number;
    durability: number;
    draft: number;
  };
}

export type RoadZoneId = 'national_highway' | 'state_highway' | 'district_road' | 'marketplace';

export type BiomeId =
  | 'jungle'
  | 'himalayas'
  | 'snow_peaks'
  | 'desert'
  | 'river_fountains'
  | 'sea_beach'
  | 'countryside'
  | 'mountain_ghats'
  | 'tea_hills'
  | 'farmlands'
  | 'forest'
  | 'temple_town'
  | 'metropolis'
  | 'airport_corridor'
  | 'railway_corridor'
  | 'coastal_port'
  | 'agra_taj'
  | 'delhi_capital'
  | 'jaipur_pink'
  | 'mumbai_gateway'
  | 'hyderabad_charminar'
  | 'amritsar_golden'
  | 'kolkata_howrah'
  | 'gujarat_kutch'
  | 'ladakh_pangong'
  | 'kerala_backwaters';

export type SeasonId = 'spring' | 'summer' | 'monsoon' | 'winter';
export type SeasonPreference = 'auto' | SeasonId;

export type WeatherPhenomenonId =
  | 'auto'
  | 'clear'
  | 'cyclone'
  | 'rainbow'
  | 'snowfall'
  | 'lightning'
  | 'autumn_leaves'
  | 'indian_sakura';

export type ActivePhenomenonId = Exclude<WeatherPhenomenonId, 'auto'>;

export interface PhenomenonSpec {
  id: ActivePhenomenonId;
  name: string;
  tagline: string;
  rainMult: number;
  snowIntensity: number;
  leafIntensity: number;
  sakuraIntensity: number;
  cycloneIntensity: number;
  lightningFreq: number;
  rainbowStrength: number;
  cloudAdd: number;
  windAdd: number;
  fogMult: number;
}

export interface SeasonSpec {
  id: SeasonId;
  name: string;
  indianName: string;
  tagline: string;
  gripMult: number;
  brakeMult: number;
  crosswindAdd: number;
  fogMult: number;
  rainIntensity: number;
  dustIntensity: number;
  wetRoad: number;
  cloudCoverage: number;
  skyTint: number;
  fogTint: number;
  sunMult: number;
  exposure: number;
}

export interface ZoneDefinition {
  id: RoadZoneId;
  name: string;
  shortLabel: string;
  alertText: string;
  roadHalfWidth: number;
  hasMedian: boolean;
  hasOncoming: boolean;
  lengthMeters: number;
  trafficDensity: number;
  curveScale: number;
  speedLimitHint: string;
}

export interface DayTimeInfo {
  hours24: number;
  formattedTime: string;
  phaseLabel: string;
  isNightMode: boolean;
  lightFactor: number;
}

export interface RivalRankEntry {
  id: string;
  name: string;
  bikeClass: BikeClassId;
  color: number;
  distance: number;
  gapMeters: number;
  rank: number;
  isPlayer?: boolean;
}

export interface TouchInputState {
  left: boolean;
  right: boolean;
  throttle: boolean;
  brake: boolean;
  horn: boolean;
  boost: boolean;
  highBeam: boolean;
}

export interface GtaBannerInfo {
  id: number;
  title: string;
  subtitle: string;
}

export type MissionKind = 'near_miss' | 'overtakes' | 'distance_run' | 'top_speed' | 'stage_wins';

export interface ActiveMission {
  id: string;
  kind: MissionKind;
  title: string;
  target: number;
  progress: number;
  rewardCredits: number;
  tier: number;
}

export interface RunOutcome {
  status: 'victory' | 'time_up' | 'wrecked';
  stageNumber: number;
  targetDistanceMeters: number;
  distanceCredits: number;
  nearMissCredits: number;
  overtakeCredits: number;
  podiumCredits: number;
  missionCredits: number;
  completedMissionTitles: string[];
  totalCreditsEarned: number;
  xpEarned: number;
}

export interface MinimapDot {
  id: string;
  x: number;
  y: number;
  color: number;
  isPlayer?: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  showroomOpen: boolean;
  gameMode: GameMode;
  careerStage: number;
  targetDistanceMeters: number;
  timeRemainingSec: number;
  cameraMode: CameraMode;
  selectedBike: BikeClassId;
  vehicleCategory: VehicleCategory;
  selectedLivery: LiveryId;
  seasonPreference: SeasonPreference;
  seasonId: SeasonId;
  seasonName: string;
  seasonHint: string;
  weatherPreference: WeatherPhenomenonId;
  activePhenomenon: ActivePhenomenonId;
  phenomenonLabel: string;
  speedKmh: number;
  maxSpeedKmh: number;
  gear: number;
  maxGears: number;
  rpmRatio: number;
  health: number;
  maxHealth: number;
  boostCharge: number;
  isBoosting: boolean;
  isDrafting: boolean;
  score: number;
  comboCount: number;
  comboTimerRatio: number;
  nearMisses: number;
  lastComboText: string | null;
  hornCooldownRatio: number;
  hornCooldownSeconds: number;
  hornActive: boolean;
  highBeamCooldownRatio: number;
  highBeamActive: boolean;
  distanceMeters: number;
  peakSpeedKmh: number;
  overtakes: number;
  hornYields: number;
  zoneId: RoadZoneId;
  zoneName: string;
  biomeId: BiomeId;
  biomeName: string;
  stateName: string;
  stateKind: 'state' | 'ut';
  stateRegion: string;
  stateCapital: string;
  stateHighway: string;
  majorPlace: string;
  minorPlace: string;
  nextStateName: string;
  statesVisitedCount: number;
  surfaceHint: string;
  zoneAlert: string | null;
  gtaBanner: GtaBannerInfo | null;
  playerRank: number;
  totalRacers: number;
  rivalsAhead: RivalRankEntry | null;
  rivalsBehind: RivalRankEntry | null;
  standings: RivalRankEntry[];
  dayTime: DayTimeInfo;
  wrongSideWarning: boolean;
  chowkWarning: boolean;
  cattleWarning: boolean;
  speedBreakerWarning: boolean;
  lastEventText: string | null;
  lastEventTone: 'amber' | 'emerald' | 'crimson';
  runOutcome: RunOutcome | null;
  muted: boolean;
  webglError: string | null;
  // Closed-loop circuit telemetry
  lap: number;
  totalLaps: number;
  lapTimeSec: number;
  bestLapTimeSec: number | null;
  lastLapTimeSec: number | null;
  sectorIndex: number;
  sectorTimesSec: [number | null, number | null, number | null];
  bestSectorTimesSec: [number | null, number | null, number | null];
  lapDeltaSec: number | null;
  tireTempC: number;
  tireSlipRatio: number;
  brakeTempRatio: number;
  trackProgressRatio: number;
  draftStrength: number;
  trackId: TrackId;
  trackName: string;
  countdownSec: number;
  countdownLabel: string | null;
  minimapPath: string;
  minimapDots: MinimapDot[];
}

export interface PersonalRecords {
  bestDistanceMeters: number;
  bestPeakSpeedKmh: number;
  bestScore: number;
  bestRank: number;
  totalOvertakes: number;
  totalNearMisses: number;
  totalHornYields: number;
  totalRuns: number;
  credits: number;
  xp: number;
  careerStage: number;
  preferredBike: BikeClassId;
  preferredMode: GameMode;
  preferredTrack: TrackId;
  preferredSeason: SeasonPreference;
  preferredWeather: WeatherPhenomenonId;
  bikeUpgrades: Record<BikeClassId, BikeUpgradeLevels>;
  bikeLiveries: Record<BikeClassId, LiveryId>;
  unlockedLiveries: LiveryId[];
  missions: ActiveMission[];
}
