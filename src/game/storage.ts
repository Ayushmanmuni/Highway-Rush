import {
  BIKE_ORDER,
  getUpgradeCost,
  LIVERIES,
  STORAGE_KEY,
  UPGRADE_MAX_LEVEL,
  WEATHER_PHENOMENON_ORDER,
} from './constants';
import { TRACKS } from './gameConfig';
import {
  ActiveMission,
  BikeClassId,
  BikeUpgradeLevels,
  GameMode,
  HudSnapshot,
  LiveryId,
  MissionKind,
  PersonalRecords,
  RunOutcome,
  SeasonPreference,
  TrackId,
  UpgradeStatKey,
  WeatherPhenomenonId,
} from './types';

function createInitialUpgrades(): BikeUpgradeLevels {
  return { engine: 0, handling: 0, brakes: 0, armor: 0 };
}

function createAllUpgradesMap(
  raw?: Partial<Record<BikeClassId, BikeUpgradeLevels>>
): Record<BikeClassId, BikeUpgradeLevels> {
  const out = {} as Record<BikeClassId, BikeUpgradeLevels>;
  for (const id of BIKE_ORDER) {
    out[id] = sanitizeUpgrades(raw?.[id]);
  }
  return out;
}

function createAllLiveriesMap(
  raw?: Partial<Record<BikeClassId, LiveryId>>
): Record<BikeClassId, LiveryId> {
  const out = {} as Record<BikeClassId, LiveryId>;
  for (const id of BIKE_ORDER) {
    out[id] = sanitizeLivery(raw?.[id]);
  }
  return out;
}

function makeMission(kind: MissionKind, tier: number): ActiveMission {
  if (kind === 'near_miss') {
    const target = 5 + tier * 4;
    return {
      id: `nm_${tier}`,
      kind,
      title: `Thread ${target} Near-Misses`,
      target,
      progress: 0,
      rewardCredits: 320 + tier * 180,
      tier,
    };
  }
  if (kind === 'overtakes') {
    const target = 14 + tier * 10;
    return {
      id: `ov_${tier}`,
      kind,
      title: `Overtake ${target} Vehicles`,
      target,
      progress: 0,
      rewardCredits: 280 + tier * 160,
      tier,
    };
  }
  if (kind === 'top_speed') {
    const target = Math.min(240, 130 + tier * 18);
    return {
      id: `sp_${tier}`,
      kind,
      title: `Reach ${target} km/h Peak`,
      target,
      progress: 0,
      rewardCredits: 300 + tier * 150,
      tier,
    };
  }
  if (kind === 'stage_wins') {
    const target = 1 + tier;
    return {
      id: `sw_${tier}`,
      kind,
      title: `Place Top 3 in ${target} Stage${target > 1 ? 's' : ''}`,
      target,
      progress: 0,
      rewardCredits: 450 + tier * 240,
      tier,
    };
  }
  const targetKm = 2 + tier * 1;
  return {
    id: `dist_${tier}`,
    kind: 'distance_run',
    title: `Ride ${targetKm} km Total`,
    target: targetKm * 1000,
    progress: 0,
    rewardCredits: 340 + tier * 190,
    tier,
  };
}

function createInitialMissions(): ActiveMission[] {
  return [
    makeMission('near_miss', 0),
    makeMission('overtakes', 0),
    makeMission('stage_wins', 0),
  ];
}

const DEFAULT_RECORDS: PersonalRecords = {
  bestDistanceMeters: 0,
  bestPeakSpeedKmh: 0,
  bestScore: 0,
  bestRank: 6,
  totalOvertakes: 0,
  totalNearMisses: 0,
  totalHornYields: 0,
  totalRuns: 0,
  credits: 500,
  xp: 0,
  careerStage: 1,
  preferredBike: 'commuter',
  preferredMode: 'stage',
  preferredTrack: TRACKS[0].id,
  preferredSeason: 'auto',
  preferredWeather: 'auto',
  bikeUpgrades: createAllUpgradesMap(),
  bikeLiveries: createAllLiveriesMap(),
  unlockedLiveries: ['factory'],
  missions: createInitialMissions(),
};

