import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { HighwayAudioEngine } from './audio';
import { CircuitTrack, TrackSample, createTrackSample } from './CircuitTrack';
import {
  INDIA_STATES_AND_UTS,
  INDIA_STATE_MAP,
  IndiaStateSpec,
} from './indiaGeography';
import {
  BIKE_ORDER,
  BIKE_SPECS,
  BIOME_LABELS,
  BIOME_PHYSICS,
  BIOME_POOL,
  DAY_KEYFRAMES,
  GAME_MODE_META,
  HIGH_BEAM_COOLDOWN_SEC,
  IN_GAME_HOURS_PER_SECOND,
  LIVERIES,
  PHENOMENON_SPECS,
  RIVAL_TEMPLATES,
  SEASON_CYCLE_METERS,
  SEASON_ORDER,
  SEASON_SPECS,
  TIME_ATTACK_DURATION_SEC,
  ZONE_DEFINITIONS,
  ZONE_SEQUENCE,
  getStageTargetMeters,
} from './constants';
import {
  BikeRig,
  buildAeroplaneModel,
  buildCargoShipModel,
  buildCattleModel,
  buildIndianTrainModel,
  buildMotorcycleModel,
  buildPlayerCarModel,
  buildRoadsideProp,
  buildTrafficVehicle,
  CattleRig,
  createLightningBoltGeometry,
  createMountainRidgeGeometry,
  createSandDuneGeometry,
  drawRankBadge,
  fbmNoise2D,
  hash2D,
  PropKind,
  PropRig,
  ridgedNoise2D,
  TrafficKind,
  TrafficRig,
} from './models';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  getModeConfig,
  getTrackConfig,
  TRACKS,
} from './gameConfig';
import {
  ActivePhenomenonId,
  BikeClassId,
  BikeSpec,
  BikeUpgradeLevels,
  BiomeId,
  CameraMode,
  DayTimeInfo,
  GameMode,
  GamePhase,
  GtaBannerInfo,
  HudSnapshot,
  LiveryId,
  MinimapDot,
  RivalRankEntry,
  RoadZoneId,
  RunOutcome,
  SeasonId,
  SeasonPreference,
  TouchInputState,
  TrackId,
  WeatherPhenomenonId,
} from './types';

const _colorA = new THREE.Color();
const _colorB = new THREE.Color();
const _sunPos = new THREE.Vector3();
const _moonPos = new THREE.Vector3();
const _qRoad = new THREE.Quaternion();
const _qYaw = new THREE.Quaternion();
const _eRoad = new THREE.Euler(0, 0, 0, 'YXZ');
const _eYaw = new THREE.Euler(0, 0, 0, 'YXZ');
const _launchCamTargetPos = new THREE.Vector3();
const _launchCamDriveLook = new THREE.Vector3();
const _launchCamBlendLook = new THREE.Vector3();
const _volUp = new THREE.Vector3(0, 1, 0);
const _volLightDir = new THREE.Vector3();
const _volShaftQuat = new THREE.Quaternion();

// Zero-allocation circuit simulation scratch objects
const FIXED_DT = 1 / 60;
const LAP_LUT_BINS = 1024;
const _pSample: TrackSample = createTrackSample();
const _pLookSample: TrackSample = createTrackSample();
const _rSample: TrackSample = createTrackSample();
const _rLookSample: TrackSample = createTrackSample();
const _vRotMat = new THREE.Matrix4();
const _vBasisFwd = new THREE.Vector3();
const _vBasisRight = new THREE.Vector3();
const _vBasisUp = new THREE.Vector3();
const _vQuatA = new THREE.Quaternion();
const _vQuatB = new THREE.Quaternion();
const _vAxisZ = new THREE.Vector3(0, 0, 1);
const _vCamPos = new THREE.Vector3();
const _vCamLook = new THREE.Vector3();

// Randomized starting day-time parts across every Indian daylight/night cycle
const START_DAY_HOURS = [5.35, 7.0, 12.15, 16.9, 18.75, 22.1];

const SEGMENT_COUNT = 84;
const SEGMENT_LENGTH = 5.4;
const ROAD_LOOKBACK = 21.6;
const TRANSITION_STRIP_METERS = 500;
const BAND1_MAX_AHEAD = 230;
const BAND3_HORIZON_METERS = 780;
const WATER_COLS = 10;
const WATER_COL_T = Array.from({ length: WATER_COLS }, (_, c) =>
  Math.pow(c / (WATER_COLS - 1), 1.35)
);
const TOTAL_CYCLE_METERS = ZONE_SEQUENCE.reduce(
  (acc, z) => acc + ZONE_DEFINITIONS[z].lengthMeters,
  0
);

type ZoneArchetype = 'airport_city' | 'heritage_plains' | 'hills_ghat' | 'coastal_plains';
type RoadShapeType = 'straight' | 'gentle_sweep' | 'gradual_incline_bridge' | 'banking_curve';

interface RoadSplineSeg {
  startDist: number;
  endDist: number;
  shape: RoadShapeType;
  startX: number;
  startY: number;
  startSlope: number;
  endSlope: number;
  startPitch: number;
  endPitch: number;
  bridgePeakY: number;
  maxBankRad: number;
}

interface RoadSegmentSlot {
  group: THREE.Group;
  asphaltMesh: THREE.Mesh;
  leftTerrain: THREE.Mesh;
  rightTerrain: THREE.Mesh;
  waterMesh: THREE.Mesh;
  medianMesh: THREE.Mesh;
  chowkCrossMesh: THREE.Mesh;
  speedBreakerMesh: THREE.Mesh;
  cachedSegIdx: number;
  cachedAnchorDist: number;
  cachedGarageHide: boolean;
  cachedHasMedian: boolean;
}

interface BiomeSpan {
  start: number;
  coreEnd: number;
  end: number;
  biome: BiomeId;
  nextBiome: BiomeId;
  stateId: string;
  nextStateId: string;
  archetype: ZoneArchetype;
}

interface HillSlot {
  mesh: THREE.Mesh;
  distance: number;
  sideOffset: number;
}

interface FoliageLayerCache {
  rows: number;
  perRow: number;
  spacing: number;
  count: number;
  rowIdx: Int32Array;
  worldX: Float32Array;
  worldY: Float32Array;
  dist: Float32Array;
  mCosS: Float32Array; // cos(rotY) * scaleXZ
  mSinS: Float32Array; // sin(rotY) * scaleXZ
  scaleY: Float32Array;
  colR: Float32Array;
  colG: Float32Array;
  colB: Float32Array;
  visible: Uint8Array;
  cachedSeason: Int8Array;
}

interface TrafficEntity {
  id: number;
  kind: TrafficKind;
  rig: TrafficRig;
  distance: number;
  laneX: number;
  targetLaneX: number;
  pendingLaneX: number;
  lateralVel: number;
  indicatorIntent: -1 | 0 | 1;
  indicatorLeadTimer: number;
  smoothYawOffset: number;
  laneChangeCooldown: number;
  speedMs: number;
  baseSpeedMs: number;
  isOncoming: boolean;
  isWrongSide: boolean;
  isParked: boolean;
  isChowkEmerger: boolean;
  chowkState: 'waiting' | 'emerging' | 'hesitating' | 'merged';
  hesitateTimer: number;
  emergedSide: -1 | 1;
  yieldedByHorn: boolean;
  yieldedByFlash: boolean;
  flashBackTimer: number;
  overtaken: boolean;
  nearMissed: boolean;
}

interface CattleEntity {
  rig: CattleRig;
  distance: number;
  laneX: number;
  targetLaneX: number;
  side: -1 | 1;
  startled: boolean;
}

interface PropSlot {
  kind: PropKind;
  rig: PropRig;
  distance: number;
  sideOffset: number;
  rotY: number;
  scale: number;
}

interface RivalState {
  id: string;
  name: string;
  bikeClass: BikeClassId;
  carClass: BikeClassId;
  color: number;
  rig: BikeRig;
  bikeRig: BikeRig;
  carRig: BikeRig;
  distance: number;
  laneX: number;
  targetLaneX: number;
  speedMs: number;
  cruiseKmh: number;
  aggression: number;
  leanAngle: number;
  lastRankDrawn: number;
  aiLineBias: number;
  overtakeSide: -1 | 0 | 1;
  overtakeTimer: number;
  draftBoost: number;
}

interface HornWave {
  mesh: THREE.Mesh;
  age: number;
  active: boolean;
}

export class HighwayEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onGameOver: (snapshot: HudSnapshot, status: 'victory' | 'time_up' | 'wrecked') => void;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private graphicsQuality: 'low' | 'medium' | 'high' = 'medium';
  private circuitTrack!: CircuitTrack;
  private circuitGroup!: THREE.Group;
  private textures!: ProceduralTextureSet;
  private audio = new HighwayAudioEngine();
  private isSoftwareGl = false;

  // Lights, sky & seasonal weather particles
  private sunLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private showroomSpot!: THREE.SpotLight;
  private skyDome!: THREE.Mesh;
  private lastShowroomShadowMode: boolean | null = null;
  private skyUniforms!: {
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uMoonDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uNightFactor: { value: number };
    uTime: { value: number };
    uCloudCoverage: { value: number };
    uSkyTint: { value: THREE.Color };
    uRainbowStrength: { value: number };
    uLightningFlash: { value: number };
    uFogColor: { value: THREE.Color };
  };
  private sunShaftGroup!: THREE.Group;
  private sunShaftMat!: THREE.ShaderMaterial;
  private sunShaftMeshes: THREE.Mesh[] = [];
  private playerVolBeamGroup!: THREE.Group;
  private playerVolBeamBike!: THREE.Mesh;
  private playerVolBeamCarL!: THREE.Mesh;
  private playerVolBeamCarR!: THREE.Mesh;
  private playerVolBeamMat!: THREE.ShaderMaterial;
  private showroomVolShaft!: THREE.Mesh;
  private starPoints!: THREE.Points;
  private starMat!: THREE.ShaderMaterial;
  private rainLines!: THREE.LineSegments;
  private rainPositions!: Float32Array;
  private dustPoints!: THREE.Points;
  private dustMat!: THREE.ShaderMaterial;
  private dustPositions!: Float32Array;
  private snowPoints!: THREE.Points;
  private snowPositions!: Float32Array;
  private leafPoints!: THREE.Points;
  private leafPositions!: Float32Array;
  private sakuraPoints!: THREE.Points;
  private sakuraPositions!: Float32Array;
  private cycloneGroup!: THREE.Group;
  private cycloneFunnelUniforms!: {
    uTime: { value: number };
    uIntensity: { value: number };
  };
  private cycloneVortexPoints!: THREE.Points;
  private cycloneVortexPositions!: Float32Array;
  private cycloneAirLines!: THREE.LineSegments;
  private cycloneAirPositions!: Float32Array;
  // Dynamic vehicle & collision particle pools (tire spray, shoulder dust, brake puff, nitro embers, crash sparks)
  private fxMistPoints!: THREE.Points;
  private fxMistPos!: Float32Array;
  private fxMistVel!: Float32Array;
  private fxMistCol!: Float32Array;
  private fxMistSize!: Float32Array;
  private fxMistAlpha!: Float32Array;
  private fxMistLife!: Float32Array;
  private fxMistMaxLife!: Float32Array;
  private fxMistCursor = 0;
  private fxSparkPoints!: THREE.Points;
  private fxSparkPos!: Float32Array;
  private fxSparkVel!: Float32Array;
  private fxSparkCol!: Float32Array;
  private fxSparkSize!: Float32Array;
  private fxSparkAlpha!: Float32Array;
  private fxSparkLife!: Float32Array;
  private fxSparkMaxLife!: Float32Array;
  private fxSparkCursor = 0;
  private fxSprayAccum = 0;
  private fxDustAccum = 0;
  private fxSparkAccum = 0;
  private lightningBolt!: THREE.LineSegments;
  private lightningBoltTimer = 0;
  private lightningFlash = 0;
  private nextLightningCooldown = 3.5;

  // Moving World Transport Landmarks (Train, Aeroplane, Cargo Ship)
  private trainModel!: {
    root: THREE.Group;
    cars: THREE.Group[];
    headlightMat: THREE.MeshStandardMaterial;
  };
  private trainDistance = -9999;
  private trainActiveSpanStart = -99999;
  private planeModel!: { root: THREE.Group; strobeMat: THREE.MeshStandardMaterial };
  private planePhase = 0;
  private shipModel!: { root: THREE.Group; beaconMat: THREE.MeshStandardMaterial };
  private shipDistance = -9999;
  private shipActiveSpanStart = -99999;

  // Road & world pools
  private roadMaterials!: Record<RoadZoneId, THREE.MeshPhysicalMaterial>;
  private terrainMaterials!: Record<BiomeId, THREE.MeshStandardMaterial>;
  private riverWaterMat!: THREE.MeshPhysicalMaterial;
  private oceanWaterMat!: THREE.MeshPhysicalMaterial;
  private waterTimeUniform = { value: 0 };
  private waterScrollUniform = { value: new THREE.Vector2() };
  private waterStormUniform = { value: 0 };
  private waterRainUniform = { value: 0 };
  private medianMat!: THREE.MeshStandardMaterial;
  private breakerMat!: THREE.MeshStandardMaterial;
  private chowkMat!: THREE.MeshStandardMaterial;
  private hillMat!: THREE.MeshStandardMaterial;
  private snowHillMat!: THREE.MeshStandardMaterial;
  private desertHillMat!: THREE.MeshStandardMaterial;
  private hillGeos!: {
    green: THREE.BufferGeometry;
    snow: THREE.BufferGeometry;
    dune: THREE.BufferGeometry;
  };
  private roadGroup = new THREE.Group();
  private roadSegments: RoadSplineSeg[] = [];
  private segments: RoadSegmentSlot[] = [];
  private hills: HillSlot[] = [];
  private instancedGrassMesh!: THREE.InstancedMesh;
  private instancedShrubMesh!: THREE.InstancedMesh;
  private instancedWoodlandTrunks!: THREE.InstancedMesh;
  private instancedWoodlandCrowns!: THREE.InstancedMesh;
  private foliageTimeUniform = { value: 0 };
  private foliageWindUniform = { value: 0.35 };
  private foliageScrollUniform = { value: new THREE.Vector2() };
  private grassCache!: FoliageLayerCache;
  private shrubCache!: FoliageLayerCache;
  private woodlandCache!: FoliageLayerCache;
  private props: PropSlot[] = [];
  private propPool = new Map<PropKind, PropRig[]>();
  private traffic: TrafficEntity[] = [];
  private cattle: CattleEntity[] = [];
  private hornWaves: HornWave[] = [];
  private speedLinesGroup!: THREE.Group;
  private biomeSpans: BiomeSpan[] = [];
  private currentBiomeId: BiomeId = 'countryside';
  private currentStateId = 'odisha';
  private lastStartStateId: string | null = null;
  private visitedStateIds = new Set<string>();
  private enteredStateIds = new Set<string>();
  private stateCursorId = 'odisha';
  private prevStateCursorId: string | null = null;
  private lastStartBiome: BiomeId | null = null;
  private spawnedSpanMilestones = new Set<string>();

  // Indian seasons & weather phenomena state
  private seasonPreference: SeasonPreference = 'auto';
  private currentSeasonId: SeasonId = 'spring';
  private weatherPreference: WeatherPhenomenonId = 'auto';
  private currentPhenomenon: ActivePhenomenonId = 'clear';
  private curRain = 0;
  private curDust = 0;
  private curSnow = 0;
  private curLeaves = 0;
  private curSakura = 0;
  private curCyclone = 0;
  private curRainbow = 0;
  private curLightning = 0;
  private curWetRoad = 0;
  private curGripMult = 1;
  private curBrakeMult = 1;
  private curWindAdd = 0;
  private curFogMult = 0.86;
  private curCloudCov = 0.28;
  private curSunMult = 1.06;
  private curSunCloudOccl = 0;
  private curSkyTint = new THREE.Color(0xfff8eb);
  private curFogTint = new THREE.Color(0xbae6fd);

  // Vehicles (Bikes & Playable Cars)
  private playerRigs!: Record<BikeClassId, BikeRig>;
  private activePlayerRig!: BikeRig;
  private garagePlinth!: THREE.Mesh;
  private showroomBayGroup!: THREE.Group;
  private showroomOpen = false;
  private showroomDragActive = false;
  private showroomLastPointerX = 0;
  private rivals: RivalState[] = [];

  // Game state
  private steeringSensitivity = 1.0;
  private shadowsEnabled = true;
  private phase: GamePhase = 'garage';
  private gameMode: GameMode = 'stage';
  private preferredRoadZone: RoadZoneId = 'national_highway';
  private zoneDistOffset = 0;
  private preferredTimeOfDay = -1;
  private careerStage = 1;
  private targetDistanceMeters = getStageTargetMeters(1);
  private timeRemainingSec = TIME_ATTACK_DURATION_SEC;
  private nextEndlessCheckpoint = 1500;
  private finishArchSpawned = false;
  private cameraMode: CameraMode = 'chase';
  private selectedBike: BikeClassId = 'commuter';
  private bikeUpgrades: Record<BikeClassId, BikeUpgradeLevels> = {
    commuter: { engine: 0, handling: 0, brakes: 0, armor: 0 },
    cruiser: { engine: 0, handling: 0, brakes: 0, armor: 0 },
    sport: { engine: 0, handling: 0, brakes: 0, armor: 0 },
    superbike: { engine: 0, handling: 0, brakes: 0, armor: 0 },
    hatch_gt: { engine: 0, handling: 0, brakes: 0, armor: 0 },
    sedan_turbo: { engine: 0, handling: 0, brakes: 0, armor: 0 },
    suv_4x4: { engine: 0, handling: 0, brakes: 0, armor: 0 },
  };
  private bikeLiveries: Record<BikeClassId, LiveryId> = {
    commuter: 'factory',
    cruiser: 'factory',
    sport: 'factory',
    superbike: 'factory',
    hatch_gt: 'factory',
    sedan_turbo: 'factory',
    suv_4x4: 'factory',
  };
  // Circuit track & vehicle state
  private trackId: TrackId = TRACKS[0].id;
  private playerDistance = 0;
  private playerLaneX = -2.2;
  private playerLatVel = 0;
  private playerYawOffset = 0;
  private playerPitch = 0;
  private playerSpeedMs = 0;
  private engineTorqueSmooth = 0;
  private playerLean = 0;
  private steerSmooth = 0;
  private riderTuck = 0;
  private currentGear = 1;
  private currentRpmRatio = 0;
  private suspensionY = 0;
  private suspensionVelY = 0;
  private health = 100;
  private boostCharge = 35;
  private isBoosting = false;
  private isDrafting = false;
  private countdownTimer = 0;
  private lastCountdownBeep = -1;
  private goBannerTimer = 0;
  private crowdEnergy = 0.18;
  private crowdTime = 0;
  private isOnCurbNow = false;
  private score = 0;
  private comboCount = 1;
  private comboTimer = 0;
  private nearMisses = 0;
  private lastComboText: string | null = null;
  private lastComboBannerTimer = 0;
  private collisionGrace = 0;
  private lastDividerScrape = 0;
  private cameraShake = 0;
  private wheelSpin = 0;
  private peakSpeedKmh = 0;
  private overtakes = 0;
  private hornYields = 0;
  private currentZoneId: RoadZoneId = 'national_highway';
  private zoneAlert: string | null = null;
  private zoneAlertTimer = 0;
  private gtaBanner: GtaBannerInfo | null = null;
  private gtaBannerTimer = 0;
  private gtaBannerSeq = 1;
  private lastBannerAtMs = 0;
  private lastDayPhaseLabel = 'Dawn';
  private lastEventText: string | null = null;
  private lastEventTone: 'amber' | 'emerald' | 'crimson' = 'amber';
  private lastEventTimer = 0;
  private lastRunOutcome: RunOutcome | null = null;

  // Horn & high-beam
  private hornActiveTimer = 0;
  private highBeamCooldown = 0;
  private highBeamActiveTimer = 0;

  // 24h cycle (randomized start time-of-day per run)
  private timeHours24 = 7.0;
  private lastStartHour = -1;
  private currentNightFactor = 0.18;

  // Launch Hub -> Race Start Camera Swoop
  private launchCamBlend = 0;
  private launchStartPos = new THREE.Vector3();
  private launchStartTarget = new THREE.Vector3();

  // Spawning cursors
  private nextPropDist = 14;
  private nextPoleDist = 20;
  private nextHorizonPropDist = 20;
  private nextTrafficDist = 42;
  private nextOncomingDist = 30;
  private nextCattleDist = 200;
  private nextTrafficId = 1;
  private lastChowkDist = -999;
  private lastConnectedRoadDist = -999;

  // Input state
  private keys = new Set<string>();
  private touchInput: TouchInputState = {
    left: false,
    right: false,
    throttle: false,
    brake: false,
    horn: false,
    boost: false,
    highBeam: false,
  };
  private garageOrbitAngle = 0.46;
  private hornLatch = false;
  private highBeamLatch = false;
  private camLatch = false;

  // Circuit racing telemetry, fixed-step accumulator & helmet-cam springs
  private physicsAccum = 0;
  private lap = 1;
  private totalLaps = 3;
  private lapTimeSec = 0;
  private bestLapTimeSec: number | null = null;
  private lastLapTimeSec: number | null = null;
  private sectorIndex: 1 | 2 | 3 = 1;
  private sectorTimesSec: [number | null, number | null, number | null] = [null, null, null];
  private bestSectorTimesSec: [number | null, number | null, number | null] = [null, null, null];
  private lapDeltaSec: number | null = null;
  private curLapLut = new Float32Array(LAP_LUT_BINS);
  private bestLapLut = new Float32Array(LAP_LUT_BINS);
  private tireTempC = 68;
  private tireSlipRatio = 0;
  private brakeTempRatio = 0;
  private draftStrength = 0;
  private throttleLoadSmooth = 0;
  private isBrakingNow = false;
  private prevRivalRelS = new Float32Array(8);
  private camPitchSpring = 0;
  private camPitchSpringVel = 0;
  private camRollSpring = 0;
  private camRollSpringVel = 0;
  private camLatLag = 0;
  private camLatLagVel = 0;
  private camWorldX = 0;
  private camWorldY = 2.55;
  private camWorldZ = 4.35;

  // Loop
  private frameId = 0;
  private lastTimeMs = performance.now();
  private hudEmitAccum = 0;
  private dashUpdateAccum = 0;
  private disposed = false;
  private webglError: string | null = null;
  private gpuDisabledInBrowser = false;
  private contextLostHandler = (e: Event): void => {
    e.preventDefault();
    console.warn('[HighwayEngine] WebGL context lost.');
    this.webglError = 'WebGL context was lost. Click Retry 3D or reload to continue.';
    this.emitHudSnapshot();
  };
  private contextRestoredHandler = (): void => {
    this.webglError = null;
    this.emitHudSnapshot();
  };
  private contextCreationErrorHandler = (e: Event): void => {
    const statusMsg = (e as WebGLContextEvent).statusMessage || 'Unknown WebGL creation error';
    if (/GL_VENDOR\s*=\s*Disabled|GL_RENDERER\s*=\s*Disabled/i.test(statusMsg)) {
      this.gpuDisabledInBrowser = true;
    }
    console.warn('[HighwayEngine] webglcontextcreationerror:', statusMsg);
  };

  constructor(
    container: HTMLElement,
    initialBike: BikeClassId,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onGameOver: (snapshot: HudSnapshot, status: 'victory' | 'time_up' | 'wrecked') => void,
    initialQuality: 'low' | 'medium' | 'high' = 'medium',
    initialShadows = true
  ) {
    this.container = container;
    this.selectedBike = initialBike;
    this.onHudUpdate = onHudUpdate;
    this.onGameOver = onGameOver;
    this.graphicsQuality = initialQuality;
    this.shadowsEnabled = initialShadows;

    this.initScene();
    if (this.webglError) {
      this.emitHudSnapshot();
      return;
    }
    this.attachEvents();
    this.emitHudSnapshot();
    this.startLoop();
  }

  private createWebGLContext(canvas: HTMLCanvasElement): {
    gl: WebGL2RenderingContext | WebGLRenderingContext | null;
    isSoftware: boolean;
    isWebGL2: boolean;
  } {
    this.gpuDisabledInBrowser = false;
    canvas.addEventListener('webglcontextcreationerror', this.contextCreationErrorHandler);

    const attempts: Array<{
      kind: 'webgl2' | 'webgl';
      opts: WebGLContextAttributes;
    }> = [
      {
        kind: 'webgl2',
        opts: {
          antialias: false,
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false,
        },
      },
      {
        kind: 'webgl2',
        opts: {
          antialias: false,
          failIfMajorPerformanceCaveat: false,
        },
      },
      {
        kind: 'webgl',
        opts: {
          antialias: false,
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false,
        },
      },
    ];

    for (const attempt of attempts) {
      if (this.gpuDisabledInBrowser) break;
      try {
        const gl =
          attempt.kind === 'webgl2'
            ? canvas.getContext('webgl2', attempt.opts)
            : canvas.getContext('webgl', attempt.opts);
        if (gl) {
          let gpu = '';
          try {
            const ext = gl.getExtension('WEBGL_debug_renderer_info');
            const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
            gpu = String(gl.getParameter(param) ?? '');
          } catch (infoErr) {
            console.warn('[HighwayEngine] Failed reading WebGL renderer info:', infoErr);
          }
          return {
            gl,
            isSoftware: /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu),
            isWebGL2: attempt.kind === 'webgl2',
          };
        }
      } catch (err) {
        console.warn(`[HighwayEngine] ${attempt.kind} getContext failed:`, attempt.opts, err);
      }
    }

    return { gl: null, isSoftware: true, isWebGL2: false };
  }

  private initScene(): void {
    const canvasEl = document.createElement('canvas');
    const { gl, isSoftware, isWebGL2 } = this.createWebGLContext(canvasEl);
    this.isSoftwareGl = isSoftware;
    if (!gl) {
      console.warn(
        '[HighwayEngine] WebGL is disabled or unavailable in this browser environment.'
      );
      canvasEl.removeEventListener('webglcontextcreationerror', this.contextCreationErrorHandler);
      this.webglError = this.gpuDisabledInBrowser
        ? 'WebGL is disabled in this browser session. Enable Graphics Acceleration in browser settings (chrome://settings/system) and restart the browser.'
        : 'WebGL rendering context could not be initialized on this device. Try enabling Graphics Acceleration in browser settings or restarting the browser.';
      return;
    }

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: canvasEl,
        context: gl,
        antialias: false,
        powerPreference: 'default',
      });
    } catch (err) {
      console.error(
        `[HighwayEngine] THREE.WebGLRenderer initialization failed (WebGL${isWebGL2 ? '2' : '1'}):`,
        err
      );
      canvasEl.removeEventListener('webglcontextcreationerror', this.contextCreationErrorHandler);
      this.webglError =
        'WebGL rendering context could not be initialized on this device. Check browser console for details or enable Graphics Acceleration.';
      return;
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    const targetDpr =
      this.isSoftwareGl || this.graphicsQuality === 'low'
        ? 1
        : this.graphicsQuality === 'medium'
        ? Math.min(window.devicePixelRatio || 1, 1.25)
        : Math.min(window.devicePixelRatio || 1, 1.5);
    this.renderer.setPixelRatio(targetDpr);
    this.renderer.setSize(
      this.container.clientWidth || window.innerWidth,
      this.container.clientHeight || window.innerHeight
    );
    this.renderer.shadowMap.enabled =
      !this.isSoftwareGl && this.graphicsQuality !== 'low' && this.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.addEventListener('webglcontextlost', this.contextLostHandler);
    canvas.addEventListener('webglcontextrestored', this.contextRestoredHandler);

    this.container.innerHTML = '';
    this.container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xd98a4b, 0.0042);

    const aspect =
      (this.container.clientWidth || window.innerWidth) /
      Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(68, aspect, 0.12, 1250);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.09).texture;
    pmrem.dispose();

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.timeHours24 = this.pickRandomStartHour();

    this.setupLightingAndSky();
    this.circuitTrack = new CircuitTrack(getTrackConfig(this.trackId));
    this.circuitGroup = this.circuitTrack.buildCircuitGroup(this.textures, this.graphicsQuality);
    this.scene.add(this.circuitGroup);
    this.setupRoadAndHorizonPool();
    this.setupInstancedFoliage();
    this.setupPlayerBikes();
    this.setupVolumetricLighting();
    this.setupRivals();
    this.setupHornAndSpeedEffects();

    // Disable legacy scrolling highway pool in favor of static closed-loop GP circuit
    this.setHighwaySceneryVisible(false);
    this.circuitGroup.visible = true;

    this.resetWorldObjects();
    this.applyDayNightCycle(this.timeHours24);

    if (!this.isSoftwareGl && isWebGL2 && this.graphicsQuality !== 'low') {
      const w = this.container.clientWidth || window.innerWidth;
      const h = Math.max(1, this.container.clientHeight || window.innerHeight);
      const rt = new THREE.WebGLRenderTarget(w, h, {
        type: THREE.HalfFloatType,
        samples: 0,
      });
      this.composer = new EffectComposer(this.renderer, rt);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5))),
        0.2,
        0.22,
        0.95
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private setupLightingAndSky(): void {
    this.hemiLight = new THREE.HemisphereLight(0xfdba74, 0x573b28, 0.82);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffa94d, 1.95);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 112;
    this.sunLight.shadow.camera.left = -18;
    this.sunLight.shadow.camera.right = 18;
    this.sunLight.shadow.camera.top = 26;
    this.sunLight.shadow.camera.bottom = -26;
    this.sunLight.shadow.bias = -0.00032;
    this.sunLight.shadow.normalBias = 0.032;
    this.sunLight.shadow.radius = 2.0;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0xcbd5e1, 0.42);
    this.rimLight.position.set(-22, 14, 28);
    this.rimLight.target.position.set(0, 0.8, -6);
    this.rimLight.castShadow = false;
    this.scene.add(this.rimLight);
    this.scene.add(this.rimLight.target);

    this.showroomSpot = new THREE.SpotLight(0xfff8eb, 0, 26, Math.PI / 4, 0.55, 1.0);
    this.showroomSpot.position.set(2.5, 6.8, 3.2);
    this.showroomSpot.target.position.set(0, 0.5, 0);
    this.showroomSpot.castShadow = false;
    this.showroomSpot.shadow.mapSize.width = 1024;
    this.showroomSpot.shadow.mapSize.height = 1024;
    this.showroomSpot.shadow.camera.near = 1.5;
    this.showroomSpot.shadow.camera.far = 18;
    this.showroomSpot.shadow.bias = -0.0003;
    this.showroomSpot.shadow.normalBias = 0.02;
    this.showroomSpot.shadow.radius = 3.0;
    this.scene.add(this.showroomSpot, this.showroomSpot.target);

    this.skyUniforms = {
      uTopColor: { value: new THREE.Color(0x2a4a78) },
      uHorizonColor: { value: new THREE.Color(0xf59e42) },
      uSunDir: { value: new THREE.Vector3(0.4, 0.25, -0.88).normalize() },
      uMoonDir: { value: new THREE.Vector3(-0.4, 0.35, -0.85).normalize() },
      uSunColor: { value: new THREE.Color(0xffcc77) },
      uNightFactor: { value: 0.18 },
      uTime: { value: 0 },
      uCloudCoverage: { value: 0.28 },
      uSkyTint: { value: new THREE.Color(0xffffff) },
      uRainbowStrength: { value: 0 },
      uLightningFlash: { value: 0 },
      uFogColor: { value: (this.scene.fog as THREE.FogExp2).color },
    };

    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uMoonDir;
        uniform vec3 uSunColor;
        uniform float uNightFactor;
        uniform float uTime;
        uniform float uCloudCoverage;
        uniform vec3 uSkyTint;
        uniform float uRainbowStrength;
        uniform float uLightningFlash;
        uniform vec3 uFogColor;
        varying vec3 vWorldDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float amp = 0.5;
          for (int i = 0; i < 4; i++) {
            v += amp * noise2(p);
            p *= 2.05;
            amp *= 0.5;
          }
          return v;
        }

        float sampleCloud(vec3 d, float t, float cov) {
          if (d.y <= 0.02) return 0.0;
          vec2 uv = d.xz / (d.y + 0.24) * 1.45 + vec2(t * 0.018, t * 0.011);
          float n = fbm(uv);
          float thresh = mix(0.66, 0.26, cov);
          return smoothstep(thresh, thresh + 0.22, n) * smoothstep(0.02, 0.18, d.y);
        }

        float sampleCirrus(vec3 d, float t) {
          if (d.y <= 0.04) return 0.0;
          vec2 uv = d.xz / (d.y + 0.16) * vec2(0.95, 2.2) + vec2(t * 0.008, -t * 0.004);
          float w = fbm(uv * 1.4);
          return smoothstep(0.56, 0.86, w) * smoothstep(0.04, 0.28, d.y);
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          vec3 sDir = normalize(uSunDir);
          vec3 mDir = normalize(uMoonDir);
          float sunDot = max(dot(dir, sDir), 0.0);
          float moonDot = max(dot(dir, mDir), 0.0);
          float elev = max(dir.y, 0.0);

          // 1. Physical Rayleigh sky dome gradient with twilight Belt of Venus opposite the sun
          float h = clamp(elev * 1.42 + 0.02, 0.0001, 1.0);
          float twilight = smoothstep(0.38, 0.02, sDir.y) * smoothstep(-0.22, 0.04, sDir.y);
          float rayleighCurve = mix(0.56, 0.42, twilight);
          vec3 col = mix(uHorizonColor, uTopColor, pow(h, rayleighCurve));
          // Slight warm-to-cool azimuthal sky tint toward vs away from the sun
          float sunAzimuthMix = smoothstep(-0.2, 0.9, dot(normalize(vec2(dir.x, dir.z) + 0.0001), normalize(vec2(sDir.x, sDir.z) + 0.0001)));
          col = mix(col, mix(col, uSunColor * 0.92 + uHorizonColor * 0.25, 0.28), sunAzimuthMix * (1.0 - elev * 0.65) * (1.0 - uNightFactor * 0.78) * (0.35 + twilight * 0.65));

          // Anti-solar Belt of Venus (soft rose-violet band opposite sunrise/sunset)
          float antiHoriz = exp(-abs(elev - 0.14) * 11.0) * smoothstep(0.0, 0.85, -dot(dir.xz, sDir.xz));
          col += vec3(0.46, 0.22, 0.36) * antiHoriz * twilight * (1.0 - uNightFactor * 0.6) * (1.0 - uCloudCoverage * 0.55) * 0.55;

          // Subtle night sky airglow + arched Milky Way band when clouds part
          if (uNightFactor > 0.42 && dir.y > 0.02) {
            float mwVis = smoothstep(0.45, 0.92, uNightFactor) * (1.0 - uCloudCoverage * 0.88) * smoothstep(0.04, 0.34, elev);
            vec3 mwAxis = normalize(vec3(0.42, 0.55, 0.72));
            float mwPlane = exp(-abs(dot(dir, mwAxis)) * 5.8);
            float mwTex = fbm(dir.xz * 3.8 / (elev + 0.55) + vec2(dir.y * 2.2));
            col += vec3(0.11, 0.14, 0.24) * mwPlane * smoothstep(0.28, 0.82, mwTex) * mwVis * 0.75;
            // faint green-blue upper-atmosphere airglow near horizon
            col += vec3(0.03, 0.06, 0.08) * exp(-elev * 5.5) * mwVis * 0.55;
          }

          col = mix(col, col * uSkyTint, 0.34);

          // 2. Henyey-Greenstein Mie forward-scattering solar aureole & crisp sun disc
          float localCloud = sampleCloud(dir, uTime, uCloudCoverage);
          float g = 0.78;
          float cosT = dot(dir, sDir);
          float miePhase = (1.0 - g * g) / pow(max(1.0 + g * g - 2.0 * g * cosT, 0.0001), 1.5);
          float mieGlow = min(miePhase * 0.065, 0.85) * (1.0 - uNightFactor * 0.84) * (1.0 - localCloud * 0.65) * (0.65 + twilight * 0.7);
          float sunHalo = pow(max(sunDot, 0.0001), 18.0) * (0.42 - 0.32 * uNightFactor) * (1.0 - localCloud * 0.68);
          float sunDisc = smoothstep(0.9968, 0.9992, sunDot) * (1.0 - 0.86 * uNightFactor) * (1.0 - localCloud * 0.92);
          col += uSunColor * (mieGlow * 0.42 + sunHalo + sunDisc);

          // Silver Moon disc + cool Rayleigh halo at night
          float moonVis = smoothstep(0.28, 0.82, uNightFactor) * (1.0 - localCloud * 0.90);
          float moonHalo = pow(max(moonDot, 0.0001), 18.0) * 0.28 * moonVis;
          float moonWide = pow(max(moonDot, 0.0001), 4.0) * 0.08 * moonVis;
          float moonDisc = smoothstep(0.9978, 0.9993, moonDot) * 1.08 * moonVis;
          col += vec3(0.84, 0.90, 1.0) * (moonHalo + moonWide + moonDisc);

          // Multi-band Rainbow opposite the sun
          if (uRainbowStrength > 0.01 && dir.y > 0.02) {
            float antiSun = dot(dir, -sDir);
            float bowBand = 1.0 - smoothstep(0.0, 0.055, abs(antiSun - 0.74));
            float tBow = clamp((antiSun - 0.685) / 0.11, 0.0, 1.0);
            vec3 rb = mix(vec3(0.95, 0.25, 0.2), vec3(0.98, 0.85, 0.2), smoothstep(0.15, 0.42, tBow));
            rb = mix(rb, vec3(0.2, 0.88, 0.45), smoothstep(0.42, 0.65, tBow));
            rb = mix(rb, vec3(0.25, 0.55, 0.98), smoothstep(0.65, 0.92, tBow));
            float bowFade = smoothstep(0.02, 0.14, dir.y) * (1.0 - uNightFactor * 0.85) * (1.0 - localCloud * 0.55);
            col += rb * bowBand * bowFade * uRainbowStrength * 0.46;
          }

          // 3. High-altitude wispy cirrus deck catching late sunset glow
          if (dir.y > 0.04) {
            float cirrus = sampleCirrus(dir, uTime) * (1.0 - localCloud * 0.7);
            vec3 cirrusCol = mix(vec3(0.96, 0.97, 1.0), uSunColor * 1.15 + uHorizonColor * 0.35, 0.35 + twilight * 0.55);
            cirrusCol *= mix(1.0, 0.18, uNightFactor);
            col = mix(col, cirrusCol, cirrus * 0.28 * (1.0 - smoothstep(0.6, 0.95, uCloudCoverage) * 0.7));
          }

          // 4. Self-shadowed volumetric cumulus deck with directional sun tops, storm underbellies & silver lining
          if (dir.y > 0.02) {
            vec3 litProbeDir = normalize(mix(dir, uNightFactor > 0.55 ? mDir : sDir, 0.11));
            float cloudLitSample = sampleCloud(litProbeDir, uTime, uCloudCoverage);
            float selfLight = clamp(0.55 + (localCloud - cloudLitSample) * 1.45, 0.12, 1.0);
            float stormAmt = smoothstep(0.35, 0.88, uCloudCoverage);

            vec3 dayTop = mix(vec3(1.0, 0.99, 0.97), uHorizonColor * 1.12 + uSunColor * 0.22, 0.3 + twilight * 0.45);
            vec3 dayBase = mix(vec3(0.46, 0.54, 0.66), uTopColor * 0.72 + uHorizonColor * 0.22, 0.52);
            vec3 stormTop = mix(vec3(0.34, 0.40, 0.49), uTopColor * 0.92, 0.42);
            vec3 stormBase = mix(vec3(0.11, 0.14, 0.20), uTopColor * 0.45, 0.48);

            vec3 cTop = mix(dayTop, stormTop, stormAmt * 0.85);
            vec3 cBase = mix(dayBase, stormBase, stormAmt * 0.9);
            vec3 cloudCol = mix(cBase, cTop, selfLight);
            cloudCol *= (1.0 - 0.76 * uNightFactor);
            // Forward-scattered silver/gold cloud rims
            float rimTrans = (1.0 - localCloud * 0.55) * selfLight;
            cloudCol += uSunColor * pow(max(sunDot, 0.0001), 10.0) * (0.45 * rimTrans + 0.18) * (1.0 - uNightFactor);
            cloudCol += vec3(0.76, 0.86, 1.0) * pow(max(moonDot, 0.0001), 14.0) * (0.28 * rimTrans + 0.08) * uNightFactor;
            col = mix(col, cloudCol, localCloud * (0.58 + 0.38 * uCloudCoverage));
          }

          // 5. Radial volumetric crepuscular god rays breaking through cloud gaps (sun by day, moon by night)
          if (dir.y > -0.05) {
            float raySunGate = pow(max(sunDot, 0.0001), 3.6) * (1.0 - uNightFactor * 0.86) * smoothstep(-0.08, 0.16, sDir.y);
            if (raySunGate > 0.01) {
              float rayVis = 0.0;
              float wSum = 0.0;
              for (int i = 1; i <= 6; i++) {
                float fi = float(i) / 6.0;
                float weight = (1.0 - fi * 0.65);
                vec3 mDirStep = normalize(mix(dir, sDir, fi * 0.88));
                float occ = sampleCloud(mDirStep, uTime, uCloudCoverage);
                rayVis += (1.0 - occ * 0.92) * weight;
                wSum += weight;
              }
              rayVis /= wSum;
              float az = atan(dir.x - sDir.x, dir.y - sDir.y + 0.0001);
              float streak = 0.55 + 0.45 * sin(az * 13.0 + uTime * 0.04) * cos(az * 7.0 - uTime * 0.03);
              float sunShaftPow = raySunGate * rayVis * streak * (0.28 + 0.42 * smoothstep(0.18, 0.65, uCloudCoverage));
              col += uSunColor * sunShaftPow * 0.38;
            }

            float rayMoonGate = pow(max(moonDot, 0.0001), 4.8) * smoothstep(0.32, 0.85, uNightFactor) * smoothstep(0.0, 0.18, mDir.y);
            if (rayMoonGate > 0.01) {
              float mRayVis = 0.0;
              for (int i = 1; i <= 4; i++) {
                float fi = float(i) / 4.0;
                vec3 mStep = normalize(mix(dir, mDir, fi * 0.85));
                mRayVis += 1.0 - sampleCloud(mStep, uTime, uCloudCoverage) * 0.9;
              }
              mRayVis *= 0.25;
              col += vec3(0.68, 0.80, 1.0) * rayMoonGate * mRayVis * 0.16;
            }
          }

          // Lightning illumination burst across clouds
          col += vec3(0.76, 0.86, 1.0) * uLightningFlash * (0.45 + 0.55 * localCloud);

          // 6. Seamless horizon aerial haze blend matching scene.fog.color so terrain/ocean vanish invisibly
          float horizonBand = exp(-max(dir.y, 0.0) * 14.0) * smoothstep(-0.18, 0.02, dir.y);
          col = mix(col, uFogColor, horizonBand * 0.52);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(1080, 32, 24), skyMat);
    this.scene.add(this.skyDome);

    const starCount = 420;
    const starPos = new Float32Array(starCount * 3);
    const starSeed = new Float32Array(starCount);
    const starSize = new Float32Array(starCount);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.45;
      const r = 980;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi) + 12;
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      starSeed[i] = Math.random() * Math.PI * 2;
      starSize[i] = 1.6 + Math.pow(Math.random(), 2.2) * 3.4;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('aSeed', new THREE.BufferAttribute(starSeed, 1));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
    this.starMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: this.skyUniforms.uTime,
        uOpacity: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float aSeed;
        attribute float aSize;
        uniform float uTime;
        varying float vTwinkle;
        varying float vTemp;
        void main() {
          vTemp = fract(aSeed * 1.73);
          vTwinkle = 0.62 + 0.38 * sin(uTime * (1.2 + vTemp * 2.1) + aSeed * 6.28318);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying float vTwinkle;
        varying float vTemp;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
          float glow = pow(max(1.0 - d, 0.0001), 2.2);
          if (glow < 0.01) discard;
          vec3 warm = vec3(1.0, 0.88, 0.72);
          vec3 cool = vec3(0.76, 0.86, 1.0);
          vec3 starCol = mix(cool, warm, smoothstep(0.25, 0.85, vTemp));
          gl_FragColor = vec4(starCol, glow * vTwinkle * uOpacity);
        }
      `,
    });
    this.starPoints = new THREE.Points(starGeo, this.starMat);
    this.scene.add(this.starPoints);

    // Pre-allocated Monsoon & Cyclone Rain Streaks
    const rainCount = 240;
    this.rainPositions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 32;
      const ry = Math.random() * 16;
      const rz = -Math.random() * 44;
      const idx = i * 6;
      this.rainPositions[idx] = rx;
      this.rainPositions[idx + 1] = ry;
      this.rainPositions[idx + 2] = rz;
      this.rainPositions[idx + 3] = rx - 0.14;
      this.rainPositions[idx + 4] = ry - 0.95;
      this.rainPositions[idx + 5] = rz + 0.18;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0, depthWrite: false })
    );
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);

    // Pre-allocated Summer Heat Drift Particles (kept OUTSIDE central riding sightline so visibility stays crystal clear)
    const dustCount = 120;
    this.dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      this.dustPositions[i * 3] = side * (4.2 + Math.random() * 14);
      this.dustPositions[i * 3 + 1] = 0.35 + Math.random() * 4.5;
      this.dustPositions[i * 3 + 2] = -Math.random() * 46;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPositions, 3));
    const dustSeeds = new Float32Array(dustCount);
    for (let i = 0; i < dustCount; i++) dustSeeds[i] = Math.random();
    dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeeds, 1));
    this.dustMat = new THREE.ShaderMaterial({
      uniforms: {
        uOpacity: { value: 0 },
        uColor: { value: new THREE.Color(0xe6ad65) },
      },
      transparent: true,
      depthWrite: false,
      vertexShader: `
        attribute float aSeed;
        varying float vSeed;
        void main() {
          vSeed = aSeed;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp((22.0 + aSeed * 28.0) / max(1.0, -mvPos.z), 2.0, 12.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        uniform vec3 uColor;
        varying float vSeed;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
          float soft = pow(max(1.0 - d, 0.0001), 2.2);
          if (soft < 0.01) discard;
          vec3 col = mix(uColor, vec3(1.0, 0.96, 0.85), vSeed * 0.4);
          gl_FragColor = vec4(col, soft * uOpacity * (0.55 + vSeed * 0.45));
        }
      `,
    });
    this.dustPoints = new THREE.Points(dustGeo, this.dustMat);
    this.dustPoints.frustumCulled = false;
    this.dustPoints.visible = false;
    this.scene.add(this.dustPoints);

    // Pre-allocated Snowfall Flakes
    const snowCount = 220;
    this.snowPositions = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      this.snowPositions[i * 3] = (Math.random() - 0.5) * 34;
      this.snowPositions[i * 3 + 1] = Math.random() * 16;
      this.snowPositions[i * 3 + 2] = -Math.random() * 48;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
    this.snowPoints = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({
        map: this.textures.snowSprite,
        color: 0xffffff,
        size: 0.28,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    this.snowPoints.frustumCulled = false;
    this.snowPoints.visible = false;
    this.scene.add(this.snowPoints);

    // Pre-allocated Tumbling Autumn Leaves
    const leafCount = 140;
    this.leafPositions = new Float32Array(leafCount * 3);
    for (let i = 0; i < leafCount; i++) {
      this.leafPositions[i * 3] = (Math.random() - 0.5) * 32;
      this.leafPositions[i * 3 + 1] = 0.5 + Math.random() * 14;
      this.leafPositions[i * 3 + 2] = -Math.random() * 46;
    }
    const leafGeo = new THREE.BufferGeometry();
    leafGeo.setAttribute('position', new THREE.BufferAttribute(this.leafPositions, 3));
    this.leafPoints = new THREE.Points(
      leafGeo,
      new THREE.PointsMaterial({
        map: this.textures.leafSprite,
        size: 0.36,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    this.leafPoints.frustumCulled = false;
    this.leafPoints.visible = false;
    this.scene.add(this.leafPoints);

    // Pre-allocated Indian Sakura Pink Blossom Petals
    const sakuraCount = 160;
    this.sakuraPositions = new Float32Array(sakuraCount * 3);
    for (let i = 0; i < sakuraCount; i++) {
      this.sakuraPositions[i * 3] = (Math.random() - 0.5) * 32;
      this.sakuraPositions[i * 3 + 1] = 0.5 + Math.random() * 14;
      this.sakuraPositions[i * 3 + 2] = -Math.random() * 46;
    }
    const sakuraGeo = new THREE.BufferGeometry();
    sakuraGeo.setAttribute('position', new THREE.BufferAttribute(this.sakuraPositions, 3));
    this.sakuraPoints = new THREE.Points(
      sakuraGeo,
      new THREE.PointsMaterial({
        map: this.textures.sakuraSprite,
        size: 0.34,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    this.sakuraPoints.frustumCulled = false;
    this.sakuraPoints.visible = false;
    this.scene.add(this.sakuraPoints);

    // Distant Twisting Shader Cyclone Funnel + Swirling Debris + Horizontal Highway Wind Gusts
    this.cycloneGroup = new THREE.Group();
    this.cycloneFunnelUniforms = {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
    };
    const funnelGeo = new THREE.CylinderGeometry(36, 2.9, 92, 32, 22, true);
    funnelGeo.translate(0, 46, 0);
    const funnelMat = new THREE.ShaderMaterial({
      uniforms: this.cycloneFunnelUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          float h = clamp(p.y / 92.0, 0.0, 1.0);
          float sway = sin(h * 5.2 - uTime * 2.4) * (1.2 + h * 4.5);
          float swayZ = cos(h * 4.3 - uTime * 2.0) * (0.8 + h * 3.0);
          p.x += sway;
          p.z += swayZ;
          float spin = uTime * (4.6 - h * 2.2);
          float cs = cos(spin);
          float sn = sin(spin);
          p.xz = vec2(p.x * cs - p.z * sn, p.x * sn + p.z * cs);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        varying vec2 vUv;
        void main() {
          float spiralA = sin((vUv.x * 18.8495) + (vUv.y * 16.0) - uTime * 9.5);
          float spiralB = sin((vUv.x * 31.4159) - (vUv.y * 11.0) - uTime * 13.0);
          float wisps = smoothstep(-0.35, 0.78, spiralA * 0.6 + spiralB * 0.4);
          float fadeEnds = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.76, 1.0, vUv.y));
          float alpha = (0.14 + wisps * 0.56) * fadeEnds * clamp(uIntensity, 0.0, 1.15);
          vec3 col = mix(vec3(0.14, 0.18, 0.24), vec3(0.45, 0.52, 0.62), wisps * 0.75 + vUv.y * 0.25);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const funnelMesh = new THREE.Mesh(funnelGeo, funnelMat);
    this.cycloneGroup.add(funnelMesh);

    const vortexCount = 240;
    this.cycloneVortexPositions = new Float32Array(vortexCount * 3);
    for (let i = 0; i < vortexCount; i++) {
      const h = Math.random();
      const ang = Math.random() * Math.PI * 2;
      const rad = 3.5 + h * 32 + Math.random() * 4;
      this.cycloneVortexPositions[i * 3] = Math.cos(ang) * rad;
      this.cycloneVortexPositions[i * 3 + 1] = h * 84;
      this.cycloneVortexPositions[i * 3 + 2] = Math.sin(ang) * rad;
    }
    const vortexGeo = new THREE.BufferGeometry();
    vortexGeo.setAttribute('position', new THREE.BufferAttribute(this.cycloneVortexPositions, 3));
    const vortexSeeds = new Float32Array(vortexCount);
    for (let i = 0; i < vortexCount; i++) vortexSeeds[i] = Math.random();
    vortexGeo.setAttribute('aSeed', new THREE.BufferAttribute(vortexSeeds, 1));
    this.cycloneVortexPoints = new THREE.Points(
      vortexGeo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: `
          attribute float aSeed;
          varying float vSeed;
          void main() {
            vSeed = aSeed;
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = clamp((190.0 + aSeed * 210.0) / max(1.0, -mvPos.z), 2.0, 20.0);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: `
          varying float vSeed;
          void main() {
            vec2 p = gl_PointCoord - vec2(0.5);
            float d = length(p * vec2(1.0, 0.72 + vSeed * 0.56)) * 2.0;
            float soft = pow(max(1.0 - d, 0.0001), 1.8);
            if (soft < 0.01) discard;
            vec3 grit = vec3(0.24, 0.29, 0.36);
            vec3 mist = vec3(0.66, 0.74, 0.84);
            vec3 col = mix(grit, mist, smoothstep(0.35, 0.85, vSeed));
            gl_FragColor = vec4(col, soft * (0.28 + vSeed * 0.34));
          }
        `,
      })
    );
    this.cycloneVortexPoints.frustumCulled = false;
    this.cycloneGroup.add(this.cycloneVortexPoints);

    this.cycloneGroup.position.set(-54, -2, -168);
    this.cycloneGroup.visible = false;
    this.scene.add(this.cycloneGroup);

    // Fast Horizontal Air-Gust Wind Streaks across the highway during Cyclone
    const windCount = 160;
    this.cycloneAirPositions = new Float32Array(windCount * 6);
    for (let i = 0; i < windCount; i++) {
      const wx = (Math.random() - 0.5) * 38;
      const wy = 0.25 + Math.random() * 8.5;
      const wz = -Math.random() * 52;
      const idx = i * 6;
      this.cycloneAirPositions[idx] = wx;
      this.cycloneAirPositions[idx + 1] = wy;
      this.cycloneAirPositions[idx + 2] = wz;
      this.cycloneAirPositions[idx + 3] = wx - 2.6;
      this.cycloneAirPositions[idx + 4] = wy + 0.1;
      this.cycloneAirPositions[idx + 5] = wz + 0.35;
    }
    const windGeo = new THREE.BufferGeometry();
    windGeo.setAttribute('position', new THREE.BufferAttribute(this.cycloneAirPositions, 3));
    this.cycloneAirLines = new THREE.LineSegments(
      windGeo,
      new THREE.LineBasicMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    this.cycloneAirLines.frustumCulled = false;
    this.cycloneAirLines.visible = false;
    this.scene.add(this.cycloneAirLines);

    // Forked 3D Sky Lightning Bolt
    this.lightningBolt = new THREE.LineSegments(
      createLightningBoltGeometry(),
      new THREE.LineBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.95 })
    );
    this.lightningBolt.visible = false;
    this.scene.add(this.lightningBolt);
  }

  private setupRoadAndHorizonPool(): void {
    this.roadMaterials = {
      national_highway: new THREE.MeshPhysicalMaterial({
        map: this.textures.asphaltNH,
        normalMap: this.textures.asphaltNormal,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughness: 0.94,
        metalness: 0.0,
        clearcoat: 0,
        clearcoatRoughness: 0.3,
        envMapIntensity: 0.1,
      }),
      state_highway: new THREE.MeshPhysicalMaterial({
        map: this.textures.asphaltSH,
        normalMap: this.textures.asphaltNormal,
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughness: 0.95,
        metalness: 0.0,
        clearcoat: 0,
        clearcoatRoughness: 0.3,
        envMapIntensity: 0.1,
      }),
      district_road: new THREE.MeshPhysicalMaterial({
        map: this.textures.asphaltDistrict,
        normalMap: this.textures.asphaltNormal,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.97,
        metalness: 0.0,
        clearcoat: 0,
        clearcoatRoughness: 0.3,
        envMapIntensity: 0.08,
      }),
      marketplace: new THREE.MeshPhysicalMaterial({
        map: this.textures.asphaltMarket,
        normalMap: this.textures.asphaltNormal,
        normalScale: new THREE.Vector2(0.78, 0.78),
        roughness: 0.95,
        metalness: 0.0,
        clearcoat: 0,
        clearcoatRoughness: 0.3,
        envMapIntensity: 0.1,
      }),
    };

    const tNormScale = new THREE.Vector2(0.65, 0.65);
    const fieldsMat = new THREE.MeshStandardMaterial({
      map: this.textures.terrainFields,
      normalMap: this.textures.terrainNormal,
      normalScale: tNormScale,
      roughnessMap: this.textures.terrainRoughness,
      roughness: 0.98,
      metalness: 0.0,
    });
    const jungleMat = new THREE.MeshStandardMaterial({
      map: this.textures.terrainJungle,
      normalMap: this.textures.terrainNormal,
      normalScale: tNormScale,
      roughnessMap: this.textures.terrainRoughness,
      roughness: 0.97,
      metalness: 0.0,
    });
    const desertMat = new THREE.MeshStandardMaterial({
      map: this.textures.terrainDesert,
      normalMap: this.textures.terrainNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: this.textures.terrainRoughness,
      roughness: 0.98,
      metalness: 0.0,
    });
    const snowMat = new THREE.MeshStandardMaterial({
      map: this.textures.terrainSnow,
      normalMap: this.textures.terrainNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.82,
      metalness: 0.04,
      envMapIntensity: 0.9,
    });
    const beachMat = new THREE.MeshStandardMaterial({
      map: this.textures.terrainBeach,
      normalMap: this.textures.terrainNormal,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughnessMap: this.textures.terrainRoughness,
      roughness: 0.95,
      metalness: 0.0,
    });
    const teaMat = new THREE.MeshStandardMaterial({
      map: this.textures.terrainTea,
      normalMap: this.textures.terrainNormal,
      normalScale: tNormScale,
      roughnessMap: this.textures.terrainRoughness,
      roughness: 0.94,
      metalness: 0.0,
    });
    const paddyMat = new THREE.MeshStandardMaterial({
      map: this.textures.terrainPaddy,
      normalMap: this.textures.terrainNormal,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughnessMap: this.textures.terrainRoughness,
      roughness: 0.9,
      metalness: 0.04,
    });
    const cityMat = new THREE.MeshStandardMaterial({
      map: this.textures.terrainCity,
      normalMap: this.textures.stoneNormal,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughnessMap: this.textures.asphaltRoughness,
      roughness: 0.88,
      metalness: 0.08,
    });

    this.terrainMaterials = {
      countryside: fieldsMat,
      himalayas: fieldsMat,
      mountain_ghats: teaMat,
      river_fountains: fieldsMat,
      jungle: jungleMat,
      forest: jungleMat,
      desert: desertMat,
      snow_peaks: snowMat,
      sea_beach: beachMat,
      coastal_port: cityMat,
      tea_hills: teaMat,
      farmlands: paddyMat,
      temple_town: fieldsMat,
      metropolis: cityMat,
      airport_corridor: cityMat,
      railway_corridor: fieldsMat,
      agra_taj: fieldsMat,
      delhi_capital: cityMat,
      jaipur_pink: desertMat,
      mumbai_gateway: cityMat,
      hyderabad_charminar: cityMat,
      amritsar_golden: paddyMat,
      kolkata_howrah: cityMat,
      gujarat_kutch: snowMat,
      ladakh_pangong: snowMat,
      kerala_backwaters: jungleMat,
    };

    const applyWaterShader = (
      mat: THREE.MeshPhysicalMaterial,
      isOcean: boolean
    ): void => {
      mat.customProgramCacheKey = () =>
        isOcean ? 'water-shader-ocean-v2' : 'water-shader-river-v2';
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uWaterTime = this.waterTimeUniform;
        shader.uniforms.uWaterScroll = this.waterScrollUniform;
        shader.uniforms.uWaterStorm = this.waterStormUniform;
        shader.uniforms.uWaterRain = this.waterRainUniform;
        shader.uniforms.uWaterIsOcean = { value: isOcean ? 1.0 : 0.0 };
        // Share live sky/sun/moon uniform objects by reference so day-night updates require zero per-frame copies
        shader.uniforms.uWSunDir = this.skyUniforms.uSunDir;
        shader.uniforms.uWMoonDir = this.skyUniforms.uMoonDir;
        shader.uniforms.uWSunColor = this.skyUniforms.uSunColor;
        shader.uniforms.uWHorizonColor = this.skyUniforms.uHorizonColor;
        shader.uniforms.uWTopColor = this.skyUniforms.uTopColor;
        shader.uniforms.uWSkyTint = this.skyUniforms.uSkyTint;
        shader.uniforms.uWNightFactor = this.skyUniforms.uNightFactor;
        shader.uniforms.uWCloudCoverage = this.skyUniforms.uCloudCoverage;
        shader.uniforms.uWLightningFlash = this.skyUniforms.uLightningFlash;

        const ampScale = isOcean ? 1.0 : 0.44;
        const riverFlowSpeed = isOcean ? 0.0 : 2.35;

        shader.vertexShader =
          `uniform float uWaterTime;
uniform vec2 uWaterScroll;
uniform float uWaterStorm;
uniform float uWaterIsOcean;
varying vec2 vWaterUv;
varying vec2 vWaterWorldP;
varying vec3 vWaterWorldPos;
varying vec3 vWaterSlope;
varying float vWaterShoreMask;
varying float vWaterHeight;

float wVHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float wVNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(wVHash(i), wVHash(i + vec2(1.0, 0.0)), u.x),
    mix(wVHash(i + vec2(0.0, 1.0)), wVHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
void addGerstner(
  vec2 wp,
  float t,
  vec2 dir,
  float amp,
  float freq,
  float speed,
  float steep,
  inout vec3 disp,
  inout vec2 slope,
  inout float crest
) {
  vec2 d = normalize(dir);
  float phase = dot(d, wp) * freq + t * speed;
  float s = sin(phase);
  float c = cos(phase);
  float horiz = steep * amp * c;
  disp.x += d.x * horiz;
  disp.z -= d.y * horiz;
  disp.y += amp * s;
  float dk = amp * freq * c;
  slope.x += d.x * dk;
  slope.y += d.y * dk;
  crest += max(s, 0.0) * steep;
}
` + shader.vertexShader;

        shader.vertexShader = shader.vertexShader.replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
          vWaterUv = uv;
          vec2 wWorldP = vec2(position.x + uWaterScroll.x, uWaterScroll.y - position.z);
          vWaterWorldP = wWorldP;
          float wInnerMask = smoothstep(0.0, 0.22, uv.x);
          float wOuterMask = mix(1.0 - smoothstep(0.84, 1.0, uv.x) * 0.65, 1.0, uWaterIsOcean);
          float wShoreMask = wInnerMask * wOuterMask;
          vWaterShoreMask = wShoreMask;

          float wStormBoost = 1.0 + uWaterStorm * 0.85;
          float wAmpBase = ${ampScale.toFixed(3)} * wShoreMask * wStormBoost;
          vec2 wFlowP = wWorldP + vec2(0.0, uWaterTime * ${riverFlowSpeed.toFixed(3)});
          vec3 wDisp = vec3(0.0);
          vec2 wSlope = vec2(0.0);
          float wCrest = 0.0;

          if (uWaterIsOcean > 0.5) {
            addGerstner(wFlowP, uWaterTime, vec2(-0.92, 0.39), 0.24 * wAmpBase, 0.145, 1.55, 0.52, wDisp, wSlope, wCrest);
            addGerstner(wFlowP, uWaterTime, vec2(-0.74, -0.67), 0.14 * wAmpBase, 0.24, 1.95, 0.44, wDisp, wSlope, wCrest);
            addGerstner(wFlowP, uWaterTime, vec2(-0.32, 0.95), 0.075 * wAmpBase, 0.41, 2.55, 0.36, wDisp, wSlope, wCrest);
            addGerstner(wFlowP, uWaterTime, vec2(0.42, 0.91), 0.042 * wAmpBase, 0.68, 3.15, 0.28, wDisp, wSlope, wCrest);
          } else {
            addGerstner(wFlowP, uWaterTime, vec2(0.28, 0.96), 0.11 * wAmpBase, 0.30, 2.65, 0.36, wDisp, wSlope, wCrest);
            addGerstner(wFlowP, uWaterTime, vec2(-0.46, 0.89), 0.075 * wAmpBase, 0.48, 3.1, 0.32, wDisp, wSlope, wCrest);
            addGerstner(wFlowP, uWaterTime, vec2(0.76, 0.65), 0.048 * wAmpBase, 0.72, 2.4, 0.26, wDisp, wSlope, wCrest);
          }

          float wChop = (wVNoise(wFlowP * 0.12 + vec2(uWaterTime * 0.24, -uWaterTime * 0.18)) - 0.5) * 0.22 * wAmpBase;
          wDisp.y += wChop;
          vWaterHeight = wDisp.y;
          vWaterSlope = vec3(wSlope, clamp(wCrest * 0.78 + uWaterStorm * 0.24, 0.0, 1.35));
          objectNormal = normalize(vec3(-wSlope.x, 1.0, wSlope.y));`
        );

        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          transformed += wDisp;
          vWaterWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );

        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <common>',
          `#include <common>
uniform float uWaterTime;
uniform float uWaterStorm;
uniform float uWaterRain;
uniform float uWaterIsOcean;
uniform vec3 uWSunDir;
uniform vec3 uWMoonDir;
uniform vec3 uWSunColor;
uniform vec3 uWHorizonColor;
uniform vec3 uWTopColor;
uniform vec3 uWSkyTint;
uniform float uWNightFactor;
uniform float uWCloudCoverage;
uniform float uWLightningFlash;
varying vec2 vWaterUv;
varying vec2 vWaterWorldP;
varying vec3 vWaterWorldPos;
varying vec3 vWaterSlope;
varying float vWaterShoreMask;
varying float vWaterHeight;

float wFHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float wFNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(wFHash(i), wFHash(i + vec2(1.0, 0.0)), u.x),
    mix(wFHash(i + vec2(0.0, 1.0)), wFHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
float wFFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * wFNoise(p);
    p = p * 2.07 + vec2(13.1, 7.3);
    a *= 0.5;
  }
  return v;
}
float wCausticPattern(vec2 p, float t) {
  vec2 p1 = p * 0.42 + vec2(t * 0.22, -t * 0.14);
  vec2 p2 = p * 0.54 + vec2(-t * 0.19, t * 0.16);
  float c1 = sin(p1.x + sin(p1.y * 1.45 + t * 0.9) * 1.35);
  float c2 = sin(p2.y + sin(p2.x * 1.35 - t * 0.8) * 1.25);
  float web = 1.0 - abs(c1 * 0.55 + c2 * 0.45);
  return pow(clamp(web, 0.0001, 1.0), 4.0);
}
vec2 wRainRippleGrad(vec2 wp, float t) {
  vec2 cellUv = wp * 0.82;
  vec2 cell = floor(cellUv);
  vec2 local = fract(cellUv) - 0.5;
  float seed = wFHash(cell);
  float phase = fract(t * 0.88 + seed * 6.13);
  vec2 center = (vec2(wFHash(cell + 17.3), wFHash(cell + 43.7)) - 0.5) * 0.48;
  vec2 d = local - center;
  float r = length(d) + 0.0001;
  float ringPos = phase * 0.48;
  float env = (1.0 - phase) * exp(-abs(r - ringPos) * 24.0);
  float wave = cos((r - ringPos) * 68.0) * env;
  return (d / r) * wave * 0.42;
}
`
        );

        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float wCamDist = length(cameraPosition - vWaterWorldPos);
          float wDetailFade = 1.0 - smoothstep(42.0, 210.0, wCamDist);
          float wIsOcean = uWaterIsOcean;
          vec2 wFlowDrift = mix(vec2(0.0, uWaterTime * 1.85), vec2(uWaterTime * 0.34, -uWaterTime * 0.14), wIsOcean);

          // Sample dual counter-scrolling world-anchored capillary normal maps so ripples never swim
          #ifdef USE_NORMALMAP
            vec2 nUv1 = vWaterWorldP * mix(0.14, 0.085, wIsOcean) + vec2(uWaterTime * 0.045, uWaterTime * mix(0.19, -0.055, wIsOcean));
            vec2 nUv2 = vWaterWorldP * mix(0.27, 0.165, wIsOcean) + vec2(-uWaterTime * 0.038, uWaterTime * mix(0.26, 0.068, wIsOcean));
            vec3 nTex1 = texture2D(normalMap, nUv1).xyz * 2.0 - 1.0;
            vec3 nTex2 = texture2D(normalMap, nUv2).xyz * 2.0 - 1.0;
            vec2 capGrad = (nTex1.xy * 0.62 + nTex2.xy * 0.48);
          #else
            vec2 capGrad = vec2(0.0);
          #endif

          // Secondary harmonic wavelets for liquid micro-relief
          vec2 mwP = vWaterWorldP * mix(0.45, 0.28, wIsOcean) + wFlowDrift * 0.38;
          vec2 microWave = vec2(
            cos(mwP.x * 1.3 + mwP.y * 0.8 + uWaterTime * 1.65) * 0.09,
            sin(mwP.y * 1.5 - mwP.x * 0.9 - uWaterTime * 1.45) * 0.09
          );

          // Raindrop concentric ripples during rain & monsoon
          float wRainMask = clamp(uWaterRain, 0.0, 1.0);
          vec2 rainGrad = vec2(0.0);
          if (wRainMask > 0.05 && wDetailFade > 0.04) {
            rainGrad = (
              wRainRippleGrad(vWaterWorldP, uWaterTime) +
              wRainRippleGrad(vWaterWorldP * 1.37 + vec2(4.2, 9.1), uWaterTime * 1.13) * 0.72
            ) * wRainMask * wDetailFade;
          }

          float nStrength = mix(0.48, 0.64, wIsOcean) * (1.0 + uWaterStorm * 0.55) * mix(0.42, 1.0, vWaterShoreMask) * (0.28 + 0.72 * wDetailFade);
          vec2 wTotalSlope = vWaterSlope.xy + (capGrad * 0.68 + microWave) * nStrength + rainGrad;
          vec3 wFragN = normalize(vec3(-wTotalSlope.x, 1.0, wTotalSlope.y));

          // Depth profile with organic shoreline noise (Beer-Lambert absorption)
          float shoreWarp = (wFFbm(vWaterWorldP * 0.09 + vec2(0.0, uWaterTime * 0.05)) - 0.5) * 0.065;
          float wDepthT = clamp(vWaterUv.x + shoreWarp, 0.0, 1.0);
          float wOceanDeep = 1.0 - exp(-wDepthT * 4.4);
          vec3 oceanShallow = vec3(0.058, 0.285, 0.305);
          vec3 oceanMid = vec3(0.014, 0.118, 0.228);
          vec3 oceanAbyss = vec3(0.004, 0.024, 0.072);
          vec3 oceanCol = mix(oceanShallow, oceanMid, smoothstep(0.0, 0.36, wOceanDeep));
          oceanCol = mix(oceanCol, oceanAbyss, smoothstep(0.28, 1.0, wOceanDeep));

          // Subtle wet-sand tint right where water kisses the beach
          float wetEdge = 1.0 - smoothstep(0.0, 0.055, vWaterUv.x);
          oceanCol = mix(oceanCol, vec3(0.18, 0.24, 0.22), wetEdge * 0.45);

          // River bank-to-center emerald depth + flowing current streaks
          float bankDist = min(vWaterUv.x, 1.0 - vWaterUv.x);
          float riverDeep = smoothstep(0.0, 0.34, bankDist);
          vec3 riverCol = mix(vec3(0.052, 0.195, 0.175), vec3(0.011, 0.088, 0.118), riverDeep);
          float currentStreak = wFFbm(vec2(vWaterWorldP.x * 0.42, vWaterWorldP.y * 0.11 + uWaterTime * 0.72));
          riverCol += vec3(0.028, 0.085, 0.095) * smoothstep(0.52, 0.84, currentStreak) * riverDeep;

          vec3 wBaseCol = mix(riverCol, oceanCol, wIsOcean);

          // Storm / cloud / dusk mood dimming so water stays physically grounded
          float daySunVis = (1.0 - uWNightFactor * 0.72) * (1.0 - uWCloudCoverage * 0.36);
          wBaseCol *= mix(0.68, 1.08, daySunVis);

          // Animated underwater caustics in sunlit shallows
          float shallowMask = mix(1.0 - smoothstep(0.0, 0.32, bankDist), 1.0 - smoothstep(0.0, 0.28, wDepthT), wIsOcean);
          float causticVal = wCausticPattern(vWaterWorldP + wFlowDrift * 0.2, uWaterTime * 1.15);
          float causticBright = causticVal * shallowMask * (1.0 - uWNightFactor * 0.85) * (1.0 - uWCloudCoverage * 0.55) * wDetailFade;
          wBaseCol += vec3(0.18, 0.46, 0.50) * causticBright * mix(0.45, 0.72, wIsOcean);

          // Lacy organic foam: breaking coastal surf, river eddies & storm whitecaps
          float foamNoise = wFFbm(vWaterWorldP * 0.48 + vec2(uWaterTime * 0.18, uWaterTime * mix(0.42, -0.09, wIsOcean)));
          float foamLace = smoothstep(0.32, 0.72, foamNoise + 0.12);

          // Ocean breaking surf waves rolling onto the beach
          float surfSwash = 0.0;
          if (wIsOcean > 0.5) {
            float shoreLine = 1.0 - smoothstep(0.0, 0.055 + sin(uWaterTime * 1.25 + vWaterWorldP.y * 0.08) * 0.018, wDepthT);
            float breakerPhase = fract(wDepthT * 5.8 + uWaterTime * 0.26 + foamNoise * 0.28);
            float breakerBand = smoothstep(0.72, 0.89, breakerPhase) * (1.0 - smoothstep(0.89, 0.99, breakerPhase));
            float surfZone = 1.0 - smoothstep(0.02, 0.28, wDepthT);
            surfSwash = max(shoreLine * (0.62 + 0.38 * foamLace), breakerBand * surfZone * (0.55 + 0.75 * foamLace));
          } else {
            // Gentle foamy eddies clinging to both river banks + light riffles
            float edgeFoam = (1.0 - smoothstep(0.0, 0.095, bankDist)) * smoothstep(0.28, 0.68, foamNoise + 0.18);
            float riffle = smoothstep(0.72, 0.92, currentStreak) * riverDeep * 0.22;
            surfSwash = max(edgeFoam * 0.68, riffle);
          }

          // Wave-crest whitecaps amplified dynamically by wind / cyclone storms
          float capThreshold = mix(0.68, 0.28, clamp(uWaterStorm * 0.65, 0.0, 1.0));
          float whitecaps = smoothstep(capThreshold, capThreshold + 0.38, vWaterSlope.z + (foamNoise - 0.5) * 0.42) * foamLace * vWaterShoreMask;
          float wFoam = clamp(max(surfSwash, whitecaps * mix(0.42, 0.92, wIsOcean)), 0.0, 0.92);

          vec3 foamAlbedo = vec3(0.74, 0.82, 0.86) * mix(vec3(1.0), uWHorizonColor * 1.15 + vec3(0.18), 0.24) * mix(1.0, 0.34, uWNightFactor);
          foamAlbedo += vec3(0.42, 0.48, 0.58) * uWLightningFlash;
          diffuseColor.rgb = mix(wBaseCol, foamAlbedo, wFoam);`
        );

        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          roughnessFactor = mix(mix(roughnessFactor, 0.06, wRainMask * 0.42), 0.86, wFoam);`
        );

        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <metalnessmap_fragment>',
          `#include <metalnessmap_fragment>
          metalnessFactor *= (1.0 - wFoam);`
        );

        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <normal_fragment_maps>',
          `normal = normalize((viewMatrix * vec4(wFragN, 0.0)).xyz);`
        );

        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <clearcoat_normal_fragment_maps>',
          `clearcoatNormal = normal;`
        );

        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <lights_physical_fragment>',
          `#include <lights_physical_fragment>
          material.clearcoat *= (1.0 - wFoam);`
        );

        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
          // Dynamic Fresnel sky reflection + live sun/moon glitter path + SSS crest glow
          vec3 wViewDir = normalize(cameraPosition - vWaterWorldPos);
          vec3 wReflDir = reflect(-wViewDir, wFragN);
          float wReflElev = clamp(wReflDir.y * 1.45 + 0.04, 0.0001, 1.0);
          vec3 wSkyRefl = mix(uWHorizonColor, uWTopColor, pow(wReflElev, 0.6));
          wSkyRefl = mix(wSkyRefl, wSkyRefl * uWSkyTint, 0.35);
          vec3 wStormTint = mix(vec3(0.24, 0.30, 0.38), uWTopColor * 0.9, 0.42);
          wSkyRefl = mix(wSkyRefl, wStormTint, smoothstep(0.38, 0.88, uWCloudCoverage) * 0.58 * (1.0 - uWNightFactor * 0.55));
          wSkyRefl += vec3(0.55, 0.66, 0.88) * uWLightningFlash * 0.62;

          float wNdotV = max(dot(wFragN, wViewDir), 0.0);
          float wFresnel = (0.03 + 0.97 * pow(max(1.0 - wNdotV, 0.0001), 4.0)) * (1.0 - wFoam * 0.92);
          float reflWeight = clamp(wFresnel * mix(0.68, 0.78, wIsOcean), 0.0, 0.80);
          outgoingLight = mix(outgoingLight, wSkyRefl * mix(1.0, 0.58, uWNightFactor), reflWeight);

          // Crisp dual-lobe Sun glitter ribbon aligned with live sky dome sun
          vec3 wSunD = normalize(uWSunDir);
          vec3 wSunH = normalize(wSunD + wViewDir);
          float wSunNdotH = max(dot(wFragN, wSunH), 0.0001);
          float sunFade = (1.0 - uWNightFactor * 0.86) * (1.0 - uWCloudCoverage * 0.60) * (1.0 - wFoam);
          float sunGlint = (pow(wSunNdotH, 320.0) * 2.2 + pow(wSunNdotH, 36.0) * 0.24) * max(wSunD.y * 2.6, 0.0) * sunFade;
          outgoingLight += uWSunColor * sunGlint;

          // Silver Moon glitter ribbon at night
          vec3 wMoonD = normalize(uWMoonDir);
          vec3 wMoonH = normalize(wMoonD + wViewDir);
          float wMoonNdotH = max(dot(wFragN, wMoonH), 0.0001);
          float moonVis = smoothstep(0.28, 0.82, uWNightFactor) * (1.0 - uWCloudCoverage * 0.68) * (1.0 - wFoam);
          float moonGlint = (pow(wMoonNdotH, 240.0) * 1.35 + pow(wMoonNdotH, 32.0) * 0.16) * max(wMoonD.y * 2.4, 0.0) * moonVis;
          outgoingLight += vec3(0.76, 0.86, 1.0) * moonGlint;

          // Subsurface scattering emerald/aqua glow on backlit sunlit wave crests
          float sssDir = pow(clamp(dot(wViewDir, -wSunD), 0.0001, 1.0), 3.0);
          float sssCrest = clamp((vWaterHeight + 0.05) * mix(2.2, 1.65, wIsOcean), 0.0, 1.0) * (0.28 + 0.72 * vWaterSlope.z);
          outgoingLight += vec3(0.06, 0.42, 0.44) * sssDir * sssCrest * sunFade * 0.55;

          #include <opaque_fragment>`
        );
      };
    };

    this.riverWaterMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      normalMap: this.textures.waterNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.11,
      metalness: 0.12,
      clearcoat: 0.9,
      clearcoatRoughness: 0.07,
      ior: 1.333,
      reflectivity: 0.92,
      envMapIntensity: 1.2,
    });
    applyWaterShader(this.riverWaterMat, false);

    this.oceanWaterMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      normalMap: this.textures.waterNormal,
      normalScale: new THREE.Vector2(0.62, 0.62),
      roughness: 0.13,
      metalness: 0.12,
      clearcoat: 0.88,
      clearcoatRoughness: 0.09,
      ior: 1.333,
      reflectivity: 0.94,
      envMapIntensity: 1.25,
    });
    applyWaterShader(this.oceanWaterMat, true);

    this.medianMat = new THREE.MeshStandardMaterial({
      map: this.textures.medianBarrier,
      normalMap: this.textures.stoneNormal,
      normalScale: new THREE.Vector2(0.38, 0.38),
      roughness: 0.68,
    });
    this.breakerMat = new THREE.MeshStandardMaterial({
      color: 0x262626,
      roughness: 0.95,
    });
    this.chowkMat = new THREE.MeshStandardMaterial({
      color: 0x45413d,
      roughness: 0.92,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.hillMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.94,
    });
    this.snowHillMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.05,
    });
    this.desertHillMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.95,
    });

    const makeDynamicQuadGeo = (cols: number): THREE.BufferGeometry => {
      const geo = new THREE.BufferGeometry();
      const verts = new Float32Array(cols * 2 * 3);
      const norms = new Float32Array(cols * 2 * 3);
      for (let k = 0; k < cols * 2; k++) norms[k * 3 + 1] = 1;
      const uvs = new Float32Array(cols * 2 * 2);
      const indices: number[] = [];
      for (let c = 0; c < cols - 1; c++) {
        const a = c;
        const b = c + 1;
        const d = cols + c;
        const e = cols + c + 1;
        indices.push(a, b, e, a, e, d);
      }
      geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(norms, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      return geo;
    };

    const medianGeo = new THREE.BoxGeometry(0.42, 0.36, SEGMENT_LENGTH * 1.04);
    const chowkGeo = new THREE.PlaneGeometry(38, 9.5);
    chowkGeo.rotateX(-Math.PI / 2);

    const breakerGeo = new THREE.CylinderGeometry(0.18, 0.24, 1, 10);
    breakerGeo.rotateZ(Math.PI / 2);

    this.scene.add(this.roadGroup);

    for (let i = 0; i < SEGMENT_COUNT; i++) {
      const group = new THREE.Group();
      group.rotation.order = 'YXZ';

      const asphaltGeo = makeDynamicQuadGeo(2);
      const aspUv = asphaltGeo.attributes.uv as THREE.BufferAttribute;
      aspUv.setXY(0, 0, 0);
      aspUv.setXY(1, 1, 0);
      aspUv.setXY(2, 0, 1);
      aspUv.setXY(3, 1, 1);
      const asphaltMesh = new THREE.Mesh(asphaltGeo, this.roadMaterials.national_highway);
      asphaltMesh.frustumCulled = false;
      asphaltMesh.receiveShadow = true;

      const leftTerrainGeo = makeDynamicQuadGeo(5);
      const ltUv = leftTerrainGeo.attributes.uv as THREE.BufferAttribute;
      const ltUs = [0.0, 0.25, 0.56, 0.82, 1.0];
      for (let c = 0; c < 5; c++) {
        ltUv.setXY(c, ltUs[c], 0);
        ltUv.setXY(5 + c, ltUs[c], 1);
      }
      const leftTerrain = new THREE.Mesh(leftTerrainGeo, this.terrainMaterials.countryside);
      leftTerrain.frustumCulled = false;
      leftTerrain.receiveShadow = true;

      const rightTerrainGeo = makeDynamicQuadGeo(5);
      const rtUv = rightTerrainGeo.attributes.uv as THREE.BufferAttribute;
      const rtUs = [1.0, 0.82, 0.56, 0.25, 0.0];
      for (let c = 0; c < 5; c++) {
        rtUv.setXY(c, rtUs[c], 0);
        rtUv.setXY(5 + c, rtUs[c], 1);
      }
      const rightTerrain = new THREE.Mesh(rightTerrainGeo, this.terrainMaterials.countryside);
      rightTerrain.frustumCulled = false;
      rightTerrain.receiveShadow = true;

      const waterGeo = makeDynamicQuadGeo(WATER_COLS);
      const wtUv = waterGeo.attributes.uv as THREE.BufferAttribute;
      for (let c = 0; c < WATER_COLS; c++) {
        // Non-linear shore-biased spacing matches updateRoadSegments so UV.x remains linear in world distance
        const u = WATER_COL_T[c];
        wtUv.setXY(c, u, 0);
        wtUv.setXY(WATER_COLS + c, u, 1);
      }
      const waterMesh = new THREE.Mesh(waterGeo, this.riverWaterMat);
      waterMesh.frustumCulled = false;
      waterMesh.visible = false;
      waterMesh.receiveShadow = true;

      // Anchor-relative world-space stitched meshes grouped in roadGroup to skip unchanged vertex uploads
      this.roadGroup.add(asphaltMesh, leftTerrain, rightTerrain, waterMesh);

      const medianMesh = new THREE.Mesh(medianGeo, this.medianMat);
      medianMesh.position.y = 0.18;
      medianMesh.castShadow = false;
      group.add(medianMesh);

      const chowkCrossMesh = new THREE.Mesh(chowkGeo, this.chowkMat);
      chowkCrossMesh.position.y = 0.012;
      chowkCrossMesh.visible = false;
      chowkCrossMesh.receiveShadow = true;
      group.add(chowkCrossMesh);

      const speedBreakerMesh = new THREE.Mesh(breakerGeo, this.breakerMat);
      speedBreakerMesh.position.y = 0.06;
      speedBreakerMesh.scale.set(1, 0.45, 1.35);
      speedBreakerMesh.visible = false;
      group.add(speedBreakerMesh);

      this.roadGroup.add(group);
      this.segments.push({
        group,
        asphaltMesh,
        leftTerrain,
        rightTerrain,
        waterMesh,
        medianMesh,
        chowkCrossMesh,
        speedBreakerMesh,
        cachedSegIdx: -999999,
        cachedAnchorDist: -999999,
        cachedGarageHide: false,
        cachedHasMedian: true,
      });
    }

    // Band 3 Distant Horizon Mountain Ridges & Dunes (X: 165-415, spanning 900m forward)
    this.hillGeos = {
      green: createMountainRidgeGeometry(84, 68, 42, false),
      snow: createMountainRidgeGeometry(92, 74, 58, true),
      dune: createSandDuneGeometry(74, 62, 22),
    };
    for (let i = 0; i < 28; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const dist = Math.floor(i / 2) * 68;
      const hill = new THREE.Mesh(this.hillGeos.green, this.hillMat);
      hill.rotation.y = (i % 4) * 0.45 - 0.6;
      this.scene.add(hill);
      this.hills.push({
        mesh: hill,
        distance: dist,
        sideOffset: side * (175 + (i % 4) * 58),
      });
    }
  }

  private setupPlayerBikes(): void {
    this.playerRigs = {
      commuter: buildMotorcycleModel(BIKE_SPECS.commuter, null, this.textures, { isPlayer: true }),
      cruiser: buildMotorcycleModel(BIKE_SPECS.cruiser, null, this.textures, { isPlayer: true }),
      sport: buildMotorcycleModel(BIKE_SPECS.sport, null, this.textures, { isPlayer: true }),
      superbike: buildMotorcycleModel(BIKE_SPECS.superbike, null, this.textures, { isPlayer: true }),
      hatch_gt: buildPlayerCarModel(BIKE_SPECS.hatch_gt, null, this.textures, { isPlayer: true }),
      sedan_turbo: buildPlayerCarModel(BIKE_SPECS.sedan_turbo, null, this.textures, { isPlayer: true }),
      suv_4x4: buildPlayerCarModel(BIKE_SPECS.suv_4x4, null, this.textures, { isPlayer: true }),
    };

    (Object.keys(this.playerRigs) as BikeClassId[]).forEach((id) => {
      const rig = this.playerRigs[id];
      rig.root.visible = id === this.selectedBike;
      this.scene.add(rig.root);
    });
    this.activePlayerRig = this.playerRigs[this.selectedBike];

    const plinthGeo = new THREE.CylinderGeometry(2.65, 3.05, 0.52, 40);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x1b1e24,
      metalness: 0.45,
      roughness: 0.52,
    });
    this.garagePlinth = new THREE.Mesh(plinthGeo, plinthMat);
    this.garagePlinth.position.set(0, 0.06, 0);
    this.garagePlinth.receiveShadow = true;
    this.scene.add(this.garagePlinth);

    // Asphalt Xtreme 2016 Industrial Rally Hangar & Pit Pad (visible only when Showroom is open)
    this.showroomBayGroup = new THREE.Group();
    const bayFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(16, 16, 0.12, 40),
      new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.68, metalness: 0.24 })
    );
    bayFloor.position.y = -0.02;
    bayFloor.receiveShadow = true;
    const bayRing = new THREE.Mesh(
      new THREE.RingGeometry(3.05, 3.36, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xff5500 })
    );
    bayRing.position.y = 0.05;
    const bayOuterRing = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 4.34, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    bayOuterRing.position.y = 0.045;
    const bayWall = new THREE.Mesh(
      new THREE.CylinderGeometry(16.2, 16.2, 9.5, 36, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.9, metalness: 0.15, side: THREE.BackSide })
    );
    bayWall.position.y = 4.6;
    const lightStripMat = new THREE.MeshBasicMaterial({ color: 0xff8a2b });
    const trussMat = new THREE.MeshStandardMaterial({ color: 0x2a2f38, metalness: 0.72, roughness: 0.42 });
    const hazardMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.52, 7.8, 0.52), trussMat);
      pillar.position.set(Math.cos(a) * 11.5, 3.9, Math.sin(a) * 11.5);
      const hazardBand = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.38, 0.56), hazardMat);
      hazardBand.position.set(Math.cos(a) * 11.5, 1.05, Math.sin(a) * 11.5);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 5.4, 0.16), lightStripMat);
      strip.position.set(Math.cos(a) * 11.15, 4.1, Math.sin(a) * 11.15);
      const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 11.6), trussMat);
      crossBeam.position.set(Math.cos(a) * 5.8, 7.55, Math.sin(a) * 5.8);
      crossBeam.rotation.y = -a + Math.PI / 2;
      this.showroomBayGroup.add(pillar, hazardBand, strip, crossBeam);
    }
    this.showroomBayGroup.add(bayFloor, bayRing, bayOuterRing, bayWall);
    this.showroomBayGroup.visible = false;
    this.scene.add(this.showroomBayGroup);

    // Moving Indian Railway Express, Jet Airliner & Coastal Cargo Ship
    this.trainModel = buildIndianTrainModel(this.textures);
    this.trainModel.root.visible = false;
    this.scene.add(this.trainModel.root);

    this.planeModel = buildAeroplaneModel();
    this.planeModel.root.visible = false;
    this.scene.add(this.planeModel.root);

    this.shipModel = buildCargoShipModel(this.textures);
    this.shipModel.root.visible = false;
    this.scene.add(this.shipModel.root);
  }

  private setupVolumetricLighting(): void {
    // 1. World-space diagonal sun & moon atmospheric Tyndall light shafts along the road haze
    this.sunShaftGroup = new THREE.Group();
    this.sunShaftMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: this.skyUniforms.uTime,
        uColor: { value: new THREE.Color(0xffdfa3) },
        uOpacity: { value: 0.0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vViewNormal;
        varying vec3 vViewDir;
        varying float vCamDist;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          vCamDist = length(mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vViewNormal;
        varying vec3 vViewDir;
        varying float vCamDist;
        void main() {
          float ndv = abs(dot(normalize(vViewNormal), normalize(vViewDir)));
          float edgeFade = pow(max(ndv, 0.0001), 2.35);
          float vFade = smoothstep(0.0, 0.34, vUv.y) * smoothstep(1.0, 0.64, vUv.y);
          float nearFade = smoothstep(8.0, 26.0, vCamDist);
          float streak = 0.68 + 0.32 * sin(vUv.x * 18.84955 + uTime * 0.28 + vUv.y * 4.2);
          float haze = 0.80 + 0.20 * sin(vUv.y * 14.0 - uTime * 0.45 + vUv.x * 6.28318);
          float alpha = edgeFade * vFade * nearFade * streak * haze * uOpacity;
          if (alpha < 0.002) discard;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });

    const shaftSpecs = [
      { x: -16, y: 18, z: -38, rTop: 2.6, rBot: 11.5, h: 72 },
      { x: 20, y: 21, z: -64, rTop: 3.4, rBot: 14.5, h: 82 },
      { x: -24, y: 22, z: -94, rTop: 3.8, rBot: 15.8, h: 88 },
      { x: 15, y: 20, z: -124, rTop: 3.6, rBot: 15.0, h: 84 },
      { x: -6, y: 24, z: -158, rTop: 4.5, rBot: 18.0, h: 94 },
    ];
    for (const s of shaftSpecs) {
      const geo = new THREE.CylinderGeometry(s.rTop, s.rBot, s.h, 14, 1, true);
      const mesh = new THREE.Mesh(geo, this.sunShaftMat);
      mesh.position.set(s.x, s.y, s.z);
      mesh.renderOrder = 2;
      this.sunShaftGroup.add(mesh);
      this.sunShaftMeshes.push(mesh);
    }
    this.scene.add(this.sunShaftGroup);

    // 2. Player volumetric headlight beam cone(s) — cuts through night fog, dust & monsoon rain
    this.playerVolBeamMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: this.skyUniforms.uTime,
        uColor: { value: new THREE.Color(0xfff4d6) },
        uIntensity: { value: 0.0 },
        uRain: this.waterRainUniform,
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vViewNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uIntensity;
        uniform float uRain;
        varying vec2 vUv;
        varying vec3 vViewNormal;
        varying vec3 vViewDir;
        void main() {
          float ndv = abs(dot(normalize(vViewNormal), normalize(vViewDir)));
          float outerFade = pow(max(ndv, 0.0001), 2.15);
          float coreFade = pow(max(ndv, 0.0001), 5.4);
          // Cylinder uv.y == 1.0 at lens apex, 0.0 at flared far end
          float startSoft = smoothstep(1.0, 0.94, vUv.y);
          float distDecay = pow(max(vUv.y, 0.0001), 1.65);
          float mist = 0.84 + 0.16 * sin(vUv.y * 22.0 + uTime * 3.8 + sin(vUv.x * 12.56637) * 1.4);
          float rainSparkle = mix(1.0, 0.82 + 0.38 * sin(vUv.y * 65.0 + uTime * 16.0 + vUv.x * 31.4), clamp(uRain, 0.0, 1.0));
          float alpha = (outerFade * 0.58 + coreFade * 0.72) * startSoft * distDecay * mist * rainSparkle * uIntensity;
          if (alpha < 0.002) discard;
          vec3 beamCol = mix(uColor, vec3(0.95, 0.98, 1.0), coreFade * 0.45);
          gl_FragColor = vec4(beamCol, alpha);
        }
      `,
    });

    const bikeBeamGeo = new THREE.CylinderGeometry(0.14, 2.35, 26, 18, 1, true);
    bikeBeamGeo.translate(0, -13, 0);
    bikeBeamGeo.rotateX(Math.PI / 2); // apex at origin, wide end at -Z

    const carBeamGeo = new THREE.CylinderGeometry(0.15, 2.05, 28, 16, 1, true);
    carBeamGeo.translate(0, -14, 0);
    carBeamGeo.rotateX(Math.PI / 2);

    this.playerVolBeamGroup = new THREE.Group();
    this.playerVolBeamBike = new THREE.Mesh(bikeBeamGeo, this.playerVolBeamMat);
    this.playerVolBeamBike.position.set(0, 0.9, -0.82);
    this.playerVolBeamBike.renderOrder = 3;

    this.playerVolBeamCarL = new THREE.Mesh(carBeamGeo, this.playerVolBeamMat);
    this.playerVolBeamCarL.position.set(-0.62, 0.72, -1.92);
    this.playerVolBeamCarL.renderOrder = 3;

    this.playerVolBeamCarR = new THREE.Mesh(carBeamGeo, this.playerVolBeamMat);
    this.playerVolBeamCarR.position.set(0.62, 0.72, -1.92);
    this.playerVolBeamCarR.renderOrder = 3;

    this.playerVolBeamGroup.add(
      this.playerVolBeamBike,
      this.playerVolBeamCarL,
      this.playerVolBeamCarR
    );
    this.playerVolBeamGroup.visible = false;
    this.scene.add(this.playerVolBeamGroup);

    // 3. Garage showroom overhead volumetric spotlight cone with drifting dust motes
    const showroomConeGeo = new THREE.CylinderGeometry(0.24, 3.25, 8.2, 22, 1, true);
    showroomConeGeo.translate(0, -4.1, 0);
    showroomConeGeo.rotateX(-Math.PI / 2); // apex at origin, wide end along +Z for lookAt()
    const showroomVolMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: this.skyUniforms.uTime,
        uColor: { value: new THREE.Color(0xfff1d0) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vViewNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        varying vec2 vUv;
        varying vec3 vViewNormal;
        varying vec3 vViewDir;
        void main() {
          float ndv = abs(dot(normalize(vViewNormal), normalize(vViewDir)));
          float edgeFade = pow(max(ndv, 0.0001), 2.35);
          float axialFade = smoothstep(0.0, 0.32, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
          float dustA = 0.85 + 0.15 * sin(vUv.x * 25.1327 + uTime * 0.42 + vUv.y * 9.0);
          float dustB = 0.88 + 0.12 * cos(vUv.y * 28.0 - uTime * 0.55 - vUv.x * 12.566);
          float alpha = edgeFade * axialFade * dustA * dustB * 0.14;
          if (alpha < 0.002) discard;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
    this.showroomVolShaft = new THREE.Mesh(showroomConeGeo, showroomVolMat);
    this.showroomVolShaft.position.copy(this.showroomSpot.position);
    this.showroomVolShaft.lookAt(this.showroomSpot.target.position);
    this.showroomVolShaft.renderOrder = 3;
    this.showroomBayGroup.add(this.showroomVolShaft);
  }

  private setupRivals(): void {
    const rivalCarClasses: BikeClassId[] = [
      'sedan_turbo',
      'hatch_gt',
      'suv_4x4',
      'sedan_turbo',
      'suv_4x4',
    ];
    const startWithCars = BIKE_SPECS[this.selectedBike].category === 'car';

    this.rivals = RIVAL_TEMPLATES.map((tpl, idx) => {
      const bikeSpec = BIKE_SPECS[tpl.bikeClass];
      const carClass = rivalCarClasses[idx % rivalCarClasses.length];
      const carSpec = BIKE_SPECS[carClass];

      const bikeRig = buildMotorcycleModel(bikeSpec, tpl.color, this.textures, { rivalLabel: true });
      const carRig = buildPlayerCarModel(carSpec, tpl.color, this.textures, { rivalLabel: true });

      if (bikeRig.rankCanvas && bikeRig.rankTexture) {
        drawRankBadge(bikeRig.rankCanvas, bikeRig.rankTexture, idx + 1, tpl.name);
      }
      if (carRig.rankCanvas && carRig.rankTexture) {
        drawRankBadge(carRig.rankCanvas, carRig.rankTexture, idx + 1, tpl.name);
      }

      bikeRig.root.visible = !startWithCars && this.phase === 'racing';
      carRig.root.visible = startWithCars && this.phase === 'racing';
      this.scene.add(bikeRig.root, carRig.root);

      return {
        id: tpl.id,
        name: tpl.name,
        bikeClass: tpl.bikeClass,
        carClass,
        color: tpl.color,
        rig: startWithCars ? carRig : bikeRig,
        bikeRig,
        carRig,
        distance: tpl.spawnOffsetMeters,
        laneX: -2.4 + (idx % 2 === 0 ? -1.4 : 1.4),
        targetLaneX: -2.4,
        speedMs: (tpl.cruiseKmh * 0.72) / 3.6,
        cruiseKmh: tpl.cruiseKmh,
        aggression: tpl.aggression,
        leanAngle: 0,
        lastRankDrawn: -1,
        aiLineBias: ((idx % 3) - 1) * 0.95,
        overtakeSide: 0,
        overtakeTimer: 0,
        draftBoost: 0,
      };
    });
  }

  private setupHornAndSpeedEffects(): void {
    const ringGeo = new THREE.RingGeometry(0.65, 0.88, 28);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.hornWaves.push({ mesh, age: 0, active: false });
    }

    this.speedLinesGroup = new THREE.Group();
    const streakGeo = new THREE.BoxGeometry(0.022, 0.022, 4.4);
    const streakMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    for (let i = 0; i < 20; i++) {
      const streak = new THREE.Mesh(streakGeo, streakMat);
      const angle = (i / 20) * Math.PI * 2;
      const rad = 1.9 + Math.random() * 2.2;
      streak.position.set(
        Math.cos(angle) * rad,
        1.15 + Math.sin(angle) * 0.95,
        -5 - Math.random() * 14
      );
      this.speedLinesGroup.add(streak);
    }
    this.speedLinesGroup.visible = false;
    this.scene.add(this.speedLinesGroup);

    // Pre-allocated dynamic gameplay particle pools (tire rain spray, shoulder dust, brake puff, nitro embers, crash sparks)
    const MIST_MAX = 200;
    this.fxMistPos = new Float32Array(MIST_MAX * 3);
    this.fxMistVel = new Float32Array(MIST_MAX * 3);
    this.fxMistCol = new Float32Array(MIST_MAX * 3);
    this.fxMistSize = new Float32Array(MIST_MAX);
    this.fxMistAlpha = new Float32Array(MIST_MAX);
    this.fxMistLife = new Float32Array(MIST_MAX);
    this.fxMistMaxLife = new Float32Array(MIST_MAX);
    const mistGeo = new THREE.BufferGeometry();
    mistGeo.setAttribute('position', new THREE.BufferAttribute(this.fxMistPos, 3));
    mistGeo.setAttribute('aColor', new THREE.BufferAttribute(this.fxMistCol, 3));
    mistGeo.setAttribute('aSize', new THREE.BufferAttribute(this.fxMistSize, 1));
    mistGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.fxMistAlpha, 1));
    this.fxMistPoints = new THREE.Points(
      mistGeo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: `
          attribute vec3 aColor;
          attribute float aSize;
          attribute float aAlpha;
          varying vec3 vColor;
          varying float vAlpha;
          void main() {
            vColor = aColor;
            vAlpha = aAlpha;
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = clamp(aSize * 260.0 / max(1.0, -mvPos.z), 0.0, 72.0);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: `
          varying vec3 vColor;
          varying float vAlpha;
          void main() {
            if (vAlpha <= 0.005) discard;
            float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
            float puff = pow(max(1.0 - d, 0.0001), 1.9);
            if (puff < 0.01) discard;
            gl_FragColor = vec4(vColor, puff * vAlpha);
          }
        `,
      })
    );
    this.fxMistPoints.frustumCulled = false;
    this.fxMistPoints.renderOrder = 2;
    this.scene.add(this.fxMistPoints);

    const SPARK_MAX = 140;
    this.fxSparkPos = new Float32Array(SPARK_MAX * 3);
    this.fxSparkVel = new Float32Array(SPARK_MAX * 3);
    this.fxSparkCol = new Float32Array(SPARK_MAX * 3);
    this.fxSparkSize = new Float32Array(SPARK_MAX);
    this.fxSparkAlpha = new Float32Array(SPARK_MAX);
    this.fxSparkLife = new Float32Array(SPARK_MAX);
    this.fxSparkMaxLife = new Float32Array(SPARK_MAX);
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.fxSparkPos, 3));
    sparkGeo.setAttribute('aColor', new THREE.BufferAttribute(this.fxSparkCol, 3));
    sparkGeo.setAttribute('aSize', new THREE.BufferAttribute(this.fxSparkSize, 1));
    sparkGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.fxSparkAlpha, 1));
    this.fxSparkPoints = new THREE.Points(
      sparkGeo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `
          attribute vec3 aColor;
          attribute float aSize;
          attribute float aAlpha;
          varying vec3 vColor;
          varying float vAlpha;
          void main() {
            vColor = aColor;
            vAlpha = aAlpha;
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = clamp(aSize * 210.0 / max(1.0, -mvPos.z), 0.0, 28.0);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: `
          varying vec3 vColor;
          varying float vAlpha;
          void main() {
            if (vAlpha <= 0.005) discard;
            float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
            float glow = pow(max(1.0 - d, 0.0001), 2.1);
            float core = pow(max(1.0 - d, 0.0001), 6.0);
            if (glow < 0.01) discard;
            vec3 col = mix(vColor, vec3(1.0), core * 0.65);
            gl_FragColor = vec4(col, (glow * 0.8 + core * 0.6) * vAlpha);
          }
        `,
      })
    );
    this.fxSparkPoints.frustumCulled = false;
    this.fxSparkPoints.renderOrder = 3;
    this.scene.add(this.fxSparkPoints);
  }

  private getZoneInfoAt(dist: number): {
    zoneId: RoadZoneId;
    localDist: number;
    halfWidth: number;
    hasMedian: boolean;
    hasOncoming: boolean;
    curveScale: number;
    isChowkSpot: boolean;
    isBreakerSpot: boolean;
    isAccidentSignSpot: boolean;
  } {
    const shifted = dist + this.zoneDistOffset;
    const wrapped = ((shifted % TOTAL_CYCLE_METERS) + TOTAL_CYCLE_METERS) % TOTAL_CYCLE_METERS;
    let accum = 0;
    let idx = 0;
    for (let i = 0; i < ZONE_SEQUENCE.length; i++) {
      const len = ZONE_DEFINITIONS[ZONE_SEQUENCE[i]].lengthMeters;
      if (wrapped < accum + len) {
        idx = i;
        break;
      }
      accum += len;
    }

    const zoneId = ZONE_SEQUENCE[idx];
    const nextZoneId = ZONE_SEQUENCE[(idx + 1) % ZONE_SEQUENCE.length];
    const zone = ZONE_DEFINITIONS[zoneId];
    const nextZone = ZONE_DEFINITIONS[nextZoneId];
    const localDist = wrapped - accum;

    const blendStart = zone.lengthMeters - 60;
    let t = 0;
    if (localDist > blendStart) {
      t = THREE.MathUtils.smoothstep((localDist - blendStart) / 60, 0, 1);
    }

    const halfWidth = THREE.MathUtils.lerp(zone.roadHalfWidth, nextZone.roadHalfWidth, t);
    const curveScale = THREE.MathUtils.lerp(zone.curveScale, nextZone.curveScale, t);

    let isChowkSpot = false;
    let isBreakerSpot = false;
    let isAccidentSignSpot = false;
    if (zoneId === 'district_road') {
      const chowkCenters = [360, 820, 1280];
      for (const c of chowkCenters) {
        if (Math.abs(localDist - c) < 5.2) isChowkSpot = true;
        if (Math.abs(localDist - (c - 21)) < 1.6) isBreakerSpot = true;
        if (Math.abs(localDist - (c - 54)) < 1.8) isAccidentSignSpot = true;
      }
    }

    return {
      zoneId,
      localDist,
      halfWidth,
      hasMedian: zone.hasMedian && t < 0.5,
      hasOncoming: zone.hasOncoming,
      curveScale,
      isChowkSpot,
      isBreakerSpot,
      isAccidentSignSpot,
    };
  }

  private getZoneArchetype(biome: BiomeId): ZoneArchetype {
    if (
      biome === 'airport_corridor' ||
      biome === 'metropolis' ||
      biome === 'delhi_capital' ||
      biome === 'hyderabad_charminar' ||
      biome === 'kolkata_howrah' ||
      biome === 'mumbai_gateway'
    ) {
      return 'airport_city';
    }
    if (
      biome === 'temple_town' ||
      biome === 'agra_taj' ||
      biome === 'jaipur_pink' ||
      biome === 'amritsar_golden' ||
      biome === 'farmlands' ||
      biome === 'gujarat_kutch'
    ) {
      return 'heritage_plains';
    }
    if (
      biome === 'mountain_ghats' ||
      biome === 'himalayas' ||
      biome === 'snow_peaks' ||
      biome === 'tea_hills' ||
      biome === 'ladakh_pangong' ||
      biome === 'forest' ||
      biome === 'jungle'
    ) {
      return 'hills_ghat';
    }
    return 'coastal_plains';
  }

  private isFlatZoneBiome(biome: BiomeId): boolean {
    const arch = this.getZoneArchetype(biome);
    if (arch === 'airport_city') return true;
    return (
      biome === 'temple_town' ||
      biome === 'agra_taj' ||
      biome === 'amritsar_golden' ||
      biome === 'gujarat_kutch' ||
      biome === 'farmlands' ||
      biome === 'coastal_port' ||
      biome === 'sea_beach' ||
      biome === 'kerala_backwaters'
    );
  }

  private ensureRoadSegmentsThrough(targetDist: number): void {
    while (
      this.roadSegments.length === 0 ||
      this.roadSegments[this.roadSegments.length - 1].endDist < targetDist + 650
    ) {
      const prev = this.roadSegments[this.roadSegments.length - 1];
      const prevLen = prev ? Math.max(1, prev.endDist - prev.startDist) : 0;
      const startDist = prev ? prev.endDist : -120;
      const startX = prev ? prev.startX + prevLen * 0.5 * (prev.startSlope + prev.endSlope) : 0;
      const startY = prev ? prev.startY + prevLen * 0.5 * (prev.startPitch + prev.endPitch) : 0;
      const startSlope = prev ? prev.endSlope : 0;
      const startPitch = prev ? prev.endPitch : 0;

      const span = this.getBiomeSpanAt(startDist + 80);
      const arch = span.archetype;
      const roll = Math.random();

      let shape: RoadShapeType;
      let length: number;
      let endSlope = 0;
      let endPitch = 0;
      let bridgePeakY = 0;
      let maxBankRad = 0;

      if (arch === 'airport_city') {
        // Strictly flat, readable long straights & ultra-gentle sweeps (NO erratic bends or climbs)
        if (Math.abs(startSlope) > 0.04 || roll < 0.72) {
          shape = 'straight';
          length = 560 + Math.round(Math.random() * 260);
          endSlope = 0;
        } else {
          shape = 'gentle_sweep';
          length = 480 + Math.round(Math.random() * 180);
          endSlope = (Math.random() > 0.5 ? 1 : -1) * (0.09 + Math.random() * 0.06);
        }
        endPitch = -startPitch * 0.5;
        if (Math.abs(startY) < 1.5) endPitch = 0;
      } else if (arch === 'hills_ghat') {
        // Sweeping mountain ghat climbs, banked corners & straightaways
        if (roll < 0.22 || Math.abs(startSlope) > 0.28) {
          shape = 'straight';
          length = 380 + Math.round(Math.random() * 160);
          endSlope = 0;
        } else if (roll < 0.54) {
          shape = 'banking_curve';
          length = 440 + Math.round(Math.random() * 180);
          const dir = Math.random() > 0.5 ? 1 : -1;
          endSlope = dir * (0.2 + Math.random() * 0.11);
          maxBankRad = -dir * 0.065;
        } else if (roll < 0.8) {
          shape = 'gentle_sweep';
          length = 460 + Math.round(Math.random() * 180);
          const dir = Math.random() > 0.5 ? 1 : -1;
          endSlope = dir * (0.14 + Math.random() * 0.1);
          maxBankRad = -dir * 0.035;
        } else {
          shape = 'gradual_incline_bridge';
          length = 440 + Math.round(Math.random() * 160);
          endSlope = startSlope * 0.4;
          bridgePeakY = 10 + Math.random() * 9;
        }
        const targetElev = THREE.MathUtils.clamp(startY, -12, 34);
        const wantDeltaY = (Math.random() - 0.48) * 14;
        const clampedTargetY = THREE.MathUtils.clamp(targetElev + wantDeltaY, -10, 38);
        endPitch = THREE.MathUtils.clamp((clampedTargetY - startY) / Math.max(300, length), -0.055, 0.055);
      } else {
        // Heritage Plains & Coastal Plains: predominantly straightaways, gentle sweeps & occasional smooth bridge
        if (Math.abs(startSlope) > 0.12 || roll < 0.52) {
          shape = 'straight';
          length = 520 + Math.round(Math.random() * 260);
          endSlope = 0;
          endPitch = Math.abs(startY) > 1.5 ? THREE.MathUtils.clamp(-startY / length, -0.03, 0.03) : 0;
        } else if (roll < 0.84) {
          shape = 'gentle_sweep';
          length = 460 + Math.round(Math.random() * 200);
          const dir = Math.random() > 0.5 ? 1 : -1;
          endSlope = dir * (0.11 + Math.random() * 0.08);
          maxBankRad = -dir * 0.025;
          endPitch = 0;
        } else {
          shape = 'gradual_incline_bridge';
          length = 460 + Math.round(Math.random() * 140);
          endSlope = 0;
          endPitch = 0;
          bridgePeakY = 8.5 + Math.random() * 5.5;
        }
      }

      if (this.isFlatZoneBiome(span.biome)) {
        bridgePeakY = 0;
        endPitch = Math.abs(startY) > 0.5 ? THREE.MathUtils.clamp(-startY / length, -0.025, 0.025) : 0;
      }

      this.roadSegments.push({
        startDist,
        endDist: startDist + length,
        shape,
        startX,
        startY,
        startSlope,
        endSlope,
        startPitch,
        endPitch,
        bridgePeakY,
        maxBankRad,
      });
    }
  }

  private findRoadSegAt(dist: number): RoadSplineSeg {
    this.ensureRoadSegmentsThrough(dist + 200);
    if (dist < this.roadSegments[0].startDist) return this.roadSegments[0];
    let lo = 0;
    let hi = this.roadSegments.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const seg = this.roadSegments[mid];
      if (dist < seg.startDist) {
        hi = mid - 1;
      } else if (dist >= seg.endDist) {
        lo = mid + 1;
      } else {
        return seg;
      }
    }
    return this.roadSegments[this.roadSegments.length - 1];
  }

  private getRoadCenterX(dist: number): number {
    const seg = this.findRoadSegAt(dist);
    const len = Math.max(1, seg.endDist - seg.startDist);
    const u = THREE.MathUtils.clamp((dist - seg.startDist) / len, 0, 1);
    const ds = seg.endSlope - seg.startSlope;
    return seg.startX + len * (seg.startSlope * u + ds * (0.5 * u - Math.sin(Math.PI * u) / (2 * Math.PI)));
  }

  private getRoadSlopeTangent(dist: number): number {
    const seg = this.findRoadSegAt(dist);
    const len = Math.max(1, seg.endDist - seg.startDist);
    const u = THREE.MathUtils.clamp((dist - seg.startDist) / len, 0, 1);
    const ease = 0.5 - 0.5 * Math.cos(Math.PI * u);
    return seg.startSlope + (seg.endSlope - seg.startSlope) * ease;
  }

  private getRoadHeightY(dist: number): number {
    const seg = this.findRoadSegAt(dist);
    const len = Math.max(1, seg.endDist - seg.startDist);
    const u = THREE.MathUtils.clamp((dist - seg.startDist) / len, 0, 1);
    const dp = seg.endPitch - seg.startPitch;
    const baseY =
      seg.startY + len * (seg.startPitch * u + dp * (0.5 * u - Math.sin(Math.PI * u) / (2 * Math.PI)));
    const bridgeY =
      seg.bridgePeakY > 0 ? seg.bridgePeakY * (0.5 - 0.5 * Math.cos(2 * Math.PI * u)) : 0;
    return baseY + bridgeY;
  }

  private getRoadPitchTangent(dist: number): number {
    const seg = this.findRoadSegAt(dist);
    const len = Math.max(1, seg.endDist - seg.startDist);
    const u = THREE.MathUtils.clamp((dist - seg.startDist) / len, 0, 1);
    const ease = 0.5 - 0.5 * Math.cos(Math.PI * u);
    const basePitch = seg.startPitch + (seg.endPitch - seg.startPitch) * ease;
    const bridgePitch =
      seg.bridgePeakY > 0 ? (seg.bridgePeakY * Math.PI / len) * Math.sin(2 * Math.PI * u) : 0;
    return basePitch + bridgePitch;
  }

  private getRoadBankAngle(dist: number): number {
    const seg = this.findRoadSegAt(dist);
    if (Math.abs(seg.maxBankRad) < 0.001) return 0;
    const len = Math.max(1, seg.endDist - seg.startDist);
    const u = THREE.MathUtils.clamp((dist - seg.startDist) / len, 0, 1);
    return seg.maxBankRad * Math.sin(Math.PI * u);
  }

  private pickRandomStartHour(): number {
    const candidates = START_DAY_HOURS.filter((h) => Math.abs(h - this.lastStartHour) > 0.4);
    const chosen = candidates[Math.floor(Math.random() * candidates.length)] ?? START_DAY_HOURS[1];
    this.lastStartHour = chosen;
    return chosen;
  }

  private resolveZoneBiomeForState(state: IndiaStateSpec, indexInSeq: number): BiomeId {
    // Rotate metro states into Airport Corridor so players reliably encounter full Airport Outskirts zones
    const isMetroCorridorState =
      state.id === 'delhi' ||
      state.id === 'haryana' ||
      state.id === 'karnataka' ||
      state.id === 'telangana' ||
      state.id === 'maharashtra' ||
      state.id === 'west_bengal';
    if (isMetroCorridorState && indexInSeq % 2 === 1) {
      return 'airport_corridor';
    }
    return state.terrainBiome;
  }

  private pickNextNeighborState(currentId: string, prevId: string | null): IndiaStateSpec {
    const current = INDIA_STATE_MAP[currentId] ?? INDIA_STATES_AND_UTS[0];
    const neighborSpecs = current.neighbors
      .map((id) => INDIA_STATE_MAP[id])
      .filter((s): s is IndiaStateSpec => Boolean(s));

    if (neighborSpecs.length === 0) {
      return INDIA_STATES_AND_UTS[Math.floor(Math.random() * INDIA_STATES_AND_UTS.length)];
    }

    const unvisited = neighborSpecs.filter((s) => !this.visitedStateIds.has(s.id));
    if (unvisited.length > 0) {
      return unvisited[Math.floor(Math.random() * unvisited.length)];
    }

    const nonBacktrack = prevId ? neighborSpecs.filter((s) => s.id !== prevId) : neighborSpecs;
    const pool = nonBacktrack.length > 0 ? nonBacktrack : neighborSpecs;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  private initBiomeSequence(): void {
    const startCandidates = INDIA_STATES_AND_UTS.filter((s) => s.id !== this.lastStartStateId);
    const startState =
      startCandidates[Math.floor(Math.random() * startCandidates.length)] ?? INDIA_STATES_AND_UTS[0];
    this.lastStartStateId = startState.id;
    this.lastStartBiome = startState.terrainBiome;
    this.visitedStateIds.clear();
    this.visitedStateIds.add(startState.id);
    this.enteredStateIds.clear();
    this.enteredStateIds.add(startState.id);

    this.biomeSpans = [];
    let cursor = -120;
    let prevId: string | null = null;
    let curState = startState;
    let curBiome = this.resolveZoneBiomeForState(curState, 0);

    // Each zone lasts 3,200 to 5,800 units (+ 500-unit transition strip) -> zero rapid switching
    for (let i = 0; i < 6; i++) {
      const next = this.pickNextNeighborState(curState.id, prevId);
      const nextBiome = this.resolveZoneBiomeForState(next, i + 1);
      const coreLen = 3200 + Math.round(Math.random() * 2600);
      const coreEnd = cursor + coreLen;
      const end = coreEnd + TRANSITION_STRIP_METERS;
      this.biomeSpans.push({
        start: cursor,
        coreEnd,
        end,
        biome: curBiome,
        nextBiome,
        stateId: curState.id,
        nextStateId: next.id,
        archetype: this.getZoneArchetype(curBiome),
      });
      this.visitedStateIds.add(curState.id);
      cursor = end;
      prevId = curState.id;
      curState = next;
      curBiome = nextBiome;
    }
    this.prevStateCursorId = prevId;
    this.stateCursorId = curState.id;
    this.currentStateId = startState.id;
    this.currentBiomeId = this.biomeSpans[0].biome;
  }

  private ensureBiomesThrough(targetDist: number): void {
    while (
      this.biomeSpans.length === 0 ||
      this.biomeSpans[this.biomeSpans.length - 1].end < targetDist + 2400
    ) {
      const last = this.biomeSpans[this.biomeSpans.length - 1];
      const baseId = last ? last.nextStateId : this.stateCursorId;
      const curState = INDIA_STATE_MAP[baseId] ?? INDIA_STATES_AND_UTS[0];
      const nextState = this.pickNextNeighborState(baseId, this.prevStateCursorId);
      const curBiome = last ? last.nextBiome : this.resolveZoneBiomeForState(curState, 0);
      const nextBiome = this.resolveZoneBiomeForState(nextState, this.biomeSpans.length + 1);

      this.prevStateCursorId = baseId;
      this.stateCursorId = nextState.id;
      this.visitedStateIds.add(curState.id);
      this.visitedStateIds.add(nextState.id);

      const start = last ? last.end : -120;
      const coreLen = 3200 + Math.round(Math.random() * 2600);
      const coreEnd = start + coreLen;
      const end = coreEnd + TRANSITION_STRIP_METERS;
      this.biomeSpans.push({
        start,
        coreEnd,
        end,
        biome: curBiome,
        nextBiome,
        stateId: curState.id,
        nextStateId: nextState.id,
        archetype: this.getZoneArchetype(curBiome),
      });
    }
  }

  private getBiomeSpanAt(dist: number): BiomeSpan {
    if (this.biomeSpans.length === 0) {
      return {
        start: -120,
        coreEnd: 3800,
        end: 4300,
        biome: 'temple_town',
        nextBiome: 'coastal_port',
        stateId: 'odisha',
        nextStateId: 'andhra_pradesh',
        archetype: 'heritage_plains',
      };
    }
    if (dist < this.biomeSpans[0].start) return this.biomeSpans[0];
    this.ensureBiomesThrough(dist);
    for (const span of this.biomeSpans) {
      if (dist >= span.start && dist < span.end) return span;
    }
    return this.biomeSpans[this.biomeSpans.length - 1];
  }

  private getTransitionInfoAt(dist: number): {
    span: BiomeSpan;
    activeBiome: BiomeId;
    nextBiome: BiomeId;
    transitionT: number;
  } {
    const span = this.getBiomeSpanAt(dist);
    if (dist <= span.coreEnd) {
      return { span, activeBiome: span.biome, nextBiome: span.nextBiome, transitionT: 0 };
    }
    const rawT = THREE.MathUtils.clamp(
      (dist - span.coreEnd) / Math.max(1, span.end - span.coreEnd),
      0,
      1
    );
    const transitionT = rawT * rawT * (3 - 2 * rawT);
    return { span, activeBiome: span.biome, nextBiome: span.nextBiome, transitionT };
  }

  private getStateAt(dist: number): IndiaStateSpec {
    const span = this.getBiomeSpanAt(dist);
    return INDIA_STATE_MAP[span.stateId] ?? INDIA_STATES_AND_UTS[0];
  }

  private getNextStateAfter(dist: number): IndiaStateSpec {
    const span = this.getBiomeSpanAt(dist);
    return INDIA_STATE_MAP[span.nextStateId] ?? INDIA_STATES_AND_UTS[0];
  }

  private getBiomeAt(dist: number): BiomeId {
    return this.getBiomeSpanAt(dist).biome;
  }

  private getSingleBiomeProfile(biome: BiomeId): {
    leftMidY: number;
    leftOutY: number;
    rightMidY: number;
    rightOutY: number;
  } {
    if (biome === 'mountain_ghats') {
      return { leftMidY: 5.5, leftOutY: 36.0, rightMidY: -3.2, rightOutY: -22.0 };
    }
    if (biome === 'tea_hills') {
      return { leftMidY: 4.2, leftOutY: 26.0, rightMidY: 1.8, rightOutY: 11.5 };
    }
    if (biome === 'himalayas' || biome === 'snow_peaks') {
      return { leftMidY: 3.8, leftOutY: 28.0, rightMidY: 3.2, rightOutY: 24.0 };
    }
    if (biome === 'ladakh_pangong') {
      return { leftMidY: 4.4, leftOutY: 30.0, rightMidY: -0.95, rightOutY: -1.4 };
    }
    if (
      biome === 'river_fountains' ||
      biome === 'sea_beach' ||
      biome === 'coastal_port' ||
      biome === 'mumbai_gateway' ||
      biome === 'kolkata_howrah' ||
      biome === 'kerala_backwaters'
    ) {
      return { leftMidY: -0.04, leftOutY: 0.08, rightMidY: -0.88, rightOutY: -1.25 };
    }
    // Flat Airport / City Outskirts & Heritage Plains
    return { leftMidY: -0.04, leftOutY: 0.06, rightMidY: -0.04, rightOutY: 0.06 };
  }

  private getTerrainProfileAt(dist: number): {
    biome: BiomeId;
    leftMidY: number;
    leftOutY: number;
    rightMidY: number;
    rightOutY: number;
  } {
    const { activeBiome, nextBiome, transitionT } = this.getTransitionInfoAt(dist);
    const p0 = this.getSingleBiomeProfile(activeBiome);
    if (transitionT <= 0.001 || activeBiome === nextBiome) {
      return { biome: activeBiome, ...p0 };
    }
    const p1 = this.getSingleBiomeProfile(nextBiome);
    return {
      biome: transitionT < 0.5 ? activeBiome : nextBiome,
      leftMidY: THREE.MathUtils.lerp(p0.leftMidY, p1.leftMidY, transitionT),
      leftOutY: THREE.MathUtils.lerp(p0.leftOutY, p1.leftOutY, transitionT),
      rightMidY: THREE.MathUtils.lerp(p0.rightMidY, p1.rightMidY, transitionT),
      rightOutY: THREE.MathUtils.lerp(p0.rightOutY, p1.rightOutY, transitionT),
    };
  }

  private getSingleBiomeNoiseAmp(biome: BiomeId, sideOffset: number): {
    fbmAmp: number;
    ridgeAmp: number;
    freq: number;
  } {
    if (
      sideOffset > 0 &&
      (biome === 'river_fountains' ||
        biome === 'sea_beach' ||
        biome === 'coastal_port' ||
        biome === 'mumbai_gateway' ||
        biome === 'kolkata_howrah' ||
        biome === 'ladakh_pangong' ||
        biome === 'kerala_backwaters')
    ) {
      return { fbmAmp: 0, ridgeAmp: 0, freq: 0.036 };
    }
    if (this.isFlatZoneBiome(biome) || biome === 'metropolis' || biome === 'delhi_capital' || biome === 'hyderabad_charminar' || biome === 'airport_corridor') {
      return { fbmAmp: 0, ridgeAmp: 0, freq: 0.034 };
    }
    if (biome === 'mountain_ghats') {
      return {
        fbmAmp: sideOffset < 0 ? 4.2 : 2.1,
        ridgeAmp: sideOffset < 0 ? 5.6 : 1.4,
        freq: 0.04,
      };
    }
    if (biome === 'himalayas' || biome === 'snow_peaks' || biome === 'ladakh_pangong') {
      return { fbmAmp: 3.4, ridgeAmp: 4.8, freq: 0.038 };
    }
    if (biome === 'desert' || biome === 'jaipur_pink') {
      return { fbmAmp: 2.2, ridgeAmp: 0.4, freq: 0.032 };
    }
    if (biome === 'tea_hills') {
      return { fbmAmp: 2.2, ridgeAmp: 0.55, freq: 0.036 };
    }
    if (biome === 'forest' || biome === 'jungle') {
      return { fbmAmp: 1.4, ridgeAmp: 0.25, freq: 0.036 };
    }
    return { fbmAmp: 0.45, ridgeAmp: 0, freq: 0.034 };
  }

  private getTerrainNoiseY(
    dist: number,
    sideOffset: number,
    halfW: number,
    biome: BiomeId,
    nextBiome: BiomeId,
    transitionT: number
  ): number {
    const absOff = Math.abs(sideOffset);
    // Keep Band 1 roadside shelf flat (<= 19m) so signs/guardrails/parking bays sit cleanly
    if (absOff <= Math.max(18.5, halfW + 5.5)) return 0;
    const rampT = THREE.MathUtils.clamp((absOff - Math.max(18.5, halfW + 5.5)) / 36, 0, 1);
    const ramp = rampT * rampT * (3 - 2 * rampT);

    const a0 = this.getSingleBiomeNoiseAmp(biome, sideOffset);
    const a1 =
      transitionT > 0.001
        ? this.getSingleBiomeNoiseAmp(nextBiome, sideOffset)
        : a0;
    const fbmAmp = THREE.MathUtils.lerp(a0.fbmAmp, a1.fbmAmp, transitionT);
    const ridgeAmp = THREE.MathUtils.lerp(a0.ridgeAmp, a1.ridgeAmp, transitionT);
    if (fbmAmp <= 0.001 && ridgeAmp <= 0.001) return 0;

    const wx = sideOffset * a0.freq * 0.45;
    const wz = dist * a0.freq * 0.65;
    const f = fbmNoise2D(wx, wz, 3) * fbmAmp;
    const r =
      ridgeAmp > 0
        ? (ridgedNoise2D(wx * 0.92 + 13.7, wz * 0.92 - 7.3, 3) - 0.35) * ridgeAmp
        : 0;
    return (f + r) * ramp;
  }

  private getTerrainSurfaceY(dist: number, sideOffset: number, halfW: number): number {
    const { activeBiome, nextBiome, transitionT } = this.getTransitionInfoAt(dist);
    const prof = this.getTerrainProfileAt(dist);
    const absOff = Math.abs(sideOffset);
    if (absOff <= halfW) return 0;
    const midOff = halfW + 38;
    const outOff = halfW + 180;
    let baseY: number;
    if (sideOffset < 0) {
      if (absOff <= midOff) {
        const t = (absOff - halfW) / 38;
        baseY = THREE.MathUtils.lerp(-0.04, prof.leftMidY, t);
      } else {
        const t = THREE.MathUtils.clamp((absOff - midOff) / (outOff - midOff), 0, 1);
        baseY = THREE.MathUtils.lerp(prof.leftMidY, prof.leftOutY, t);
      }
    } else {
      if (absOff <= midOff) {
        const t = (absOff - halfW) / 38;
        baseY = THREE.MathUtils.lerp(-0.04, prof.rightMidY, t);
      } else {
        const t = THREE.MathUtils.clamp((absOff - midOff) / (outOff - midOff), 0, 1);
        baseY = THREE.MathUtils.lerp(prof.rightMidY, prof.rightOutY, t);
      }
    }
    return baseY + this.getTerrainNoiseY(dist, sideOffset, halfW, activeBiome, nextBiome, transitionT);
  }

  private resetWorldObjects(): void {
    this.traffic.forEach((t) => this.scene.remove(t.rig.root));
    this.traffic = [];
    this.cattle.forEach((c) => this.scene.remove(c.rig.root));
    this.cattle = [];
    for (const p of this.props) {
      p.rig.root.visible = false;
      let pool = this.propPool.get(p.kind);
      if (!pool) {
        pool = [];
        this.propPool.set(p.kind, pool);
      }
      pool.push(p.rig);
    }
    this.props = [];
    for (const s of this.segments) {
      s.cachedSegIdx = -999999;
    }

    this.roadSegments = [];
    this.initBiomeSequence();
    this.ensureRoadSegmentsThrough(this.playerDistance + BAND3_HORIZON_METERS + 400);
    this.spawnedSpanMilestones.clear();
    this.trainActiveSpanStart = -99999;
    this.shipActiveSpanStart = -99999;
    if (this.grassCache) this.grassCache.rowIdx.fill(-999999);
    if (this.shrubCache) this.shrubCache.rowIdx.fill(-999999);
    if (this.woodlandCache) this.woodlandCache.rowIdx.fill(-999999);
    if (this.fxMistLife) {
      this.fxMistLife.fill(0);
      this.fxMistAlpha.fill(0);
      this.fxMistSize.fill(0);
      this.fxSparkLife.fill(0);
      this.fxSparkAlpha.fill(0);
      this.fxSparkSize.fill(0);
      (this.fxMistPoints.geometry.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
      (this.fxMistPoints.geometry.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
      (this.fxSparkPoints.geometry.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
      (this.fxSparkPoints.geometry.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
    }

    const isGarage = this.phase === 'garage';
    this.nextPropDist = this.playerDistance + (isGarage ? 24 : 12);
    this.nextPoleDist = this.playerDistance + (isGarage ? 28 : 18);
    this.nextHorizonPropDist = this.playerDistance + 20;
    this.nextTrafficDist = this.playerDistance + (isGarage ? 74 : 42);
    this.nextOncomingDist = this.playerDistance + (isGarage ? 90 : 28);
    this.nextCattleDist = this.playerDistance + 220;
    this.lastChowkDist = -999;
    this.lastConnectedRoadDist = -999;

    this.hills.forEach((h, idx) => {
      h.distance = this.playerDistance + Math.floor(idx / 2) * 68;
    });

    this.setHighwaySceneryVisible(false);
  }

  public selectBike(bikeId: BikeClassId): void {
    this.selectedBike = bikeId;
    if (this.playerRigs) {
      (Object.keys(this.playerRigs) as BikeClassId[]).forEach((id) => {
        this.playerRigs[id].root.visible = id === bikeId;
      });
      this.activePlayerRig = this.playerRigs[bikeId];
      const isCar = BIKE_SPECS[bikeId].category === 'car';
      this.rivals.forEach((r) => {
        r.rig = isCar ? r.carRig : r.bikeRig;
        r.bikeRig.root.visible = this.phase === 'racing' && !isCar;
        r.carRig.root.visible = this.phase === 'racing' && isCar;
      });
    }
    this.emitHudSnapshot();
  }

  public setGameMode(mode: GameMode, stage?: number): void {
    this.gameMode = mode;
    if (typeof stage === 'number' && stage >= 1) {
      this.careerStage = stage;
    }
    this.targetDistanceMeters = mode === 'stage' ? getStageTargetMeters(this.careerStage) : 0;
    this.emitHudSnapshot();
  }

  public setCareerStage(stage: number): void {
    this.careerStage = Math.max(1, stage);
    if (this.gameMode === 'stage') {
      this.targetDistanceMeters = getStageTargetMeters(this.careerStage);
    }
    this.emitHudSnapshot();
  }

  public setBikeUpgrades(upgrades: Record<BikeClassId, BikeUpgradeLevels>): void {
    const next = { ...this.bikeUpgrades };
    BIKE_ORDER.forEach((id) => {
      if (upgrades[id]) {
        next[id] = { ...upgrades[id] };
      }
    });
    this.bikeUpgrades = next;
    this.emitHudSnapshot();
  }

  public setBikeLiveries(liveries: Record<BikeClassId, LiveryId>): void {
    this.bikeLiveries = { ...this.bikeLiveries, ...liveries };
    if (this.playerRigs) {
      (Object.keys(this.playerRigs) as BikeClassId[]).forEach((id) => {
        const rig = this.playerRigs[id];
        const livId = this.bikeLiveries[id] ?? 'factory';
        const targetColor = livId === 'factory' ? BIKE_SPECS[id].bodyColor : LIVERIES[livId].bodyColor;
        rig.paintMat.color.setHex(targetColor);
        if (rig.extraPaintMats) {
          for (const m of rig.extraPaintMats) m.color.setHex(targetColor);
        }
      });
    }
    this.emitHudSnapshot();
  }

  public setCustomColor(color: number | null): void {
    if (!this.playerRigs) return;
    const id = this.selectedBike;
    const rig = this.playerRigs[id];
    if (rig && rig.paintMat) {
      const targetColor = color ?? BIKE_SPECS[id].bodyColor;
      rig.paintMat.color.setHex(targetColor);
      if (rig.extraPaintMats) {
        for (const m of rig.extraPaintMats) m.color.setHex(targetColor);
      }
    }
  }

  public setTrack(trackId: TrackId): void {
    if (this.trackId === trackId && this.circuitTrack) {
      this.emitHudSnapshot();
      return;
    }
    this.trackId = trackId;
    if (this.scene && this.textures) {
      if (this.circuitGroup) {
        this.scene.remove(this.circuitGroup);
      }
      this.circuitTrack?.dispose();
      this.circuitTrack = new CircuitTrack(getTrackConfig(trackId));
      this.circuitGroup = this.circuitTrack.buildCircuitGroup(this.textures, this.graphicsQuality);
      this.circuitGroup.visible = this.phase === 'racing' || !this.showroomOpen;
      this.scene.add(this.circuitGroup);
      if (this.gameMode === 'stage') {
        this.targetDistanceMeters = Math.round(this.circuitTrack.trackLength * (this.totalLaps || 3));
      }
    }
    this.emitHudSnapshot();
  }

  private setHighwaySceneryVisible(visible: boolean): void {
    if (!this.roadGroup) return;
    this.roadGroup.visible = visible;
    if (this.instancedGrassMesh) this.instancedGrassMesh.visible = visible;
    if (this.instancedShrubMesh) this.instancedShrubMesh.visible = visible;
    if (this.instancedWoodlandTrunks) this.instancedWoodlandTrunks.visible = visible;
    if (this.instancedWoodlandCrowns) this.instancedWoodlandCrowns.visible = visible;
    for (const h of this.hills) {
      h.mesh.visible = visible;
    }
    for (const p of this.props) {
      p.rig.root.visible = visible;
    }
  }

  public setShowroomOpen(open: boolean): void {
    this.showroomOpen = open;
    if (!this.webglError && this.phase === 'garage' && this.scene) {
      this.garageOrbitAngle = open ? 0.68 : 0.46;
      this.showroomBayGroup.visible = open;
      this.garagePlinth.visible = open;
      this.showroomSpot.intensity = open ? 72 : 0;
      this.showroomSpot.castShadow = !this.isSoftwareGl && open;
      this.setHighwaySceneryVisible(false);
      if (this.circuitGroup) this.circuitGroup.visible = !open;
      this.updateSeasonAndWeather(0, true);
      this.applyDayNightCycle(this.timeHours24);
    }
    this.emitHudSnapshot();
  }

  public setWeatherPhenomenon(pref: WeatherPhenomenonId): void {
    this.weatherPreference = pref;
    if (!this.webglError && this.phase === 'garage' && this.scene) {
      this.updateSeasonAndWeather(0, true);
      this.applyDayNightCycle(this.timeHours24);
    }
    this.emitHudSnapshot();
  }

  public setRunOutcome(outcome: RunOutcome | null): void {
    this.lastRunOutcome = outcome;
    this.emitHudSnapshot();
  }

  private getEffectiveBikeSpec(bikeId: BikeClassId): BikeSpec & { brakeMultBonus: number } {
    const base = BIKE_SPECS[bikeId];
    const upg = this.bikeUpgrades[bikeId] ?? { engine: 0, handling: 0, brakes: 0, armor: 0 };
    return {
      ...base,
      topSpeedKmh: base.topSpeedKmh + upg.engine * 6,
      boostSpeedKmh: base.boostSpeedKmh + upg.engine * 7,
      accelProfile: base.accelProfile * (1 + upg.engine * 0.055),
      handling: base.handling * (1 + upg.handling * 0.07),
      maxHealth: base.maxHealth + upg.armor * 15,
      brakeMultBonus: 1 + upg.brakes * 0.1,
    };
  }

  public setSeasonPreference(pref: SeasonPreference): void {
    this.seasonPreference = pref;
    const nextSeason = this.getTargetSeasonAt(this.playerDistance);
    this.currentSeasonId = nextSeason;
    if (!this.webglError && this.phase === 'garage' && this.scene) {
      this.updateSeasonAndWeather(0, true);
      this.applyDayNightCycle(this.timeHours24);
    }
    this.emitHudSnapshot();
  }

  private getTargetSeasonAt(dist: number): SeasonId {
    if (this.seasonPreference !== 'auto') {
      return this.seasonPreference;
    }
    const idx = Math.floor(Math.max(0, dist) / SEASON_CYCLE_METERS) % SEASON_ORDER.length;
    return SEASON_ORDER[idx];
  }

  private getTargetPhenomenon(biome: BiomeId, season: SeasonId): ActivePhenomenonId {
    if (this.weatherPreference !== 'auto') {
      return this.weatherPreference;
    }
    if (biome === 'snow_peaks') return 'snowfall';
    if (biome === 'tea_hills' || biome === 'temple_town') return 'indian_sakura';
    if (biome === 'forest' || biome === 'himalayas' || biome === 'mountain_ghats') {
      return season === 'monsoon' ? 'rainbow' : 'autumn_leaves';
    }
    if (season === 'monsoon') {
      const slot = Math.floor(Math.max(0, this.playerDistance) / 900) % 3;
      return slot === 0 ? 'lightning' : slot === 1 ? 'rainbow' : 'cyclone';
    }
    if (season === 'winter' && biome === 'desert') return 'clear';
    if (season === 'spring' && (biome === 'countryside' || biome === 'farmlands')) {
      return 'indian_sakura';
    }
    return 'clear';
  }

  public setSteeringSensitivity(sens: number): void {
    this.steeringSensitivity = THREE.MathUtils.clamp(sens, 0.5, 2.0);
  }

  public setAudioMix(master: number, sfx: number): void {
    this.audio.setVolumeScale(THREE.MathUtils.clamp(master * sfx, 0, 1));
  }

  public setMusicMix(
    enabled: boolean,
    musicVolume: number,
    customTrackActive: boolean,
    inRace: boolean
  ): void {
    this.audio.setMusicMix(enabled, musicVolume, customTrackActive, inRace);
  }

  public unlockAudio(): void {
    this.audio.unlock();
  }

  public setPreferredRoadZone(zoneId: RoadZoneId): void {
    this.preferredRoadZone = zoneId;
    let offset = 0;
    for (const z of ZONE_SEQUENCE) {
      if (z === zoneId) break;
      offset += ZONE_DEFINITIONS[z].lengthMeters;
    }
    this.zoneDistOffset = offset;
    this.currentZoneId = zoneId;
    if (!this.webglError && this.phase === 'garage' && this.scene) {
      this.resetWorldObjects();
    }
    this.emitHudSnapshot();
  }

  public setPreferredTimeOfDay(hours24: number): void {
    this.preferredTimeOfDay = hours24;
    if (!this.webglError && hours24 >= 0 && this.phase === 'garage' && this.scene) {
      this.timeHours24 = hours24;
      this.applyDayNightCycle(this.timeHours24);
    }
  }

  public setShadowsEnabled(enabled: boolean): void {
    this.shadowsEnabled = enabled;
    if (this.isSoftwareGl || !this.renderer) return;
    this.renderer.shadowMap.enabled = enabled;
  }

  public setGraphicsQuality(quality: 'low' | 'medium' | 'high'): void {
    this.graphicsQuality = quality;
    if (this.isSoftwareGl || !this.renderer) return;
    if (quality === 'low') {
      this.renderer.shadowMap.enabled = false;
      this.renderer.setPixelRatio(1);
    } else if (quality === 'medium') {
      this.renderer.shadowMap.enabled = this.shadowsEnabled;
      if (this.sunLight) this.sunLight.shadow.mapSize.set(1024, 1024);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    } else {
      this.renderer.shadowMap.enabled = this.shadowsEnabled;
      if (this.sunLight) this.sunLight.shadow.mapSize.set(1024, 1024);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    }
    this.handleResize();
  }

  private updateSeasonAndWeather(dt: number, instant = false): void {
    const targetSeason = this.getTargetSeasonAt(this.playerDistance);
    if (targetSeason !== this.currentSeasonId) {
      this.currentSeasonId = targetSeason;
      if (this.phase === 'racing') {
        const s = SEASON_SPECS[targetSeason];
        this.pushGtaBanner(s.name, `${s.indianName} · ${s.tagline}`, false);
      }
    }

    const biome = this.getBiomeAt(this.playerDistance);
    const targetPhen = this.getTargetPhenomenon(biome, this.currentSeasonId);
    if (targetPhen !== this.currentPhenomenon) {
      this.currentPhenomenon = targetPhen;
      if (this.phase === 'racing' && targetPhen !== 'clear') {
        const p = PHENOMENON_SPECS[targetPhen];
        this.pushGtaBanner(p.name, p.tagline, false);
      }
    }

    const sSpec = SEASON_SPECS[this.currentSeasonId];
    const pSpec = PHENOMENON_SPECS[this.currentPhenomenon];
    const alpha = instant ? 1 : Math.min(1, dt * 1.35);

    const targetRain = Math.min(1.5, sSpec.rainIntensity + pSpec.rainMult);
    const targetCloud = THREE.MathUtils.clamp(sSpec.cloudCoverage + pSpec.cloudAdd, 0.14, 0.96);

    const isDryRallyBiome =
      biome === 'desert' ||
      biome === 'gujarat_kutch' ||
      biome === 'jaipur_pink' ||
      biome === 'ladakh_pangong' ||
      biome === 'farmlands';
    const targetDust = Math.min(1.0, sSpec.dustIntensity + (isDryRallyBiome ? 0.28 : 0));

    this.curRain = THREE.MathUtils.lerp(this.curRain, targetRain, alpha);
    this.curDust = THREE.MathUtils.lerp(this.curDust, targetDust, alpha);
    this.curSnow = THREE.MathUtils.lerp(this.curSnow, pSpec.snowIntensity, alpha);
    this.curLeaves = THREE.MathUtils.lerp(this.curLeaves, pSpec.leafIntensity, alpha);
    this.curSakura = THREE.MathUtils.lerp(this.curSakura, pSpec.sakuraIntensity, alpha);
    this.curCyclone = THREE.MathUtils.lerp(this.curCyclone, pSpec.cycloneIntensity, alpha);
    this.curRainbow = THREE.MathUtils.lerp(this.curRainbow, pSpec.rainbowStrength, alpha);
    this.curLightning = THREE.MathUtils.lerp(this.curLightning, pSpec.lightningFreq, alpha);

    this.curWetRoad = THREE.MathUtils.lerp(
      this.curWetRoad,
      Math.max(sSpec.wetRoad, pSpec.rainMult > 0.4 ? 0.85 : pSpec.snowIntensity > 0.3 ? 0.35 : 0),
      alpha
    );
    this.curGripMult = THREE.MathUtils.lerp(this.curGripMult, sSpec.gripMult, alpha);
    this.curBrakeMult = THREE.MathUtils.lerp(this.curBrakeMult, sSpec.brakeMult, alpha);
    this.curWindAdd = THREE.MathUtils.lerp(this.curWindAdd, sSpec.crosswindAdd + pSpec.windAdd, alpha);
    this.curFogMult = THREE.MathUtils.lerp(this.curFogMult, sSpec.fogMult * pSpec.fogMult, alpha);
    this.curCloudCov = THREE.MathUtils.lerp(this.curCloudCov, targetCloud, alpha);
    this.curSunMult = THREE.MathUtils.lerp(this.curSunMult, sSpec.sunMult, alpha);
    if (this.renderer) {
      this.renderer.toneMappingExposure = THREE.MathUtils.lerp(
        this.renderer.toneMappingExposure,
        sSpec.exposure,
        alpha
      );
    }

    _colorA.setHex(sSpec.skyTint);
    this.curSkyTint.lerp(_colorA, alpha);
    _colorB.setHex(sSpec.fogTint);
    this.curFogTint.lerp(_colorB, alpha);

    this.skyUniforms.uTime.value += dt;
    this.waterTimeUniform.value = this.skyUniforms.uTime.value;
    this.waterStormUniform.value = THREE.MathUtils.clamp(
      this.curRain * 0.65 + this.curCyclone * 1.15 + Math.abs(this.curWindAdd) * 0.12,
      0,
      1.65
    );
    this.waterRainUniform.value = THREE.MathUtils.clamp(this.curRain, 0, 1);
    this.foliageTimeUniform.value = this.skyUniforms.uTime.value;
    this.foliageWindUniform.value = THREE.MathUtils.clamp(
      0.32 + Math.abs(this.curWindAdd) * 0.14 + this.curCyclone * 0.65,
      0.22,
      1.75
    );
    this.skyUniforms.uCloudCoverage.value = this.curCloudCov;
    this.skyUniforms.uSkyTint.value.copy(this.curSkyTint);
    this.skyUniforms.uRainbowStrength.value = this.curRainbow;

    // Lightning flash & thunderbolt animation
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.8);
    if (this.lightningBoltTimer > 0) {
      this.lightningBoltTimer -= dt;
      if (this.lightningBoltTimer <= 0) {
        this.lightningBolt.visible = false;
      }
    }
    if (this.curLightning > 0.25 && !(this.phase === 'garage' && this.showroomOpen)) {
      this.nextLightningCooldown -= dt * (0.6 + this.curLightning);
      if (this.nextLightningCooldown <= 0) {
        this.nextLightningCooldown = 2.6 + Math.random() * 4.5;
        this.lightningFlash = 0.9 + Math.random() * 0.4;
        this.lightningBoltTimer = 0.18;
        this.lightningBolt.geometry.dispose();
        this.lightningBolt.geometry = createLightningBoltGeometry();
        this.lightningBolt.position.set(
          _pSample.x + (Math.random() - 0.5) * 140,
          _pSample.y,
          _pSample.z + (Math.random() - 0.5) * 140
        );
        this.lightningBolt.visible = true;
        if (this.phase === 'racing') {
          this.audio.playThunder(0.7 + Math.random() * 0.35);
        }
      }
    } else {
      this.lightningBolt.visible = false;
    }
    this.skyUniforms.uLightningFlash.value = this.lightningFlash;

    // Modulate circuit & highway asphalt specularity for wet tarmac vs dry road
    const zoneBaseRough: Record<RoadZoneId, number> = {
      national_highway: 0.94,
      state_highway: 0.96,
      district_road: 0.99,
      marketplace: 0.97,
    };
    (Object.keys(this.roadMaterials) as RoadZoneId[]).forEach((zId) => {
      const mat = this.roadMaterials[zId];
      mat.roughness = THREE.MathUtils.clamp(zoneBaseRough[zId] - this.curWetRoad * 0.45, 0.42, 1.0);
      mat.metalness = this.curWetRoad * 0.14;
      mat.clearcoat = THREE.MathUtils.clamp(this.curWetRoad * 0.48, 0, 0.5);
      mat.clearcoatRoughness = THREE.MathUtils.clamp(0.32 - this.curWetRoad * 0.14, 0.16, 0.34);
      mat.envMapIntensity = 0.08 + this.curWetRoad * 0.35;
    });

    const indoorsShowroom = this.phase === 'garage' && this.showroomOpen;
    const fwdSpeed = this.phase === 'racing' ? this.playerSpeedMs : 0;

    // 1. Rain Streaks (vehicle-local space; positioned at player vehicle)
    if (!indoorsShowroom && this.curRain > 0.04) {
      this.rainLines.visible = true;
      (this.rainLines.material as THREE.LineBasicMaterial).opacity = Math.min(0.55, this.curRain * 0.44);
      const count = this.rainPositions.length / 6;
      const fallY = 20 * dt;
      const driftZ = (7.5 + fwdSpeed * 0.55) * dt;
      const driftX = (this.curWindAdd * 0.55 - 0.8) * dt;
      for (let i = 0; i < count; i++) {
        const idx = i * 6;
        this.rainPositions[idx] += driftX;
        this.rainPositions[idx + 1] -= fallY;
        this.rainPositions[idx + 2] += driftZ;

        if (this.rainPositions[idx + 1] < 0) {
          this.rainPositions[idx] = (Math.random() - 0.5) * 32;
          this.rainPositions[idx + 1] = 14 + Math.random() * 4;
          this.rainPositions[idx + 2] = -Math.random() * 42;
        }
        if (this.rainPositions[idx + 2] > 3) {
          this.rainPositions[idx + 2] -= 44;
        }

        const rx = this.rainPositions[idx];
        const ry = this.rainPositions[idx + 1];
        const rz = this.rainPositions[idx + 2];
        this.rainPositions[idx + 3] = rx - 0.08 - this.curWindAdd * 0.08;
        this.rainPositions[idx + 4] = ry - 0.95;
        this.rainPositions[idx + 5] = rz + 0.14 + fwdSpeed * 0.012;
      }
      (this.rainLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    } else {
      this.rainLines.visible = false;
    }

    // 2. Summer Heat Particles (strictly outside central riding lane)
    if (!indoorsShowroom && this.curDust > 0.04) {
      this.dustPoints.visible = true;
      this.dustMat.uniforms.uOpacity.value = Math.min(0.32, this.curDust * 0.34);
      const dCount = this.dustPositions.length / 3;
      const dDriftZ = (3.5 + fwdSpeed * 0.65) * dt;
      const dWindX = (1.2 + this.curWindAdd * 0.35) * dt;
      for (let i = 0; i < dCount; i++) {
        const idx = i * 3;
        this.dustPositions[idx] += dWindX;
        this.dustPositions[idx + 2] += dDriftZ;
        if (this.dustPositions[idx + 2] > 3 || Math.abs(this.dustPositions[idx]) > 22) {
          const side = i % 2 === 0 ? -1 : 1;
          this.dustPositions[idx] = side * (4.4 + Math.random() * 14);
          this.dustPositions[idx + 1] = 0.35 + Math.random() * 4.5;
          this.dustPositions[idx + 2] = -Math.random() * 44;
        }
      }
      (this.dustPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    } else {
      this.dustPoints.visible = false;
    }

    // 3. Snowfall Flakes
    if (!indoorsShowroom && this.curSnow > 0.04) {
      this.snowPoints.visible = true;
      (this.snowPoints.material as THREE.PointsMaterial).opacity = Math.min(0.88, this.curSnow * 0.88);
      const sCount = this.snowPositions.length / 3;
      const tSec = this.skyUniforms.uTime.value;
      for (let i = 0; i < sCount; i++) {
        const idx = i * 3;
        this.snowPositions[idx] += (Math.sin(tSec * 1.8 + i) * 0.8 + this.curWindAdd * 0.9) * dt;
        this.snowPositions[idx + 1] -= (2.8 + (i % 3) * 0.45) * dt;
        this.snowPositions[idx + 2] += (2.5 + fwdSpeed * 0.65) * dt;
        if (this.snowPositions[idx + 1] < 0 || this.snowPositions[idx + 2] > 3) {
          this.snowPositions[idx] = (Math.random() - 0.5) * 34;
          this.snowPositions[idx + 1] = 13 + Math.random() * 4;
          this.snowPositions[idx + 2] = -Math.random() * 46;
        }
      }
      (this.snowPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    } else {
      this.snowPoints.visible = false;
    }

    // 4. Autumn Leaves
    if (!indoorsShowroom && this.curLeaves > 0.04) {
      this.leafPoints.visible = true;
      (this.leafPoints.material as THREE.PointsMaterial).opacity = Math.min(0.92, this.curLeaves * 0.92);
      const lCount = this.leafPositions.length / 3;
      const tSec = this.skyUniforms.uTime.value;
      for (let i = 0; i < lCount; i++) {
        const idx = i * 3;
        this.leafPositions[idx] += (Math.sin(tSec * 2.4 + i * 0.7) * 2.2 + this.curWindAdd * 1.4) * dt;
        this.leafPositions[idx + 1] -= (2.1 + (i % 4) * 0.35) * dt;
        this.leafPositions[idx + 2] += (3.0 + fwdSpeed * 0.62) * dt;
        if (this.leafPositions[idx + 1] < 0 || this.leafPositions[idx + 2] > 3) {
          this.leafPositions[idx] = (Math.random() - 0.5) * 32;
          this.leafPositions[idx + 1] = 11 + Math.random() * 4;
          this.leafPositions[idx + 2] = -Math.random() * 44;
        }
      }
      (this.leafPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    } else {
      this.leafPoints.visible = false;
    }

    // 5. Sakura Petals
    if (!indoorsShowroom && this.curSakura > 0.04) {
      this.sakuraPoints.visible = true;
      (this.sakuraPoints.material as THREE.PointsMaterial).opacity = Math.min(0.94, this.curSakura * 0.94);
      const pCount = this.sakuraPositions.length / 3;
      const tSec = this.skyUniforms.uTime.value;
      for (let i = 0; i < pCount; i++) {
        const idx = i * 3;
        this.sakuraPositions[idx] += (Math.cos(tSec * 2.1 + i * 0.6) * 2.6 + this.curWindAdd * 1.2) * dt;
        this.sakuraPositions[idx + 1] -= (1.55 + (i % 3) * 0.25) * dt;
        this.sakuraPositions[idx + 2] += (2.8 + fwdSpeed * 0.6) * dt;
        if (this.sakuraPositions[idx + 1] < 0 || this.sakuraPositions[idx + 2] > 3) {
          this.sakuraPositions[idx] = (Math.random() - 0.5) * 32;
          this.sakuraPositions[idx + 1] = 11 + Math.random() * 4;
          this.sakuraPositions[idx + 2] = -Math.random() * 44;
        }
      }
      (this.sakuraPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    } else {
      this.sakuraPoints.visible = false;
    }

    // 6. Twisting Cyclone Storm Funnel + Fast Wind Gust Streaks
    if (!indoorsShowroom && this.curCyclone > 0.06) {
      this.cycloneGroup.visible = true;
      const tSec = this.skyUniforms.uTime.value;
      this.cycloneFunnelUniforms.uTime.value = tSec;
      this.cycloneFunnelUniforms.uIntensity.value = this.curCyclone;
      this.cycloneGroup.position.set(
        220 + Math.sin(tSec * 0.32) * 18,
        -2,
        -120
      );
      this.cycloneGroup.scale.setScalar(0.65 + this.curCyclone * 0.52);

      const vCount = this.cycloneVortexPositions.length / 3;
      const vSpin = dt * (3.8 + this.curCyclone * 2.2);
      const cs = Math.cos(vSpin);
      const sn = Math.sin(vSpin);
      for (let i = 0; i < vCount; i++) {
        const idx = i * 3;
        const vx = this.cycloneVortexPositions[idx];
        let vy = this.cycloneVortexPositions[idx + 1];
        const vz = this.cycloneVortexPositions[idx + 2];
        const nx = vx * cs - vz * sn;
        const nz = vx * sn + vz * cs;
        vy += (6.5 + (i % 5) * 1.4) * dt;
        if (vy > 86) {
          vy = 1 + Math.random() * 6;
          const a = Math.random() * Math.PI * 2;
          const rad = 3.5 + (vy / 86) * 32;
          this.cycloneVortexPositions[idx] = Math.cos(a) * rad;
          this.cycloneVortexPositions[idx + 1] = vy;
          this.cycloneVortexPositions[idx + 2] = Math.sin(a) * rad;
        } else {
          const expand = 1 + dt * 0.22;
          this.cycloneVortexPositions[idx] = nx * expand;
          this.cycloneVortexPositions[idx + 1] = vy;
          this.cycloneVortexPositions[idx + 2] = nz * expand;
        }
      }
      (this.cycloneVortexPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;

      this.cycloneAirLines.visible = true;
      (this.cycloneAirLines.material as THREE.LineBasicMaterial).opacity = Math.min(
        0.58,
        0.16 + this.curCyclone * 0.44
      );
      const wCount = this.cycloneAirPositions.length / 6;
      const windX = (this.curWindAdd >= 0 ? 1 : -1) * (24 + this.curCyclone * 22);
      const gustZ = (8 + fwdSpeed * 0.85) * dt;
      for (let i = 0; i < wCount; i++) {
        const idx = i * 6;
        let wx = this.cycloneAirPositions[idx] + windX * dt;
        let wy = this.cycloneAirPositions[idx + 1] + Math.sin(tSec * 5 + i) * 1.6 * dt;
        let wz = this.cycloneAirPositions[idx + 2] + gustZ;
        if (Math.abs(wx) > 24 || wz > 4 || wy < 0.1 || wy > 11) {
          wx = (windX > 0 ? -22 : 22) + (Math.random() - 0.5) * 10;
          wy = 0.25 + Math.random() * 8.5;
          wz = -Math.random() * 52;
        }
        const streakLen = 2.4 + this.curCyclone * 2.1;
        const dxStreak = (windX > 0 ? -1 : 1) * streakLen;
        this.cycloneAirPositions[idx] = wx;
        this.cycloneAirPositions[idx + 1] = wy;
        this.cycloneAirPositions[idx + 2] = wz;
        this.cycloneAirPositions[idx + 3] = wx + dxStreak;
        this.cycloneAirPositions[idx + 4] = wy + 0.08;
        this.cycloneAirPositions[idx + 5] = wz + 0.42 + fwdSpeed * 0.015;
      }
      (this.cycloneAirLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    } else {
      this.cycloneGroup.visible = false;
      this.cycloneAirLines.visible = false;
    }
  }

  public toggleCameraMode(): void {
    this.cameraMode = this.cameraMode === 'cockpit' ? 'chase' : 'cockpit';
    this.emitHudSnapshot();
  }

  public startRace(): void {
    if (this.webglError || !this.camera || !this.circuitTrack) return;
    this.audio.unlock();
    const spec = this.getEffectiveBikeSpec(this.selectedBike);
    const isCar = spec.category === 'car';

    // Capture Launch Hub orbit camera for smooth ~1.15s swoop into driving perspective
    this.launchStartPos.copy(this.camera.position);
    this.launchStartTarget.set(-2.2, isCar ? 0.88 : 0.62, 0);
    this.launchCamBlend = 1.0;

    this.showroomOpen = false;
    this.setHighwaySceneryVisible(false);
    if (this.circuitGroup) this.circuitGroup.visible = true;
    this.phase = 'racing';
    this.physicsAccum = 0;
    this.playerDistance = 2;
    this.playerLaneX = -2.2;
    this.playerLatVel = 0;
    this.playerYawOffset = 0;
    this.playerPitch = 0;
    this.playerSpeedMs = 0;
    this.engineTorqueSmooth = 0;
    this.playerLean = 0;
    this.steerSmooth = 0;
    this.riderTuck = 0;
    this.currentGear = 1;
    this.currentRpmRatio = 0.14;
    this.suspensionY = 0;
    this.suspensionVelY = 0;
    this.health = spec.maxHealth;
    this.boostCharge = 35;
    this.isBoosting = false;
    this.isDrafting = false;
    this.draftStrength = 0;
    this.tireTempC = 72;
    this.tireSlipRatio = 0;
    this.brakeTempRatio = 0;
    this.throttleLoadSmooth = 0;
    this.isBrakingNow = false;
    this.isOnCurbNow = false;
    this.countdownTimer = 2.6;
    this.lastCountdownBeep = 3;
    this.goBannerTimer = 0;
    this.crowdEnergy = 0.52;
    this.crowdTime = 0;
    this.lap = 1;
    this.totalLaps = this.gameMode === 'stage' ? 3 : 0;
    this.lapTimeSec = 0;
    this.bestLapTimeSec = null;
    this.lastLapTimeSec = null;
    this.sectorIndex = 1;
    this.sectorTimesSec = [null, null, null];
    this.bestSectorTimesSec = [null, null, null];
    this.lapDeltaSec = null;
    this.curLapLut.fill(0);
    this.bestLapLut.fill(0);
    this.camPitchSpring = 0;
    this.camPitchSpringVel = 0;
    this.camRollSpring = 0;
    this.camRollSpringVel = 0;
    this.camLatLag = 0;
    this.camLatLagVel = 0;
    this.camWorldX = this.camera.position.x;
    this.camWorldY = this.camera.position.y;
    this.camWorldZ = this.camera.position.z;
    this.score = 0;
    this.comboCount = 1;
    this.comboTimer = 0;
    this.nearMisses = 0;
    this.lastComboText = null;
    this.lastComboBannerTimer = 0;
    this.lastBannerAtMs = 0;
    this.finishArchSpawned = false;
    this.nextEndlessCheckpoint = 1500;
    this.timeRemainingSec = TIME_ATTACK_DURATION_SEC;
    this.targetDistanceMeters =
      this.gameMode === 'stage'
        ? Math.round(this.circuitTrack.trackLength * this.totalLaps)
        : 0;
    this.lastRunOutcome = null;
    this.collisionGrace = 0;
    this.lastDividerScrape = 0;
    this.cameraShake = 0;
    this.peakSpeedKmh = 0;
    this.overtakes = 0;
    this.hornYields = 0;
    this.hornActiveTimer = 0;
    this.highBeamCooldown = 0;
    this.highBeamActiveTimer = 0;

    this.timeHours24 =
      this.preferredTimeOfDay >= 0 ? this.preferredTimeOfDay : this.pickRandomStartHour();
    const startDay = this.getDayTimeInfo();
    this.lastDayPhaseLabel = startDay.phaseLabel;
    this.currentZoneId = this.preferredRoadZone;
    this.lastEventText = null;
    this.lastEventTimer = 0;
    this.garagePlinth.visible = false;
    this.showroomBayGroup.visible = false;
    this.showroomSpot.intensity = 0;
    this.showroomSpot.castShadow = false;
    this.trainActiveSpanStart = -99999;
    this.shipActiveSpanStart = -99999;
    if (this.activePlayerRig.rotorMat) this.activePlayerRig.rotorMat.emissiveIntensity = 0;

    this.currentSeasonId = this.getTargetSeasonAt(0);
    this.updateSeasonAndWeather(0, true);

    const stageSpeedScale =
      this.gameMode === 'stage' ? 1 + Math.min(0.18, (this.careerStage - 1) * 0.025) : 1.0;

    // Line up 5 AI rivals on staggered P1-P5 GP grid boxes ahead of player (P6 at -2.2, s=2)
    const rivalPaceFactors = [1.0, 0.96, 0.92, 0.88, 0.84];
    const gridDistances = [32, 26, 20, 14, 8];
    const gridLanes = [2.2, -2.2, 2.2, -2.2, 2.2];
    this.rivals.forEach((r, idx) => {
      r.rig = isCar ? r.carRig : r.bikeRig;
      r.bikeRig.root.visible = !isCar;
      r.carRig.root.visible = isCar;
      if (r.rig.rotorMat) r.rig.rotorMat.emissiveIntensity = 0;
      r.lastRankDrawn = -1;
      const baseCompetitiveKmh = spec.topSpeedKmh * (rivalPaceFactors[idx] ?? 0.88);
      r.cruiseKmh = baseCompetitiveKmh * stageSpeedScale;
      r.distance = gridDistances[idx] ?? (32 - idx * 6);
      r.laneX = gridLanes[idx] ?? (idx % 2 === 0 ? 2.2 : -2.2);
      r.targetLaneX = r.laneX;
      r.speedMs = 0;
      r.leanAngle = 0;
      r.aiLineBias = ((idx % 3) - 1) * 0.95;
      r.overtakeSide = 0;
      r.overtakeTimer = 0;
      r.draftBoost = 0;
      r.rig.riderGroup.visible = true;
      this.prevRivalRelS[idx] = this.circuitTrack.wrapDeltaS(this.playerDistance, r.distance);
    });

    this.circuitTrack.setStartLights(1, false);
    this.audio.playCountdownTone(false);
    this.audio.playCrowdCheerBurst('countdown', 0.55);

    this.resetWorldObjects();
    this.zoneAlert = null;
    this.zoneAlertTimer = 0;
    this.pushGtaBanner(
      this.circuitTrack.trackConfig.name.toUpperCase(),
      this.gameMode === 'stage'
        ? `${this.totalLaps}-Lap GP · ${(this.circuitTrack.trackLength / 1000).toFixed(2)} km Circuit`
        : this.gameMode === 'time_attack'
        ? 'Time Trial · Qualifying Lap'
        : 'Track Day · Open Hotlaps',
      true
    );
    this.applyDayNightCycle(this.timeHours24);
    this.textures.updateCockpitDash(0, 1, 0.14, false, startDay.isNightMode, spec.topSpeedKmh);
    this.emitHudSnapshot();
  }

  public openGarageFromMenu(): void {
    this.phase = 'garage';
    this.setShowroomOpen(true);
  }

  public returnToMainMenu(): void {
    this.showroomOpen = false;
    this.returnToGarage();
  }

  public returnToGarage(): void {
    if (this.webglError || !this.activePlayerRig || !this.circuitTrack) return;
    this.phase = 'garage';
    this.launchCamBlend = 0;
    this.playerDistance = 0;
    this.playerLaneX = 0;
    this.playerSpeedMs = 0;
    this.playerLean = 0;
    this.brakeTempRatio = 0;
    if (this.activePlayerRig?.rotorMat) this.activePlayerRig.rotorMat.emissiveIntensity = 0;
    this.timeHours24 = this.pickRandomStartHour();
    this.gtaBanner = null;
    this.gtaBannerTimer = 0;
    this.garagePlinth.visible = this.showroomOpen;
    this.showroomBayGroup.visible = this.showroomOpen;
    this.showroomSpot.intensity = this.showroomOpen ? 72 : 0;
    this.showroomSpot.castShadow = !this.isSoftwareGl && this.showroomOpen;
    this.speedLinesGroup.visible = false;
    this.rivals.forEach((r) => {
      r.bikeRig.root.visible = false;
      r.carRig.root.visible = false;
    });
    this.trainModel.root.visible = false;
    this.planeModel.root.visible = false;
    this.shipModel.root.visible = false;
    this.audio.stopEngineImmediate();
    this.audio.updateCrowdAndCurb(false, 0, false, 0);
    this.activePlayerRig.riderGroup.visible = true;
    this.activePlayerRig.root.position.set(this.showroomOpen ? 0 : -2.2, this.showroomOpen ? 0.32 : 0.02, 0);
    this.activePlayerRig.root.rotation.set(0, 0, 0);
    this.activePlayerRig.leanGroup.rotation.set(0, 0, 0);
    this.activePlayerRig.steerGroup.rotation.set(0, 0, 0);
    this.resetWorldObjects();
    this.setHighwaySceneryVisible(false);
    if (this.circuitGroup) this.circuitGroup.visible = !this.showroomOpen;
    this.currentSeasonId = this.getTargetSeasonAt(0);
    this.updateSeasonAndWeather(0, true);
    this.applyDayNightCycle(this.timeHours24);
    this.emitHudSnapshot();
  }

  public togglePause(): void {
    if (this.phase === 'racing') {
      this.phase = 'paused';
      this.audio.stopEngineImmediate();
      this.audio.updateCrowdAndCurb(false, 0, false, 0);
      this.emitHudSnapshot();
    } else if (this.phase === 'paused') {
      this.phase = 'racing';
      this.lastTimeMs = performance.now();
      this.emitHudSnapshot();
    }
  }

  public setMuted(mute: boolean): void {
    this.audio.setMuted(mute);
    this.emitHudSnapshot();
  }

  public setTouchInput(partial: Partial<TouchInputState>): void {
    Object.assign(this.touchInput, partial);
    if (partial.horn) this.triggerHorn();
    if (partial.highBeam) this.triggerHighBeamFlash();
  }

  // Unlimited Horn (no cooldown), nudges nearby single inline vehicle or cattle
  public triggerHorn(): void {
    if (this.phase !== 'racing') return;
    this.hornActiveTimer = 0.35;
    this.audio.playHorn(this.selectedBike);

    const slot = this.hornWaves.find((w) => !w.active) ?? this.hornWaves[0];
    slot.active = true;
    slot.age = 0;
    slot.mesh.visible = true;
    slot.mesh.position.set(this.playerLaneX, 0.28, -1.2);
    slot.mesh.scale.setScalar(1);

    let yieldsTriggered = 0;

    // 1. Check closest single vehicle directly ahead within 20 meters (width-aware for Cars & Bikes)
    const playerHalfW = this.getEffectiveBikeSpec(this.selectedBike).halfWidth;
    let closestTarget: TrafficEntity | null = null;
    let closestDz = 999;
    for (const t of this.traffic) {
      const dz = t.distance - this.playerDistance;
      if (dz <= 0 || dz > 22) continue;
      if (Math.abs(t.laneX - this.playerLaneX) < t.rig.halfWidth + playerHalfW + 0.65 && dz < closestDz) {
        closestDz = dz;
        closestTarget = t;
      }
    }

    if (closestTarget && !closestTarget.isParked && !closestTarget.yieldedByHorn) {
      if (closestTarget.isChowkEmerger && (closestTarget.chowkState === 'waiting' || closestTarget.chowkState === 'emerging')) {
        // Early honk makes village chowk bike hesitate for 0.5s only
        closestTarget.chowkState = 'hesitating';
        closestTarget.hesitateTimer = 0.5;
        closestTarget.yieldedByHorn = true;
        yieldsTriggered++;
        this.pushEvent('Chowk Rider Hesitated (0.5s) — Steer Clear!', 'amber');
      } else {
        // Heavy trucks, buses, wrong-side drivers & aggressive autos ignore horn 60-70% of the time
        let reactChance = 0.55;
        if (closestTarget.kind === 'truck' || closestTarget.kind === 'bus' || closestTarget.kind === 'tractor') {
          reactChance = 0.3;
        } else if (closestTarget.isWrongSide) {
          reactChance = 0.35;
        } else if (closestTarget.kind === 'auto') {
          reactChance = 0.4;
        }

        if (Math.random() < reactChance) {
          const zone = this.getZoneInfoAt(closestTarget.distance);
          const nudge = closestTarget.kind === 'truck' || closestTarget.isWrongSide ? 0.5 : 0.85;
          const pushDir = closestTarget.laneX >= this.playerLaneX ? 1 : -1;
          const twoWaySplit = zone.hasMedian || zone.hasOncoming;
          const maxRight =
            twoWaySplit && !closestTarget.isOncoming
              ? -(closestTarget.rig.halfWidth + 0.54)
              : zone.halfWidth - closestTarget.rig.halfWidth - 0.35;
          const minLeft =
            twoWaySplit && closestTarget.isOncoming
              ? closestTarget.rig.halfWidth + 0.54
              : -zone.halfWidth + closestTarget.rig.halfWidth + 0.35;
          this.queueTrafficLaneShift(
            closestTarget,
            THREE.MathUtils.clamp(closestTarget.laneX + pushDir * nudge, minLeft, maxRight),
            0.35
          );
          closestTarget.yieldedByHorn = true;
          closestTarget.flashBackTimer = 0.4;
          yieldsTriggered++;
          this.audio.playTrafficHonkBack();
          this.pushEvent('Slight Yield — Thread the Gap!', 'emerald');
        } else {
          closestTarget.yieldedByHorn = true; // mark tested so it stays stubborn
          this.pushEvent('Traffic Ignored Horn — Steer!', 'amber');
        }
      }
    } else {
      // Check early chowk rider within 32m if no inline vehicle matched
      for (const t of this.traffic) {
        const dz = t.distance - this.playerDistance;
        if (
          t.isChowkEmerger &&
          dz > 0 &&
          dz <= 32 &&
          !t.yieldedByHorn &&
          (t.chowkState === 'waiting' || t.chowkState === 'emerging')
        ) {
          t.chowkState = 'hesitating';
          t.hesitateTimer = 0.5;
          t.yieldedByHorn = true;
          yieldsTriggered++;
          this.pushEvent('Chowk Rider Hesitated (0.5s)', 'amber');
          break;
        }
      }
    }

    // 2. Roadside cattle step back slightly when honked within 28m
    for (const c of this.cattle) {
      const dz = c.distance - this.playerDistance;
      if (dz >= 0 && dz <= 28 && !c.startled) {
        c.startled = true;
        c.targetLaneX = c.side * 6.8;
        yieldsTriggered++;
        this.pushEvent('Cattle Stepped Back', 'emerald');
      }
    }

    if (yieldsTriggered > 0) {
      this.hornYields += yieldsTriggered;
    }
  }

  public triggerHighBeamFlash(): void {
    if (this.phase !== 'racing' || this.highBeamCooldown > 0) return;
    this.highBeamCooldown = HIGH_BEAM_COOLDOWN_SEC;
    this.highBeamActiveTimer = 0.42;
    this.audio.playHighBeamClick();

    let flashedCount = 0;
    const isDuskOrNight = this.currentNightFactor >= 0.25;

    for (const t of this.traffic) {
      const dz = t.distance - this.playerDistance;
      if (dz < 2 || dz > 58) continue;
      if ((t.isWrongSide || t.isOncoming) && !t.yieldedByFlash) {
        t.flashBackTimer = 0.75;
        if (isDuskOrNight && Math.random() < 0.42) {
          const zone = this.getZoneInfoAt(t.distance);
          const edgeDir = t.laneX >= this.playerLaneX ? 1 : -1;
          const twoWaySplit = zone.hasMedian || zone.hasOncoming;
          const minX =
            twoWaySplit && t.isOncoming
              ? t.rig.halfWidth + 0.54
              : -zone.halfWidth + t.rig.halfWidth + 0.35;
          const maxX =
            twoWaySplit && !t.isOncoming
              ? -(t.rig.halfWidth + 0.54)
              : zone.halfWidth - t.rig.halfWidth - 0.35;
          this.queueTrafficLaneShift(
            t,
            THREE.MathUtils.clamp(t.laneX + edgeDir * 0.6, minX, maxX),
            0.4
          );
          t.yieldedByFlash = true;
          flashedCount++;
        }
        break; // at most 1 oncoming vehicle reacts per dipper flash
      }
    }

    if (flashedCount > 0) {
      this.hornYields += flashedCount;
      this.pushEvent('Night Dipper: Oncoming Nudged', 'amber');
    }
  }

  private pushGtaBanner(title: string, subtitle: string, force = false): void {
    const now = performance.now();
    if (!force && now - this.lastBannerAtMs < 5500) {
      return;
    }
    this.lastBannerAtMs = now;
    this.gtaBanner = {
      id: this.gtaBannerSeq++,
      title,
      subtitle,
    };
    this.gtaBannerTimer = 3.8;
  }

  private pushEvent(text: string, tone: 'amber' | 'emerald' | 'crimson'): void {
    this.lastEventText = text;
    this.lastEventTone = tone;
    this.lastEventTimer = 2.0;
  }

  private attachEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('resize', this.handleResize);
    if (this.renderer?.domElement) {
      this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
      window.addEventListener('pointermove', this.handlePointerMove);
      window.addEventListener('pointerup', this.handlePointerUp);
      window.addEventListener('pointercancel', this.handlePointerUp);
    }
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.phase === 'garage') {
      this.showroomDragActive = true;
      this.showroomLastPointerX = e.clientX;
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.showroomDragActive || this.phase !== 'garage') return;
    const dx = e.clientX - this.showroomLastPointerX;
    this.showroomLastPointerX = e.clientX;
    this.garageOrbitAngle -= dx * 0.0085;
  };

  private handlePointerUp = (): void => {
    this.showroomDragActive = false;
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }
    this.keys.add(code);

    if (code === 'Space' && !this.hornLatch) {
      this.hornLatch = true;
      this.triggerHorn();
    }
    if (code === 'KeyF' && !this.highBeamLatch) {
      this.highBeamLatch = true;
      this.triggerHighBeamFlash();
    }
    if (code === 'KeyC' && !this.camLatch) {
      this.camLatch = true;
      if (this.phase === 'racing') this.toggleCameraMode();
    }
    if (code === 'KeyP' || code === 'Escape') {
      if (this.phase === 'racing' || this.phase === 'paused') {
        this.togglePause();
      }
    }
    if (code === 'KeyM') {
      this.setMuted(!this.audio.isMuted());
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'Space') this.hornLatch = false;
    if (e.code === 'KeyF') this.highBeamLatch = false;
    if (e.code === 'KeyC') this.camLatch = false;
  };

  private handleResize = (): void => {
    if (!this.renderer || !this.camera) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
      if (this.bloomPass) {
        this.bloomPass.resolution.set(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
      }
    }
  };

  private startLoop(): void {
    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (this.disposed) return;
          const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (state === gl.UNSIGNALED) {
            this.frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            this.frameId = window.setTimeout(cb, 80);
          }
        };
        this.frameId = window.setTimeout(poll, 5);
      } else {
        this.frameId = window.setTimeout(cb, 80);
      }
    };

    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimeMs) / 1000));
      this.lastTimeMs = now;

      this.step(dt);
      if (this.renderer && this.scene && this.camera) {
        if (!this.isSoftwareGl && this.composer && this.graphicsQuality !== 'low') {
          this.composer.render();
        } else {
          this.renderer.render(this.scene, this.camera);
        }
      }

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private fixedStep(dt: number, spec: BikeSpec & { brakeMultBonus: number }): void {
    // 1. Sample current track frame & lookahead corner
    this.circuitTrack.sampleAt(this.playerDistance, _pSample);
    this.circuitTrack.sampleAt(this.playerDistance + 55, _pLookSample);

    const throttle =
      this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchInput.throttle;
    const brake =
      this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touchInput.brake;
    const steerLeft =
      this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touchInput.left;
    const steerRight =
      this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touchInput.right;
    const wantBoost =
      this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchInput.boost;

    this.isBrakingNow = brake;
    const driveCmd = throttle || this.isBoosting ? 1 : 0;
    this.throttleLoadSmooth = THREE.MathUtils.damp(this.throttleLoadSmooth, driveCmd, 12, dt);

    // Starting lights countdown hold on grid
    if (this.countdownTimer > 0) {
      this.countdownTimer = Math.max(0, this.countdownTimer - dt);
      const secBucket = Math.ceil(this.countdownTimer);
      if (secBucket !== this.lastCountdownBeep && secBucket > 0) {
        this.lastCountdownBeep = secBucket;
        const litPods = secBucket === 3 ? 2 : secBucket === 2 ? 4 : 5;
        this.circuitTrack.setStartLights(litPods, false);
        this.audio.playCountdownTone(false);
        this.crowdEnergy = Math.max(this.crowdEnergy, 0.65);
      }
      if (this.countdownTimer <= 0) {
        this.goBannerTimer = 1.1;
        this.circuitTrack.setStartLights(0, true);
        this.audio.playCountdownTone(true);
        this.audio.playCrowdCheerBurst('countdown', 1.0);
        this.crowdEnergy = 0.96;
      }
      const revTarget = throttle ? 0.86 : 0.16;
      this.currentRpmRatio = THREE.MathUtils.damp(this.currentRpmRatio, revTarget, 10, dt);
      this.engineTorqueSmooth = THREE.MathUtils.damp(this.engineTorqueSmooth, throttle ? 0.55 : 0, 6, dt);
      this.isOnCurbNow = false;
      this.playerSpeedMs = 0;
      this.playerLatVel = 0;
      this.playerYawOffset = 0;
      return;
    }

    if (wantBoost && this.boostCharge > 4 && !brake && this.playerSpeedMs > 5) {
      this.isBoosting = true;
      this.boostCharge = Math.max(0, this.boostCharge - dt * 24);
    } else {
      this.isBoosting = false;
    }

    // 2. Dynamic Rubber Groove, Tire Thermal Window & Slip Ratio
    const grooveDist = Math.abs(this.playerLaneX - _pSample.idealLineX);
    const onGroove = Math.max(0, 1 - grooveDist / 2.35);
    const offRoad = Math.abs(this.playerLaneX) > this.circuitTrack.roadHalfWidth + 0.35;
    const onCurb =
      (_pSample.curbLeft > 0.35 && this.playerLaneX < -this.circuitTrack.roadHalfWidth + 0.95) ||
      (_pSample.curbRight > 0.35 && this.playerLaneX > this.circuitTrack.roadHalfWidth - 0.95);
    this.isOnCurbNow = onCurb && this.playerSpeedMs > 10;

    const weatherGrip = Math.max(0.62, this.curGripMult * (1 - this.curWetRoad * 0.16));
    const tempDelta =
      this.tireTempC < 74
        ? (74 - this.tireTempC) * 0.0028
        : this.tireTempC > 106
        ? (this.tireTempC - 106) * 0.0038
        : 0;
    const tempGrip = Math.max(0.84, 1.0 - tempDelta);
    const surfaceGrip = offRoad ? 0.68 : 1.0 + onGroove * 0.12 - (onCurb ? 0.06 : 0);
    const effectiveGrip = THREE.MathUtils.clamp(weatherGrip * tempGrip * surfaceGrip, 0.54, 1.18);
    const effectiveBrake = Math.max(0.62, this.curBrakeMult * spec.brakeMultBonus * (1 - this.curWetRoad * 0.12));

    // Slipstream drafting behind nearby rivals
    let maxDraft = 0;
    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      const dAhead = this.circuitTrack.wrapDeltaS(this.playerDistance, r.distance);
      if (dAhead > 3.2 && dAhead < 42 && r.speedMs > 12) {
        const latGap = Math.abs(r.laneX - this.playerLaneX);
        if (latGap < 2.25) {
          const distFactor = 1 - Math.abs(dAhead - 16) / 28;
          const latFactor = 1 - latGap / 2.25;
          const s = THREE.MathUtils.clamp(distFactor * latFactor * 1.15, 0, 1);
          if (s > maxDraft) maxDraft = s;
        }
      }
    }
    this.draftStrength = THREE.MathUtils.damp(this.draftStrength, maxDraft, 6, dt);
    this.isDrafting = this.draftStrength > 0.18;
    if (this.isDrafting) {
      this.boostCharge = Math.min(100, this.boostCharge + 8.5 * this.draftStrength * dt);
      this.score += 24 * this.draftStrength * dt;
    }

    // 3. Longitudinal Inertia, Gradual Torque Spool, Engine Braking & Front Dive / Rear Squat
    const normalTopMs = spec.topSpeedKmh / 3.6;
    const draftBonus = 1 + this.draftStrength * 0.055;
    const targetTopMs = ((this.isBoosting ? spec.boostSpeedKmh : spec.topSpeedKmh) / 3.6) * draftBonus;

    const targetTorque = brake ? 0 : throttle || this.isBoosting ? 1 : 0;
    const torqueRate = targetTorque > this.engineTorqueSmooth ? 4.8 : 7.5;
    this.engineTorqueSmooth = THREE.MathUtils.damp(this.engineTorqueSmooth, targetTorque, torqueRate, dt);

    if (brake) {
      this.playerSpeedMs = Math.max(0, this.playerSpeedMs - 29 * effectiveBrake * dt);
      if (this.playerSpeedMs < 0.2) this.playerSpeedMs = 0;
      if (this.playerSpeedMs > 8) {
        this.brakeTempRatio = Math.min(
          1,
          this.brakeTempRatio + (this.playerSpeedMs / 52) * 1.05 * dt
        );
      }
    } else {
      this.brakeTempRatio = THREE.MathUtils.damp(
        this.brakeTempRatio,
        0,
        0.55 + this.playerSpeedMs * 0.025,
        dt
      );
      if (throttle || this.isBoosting) {
        const speedFrac = THREE.MathUtils.clamp(this.playerSpeedMs / normalTopMs, 0, 1.15);
        const baseAccel = (normalTopMs / 11.4) / 0.58;
        const gearCurve = Math.max(0.24, 1.05 - 0.74 * Math.pow(speedFrac, 1.12));
        const boostBonus = (this.isBoosting ? 1.56 : 1.0) * (1 + onGroove * 0.04 + this.draftStrength * 0.08);
        const accelMs2 =
          baseAccel *
          gearCurve *
          spec.accelProfile *
          boostBonus *
          (0.32 + 0.68 * this.engineTorqueSmooth) *
          (offRoad ? 0.65 : 1.0);
        if (this.playerSpeedMs < targetTopMs) {
          this.playerSpeedMs = Math.min(targetTopMs, this.playerSpeedMs + accelMs2 * dt);
        } else {
          this.playerSpeedMs = THREE.MathUtils.damp(this.playerSpeedMs, targetTopMs, 2.2, dt);
        }
      } else {
        // Real engine braking on throttle lift + aerodynamic & off-road rolling drag
        const engineBrakeDrag = 0.52 + (1 - this.currentGear / Math.max(1, spec.gears)) * 0.72;
        const dragRate = this.playerSpeedMs < 5.5 ? 1.35 : (offRoad ? 1.95 : engineBrakeDrag);
        this.playerSpeedMs = THREE.MathUtils.damp(this.playerSpeedMs, 0, dragRate, dt);
        if (this.playerSpeedMs < 0.18) this.playerSpeedMs = 0;
      }
    }

    // Track elevation grade pull
    if (this.playerSpeedMs > 0.5) {
      this.playerSpeedMs = Math.max(0, this.playerSpeedMs - _pSample.ty * 9.81 * dt);
      if (this.playerSpeedMs < 0.15) this.playerSpeedMs = 0;
    }

    const speedKmh = this.playerSpeedMs * 3.6;
    if (speedKmh > this.peakSpeedKmh) this.peakSpeedKmh = speedKmh;
    if (speedKmh >= 95) {
      this.score += (speedKmh / 42) * this.comboCount * dt * 8;
    }

    // Chassis pitch inertia: front fork dive on braking, rear squat on hard launch/boost
    const isCar = spec.category === 'car';
    const hardBraking = brake && this.playerSpeedMs > 4;
    const hardLaunch = (throttle || this.isBoosting) && this.playerSpeedMs < normalTopMs * 0.52 && this.engineTorqueSmooth > 0.35;
    const targetPitch = hardBraking
      ? (isCar ? -0.036 : -0.072)
      : this.isBoosting
      ? (isCar ? 0.024 : 0.048)
      : hardLaunch
      ? (isCar ? 0.018 : 0.038)
      : 0;
    this.playerPitch = THREE.MathUtils.damp(this.playerPitch, targetPitch, 9.5, dt);

    // Gear & RPM
    const gearProgress = THREE.MathUtils.clamp(this.playerSpeedMs / normalTopMs, 0, 0.999);
    const exactGearPos = gearProgress * spec.gears;
    this.currentGear = Math.min(spec.gears, Math.max(1, Math.floor(exactGearPos) + 1));
    const inGearFrac = exactGearPos - Math.floor(exactGearPos);
    this.currentRpmRatio = THREE.MathUtils.clamp(
      this.playerSpeedMs < 0.8 ? 0.14 : 0.34 + inGearFrac * 0.62 + (this.isBoosting ? 0.08 : 0),
      0.12,
      1.0
    );

    // 4. Advance Track Arc-Length & Lap / Sector Telemetry + Delta LUT
    const trackLen = this.circuitTrack.trackLength;
    const prevDist = this.playerDistance;
    this.playerDistance += this.playerSpeedMs * dt;
    this.lapTimeSec += dt;

    if (this.gameMode === 'time_attack') {
      this.timeRemainingSec = Math.max(0, this.timeRemainingSec - dt);
      if (this.timeRemainingSec <= 0) {
        this.finishRun('time_up');
        return;
      }
    } else if (this.gameMode === 'endless' && this.playerDistance >= this.nextEndlessCheckpoint) {
      this.health = Math.min(spec.maxHealth, this.health + 15);
      this.boostCharge = Math.min(100, this.boostCharge + 15);
      this.score += 500;
      this.nextEndlessCheckpoint += 1500;
    }

    this.circuitTrack.sampleAt(this.playerDistance, _pSample);
    const prevSec = this.sectorIndex;
    const newSec = _pSample.sector;
    if (prevSec === 1 && newSec === 2) {
      const s1 = this.lapTimeSec;
      this.sectorTimesSec[0] = s1;
      if (this.bestSectorTimesSec[0] === null || s1 < this.bestSectorTimesSec[0]) {
        this.bestSectorTimesSec[0] = s1;
      }
    } else if (prevSec === 2 && newSec === 3) {
      const s2 = this.lapTimeSec - (this.sectorTimesSec[0] ?? 0);
      this.sectorTimesSec[1] = s2;
      if (this.bestSectorTimesSec[1] === null || s2 < this.bestSectorTimesSec[1]) {
        this.bestSectorTimesSec[1] = s2;
      }
    }
    this.sectorIndex = newSec;

    const s0 = this.circuitTrack.startLineS;
    const prevLapIdx = Math.floor((prevDist - s0) / trackLen);
    const nextLapIdx = Math.floor((this.playerDistance - s0) / trackLen);
    if (nextLapIdx > prevLapIdx && nextLapIdx >= 1) {
      const s3 = this.lapTimeSec - ((this.sectorTimesSec[0] ?? 0) + (this.sectorTimesSec[1] ?? 0));
      this.sectorTimesSec[2] = s3;
      if (this.bestSectorTimesSec[2] === null || s3 < this.bestSectorTimesSec[2]) {
        this.bestSectorTimesSec[2] = s3;
      }
      this.lastLapTimeSec = this.lapTimeSec;
      if (this.bestLapTimeSec === null || this.lapTimeSec < this.bestLapTimeSec) {
        this.bestLapTimeSec = this.lapTimeSec;
        this.bestLapLut.set(this.curLapLut);
        this.pushGtaBanner('NEW BEST LAP', `${this.lapTimeSec.toFixed(2)}s`, true);
      } else {
        this.pushGtaBanner(`LAP ${this.lap} COMPLETE`, `${this.lapTimeSec.toFixed(2)}s`, true);
      }
      this.curLapLut.fill(0);
      this.lapTimeSec = 0;
      this.lap += 1;
      this.health = Math.min(spec.maxHealth, this.health + 10);
      this.boostCharge = Math.min(100, this.boostCharge + 22);
      this.score += 650;

      if (this.gameMode === 'stage' && this.lap === this.totalLaps) {
        this.audio.playCrowdCheerBurst('final_lap', 0.95);
        this.crowdEnergy = Math.max(this.crowdEnergy, 0.92);
        this.pushGtaBanner('FINAL LAP', 'Crowd on their feet!', true);
      }

      if (this.gameMode === 'stage' && this.lap > this.totalLaps) {
        this.finishRun('victory');
        return;
      }
    }

    const lapS = this.circuitTrack.wrapS(this.playerDistance - s0);
    const bin = Math.min(LAP_LUT_BINS - 1, Math.floor((lapS / trackLen) * LAP_LUT_BINS));
    if (this.curLapLut[bin] === 0) {
      this.curLapLut[bin] = this.lapTimeSec;
    }
    if (this.bestLapTimeSec !== null && this.bestLapLut[bin] > 0) {
      this.lapDeltaSec = this.lapTimeSec - this.bestLapLut[bin];
    }

    // 5. True Yaw & Lateral Steering, Curve Centripetal Force & Zero Auto-Centering Magnet
    const steerAxis = (steerRight ? 1 : 0) - (steerLeft ? 1 : 0);
    this.steerSmooth = THREE.MathUtils.damp(this.steerSmooth, steerAxis, 11 * effectiveGrip, dt);

    if (this.playerSpeedMs > 0.8) {
      const steerTurnRate =
        (spec.handling * 0.145) *
        this.steeringSensitivity *
        (0.75 + 0.25 * effectiveGrip) *
        (0.42 + 0.58 * Math.min(1, this.playerSpeedMs / (normalTopMs * 0.55)));
      if (Math.abs(steerAxis) > 0.01) {
        this.playerYawOffset += steerAxis * steerTurnRate * dt;
      } else {
        // Gentle motorcycle self-aligning caster returns yaw to 0° tangent only — NEVER pulls laneX toward center!
        this.playerYawOffset = THREE.MathUtils.damp(this.playerYawOffset, 0, 5.2, dt);
      }
      this.playerYawOffset = THREE.MathUtils.clamp(this.playerYawOffset, -0.44, 0.44);

      const headingLatVel = this.playerSpeedMs * Math.sin(this.playerYawOffset);
      // Real cornering centripetal push (kappa > 0 bends right, pushing unsteered bike left/wide) + superelevation bank assist
      const cornerPushAccel =
        -_pSample.kappa * (this.playerSpeedMs * this.playerSpeedMs) * 0.36 +
        Math.sin(_pSample.bankRad) * 9.81 * 0.48;
      this.playerLatVel += cornerPushAccel * dt;
      this.playerLatVel = THREE.MathUtils.damp(this.playerLatVel, headingLatVel, 9.5 * effectiveGrip, dt);
      this.playerLaneX += this.playerLatVel * dt;

      if (this.curWindAdd !== 0) {
        this.playerLaneX += this.curWindAdd * (speedKmh / 160) * dt;
      }
    } else {
      this.playerYawOffset = THREE.MathUtils.damp(this.playerYawOffset, 0, 6, dt);
      this.playerLatVel = 0;
    }

    // Tire Slip Ratio & Thermal Dynamics
    const latDemand =
      Math.abs(_pSample.kappa * this.playerSpeedMs * this.playerSpeedMs) +
      Math.abs(this.steerSmooth) * (spec.handling * 1.15);
    const maxLatCap = (12.2 + spec.handling * 0.58) * effectiveGrip;
    const rawSlip =
      (latDemand / Math.max(1, maxLatCap) - 0.52) / 0.62 +
      (brake && this.playerSpeedMs > 16 ? 0.26 : 0) +
      (offRoad && this.playerSpeedMs > 12 ? 0.3 : 0);
    this.tireSlipRatio = THREE.MathUtils.damp(
      this.tireSlipRatio,
      THREE.MathUtils.clamp(rawSlip, 0, 1),
      14,
      dt
    );
    const targetTempC =
      52 +
      Math.min(38, this.playerSpeedMs * 0.52) +
      this.tireSlipRatio * 44 +
      (brake ? 8 : 0) -
      this.curWetRoad * 14;
    this.tireTempC = THREE.MathUtils.damp(
      this.tireTempC,
      THREE.MathUtils.clamp(targetTempC, 36, 134),
      0.85,
      dt
    );

    // Track Barrier Clamp
    const maxLat = this.circuitTrack.barrierHalfWidth - spec.halfWidth - 0.45;
    if (Math.abs(this.playerLaneX) > maxLat) {
      const sign = Math.sign(this.playerLaneX);
      this.playerLaneX = sign * maxLat;
      if (Math.sign(this.playerLatVel) === sign) this.playerLatVel = -this.playerLatVel * 0.22;
      if (Math.sign(this.playerYawOffset) === sign) this.playerYawOffset *= 0.3;
      this.playerSpeedMs = Math.max(0, this.playerSpeedMs - 18 * dt);
      this.cameraShake = Math.max(this.cameraShake, 0.22);
      if (this.lastDividerScrape <= 0 && this.collisionGrace <= 0 && this.playerSpeedMs > 14) {
        this.lastDividerScrape = 0.7;
        this.applyCollision(6, 'Circuit Barrier Scrape!');
      }
    }

    // Curb rumble & Suspension Spring
    if (this.isOnCurbNow) {
      const ripple = Math.sin(_pSample.s * 3.8);
      if (ripple > 0.74) {
        this.suspensionVelY = Math.max(this.suspensionVelY, 0.92);
        this.cameraShake = Math.max(this.cameraShake, 0.09);
      }
    }
    const springK = 140;
    const dampC = 14;
    this.suspensionVelY += (-springK * this.suspensionY - dampC * this.suspensionVelY) * dt;
    this.suspensionY += this.suspensionVelY * dt;
    if (this.suspensionY < -0.08) {
      this.suspensionY = -0.08;
      this.suspensionVelY = Math.max(0, this.suspensionVelY);
    }

    // Bike Lean Roll coupled to steering velocity, yaw & centripetal load (up to +-32 deg = +-0.5585 rad)
    const leanAuthority = Math.min(1, this.playerSpeedMs / 8.5);
    const leanDrive = THREE.MathUtils.clamp(
      this.steerSmooth * 0.65 + this.playerYawOffset * 1.15 - (_pSample.kappa * this.playerSpeedMs * 0.12),
      -1,
      1
    );
    const targetLean = -leanDrive * spec.leanMaxRad * leanAuthority;
    this.playerLean = THREE.MathUtils.damp(this.playerLean, targetLean, 9.5, dt);

    const targetTuck =
      this.isBoosting ? 1.0 : THREE.MathUtils.clamp((speedKmh - 75) / 85, 0, 0.75);
    this.riderTuck = THREE.MathUtils.damp(this.riderTuck, targetTuck, 5, dt);

    // 6. Step Rival Physics + Player-vs-Rival Separation/Contact
    this.stepRivalsPhysics(dt);

    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      const rSpec = BIKE_SPECS[spec.category === 'car' ? r.carClass : r.bikeClass];
      const ds = this.circuitTrack.wrapDeltaS(this.playerDistance, r.distance);
      const minLat = spec.halfWidth + rSpec.halfWidth + 0.12;
      const minLong = spec.halfLength + rSpec.halfLength + 0.35;
      const dLat = Math.abs(this.playerLaneX - r.laneX);

      if (Math.abs(ds) < minLong + 1.2 && dLat < minLat + 1.3 && dLat >= minLat && this.playerSpeedMs > r.speedMs + 4 && ds < 0 && ds > -minLong - 0.8) {
        // Near-miss / overtake combo boost + crowd cheer reaction
        if (this.comboTimer <= 2.6) {
          this.overtakes += 1;
          this.nearMisses += 1;
          this.comboCount = Math.min(12, this.comboCount + 1);
          this.comboTimer = 3.2;
          this.score += 180 * this.comboCount;
          this.boostCharge = Math.min(100, this.boostCharge + 8);
          this.lastComboText = `OVERTAKE ×${this.comboCount}`;
          this.lastComboBannerTimer = 1.6;
          this.audio.playCrowdCheerBurst('overtake', 0.75);
          this.crowdEnergy = Math.max(this.crowdEnergy, 0.78);
        }
      }

      if (Math.abs(ds) < minLong && dLat < minLat) {
        const pushDir = this.playerLaneX >= r.laneX ? 1 : -1;
        this.playerLaneX = THREE.MathUtils.clamp(
          r.laneX + pushDir * (minLat + 0.06),
          -maxLat,
          maxLat
        );
        if (this.collisionGrace <= 0 && Math.abs(this.playerSpeedMs - r.speedMs) > 9) {
          this.applyCollision(10, `Wheel Rub vs ${r.name}`);
        } else {
          this.cameraShake = Math.max(this.cameraShake, 0.2);
          this.playerSpeedMs *= 0.96;
        }
      }
    }

    // 7. Helmet-Cam & Chase-Cam Spring Damping (Pitch, Roll, Lateral Lag)
    const targetPitchSpring = THREE.MathUtils.clamp(
      (brake ? -0.056 : (throttle || this.isBoosting ? 0.028 : 0)) - _pSample.ty * 0.06,
      -0.08,
      0.08
    );
    const kPitch = 92;
    const cPitch = 14;
    this.camPitchSpringVel +=
      (-kPitch * (this.camPitchSpring - targetPitchSpring) - cPitch * this.camPitchSpringVel) * dt;
    this.camPitchSpring += this.camPitchSpringVel * dt;

    const targetRollSpring =
      _pSample.bankRad * 0.35 - _pSample.kappa * this.playerSpeedMs * 0.32 + this.playerLean * 0.24;
    const kRoll = 76;
    const cRoll = 13;
    this.camRollSpringVel +=
      (-kRoll * (this.camRollSpring - targetRollSpring) - cRoll * this.camRollSpringVel) * dt;
    this.camRollSpring += this.camRollSpringVel * dt;

    const targetLatLag = THREE.MathUtils.clamp(
      -_pSample.kappa * (this.playerSpeedMs * this.playerSpeedMs) * 0.018 - this.steerSmooth * 0.22,
      -0.85,
      0.85
    );
    const kLat = 58;
    const cLat = 12;
    this.camLatLagVel += (-kLat * (this.camLatLag - targetLatLag) - cLat * this.camLatLagVel) * dt;
    this.camLatLag += this.camLatLagVel * dt;
  }

  private step(dt: number): void {
    if (!this.scene || !this.camera) return;

    if (this.phase === 'garage') {
      this.stepGarage(dt);
      return;
    }

    if (this.phase === 'paused' || this.phase === 'gameover') {
      return;
    }

    const spec = this.getEffectiveBikeSpec(this.selectedBike);

    // 1. Advance 24h Day/Night Cycle & Seasonal Weather
    this.timeHours24 = (this.timeHours24 + dt * IN_GAME_HOURS_PER_SECOND) % 24;
    this.updateSeasonAndWeather(dt);

    // 2. Non-physics UI/FX timers & Crowd Atmosphere
    this.goBannerTimer = Math.max(0, this.goBannerTimer - dt);
    this.crowdTime += dt;
    const baseCrowd =
      this.countdownTimer > 0 ? 0.55 : 0.18 + Math.min(0.28, this.playerSpeedMs / 85);
    this.crowdEnergy = THREE.MathUtils.damp(this.crowdEnergy, baseCrowd, 0.8, dt);
    this.circuitTrack.updateCrowd(this.crowdTime, this.crowdEnergy);

    this.hornActiveTimer = Math.max(0, this.hornActiveTimer - dt);
    this.highBeamCooldown = Math.max(0, this.highBeamCooldown - dt);
    this.highBeamActiveTimer = Math.max(0, this.highBeamActiveTimer - dt);
    this.collisionGrace = Math.max(0, this.collisionGrace - dt);
    this.lastDividerScrape = Math.max(0, this.lastDividerScrape - dt);
    this.cameraShake = Math.max(0, this.cameraShake - dt * 2.4);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboTimer = 0;
        this.comboCount = 1;
      }
    }
    if (this.lastComboBannerTimer > 0) {
      this.lastComboBannerTimer -= dt;
      if (this.lastComboBannerTimer <= 0) this.lastComboText = null;
    }
    if (this.zoneAlertTimer > 0) {
      this.zoneAlertTimer -= dt;
      if (this.zoneAlertTimer <= 0) this.zoneAlert = null;
    }
    if (this.gtaBannerTimer > 0) {
      this.gtaBannerTimer -= dt;
      if (this.gtaBannerTimer <= 0) this.gtaBanner = null;
    }
    if (this.lastEventTimer > 0) {
      this.lastEventTimer -= dt;
      if (this.lastEventTimer <= 0) this.lastEventText = null;
    }

    // 3. Fixed-Timestep Physics Accumulator (60 Hz, max 6 substeps)
    this.physicsAccum = Math.min(0.1, this.physicsAccum + dt);
    let substeps = 0;
    while (this.physicsAccum >= FIXED_DT && substeps < 6) {
      this.physicsAccum -= FIXED_DT;
      substeps++;
      this.fixedStep(FIXED_DT, spec);
      if (this.phase !== 'racing') {
        this.audio.stopEngineImmediate();
        this.audio.updateCrowdAndCurb(false, 0, false, 0);
        return;
      }
    }

    // 4. Sync Day/Night & Texel-Snapped Sun Shadows at Player World Coordinates
    this.circuitTrack.sampleAt(this.playerDistance, _pSample);
    this.circuitTrack.sampleAt(this.playerDistance + 42, _pLookSample);
    this.applyDayNightCycle(this.timeHours24);

    // 5. Update Player Rig in World Space (Zero Euler Gimbal Lock around 360° Circuit)
    const isCar = spec.category === 'car';
    const speedKmh = this.playerSpeedMs * 3.6;
    const normalTopMs = spec.topSpeedKmh / 3.6;
    const suspY = Math.max(0, this.suspensionY);

    const bikeX = _pSample.x + this.playerLaneX * _pSample.rx + suspY * _pSample.ux;
    const bikeY = _pSample.y + this.playerLaneX * _pSample.ry + suspY * _pSample.uy;
    const bikeZ = _pSample.z + this.playerLaneX * _pSample.rz + suspY * _pSample.uz;

    _vBasisRight.set(_pSample.rx, _pSample.ry, _pSample.rz);
    _vBasisUp.set(_pSample.ux, _pSample.uy, _pSample.uz);
    _vBasisFwd.set(-_pSample.tx, -_pSample.ty, -_pSample.tz);
    _vRotMat.makeBasis(_vBasisRight, _vBasisUp, _vBasisFwd);
    _vQuatA.setFromRotationMatrix(_vRotMat);

    this.activePlayerRig.root.position.set(bikeX, bikeY, bikeZ);
    this.activePlayerRig.root.quaternion.copy(_vQuatA);

    this.wheelSpin -= (this.playerSpeedMs / (isCar ? 0.36 : 0.32)) * dt;
    this.activePlayerRig.leanGroup.rotation.order = 'YXZ';
    this.activePlayerRig.leanGroup.rotation.set(
      this.playerPitch,
      -this.playerYawOffset,
      this.playerLean
    );
    if (isCar) {
      this.activePlayerRig.steerGroup.rotation.y = 0;
      this.activePlayerRig.steerGroup.rotation.z = -this.steerSmooth * 0.45;
    } else {
      this.activePlayerRig.steerGroup.rotation.z = 0;
      this.activePlayerRig.steerGroup.rotation.y = -this.steerSmooth * 0.22;
      if (this.activePlayerRig.hasGltfRider) {
        this.activePlayerRig.riderTorsoPivot.rotation.x = -this.riderTuck * 0.14;
        this.activePlayerRig.riderTorsoPivot.rotation.z = this.playerLean * 0.16;
      } else {
        const basePosture =
          spec.id === 'sport' || spec.id === 'superbike' ? -0.52 : spec.id === 'cruiser' ? -0.16 : -0.32;
        this.activePlayerRig.riderTorsoPivot.rotation.x = basePosture - this.riderTuck * 0.42;
        this.activePlayerRig.riderTorsoPivot.rotation.z = this.playerLean * 0.28;
      }
    }
    this.activePlayerRig.frontWheel.rotation.x = this.wheelSpin;
    this.activePlayerRig.rearWheel.rotation.x = this.wheelSpin;

    // Brake Rotor Glow
    if (this.activePlayerRig.rotorMat) {
      this.activePlayerRig.rotorMat.emissiveIntensity = THREE.MathUtils.clamp(
        this.brakeTempRatio * 2.6,
        0,
        2.6
      );
    }

    // Headlights, Taillights, Volumetric Cones & Nitro Exhaust
    const highBeamAlpha =
      this.highBeamActiveTimer > 0 ? Math.min(1, this.highBeamActiveTimer * 3.5) : 0;
    const headEmissive = Math.min(2.0, 0.28 + this.currentNightFactor * 1.45 + highBeamAlpha * 1.65);
    const tailEmissive = Math.min(2.0, 0.65 + this.currentNightFactor * 1.15 + (this.isBrakingNow ? 1.1 : 0));
    this.activePlayerRig.headlightMat.emissiveIntensity = headEmissive;
    this.activePlayerRig.taillightMat.emissiveIntensity = tailEmissive;
    if (this.activePlayerRig.extraHeadlightMats) {
      for (const m of this.activePlayerRig.extraHeadlightMats) m.emissiveIntensity = headEmissive;
    }
    if (this.activePlayerRig.extraTaillightMats) {
      for (const m of this.activePlayerRig.extraTaillightMats) m.emissiveIntensity = tailEmissive;
    }

    if (this.activePlayerRig.roadLightSpread) {
      const sMat = this.activePlayerRig.roadLightSpread.material as THREE.MeshBasicMaterial;
      const spreadOp = Math.min(
        0.92,
        this.currentNightFactor * 0.68 +
          highBeamAlpha * 0.45 +
          this.curWetRoad * 0.16 * this.currentNightFactor
      );
      sMat.opacity = spreadOp;
      this.activePlayerRig.roadLightSpread.visible = spreadOp > 0.015;
      const spreadLen = 1.0 + highBeamAlpha * 0.38;
      this.activePlayerRig.roadLightSpread.scale.set(1.0 + highBeamAlpha * 0.14, 1, spreadLen);
      this.activePlayerRig.roadLightSpread.position.z = -17.8 * spreadLen;
    }
    if (this.activePlayerRig.taillightRoadPool) {
      const tMat = this.activePlayerRig.taillightRoadPool.material as THREE.MeshBasicMaterial;
      const tailOp = this.currentNightFactor * 0.36 + (this.isBrakingNow ? 0.24 : 0);
      tMat.opacity = tailOp;
      this.activePlayerRig.taillightRoadPool.visible = tailOp > 0.02;
    }
    if (this.activePlayerRig.headlightSpot) {
      this.activePlayerRig.headlightSpot.intensity =
        this.currentNightFactor * 52 + highBeamAlpha * 92;
      this.activePlayerRig.headlightSpot.target.position.z = -30 - highBeamAlpha * 16;
    }

    if (this.playerVolBeamGroup) {
      const fogDensity = (this.scene.fog as THREE.FogExp2).density;
      const hazeBoost = THREE.MathUtils.clamp(
        this.curRain * 0.55 + this.curDust * 0.42 + fogDensity * 52,
        0,
        1.15
      );
      const beamStrength = THREE.MathUtils.clamp(
        this.currentNightFactor * (0.14 + hazeBoost * 0.16) +
          highBeamAlpha * (0.18 + this.currentNightFactor * 0.12 + hazeBoost * 0.08) +
          this.curRain * 0.05,
        0,
        0.38
      );
      this.playerVolBeamGroup.visible = beamStrength > 0.012;
      if (this.playerVolBeamGroup.visible) {
        this.playerVolBeamBike.visible = !isCar;
        this.playerVolBeamCarL.visible = isCar;
        this.playerVolBeamCarR.visible = isCar;
        this.playerVolBeamGroup.position.copy(this.activePlayerRig.root.position);
        this.playerVolBeamGroup.quaternion.copy(_vQuatA);
        const beamLen = 1.0 + highBeamAlpha * 0.45 + this.curRain * 0.08;
        const beamWidth = 1.0 + highBeamAlpha * 0.14 + this.curRain * 0.08;
        this.playerVolBeamBike.scale.set(beamWidth, beamWidth * 0.82, beamLen);
        this.playerVolBeamCarL.scale.set(beamWidth, beamWidth * 0.78, beamLen);
        this.playerVolBeamCarR.scale.set(beamWidth, beamWidth * 0.78, beamLen);
        this.playerVolBeamBike.position.x = -Math.sin(this.playerLean) * 0.35;
        this.playerVolBeamMat.uniforms.uIntensity.value = beamStrength;
        _colorA.setHex(0xfff1c9);
        _colorB.setHex(0xeef6ff);
        this.playerVolBeamMat.uniforms.uColor.value.copy(_colorA).lerp(_colorB, highBeamAlpha * 0.75);
      }
    }

    if (this.activePlayerRig.exhaustFlame) {
      const fMat = this.activePlayerRig.exhaustFlame.material as THREE.MeshBasicMaterial;
      fMat.opacity = this.isBoosting ? 0.82 : 0;
      this.activePlayerRig.exhaustFlame.scale.z = this.isBoosting
        ? 0.8 + Math.random() * 0.6
        : 0.1;
    }

    // Center Sky Dome & Active Weather Emitters around Player Vehicle
    this.skyDome.position.set(bikeX, 0, bikeZ);
    this.starPoints.position.set(bikeX, 0, bikeZ);
    if (this.rainLines.visible) {
      this.rainLines.position.set(bikeX, bikeY, bikeZ);
      this.rainLines.quaternion.copy(_vQuatA);
    }
    if (this.dustPoints.visible) {
      this.dustPoints.position.set(bikeX, bikeY, bikeZ);
      this.dustPoints.quaternion.copy(_vQuatA);
    }
    if (this.snowPoints.visible) {
      this.snowPoints.position.set(bikeX, bikeY, bikeZ);
      this.snowPoints.quaternion.copy(_vQuatA);
    }
    if (this.leafPoints.visible) {
      this.leafPoints.position.set(bikeX, bikeY, bikeZ);
      this.leafPoints.quaternion.copy(_vQuatA);
    }
    if (this.sakuraPoints.visible) {
      this.sakuraPoints.position.set(bikeX, bikeY, bikeZ);
      this.sakuraPoints.quaternion.copy(_vQuatA);
    }
    if (this.cycloneAirLines.visible) {
      this.cycloneAirLines.position.set(bikeX, bikeY, bikeZ);
      this.cycloneAirLines.quaternion.copy(_vQuatA);
    }

    // 6. Sync Rivals, Horn Waves & World-Space FX Particles
    this.syncRivalsVisuals(dt);
    this.updateHornWaves(dt);
    this.updateFxParticles(dt, this.isBrakingNow, spec);

    // 7. Live 3D Cockpit Cluster & Track-Aligned Speed Lines
    this.dashUpdateAccum += dt;
    if (this.dashUpdateAccum >= 0.04) {
      this.dashUpdateAccum = 0;
      this.textures.updateCockpitDash(
        speedKmh,
        this.currentGear,
        this.currentRpmRatio,
        this.highBeamActiveTimer > 0,
        this.currentNightFactor > 0.25,
        spec.topSpeedKmh
      );
    }

    this.speedLinesGroup.visible = speedKmh > 105 || this.isBoosting || this.isDrafting;
    if (this.speedLinesGroup.visible) {
      this.speedLinesGroup.position.set(bikeX, bikeY, bikeZ);
      this.speedLinesGroup.quaternion.copy(_vQuatA);
      const children = this.speedLinesGroup.children;
      for (let i = 0; i < children.length; i++) {
        const c = children[i];
        c.position.z += Math.max(18, this.playerSpeedMs * 1.45) * dt;
        if (c.position.z > 2) c.position.z = -18 - Math.random() * 8;
      }
    }

    // 8. Apex Look-Ahead + Helmet-Cam Spring-Damped Chase & Cockpit Camera
    const tNow = performance.now();
    const speedRatio = Math.min(1.25, speedKmh / 160);
    const engineVib =
      speedKmh > 35
        ? (Math.sin(tNow * 0.082) * 0.0045 + Math.cos(tNow * 0.147) * 0.0022) *
          Math.pow(speedRatio, 1.25)
        : 0;
    const roadVib =
      engineVib + (this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake * 0.35 : 0);
    const shakeX =
      (speedKmh > 65 ? Math.sin(tNow * 0.061) * 0.0022 * speedRatio : 0) +
      (this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake * 0.35 : 0);

    // Blend look-ahead target toward the upcoming corner's inner apex (idealLineX)
    const apexTargetX = THREE.MathUtils.lerp(this.playerLaneX * 0.72, _pLookSample.idealLineX, 0.52);
    const lookH = this.cameraMode === 'cockpit' ? (isCar ? 1.12 : 0.96) : isCar ? 0.95 : 0.85;
    _vCamLook.set(
      _pLookSample.x + apexTargetX * _pLookSample.rx + lookH * _pLookSample.ux,
      _pLookSample.y + apexTargetX * _pLookSample.ry + lookH * _pLookSample.uy,
      _pLookSample.z + apexTargetX * _pLookSample.rz + lookH * _pLookSample.uz
    );

    if (this.launchCamBlend > 0) {
      this.launchCamBlend = Math.max(0, this.launchCamBlend - dt / 1.15);
    }
    const launchEase = this.launchCamBlend > 0 ? THREE.MathUtils.smoothstep(this.launchCamBlend, 0, 1) : 0;

    if (this.cameraMode === 'cockpit') {
      this.activePlayerRig.riderGroup.visible = launchEase > 0.32;

      const targetFov = (isCar ? 66 : 69) + (speedKmh / 215) * 14 + (this.isBoosting ? 7 : 0);
      const nextFov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.fov = THREE.MathUtils.lerp(nextFov, 52, launchEase);
      this.camera.updateProjectionMatrix();

      const latCam = (isCar ? 0 : -Math.sin(this.playerLean) * 0.22) + this.camLatLag * 0.28 + shakeX;
      const fwdOffset = isCar ? 0.72 : -0.09;
      const eyeUp =
        (isCar ? (spec.id === 'suv_4x4' ? 1.54 : 1.28) : 1.31 - this.riderTuck * 0.06) +
        roadVib +
        this.camPitchSpring * 0.45;
      _vCamPos.set(
        bikeX + latCam * _pSample.rx + fwdOffset * _pSample.tx + eyeUp * _pSample.ux,
        bikeY + latCam * _pSample.ry + fwdOffset * _pSample.ty + eyeUp * _pSample.uy,
        bikeZ + latCam * _pSample.rz + fwdOffset * _pSample.tz + eyeUp * _pSample.uz
      );

      if (launchEase > 0.001) {
        this.camera.position.lerpVectors(_vCamPos, this.launchStartPos, launchEase);
        _launchCamBlendLook.lerpVectors(_vCamLook, this.launchStartTarget, launchEase);
        this.camera.lookAt(_launchCamBlendLook);
        this.camera.rotateZ((this.playerLean * (isCar ? 0.25 : 0.44) + this.camRollSpring) * (1 - launchEase));
      } else {
        this.camera.position.copy(_vCamPos);
        this.camera.lookAt(_vCamLook);
        this.camera.rotateZ(this.playerLean * (isCar ? 0.25 : 0.44) + this.camRollSpring);
      }
      this.camWorldX = this.camera.position.x;
      this.camWorldY = this.camera.position.y;
      this.camWorldZ = this.camera.position.z;
    } else {
      this.activePlayerRig.riderGroup.visible = true;

      const targetFov = (isCar ? 62 : 63) + (speedKmh / 210) * 14 + (this.isBoosting ? 7.5 : 0);
      const nextFov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.fov = THREE.MathUtils.lerp(nextFov, 52, launchEase);
      this.camera.updateProjectionMatrix();

      const latCam =
        -Math.sin(this.playerLean) * 0.16 + this.camLatLag + shakeX;
      const chaseBack = (isCar ? -6.8 : -4.45) - Math.max(0, this.camPitchSpring * 4.5);
      const chaseHeight = (isCar ? 3.35 : 2.55) + roadVib - this.camPitchSpring * 1.4;
      _vCamPos.set(
        bikeX + latCam * _pSample.rx + chaseBack * _pSample.tx + chaseHeight * _pSample.ux,
        bikeY + latCam * _pSample.ry + chaseBack * _pSample.ty + chaseHeight * _pSample.uy,
        bikeZ + latCam * _pSample.rz + chaseBack * _pSample.tz + chaseHeight * _pSample.uz
      );
      const chaseRoll = this.playerLean * (isCar ? 0.12 : 0.25) + this.camRollSpring * 0.45;

      if (launchEase > 0.001) {
        this.camera.position.lerpVectors(_vCamPos, this.launchStartPos, launchEase);
        _launchCamBlendLook.lerpVectors(_vCamLook, this.launchStartTarget, launchEase);
        this.camera.lookAt(_launchCamBlendLook);
        this.camera.rotateZ(chaseRoll * (1 - launchEase));
        this.camWorldX = this.camera.position.x;
        this.camWorldY = this.camera.position.y;
        this.camWorldZ = this.camera.position.z;
      } else {
        this.camWorldX = THREE.MathUtils.damp(this.camWorldX, _vCamPos.x, 14, dt);
        this.camWorldY = THREE.MathUtils.damp(this.camWorldY, _vCamPos.y, 14, dt);
        this.camWorldZ = THREE.MathUtils.damp(this.camWorldZ, _vCamPos.z, 14, dt);
        this.camera.position.set(this.camWorldX, this.camWorldY, this.camWorldZ);
        this.camera.lookAt(_vCamLook);
        this.camera.rotateZ(chaseRoll);
      }
    }

    // Invulnerability blink
    if (this.collisionGrace > 0) {
      this.activePlayerRig.leanGroup.visible = Math.floor(this.collisionGrace * 14) % 2 === 0;
    } else {
      this.activePlayerRig.leanGroup.visible = true;
    }

    // 9. Audio RPM + Granular Load + Tire Scrub/Squeal + Overrun Pops + Crowd/Curb Bed
    this.audio.updateEngine(
      this.playerSpeedMs > 0.2 || (this.countdownTimer > 0 && this.throttleLoadSmooth > 0.15),
      this.selectedBike,
      this.currentRpmRatio,
      this.isBoosting,
      this.isDrafting,
      this.currentGear,
      this.playerSpeedMs / normalTopMs,
      this.throttleLoadSmooth,
      this.tireSlipRatio,
      this.tireTempC
    );
    this.audio.updateCrowdAndCurb(
      true,
      this.crowdEnergy,
      this.isOnCurbNow,
      Math.min(1, this.playerSpeedMs / normalTopMs)
    );

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.085) {
      this.hudEmitAccum = 0;
      this.emitHudSnapshot();
    }
  }

  private stepGarage(dt: number): void {
    const spec = BIKE_SPECS[this.selectedBike];
    const isCar = spec.category === 'car';
    if (!this.showroomDragActive) {
      if (this.showroomOpen) {
        this.garageOrbitAngle += dt * 0.28;
      } else {
        const swayTarget = 0.48 + Math.sin(performance.now() * 0.00042) * 0.24;
        this.garageOrbitAngle = THREE.MathUtils.damp(this.garageOrbitAngle, swayTarget, 2.4, dt);
      }
    }
    const camR = this.showroomOpen ? (isCar ? 5.1 : 3.75) : isCar ? 5.3 : 3.85;
    const camH = this.showroomOpen ? (isCar ? 2.02 : 1.65) : isCar ? 1.86 : 1.56;
    const focusX = this.showroomOpen ? 0 : -2.2;
    this.camera.fov = this.showroomOpen ? 48 : 52;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(
      focusX + Math.sin(this.garageOrbitAngle) * camR,
      camH,
      Math.cos(this.garageOrbitAngle) * camR
    );
    this.camera.lookAt(
      this.showroomOpen ? 0 : -1.5,
      isCar ? 0.88 : 0.66,
      this.showroomOpen ? 0 : -4.2
    );
    this.activePlayerRig.riderGroup.visible = true;
    this.activePlayerRig.root.position.set(focusX, this.showroomOpen ? 0.32 : 0.02, 0);
    this.activePlayerRig.root.rotation.set(0, 0, 0);
    this.activePlayerRig.leanGroup.rotation.set(0, 0, 0);
    this.activePlayerRig.steerGroup.rotation.set(0, 0, 0);
    if (this.activePlayerRig.rotorMat) this.activePlayerRig.rotorMat.emissiveIntensity = 0;
    if (this.activePlayerRig.roadLightSpread) {
      this.activePlayerRig.roadLightSpread.visible = false;
    }
    if (this.activePlayerRig.taillightRoadPool) {
      this.activePlayerRig.taillightRoadPool.visible = false;
    }
    if (this.playerVolBeamGroup) {
      this.playerVolBeamGroup.visible = false;
    }

    this.showroomBayGroup.visible = this.showroomOpen;
    this.showroomSpot.intensity = this.showroomOpen ? 72 : 0;

    // Reset atmospheric meshes around origin for grid/showroom view
    this.skyDome.position.set(0, 0, 0);
    this.starPoints.position.set(0, 0, 0);
    this.rainLines.position.set(0, 0, 0);
    this.rainLines.quaternion.identity();
    this.dustPoints.position.set(0, 0, 0);
    this.dustPoints.quaternion.identity();
    this.snowPoints.position.set(0, 0, 0);
    this.snowPoints.quaternion.identity();
    this.leafPoints.position.set(0, 0, 0);
    this.leafPoints.quaternion.identity();
    this.sakuraPoints.position.set(0, 0, 0);
    this.sakuraPoints.quaternion.identity();
    this.cycloneAirLines.position.set(0, 0, 0);
    this.cycloneAirLines.quaternion.identity();

    this.updateSeasonAndWeather(dt);
    this.applyDayNightCycle(this.timeHours24);
    if (this.fxMistPoints) {
      this.fxMistPoints.visible = false;
      this.fxSparkPoints.visible = false;
    }
    if (this.circuitGroup) {
      this.circuitGroup.visible = !this.showroomOpen;
    }
    this.setHighwaySceneryVisible(false);
  }

  private populateAhead(horizonMeters: number): void {
    const band3Target = this.playerDistance + horizonMeters;
    const band1Target = this.playerDistance + Math.min(BAND1_MAX_AHEAD, horizonMeters);
    const trafficTarget = this.playerDistance + Math.min(300, horizonMeters);
    const isGarageHub = this.phase === 'garage';

    const band1Side = (side: -1 | 1, hw: number, absOff: number): number =>
      side * THREE.MathUtils.clamp(absOff, Math.max(8.0, hw + 0.75), 18.0);
    const band2Side = (side: -1 | 1, absOff: number): number =>
      side * THREE.MathUtils.clamp(absOff, 25.0, 90.0);
    const band3Side = (side: -1 | 1, absOff: number): number =>
      side * THREE.MathUtils.clamp(absOff, 120.0, 450.0);

    const spawnSpanOnce = (
      span: BiomeSpan,
      milestoneId: string,
      targetDist: number,
      kind: PropKind,
      sideOffset: number,
      rotY: number,
      scale = 1
    ) => {
      const key = `${span.start}:${milestoneId}`;
      if (!this.spawnedSpanMilestones.has(key) && targetDist >= span.start && targetDist <= span.end) {
        this.spawnedSpanMilestones.add(key);
        this.spawnProp(kind, targetDist, sideOffset, rotY, scale);
      }
    };

    if (
      this.gameMode === 'stage' &&
      !this.finishArchSpawned &&
      this.targetDistanceMeters > 0 &&
      band3Target >= this.targetDistanceMeters
    ) {
      this.spawnProp('finish_arch', this.targetDistanceMeters, 0, 0);
      this.finishArchSpawned = true;
    }

    // 0. Band 3 Far/Horizon Layer (X: 120-450) & Long-Zone Landmarks/Gantries (spawned up to 860m ahead)
    while (this.nextHorizonPropDist < band3Target) {
      const hd = this.nextHorizonPropDist;
      const span = this.getBiomeSpanAt(hd);
      const biome = span.biome;
      const arch = span.archetype;
      const info = this.getZoneInfoAt(hd);
      const hw = info.halfWidth;
      const inTransition = hd > span.coreEnd;
      const curStateSpec = INDIA_STATE_MAP[span.stateId];

      // 500-unit transition boundary corridor signboard
      if (inTransition) {
        const nextSpec = INDIA_STATE_MAP[span.nextStateId];
        spawnSpanOnce(
          span,
          `trans_sign_${span.coreEnd}`,
          span.coreEnd + 160,
          'direction_sign',
          band1Side(-1, hw, Math.max(9.5, hw + 1.6)),
          0
        );
        if (nextSpec && span.archetype !== this.getZoneArchetype(span.nextBiome)) {
          spawnSpanOnce(
            span,
            `trans_gantry_${span.coreEnd}`,
            span.coreEnd + 320,
            'gantry',
            0,
            0
          );
        }
      }

      if (arch === 'airport_city') {
        // Strict Airport / City Outskirts rules: Flat horizon, city skylines & airport complexes ONLY (NO mountains, NO forests)
        if (biome === 'airport_corridor') {
          const apAnchors = [span.start + 1020, span.start + 3100];
          for (let aIdx = 0; aIdx < apAnchors.length; aIdx++) {
            const apStart = apAnchors[aIdx];
            if (apStart + 450 >= span.coreEnd) continue;
            // Highway gantry signs strictly 500m ahead of the terminal complex
            if (hd >= apStart - 560 && hd <= apStart + 520) {
              spawnSpanOnce(span, `ap_gantry_${aIdx}`, apStart - 500, 'airport_gantry', 0, 0);
              spawnSpanOnce(
                span,
                `ap_dir_${aIdx}`,
                apStart - 500,
                'direction_sign',
                band1Side(-1, hw, 10.5),
                0
              );
              spawnSpanOnce(
                span,
                `ap_term_${aIdx}`,
                apStart + 180,
                'airport_terminal',
                band3Side(-1, 155),
                0,
                3.0
              );
              spawnSpanOnce(
                span,
                `ap_tower_${aIdx}`,
                apStart + 310,
                'airport_tower',
                band3Side(-1, 205),
                0,
                2.85
              );
              spawnSpanOnce(
                span,
                `ap_hangar_${aIdx}`,
                apStart + 110,
                'airport_hangar',
                band2Side(1, 56),
                0,
                1.25
              );
            }
          }
        }

        // Distant Band 3 city skylines on outskirts (X: 210-390)
        if (!inTransition && Math.floor(hd / 60) % 4 === 0) {
          const skySide: -1 | 1 = Math.floor(hd / 240) % 2 === 0 ? -1 : 1;
          const xDist = 220 + hash2D(hd, 19) * 150;
          this.spawnProp('city_skyline', hd, band3Side(skySide, xDist), 0, 2.7 + hash2D(hd, 23) * 0.7);
        }

        if (curStateSpec && biome !== 'airport_corridor' && !inTransition) {
          const mProp = curStateSpec.majorProp;
          const isBridge = mProp === 'howrah_bridge';
          if (mProp !== 'prayer_flags' && mProp !== 'kerala_houseboat' && mProp !== 'shikara_boat') {
            spawnSpanOnce(
              span,
              `city_major_${curStateSpec.id}`,
              span.start + 950,
              mProp,
              isBridge ? 0 : band3Side(1, 155),
              isBridge ? 0 : -Math.PI / 2,
              isBridge ? 1.0 : 3.2
            );
          }
        }
      } else if (arch === 'heritage_plains') {
        // Heritage / Temple Zone (e.g. Konark): flat coastal plains, 500m approach signboards, parking bay, and monument at X: 120-250 scaled large (15-20s visibility)
        const monAnchors = [span.start + 1050, span.start + 2950];
        const heritageProp: PropKind =
          biome === 'temple_town'
            ? 'konark_wheel'
            : biome === 'agra_taj'
              ? 'taj_mahal'
              : biome === 'amritsar_golden'
                ? 'golden_temple'
                : biome === 'jaipur_pink'
                  ? 'hawa_mahal'
                  : biome === 'gujarat_kutch'
                    ? 'statue_of_unity'
                    : curStateSpec &&
                        (curStateSpec.majorProp === 'konark_wheel' ||
                          curStateSpec.majorProp === 'temple' ||
                          curStateSpec.majorProp === 'taj_mahal' ||
                          curStateSpec.majorProp === 'hawa_mahal' ||
                          curStateSpec.majorProp === 'golden_temple' ||
                          curStateSpec.majorProp === 'statue_of_unity')
                      ? curStateSpec.majorProp
                      : 'konark_wheel';

        for (let mIdx = 0; mIdx < monAnchors.length; mIdx++) {
          const monDist = monAnchors[mIdx];
          if (monDist + 240 >= span.coreEnd) continue;
          if (hd >= monDist - 580 && hd <= monDist + 220) {
            // Approach gantries & heritage signboards 500m & 240m ahead in Band 1
            spawnSpanOnce(span, `her_gantry_${mIdx}`, monDist - 500, 'gantry', 0, 0);
            spawnSpanOnce(
              span,
              `her_sign_far_${mIdx}`,
              monDist - 500,
              'heritage_sign',
              band1Side(1, hw, 10.5),
              0
            );
            spawnSpanOnce(
              span,
              `her_sign_near_${mIdx}`,
              monDist - 240,
              'heritage_sign',
              band1Side(1, hw, 10.5),
              0
            );
            // Tourist parking bay pulled off-shoulder before monument plaza
            spawnSpanOnce(
              span,
              `her_park_${mIdx}`,
              monDist - 110,
              'parking_bay',
              hw + 8.6,
              0
            );
            // Major monument far from road (X: 145-225 inside Band 3 120-250) & scaled 4.0-4.6x
            spawnSpanOnce(
              span,
              `her_monument_${mIdx}`,
              monDist,
              heritageProp,
              band3Side(1, 172),
              -Math.PI / 2,
              heritageProp === 'konark_wheel' ? 4.4 : 4.0
            );
            // Companion heritage temple complex on the same scenic compound
            spawnSpanOnce(
              span,
              `her_shrine_${mIdx}`,
              monDist + 85,
              'temple',
              band3Side(1, 142),
              -Math.PI / 2,
              3.5
            );
          }
        }
      } else if (arch === 'hills_ghat') {
        // Hills / Ghat rules: mountain peaks in Band 3 (X: 165-360), NO airports or city buildings
        if (
          !inTransition &&
          (biome === 'snow_peaks' || biome === 'himalayas' || biome === 'mountain_ghats' || biome === 'ladakh_pangong') &&
          Math.floor(hd / 60) % 3 === 0
        ) {
          const peakSide: -1 | 1 =
            biome === 'mountain_ghats' ? -1 : Math.floor(hd / 180) % 2 === 0 ? -1 : 1;
          const peakX = 168 + hash2D(hd, 31) * 185;
          this.spawnProp(
            'himalaya_peak',
            hd,
            band3Side(peakSide, peakX),
            hash2D(hd, 37) * 3,
            3.4 + hash2D(hd, 41) * 1.3
          );
        }
        if (
          !inTransition &&
          (biome === 'snow_peaks' || biome === 'himalayas' || biome === 'ladakh_pangong') &&
          Math.floor(hd / 60) % 6 === 0
        ) {
          this.spawnProp('prayer_flags', hd, 0, 0);
        }
      } else {
        // Coastal plains: distant Band 3 lighthouses & horizon coastal cliffs (zero city skylines or airports)
        if (!inTransition && (biome === 'coastal_port' || biome === 'sea_beach')) {
          spawnSpanOnce(
            span,
            'coast_lighthouse',
            span.start + 1200,
            'lighthouse',
            band3Side(1, 138),
            0,
            2.7
          );
        }
      }

      this.nextHorizonPropDist += 60;
    }

    // 1. Band 1 Roadside Poles (X: 8-18) along SH & District roads
    while (this.nextPoleDist < band1Target) {
      const info = this.getZoneInfoAt(this.nextPoleDist);
      const poleBiome = this.getBiomeAt(this.nextPoleDist);
      const hasLeftCliff = poleBiome === 'mountain_ghats' || poleBiome === 'tea_hills';
      if ((info.zoneId === 'state_highway' || info.zoneId === 'district_road') && !hasLeftCliff) {
        this.spawnProp(
          'electric_pole',
          this.nextPoleDist,
          band1Side(-1, info.halfWidth, Math.max(8.5, info.halfWidth + 2.4)),
          0
        );
      }
      this.nextPoleDist += 28;
    }

    // 2. Band 1 (X: 8-18) & Band 2 (X: 25-90) Zone-Compatible Roadside & Midground Props
    while (this.nextPropDist < band1Target) {
      const d = this.nextPropDist;
      const info = this.getZoneInfoAt(d);
      const { span, activeBiome: biome, transitionT } = this.getTransitionInfoAt(d);
      const arch = span.archetype;
      const halfW = info.halfWidth;
      const inTransition = transitionT > 0.02;
      // Thin dense midground props smoothly across the 500m transition strip
      const keepPropDensity = !inTransition || Math.random() > transitionT * 0.65;

      const hasLeftGhatWall =
        arch === 'hills_ghat' && (biome === 'mountain_ghats' || biome === 'tea_hills');
      const rightIsWater =
        biome === 'river_fountains' ||
        biome === 'sea_beach' ||
        biome === 'coastal_port' ||
        biome === 'mumbai_gateway' ||
        biome === 'kolkata_howrah' ||
        biome === 'ladakh_pangong' ||
        biome === 'kerala_backwaters';
      const leftHasRailway = biome === 'railway_corridor';

      // Band 1: Road edge barriers, railway embankments, river rails & milestones
      if (hasLeftGhatWall) {
        this.spawnProp('ghat_retaining_wall', d, -(halfW + 1.85), 0);
        if (biome === 'mountain_ghats') {
          this.spawnProp('guardrail', d, band1Side(1, halfW, Math.max(8.0, halfW + 0.75)), 0);
        }
      }

      if (leftHasRailway) {
        this.spawnProp('railway_track', d, band2Side(-1, Math.max(25.0, halfW + 14.5)), 0);
      }
      if (biome === 'river_fountains') {
        this.spawnProp('river_rail', d, band1Side(1, halfW, Math.max(8.0, halfW + 0.85)), 0);
      }

      if (info.isAccidentSignSpot) {
        this.spawnProp(
          'accident_sign',
          d,
          hasLeftGhatWall ? band1Side(1, halfW, 9.5) : band1Side(-1, halfW, 9.5),
          0
        );
      }

      // Connected Indian feeder/village roads (Band 1 shoulder aprons; never on cliffs or railways)
      if (
        info.zoneId === 'district_road' &&
        info.isChowkSpot &&
        d - this.lastConnectedRoadDist > 42 &&
        arch !== 'airport_city'
      ) {
        this.lastConnectedRoadDist = d;
        if (!hasLeftGhatWall && !leftHasRailway) {
          this.spawnProp('connected_road_left', d, -halfW, 0);
        }
        if (!rightIsWater && biome !== 'mountain_ghats') {
          this.spawnProp('connected_road_right', d, halfW, 0);
        }
        this.spawnProp(
          'direction_sign',
          d - 18,
          hasLeftGhatWall ? band1Side(1, halfW, 9.5) : band1Side(-1, halfW, 9.5),
          0
        );
      } else if (
        (info.zoneId === 'national_highway' || info.zoneId === 'state_highway') &&
        Math.floor(d) % 180 < 12 &&
        !hasLeftGhatWall &&
        !leftHasRailway &&
        biome !== 'airport_corridor'
      ) {
        this.spawnProp('connected_road_left', d, -halfW, 0);
        this.spawnProp('direction_sign', d - 16, band1Side(-1, halfW, 9.8), 0);
      }

      // Band 1 Indian warning & speed signs (strictly X: 8-18)
      const signX = hasLeftGhatWall ? band1Side(1, halfW, 9.4) : band1Side(-1, halfW, 9.4);
      if (Math.floor(d + 48) % 120 < 12) {
        this.spawnProp('speed_limit_sign', d, signX, 0);
      } else if (Math.abs(this.getRoadSlopeTangent(d)) > 0.13 && Math.floor(d) % 72 < 12) {
        this.spawnProp('curve_sign', d, signX, 0);
      } else if (
        (biome === 'desert' || biome === 'snow_peaks' || biome === 'river_fountains') &&
        Math.floor(d + 24) % 96 < 12
      ) {
        this.spawnProp('slippery_sign', d, signX, 0);
      }

      // Band 1 National / State / District streetlamps, guardrails, km_stones & gantries
      if (info.zoneId === 'national_highway') {
        if (!hasLeftGhatWall) {
          this.spawnProp('guardrail', d, band1Side(-1, halfW, Math.max(8.2, halfW + 0.8)), 0);
          this.spawnProp('guardrail', d, band1Side(1, halfW, Math.max(8.2, halfW + 0.8)), 0);
        } else if (biome === 'tea_hills') {
          this.spawnProp('guardrail', d, band1Side(1, halfW, Math.max(8.2, halfW + 0.8)), 0);
        }
        if (Math.floor(d) % 168 < 12) {
          this.spawnProp('gantry', d, 0, 0);
        } else if (Math.floor(d) % 84 < 12 && !hasLeftGhatWall) {
          this.spawnProp('km_stone', d, band1Side(-1, halfW, 9.6), 0);
        }
        if (Math.floor(d) % 36 < 12 && !hasLeftGhatWall) {
          this.spawnProp('streetlamp', d, band1Side(-1, halfW, 9.1), 0);
        }
      } else if (info.zoneId === 'state_highway') {
        const shSlope = Math.abs(this.getRoadSlopeTangent(d));
        const shPitch = Math.abs(this.getRoadPitchTangent(d));
        if (!hasLeftGhatWall && (shSlope > 0.14 || shPitch > 0.045 || Math.floor(d) % 36 < 12)) {
          this.spawnProp('guardrail', d, band1Side(-1, halfW, 8.2), 0);
          if (shSlope > 0.18 || shPitch > 0.05) {
            this.spawnProp('guardrail', d, band1Side(1, halfW, 8.2), 0);
          }
        }
      } else if (info.zoneId === 'district_road' && info.isChowkSpot && !hasLeftGhatWall) {
        this.spawnProp('streetlamp', d - 6, band1Side(-1, halfW, 8.5), 0);
      } else if (info.zoneId === 'marketplace' && Math.floor(d) % 24 < 12 && !hasLeftGhatWall) {
        this.spawnProp('streetlamp', d + 2, band1Side(-1, halfW, 8.2), 0);
      }

      // Band 2 (X: 25-90): Strict Zone-Compatible Midground (trees, fields, boundary walls, petrol pumps, small shops, runway/port zones)
      const pickBiomeTree = (): PropKind => {
        if (biome === 'jungle') return Math.random() > 0.4 ? 'bamboo' : 'tree';
        if (biome === 'forest') {
          const r = Math.random();
          return r > 0.72 ? 'autumn_tree' : r > 0.45 ? 'sakura_tree' : 'tree';
        }
        if (biome === 'himalayas') return Math.random() > 0.35 ? 'pine_tree' : 'autumn_tree';
        if (biome === 'mountain_ghats') return Math.random() > 0.3 ? 'tree' : 'pine_tree';
        if (biome === 'snow_peaks' || biome === 'ladakh_pangong') {
          return Math.random() > 0.2 ? 'snow_pine' : 'pine_tree';
        }
        if (biome === 'desert' || biome === 'gujarat_kutch' || biome === 'jaipur_pink') return 'cactus';
        if (biome === 'sea_beach' || biome === 'coastal_port' || biome === 'kerala_backwaters') {
          return 'palm';
        }
        if (biome === 'tea_hills') return Math.random() > 0.6 ? 'pine_tree' : 'sakura_tree';
        if (biome === 'temple_town') return 'palm';
        if (biome === 'river_fountains') return Math.random() > 0.45 ? 'palm' : 'tree';
        return Math.random() > 0.45 ? 'tree' : 'palm';
      };

      const pickBiomeLow = (): PropKind => {
        if (biome === 'jungle' || biome === 'forest') return 'jungle_fern';
        if (biome === 'desert') return Math.random() > 0.4 ? 'cactus' : 'river_rock';
        if (biome === 'snow_peaks' || biome === 'river_fountains' || biome === 'mountain_ghats') {
          return 'river_rock';
        }
        return 'bush';
      };

      if (keepPropDensity) {
        if (arch === 'airport_city') {
          // Strict Airport / City Outskirts Band 2 rules: ZERO dense forest trees, use boundary walls, runway strips/lights, urban buildings & petrol pumps
          if (biome === 'airport_corridor') {
            this.spawnProp('boundary_wall', d, band2Side(-1, 26), 0);
            this.spawnProp('airport_runway_strip', d, band2Side(1, 34), 0);
            if (Math.floor(d) % 24 < 12) {
              this.spawnProp('runway_lights', d, band2Side(1, 56), 0);
            }
            if (Math.floor(d + 132) % 360 < 12) {
              this.spawnProp('fuel_station', d, band2Side(-1, 33), Math.PI / 2);
            }
          } else {
            // Urban metropolis/capital outskirts: boundary walls, metro towers, billboards & petrol pumps in Band 2 (X: 25-90)
            if (Math.floor(d) % 24 < 12) {
              this.spawnProp('boundary_wall', d, band2Side(-1, 25.5), 0);
            }
            if (Math.floor(d) % 48 < 12 && !rightIsWater) {
              this.spawnProp('metro_tower', d, band2Side(1, 34 + Math.random() * 16), 0);
              this.spawnProp('billboard', d, band2Side(1, 26), 0);
            } else if (!rightIsWater && Math.floor(d) % 24 < 12) {
              this.spawnProp('metro_tower', d, band2Side(1, 38 + Math.random() * 20), 0);
            }
            if (Math.floor(d + 12) % 36 < 12) {
              this.spawnProp('metro_tower', d, band2Side(-1, 42 + Math.random() * 18), 0);
            }
            if (Math.floor(d + 132) % 280 < 12 && !rightIsWater) {
              this.spawnProp('fuel_station', d, band2Side(-1, 30), Math.PI / 2);
            }
          }
        } else {
          // Non-urban/airport zones: Band 2 (X: 25-90) greenery, farmlands, boundary walls, petrol pumps, small shops
          const treeL = pickBiomeTree();
          const treeR = pickBiomeTree();
          const skipLeftTrees =
            hasLeftGhatWall || biome === 'coastal_port' || biome === 'desert';
          if (!skipLeftTrees && Math.floor(d) % 24 < 12) {
            this.spawnProp(
              treeL,
              d,
              band2Side(-1, 27 + Math.random() * 34),
              Math.random() * 6
            );
          } else if (arch === 'hills_ghat' && !hasLeftGhatWall && Math.floor(d) % 24 < 12) {
            this.spawnProp(pickBiomeLow(), d + 2, band1Side(-1, halfW, 12.0), Math.random() * 6);
          }

          // Right Band 2 vegetation / coastal / farming plots
          if (biome === 'farmlands' || biome === 'amritsar_golden') {
            const cropL: PropKind = Math.floor(d / 48) % 2 === 0 ? 'rice_paddy' : 'wheat_field';
            const cropR: PropKind = cropL === 'rice_paddy' ? 'wheat_field' : 'rice_paddy';
            this.spawnProp(cropL, d, band2Side(-1, 34), 0);
            this.spawnProp(cropR, d, band2Side(1, 34), 0);
          } else if (biome === 'tea_hills') {
            this.spawnProp('tea_terrace', d, band2Side(1, 32), 0);
          } else if (biome === 'desert' && Math.floor(d) % 48 < 12) {
            this.spawnProp('sand_dune', d + 4, band2Side(-1, 38 + Math.random() * 24), Math.random() * 1.4);
            this.spawnProp('sand_dune', d + 8, band2Side(1, 38 + Math.random() * 24), Math.random() * 1.4);
          } else if (biome === 'coastal_port') {
            this.spawnProp('port_quay_strip', d, band2Side(1, 30), 0);
            if (Math.floor(d) % 72 < 12) {
              this.spawnProp('port_containers', d, band2Side(-1, 34), 0);
            }
          } else if (biome === 'sea_beach') {
            if (Math.random() < 0.25) {
              this.spawnProp('beach_shack', d, band2Side(-1, 27), Math.PI / 2);
            }
            if (Math.floor(d) % 24 < 12) {
              this.spawnProp('palm', d + 4, band2Side(-1, 26 + Math.random() * 12), Math.random() * 6);
            }
          } else if (biome === 'river_fountains') {
            if (Math.floor(d) % 72 < 12) {
              this.spawnProp('fountain', d, band2Side(-1, 26), 0);
            }
            if (Math.floor(d) % 24 < 12) {
              this.spawnProp('palm', d + 4, band2Side(-1, 32 + Math.random() * 16), Math.random() * 6);
            }
          } else if (biome === 'kerala_backwaters') {
            if (Math.floor(d) % 240 < 12) {
              this.spawnProp('kerala_houseboat', d, band2Side(1, 32), 0);
            }
            this.spawnProp('palm', d + 2, band2Side(-1, 28 + Math.random() * 18), Math.random() * 6);
          } else if (biome === 'temple_town') {
            // Flat coastal plains with scattered coconut palms & compound boundary walls in Band 2
            if (Math.floor(d) % 24 < 12) {
              this.spawnProp('palm', d + 4, band2Side(-1, 30 + Math.random() * 26), Math.random() * 6);
              this.spawnProp('palm', d + 6, band2Side(1, 46 + Math.random() * 28), Math.random() * 6);
            }
            if (Math.floor(d) % 48 < 12) {
              this.spawnProp('boundary_wall', d, band2Side(1, 28), 0);
            }
          } else if (!rightIsWater && Math.floor(d) % 24 < 12) {
            this.spawnProp(
              treeR,
              d + 4,
              band2Side(1, 28 + Math.random() * 34),
              Math.random() * 6
            );
          }

          // Petrol pumps, dhabas & small village/market shops strictly in Band 2 (X: 25-90)
          if (
            Math.floor(d + 132) % 264 < 12 &&
            !rightIsWater &&
            !hasLeftGhatWall &&
            !leftHasRailway
          ) {
            this.spawnProp('fuel_station', d, band2Side(-1, 28), Math.PI / 2);
          } else if (
            info.zoneId === 'marketplace' &&
            !hasLeftGhatWall &&
            !leftHasRailway &&
            arch !== 'hills_ghat'
          ) {
            const shopL: PropKind = Math.random() > 0.5 ? 'market_shop_a' : 'market_shop_b';
            this.spawnProp(shopL, d, band2Side(-1, 26), Math.PI / 2);
            if (!rightIsWater) {
              const shopR: PropKind = Math.random() > 0.5 ? 'market_shop_b' : 'market_shop_a';
              this.spawnProp(shopR, d, band2Side(1, 26), -Math.PI / 2);
            }
          } else if (
            info.zoneId === 'district_road' &&
            info.isChowkSpot &&
            !hasLeftGhatWall &&
            !leftHasRailway
          ) {
            this.spawnProp('tea_stall', d + 7, band2Side(-1, 26), Math.PI / 2);
            if (!rightIsWater && biome !== 'mountain_ghats' && biome !== 'tea_hills') {
              this.spawnProp('village_house', d - 8, band2Side(1, 30), -Math.PI / 2);
            }
          } else if (
            Math.random() < 0.14 &&
            !rightIsWater &&
            !hasLeftGhatWall &&
            !leftHasRailway
          ) {
            this.spawnProp(
              Math.random() > 0.5 ? 'dhaba' : 'village_house',
              d,
              band2Side(-1, 27.5),
              Math.PI / 2
            );
          }
        }
      }

      this.nextPropDist += info.zoneId === 'marketplace' ? 11 : 12;
    }

    // 3. Spaced-out Indian Traffic (skip during Launch Hub preview so 360 camera stays 100% unobstructed)
    while (!isGarageHub && this.nextTrafficDist < trafficTarget) {
      const info = this.getZoneInfoAt(this.nextTrafficDist);
      const zoneDef = ZONE_DEFINITIONS[info.zoneId];

      if (info.zoneId === 'district_road' && info.isChowkSpot && this.nextTrafficDist - this.lastChowkDist > 90) {
        this.lastChowkDist = this.nextTrafficDist;
        this.spawnTrafficEntity('scooter', this.nextTrafficDist, -(info.halfWidth + 2.2), {
          isChowkEmerger: true,
          emergedSide: -1,
          baseSpeedMs: 11.5,
        });
      }

      const roll = Math.random();
      if (info.zoneId === 'national_highway') {
        if (roll < 0.08) {
          this.spawnTrafficEntity('truck', this.nextTrafficDist, -(info.halfWidth - 1.5), {
            isParked: true,
            baseSpeedMs: 0,
          });
        } else if (roll < 0.13) {
          this.spawnTrafficEntity('scooter', this.nextTrafficDist, -(info.halfWidth - 0.85), {
            isWrongSide: true,
            baseSpeedMs: 11.5,
          });
        } else if (roll < 0.34) {
          const kind: TrafficKind = roll < 0.21 ? 'truck' : roll < 0.27 ? 'bus' : 'car';
          const rightChoices = [2.6, 5.8];
          const lx = rightChoices[Math.floor(Math.random() * rightChoices.length)];
          this.spawnTrafficEntity(kind, this.nextTrafficDist, lx, {
            isOncoming: true,
            baseSpeedMs: 18 + Math.random() * 8,
          });
        } else {
          const kind: TrafficKind =
            roll < 0.5 ? 'truck' : roll < 0.62 ? 'bus' : roll < 0.85 ? 'car' : 'auto';
          const lx =
            kind === 'truck' || kind === 'bus'
              ? Math.random() > 0.45
                ? -6.9
                : -4.4
              : Math.random() > 0.5
              ? -4.3
              : -2.0;
          const spd =
            kind === 'truck' || kind === 'bus' ? 16 + Math.random() * 5 : 22 + Math.random() * 9;
          this.spawnTrafficEntity(kind, this.nextTrafficDist, lx, { baseSpeedMs: spd });
        }
      } else if (info.zoneId === 'state_highway') {
        if (roll < 0.32) {
          const kind: TrafficKind =
            roll < 0.1 ? 'bus' : roll < 0.19 ? 'truck' : roll < 0.27 ? 'car' : 'auto';
          this.spawnTrafficEntity(kind, this.nextTrafficDist, 2.3 + Math.random() * 1.8, {
            isOncoming: true,
            baseSpeedMs: 17 + Math.random() * 7,
          });
        } else if (roll < 0.38) {
          this.spawnTrafficEntity('scooter', this.nextTrafficDist, -(info.halfWidth - 0.9), {
            isWrongSide: true,
            baseSpeedMs: 11.5 + Math.random() * 3,
          });
        } else {
          const kind: TrafficKind =
            roll < 0.52 ? 'truck' : roll < 0.64 ? 'bus' : roll < 0.86 ? 'car' : 'auto';
          this.spawnTrafficEntity(kind, this.nextTrafficDist, -(1.6 + Math.random() * 2.4), {
            baseSpeedMs: 15 + Math.random() * 7,
          });
        }
      } else if (info.zoneId === 'district_road') {
        if (roll < 0.2) {
          this.spawnTrafficEntity('tractor', this.nextTrafficDist, -(1.7 + Math.random() * 1.4), {
            baseSpeedMs: 10 + Math.random() * 3,
          });
        } else if (roll < 0.38) {
          this.spawnTrafficEntity(Math.random() > 0.7 ? 'bus' : 'car', this.nextTrafficDist, 2.1 + Math.random() * 1.2, {
            isOncoming: true,
            baseSpeedMs: 14 + Math.random() * 5,
          });
        } else {
          const kind: TrafficKind = roll < 0.68 ? 'auto' : 'scooter';
          this.spawnTrafficEntity(kind, this.nextTrafficDist, -(1.3 + Math.random() * 1.9), {
            baseSpeedMs: 12.5 + Math.random() * 5.5,
          });
        }
      } else {
        if (roll < 0.12) {
          const side = Math.random() > 0.5 ? -1 : 1;
          this.spawnTrafficEntity('auto', this.nextTrafficDist, side * (info.halfWidth - 0.9), {
            isParked: true,
            baseSpeedMs: 0,
          });
        } else {
          const kind: TrafficKind = roll < 0.65 ? 'scooter' : 'auto';
          const lx = (Math.random() - 0.5) * (info.halfWidth * 1.25);
          this.spawnTrafficEntity(kind, this.nextTrafficDist, lx, {
            baseSpeedMs: 9.5 + Math.random() * 5,
          });
        }
      }

      const spacing = THREE.MathUtils.lerp(60, 40, zoneDef.trafficDensity) + Math.random() * 24;
      this.nextTrafficDist += spacing;
    }

    // 3b. Dedicated bustling oncoming stream on the opposite carriageway of National Highway
    while (!isGarageHub && this.nextOncomingDist < trafficTarget) {
      const info = this.getZoneInfoAt(this.nextOncomingDist);
      if (info.zoneId === 'national_highway') {
        const r = Math.random();
        const kind: TrafficKind =
          r < 0.3 ? 'truck' : r < 0.48 ? 'bus' : r < 0.84 ? 'car' : 'auto';
        const laneChoices = [2.4, 5.7];
        const lx = laneChoices[Math.floor(Math.random() * laneChoices.length)] + (Math.random() - 0.5) * 0.45;
        const speedMs = kind === 'truck' || kind === 'bus' ? 18 + Math.random() * 6 : 22 + Math.random() * 8;
        this.spawnTrafficEntity(kind, this.nextOncomingDist, lx, {
          isOncoming: true,
          baseSpeedMs: speedMs,
        });
        // Occasionally fill the second opposite lane simultaneously for authentic NH-48 density
        if (Math.random() < 0.38) {
          const otherLane = lx < 4.0 ? 5.75 : 2.35;
          const otherKind: TrafficKind = Math.random() < 0.55 ? 'car' : Math.random() < 0.78 ? 'truck' : 'bus';
          this.spawnTrafficEntity(otherKind, this.nextOncomingDist + 10 + Math.random() * 6, otherLane, {
            isOncoming: true,
            baseSpeedMs: 19 + Math.random() * 8,
          });
        }
        this.nextOncomingDist += 20 + Math.random() * 14;
      } else {
        this.nextOncomingDist += 32;
      }
    }

    // 4. Roadside cattle in District Road (skip in Launch Hub)
    while (!isGarageHub && this.nextCattleDist < trafficTarget) {
      const info = this.getZoneInfoAt(this.nextCattleDist);
      const cBiome = this.getBiomeAt(this.nextCattleDist);
      if (info.zoneId === 'district_road' && !info.isChowkSpot && cBiome !== 'mountain_ghats') {
        const side: -1 | 1 = Math.random() > 0.5 ? -1 : 1;
        const variant = Math.random() > 0.45 ? 'white' : 'brown';
        const rig = buildCattleModel(this.textures, variant);
        const startX = side * (info.halfWidth - 0.65);
        rig.root.rotation.y = side === -1 ? -Math.PI / 2 : Math.PI / 2;
        this.scene.add(rig.root);
        this.cattle.push({
          rig,
          distance: this.nextCattleDist,
          laneX: startX,
          targetLaneX: startX,
          side,
          startled: false,
        });
      }
      this.nextCattleDist += 110 + Math.random() * 90;
    }
  }

  private spawnProp(
    kind: PropKind,
    distance: number,
    sideOffset: number,
    rotY: number,
    scale = 1
  ): void {
    const pool = this.propPool.get(kind);
    let rig: PropRig;
    if (pool && pool.length > 0) {
      rig = pool.pop()!;
      rig.root.visible = true;
    } else {
      rig = buildRoadsideProp(kind, this.textures);
      rig.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = false;
        }
      });
      this.scene.add(rig.root);
    }
    rig.root.scale.setScalar(scale);
    this.props.push({ kind, rig, distance, sideOffset, rotY, scale });
  }

  private hasOpenCorridorAt(
    distance: number,
    extra?: { laneX: number; halfWidth: number; isOncoming: boolean; ignoreId?: number }
  ): boolean {
    const zone = this.getZoneInfoAt(distance);
    const playerSpec = this.getEffectiveBikeSpec(this.selectedBike);
    const rideMin = -zone.halfWidth + 0.52;
    const rideMax = zone.hasMedian ? -0.78 : zone.halfWidth - 0.52;
    const requiredGap = playerSpec.halfWidth * 2 + (zone.zoneId === 'marketplace' ? 0.85 : 1.05);
    const playerClearance = Math.max(0.45, playerSpec.halfWidth + 0.22);
    const blocked: Array<[number, number]> = [];

    for (const t of this.traffic) {
      if (extra?.ignoreId !== undefined && t.id === extra.ignoreId) continue;
      if (zone.hasMedian && t.isOncoming) continue;
      if (Math.abs(t.distance - distance) < t.rig.halfLength + 10.5) {
        const pad = t.rig.halfWidth + playerClearance;
        blocked.push([t.laneX - pad, t.laneX + pad]);
        if (Math.abs(t.pendingLaneX - t.laneX) > 0.25) {
          blocked.push([t.pendingLaneX - pad, t.pendingLaneX + pad]);
        }
      }
    }

    if (extra && !(zone.hasMedian && extra.isOncoming)) {
      const pad = extra.halfWidth + playerClearance;
      blocked.push([extra.laneX - pad, extra.laneX + pad]);
    }

    if (blocked.length === 0) return true;
    blocked.sort((a, b) => a[0] - b[0]);

    let cursor = rideMin;
    for (const [bStart, bEnd] of blocked) {
      if (bStart - cursor >= requiredGap) return true;
      cursor = Math.max(cursor, bEnd);
    }
    return rideMax - cursor >= requiredGap;
  }

  private queueTrafficLaneShift(
    t: TrafficEntity,
    rawTargetX: number,
    leadSec: number,
    immediate = false
  ): void {
    const zone = this.getZoneInfoAt(t.distance);
    const edgeMargin = t.rig.halfWidth + 0.42;
    let minLeft = -zone.halfWidth + edgeMargin;
    let maxRight = zone.halfWidth - edgeMargin;
    if (zone.hasMedian || zone.hasOncoming) {
      const splitEdge = t.rig.halfWidth + 0.52;
      if (t.isOncoming) {
        minLeft = Math.max(minLeft, splitEdge);
      } else {
        maxRight = Math.min(maxRight, -splitEdge);
      }
    }
    const clampedX = THREE.MathUtils.clamp(rawTargetX, minLeft, maxRight);
    const delta = clampedX - t.laneX;
    if (Math.abs(delta) < 0.14) return;

    const dir = (delta > 0 ? 1 : -1) as -1 | 1;
    const sameActiveShift =
      t.indicatorIntent === dir &&
      Math.abs(t.pendingLaneX - clampedX) < 0.35 &&
      (t.indicatorLeadTimer > 0 || Math.abs(t.targetLaneX - clampedX) < 0.35);

    if (sameActiveShift && !immediate) return;

    // Do not start a voluntary lane change if it would wall off the entire road
    if (
      !immediate &&
      leadSec >= 0.5 &&
      !this.hasOpenCorridorAt(t.distance, {
        laneX: clampedX,
        halfWidth: t.rig.halfWidth,
        isOncoming: t.isOncoming,
        ignoreId: t.id,
      })
    ) {
      return;
    }

    t.pendingLaneX = clampedX;
    t.indicatorIntent = dir;
    if (immediate) {
      t.indicatorLeadTimer = 0;
      t.targetLaneX = clampedX;
    } else {
      t.indicatorLeadTimer = leadSec;
      t.targetLaneX = t.laneX;
    }
  }

  private spawnTrafficEntity(
    kind: TrafficKind,
    distance: number,
    laneX: number,
    opts: {
      baseSpeedMs: number;
      isOncoming?: boolean;
      isWrongSide?: boolean;
      isParked?: boolean;
      isChowkEmerger?: boolean;
      emergedSide?: -1 | 1;
    }
  ): void {
    const approxHalfW =
      kind === 'truck'
        ? 1.28
        : kind === 'bus'
        ? 1.24
        : kind === 'tractor'
        ? 1.05
        : kind === 'car'
        ? 0.94
        : kind === 'auto'
        ? 0.72
        : 0.45;
    const approxHalfL =
      kind === 'bus'
        ? 4.4
        : kind === 'truck'
        ? 3.8
        : kind === 'tractor'
        ? 2.6
        : kind === 'car'
        ? 2.08
        : kind === 'auto'
        ? 1.35
        : 1.05;

    // Prevent road gatherings/clusters and ensure wrong-side riders only spawn in a completely open shoulder
    const spawnZone = this.getZoneInfoAt(distance);
    const neighborWindow = opts.isOncoming && spawnZone.zoneId === 'national_highway' ? 18 : 30;
    const sameSideNeighbors = this.traffic.filter(
      (o) =>
        Boolean(o.isOncoming) === Boolean(opts.isOncoming) &&
        Math.abs(o.distance - distance) < neighborWindow
    ).length;
    const clusterCap =
      opts.isOncoming && spawnZone.zoneId === 'national_highway'
        ? 4
        : spawnZone.zoneId === 'marketplace' || spawnZone.zoneId === 'district_road'
        ? 1
        : 2;
    if (!opts.isChowkEmerger && sameSideNeighbors >= clusterCap) return;

    if (opts.isWrongSide) {
      const aheadBusy = this.traffic.some(
        (o) =>
          !o.isOncoming &&
          Math.abs(o.distance - distance) < 58 &&
          o.laneX < -spawnZone.halfWidth + 4.4
      );
      if (aheadBusy) return;
    }

    // Prevent spawning inside another active traffic vehicle OR sealing the entire road width
    let spawnDist = distance;
    let validSpot = false;
    for (let attempt = 0; attempt < 3; attempt++) {
      const overlaps = this.traffic.some(
        (existing) =>
          Math.abs(existing.distance - spawnDist) < existing.rig.halfLength + approxHalfL + 8.5 &&
          Math.abs(existing.laneX - laneX) < existing.rig.halfWidth + approxHalfW + 1.0
      );
      const corridorOpen =
        Boolean(opts.isChowkEmerger) ||
        this.hasOpenCorridorAt(spawnDist, {
          laneX,
          halfWidth: approxHalfW,
          isOncoming: Boolean(opts.isOncoming),
        });
      if (!overlaps && corridorOpen) {
        validSpot = true;
        break;
      }
      spawnDist += 16;
    }
    if (!validSpot) return;

    const palette = [0xe2e8f0, 0x0284c7, 0xdc2626, 0x16a34a, 0xf59e0b, 0x475569];
    const color = palette[Math.floor(Math.random() * palette.length)];
    const rig = buildTrafficVehicle(kind, this.textures, color);
    this.scene.add(rig.root);
    this.traffic.push({
      id: this.nextTrafficId++,
      kind,
      rig,
      distance: spawnDist,
      laneX,
      targetLaneX: laneX,
      pendingLaneX: laneX,
      lateralVel: 0,
      indicatorIntent: 0,
      indicatorLeadTimer: 0,
      smoothYawOffset: 0,
      laneChangeCooldown: 1.0 + Math.random() * 1.4,
      speedMs: opts.baseSpeedMs,
      baseSpeedMs: opts.baseSpeedMs,
      isOncoming: Boolean(opts.isOncoming),
      isWrongSide: Boolean(opts.isWrongSide),
      isParked: Boolean(opts.isParked),
      isChowkEmerger: Boolean(opts.isChowkEmerger),
      chowkState: opts.isChowkEmerger ? 'waiting' : 'merged',
      hesitateTimer: 0,
      emergedSide: opts.emergedSide ?? -1,
      yieldedByHorn: false,
      yieldedByFlash: false,
      flashBackTimer: 0,
      overtaken: false,
      nearMissed: false,
    });
  }

  private updateRoadSegments(): void {
    const baseSegIndex = Math.floor((this.playerDistance - ROAD_LOOKBACK) / SEGMENT_LENGTH);
    const playerCurveX = this.getRoadCenterX(this.playerDistance);
    const playerY = this.getRoadHeightY(this.playerDistance);
    const anchorDist = Math.floor(this.playerDistance / 1000) * 1000;

    this.roadGroup.position.set(-playerCurveX, -playerY, this.playerDistance - anchorDist);
    this.waterScrollUniform.value.set(playerCurveX, this.playerDistance);

    const leftCols0 = new Float64Array(5);
    const leftCols1 = new Float64Array(5);
    const rightCols0 = new Float64Array(5);
    const rightCols1 = new Float64Array(5);
    const writeTerrainNormal = (
      nAttr: THREE.BufferAttribute,
      idx: number,
      d: number,
      off: number,
      hw: number,
      rx: number,
      rz: number,
      yBaseWorld: number
    ): void => {
      const eps = 1.0;
      const yD = this.getRoadHeightY(d + eps) + this.getTerrainSurfaceY(d + eps, off, hw);
      const yO = this.getRoadHeightY(d) + this.getTerrainSurfaceY(d, off + eps, hw);
      const hyD = (yD - yBaseWorld) / eps;
      const hyO = (yO - yBaseWorld) / eps;
      const nx = -hyO * rx - rz * hyD;
      const ny = 1.0;
      const nz = rx * hyD - hyO * rz;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nAttr.setXYZ(idx, nx * inv, ny * inv, nz * inv);
    };

    const isGaragePhase = this.phase === 'garage';

    for (let i = 0; i < SEGMENT_COUNT; i++) {
      const segIdx = baseSegIndex + i;
      const slotIdx = ((segIdx % SEGMENT_COUNT) + SEGMENT_COUNT) % SEGMENT_COUNT;
      const slot = this.segments[slotIdx];
      const d0 = segIdx * SEGMENT_LENGTH;
      const d1 = d0 + SEGMENT_LENGTH;
      const dMid = d0 + SEGMENT_LENGTH * 0.5;
      const hideHubMedian = isGaragePhase && dMid > -14 && dMid < 14;

      if (slot.cachedSegIdx === segIdx && slot.cachedAnchorDist === anchorDist) {
        if (slot.cachedGarageHide !== hideHubMedian) {
          slot.cachedGarageHide = hideHubMedian;
          slot.medianMesh.visible = slot.cachedHasMedian && !hideHubMedian;
        }
        continue;
      }

      slot.cachedSegIdx = segIdx;
      slot.cachedAnchorDist = anchorDist;
      slot.cachedGarageHide = hideHubMedian;

      const info0 = this.getZoneInfoAt(d0);
      const infoMid = this.getZoneInfoAt(dMid);
      const info1 = this.getZoneInfoAt(d1);
      const biomeMid = this.getBiomeAt(dMid);
      slot.cachedHasMedian = infoMid.hasMedian;

      const c0x = this.getRoadCenterX(d0);
      const c0y = this.getRoadHeightY(d0);
      const c0z = -(d0 - anchorDist);
      const ang0 = Math.atan(this.getRoadSlopeTangent(d0));
      const rx0 = Math.cos(ang0);
      const rz0 = Math.sin(ang0);
      const bank0 = this.getRoadBankAngle(d0);

      const c1x = this.getRoadCenterX(d1);
      const c1y = this.getRoadHeightY(d1);
      const c1z = -(d1 - anchorDist);
      const ang1 = Math.atan(this.getRoadSlopeTangent(d1));
      const rx1 = Math.cos(ang1);
      const rz1 = Math.sin(ang1);
      const bank1 = this.getRoadBankAngle(d1);
      const bankMid = this.getRoadBankAngle(dMid);

      // 1. Stitched Road Asphalt Strip (with subtle visual banking in sweeping curves)
      const aspPos = slot.asphaltMesh.geometry.attributes.position as THREE.BufferAttribute;
      const hw0 = info0.halfWidth;
      const hw1 = info1.halfWidth;
      const bOff0 = hw0 * Math.sin(bank0);
      const bOff1 = hw1 * Math.sin(bank1);
      aspPos.setXYZ(0, c0x - hw0 * rx0, c0y - bOff0, c0z - hw0 * rz0);
      aspPos.setXYZ(1, c0x + hw0 * rx0, c0y + bOff0, c0z + hw0 * rz0);
      aspPos.setXYZ(2, c1x - hw1 * rx1, c1y - bOff1, c1z - hw1 * rz1);
      aspPos.setXYZ(3, c1x + hw1 * rx1, c1y + bOff1, c1z + hw1 * rz1);
      aspPos.needsUpdate = true;

      const aspUv = slot.asphaltMesh.geometry.attributes.uv as THREE.BufferAttribute;
      const v0 = d0 * 0.16;
      const v1 = d1 * 0.16;
      aspUv.setXY(0, 0, v0);
      aspUv.setXY(1, 1, v0);
      aspUv.setXY(2, 0, v1);
      aspUv.setXY(3, 1, v1);
      aspUv.needsUpdate = true;
      slot.asphaltMesh.material = this.roadMaterials[infoMid.zoneId];

      // 2. Stitched Left & Right Terrain Shelves extending across Band 1, Band 2 & Band 3 (up to 480m)
      const tMat = this.terrainMaterials[biomeMid];
      slot.leftTerrain.material = tMat;
      slot.rightTerrain.material = tMat;

      leftCols0[0] = -(hw0 + 480);
      leftCols0[1] = -(hw0 + 125);
      leftCols0[2] = -(hw0 + 38);
      leftCols0[3] = -(hw0 + 10);
      leftCols0[4] = -hw0 + 0.15;
      leftCols1[0] = -(hw1 + 480);
      leftCols1[1] = -(hw1 + 125);
      leftCols1[2] = -(hw1 + 38);
      leftCols1[3] = -(hw1 + 10);
      leftCols1[4] = -hw1 + 0.15;

      const ltPos = slot.leftTerrain.geometry.attributes.position as THREE.BufferAttribute;
      const ltNorm = slot.leftTerrain.geometry.attributes.normal as THREE.BufferAttribute;
      for (let c = 0; c < 5; c++) {
        const off0 = leftCols0[c];
        const y0 = c0y + (c === 4 ? -bOff0 - 0.04 : this.getTerrainSurfaceY(d0, off0, hw0));
        ltPos.setXYZ(c, c0x + off0 * rx0, y0, c0z + off0 * rz0);
        writeTerrainNormal(ltNorm, c, d0, off0, hw0, rx0, rz0, y0);

        const off1 = leftCols1[c];
        const y1 = c1y + (c === 4 ? -bOff1 - 0.04 : this.getTerrainSurfaceY(d1, off1, hw1));
        ltPos.setXYZ(5 + c, c1x + off1 * rx1, y1, c1z + off1 * rz1);
        writeTerrainNormal(ltNorm, 5 + c, d1, off1, hw1, rx1, rz1, y1);
      }
      ltPos.needsUpdate = true;
      ltNorm.needsUpdate = true;

      rightCols0[0] = hw0 - 0.15;
      rightCols0[1] = hw0 + 10;
      rightCols0[2] = hw0 + 38;
      rightCols0[3] = hw0 + 125;
      rightCols0[4] = hw0 + 480;
      rightCols1[0] = hw1 - 0.15;
      rightCols1[1] = hw1 + 10;
      rightCols1[2] = hw1 + 38;
      rightCols1[3] = hw1 + 125;
      rightCols1[4] = hw1 + 480;

      const rtPos = slot.rightTerrain.geometry.attributes.position as THREE.BufferAttribute;
      const rtNorm = slot.rightTerrain.geometry.attributes.normal as THREE.BufferAttribute;
      for (let c = 0; c < 5; c++) {
        const off0 = rightCols0[c];
        const y0 = c0y + (c === 0 ? bOff0 - 0.04 : this.getTerrainSurfaceY(d0, off0, hw0));
        rtPos.setXYZ(c, c0x + off0 * rx0, y0, c0z + off0 * rz0);
        writeTerrainNormal(rtNorm, c, d0, off0, hw0, rx0, rz0, y0);

        const off1 = rightCols1[c];
        const y1 = c1y + (c === 0 ? bOff1 - 0.04 : this.getTerrainSurfaceY(d1, off1, hw1));
        rtPos.setXYZ(5 + c, c1x + off1 * rx1, y1, c1z + off1 * rz1);
        writeTerrainNormal(rtNorm, 5 + c, d1, off1, hw1, rx1, rz1, y1);
      }
      rtPos.needsUpdate = true;
      rtNorm.needsUpdate = true;

      // 3. Stitched Parallel River or Sea Beach / Coastal Port / Iconic Waterfront Surface (10 shore-biased columns)
      const hasWaterSide =
        biomeMid === 'river_fountains' ||
        biomeMid === 'sea_beach' ||
        biomeMid === 'coastal_port' ||
        biomeMid === 'mumbai_gateway' ||
        biomeMid === 'kolkata_howrah' ||
        biomeMid === 'ladakh_pangong' ||
        biomeMid === 'kerala_backwaters';
      if (hasWaterSide) {
        slot.waterMesh.visible = true;
        slot.waterMesh.material =
          biomeMid === 'river_fountains' || biomeMid === 'kolkata_howrah' || biomeMid === 'kerala_backwaters'
            ? this.riverWaterMat
            : this.oceanWaterMat;
        const wInner0 = hw0 + (biomeMid === 'river_fountains' || biomeMid === 'kerala_backwaters' ? 6.5 : 9.0);
        const wOuter0 = hw0 + (biomeMid === 'river_fountains' || biomeMid === 'kerala_backwaters' ? 38.0 : 120.0);
        const wInner1 = hw1 + (biomeMid === 'river_fountains' || biomeMid === 'kerala_backwaters' ? 6.5 : 9.0);
        const wOuter1 = hw1 + (biomeMid === 'river_fountains' || biomeMid === 'kerala_backwaters' ? 38.0 : 120.0);
        const wPos = slot.waterMesh.geometry.attributes.position as THREE.BufferAttribute;
        for (let c = 0; c < WATER_COLS; c++) {
          const t = WATER_COL_T[c];
          const o0 = wInner0 + (wOuter0 - wInner0) * t;
          const o1 = wInner1 + (wOuter1 - wInner1) * t;
          wPos.setXYZ(c, c0x + o0 * rx0, c0y - 0.14, c0z + o0 * rz0);
          wPos.setXYZ(WATER_COLS + c, c1x + o1 * rx1, c1y - 0.14, c1z + o1 * rz1);
        }
        wPos.needsUpdate = true;
      } else {
        slot.waterMesh.visible = false;
      }

      // 4. Center Road Features (Median Barrier, District Chowk Apron, Speed Breaker)
      const slope = this.getRoadSlopeTangent(dMid);
      const pitch = this.getRoadPitchTangent(dMid);
      const segStretch = Math.hypot(slope, pitch, 1) * 1.04;
      slot.group.position.set(
        this.getRoadCenterX(dMid),
        this.getRoadHeightY(dMid),
        -(dMid - anchorDist)
      );
      slot.group.rotation.y = -Math.atan(slope);
      slot.group.rotation.x = Math.atan(pitch);
      slot.group.rotation.z = bankMid;

      slot.medianMesh.visible = infoMid.hasMedian && !hideHubMedian;
      slot.medianMesh.scale.z = segStretch;
      slot.chowkCrossMesh.visible = infoMid.isChowkSpot;
      slot.speedBreakerMesh.visible = infoMid.isBreakerSpot;
      slot.speedBreakerMesh.scale.x = infoMid.halfWidth * 1.92;
    }
  }

  private updateHills(): void {
    const playerCurveX = this.getRoadCenterX(this.playerDistance);
    const playerY = this.getRoadHeightY(this.playerDistance);

    for (let idx = 0; idx < this.hills.length; idx++) {
      const h = this.hills[idx];
      if (h.distance < this.playerDistance - 120) {
        h.distance += 952;
      }
      const { span, activeBiome: biome, nextBiome, transitionT } = this.getTransitionInfoAt(h.distance);
      const stateSpec = this.getStateAt(h.distance);
      const curFlat = span.archetype === 'airport_city' || this.isFlatZoneBiome(biome);
      const nextArch = this.getZoneArchetype(nextBiome);
      const nextFlat = nextArch === 'airport_city' || this.isFlatZoneBiome(nextBiome);

      // Keep open ocean coastlines unobstructed on the water side
      if (stateSpec.hasWaterSide && stateSpec.waterKind === 'ocean' && h.sideOffset > 0) {
        h.mesh.visible = false;
        continue;
      }
      // Strictly forbid mountains in flat Airport / City Outskirts & Coastal Heritage Plains (except smooth emergence in 500m transitions)
      let transBlend = 1.0;
      if (curFlat && (nextFlat || transitionT <= 0.05)) {
        h.mesh.visible = false;
        continue;
      } else if (curFlat && !nextFlat) {
        transBlend = transitionT;
      } else if (!curFlat && nextFlat && transitionT > 0.01) {
        transBlend = 1 - transitionT;
      }

      if (!stateSpec.hasMountains && stateSpec.mountainScale < 0.45 && transBlend >= 0.99) {
        h.mesh.visible = false;
        continue;
      }
      h.mesh.visible = true;

      const effectiveBiome = curFlat && !nextFlat && transitionT > 0.45 ? nextBiome : biome;
      const mScale = Math.max(0.75, stateSpec.mountainScale) * transBlend;
      if (
        stateSpec.mountainStyle === 'snow' ||
        effectiveBiome === 'snow_peaks' ||
        effectiveBiome === 'himalayas' ||
        effectiveBiome === 'ladakh_pangong'
      ) {
        if (h.mesh.geometry !== this.hillGeos.snow) h.mesh.geometry = this.hillGeos.snow;
        h.mesh.material = this.snowHillMat;
        h.mesh.scale.set(
          1.75 + (idx % 3) * 0.34,
          mScale * (1.05 + (idx % 4) * 0.22),
          1.85
        );
      } else if (stateSpec.mountainStyle === 'dune' || effectiveBiome === 'desert') {
        if (h.mesh.geometry !== this.hillGeos.dune) h.mesh.geometry = this.hillGeos.dune;
        h.mesh.material = this.desertHillMat;
        h.mesh.scale.set(
          1.65 + (idx % 3) * 0.28,
          mScale * (0.95 + (idx % 3) * 0.2),
          1.78
        );
      } else {
        if (h.mesh.geometry !== this.hillGeos.green) h.mesh.geometry = this.hillGeos.green;
        h.mesh.material = this.hillMat;
        h.mesh.scale.set(
          1.68 + (idx % 3) * 0.32,
          mScale * (0.95 + (idx % 4) * 0.2),
          1.78
        );
      }

      const baseRoadY = Math.min(
        this.getRoadHeightY(h.distance - 22),
        this.getRoadHeightY(h.distance),
        this.getRoadHeightY(h.distance + 22)
      );
      let yFloorOffset = -3.8;
      if (effectiveBiome === 'mountain_ghats') {
        yFloorOffset = h.sideOffset < 0 ? 1.5 : -16.0;
      }
      const x = this.getRoadCenterX(h.distance) - playerCurveX + h.sideOffset;
      const y = baseRoadY - playerY + yFloorOffset;
      const z = -(h.distance - this.playerDistance);
      h.mesh.position.set(x, y, z);
    }
  }

  private createFoliageLayerCache(rows: number, perRow: number, spacing: number): FoliageLayerCache {
    const count = rows * perRow;
    const rowIdx = new Int32Array(rows);
    rowIdx.fill(-999999);
    const cachedSeason = new Int8Array(rows);
    cachedSeason.fill(-1);
    return {
      rows,
      perRow,
      spacing,
      count,
      rowIdx,
      worldX: new Float32Array(count),
      worldY: new Float32Array(count),
      dist: new Float32Array(count),
      mCosS: new Float32Array(count),
      mSinS: new Float32Array(count),
      scaleY: new Float32Array(count),
      colR: new Float32Array(count),
      colG: new Float32Array(count),
      colB: new Float32Array(count),
      visible: new Uint8Array(count),
      cachedSeason,
    };
  }

  private setupInstancedFoliage(): void {
    const makeCrossedStarGeo = (
      width: number,
      height: number,
      yBase: number,
      tilt: number,
      planeCount = 3
    ): THREE.BufferGeometry => {
      const vertsPerPlane = 4;
      const positions = new Float32Array(planeCount * vertsPerPlane * 3);
      const normals = new Float32Array(planeCount * vertsPerPlane * 3);
      const uvs = new Float32Array(planeCount * vertsPerPlane * 2);
      const indices: number[] = [];
      const hw = width * 0.5;
      for (let p = 0; p < planeCount; p++) {
        const ang = (p / planeCount) * Math.PI;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const topShiftX = -sa * tilt;
        const topShiftZ = ca * tilt;
        const vOff = p * vertsPerPlane;
        // Bottom-left, bottom-right, top-left, top-right
        positions.set(
          [
            -hw * ca, yBase, -hw * sa,
            hw * ca, yBase, hw * sa,
            -hw * ca + topShiftX, yBase + height, -hw * sa + topShiftZ,
            hw * ca + topShiftX, yBase + height, hw * sa + topShiftZ,
          ],
          vOff * 3
        );
        // Upward-biased soft foliage normals prevent harsh dark backfaces
        for (let k = 0; k < 4; k++) {
          normals[(vOff + k) * 3] = -sa * 0.25;
          normals[(vOff + k) * 3 + 1] = 0.94;
          normals[(vOff + k) * 3 + 2] = ca * 0.25;
        }
        uvs.set([0, 0, 1, 0, 0, 1, 1, 1], vOff * 2);
        indices.push(vOff, vOff + 1, vOff + 3, vOff, vOff + 3, vOff + 2);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      return geo;
    };

    const applyFoliageWindShader = (
      mat: THREE.MeshStandardMaterial,
      cacheKey: string,
      yStart: number,
      ySpan: number,
      swayAmp: number
    ): void => {
      mat.customProgramCacheKey = () => cacheKey;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uFoliageTime = this.foliageTimeUniform;
        shader.uniforms.uFoliageWind = this.foliageWindUniform;
        shader.uniforms.uFoliageScroll = this.foliageScrollUniform;
        shader.vertexShader =
          `uniform float uFoliageTime;\nuniform float uFoliageWind;\nuniform vec2 uFoliageScroll;\n` +
          shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float fPhase = 0.0;
          #ifdef USE_INSTANCING
            fPhase = (instanceMatrix[3].x + uFoliageScroll.x) * 0.17 + (uFoliageScroll.y - instanceMatrix[3].z) * 0.13;
          #endif
          float fMask = clamp((position.y - ${yStart.toFixed(3)}) / ${ySpan.toFixed(3)}, 0.0, 1.0);
          float fBend = fMask * fMask * uFoliageWind;
          transformed.x += sin(uFoliageTime * 2.15 + fPhase) * ${swayAmp.toFixed(3)} * fBend
            + sin(uFoliageTime * 0.85 + fPhase * 0.4) * ${(swayAmp * 0.45).toFixed(3)} * fBend;
          transformed.z += cos(uFoliageTime * 1.68 + fPhase * 1.25) * ${(swayAmp * 0.62).toFixed(3)} * fBend;`
        );
      };
    };

    const initInstanceColors = (mesh: THREE.InstancedMesh): void => {
      const cols = new Float32Array(mesh.count * 3);
      cols.fill(1);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(cols, 3);
      mesh.frustumCulled = false;
    };

    const isLow = this.graphicsQuality === 'low';
    const isMed = this.graphicsQuality === 'medium';

    // 1. Roadside Botanical Grass Tufts (scaled by quality to lower initial GPU spike)
    this.grassCache = this.createFoliageLayerCache(isLow ? 24 : isMed ? 40 : 64, isLow ? 2 : 3, 2.2);
    const grassGeo = makeCrossedStarGeo(1.18, 0.92, -0.1, 0.06, 3);
    const grassMat = new THREE.MeshStandardMaterial({
      map: this.textures.grassTuftTex,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.88,
      metalness: 0.0,
    });
    applyFoliageWindShader(grassMat, 'inst-foliage-grass-v1', 0.0, 0.85, 0.18);
    this.instancedGrassMesh = new THREE.InstancedMesh(grassGeo, grassMat, this.grassCache.count);
    this.instancedGrassMesh.receiveShadow = false;
    this.instancedGrassMesh.castShadow = false;
    initInstanceColors(this.instancedGrassMesh);
    this.scene.add(this.instancedGrassMesh);

    // 2. Mid-Layer Roadside Leafy Shrubs (scaled by quality)
    this.shrubCache = this.createFoliageLayerCache(isLow ? 12 : isMed ? 20 : 30, isLow ? 2 : isMed ? 2 : 3, 4.8);
    const shrubGeo = makeCrossedStarGeo(2.35, 1.85, -0.16, 0.14, 3);
    const shrubMat = new THREE.MeshStandardMaterial({
      map: this.textures.foliageLeafTex,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.85,
      metalness: 0.0,
    });
    applyFoliageWindShader(shrubMat, 'inst-foliage-shrub-v1', 0.05, 1.65, 0.16);
    this.instancedShrubMesh = new THREE.InstancedMesh(shrubGeo, shrubMat, this.shrubCache.count);
    this.instancedShrubMesh.receiveShadow = false;
    this.instancedShrubMesh.castShadow = false;
    initInstanceColors(this.instancedShrubMesh);
    this.scene.add(this.instancedShrubMesh);

    // 3. Distant Hillside Woodland Groves (scaled by quality)
    this.woodlandCache = this.createFoliageLayerCache(isLow ? 8 : isMed ? 14 : 20, isLow ? 2 : isMed ? 2 : 3, 6.8);
    const wTrunkGeo = new THREE.CylinderGeometry(0.15, 0.34, 4.2, 6);
    wTrunkGeo.translate(0, 1.5, 0); // sink base -0.6m into sloped hillsides
    const wTrunkMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.94,
      metalness: 0.0,
    });
    this.instancedWoodlandTrunks = new THREE.InstancedMesh(
      wTrunkGeo,
      wTrunkMat,
      this.woodlandCache.count
    );
    initInstanceColors(this.instancedWoodlandTrunks);
    this.scene.add(this.instancedWoodlandTrunks);

    const wCrownGeo = makeCrossedStarGeo(4.8, 4.1, 2.45, 0.25, 3);
    const wCrownMat = new THREE.MeshStandardMaterial({
      map: this.textures.foliageLeafTex,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.84,
      metalness: 0.0,
    });
    applyFoliageWindShader(wCrownMat, 'inst-foliage-crown-v1', 2.45, 4.1, 0.26);
    this.instancedWoodlandCrowns = new THREE.InstancedMesh(
      wCrownGeo,
      wCrownMat,
      this.woodlandCache.count
    );
    initInstanceColors(this.instancedWoodlandCrowns);
    this.scene.add(this.instancedWoodlandCrowns);
  }

  private getFoliageBiomeTint(
    biome: BiomeId,
    seasonCode: number,
    seed: number,
    kind: 'grass' | 'shrub' | 'tree'
  ): [number, number, number] {
    // Base biome RGB (linear-friendly values passed directly into MeshStandardMaterial instanceColor)
    let r = 0.52;
    let g = 0.78;
    let b = 0.36;
    if (biome === 'jungle' || biome === 'forest') {
      r = kind === 'tree' ? 0.34 : 0.38;
      g = kind === 'tree' ? 0.68 : 0.74;
      b = 0.28;
    } else if (biome === 'tea_hills') {
      r = 0.36;
      g = 0.76;
      b = 0.3;
    } else if (biome === 'mountain_ghats') {
      r = 0.44;
      g = 0.68;
      b = 0.3;
    } else if (biome === 'farmlands') {
      r = seed > 0.5 ? 0.86 : 0.56;
      g = seed > 0.5 ? 0.76 : 0.8;
      b = 0.26;
    } else if (biome === 'desert') {
      r = 0.78;
      g = 0.69;
      b = 0.42;
    } else if (biome === 'snow_peaks' || biome === 'himalayas' || biome === 'ladakh_pangong') {
      r = 0.62;
      g = 0.74;
      b = 0.66;
    } else if (biome === 'sea_beach' || biome === 'gujarat_kutch') {
      r = biome === 'gujarat_kutch' ? 0.9 : 0.7;
      g = biome === 'gujarat_kutch' ? 0.9 : 0.74;
      b = biome === 'gujarat_kutch' ? 0.88 : 0.4;
    } else if (biome === 'river_fountains' || biome === 'kerala_backwaters') {
      r = 0.4;
      g = 0.8;
      b = 0.36;
    }

    // Subtle seasonal shift: 0=spring, 1=summer, 2=monsoon, 3=winter
    if (seasonCode === 1) {
      r = Math.min(1, r * 1.12);
      g *= 0.94;
      b *= 0.84;
    } else if (seasonCode === 2) {
      r *= 0.86;
      g = Math.min(1, g * 1.08);
      b = Math.min(1, b * 1.04);
    } else if (seasonCode === 3) {
      r = r * 0.92 + 0.08;
      g = g * 0.94 + 0.05;
      b = b * 0.98 + 0.08;
    }

    const jitter = 0.84 + seed * 0.3;
    return [
      Math.min(1, r * jitter),
      Math.min(1, g * jitter),
      Math.min(1, b * jitter),
    ];
  }

  private updateFoliageLayer(
    cache: FoliageLayerCache,
    mesh: THREE.InstancedMesh,
    secondaryMesh: THREE.InstancedMesh | null,
    kind: 'grass' | 'shrub' | 'tree',
    playerCurveX: number,
    playerY: number,
    seasonCode: number
  ): void {
    const baseRow = Math.floor((this.playerDistance - 24) / cache.spacing);
    let colorDirty = false;
    let secondaryColorDirty = false;
    const matArr = mesh.instanceMatrix.array as Float32Array;
    const colArr = (mesh.instanceColor as THREE.InstancedBufferAttribute).array as Float32Array;
    const secMatArr = secondaryMesh
      ? (secondaryMesh.instanceMatrix.array as Float32Array)
      : null;
    const secColArr = secondaryMesh
      ? ((secondaryMesh.instanceColor as THREE.InstancedBufferAttribute).array as Float32Array)
      : null;

    for (let r = 0; r < cache.rows; r++) {
      const worldRow = baseRow + r;
      const slot = ((worldRow % cache.rows) + cache.rows) % cache.rows;

      if (cache.rowIdx[slot] !== worldRow || cache.cachedSeason[slot] !== seasonCode) {
        cache.rowIdx[slot] = worldRow;
        cache.cachedSeason[slot] = seasonCode;
        colorDirty = true;
        if (secondaryMesh) secondaryColorDirty = true;

        const rowBaseDist = worldRow * cache.spacing;
        for (let k = 0; k < cache.perRow; k++) {
          const idx = slot * cache.perRow + k;
          const h1 = hash2D(worldRow * 7 + k * 31, kind === 'grass' ? 11 : kind === 'shrub' ? 43 : 89);
          const h2 = hash2D(worldRow * 13 + k * 17, kind === 'grass' ? 23 : kind === 'shrub' ? 59 : 97);
          const h3 = hash2D(worldRow * 29 + k * 41, kind === 'grass' ? 37 : kind === 'shrub' ? 71 : 109);
          const d = rowBaseDist + (h1 - 0.5) * cache.spacing * 0.88;
          const biome = this.getBiomeAt(d);
          const arch = this.getZoneArchetype(biome);
          const zoneInfo = this.getZoneInfoAt(d);
          const hw = zoneInfo.halfWidth;
          const side = k % 2 === 0 ? -1 : 1;

          // Exclusions: NO dense forests or woodland trees in Airport / City Outskirts, paved ports, desert woodland, or farmland interiors
          let vis = 1;
          if (biome === 'airport_corridor' || biome === 'coastal_port') {
            vis = 0;
          } else if (kind === 'tree' && (arch === 'airport_city' || biome === 'desert' || biome === 'farmlands')) {
            vis = 0;
          } else if (arch === 'airport_city' && (kind === 'shrub' || (kind === 'grass' && h3 < 0.45))) {
            vis = 0;
          } else if (kind === 'grass' && biome === 'desert' && h3 < 0.58) {
            vis = 0;
          } else if (kind === 'shrub' && biome === 'desert' && h3 < 0.68) {
            vis = 0;
          }

          // Strict Depth Bands: Band 1 Grass (X: 8-18), Band 2 Shrubs & Woodland Trees (X: 25-90)
          let offAbs: number;
          if (kind === 'grass') {
            const minGrass = Math.max(8.0, hw + 1.0);
            offAbs = THREE.MathUtils.clamp(minGrass + h2 * (17.5 - minGrass), 8.0, 17.5);
          } else if (kind === 'shrub') {
            offAbs = 25.0 + h2 * 56.0;
          } else {
            offAbs = 27.0 + h2 * 61.0;
          }

          const sideOffset = side * offAbs;
          if (
            side > 0 &&
            (biome === 'river_fountains' ||
              biome === 'sea_beach' ||
              biome === 'kerala_backwaters' ||
              biome === 'ladakh_pangong') &&
            offAbs > hw + 6.5
          ) {
            vis = 0;
          }

          cache.visible[idx] = vis;
          if (!vis) {
            cache.mCosS[idx] = 0;
            cache.mSinS[idx] = 0;
            cache.scaleY[idx] = 0;
            cache.dist[idx] = d;
            continue;
          }

          const ang = Math.atan(this.getRoadSlopeTangent(d));
          const rx = Math.cos(ang);
          const rz = Math.sin(ang);
          const roadX = this.getRoadCenterX(d);
          const roadY = this.getRoadHeightY(d);
          const surfY = this.getTerrainSurfaceY(d, sideOffset, hw);

          cache.worldX[idx] = roadX + sideOffset * rx;
          cache.worldY[idx] = roadY + surfY;
          cache.dist[idx] = d - sideOffset * rz;

          const baseScale =
            kind === 'grass'
              ? 0.78 + h3 * 0.72
              : kind === 'shrub'
                ? 0.75 + h3 * 0.75
                : 0.78 + h3 * 0.95;
          const rotY = h1 * Math.PI * 2;
          cache.mCosS[idx] = Math.cos(rotY) * baseScale;
          cache.mSinS[idx] = Math.sin(rotY) * baseScale;
          cache.scaleY[idx] = baseScale * (0.86 + h2 * 0.34);

          const [cr, cg, cb] = this.getFoliageBiomeTint(biome, seasonCode, h3, kind);
          cache.colR[idx] = cr;
          cache.colG[idx] = cg;
          cache.colB[idx] = cb;

          const cBase = idx * 3;
          colArr[cBase] = cr;
          colArr[cBase + 1] = cg;
          colArr[cBase + 2] = cb;

          if (secColArr) {
            const bt = 0.24 + h2 * 0.1;
            secColArr[cBase] = bt;
            secColArr[cBase + 1] = bt * 0.68;
            secColArr[cBase + 2] = bt * 0.44;
          }
        }
      }
    }

    // Fast flat write into GPU instanceMatrix buffer (zero allocations per frame)
    for (let i = 0; i < cache.count; i++) {
      const m = i * 16;
      if (!cache.visible[i]) {
        matArr[m] = 0;
        matArr[m + 2] = 0;
        matArr[m + 5] = 0;
        matArr[m + 8] = 0;
        matArr[m + 10] = 0;
        matArr[m + 15] = 1;
        if (secMatArr) {
          secMatArr[m] = 0;
          secMatArr[m + 2] = 0;
          secMatArr[m + 5] = 0;
          secMatArr[m + 8] = 0;
          secMatArr[m + 10] = 0;
          secMatArr[m + 15] = 1;
        }
        continue;
      }
      const c = cache.mCosS[i];
      const s = cache.mSinS[i];
      const sy = cache.scaleY[i];
      const tx = cache.worldX[i] - playerCurveX;
      const ty = cache.worldY[i] - playerY;
      const tz = -(cache.dist[i] - this.playerDistance);

      matArr[m] = c;
      matArr[m + 1] = 0;
      matArr[m + 2] = -s;
      matArr[m + 3] = 0;
      matArr[m + 4] = 0;
      matArr[m + 5] = sy;
      matArr[m + 6] = 0;
      matArr[m + 7] = 0;
      matArr[m + 8] = s;
      matArr[m + 9] = 0;
      matArr[m + 10] = c;
      matArr[m + 11] = 0;
      matArr[m + 12] = tx;
      matArr[m + 13] = ty;
      matArr[m + 14] = tz;
      matArr[m + 15] = 1;

      if (secMatArr) {
        secMatArr[m] = c;
        secMatArr[m + 1] = 0;
        secMatArr[m + 2] = -s;
        secMatArr[m + 3] = 0;
        secMatArr[m + 4] = 0;
        secMatArr[m + 5] = sy;
        secMatArr[m + 6] = 0;
        secMatArr[m + 7] = 0;
        secMatArr[m + 8] = s;
        secMatArr[m + 9] = 0;
        secMatArr[m + 10] = c;
        secMatArr[m + 11] = 0;
        secMatArr[m + 12] = tx;
        secMatArr[m + 13] = ty;
        secMatArr[m + 14] = tz;
        secMatArr[m + 15] = 1;
      }
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (colorDirty) (mesh.instanceColor as THREE.InstancedBufferAttribute).needsUpdate = true;
    if (secondaryMesh) {
      secondaryMesh.instanceMatrix.needsUpdate = true;
      if (secondaryColorDirty) {
        (secondaryMesh.instanceColor as THREE.InstancedBufferAttribute).needsUpdate = true;
      }
    }
  }

  private updateInstancedFoliage(): void {
    if (!this.instancedGrassMesh) return;
    this.instancedGrassMesh.visible = true;
    this.instancedShrubMesh.visible = true;
    this.instancedWoodlandTrunks.visible = true;
    this.instancedWoodlandCrowns.visible = true;

    const playerCurveX = this.getRoadCenterX(this.playerDistance);
    const playerY = this.getRoadHeightY(this.playerDistance);
    this.foliageScrollUniform.value.set(playerCurveX, this.playerDistance);
    const seasonCode =
      this.currentSeasonId === 'spring'
        ? 0
        : this.currentSeasonId === 'summer'
          ? 1
          : this.currentSeasonId === 'monsoon'
            ? 2
            : 3;

    this.updateFoliageLayer(
      this.grassCache,
      this.instancedGrassMesh,
      null,
      'grass',
      playerCurveX,
      playerY,
      seasonCode
    );
    this.updateFoliageLayer(
      this.shrubCache,
      this.instancedShrubMesh,
      null,
      'shrub',
      playerCurveX,
      playerY,
      seasonCode
    );
    this.updateFoliageLayer(
      this.woodlandCache,
      this.instancedWoodlandCrowns,
      this.instancedWoodlandTrunks,
      'tree',
      playerCurveX,
      playerY,
      seasonCode
    );
  }

  private updateProps(): void {
    const playerCurveX = this.getRoadCenterX(this.playerDistance);
    const playerY = this.getRoadHeightY(this.playerDistance);
    const nightEmissive = this.currentNightFactor * 1.75;
    const tSec = performance.now() * 0.001;

    for (let i = this.props.length - 1; i >= 0; i--) {
      const p = this.props[i];
      const keepBehind = Math.abs(p.sideOffset) >= 110 ? 140 : ROAD_LOOKBACK + 38;
      if (p.distance < this.playerDistance - keepBehind) {
        p.rig.root.visible = false;
        let pool = this.propPool.get(p.kind);
        if (!pool) {
          pool = [];
          this.propPool.set(p.kind, pool);
        }
        pool.push(p.rig);
        const last = this.props.pop()!;
        if (i < this.props.length) {
          this.props[i] = last;
        }
        continue;
      }

      const info = this.getZoneInfoAt(p.distance);
      const slope = this.getRoadSlopeTangent(p.distance);
      const ang = Math.atan(slope);
      const pitchAng = Math.atan(this.getRoadPitchTangent(p.distance));
      const x = this.getRoadCenterX(p.distance) - playerCurveX + p.sideOffset * Math.cos(ang);

      const keepRoadPlane =
        p.kind === 'guardrail' ||
        p.kind === 'ghat_retaining_wall' ||
        p.kind === 'river_rail' ||
        p.kind === 'railway_track' ||
        p.kind === 'gantry' ||
        p.kind === 'airport_gantry' ||
        p.kind === 'heritage_sign' ||
        p.kind === 'parking_bay' ||
        p.kind === 'finish_arch' ||
        p.kind === 'howrah_bridge' ||
        p.kind === 'prayer_flags' ||
        p.kind === 'kerala_houseboat' ||
        p.kind === 'shikara_boat' ||
        p.kind === 'connected_road_left' ||
        p.kind === 'connected_road_right' ||
        p.kind === 'accident_sign' ||
        p.kind === 'speed_limit_sign' ||
        p.kind === 'curve_sign' ||
        p.kind === 'slippery_sign' ||
        p.kind === 'direction_sign' ||
        p.kind === 'km_stone' ||
        p.kind === 'streetlamp' ||
        p.kind === 'electric_pole' ||
        p.kind === 'boundary_wall' ||
        p.kind === 'runway_lights' ||
        p.kind === 'airport_runway_strip' ||
        p.kind === 'port_quay_strip' ||
        p.kind === 'port_crane';

      const surfOffset = keepRoadPlane ? 0 : this.getTerrainSurfaceY(p.distance, p.sideOffset, info.halfWidth);
      const y = this.getRoadHeightY(p.distance) - playerY + surfOffset;
      const z = -(p.distance - this.playerDistance) + p.sideOffset * Math.sin(ang);

      p.rig.root.position.set(x, y, z);

      const alignToSlope =
        p.kind === 'guardrail' ||
        p.kind === 'ghat_retaining_wall' ||
        p.kind === 'river_rail' ||
        p.kind === 'railway_track' ||
        p.kind === 'connected_road_left' ||
        p.kind === 'connected_road_right' ||
        p.kind === 'tea_terrace' ||
        p.kind === 'rice_paddy' ||
        p.kind === 'wheat_field' ||
        p.kind === 'dhaba' ||
        p.kind === 'fuel_station' ||
        p.kind === 'market_shop_a' ||
        p.kind === 'market_shop_b' ||
        p.kind === 'beach_shack' ||
        p.kind === 'parking_bay' ||
        p.kind === 'boundary_wall' ||
        p.kind === 'runway_lights' ||
        p.kind === 'airport_hangar' ||
        p.kind === 'airport_terminal' ||
        p.kind === 'airport_runway_strip' ||
        p.kind === 'port_containers' ||
        p.kind === 'port_quay_strip' ||
        p.kind === 'port_warehouse' ||
        p.kind === 'metro_pillar' ||
        p.kind === 'gantry' ||
        p.kind === 'airport_gantry' ||
        p.kind === 'finish_arch' ||
        p.kind === 'howrah_bridge' ||
        p.kind === 'prayer_flags';

      if (alignToSlope) {
        _qRoad.setFromEuler(_eRoad.set(pitchAng, -ang, 0, 'YXZ'));
        _qYaw.setFromEuler(_eYaw.set(0, p.rotY, 0, 'YXZ'));
        p.rig.root.quaternion.copy(_qRoad).multiply(_qYaw);
      } else {
        p.rig.root.rotation.order = 'YXZ';
        p.rig.root.rotation.set(0, p.rotY - ang, 0);
      }

      if (p.rig.waterJets && p.rig.waterJets.length > 0) {
        const jets = p.rig.waterJets;
        jets[0].scale.y = 0.85 + Math.sin(tSec * 9.5 + p.distance) * 0.28;
        for (let j = 1; j < jets.length; j++) {
          jets[j].position.y = 1.42 + Math.abs(Math.sin(tSec * 6.5 + j * 1.1)) * 0.48;
        }
      }

      if (p.rig.emissiveMats.length > 0) {
        for (const m of p.rig.emissiveMats) {
          m.emissiveIntensity = 0.08 + nightEmissive;
        }
      }
      if (p.rig.nightPoolMats && p.rig.nightPoolMats.length > 0) {
        const poolOp = this.currentNightFactor * (0.44 + this.curWetRoad * 0.16);
        for (const pm of p.rig.nightPoolMats) {
          pm.opacity = poolOp;
        }
      }
    }
  }

  private findOverlappingBiomeSpan(biomes: BiomeId[], minD: number, maxD: number): BiomeSpan | null {
    this.ensureBiomesThrough(maxD);
    for (const span of this.biomeSpans) {
      if (span.end >= minD && span.start <= maxD && biomes.includes(span.biome)) {
        return span;
      }
    }
    return null;
  }

  private updateTransportLandmarks(dt: number): void {
    const playerCurveX = this.getRoadCenterX(this.playerDistance);
    const playerY = this.getRoadHeightY(this.playerDistance);

    // 1. Express Train gliding smoothly car-by-car along curved/sloped Konkan Railway track spans (zero teleports or off-track runs)
    const railSpan = this.findOverlappingBiomeSpan(
      ['railway_corridor'],
      this.playerDistance - 40,
      this.playerDistance + 240
    );
    if (railSpan) {
      if (this.trainActiveSpanStart !== railSpan.start) {
        this.trainActiveSpanStart = railSpan.start;
        this.trainDistance = Math.min(
          railSpan.end - 45,
          Math.max(railSpan.start + 60, this.playerDistance + 175)
        );
      }
      this.trainDistance += 34 * dt;
      if (
        this.trainDistance < this.playerDistance - 55 &&
        this.playerDistance + 245 < railSpan.end - 25
      ) {
        this.trainDistance = this.playerDistance + 245;
      }

      this.trainModel.root.visible = true;
      this.trainModel.root.position.set(0, 0, 0);
      this.trainModel.root.rotation.set(0, 0, 0);

      let anyCarVisible = false;
      for (let c = 0; c < this.trainModel.cars.length; c++) {
        const car = this.trainModel.cars[c];
        const carDist = this.trainDistance - c * 13.2;
        if (carDist < railSpan.start + 12 || carDist > railSpan.end - 12) {
          car.visible = false;
          continue;
        }
        car.visible = true;
        anyCarVisible = true;
        const zInfo = this.getZoneInfoAt(carDist);
        const tAng = Math.atan(this.getRoadSlopeTangent(carDist));
        const tPitch = Math.atan(this.getRoadPitchTangent(carDist));
        const side = -(zInfo.halfWidth + 9.5);
        car.position.set(
          this.getRoadCenterX(carDist) - playerCurveX + side * Math.cos(tAng),
          this.getRoadHeightY(carDist) - playerY + 0.06,
          -(carDist - this.playerDistance) + side * Math.sin(tAng)
        );
        car.rotation.order = 'YXZ';
        car.rotation.set(tPitch, -tAng, 0);
      }
      this.trainModel.root.visible = anyCarVisible;
      this.trainModel.headlightMat.emissiveIntensity = 1.4 + this.currentNightFactor * 2.5;
    } else {
      this.trainModel.root.visible = false;
      this.trainActiveSpanStart = -99999;
    }

    // 2. Smooth Continuous Commercial Aeroplane flying high above Airport & Metropolis terrain (zero sudden snaps)
    const airSpan = this.findOverlappingBiomeSpan(
      ['airport_corridor', 'metropolis'],
      this.playerDistance - 80,
      this.playerDistance + 240
    );
    if (airSpan) {
      this.planeModel.root.visible = true;
      this.planePhase += dt * 0.24;
      const roadMaxY = Math.max(
        this.getRoadHeightY(this.playerDistance),
        this.getRoadHeightY(this.playerDistance + 120)
      );
      const flightZ = -185 + ((this.planePhase * 92) % 210);
      const bank = Math.sin(this.planePhase * 1.8) * 0.14;
      this.planeModel.root.position.set(
        20 + Math.sin(this.planePhase * 1.1) * 26,
        roadMaxY - playerY + 36 + Math.cos(this.planePhase) * 4,
        flightZ
      );
      this.planeModel.root.rotation.set(0.05, -0.32 + bank * 0.45, bank);
      const strobeBlink = Math.floor(performance.now() * 0.004) % 2 === 0;
      this.planeModel.strobeMat.emissiveIntensity = strobeBlink ? 3.5 : 0.3;
    } else {
      this.planeModel.root.visible = false;
    }

    // 3. Container Cargo Ship sailing offshore strictly within Sea Beach & Coastal Port water bounds
    const seaSpan = this.findOverlappingBiomeSpan(
      ['coastal_port', 'sea_beach'],
      this.playerDistance - 50,
      this.playerDistance + 250
    );
    if (seaSpan) {
      if (this.shipActiveSpanStart !== seaSpan.start) {
        this.shipActiveSpanStart = seaSpan.start;
        this.shipDistance = Math.min(
          seaSpan.end - 35,
          Math.max(seaSpan.start + 35, this.playerDistance + 165)
        );
      }
      this.shipDistance += 9 * dt;
      if (
        this.shipDistance < this.playerDistance - 65 &&
        this.playerDistance + 240 < seaSpan.end - 30
      ) {
        this.shipDistance = this.playerDistance + 240;
      }

      if (this.shipDistance >= seaSpan.start + 25 && this.shipDistance <= seaSpan.end - 25) {
        this.shipModel.root.visible = true;
        const zInfo = this.getZoneInfoAt(this.shipDistance);
        const sAng = Math.atan(this.getRoadSlopeTangent(this.shipDistance));
        const side = zInfo.halfWidth + 46;
        const sx = this.getRoadCenterX(this.shipDistance) - playerCurveX + side * Math.cos(sAng);
        const sy =
          this.getRoadHeightY(this.shipDistance) -
          playerY -
          0.35 +
          Math.sin(performance.now() * 0.0018) * 0.25;
        const sz = -(this.shipDistance - this.playerDistance) + side * Math.sin(sAng);
        this.shipModel.root.position.set(sx, sy, sz);
        this.shipModel.root.rotation.set(0, -sAng + 0.08, Math.sin(performance.now() * 0.0014) * 0.022);
        this.shipModel.beaconMat.emissiveIntensity = 1.0 + this.currentNightFactor * 2.4;
      } else {
        this.shipModel.root.visible = false;
      }
    } else {
      this.shipModel.root.visible = false;
      this.shipActiveSpanStart = -99999;
    }
  }

  private updateTrafficAndDraft(dt: number, spec: BikeSpec): void {
    const playerCurveX = this.getRoadCenterX(this.playerDistance);
    const playerY = this.getRoadHeightY(this.playerDistance);
    const timeSec = performance.now() * 0.001;
    let draftingNow = false;

    for (let i = this.traffic.length - 1; i >= 0; i--) {
      const t = this.traffic[i];

      if (t.distance < this.playerDistance - 24 || t.distance > this.playerDistance + 310) {
        this.scene.remove(t.rig.root);
        this.traffic.splice(i, 1);
        continue;
      }

      t.laneChangeCooldown = Math.max(0, t.laneChangeCooldown - dt);

      if (!t.isParked) {
        if (t.isChowkEmerger) {
          const dz = t.distance - this.playerDistance;
          const tZone = this.getZoneInfoAt(t.distance);
          const mergeBlocked = this.traffic.some(
            (other) =>
              other.id !== t.id &&
              !other.isOncoming &&
              Math.abs(other.distance - t.distance) < other.rig.halfLength + t.rig.halfLength + 10.5 &&
              other.laneX < -1.0
          );
          if (t.chowkState === 'waiting' && dz < 78 && dz > 12 && !mergeBlocked) {
            t.chowkState = 'emerging';
            this.queueTrafficLaneShift(t, -(tZone.halfWidth - 2.3), 0.55);
          }
          if (t.chowkState === 'hesitating') {
            t.hesitateTimer -= dt;
            if (t.hesitateTimer <= 0 && !mergeBlocked) {
              t.chowkState = 'emerging';
              this.queueTrafficLaneShift(t, -(tZone.halfWidth - 2.3), 0.45);
            }
          }

          // Check ahead traffic & player even while emerging/merged so chowk bikes never clip through anyone
          let aheadChowk: TrafficEntity | null = null;
          let minChowkGap = 999;
          for (const other of this.traffic) {
            if (other.id === t.id || other.isOncoming || other.isWrongSide) continue;
            const gap = other.distance - t.distance;
            if (
              gap > 0 &&
              gap < t.rig.halfLength + other.rig.halfLength + 11.5 &&
              Math.abs(other.laneX - t.laneX) < t.rig.halfWidth + other.rig.halfWidth + 0.5
            ) {
              if (gap < minChowkGap) {
                minChowkGap = gap;
                aheadChowk = other;
              }
            }
          }

          const playerAheadGap = this.playerDistance - t.distance;
          const playerDirectlyAhead =
            playerAheadGap > 0 &&
            playerAheadGap < t.rig.halfLength + spec.halfLength + 18 &&
            Math.abs(t.laneX - this.playerLaneX) < t.rig.halfWidth + spec.halfWidth + 0.35;

          if (t.chowkState === 'emerging' || t.chowkState === 'merged') {
            if (aheadChowk) {
              t.speedMs = THREE.MathUtils.damp(
                t.speedMs,
                aheadChowk.isParked ? 0 : aheadChowk.speedMs * 0.92,
                7.0,
                dt
              );
            } else if (playerDirectlyAhead) {
              const safePlayerSpd =
                playerAheadGap < t.rig.halfLength + spec.halfLength + 4.5
                  ? Math.max(0, this.playerSpeedMs * 0.72)
                  : Math.max(0, this.playerSpeedMs * 0.92);
              t.speedMs = THREE.MathUtils.damp(t.speedMs, Math.min(t.baseSpeedMs, safePlayerSpd), 8.5, dt);
            } else {
              t.speedMs = THREE.MathUtils.damp(t.speedMs, t.baseSpeedMs, 2.8, dt);
            }

            const moveScale = t.chowkState === 'emerging' && t.indicatorLeadTimer > 0.15 ? 0.25 : 1.0;
            t.distance += t.speedMs * moveScale * dt;

            if (
              aheadChowk &&
              Math.abs(aheadChowk.laneX - t.laneX) < t.rig.halfWidth + aheadChowk.rig.halfWidth + 0.35
            ) {
              const minSep = t.rig.halfLength + aheadChowk.rig.halfLength + 1.5;
              if (aheadChowk.distance - t.distance < minSep) {
                t.distance = aheadChowk.distance - minSep;
                t.speedMs = Math.min(t.speedMs, aheadChowk.speedMs);
              }
            }

            if (
              t.chowkState === 'emerging' &&
              t.indicatorLeadTimer <= 0 &&
              Math.abs(t.laneX - t.pendingLaneX) < 0.26 &&
              Math.abs(t.lateralVel) < 0.25
            ) {
              t.chowkState = 'merged';
            }
          }
        } else if (t.isWrongSide) {
          // Wrong-side shoulder riders MUST NEVER clip through buses, cars, or parked trucks on the left
          const tZone = this.getZoneInfoAt(t.distance);
          let headOnSameWay: TrafficEntity | null = null;
          let minGap = 999;
          for (const other of this.traffic) {
            if (other.id === t.id || other.isOncoming) continue;
            const gap = t.distance - other.distance;
            if (
              gap > -(t.rig.halfLength + other.rig.halfLength + 1.5) &&
              gap < t.rig.halfLength + other.rig.halfLength + 24.0 &&
              Math.abs(other.laneX - t.laneX) < t.rig.halfWidth + other.rig.halfWidth + 0.95
            ) {
              if (gap < minGap) {
                minGap = gap;
                headOnSameWay = other;
              }
            }
          }
          if (headOnSameWay) {
            const farLeft = -tZone.halfWidth + t.rig.halfWidth + 0.25;
            this.queueTrafficLaneShift(t, farLeft, 0.2, true);
            t.speedMs = THREE.MathUtils.damp(t.speedMs, 0, 9, dt);
          } else {
            t.speedMs = THREE.MathUtils.damp(t.speedMs, t.baseSpeedMs, 3, dt);
          }
          t.distance -= t.speedMs * dt;
          if (
            headOnSameWay &&
            Math.abs(headOnSameWay.laneX - t.laneX) < t.rig.halfWidth + headOnSameWay.rig.halfWidth + 0.4
          ) {
            const safeDist = headOnSameWay.distance + t.rig.halfLength + headOnSameWay.rig.halfLength + 1.4;
            if (t.distance < safeDist && t.distance > headOnSameWay.distance - 1.0) {
              t.distance = safeDist;
            }
          }
        } else if (t.isOncoming) {
          // Oncoming traffic separation on right carriageway
          let blockedAhead: TrafficEntity | null = null;
          let minGap = 999;
          for (const other of this.traffic) {
            if (other.id === t.id || !other.isOncoming) continue;
            const gap = t.distance - other.distance;
            if (
              gap > 0 &&
              gap < t.rig.halfLength + other.rig.halfLength + 11.0 &&
              Math.abs(other.laneX - t.laneX) < t.rig.halfWidth + other.rig.halfWidth + 0.55
            ) {
              if (gap < minGap) {
                minGap = gap;
                blockedAhead = other;
              }
            }
          }
          if (blockedAhead) {
            t.speedMs = THREE.MathUtils.damp(
              t.speedMs,
              Math.min(t.baseSpeedMs, blockedAhead.speedMs * 0.92),
              7,
              dt
            );
          } else {
            t.speedMs = THREE.MathUtils.damp(t.speedMs, t.baseSpeedMs, 3, dt);
          }
          t.distance -= t.speedMs * dt;
          if (blockedAhead) {
            const safeDist = blockedAhead.distance + t.rig.halfLength + blockedAhead.rig.halfLength + 1.65;
            if (t.distance < safeDist) {
              t.distance = safeDist;
              t.speedMs = Math.min(t.speedMs, blockedAhead.speedMs);
            }
          }
        } else {
          // Same-direction traffic: match speed, flash indicator & smoothly overtake vehicles OR a slowed/broken-down player ahead
          let aheadVehicle: TrafficEntity | null = null;
          let minGap = 999;
          for (const other of this.traffic) {
            if (other.id === t.id || other.isOncoming || other.isWrongSide) continue;
            const gap = other.distance - t.distance;
            if (
              gap > 0 &&
              gap < t.rig.halfLength + other.rig.halfLength + 14.5 &&
              Math.abs(other.laneX - t.laneX) < t.rig.halfWidth + other.rig.halfWidth + 0.55
            ) {
              if (gap < minGap) {
                minGap = gap;
                aheadVehicle = other;
              }
            }
          }

          // Post-Overtake Breakdown Protection: detect player vehicle width & length accurately
          const playerAheadGap = this.playerDistance - t.distance;
          const playerBlockingRear =
            playerAheadGap > 0 &&
            playerAheadGap < t.rig.halfLength + spec.halfLength + 22 &&
            Math.abs(t.laneX - this.playerLaneX) < t.rig.halfWidth + spec.halfWidth + 0.45;

          const readyForLaneChange =
            t.laneChangeCooldown <= 0 &&
            t.indicatorIntent === 0 &&
            Math.abs(t.targetLaneX - t.laneX) < 0.16;

          if (playerBlockingRear && (!aheadVehicle || playerAheadGap < aheadVehicle.distance - t.distance)) {
            let shiftedClear = false;
            if (readyForLaneChange && t.baseSpeedMs > this.playerSpeedMs + 0.8) {
              const zone = this.getZoneInfoAt(t.distance);
              const maxRight =
                zone.hasMedian || zone.hasOncoming ? -1.05 : zone.halfWidth - t.rig.halfWidth - 0.5;
              const minLeft = -zone.halfWidth + t.rig.halfWidth + 0.5;
              for (const shift of [-3.1, 3.1]) {
                const candidateX = t.laneX + shift;
                if (candidateX < minLeft || candidateX > maxRight) continue;
                if (Math.abs(candidateX - this.playerLaneX) < t.rig.halfWidth + spec.halfWidth + 0.55) continue;
                const laneBusy = this.traffic.some(
                  (o) =>
                    o.id !== t.id &&
                    Math.abs(o.distance - t.distance) < t.rig.halfLength + o.rig.halfLength + 11.5 &&
                    (Math.abs(o.laneX - candidateX) < t.rig.halfWidth + o.rig.halfWidth + 0.7 ||
                      Math.abs(o.pendingLaneX - candidateX) < t.rig.halfWidth + o.rig.halfWidth + 0.7)
                );
                if (!laneBusy) {
                  this.queueTrafficLaneShift(t, candidateX, 0.55);
                  t.laneChangeCooldown = 2.6;
                  shiftedClear = true;
                  break;
                }
              }
            }
            if (!shiftedClear || t.indicatorLeadTimer > 0 || playerAheadGap < t.rig.halfLength + spec.halfLength + 6.5) {
              const targetBehindSpd =
                playerAheadGap < t.rig.halfLength + spec.halfLength + 3.5
                  ? Math.max(0, this.playerSpeedMs * 0.72)
                  : Math.max(0, this.playerSpeedMs * 0.92);
              t.speedMs = THREE.MathUtils.damp(t.speedMs, Math.min(t.baseSpeedMs, targetBehindSpd), 9.0, dt);
            }
          } else if (aheadVehicle) {
            let overtook = false;
            if (
              readyForLaneChange &&
              !aheadVehicle.isParked &&
              t.baseSpeedMs > aheadVehicle.speedMs + 1.0 &&
              !t.yieldedByHorn
            ) {
              const zone = this.getZoneInfoAt(t.distance);
              const maxRight =
                zone.hasMedian || zone.hasOncoming ? -1.05 : zone.halfWidth - t.rig.halfWidth - 0.5;
              const minLeft = -zone.halfWidth + t.rig.halfWidth + 0.5;
              for (const shift of [-3.1, 3.1]) {
                const candidateX = t.laneX + shift;
                if (candidateX < minLeft || candidateX > maxRight) continue;
                const laneBusy = this.traffic.some(
                  (o) =>
                    o.id !== t.id &&
                    Math.abs(o.distance - t.distance) < t.rig.halfLength + o.rig.halfLength + 11.5 &&
                    (Math.abs(o.laneX - candidateX) < t.rig.halfWidth + o.rig.halfWidth + 0.7 ||
                      Math.abs(o.pendingLaneX - candidateX) < t.rig.halfWidth + o.rig.halfWidth + 0.7)
                );
                if (!laneBusy) {
                  this.queueTrafficLaneShift(t, candidateX, 0.85);
                  t.laneChangeCooldown = 3.4;
                  overtook = true;
                  break;
                }
              }
            }
            if (!overtook || t.indicatorLeadTimer > 0) {
              const targetSpd = aheadVehicle.isParked ? 0 : aheadVehicle.speedMs * 0.94;
              t.speedMs = THREE.MathUtils.damp(t.speedMs, targetSpd, 7.2, dt);
            }
          } else {
            t.speedMs = THREE.MathUtils.damp(t.speedMs, t.baseSpeedMs, 2.8, dt);
          }

          t.distance += t.speedMs * dt;

          // Hard longitudinal separation clamp against vehicles ahead
          if (
            aheadVehicle &&
            Math.abs(aheadVehicle.laneX - t.laneX) < t.rig.halfWidth + aheadVehicle.rig.halfWidth + 0.35
          ) {
            const minSep = t.rig.halfLength + aheadVehicle.rig.halfLength + 1.65;
            if (aheadVehicle.distance - t.distance < minSep) {
              t.distance = aheadVehicle.distance - minSep;
              t.speedMs = Math.min(t.speedMs, aheadVehicle.speedMs);
            }
          }
        }

        // Hard rear bumper guard behind player for ALL non-parked same-direction vehicles
        if (
          !t.isOncoming &&
          !t.isWrongSide &&
          Math.abs(t.laneX - this.playerLaneX) < t.rig.halfWidth + spec.halfWidth + 0.25
        ) {
          const postGap = this.playerDistance - t.distance;
          const minPlayerGap = t.rig.halfLength + spec.halfLength + 0.95;
          if (postGap > -0.25 && postGap < minPlayerGap) {
            t.distance = this.playerDistance - minPlayerGap;
            t.speedMs = Math.min(t.speedMs, this.playerSpeedMs * 0.94);
          }
        }
      }

      // Indicator-first lead countdown before vehicle begins drifting laterally
      if (t.indicatorLeadTimer > 0) {
        t.indicatorLeadTimer = Math.max(0, t.indicatorLeadTimer - dt);
        if (t.indicatorLeadTimer <= 0) {
          t.targetLaneX = t.pendingLaneX;
        }
      }

      // Enforce fixed NH concrete median on traffic targets cleanly without sudden snaps
      const trafficZone = this.getZoneInfoAt(t.distance);
      if (trafficZone.hasMedian) {
        const minEdge = t.rig.halfWidth + 0.52;
        if (t.isOncoming) {
          t.pendingLaneX = Math.max(t.pendingLaneX, minEdge);
          t.targetLaneX = Math.max(t.targetLaneX, minEdge);
          if (t.laneX < minEdge) t.laneX = minEdge;
        } else {
          t.pendingLaneX = Math.min(t.pendingLaneX, -minEdge);
          t.targetLaneX = Math.min(t.targetLaneX, -minEdge);
          if (t.laneX > -minEdge) t.laneX = -minEdge;
        }
      }

      // Smooth acceleration- and speed-capped lateral lane transition (guarded against side-by-side clipping)
      const laneDiff = t.targetLaneX - t.laneX;
      const maxLatSpeed =
        t.kind === 'truck' || t.kind === 'bus' || t.kind === 'tractor'
          ? 1.45
          : t.isChowkEmerger
          ? 1.95
          : 2.3;
      const desiredLatVel =
        Math.abs(laneDiff) < 0.02 ? 0 : THREE.MathUtils.clamp(laneDiff * 2.05, -maxLatSpeed, maxLatSpeed);
      t.lateralVel = THREE.MathUtils.damp(t.lateralVel, desiredLatVel, 4.0, dt);

      const nextLaneX = t.laneX + t.lateralVel * dt;
      let sideBlocked = false;
      if (Math.abs(t.lateralVel) > 0.03) {
        for (const other of this.traffic) {
          if (other.id === t.id) continue;
          if (Math.abs(other.distance - t.distance) < t.rig.halfLength + other.rig.halfLength + 1.1) {
            const minLatSep = t.rig.halfWidth + other.rig.halfWidth + 0.28;
            const curLat = Math.abs(other.laneX - t.laneX);
            const nextLat = Math.abs(other.laneX - nextLaneX);
            if (nextLat < minLatSep && nextLat < curLat) {
              sideBlocked = true;
              break;
            }
          }
        }
      }
      if (!sideBlocked) {
        t.laneX = nextLaneX;
      } else {
        t.lateralVel = 0;
      }

      if (t.indicatorLeadTimer <= 0 && Math.abs(laneDiff) < 0.14 && Math.abs(t.lateralVel) < 0.16) {
        t.indicatorIntent = 0;
      }
    }

    // Global Pairwise Longitudinal Separation Pass: guarantees ZERO vehicles pass through each other
    for (let aIdx = 0; aIdx < this.traffic.length; aIdx++) {
      const a = this.traffic[aIdx];
      for (let bIdx = aIdx + 1; bIdx < this.traffic.length; bIdx++) {
        const b = this.traffic[bIdx];
        const minLat = a.rig.halfWidth + b.rig.halfWidth + 0.22;
        if (Math.abs(a.laneX - b.laneX) >= minLat) continue;
        const minLong = a.rig.halfLength + b.rig.halfLength + 1.35;
        if (Math.abs(a.distance - b.distance) >= minLong) continue;

        if (!a.isOncoming && !a.isWrongSide && !b.isOncoming && !b.isWrongSide) {
          const front = a.distance >= b.distance ? a : b;
          const rear = front === a ? b : a;
          if (!rear.isParked) {
            rear.distance = front.distance - minLong;
            rear.speedMs = Math.min(rear.speedMs, front.speedMs);
          } else if (!front.isParked) {
            front.distance = rear.distance + minLong;
          }
        } else if (a.isOncoming && b.isOncoming) {
          // Oncoming moves toward -distance: smaller distance is front, larger distance is rear
          const front = a.distance <= b.distance ? a : b;
          const rear = front === a ? b : a;
          rear.distance = front.distance + minLong;
          rear.speedMs = Math.min(rear.speedMs, front.speedMs);
        } else if (a.isWrongSide !== b.isWrongSide && !a.isOncoming && !b.isOncoming) {
          const ws = a.isWrongSide ? a : b;
          const sd = ws === a ? b : a;
          ws.distance = sd.distance + minLong;
          ws.speedMs = 0;
        }
      }
    }

    // Position meshes, wheels, lights, drafting, overtakes & player collisions
    for (let i = 0; i < this.traffic.length; i++) {
      const t = this.traffic[i];
      const tAng = Math.atan(this.getRoadSlopeTangent(t.distance));
      const tPitchAng = Math.atan(this.getRoadPitchTangent(t.distance));
      const x = this.getRoadCenterX(t.distance) - playerCurveX + t.laneX * Math.cos(tAng);
      const y = this.getRoadHeightY(t.distance) - playerY;
      const z = -(t.distance - this.playerDistance) + t.laneX * Math.sin(tAng);

      t.rig.root.position.set(x, y, z);
      const faceYaw = t.isOncoming || t.isWrongSide ? Math.PI : 0;
      const emergeYawTarget = t.isChowkEmerger && t.chowkState === 'emerging' ? -t.emergedSide * 0.36 : 0;
      const steerYawTarget = THREE.MathUtils.clamp(
        -t.lateralVel * 0.065 * (t.isOncoming || t.isWrongSide ? -1 : 1),
        -0.2,
        0.2
      );
      t.smoothYawOffset = THREE.MathUtils.damp(t.smoothYawOffset, emergeYawTarget + steerYawTarget, 5.2, dt);

      t.rig.root.rotation.order = 'YXZ';
      t.rig.root.rotation.y = faceYaw + t.smoothYawOffset - tAng;
      t.rig.root.rotation.x = t.isOncoming || t.isWrongSide ? -tPitchAng : tPitchAng;
      t.rig.root.rotation.z = THREE.MathUtils.clamp(
        -t.lateralVel * (t.kind === 'scooter' || t.kind === 'auto' ? 0.055 : 0.02) * (t.isOncoming || t.isWrongSide ? -1 : 1),
        -0.16,
        0.16
      );

      const wheelDir = t.isOncoming || t.isWrongSide ? 1 : -1;
      for (const w of t.rig.wheels) {
        w.rotation.x += wheelDir * t.speedMs * dt * 2.2;
      }

      t.flashBackTimer = Math.max(0, t.flashBackTimer - dt);
      const blinkOn = Math.floor(timeSec * 6.5) % 2 === 0;
      const worldTurnDir =
        t.indicatorIntent !== 0
          ? t.indicatorIntent
          : t.lateralVel < -0.18
          ? -1
          : t.lateralVel > 0.18
          ? 1
          : 0;
      const localTurnDir = t.isOncoming || t.isWrongSide ? -worldTurnDir : worldTurnDir;
      t.rig.leftBlinkerMat.emissiveIntensity =
        t.isWrongSide || t.isParked || localTurnDir < 0 ? (blinkOn ? 2.6 : 0.12) : 0;
      t.rig.rightBlinkerMat.emissiveIntensity =
        t.isWrongSide || t.isParked || localTurnDir > 0 ? (blinkOn ? 2.6 : 0.12) : 0;

      const flashBoost = t.flashBackTimer > 0 && blinkOn ? 3.5 : 0;
      const hlIntensity =
        (t.isParked ? 0.12 : 0.72 + this.currentNightFactor * 2.2) +
        (t.isWrongSide ? 1.4 : 0) +
        flashBoost;
      for (const hm of t.rig.headlightMats) hm.emissiveIntensity = hlIntensity;
      for (const tm of t.rig.taillightMats) {
        tm.emissiveIntensity = t.isParked
          ? blinkOn
            ? 1.8
            : 0.55
          : 1.05 + this.currentNightFactor * 1.95;
      }

      // Ground-projected directional headlight fan + red taillight asphalt pool
      const poolMat = t.rig.roadLightPool.material as THREE.MeshBasicMaterial;
      const poolOpacity = t.isParked
        ? 0
        : Math.min(0.75, this.currentNightFactor * 0.54 + (t.flashBackTimer > 0 && blinkOn ? 0.34 : 0));
      poolMat.opacity = poolOpacity;
      t.rig.roadLightPool.visible = poolOpacity > 0.015;

      const tlPoolMat = t.rig.taillightRoadPool.material as THREE.MeshBasicMaterial;
      tlPoolMat.opacity = t.isParked
        ? blinkOn
          ? 0.34
          : 0.08
        : 0.12 + this.currentNightFactor * 0.42;

      const dz = t.distance - this.playerDistance;
      if (!t.isOncoming && !t.isWrongSide && !t.isParked && dz > spec.halfLength + t.rig.halfLength + 1.2 && dz < 22) {
        if (Math.abs(t.laneX - this.playerLaneX) < t.rig.halfWidth + spec.halfWidth * 0.72) {
          draftingNow = true;
        }
      }

      if (!t.overtaken && t.distance < this.playerDistance - spec.halfLength - 0.8) {
        t.overtaken = true;
        this.overtakes++;
        if (Math.abs(t.laneX - this.playerLaneX) < t.rig.halfWidth + spec.halfWidth + 0.75) {
          this.boostCharge = Math.min(100, this.boostCharge + 10);
          this.audio.playOvertakeWhoosh();
        }
      }

      // Edge-to-edge side-crossing / near-miss check (works identically for wide Cars/SUVs & slim Motorcycles)
      const nearMissMinKmh = spec.category === 'car' ? 76 : 82;
      if (
        !t.nearMissed &&
        !t.isParked &&
        t.distance < this.playerDistance - 0.6 &&
        t.distance > this.playerDistance - (spec.halfLength + t.rig.halfLength + 4.5) &&
        this.playerSpeedMs * 3.6 >= nearMissMinKmh
      ) {
        const edgeGap = Math.abs(t.laneX - this.playerLaneX) - (t.rig.halfWidth + spec.halfWidth);
        if (edgeGap >= -0.06 && edgeGap < 1.65) {
          t.nearMissed = true;
          this.nearMisses++;
          this.comboCount = Math.min(8, this.comboCount + 1);
          this.comboTimer = 3.2;
          const pts = (t.isOncoming || t.isWrongSide ? 240 : 150) * this.comboCount;
          this.score += pts;
          this.boostCharge = Math.min(100, this.boostCharge + 8);
          this.lastComboText = `${t.isOncoming || t.isWrongSide ? 'CLOSE SHAVE' : 'NEAR MISS'} x${this.comboCount} +${pts}`;
          this.lastComboBannerTimer = 1.6;
          this.audio.playOvertakeWhoosh();
        }
      }

      if (this.collisionGrace <= 0) {
        const hitZ = Math.abs(dz) < t.rig.halfLength + spec.halfLength * 0.85;
        const hitX = Math.abs(t.laneX - this.playerLaneX) < t.rig.halfWidth + spec.halfWidth - 0.08;
        // Never allow same-direction vehicles behind the player to rear-end / tackle the player after a slowdown
        const rearProtected = !t.isOncoming && !t.isWrongSide && dz < -0.55;
        if (hitZ && hitX && !rearProtected) {
          const damageBase =
            t.kind === 'truck' || t.kind === 'bus' ? 32 : t.kind === 'tractor' ? 28 : 22;
          const speedPenalty = Math.max(0.55, this.playerSpeedMs / 35);
          const damage = Math.round(damageBase * speedPenalty);
          this.applyCollision(
            damage,
            t.isWrongSide ? 'Head-On Wrong-Side Impact!' : 'Traffic Collision!'
          );
          if (!t.isParked) {
            this.queueTrafficLaneShift(
              t,
              t.laneX + (t.laneX >= this.playerLaneX ? 1.15 : -1.15),
              0,
              true
            );
          }
        }
      }
    }

    this.isDrafting = draftingNow;
    if (draftingNow && !this.isBoosting) {
      this.boostCharge = Math.min(100, this.boostCharge + spec.slipstreamGain * dt);
    }
  }

  private updateCattle(dt: number, spec: BikeSpec): void {
    const playerCurveX = this.getRoadCenterX(this.playerDistance);
    const playerY = this.getRoadHeightY(this.playerDistance);

    for (let i = this.cattle.length - 1; i >= 0; i--) {
      const c = this.cattle[i];
      if (c.distance < this.playerDistance - 20) {
        this.scene.remove(c.rig.root);
        this.cattle.splice(i, 1);
        continue;
      }

      const prevX = c.laneX;
      c.laneX = THREE.MathUtils.damp(c.laneX, c.targetLaneX, 5.2, dt);
      const moving = Math.abs(c.laneX - prevX) > 0.005;

      const cAng = Math.atan(this.getRoadSlopeTangent(c.distance));
      const x = this.getRoadCenterX(c.distance) - playerCurveX + c.laneX * Math.cos(cAng);
      const y = this.getRoadHeightY(c.distance) - playerY;
      const z = -(c.distance - this.playerDistance) + c.laneX * Math.sin(cAng);
      c.rig.root.position.set(x, y, z);
      c.rig.root.rotation.y = (c.side === -1 ? -Math.PI / 2 : Math.PI / 2) - cAng;

      if (moving) {
        const swing = Math.sin(performance.now() * 0.02) * 0.35;
        c.rig.legs.forEach((leg, idx) => {
          leg.rotation.x = idx % 2 === 0 ? swing : -swing;
        });
      }

      if (this.collisionGrace <= 0) {
        const dz = Math.abs(c.distance - this.playerDistance);
        const dx = Math.abs(c.laneX - this.playerLaneX);
        if (dz < spec.halfLength + 0.45 && dx < spec.halfWidth + 0.45) {
          this.applyCollision(24, 'Stray Cattle Collision — Honk (Space) Earlier!');
          c.targetLaneX = c.side * 6.8;
          c.startled = true;
        }
      }
    }
  }

  // Hardcore Circuit Rivals with Corner-Phase Racing Lines, Hysteresis Overtakes, Slipstream Drafting & Zero Jiggle
  private stepRivalsPhysics(dt: number): void {
    const isCarMode = BIKE_SPECS[this.selectedBike].category === 'car';
    const maxEdge = this.circuitTrack.roadHalfWidth - 0.55;

    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      if (this.countdownTimer > 0) {
        r.speedMs = 0;
        r.leanAngle = 0;
        continue;
      }

      const rSpec = BIKE_SPECS[isCarMode ? r.carClass : r.bikeClass];
      const rHalfW = rSpec.halfWidth;
      this.circuitTrack.sampleAt(r.distance, _rSample);
      const lookDist = 36 + r.speedMs * 0.55;
      this.circuitTrack.sampleAt(r.distance + lookDist, _rLookSample);

      // 1. Clean trailing slipstream/drafting speed boost behind rivals or player
      let draftTarget = 0;
      const dToPlayer = this.circuitTrack.wrapDeltaS(r.distance, this.playerDistance);
      if (dToPlayer > 3.5 && dToPlayer < 38 && this.playerSpeedMs > 12) {
        const latGapP = Math.abs(this.playerLaneX - r.laneX);
        if (latGapP < 2.15) {
          draftTarget = Math.max(draftTarget, (1 - latGapP / 2.15) * (1 - dToPlayer / 42) * 0.065);
        }
      }
      for (let j = 0; j < this.rivals.length; j++) {
        if (i === j) continue;
        const other = this.rivals[j];
        const ds = this.circuitTrack.wrapDeltaS(r.distance, other.distance);
        if (ds > 3.5 && ds < 38 && other.speedMs > 12) {
          const latGap = Math.abs(other.laneX - r.laneX);
          if (latGap < 2.15) {
            draftTarget = Math.max(draftTarget, (1 - latGap / 2.15) * (1 - ds / 42) * 0.065);
          }
        }
      }
      r.draftBoost = THREE.MathUtils.damp(r.draftBoost, draftTarget, 3.2, dt);

      // 2. Competitive pace + gentle long-gap catch-up (> 180m) + curvature braking limit
      const deltaToPlayer = this.circuitTrack.wrapDeltaS(r.distance, this.playerDistance);
      let targetSpeedMs = (r.cruiseKmh / 3.6) * (1 + r.draftBoost);
      if (this.playerSpeedMs > 6.0) {
        if (deltaToPlayer > 180) {
          targetSpeedMs = Math.max(targetSpeedMs * 1.12, this.playerSpeedMs * 1.07);
        } else if (deltaToPlayer < -200) {
          targetSpeedMs = Math.min(targetSpeedMs * 0.78, Math.max(18, this.playerSpeedMs * 0.85));
        }
      }

      const cornerCap = _rLookSample.cornerLimitMs * (0.95 + r.aggression * 0.09);
      if (targetSpeedMs > cornerCap) targetSpeedMs = cornerCap;

      // 3. Smooth corner-phase racing line (apex entry -> apex -> exit) + hysteresis-locked overtaking
      const minLat = -maxEdge + rHalfW;
      const maxLat = maxEdge - rHalfW;
      const cornerWeight = THREE.MathUtils.clamp(Math.abs(_rSample.kappa) * 160, 0, 1);
      let desiredLane = _rSample.idealLineX + r.aiLineBias * (1 - cornerWeight * 0.78);

      r.overtakeTimer = Math.max(0, r.overtakeTimer - dt);
      let blockedAhead = false;
      for (let j = 0; j < this.rivals.length; j++) {
        if (i === j) continue;
        const other = this.rivals[j];
        const ds = this.circuitTrack.wrapDeltaS(r.distance, other.distance);
        const minClearLat = rHalfW + BIKE_SPECS[isCarMode ? other.carClass : other.bikeClass].halfWidth + 0.85;
        if (ds > 0 && ds < 26 && Math.abs(other.laneX - desiredLane) < minClearLat) {
          blockedAhead = true;
          if (r.overtakeTimer <= 0 || r.overtakeSide === 0) {
            const roomRight = maxLat - other.laneX;
            const roomLeft = other.laneX - minLat;
            r.overtakeSide = roomRight >= roomLeft ? 1 : -1;
            r.overtakeTimer = 1.45;
          }
          desiredLane = other.laneX + r.overtakeSide * (minClearLat + 0.65);
          break;
        }
      }
      if (!blockedAhead && dToPlayer > 0 && dToPlayer < 24 && Math.abs(this.playerLaneX - desiredLane) < rHalfW + 1.45) {
        blockedAhead = true;
        if (r.overtakeTimer <= 0 || r.overtakeSide === 0) {
          const roomRight = maxLat - this.playerLaneX;
          const roomLeft = this.playerLaneX - minLat;
          r.overtakeSide = roomRight >= roomLeft ? 1 : -1;
          r.overtakeTimer = 1.45;
        }
        desiredLane = this.playerLaneX + r.overtakeSide * 2.35;
      }
      if (!blockedAhead && r.overtakeTimer <= 0) {
        r.overtakeSide = 0;
      }

      r.targetLaneX = THREE.MathUtils.clamp(desiredLane, minLat, maxLat);

      const prevLane = r.laneX;
      r.laneX = THREE.MathUtils.damp(r.laneX, r.targetLaneX, isCarMode ? 3.8 : 4.6, dt);

      const isBrakingRival = r.speedMs > targetSpeedMs + 1.5;
      if (isBrakingRival) {
        r.speedMs = Math.max(targetSpeedMs, r.speedMs - 22 * dt);
      } else {
        r.speedMs = THREE.MathUtils.damp(r.speedMs, targetSpeedMs, 2.8, dt);
      }
      if (r.rig.rotorMat) {
        const targetGlow = isBrakingRival
          ? THREE.MathUtils.clamp((r.speedMs - targetSpeedMs) * 0.35, 0.3, 2.4)
          : 0;
        r.rig.rotorMat.emissiveIntensity = THREE.MathUtils.damp(
          r.rig.rotorMat.emissiveIntensity,
          targetGlow,
          6,
          dt
        );
      }

      r.distance += r.speedMs * dt;
      const latVel = (r.laneX - prevLane) / Math.max(0.001, dt);
      r.leanAngle = THREE.MathUtils.damp(
        r.leanAngle,
        THREE.MathUtils.clamp(
          -latVel * (isCarMode ? 0.015 : 0.055) + _rSample.kappa * r.speedMs * (isCarMode ? 0.08 : 0.38),
          isCarMode ? -0.06 : -0.52,
          isCarMode ? 0.06 : 0.52
        ),
        8.5,
        dt
      );

      // Doppler flyby audio when rival passes alongside player at speed delta
      const relS = this.circuitTrack.wrapDeltaS(this.playerDistance, r.distance);
      const prevRel = this.prevRivalRelS[i];
      if ((prevRel > 0 && relS <= 0 && prevRel < 18) || (prevRel < 0 && relS >= 0 && prevRel > -18)) {
        const relSpd = Math.abs(r.speedMs - this.playerSpeedMs) + 12;
        const pan = THREE.MathUtils.clamp((r.laneX - this.playerLaneX) / 5.5, -0.95, 0.95);
        this.audio.playDopplerFlyby(relSpd, pan);
      }
      this.prevRivalRelS[i] = relS;
    }

    // Rival-vs-rival separation (lateral nudge + longitudinal gap)
    for (let a = 0; a < this.rivals.length; a++) {
      for (let b = a + 1; b < this.rivals.length; b++) {
        const rA = this.rivals[a];
        const rB = this.rivals[b];
        const specA = BIKE_SPECS[isCarMode ? rA.carClass : rA.bikeClass];
        const specB = BIKE_SPECS[isCarMode ? rB.carClass : rB.bikeClass];
        const minLat = specA.halfWidth + specB.halfWidth + 0.42;
        const minLong = specA.halfLength + specB.halfLength + 1.65;
        const dsAB = this.circuitTrack.wrapDeltaS(rA.distance, rB.distance);
        if (Math.abs(rA.laneX - rB.laneX) < minLat && Math.abs(dsAB) < minLong) {
          const rear = dsAB > 0 ? rA : rB;
          const front = rear === rA ? rB : rA;
          rear.distance = front.distance - minLong;
          rear.speedMs = Math.min(rear.speedMs, front.speedMs * 0.98);
        }
      }
    }
  }

  private syncRivalsVisuals(dt: number): void {
    const isCarMode = BIKE_SPECS[this.selectedBike].category === 'car';
    const wheelRadius = isCarMode ? 0.36 : 0.32;
    const pPos = this.activePlayerRig.root.position;

    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      this.circuitTrack.sampleAt(r.distance, _rSample);
      const wx = _rSample.x + r.laneX * _rSample.rx;
      const wy = _rSample.y + r.laneX * _rSample.ry;
      const wz = _rSample.z + r.laneX * _rSample.rz;

      const dx = wx - pPos.x;
      const dy = wy - pPos.y;
      const dz = wz - pPos.z;
      const visible = dx * dx + dy * dy + dz * dz < 280 * 280;
      r.rig.root.visible = visible;
      if (!visible) continue;

      _vBasisRight.set(_rSample.rx, _rSample.ry, _rSample.rz);
      _vBasisUp.set(_rSample.ux, _rSample.uy, _rSample.uz);
      _vBasisFwd.set(-_rSample.tx, -_rSample.ty, -_rSample.tz);
      _vRotMat.makeBasis(_vBasisRight, _vBasisUp, _vBasisFwd);
      _vQuatB.setFromRotationMatrix(_vRotMat);

      r.rig.root.position.set(wx, wy, wz);
      r.rig.root.quaternion.copy(_vQuatB);
      r.rig.leanGroup.rotation.z = r.leanAngle;
      r.rig.riderTorsoPivot.rotation.z = isCarMode ? 0 : r.leanAngle * 0.25;
      r.rig.frontWheel.rotation.x -= (r.speedMs / wheelRadius) * dt;
      r.rig.rearWheel.rotation.x -= (r.speedMs / wheelRadius) * dt;
      r.rig.headlightMat.emissiveIntensity = 0.25 + this.currentNightFactor * 2.2;
      r.rig.taillightMat.emissiveIntensity =
        0.55 + this.currentNightFactor * 1.9 + (r.rig.rotorMat ? r.rig.rotorMat.emissiveIntensity * 0.5 : 0);
      if (r.rig.roadLightSpread) {
        const sMat = r.rig.roadLightSpread.material as THREE.MeshBasicMaterial;
        sMat.opacity = this.currentNightFactor * 0.48;
        r.rig.roadLightSpread.visible = this.currentNightFactor > 0.06;
      }
      if (r.rig.taillightRoadPool) {
        const tailOp = this.currentNightFactor * 0.34;
        (r.rig.taillightRoadPool.material as THREE.MeshBasicMaterial).opacity = tailOp;
        r.rig.taillightRoadPool.visible = tailOp > 0.02;
      }

      // Compute rank in-place with zero allocations
      let aheadCount = this.playerDistance > r.distance ? 1 : 0;
      for (let j = 0; j < this.rivals.length; j++) {
        if (i !== j && this.rivals[j].distance > r.distance) aheadCount++;
      }
      const rank = 1 + aheadCount;
      if (rank !== r.lastRankDrawn && r.rig.rankCanvas && r.rig.rankTexture) {
        r.lastRankDrawn = rank;
        drawRankBadge(r.rig.rankCanvas, r.rig.rankTexture, rank, r.name);
      }
    }
  }

  private spawnMistParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    r: number,
    g: number,
    b: number,
    size: number,
    life: number
  ): void {
    const i = this.fxMistCursor;
    this.fxMistCursor = (this.fxMistCursor + 1) % this.fxMistLife.length;
    const i3 = i * 3;
    this.fxMistPos[i3] = x;
    this.fxMistPos[i3 + 1] = y;
    this.fxMistPos[i3 + 2] = z;
    this.fxMistVel[i3] = vx;
    this.fxMistVel[i3 + 1] = vy;
    this.fxMistVel[i3 + 2] = vz;
    this.fxMistCol[i3] = r;
    this.fxMistCol[i3 + 1] = g;
    this.fxMistCol[i3 + 2] = b;
    this.fxMistSize[i] = size;
    this.fxMistLife[i] = life;
    this.fxMistMaxLife[i] = life;
    this.fxMistAlpha[i] = 0.45;
  }

  private spawnSparkParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    r: number,
    g: number,
    b: number,
    size: number,
    life: number
  ): void {
    const i = this.fxSparkCursor;
    this.fxSparkCursor = (this.fxSparkCursor + 1) % this.fxSparkLife.length;
    const i3 = i * 3;
    this.fxSparkPos[i3] = x;
    this.fxSparkPos[i3 + 1] = y;
    this.fxSparkPos[i3 + 2] = z;
    this.fxSparkVel[i3] = vx;
    this.fxSparkVel[i3 + 1] = vy;
    this.fxSparkVel[i3 + 2] = vz;
    this.fxSparkCol[i3] = r;
    this.fxSparkCol[i3 + 1] = g;
    this.fxSparkCol[i3 + 2] = b;
    this.fxSparkSize[i] = size;
    this.fxSparkLife[i] = life;
    this.fxSparkMaxLife[i] = life;
    this.fxSparkAlpha[i] = 1.0;
  }

  private spawnSparkBurst(x: number, y: number, z: number, count: number): void {
    if (!this.fxSparkLife) return;
    for (let k = 0; k < count; k++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 3.5 + Math.random() * 10.5;
      const hot = Math.random();
      const vx = Math.cos(ang) * spd - _pSample.tx * (4 + this.playerSpeedMs * 0.25);
      const vz = Math.sin(ang) * spd - _pSample.tz * (4 + this.playerSpeedMs * 0.25);
      this.spawnSparkParticle(
        x + (Math.random() - 0.5) * 0.4,
        y + Math.random() * 0.35,
        z + (Math.random() - 0.5) * 0.4,
        vx,
        2.5 + Math.random() * 6.8,
        vz,
        1.0,
        0.55 + hot * 0.42,
        0.18 + hot * 0.22,
        0.14 + Math.random() * 0.16,
        0.32 + Math.random() * 0.36
      );
    }
  }

  private updateFxParticles(dt: number, brake: boolean, spec: BikeSpec): void {
    if (!this.fxMistPoints || !this.fxSparkPoints) return;
    this.fxMistPoints.visible = true;
    this.fxSparkPoints.visible = true;

    const isCar = spec.category === 'car';
    const px = this.activePlayerRig.root.position.x;
    const py = this.activePlayerRig.root.position.y;
    const pz = this.activePlayerRig.root.position.z;
    const spd = this.playerSpeedMs;
    const rearOff = isCar ? 2.05 : 0.95;
    const rxBase = px - _pSample.tx * rearOff;
    const ryBase = py - _pSample.ty * rearOff;
    const rzBase = pz - _pSample.tz * rearOff;
    const onShoulder = Math.abs(this.playerLaneX) > this.circuitTrack.roadHalfWidth - 0.35;

    // 1. Wet road tire spray plumes along reverse track tangent
    if (this.curWetRoad > 0.12 && spd > 7.5) {
      this.fxSprayAccum += dt * (18 + spd * 1.15) * this.curWetRoad;
      while (this.fxSprayAccum >= 1) {
        this.fxSprayAccum -= 1;
        const wheelOff = isCar ? (Math.random() > 0.5 ? -0.78 : 0.78) : 0;
        const latJitter = (Math.random() - 0.5) * 0.18 + wheelOff;
        const shade = 0.72 + Math.random() * 0.18;
        const backSpd = -(spd * 0.32 + 3.5 + Math.random() * 2.5);
        const sideSpd = (Math.random() - 0.5) * 1.6 + this.curWindAdd * 0.25;
        this.spawnMistParticle(
          rxBase + _pSample.rx * latJitter,
          ryBase + 0.14 + Math.random() * 0.12,
          rzBase + _pSample.rz * latJitter,
          _pSample.tx * backSpd + _pSample.rx * sideSpd,
          1.1 + Math.random() * 1.8 + spd * 0.03,
          _pSample.tz * backSpd + _pSample.rz * sideSpd,
          shade * 0.88,
          shade * 0.94,
          shade,
          0.32 + Math.random() * 0.28 + spd * 0.008,
          0.38 + Math.random() * 0.3
        );
      }
    }

    // 2. Shoulder gravel/dust & slip-angle/braking tire smoke
    const emitSmoke = ((onShoulder || this.tireSlipRatio > 0.42 || brake) && spd > 9.5);
    if (emitSmoke) {
      this.fxDustAccum += dt * (this.tireSlipRatio > 0.45 ? 36 : onShoulder ? 28 : 22);
      while (this.fxDustAccum >= 1) {
        this.fxDustAccum -= 1;
        const wheelOff = isCar ? (Math.random() > 0.5 ? -0.78 : 0.78) : 0;
        const latJitter = (Math.random() - 0.5) * 0.24 + wheelOff;
        const isSmoke = !onShoulder;
        const backSpd = -(spd * 0.28 + 2.8 + Math.random() * 2.0);
        const sideSpd = (Math.random() - 0.5) * 2.0;
        this.spawnMistParticle(
          rxBase + _pSample.rx * latJitter,
          ryBase + 0.12 + Math.random() * 0.12,
          rzBase + _pSample.rz * latJitter,
          _pSample.tx * backSpd + _pSample.rx * sideSpd,
          0.85 + Math.random() * 1.55,
          _pSample.tz * backSpd + _pSample.rz * sideSpd,
          isSmoke ? 0.84 : 0.74,
          isSmoke ? 0.84 : 0.62,
          isSmoke ? 0.88 : 0.42,
          (onShoulder ? 0.44 : 0.34) + Math.random() * 0.26,
          0.42 + Math.random() * 0.32
        );
      }
    }

    // 3. Nitro Exhaust Embers aligned to track reverse tangent
    if (this.isBoosting) {
      this.fxSparkAccum += dt * 50;
      while (this.fxSparkAccum >= 1) {
        this.fxSparkAccum -= 1;
        const hotGold = Math.random() > 0.4;
        const latOff = isCar ? (Math.random() > 0.5 ? -0.45 : 0.45) : 0.22;
        const backSpd = -(spd * 0.42 + 10.5 + Math.random() * 8);
        const sideSpd = (Math.random() - 0.5) * 1.5;
        this.spawnSparkParticle(
          rxBase - _pSample.tx * 0.22 + _pSample.rx * latOff,
          ryBase + (isCar ? 0.32 : 0.46),
          rzBase - _pSample.tz * 0.22 + _pSample.rz * latOff,
          _pSample.tx * backSpd + _pSample.rx * sideSpd,
          0.25 + (Math.random() - 0.5) * 0.95,
          _pSample.tz * backSpd + _pSample.rz * sideSpd,
          1.0,
          hotGold ? 0.82 : 0.38,
          hotGold ? 0.24 : 0.05,
          0.12 + Math.random() * 0.09,
          0.18 + Math.random() * 0.14
        );
      }
    }

    // Advance Mist Pool
    let mistAlive = false;
    for (let i = 0; i < this.fxMistLife.length; i++) {
      const rem = this.fxMistLife[i] - dt;
      if (rem <= 0) {
        this.fxMistLife[i] = 0;
        this.fxMistAlpha[i] = 0;
        this.fxMistSize[i] = 0;
        continue;
      }
      mistAlive = true;
      this.fxMistLife[i] = rem;
      const t = rem / this.fxMistMaxLife[i];
      const i3 = i * 3;
      this.fxMistPos[i3] += this.fxMistVel[i3] * dt;
      this.fxMistPos[i3 + 1] += this.fxMistVel[i3 + 1] * dt;
      this.fxMistPos[i3 + 2] += this.fxMistVel[i3 + 2] * dt;
      this.fxMistVel[i3 + 1] += 0.65 * dt;
      this.fxMistSize[i] += 0.85 * dt;
      this.fxMistAlpha[i] = t * 0.38;
    }
    this.fxMistPoints.visible = mistAlive;
    if (mistAlive) {
      const g = this.fxMistPoints.geometry;
      (g.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (g.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
      (g.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
      (g.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
    }

    // Advance Spark Pool (gravity + asphalt bounce)
    let sparkAlive = false;
    for (let i = 0; i < this.fxSparkLife.length; i++) {
      const rem = this.fxSparkLife[i] - dt;
      if (rem <= 0) {
        this.fxSparkLife[i] = 0;
        this.fxSparkAlpha[i] = 0;
        this.fxSparkSize[i] = 0;
        continue;
      }
      sparkAlive = true;
      this.fxSparkLife[i] = rem;
      const t = rem / this.fxSparkMaxLife[i];
      const i3 = i * 3;
      this.fxSparkVel[i3 + 1] -= 18.0 * dt;
      this.fxSparkPos[i3] += this.fxSparkVel[i3] * dt;
      this.fxSparkPos[i3 + 1] += this.fxSparkVel[i3 + 1] * dt;
      this.fxSparkPos[i3 + 2] += this.fxSparkVel[i3 + 2] * dt;
      if (this.fxSparkPos[i3 + 1] < 0.06 && this.fxSparkVel[i3 + 1] < 0) {
        this.fxSparkPos[i3 + 1] = 0.06;
        this.fxSparkVel[i3 + 1] = -this.fxSparkVel[i3 + 1] * 0.44;
        this.fxSparkVel[i3] *= 0.78;
      }
      this.fxSparkAlpha[i] = t * t;
    }
    this.fxSparkPoints.visible = sparkAlive;
    if (sparkAlive) {
      const g = this.fxSparkPoints.geometry;
      (g.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (g.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
      (g.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
      (g.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  private updateHornWaves(dt: number): void {
    for (const w of this.hornWaves) {
      if (!w.active) continue;
      w.age += dt;
      const progress = w.age / 0.45;
      if (progress >= 1) {
        w.active = false;
        w.mesh.visible = false;
        continue;
      }
      const scale = 1 + progress * 12;
      const fwdDist = 1.2 + progress * 16;
      w.mesh.scale.setScalar(scale);
      w.mesh.position.set(
        _pSample.x + this.playerLaneX * _pSample.rx + fwdDist * _pSample.tx,
        _pSample.y + 0.28 + this.playerLaneX * _pSample.ry + fwdDist * _pSample.ty,
        _pSample.z + this.playerLaneX * _pSample.rz + fwdDist * _pSample.tz
      );
      (w.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.72;
    }
  }

  private finishRun(status: 'victory' | 'time_up' | 'wrecked'): void {
    this.phase = 'gameover';
    this.playerSpeedMs = 0;
    this.audio.stopEngineImmediate();
    if (status === 'victory') {
      this.crowdEnergy = 1.0;
      this.audio.playCrowdCheerBurst('finish', 1.0);
    }
    this.audio.updateCrowdAndCurb(false, 0, false, 0);
    const snap = this.buildHudSnapshot();
    this.onHudUpdate(snap);
    this.onGameOver(snap, status);
  }

  private applyCollision(damage: number, reason: string): void {
    this.comboCount = 1;
    this.comboTimer = 0;
    this.lastComboText = null;
    this.lastComboBannerTimer = 0;
    this.collisionGrace = 1.5;
    this.cameraShake = 0.95;
    this.playerSpeedMs = Math.max(5.5, this.playerSpeedMs * 0.35);
    this.isBoosting = false;
    this.audio.playCrash();
    this.spawnSparkBurst(
      this.activePlayerRig.root.position.x,
      this.activePlayerRig.root.position.y + 0.52,
      this.activePlayerRig.root.position.z - 0.55,
      40
    );

    if (this.gameMode === 'time_attack') {
      this.health = Math.max(1, this.health - Math.round(damage * 0.5));
      this.pushEvent(`${reason} (Combo Lost!)`, 'crimson');
      return;
    }

    this.health = Math.max(0, this.health - damage);
    this.pushEvent(`${reason} (-${damage} HP)`, 'crimson');

    if (this.health <= 0) {
      this.finishRun('wrecked');
    }
  }

  private applyDayNightCycle(hours24: number): void {
    const h = ((hours24 % 24) + 24) % 24;
    let k0 = DAY_KEYFRAMES[0];
    let k1 = DAY_KEYFRAMES[DAY_KEYFRAMES.length - 1];
    for (let i = 0; i < DAY_KEYFRAMES.length - 1; i++) {
      if (h >= DAY_KEYFRAMES[i].hour && h <= DAY_KEYFRAMES[i + 1].hour) {
        k0 = DAY_KEYFRAMES[i];
        k1 = DAY_KEYFRAMES[i + 1];
        break;
      }
    }
    const span = Math.max(0.001, k1.hour - k0.hour);
    const t = THREE.MathUtils.smoothstep((h - k0.hour) / span, 0, 1);

    _colorA.setHex(k0.skyTop);
    _colorB.setHex(k1.skyTop);
    this.skyUniforms.uTopColor.value.copy(_colorA).lerp(_colorB, t);

    _colorA.setHex(k0.skyHorizon);
    _colorB.setHex(k1.skyHorizon);
    this.skyUniforms.uHorizonColor.value.copy(_colorA).lerp(_colorB, t);

    _colorA.setHex(k0.fogColor);
    _colorB.setHex(k1.fogColor);
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.copy(_colorA).lerp(_colorB, t);
    fog.color.lerp(this.skyUniforms.uHorizonColor.value, 0.34);
    fog.color.lerp(this.curFogTint, 0.26);
    fog.density = THREE.MathUtils.lerp(k0.fogDensity, k1.fogDensity, t) * 0.34 * this.curFogMult;

    // Tint distant mountain ridges & dunes subtly toward atmospheric fog haze
    _colorA.setHex(0xffffff);
    this.hillMat.color.copy(_colorA).lerp(fog.color, 0.36);
    this.snowHillMat.color.copy(_colorA).lerp(fog.color, 0.26);
    this.desertHillMat.color.copy(_colorA).lerp(fog.color, 0.32);

    _colorA.setHex(k0.sunColor);
    _colorB.setHex(k1.sunColor);
    this.sunLight.color.copy(_colorA).lerp(_colorB, t);

    const elevDeg = THREE.MathUtils.lerp(k0.sunElevationDeg, k1.sunElevationDeg, t);
    const azimDeg = THREE.MathUtils.lerp(k0.sunAzimuthDeg, k1.sunAzimuthDeg, t);
    const elevRad = THREE.MathUtils.degToRad(elevDeg);
    const azimRad = THREE.MathUtils.degToRad(azimDeg);

    _sunPos.set(
      Math.cos(elevRad) * Math.cos(azimRad),
      Math.sin(elevRad),
      Math.cos(elevRad) * Math.sin(azimRad)
    );
    this.skyUniforms.uSunDir.value.copy(_sunPos);
    const inShowroom = this.phase === 'garage' && this.showroomOpen;
    if (this.lastShowroomShadowMode !== inShowroom) {
      this.lastShowroomShadowMode = inShowroom;
      const sc = this.sunLight.shadow.camera;
      if (inShowroom) {
        sc.left = -9;
        sc.right = 9;
        sc.top = 9;
        sc.bottom = -9;
        sc.near = 2;
        sc.far = 42;
      } else {
        sc.left = -18;
        sc.right = 18;
        sc.top = 26;
        sc.bottom = -26;
        sc.near = 4;
        sc.far = 112;
      }
      sc.updateProjectionMatrix();
    }
    this.showroomSpot.castShadow = !this.isSoftwareGl && inShowroom;

    if (inShowroom || this.phase === 'garage') {
      this.sunLight.target.position.set(0, 0.5, 0);
      this.sunLight.position.set(0, 0.5, 0).addScaledVector(_sunPos, inShowroom ? 20 : 54);
    } else {
      // Texel-aligned world target following the player around the closed-loop circuit
      const tx = Math.round((_pSample.x + _pSample.tx * 12) * 2) * 0.5;
      const ty = _pSample.y;
      const tz = Math.round((_pSample.z + _pSample.tz * 12) * 2) * 0.5;
      this.sunLight.target.position.set(tx, ty, tz);
      this.sunLight.position.set(tx, ty, tz).addScaledVector(_sunPos, 54);
    }

    // Moon rises across opposite arc during dusk & night so drifting clouds visibly pass over it
    const moonElev = THREE.MathUtils.degToRad(26 + Math.sin(h * 0.25) * 14);
    const moonAzim = THREE.MathUtils.degToRad((azimDeg + 150) % 360);
    _moonPos.set(
      Math.cos(moonElev) * Math.cos(moonAzim),
      Math.sin(moonElev),
      Math.cos(moonElev) * Math.sin(moonAzim)
    );
    this.skyUniforms.uMoonDir.value.copy(_moonPos);

    // Compute subtle sun/moon cloud occlusion matching the drifting shader cloud layer
    const tSky = this.skyUniforms.uTime.value;
    const sunCloudWave =
      0.5 +
      0.5 *
        Math.sin(
          (_sunPos.x / (_sunPos.y + 0.24)) * 2.1 +
            tSky * 0.08 +
            (_sunPos.z / (_sunPos.y + 0.24)) * 1.4
        );
    const targetOccl = THREE.MathUtils.clamp(
      this.curCloudCov * 0.72 * sunCloudWave,
      0,
      0.62
    );
    this.curSunCloudOccl = THREE.MathUtils.lerp(this.curSunCloudOccl, targetOccl, 0.08);

    this.sunLight.intensity =
      THREE.MathUtils.lerp(k0.sunIntensity, k1.sunIntensity, t) *
      this.curSunMult *
      (1 - this.curSunCloudOccl * 0.55) +
      this.lightningFlash * 2.2;
    this.skyUniforms.uSunColor.value.copy(this.sunLight.color);

    const overcast = Math.max(this.curCloudCov * 0.72, Math.min(1, this.curRain));

    _colorA.setHex(k0.hemiSky);
    _colorB.setHex(k1.hemiSky);
    this.hemiLight.color.copy(_colorA).lerp(_colorB, t);
    // Blend sky hemisphere fill toward horizon warmth at golden hour and cool slate under heavy clouds
    this.hemiLight.color.lerp(this.skyUniforms.uHorizonColor.value, 0.16 * (1 - this.currentNightFactor));
    _colorA.setHex(0x6b7b8f);
    this.hemiLight.color.lerp(_colorA, overcast * 0.42 * (1 - this.currentNightFactor * 0.55));
    this.hemiLight.color.lerp(this.curSkyTint, 0.14);

    _colorA.setHex(k0.hemiGround);
    _colorB.setHex(k1.hemiGround);
    this.hemiLight.groundColor.copy(_colorA).lerp(_colorB, t);
    this.hemiLight.groundColor.multiplyScalar(THREE.MathUtils.lerp(1.0, 0.74, overcast));

    this.hemiLight.intensity =
      THREE.MathUtils.lerp(k0.hemiIntensity, k1.hemiIntensity, t) *
      THREE.MathUtils.lerp(1.0, 0.80, overcast) +
      this.lightningFlash * 0.65;

    const lf = THREE.MathUtils.lerp(k0.lightFactor, k1.lightFactor, t);
    this.skyUniforms.uNightFactor.value = lf;
    this.currentNightFactor = THREE.MathUtils.clamp((lf - 0.16) / 0.58, 0, 1);
    const baseEnvInt = inShowroom
      ? 0.78
      : THREE.MathUtils.lerp(0.32, 0.2, this.currentNightFactor);
    this.scene.environmentIntensity =
      baseEnvInt *
        THREE.MathUtils.lerp(1.0, 0.82, overcast * (1 - this.currentNightFactor * 0.5)) +
      this.lightningFlash * 0.22;

    // Soften and fade shadows under overcast skies, monsoon rain, dusk, and moonlight
    this.sunLight.shadow.intensity = THREE.MathUtils.clamp(
      THREE.MathUtils.lerp(1.0, 0.44, overcast) * THREE.MathUtils.lerp(1.0, 0.36, this.currentNightFactor) +
        this.lightningFlash * 0.35,
      0.24,
      1.0
    );
    this.sunLight.shadow.radius = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(1.85, 3.8, overcast),
      3.2,
      this.currentNightFactor
    );

    // Opposite-azimuth sky bounce rim light so bikes, helmets & vehicles gleam cleanly against the key sun/moon
    const rimSrc = this.currentNightFactor > 0.62 ? _moonPos : _sunPos;
    this.rimLight.position.set(
      THREE.MathUtils.clamp(-rimSrc.x * 30, -30, 30),
      14 + Math.max(0, 1 - rimSrc.y) * 8,
      THREE.MathUtils.clamp(-rimSrc.z * 26 + 8, -22, 34)
    );
    _colorA.copy(this.skyUniforms.uHorizonColor.value);
    _colorB.setHex(0x93c5fd);
    this.rimLight.color.copy(_colorA).lerp(_colorB, this.currentNightFactor * 0.55 + 0.25);
    this.rimLight.intensity =
      THREE.MathUtils.lerp(0.50, 0.24, this.currentNightFactor) *
        THREE.MathUtils.lerp(1.0, 0.75, overcast) +
      this.lightningFlash * 0.45;

    const starVis = Math.max(0, 1 - this.curCloudCov * 1.15);
    this.starMat.uniforms.uOpacity.value = Math.max(0, (lf - 0.48) * 1.85) * starVis;

    // World-space atmospheric volumetric sun & moon shafts reacting to time of day, cloud breaks, dust & rain
    if (this.sunShaftGroup) {
      const isNightShaft = this.currentNightFactor > 0.62;
      const srcDir = isNightShaft ? _moonPos : _sunPos;
      _volLightDir.set(srcDir.x, Math.max(0.18, srcDir.y), srcDir.z).normalize();
      _volShaftQuat.setFromUnitVectors(_volUp, _volLightDir);

      // Strongest at golden hour, dawn, partly cloudy breaks, misty mountain/forest biomes & monsoon haze
      const lowSunDrama = 1.0 - THREE.MathUtils.clamp((srcDir.y - 0.14) / 0.62, 0, 1);
      const cloudBreak = THREE.MathUtils.lerp(0.55, 1.0, Math.sin(THREE.MathUtils.clamp(this.curCloudCov, 0, 1) * Math.PI));
      const atmDensity = THREE.MathUtils.clamp(
        0.38 + this.curRain * 0.45 + this.curDust * 0.52 + fog.density * 34,
        0.3,
        1.25
      );
      const dayShaftOp = (0.048 + lowSunDrama * 0.052) * cloudBreak * atmDensity * (1 - this.currentNightFactor * 0.85);
      const nightShaftOp = 0.032 * cloudBreak * atmDensity * THREE.MathUtils.smoothstep(this.currentNightFactor, 0.58, 0.95);
      const targetShaftOp = inShowroom ? 0 : Math.max(dayShaftOp, nightShaftOp) + this.lightningFlash * 0.035;

      this.sunShaftGroup.visible = targetShaftOp > 0.008;
      if (this.sunShaftGroup.visible) {
        this.sunShaftMat.uniforms.uOpacity.value = Math.min(0.14, targetShaftOp);
        if (isNightShaft) {
          _colorA.setHex(0x8bb6f0);
          _colorB.copy(this.skyUniforms.uHorizonColor.value);
          this.sunShaftMat.uniforms.uColor.value.copy(_colorA).lerp(_colorB, 0.25);
        } else {
          _colorA.copy(this.sunLight.color);
          _colorB.copy(this.skyUniforms.uHorizonColor.value);
          this.sunShaftMat.uniforms.uColor.value.copy(_colorA).lerp(_colorB, 0.35 + lowSunDrama * 0.2);
        }
        for (let i = 0; i < this.sunShaftMeshes.length; i++) {
          this.sunShaftMeshes[i].quaternion.copy(_volShaftQuat);
        }
      }
    }

  }

  private getDayTimeInfo(): DayTimeInfo {
    const h = ((this.timeHours24 % 24) + 24) % 24;
    const hr = Math.floor(h);
    const min = Math.floor((h - hr) * 60);
    const formattedTime = `${String(hr).padStart(2, '0')}:${String(min).padStart(2, '0')}`;

    let phaseLabel = 'Midday';
    if (h >= 19.8 || h < 5.0) phaseLabel = 'Night';
    else if (h >= 18.4) phaseLabel = 'Dusk';
    else if (h >= 16.3) phaseLabel = 'Golden Hour';
    else if (h >= 8.2) phaseLabel = 'Midday';
    else if (h >= 6.0) phaseLabel = 'Dawn';
    else phaseLabel = 'Pre-Dawn';

    return {
      hours24: h,
      formattedTime,
      phaseLabel,
      isNightMode: this.currentNightFactor > 0.25,
      lightFactor: this.currentNightFactor,
    };
  }

  private getStandings(): RivalRankEntry[] {
    const isCarMode = BIKE_SPECS[this.selectedBike].category === 'car';
    const list: RivalRankEntry[] = [
      {
        id: 'player',
        name: 'You',
        bikeClass: this.selectedBike,
        color: BIKE_SPECS[this.selectedBike].bodyColor,
        distance: this.playerDistance,
        gapMeters: 0,
        rank: 1,
        isPlayer: true,
      },
      ...this.rivals.map((r) => ({
        id: r.id,
        name: r.name,
        bikeClass: isCarMode ? r.carClass : r.bikeClass,
        color: r.color,
        distance: r.distance,
        gapMeters: r.distance - this.playerDistance,
        rank: 1,
      })),
    ];

    list.sort((a, b) => b.distance - a.distance);
    list.forEach((entry, idx) => {
      entry.rank = idx + 1;
    });
    return list;
  }

  private buildHudSnapshot(): HudSnapshot {
    const spec = this.getEffectiveBikeSpec(this.selectedBike);
    const standings = this.getStandings();
    const playerIdx = standings.findIndex((s) => s.isPlayer);
    const playerRank = playerIdx >= 0 ? standings[playerIdx].rank : 6;
    const rivalsAhead = playerIdx > 0 ? standings[playerIdx - 1] : null;
    const rivalsBehind =
      playerIdx >= 0 && playerIdx < standings.length - 1 ? standings[playerIdx + 1] : null;

    const track = this.circuitTrack;
    const minimapDots: MinimapDot[] = [];
    let trackProgressRatio = 0;
    if (track) {
      track.sampleAt(this.playerDistance, _pSample);
      const pMini = track.worldToMinimap(
        _pSample.x + this.playerLaneX * _pSample.rx,
        _pSample.z + this.playerLaneX * _pSample.rz
      );
      minimapDots.push({
        id: 'player',
        x: pMini.x,
        y: pMini.y,
        color: BIKE_SPECS[this.selectedBike].bodyColor,
        isPlayer: true,
      });
      for (let i = 0; i < this.rivals.length; i++) {
        const r = this.rivals[i];
        track.sampleAt(r.distance, _rSample);
        const rMini = track.worldToMinimap(
          _rSample.x + r.laneX * _rSample.rx,
          _rSample.z + r.laneX * _rSample.rz
        );
        minimapDots.push({
          id: r.id,
          x: rMini.x,
          y: rMini.y,
          color: r.color,
        });
      }
      const lapProgressS = track.wrapS(this.playerDistance - track.startLineS);
      trackProgressRatio = THREE.MathUtils.clamp(
        lapProgressS / Math.max(1, track.trackLength),
        0,
        1
      );
    }

    const trackCfg = track ? track.trackConfig : getTrackConfig(this.trackId);
    const trackLen = track ? track.trackLength : 0;
    const minimapPath = track ? track.minimapPath : '';
    const modeCfg = getModeConfig(this.gameMode);
    const countdownSec = Math.ceil(this.countdownTimer);
    const countdownLabel =
      this.countdownTimer > 0
        ? countdownSec >= 3
          ? '3'
          : countdownSec === 2
          ? '2'
          : '1'
        : this.goBannerTimer > 0
        ? 'GO!'
        : null;

    return {
      phase: this.phase,
      showroomOpen: this.showroomOpen,
      gameMode: this.gameMode,
      trackId: this.trackId,
      trackName: trackCfg.name,
      countdownSec,
      countdownLabel,
      careerStage: this.careerStage,
      targetDistanceMeters: this.targetDistanceMeters,
      timeRemainingSec: Math.max(0, this.timeRemainingSec),
      cameraMode: this.cameraMode,
      selectedBike: this.selectedBike,
      vehicleCategory: spec.category,
      selectedLivery: this.bikeLiveries[this.selectedBike] ?? 'factory',
      speedKmh: Math.round(this.playerSpeedMs * 3.6),
      maxSpeedKmh: spec.topSpeedKmh,
      gear: this.currentGear,
      maxGears: spec.gears,
      rpmRatio: this.currentRpmRatio,
      health: Math.round(this.health),
      maxHealth: spec.maxHealth,
      boostCharge: Math.round(this.boostCharge),
      isBoosting: this.isBoosting,
      isDrafting: this.isDrafting,
      score: Math.round(this.score),
      comboCount: this.comboCount,
      comboTimerRatio: Math.min(1, Math.max(0, this.comboTimer / 3.2)),
      nearMisses: this.nearMisses,
      lastComboText: this.lastComboText,
      hornCooldownRatio: 0,
      hornCooldownSeconds: 0,
      hornActive: this.hornActiveTimer > 0,
      highBeamCooldownRatio: Math.min(1, this.highBeamCooldown / HIGH_BEAM_COOLDOWN_SEC),
      highBeamActive: this.highBeamActiveTimer > 0,
      distanceMeters: Math.round(this.playerDistance),
      peakSpeedKmh: Math.round(this.peakSpeedKmh),
      overtakes: this.overtakes,
      hornYields: this.hornYields,
      zoneId: this.currentZoneId,
      zoneName: `Sector ${this.sectorIndex}`,
      biomeId: this.currentBiomeId,
      biomeName: trackCfg.name,
      stateName: trackCfg.region,
      stateKind: 'state',
      stateRegion: modeCfg.name,
      stateCapital: trackCfg.tagline,
      stateHighway: `S${this.sectorIndex}`,
      majorPlace: `Lap ${this.lap}`,
      minorPlace: trackLen > 0 ? `${(trackLen / 1000).toFixed(2)} km` : '—',
      nextStateName: `S${(this.sectorIndex % 3) + 1}`,
      statesVisitedCount: this.lap,
      surfaceHint:
        this.curWetRoad > 0.35
          ? 'Damp Tarmac · Watch Braking Points'
          : 'Rubbered Racing Groove · Peak Grip',
      seasonPreference: this.seasonPreference,
      seasonId: this.currentSeasonId,
      seasonName: SEASON_SPECS[this.currentSeasonId].name,
      seasonHint: `${SEASON_SPECS[this.currentSeasonId].indianName} · ${SEASON_SPECS[this.currentSeasonId].tagline}`,
      weatherPreference: this.weatherPreference,
      activePhenomenon: this.currentPhenomenon,
      phenomenonLabel: PHENOMENON_SPECS[this.currentPhenomenon].name,
      zoneAlert: this.zoneAlert,
      gtaBanner: this.gtaBanner,
      playerRank,
      totalRacers: standings.length,
      rivalsAhead,
      rivalsBehind,
      standings,
      dayTime: this.getDayTimeInfo(),
      wrongSideWarning: false,
      chowkWarning: false,
      cattleWarning: false,
      speedBreakerWarning: false,
      lastEventText: this.lastEventText,
      lastEventTone: this.lastEventTone,
      runOutcome: this.lastRunOutcome,
      muted: this.audio.isMuted(),
      webglError: this.webglError,
      lap: this.lap,
      totalLaps: this.totalLaps,
      lapTimeSec: this.lapTimeSec,
      bestLapTimeSec: this.bestLapTimeSec,
      lastLapTimeSec: this.lastLapTimeSec,
      sectorIndex: this.sectorIndex,
      sectorTimesSec: [this.sectorTimesSec[0], this.sectorTimesSec[1], this.sectorTimesSec[2]],
      bestSectorTimesSec: [
        this.bestSectorTimesSec[0],
        this.bestSectorTimesSec[1],
        this.bestSectorTimesSec[2],
      ],
      lapDeltaSec: this.lapDeltaSec,
      tireTempC: Math.round(this.tireTempC),
      tireSlipRatio: this.tireSlipRatio,
      brakeTempRatio: this.brakeTempRatio,
      trackProgressRatio,
      draftStrength: this.draftStrength,
      minimapPath,
      minimapDots,
    };
  }

  private emitHudSnapshot(): void {
    this.onHudUpdate(this.buildHudSnapshot());
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('resize', this.handleResize);
    if (this.renderer?.domElement) {
      this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
      this.renderer.domElement.removeEventListener('webglcontextlost', this.contextLostHandler);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this.contextRestoredHandler);
      this.renderer.domElement.removeEventListener(
        'webglcontextcreationerror',
        this.contextCreationErrorHandler
      );
    }
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);

    this.audio.dispose();
    this.textures?.dispose();
    this.bloomPass?.dispose();
    this.composer?.dispose();
    this.bloomPass = null;
    this.composer = null;

    if (this.scene) {
      this.scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material?.dispose();
        }
      });
    }
    if (this.renderer) {
      const dom = this.renderer.domElement;
      this.renderer.dispose();
      dom.remove();
    }
  }
}
