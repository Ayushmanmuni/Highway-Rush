/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { ControlsHintToast } from './components/ControlsHintToast';
import { GarageOverlay } from './components/GarageOverlay';
import { HowToPlayModal } from './components/HowToPlayModal';
import { MainMenuOverlay } from './components/MainMenuOverlay';
import { PauseAndGameOverModal } from './components/PauseAndGameOverModal';
import { RaceHud } from './components/RaceHud';
import { SettingsModal } from './components/SettingsModal';
import { START_HOUR_24, TIME_ATTACK_DURATION_SEC, getStageTargetMeters } from './game/constants';
import {
  clearSavedMusicTrack,
  CustomMusicPlayer,
  CustomMusicState,
  loadSavedMusicTrack,
  loadSavedMusicVolume,
  saveMusicTrackFile,
} from './game/customMusic';
import { HighwayEngine } from './game/HighwayEngine';
import { GameSettings, loadGameSettings, saveGameSettings } from './game/settings';
import {
  loadPersonalRecords,
  purchaseBikeUpgrade,
  savePersonalRecords,
  selectOrUnlockLivery,
  settleRunProgress,
  updatePreferredBike,
  updatePreferredMode,
  updatePreferredSeason,
  updatePreferredWeather,
} from './game/storage';
import {
  BikeClassId,
  GameMode,
  HudSnapshot,
  LiveryId,
  PersonalRecords,
  RunOutcome,
  SeasonPreference,
  TouchInputState,
  UpgradeStatKey,
  WeatherPhenomenonId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'menu',
  showroomOpen: false,
  gameMode: 'stage',
  careerStage: 1,
  targetDistanceMeters: getStageTargetMeters(1),
  timeRemainingSec: TIME_ATTACK_DURATION_SEC,
  cameraMode: 'chase',
  selectedBike: 'commuter',
  vehicleCategory: 'bike',
  selectedLivery: 'factory',
  seasonPreference: 'auto',
  seasonId: 'spring',
  seasonName: 'Spring',
  seasonHint: 'Crisp Skies · Peak Grip',
  weatherPreference: 'auto',
  activePhenomenon: 'clear',
  phenomenonLabel: 'Clear Sky',
  speedKmh: 0,
  maxSpeedKmh: 132,
  gear: 1,
  maxGears: 5,
  rpmRatio: 0,
  health: 105,
  maxHealth: 105,
  boostCharge: 35,
  isBoosting: false,
  isDrafting: false,
  score: 0,
  comboCount: 1,
  comboTimerRatio: 0,
  nearMisses: 0,
  lastComboText: null,
  hornCooldownRatio: 0,
  hornCooldownSeconds: 0,
  hornActive: false,
  highBeamCooldownRatio: 0,
  highBeamActive: false,
  distanceMeters: 0,
  peakSpeedKmh: 0,
  overtakes: 0,
  hornYields: 0,
  zoneId: 'national_highway',
  zoneName: 'National Highway',
  biomeId: 'temple_town',
  biomeName: 'Ancient Temple Corridor',
  stateName: 'Odisha',
  stateKind: 'state',
  stateRegion: 'East',
  stateCapital: 'Bhubaneswar',
  stateHighway: 'NH-16',
  majorPlace: 'Konark Sun Temple & Puri Coast',
  minorPlace: 'Jagannath Temple',
  nextStateName: 'Andhra Pradesh',
  statesVisitedCount: 1,
  surfaceHint: 'Smooth Tarmac · Open Horizon',
  zoneAlert: null,
  gtaBanner: null,
  playerRank: 6,
  totalRacers: 6,
  rivalsAhead: null,
  rivalsBehind: null,
  standings: [],
  dayTime: {
    hours24: START_HOUR_24,
    formattedTime: '07:00',
    phaseLabel: 'Dawn',
    isNightMode: false,
    lightFactor: 0,
  },
  wrongSideWarning: false,
  chowkWarning: false,
  cattleWarning: false,
  speedBreakerWarning: false,
  lastEventText: null,
  lastEventTone: 'amber',
  runOutcome: null,
  muted: false,
  webglError: null,
};

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    window.innerWidth < 768
  );
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HighwayEngine | null>(null);
  const musicPlayerRef = useRef<CustomMusicPlayer | null>(null);
  const musicUserPausedRef = useRef(false);
  const startedMovingInRaceRef = useRef(false);

  const [records, setRecords] = useState<PersonalRecords>(() => loadPersonalRecords());
  const [settings, setSettings] = useState<GameSettings>(() => loadGameSettings());
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);

  const [hud, setHud] = useState<HudSnapshot>(() => {
    const recs = loadPersonalRecords();
    return {
      ...INITIAL_HUD,
      selectedBike: recs.preferredBike,
      selectedLivery: recs.bikeLiveries[recs.preferredBike] ?? 'factory',
      gameMode: recs.preferredMode,
      careerStage: recs.careerStage,
      targetDistanceMeters: recs.preferredMode === 'stage' ? getStageTargetMeters(recs.careerStage) : 0,
      seasonPreference: recs.preferredSeason,
      weatherPreference: recs.preferredWeather,
    };
  });

  const [music, setMusic] = useState<CustomMusicState>(() => ({
    hasTrack: false,
    trackName: null,
    isPlaying: false,
    volume: loadSavedMusicVolume(),
    error: null,
  }));
  const [isNewBestDistance, setIsNewBestDistance] = useState(false);
  const [lastRunOutcome, setLastRunOutcome] = useState<RunOutcome | null>(null);
  const [touchOverride, setTouchOverride] = useState<boolean | null>(null);
  const [autoTouch, setAutoTouch] = useState<boolean>(() => detectTouchDevice());

  const computedTouch = settings.controlMode === 'touch' ? true : settings.controlMode === 'keyboard' ? false : autoTouch;
  const touchEnabled = touchOverride ?? computedTouch;

  useEffect(() => {
    const onResize = () => {
      setAutoTouch(detectTouchDevice());
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const player = new CustomMusicPlayer((nextState) => {
      setMusic(nextState);
    });
    musicPlayerRef.current = player;

    let cancelled = false;
    loadSavedMusicTrack().then((saved) => {
      if (!cancelled && saved) {
        player.loadBlobTrack(saved);
      }
    });

    return () => {
      cancelled = true;
      player.dispose();
      musicPlayerRef.current = null;
    };
  }, []);

  // Apply settings to engine when changed
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setSteeringSensitivity(settings.steeringSensitivity);
    engine.setGraphicsQuality(settings.graphicsQuality);
    musicPlayerRef.current?.setVolume(settings.musicVolume * settings.masterVolume);
  }, [settings]);

  useEffect(() => {
    const player = musicPlayerRef.current;
    if (!player) return;
    player.setMuted(hud.muted);

    if (!music.hasTrack) return;

    if (hud.phase === 'racing') {
      const bikeRunning = hud.speedKmh >= 2;
      if (bikeRunning) {
        if (!startedMovingInRaceRef.current) {
          startedMovingInRaceRef.current = true;
          player.seekToStart();
        }
        player.setDucked(false);
        if (!musicUserPausedRef.current && !hud.muted) {
          void player.play();
        } else {
          player.pause();
        }
      } else {
        player.setDucked(false);
        player.pause();
      }
    } else if (hud.phase === 'menu' || hud.phase === 'garage' || hud.phase === 'gameover') {
      startedMovingInRaceRef.current = false;
      player.setDucked(true);
      if (!musicUserPausedRef.current && !hud.muted) {
        void player.play();
      } else {
        player.pause();
      }
    } else {
      player.pause();
    }
  }, [hud.muted, hud.phase, hud.speedKmh, music.hasTrack]);

  // Keyboard shortcut listener for Esc / P to pause/resume
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (hud.phase === 'racing' || hud.phase === 'paused') {
          engineRef.current?.togglePause();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hud.phase]);

  // Browser autoplay unlock
  useEffect(() => {
    if (
      !music.hasTrack ||
      music.isPlaying ||
      musicUserPausedRef.current ||
      hud.muted ||
      hud.phase === 'racing'
    ) {
      return;
    }

    const unlock = () => {
      const player = musicPlayerRef.current;
      if (!player || musicUserPausedRef.current || hud.muted) return;
      player.setDucked(true);
      void player.play();
    };

    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [hud.muted, hud.phase, music.hasTrack, music.isPlaying]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const recs = loadPersonalRecords();
    const engine = new HighwayEngine(
      container,
      recs.preferredBike,
      (snapshot) => {
        setHud(snapshot);
      },
      (finalSnap, status) => {
        const result = settleRunProgress(finalSnap, status);
        setIsNewBestDistance(result.isNewBestDistance);
        setLastRunOutcome(result.outcome);
        setRecords(result.records);
        engine.setCareerStage(result.records.careerStage);
        engine.setRunOutcome(result.outcome);
      }
    );
    engine.setSeasonPreference(recs.preferredSeason);
    engine.setWeatherPhenomenon(recs.preferredWeather);
    engine.setGameMode(recs.preferredMode, recs.careerStage);
    engine.setBikeUpgrades(recs.bikeUpgrades);
    engine.setBikeLiveries(recs.bikeLiveries);
    engine.setSteeringSensitivity(settings.steeringSensitivity);
    engine.setGraphicsQuality(settings.graphicsQuality);

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectBike = (bikeId: BikeClassId) => {
    const updated = updatePreferredBike(bikeId);
    setRecords(updated);
    engineRef.current?.selectBike(bikeId);
  };

  const handleSelectMode = (mode: GameMode) => {
    const updated = updatePreferredMode(mode);
    setRecords(updated);
    engineRef.current?.setGameMode(mode, updated.careerStage);
  };

  const handleSelectSeason = (season: SeasonPreference) => {
    const updated = updatePreferredSeason(season);
    setRecords(updated);
    engineRef.current?.setSeasonPreference(season);
  };

  const handleSelectWeather = (weather: WeatherPhenomenonId) => {
    const updated = updatePreferredWeather(weather);
    setRecords(updated);
    engineRef.current?.setWeatherPhenomenon(weather);
  };

  const handleToggleShowroom = (open: boolean) => {
    engineRef.current?.setShowroomOpen(open);
  };

  const handlePurchaseUpgrade = (bikeId: BikeClassId, stat: UpgradeStatKey) => {
    const { records: updated, upgraded } = purchaseBikeUpgrade(bikeId, stat);
    setRecords(updated);
    if (upgraded) {
      engineRef.current?.setBikeUpgrades(updated.bikeUpgrades);
    }
  };

  const handleSelectLivery = (bikeId: BikeClassId, liveryId: LiveryId) => {
    const { records: updated, applied } = selectOrUnlockLivery(bikeId, liveryId);
    setRecords(updated);
    if (applied) {
      engineRef.current?.setBikeLiveries(updated.bikeLiveries);
    }
  };

  const handleStartRace = () => {
    setIsNewBestDistance(false);
    setLastRunOutcome(null);
    startedMovingInRaceRef.current = false;
    musicUserPausedRef.current = false;
    musicPlayerRef.current?.pause();
    musicPlayerRef.current?.seekToStart();
    musicPlayerRef.current?.setDucked(false);
    engineRef.current?.startRace();
  };

  const handleToggleMute = () => {
    engineRef.current?.setMuted(!hud.muted);
  };

  const handleToggleCamera = () => {
    engineRef.current?.toggleCameraMode();
  };

  const handleTogglePause = () => {
    engineRef.current?.togglePause();
  };

  const handleReturnToGarage = (openShowroom = false) => {
    startedMovingInRaceRef.current = false;
    musicPlayerRef.current?.setDucked(true);
    engineRef.current?.setShowroomOpen(openShowroom);
    engineRef.current?.returnToGarage();
  };

  const handleReturnToMainMenu = () => {
    startedMovingInRaceRef.current = false;
    musicPlayerRef.current?.setDucked(true);
    engineRef.current?.returnToMainMenu();
  };

  const handleResetHighScore = () => {
    const fresh: PersonalRecords = {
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
      preferredSeason: 'auto',
      preferredWeather: 'auto',
      bikeUpgrades: records.bikeUpgrades,
      bikeLiveries: records.bikeLiveries,
      unlockedLiveries: ['factory'],
      missions: records.missions,
    };
    savePersonalRecords(fresh);
    setRecords(fresh);
  };

  const handleHorn = () => {
    engineRef.current?.triggerHorn();
  };

  const handleHighBeam = () => {
    engineRef.current?.triggerHighBeamFlash();
  };

  const handleTouchChange = (partial: Partial<TouchInputState>) => {
    engineRef.current?.setTouchInput(partial);
  };

  const handleUploadMusic = async (file: File) => {
    const player = musicPlayerRef.current;
    if (!player) return;
    musicUserPausedRef.current = false;
    try {
      const saved = await saveMusicTrackFile(file);
      player.loadBlobTrack(saved);
    } catch {
      player.loadBlobTrack({
        name: file.name,
        type: file.type || 'audio/mpeg',
        blob: file,
        updatedAt: Date.now(),
      });
    }
    if (hud.phase === 'racing') {
      player.setDucked(false);
      if (hud.speedKmh >= 2 && !hud.muted) {
        startedMovingInRaceRef.current = true;
        void player.play();
      }
    } else if (!hud.muted && hud.phase !== 'paused') {
      player.setDucked(true);
      void player.play();
    }
  };

  const handleToggleMusicPlay = () => {
    const player = musicPlayerRef.current;
    if (!player) return;
    if (music.isPlaying) {
      musicUserPausedRef.current = true;
      player.pause();
    } else {
      musicUserPausedRef.current = false;
      player.setDucked(hud.phase !== 'racing');
      void player.play();
    }
  };

  const handleChangeMusicVolume = (vol: number) => {
    const next = { ...settings, musicVolume: vol };
    setSettings(next);
    saveGameSettings(next);
    musicPlayerRef.current?.setVolume(vol * settings.masterVolume);
  };

  const handleClearMusic = async () => {
    musicUserPausedRef.current = false;
    startedMovingInRaceRef.current = false;
    musicPlayerRef.current?.clear();
    await clearSavedMusicTrack();
  };

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-slate-950 select-none touch-none"
      style={{ touchAction: 'none', userSelect: 'none', overscrollBehavior: 'none' }}
    >
      {/* Isolated WebGL Viewport */}
      <div ref={mountRef} className="fixed inset-0 h-full w-full" />

      {hud.webglError ? (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/95 p-6">
          <div className="max-w-md p-6 text-center">
            <h1 className="font-[family-name:var(--font-display)] text-xl font-bold text-white">
              3D Graphics Unavailable
            </h1>
            <p className="mt-2 text-sm text-slate-300">{hud.webglError}</p>
          </div>
        </div>
      ) : null}

      {/* Main Menu Overlay */}
      {hud.phase === 'menu' && (
        <MainMenuOverlay
          records={records}
          onPlay={handleStartRace}
          onOpenGarage={() => {
            engineRef.current?.setShowroomOpen(true);
            engineRef.current?.openGarageFromMenu();
          }}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenHowToPlay={() => setIsHowToPlayOpen(true)}
        />
      )}

      {/* Garage / Bike Select Overlay */}
      {hud.phase === 'garage' && (
        <GarageOverlay
          showroomOpen={hud.showroomOpen}
          selectedBike={hud.selectedBike}
          selectedSeason={hud.seasonPreference}
          selectedWeather={hud.weatherPreference}
          activePhenomenonLabel={hud.phenomenonLabel}
          records={records}
          muted={hud.muted}
          touchEnabled={touchEnabled}
          music={music}
          onToggleShowroom={handleToggleShowroom}
          onSelectBike={handleSelectBike}
          onSelectMode={handleSelectMode}
          onSelectSeason={handleSelectSeason}
          onSelectWeather={handleSelectWeather}
          onPurchaseUpgrade={handlePurchaseUpgrade}
          onSelectLivery={handleSelectLivery}
          onStartRace={handleStartRace}
          onToggleMute={handleToggleMute}
          onToggleTouch={() => setTouchOverride(!touchEnabled)}
          onUploadMusic={handleUploadMusic}
          onToggleMusicPlay={handleToggleMusicPlay}
          onChangeMusicVolume={handleChangeMusicVolume}
          onClearMusic={handleClearMusic}
        />
      )}

      {/* Active Race HUD */}
      {(hud.phase === 'racing' || hud.phase === 'paused') && (
        <>
          <RaceHud
            hud={hud}
            topMission={records.missions[0] ?? null}
            touchEnabled={touchEnabled}
            onTogglePause={handleTogglePause}
            onToggleMute={handleToggleMute}
            onToggleCamera={handleToggleCamera}
            onHorn={handleHorn}
            onHighBeam={handleHighBeam}
            onTouchChange={handleTouchChange}
          />
          <ControlsHintToast phase={hud.phase} touchEnabled={touchEnabled} />
        </>
      )}

      {/* Pause & Game Over Modal */}
      <PauseAndGameOverModal
        hud={hud}
        records={records}
        isNewBestDistance={isNewBestDistance}
        runOutcome={lastRunOutcome}
        music={music}
        onResume={handleTogglePause}
        onRestart={handleStartRace}
        onGarage={handleReturnToGarage}
        onMainMenu={handleReturnToMainMenu}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onUploadMusic={handleUploadMusic}
        onToggleMusicPlay={handleToggleMusicPlay}
        onChangeMusicVolume={handleChangeMusicVolume}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        settings={settings}
        onUpdateSettings={(newSet) => {
          setSettings(newSet);
          saveGameSettings(newSet);
        }}
        onResetHighScore={handleResetHighScore}
        onClose={() => setIsSettingsOpen(false)}
      />

      {/* How To Play Modal */}
      <HowToPlayModal
        isOpen={isHowToPlayOpen}
        onClose={() => setIsHowToPlayOpen(false)}
      />
    </div>
  );
}