function sanitizeUpgrades(raw: unknown): BikeUpgradeLevels {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<BikeUpgradeLevels>;
  const clampLv = (v: unknown) =>
    typeof v === 'number' ? Math.max(0, Math.min(UPGRADE_MAX_LEVEL, Math.floor(v))) : 0;
  return {
    engine: clampLv(r.engine),
    handling: clampLv(r.handling),
    brakes: clampLv(r.brakes),
    armor: clampLv(r.armor),
  };
}

function sanitizeLivery(val: unknown): LiveryId {
  if (
    val === 'factory' ||
    val === 'saffron' ||
    val === 'obsidian' ||
    val === 'monsoon' ||
    val === 'alpine'
  ) {
    return val;
  }
  return 'factory';
}

function sanitizeBikeId(val: unknown): BikeClassId {
  if (typeof val === 'string' && BIKE_ORDER.includes(val as BikeClassId)) {
    return val as BikeClassId;
  }
  return 'commuter';
}

function sanitizeWeather(val: unknown): WeatherPhenomenonId {
  if (typeof val === 'string' && WEATHER_PHENOMENON_ORDER.includes(val as WeatherPhenomenonId)) {
    return val as WeatherPhenomenonId;
  }
  return 'auto';
}

function sanitizeTrackId(val: unknown): TrackId {
  if (typeof val === 'string' && TRACKS.some((t) => t.id === val)) {
    return val as TrackId;
  }
  return TRACKS[0].id;
}

export function loadPersonalRecords(): PersonalRecords {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_RECORDS,
        bikeUpgrades: createAllUpgradesMap(),
        bikeLiveries: createAllLiveriesMap(),
        unlockedLiveries: [...DEFAULT_RECORDS.unlockedLiveries],
        missions: createInitialMissions(),
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersonalRecords>;
    const unlocked = Array.isArray(parsed.unlockedLiveries)
      ? Array.from(new Set<LiveryId>(['factory', ...parsed.unlockedLiveries.map(sanitizeLivery)]))
      : ['factory' as LiveryId];
    const missions =
      Array.isArray(parsed.missions) && parsed.missions.length === 3
        ? parsed.missions
        : createInitialMissions();

    return {
      bestDistanceMeters: typeof parsed.bestDistanceMeters === 'number' ? parsed.bestDistanceMeters : 0,
      bestPeakSpeedKmh: typeof parsed.bestPeakSpeedKmh === 'number' ? parsed.bestPeakSpeedKmh : 0,
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      bestRank: typeof parsed.bestRank === 'number' ? parsed.bestRank : 6,
      totalOvertakes: typeof parsed.totalOvertakes === 'number' ? parsed.totalOvertakes : 0,
      totalNearMisses: typeof parsed.totalNearMisses === 'number' ? parsed.totalNearMisses : 0,
      totalHornYields: typeof parsed.totalHornYields === 'number' ? parsed.totalHornYields : 0,
      totalRuns: typeof parsed.totalRuns === 'number' ? parsed.totalRuns : 0,
      credits: typeof parsed.credits === 'number' ? parsed.credits : 500,
      xp: typeof parsed.xp === 'number' ? parsed.xp : 0,
      careerStage: typeof parsed.careerStage === 'number' && parsed.careerStage >= 1 ? parsed.careerStage : 1,
      preferredBike: sanitizeBikeId(parsed.preferredBike),
      preferredMode:
        parsed.preferredMode === 'stage' ||
        parsed.preferredMode === 'endless' ||
        parsed.preferredMode === 'time_attack'
          ? parsed.preferredMode
          : 'stage',
      preferredTrack: sanitizeTrackId(parsed.preferredTrack),
      preferredSeason:
        parsed.preferredSeason === 'auto' ||
        parsed.preferredSeason === 'spring' ||
        parsed.preferredSeason === 'summer' ||
        parsed.preferredSeason === 'monsoon' ||
        parsed.preferredSeason === 'winter'
          ? parsed.preferredSeason
          : 'auto',
      preferredWeather: sanitizeWeather(parsed.preferredWeather),
      bikeUpgrades: createAllUpgradesMap(parsed.bikeUpgrades),
      bikeLiveries: createAllLiveriesMap(parsed.bikeLiveries),
      unlockedLiveries: unlocked,
      missions,
    };
  } catch {
    return {
      ...DEFAULT_RECORDS,
      bikeUpgrades: createAllUpgradesMap(),
      bikeLiveries: createAllLiveriesMap(),
      unlockedLiveries: ['factory'],
      missions: createInitialMissions(),
    };
  }
}

