import { BIKE_ORDER, BIKE_SPECS } from './constants';
import {
  BikeClassId,
  BikeSpec,
  GameMode,
  ModeConfig,
  TrackConfig,
  TrackId,
} from './types';

export const MODES: ModeConfig[] = [
  {
    id: 'stage',
    name: 'Circuit GP',
    shortTag: '3-Lap Championship',
    tagline: 'Finish top 3 across 3 full circuit laps to unlock higher stages & ₹ bonus',
    description:
      'Wheel-to-wheel 3-lap championship against slipstreaming AI rivals. Hold the apex and win podium rewards.',
    defaultLaps: 3,
  },
  {
    id: 'endless',
    name: 'Track Day Rush',
    shortTag: 'Endurance Hotlaps',
    tagline: 'Unlimited laps · Every 1.5 km checkpoint restores chassis armor & Nitro',
    description:
      'Non-stop endurance lapping across the circuit with rolling rival packs and 1.5 km sector repair checkpoints.',
    defaultLaps: 0,
  },
  {
    id: 'time_attack',
    name: '90s Time Attack',
    shortTag: 'Timed Sprint',
    tagline: 'Set blistering lap deltas and clean overtakes before the 90s clock expires',
    description:
      '90-second flat-out sprint for peak speed, live sector splits, and overtake combo multipliers.',
    defaultLaps: 0,
  },
];

export const TRACKS: TrackConfig[] = [
  {
    id: 'national_highway_circuit',
    name: 'National Highway Circuit',
    shortName: 'NH-48 GP',
    region: 'Delhi – Jaipur Express Ring',
    tagline: 'High-speed 4-lane GP expressway with sweeping chicanes & long slipstream straight',
    description:
      'Wide fast-flowing tarmac built for 250+ km/h drafting battles, banked Parabolica sweepers, and heavy braking hairpins.',
    difficulty: 'Fast',
    roadHalfWidth: 7.8,
    barrierHalfWidth: 11.2,
    asphaltHex: 0x252931,
    groundHex: 0x2d3c28,
    curbPrimaryHex: 0xdc2626,
    curbSecondaryHex: 0xf1f5f9,
    treeTintHex: 0x264b25,
    hasCoastalWater: false,
    hasMountains: false,
    controlPoints: [
      [0, 0, 160],
      [0, 0, 0],
      [0, 0, -340],
      [96, 3.5, -535],
      [275, 11.5, -575],
      [445, 16.0, -445],
      [465, 15.5, -245],
      [335, 11.5, -110],
      [470, 8.5, 45],
      [485, 4.5, 260],
      [310, 2.0, 385],
      [115, 0.5, 345],
      [8, 0, 285],
    ],
  },
  {
    id: 'mountain_ghat_switchbacks',
    name: 'Mountain Ghat Switchbacks',
    shortName: 'Western Ghats',
    region: 'Sahyadri Alpine Ridge',
    tagline: 'Technical hill-climb circuit with +28m elevation gain, banked hairpins & forest ridge',
    description:
      'Narrower mountain tarmac climbing into misty ridge switchbacks before plunging through high-G compression curves.',
    difficulty: 'Technical',
    roadHalfWidth: 6.9,
    barrierHalfWidth: 10.1,
    asphaltHex: 0x272a30,
    groundHex: 0x283823,
    curbPrimaryHex: 0xea580c,
    curbSecondaryHex: 0xf8fafc,
    treeTintHex: 0x1e4620,
    hasCoastalWater: false,
    hasMountains: true,
    controlPoints: [
      [0, 0, 150],
      [0, 0, 0],
      [0, 0, -295],
      [78, 8.0, -460],
      [225, 21.0, -495],
      [350, 27.5, -365],
      [230, 24.0, -245],
      [385, 19.5, -125],
      [460, 13.0, 35],
      [325, 6.5, 175],
      [420, 4.0, 310],
      [240, 1.5, 380],
      [68, 0.2, 315],
      [6, 0, 255],
    ],
  },
  {
    id: 'coastal_bay_gp',
    name: 'Coastal Bay GP',
    shortName: 'Konkan Coast',
    region: 'Arabian Seafront Promenade',
    tagline: 'Flowing seaside GP loop with double-apex bay curves, ocean breeze & golden sand verges',
    description:
      'Scenic coastal circuit hugging the Arabian Sea shoreline with wide runoffs, rhythm S-bends, and fast harbour straights.',
    difficulty: 'Balanced',
    roadHalfWidth: 7.4,
    barrierHalfWidth: 10.8,
    asphaltHex: 0x262c34,
    groundHex: 0x45442d,
    curbPrimaryHex: 0x0284c7,
    curbSecondaryHex: 0xf8fafc,
    treeTintHex: 0x2d5a27,
    hasCoastalWater: true,
    hasMountains: false,
    controlPoints: [
      [0, 0, 155],
      [0, 0, 0],
      [0, 0, -320],
      [118, 1.5, -485],
      [310, 4.0, -495],
      [465, 5.5, -350],
      [425, 4.0, -145],
      [525, 3.0, 35],
      [475, 2.0, 245],
      [295, 1.0, 365],
      [125, 0.5, 305],
      [12, 0, 260],
    ],
  },
];

export interface BikeCatalogEntry extends BikeSpec {
  unlockCost: number;
  starter: boolean;
}

export const BIKES: BikeCatalogEntry[] = BIKE_ORDER.map((id) => ({
  ...BIKE_SPECS[id],
  unlockCost: 0,
  starter: true,
}));

export const TRACK_MAP: Record<TrackId, TrackConfig> = TRACKS.reduce(
  (acc, t) => {
    acc[t.id] = t;
    return acc;
  },
  {} as Record<TrackId, TrackConfig>
);

export const MODE_MAP: Record<GameMode, ModeConfig> = MODES.reduce(
  (acc, m) => {
    acc[m.id] = m;
    return acc;
  },
  {} as Record<GameMode, ModeConfig>
);

export function getTrackConfig(id?: TrackId | string | null): TrackConfig {
  if (id && id in TRACK_MAP) {
    return TRACK_MAP[id as TrackId];
  }
  return TRACKS[0];
}

export function getModeConfig(id?: GameMode | string | null): ModeConfig {
  if (id && id in MODE_MAP) {
    return MODE_MAP[id as GameMode];
  }
  return MODES[0];
}

export function getBikeConfig(id?: BikeClassId | string | null): BikeCatalogEntry {
  return BIKES.find((b) => b.id === id) ?? BIKES[0];
}