export function savePersonalRecords(records: PersonalRecords): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // ignore storage quota errors
  }
}

export function updatePreferredBike(bike: BikeClassId): PersonalRecords {
  const current = loadPersonalRecords();
  current.preferredBike = bike;
  savePersonalRecords(current);
  return current;
}

export function updatePreferredMode(mode: GameMode): PersonalRecords {
  const current = loadPersonalRecords();
  current.preferredMode = mode;
  savePersonalRecords(current);
  return current;
}

export function updatePreferredTrack(trackId: TrackId): PersonalRecords {
  const current = loadPersonalRecords();
  current.preferredTrack = trackId;
  savePersonalRecords(current);
  return current;
}

export function updatePreferredSeason(season: SeasonPreference): PersonalRecords {
  const current = loadPersonalRecords();
  current.preferredSeason = season;
  savePersonalRecords(current);
  return current;
}

export function updatePreferredWeather(weather: WeatherPhenomenonId): PersonalRecords {
  const current = loadPersonalRecords();
  current.preferredWeather = weather;
  savePersonalRecords(current);
  return current;
}

export function purchaseBikeUpgrade(
  bike: BikeClassId,
  stat: UpgradeStatKey
): { records: PersonalRecords; upgraded: boolean } {
  const current = loadPersonalRecords();
  const level = current.bikeUpgrades[bike][stat];
  if (level >= UPGRADE_MAX_LEVEL) {
    return { records: current, upgraded: false };
  }
  const cost = getUpgradeCost(stat, level);
  if (current.credits < cost) {
    return { records: current, upgraded: false };
  }
  current.credits -= cost;
  current.bikeUpgrades[bike][stat] = level + 1;
  savePersonalRecords(current);
  return { records: current, upgraded: true };
}

export function selectOrUnlockLivery(
  bike: BikeClassId,
  liveryId: LiveryId
): { records: PersonalRecords; applied: boolean } {
  const current = loadPersonalRecords();
  const unlocked = current.unlockedLiveries.includes(liveryId);
  if (!unlocked) {
    const cost = LIVERIES[liveryId].cost;
    if (current.credits < cost) {
      return { records: current, applied: false };
    }
    current.credits -= cost;
    current.unlockedLiveries = [...current.unlockedLiveries, liveryId];
  }
  current.bikeLiveries[bike] = liveryId;
  savePersonalRecords(current);
  return { records: current, applied: true };
}

export function settleRunProgress(
  finalSnap: HudSnapshot,
  status: 'victory' | 'time_up' | 'wrecked'
): { records: PersonalRecords; outcome: RunOutcome; isNewBestDistance: boolean } {
  const current = loadPersonalRecords();
  const isNewBestDistance = finalSnap.distanceMeters > current.bestDistanceMeters;

  const distanceCredits = Math.round(finalSnap.distanceMeters * 0.08);
  const nearMissCredits = finalSnap.nearMisses * 35;
  const overtakeCredits = finalSnap.overtakes * 16;

  let podiumCredits = 0;
  if (status === 'victory') {
    if (finalSnap.playerRank === 1) podiumCredits = 550 + finalSnap.careerStage * 110;
    else if (finalSnap.playerRank === 2) podiumCredits = 360 + finalSnap.careerStage * 75;
    else if (finalSnap.playerRank === 3) podiumCredits = 240 + finalSnap.careerStage * 50;
    else podiumCredits = 140;
  } else if (status === 'time_up') {
    podiumCredits = Math.max(80, (7 - finalSnap.playerRank) * 45);
  }

  let missionCredits = 0;
  const completedMissionTitles: string[] = [];
  const nextMissions: ActiveMission[] = current.missions.map((m) => {
    let added = 0;
    if (m.kind === 'near_miss') added = finalSnap.nearMisses;
    else if (m.kind === 'overtakes') added = finalSnap.overtakes;
    else if (m.kind === 'distance_run') added = finalSnap.distanceMeters;
    else if (m.kind === 'top_speed') {
      const nextProg = Math.max(m.progress, finalSnap.peakSpeedKmh);
      if (nextProg >= m.target) {
        missionCredits += m.rewardCredits;
        completedMissionTitles.push(m.title);
        return makeMission('distance_run', m.tier + 1);
      }
      return { ...m, progress: nextProg };
    } else if (m.kind === 'stage_wins') {
      added = status === 'victory' && finalSnap.playerRank <= 3 ? 1 : 0;
    }

    const updatedProg = m.progress + added;
    if (updatedProg >= m.target) {
      missionCredits += m.rewardCredits;
      completedMissionTitles.push(m.title);
      const nextKind: MissionKind =
        m.kind === 'stage_wins'
          ? 'top_speed'
          : m.kind === 'distance_run'
          ? 'stage_wins'
          : m.kind;
      return makeMission(nextKind, m.tier + 1);
    }
    return { ...m, progress: updatedProg };
  });

  const totalCreditsEarned =
    distanceCredits + nearMissCredits + overtakeCredits + podiumCredits + missionCredits;
  const xpEarned =
    Math.round(finalSnap.distanceMeters * 0.05) +
    finalSnap.nearMisses * 20 +
    finalSnap.overtakes * 8 +
    (status === 'victory' ? 120 : 25);

  const stageWon =
    finalSnap.gameMode === 'stage' && status === 'victory' && finalSnap.playerRank <= 3;

  const updated: PersonalRecords = {
    ...current,
    bestDistanceMeters: Math.max(current.bestDistanceMeters, finalSnap.distanceMeters),
    bestPeakSpeedKmh: Math.max(current.bestPeakSpeedKmh, finalSnap.peakSpeedKmh),
    bestScore: Math.max(current.bestScore, Math.round(finalSnap.score)),
    bestRank: Math.min(current.bestRank, finalSnap.playerRank),
    totalOvertakes: current.totalOvertakes + finalSnap.overtakes,
    totalNearMisses: current.totalNearMisses + finalSnap.nearMisses,
    totalHornYields: current.totalHornYields + finalSnap.hornYields,
    totalRuns: current.totalRuns + 1,
    credits: current.credits + totalCreditsEarned,
    xp: current.xp + xpEarned,
    careerStage: stageWon ? current.careerStage + 1 : current.careerStage,
    preferredBike: finalSnap.selectedBike,
    preferredMode: finalSnap.gameMode,
    preferredSeason: current.preferredSeason,
    preferredWeather: current.preferredWeather,
    missions: nextMissions,
  };

  savePersonalRecords(updated);

  const outcome: RunOutcome = {
    status,
    stageNumber: finalSnap.careerStage,
    targetDistanceMeters: finalSnap.targetDistanceMeters,
    distanceCredits,
    nearMissCredits,
    overtakeCredits,
    podiumCredits,
    missionCredits,
    completedMissionTitles,
    totalCreditsEarned,
    xpEarned,
  };

  return { records: updated, outcome, isNewBestDistance };
}
