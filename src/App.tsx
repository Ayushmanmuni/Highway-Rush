/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { ControlsHintToast } from './components/ControlsHintToast';
import { GarageScreen } from './components/GarageScreen';
import { GameOverScreen } from './components/GameOverScreen';
import { HomeScreen } from './components/HomeScreen';
import { LoadingScreen } from './components/LoadingScreen';
import { ModeSelectScreen } from './components/ModeSelectScreen';
import { PauseOverlay } from './components/PauseOverlay';
import { RaceHud } from './components/RaceHud';
import { SettingsScreen } from './components/SettingsScreen';
import { StatsRecordsModal } from './components/StatsRecordsModal';
import { START_HOUR_24, TIME_ATTACK_DURATION_SEC, getStageTargetMeters } from './game/constants';
import { BIKES, MODES, TRACKS, getBikeConfig, getModeConfig, getTrackConfig } from './game/gameConfig';
import {
  CustomMusicPlayer,
  CustomMusicState,
  clearSavedMusicTrack,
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
  updatePreferredTrack,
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
  TrackId,
  UpgradeStatKey,
  WeatherPhenomenonId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'garage',
  showroomOpen: false,
  gameMode: MODES[0].id,
  trackId: TRACKS[0].id,
  trackName: TRACKS[0].name,
  countdownSec: 0,
  countdownLabel: null,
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
  biomeId: 'desert',
  biomeName: 'Thar Desert',
  stateName: 'Maharashtra',
  stateKind: 'state',
  stateRegion: 'West India',
  stateCapital: 'Mumbai',
  stateHighway: 'NH-48',
  majorPlace: 'Pune Expressway',
  minorPlace: 'Lonavala Ghat',
  nextStateName: 'Karnataka',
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
  lap: 1,
  totalLaps: 3,
  lapTimeSec: 0,
  bestLapTimeSec: null,
  lastLapTimeSec: null,
  sectorIndex: 1,
  sectorTimesSec: [null, null, null],
  bestSectorTimesSec: [null, null, null],
  lapDeltaSec: null,
  tireTempC: 72,
  tireSlipRatio: 0,
  brakeTempRatio: 0,
  trackProgressRatio: 0,
  draftStrength: 0,
  minimapPath: '',
  minimapDots: [],
};

type AppScreen = 'loading' | 'home' | 'garage' | 'modes' | 'settings' | 'stats' | 'playing' | 'paused' | 'gameover';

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

  const [records, setRecords] = useState<PersonalRecords>(() => loadPersonalRecords());
  const [settings, setSettings] = useState<GameSettings>(() => loadGameSettings());
  const [appScreen, setAppScreen] = useState<AppScreen>('loading');
  const [settingsReturnTo, setSettingsReturnTo] = useState<'home' | 'paused'>('home');
  const [customColor, setCustomColor] = useState<number | null>(null);
  const [fpsValue, setFpsValue] = useState<number>(60);
  const [dismissWebglError, setDismissWebglError] = useState(false);
  const [engineRetryKey, setEngineRetryKey] = useState(0);

  const [hud, setHud] = useState<HudSnapshot>(() => {
    const recs = loadPersonalRecords();
    const tCfg = getTrackConfig(recs.preferredTrack);
    return {
      ...INITIAL_HUD,
      selectedBike: recs.preferredBike,
      selectedLivery: recs.bikeLiveries[recs.preferredBike] ?? 'factory',
      gameMode: recs.preferredMode,
      trackId: tCfg.id,
      trackName: tCfg.name,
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
  const [autoTouch, setAutoTouch] = useState<boolean>(() => detectTouchDevice());

  const touchEnabled =
    settings.controlMode === 'touch' ? true : settings.controlMode === 'keyboard' ? false : autoTouch;

  useEffect(() => {
    const onResize = () => setAutoTouch(detectTouchDevice());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const player = new CustomMusicPlayer((nextState) => setMusic(nextState));
    musicPlayerRef.current = player;
    let cancelled = false;
    loadSavedMusicTrack().then((saved) => {
      if (!cancelled && saved) player.loadBlobTrack(saved);
    });
    return () => {
      cancelled = true;
      player.dispose();
      musicPlayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setSteeringSensitivity(settings.steeringSensitivity);
    engine.setShadowsEnabled(settings.shadows);
    engine.setGraphicsQuality(settings.graphicsQuality);
    engine.setAudioMix(settings.masterVolume, settings.sfxVolume);
    engine.setMusicMix(
      settings.musicEnabled,
      settings.musicVolume * settings.masterVolume,
      music.hasTrack,
      appScreen === 'playing'
    );
    const player = musicPlayerRef.current;
    if (player) {
      player.setVolume(settings.musicVolume * settings.masterVolume);
      player.setMuted(hud.muted || !settings.musicEnabled);
      player.setDucked(appScreen !== 'playing');
    }
  }, [settings, hud.muted, music.hasTrack, appScreen]);

  // Live FPS meter only when enabled and racing
  useEffect(() => {
    if (!settings.showFps || appScreen !== 'playing') return;
    let rafId = 0;
    let frames = 0;
    let lastSample = performance.now();
    const tick = (now: number) => {
      frames++;
      if (now - lastSample >= 500) {
        setFpsValue(Math.round((frames * 1000) / (now - lastSample)));
        frames = 0;
        lastSample = now;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [settings.showFps, appScreen]);

  // Sync engine phase with appScreen (respecting settings sub-view when paused)
  useEffect(() => {
    if (hud.phase === 'racing') {
      setAppScreen('playing');
    } else if (hud.phase === 'paused') {
      setAppScreen((prev) => (prev === 'settings' ? 'settings' : 'paused'));
    } else if (hud.phase === 'gameover') {
      setAppScreen('gameover');
    }
  }, [hud.phase]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    if (engineRef.current) return;

    const recs = loadPersonalRecords();
    const initialSettings = loadGameSettings();
    const engine = new HighwayEngine(
      container,
      recs.preferredBike,
      (snapshot) => setHud(snapshot),
      (finalSnap, status) => {
        const result = settleRunProgress(finalSnap, status);
        setIsNewBestDistance(result.isNewBestDistance);
        setLastRunOutcome(result.outcome);
        setRecords(result.records);
        engine.setCareerStage(result.records.careerStage);
        engine.setRunOutcome(result.outcome);
      },
      initialSettings.graphicsQuality,
      initialSettings.shadows
    );
    engine.setSeasonPreference(recs.preferredSeason);
    engine.setWeatherPhenomenon(recs.preferredWeather);
    engine.setGameMode(recs.preferredMode, recs.careerStage);
    engine.setTrack(recs.preferredTrack);
    engine.setBikeUpgrades(recs.bikeUpgrades);
    engine.setBikeLiveries(recs.bikeLiveries);
    engine.setSteeringSensitivity(initialSettings.steeringSensitivity);
    engine.setShadowsEnabled(initialSettings.shadows);
    engine.setGraphicsQuality(initialSettings.graphicsQuality);
    engine.setAudioMix(initialSettings.masterVolume, initialSettings.sfxVolume);
    engine.setMusicMix(
      initialSettings.musicEnabled,
      initialSettings.musicVolume * initialSettings.masterVolume,
      false,
      false
    );

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [engineRetryKey]);

  const handleSelectBike = (bikeId: BikeClassId) => {
    const updated = updatePreferredBike(bikeId);
    setRecords(updated);
    setCustomColor(null);
    engineRef.current?.selectBike(bikeId);
  };

  const handleStartRaceWithSetup = (
    mode: GameMode,
    trackId: TrackId,
    timeOfDay: number,
    season: SeasonPreference,
    weather: WeatherPhenomenonId
  ) => {
    engineRef.current?.unlockAudio();
    updatePreferredMode(mode);
    updatePreferredTrack(trackId);
    updatePreferredSeason(season);
    const updated = updatePreferredWeather(weather);
    setRecords(updated);
    engineRef.current?.setGameMode(mode, updated.careerStage);
    engineRef.current?.setTrack(trackId);
    engineRef.current?.setPreferredTimeOfDay(timeOfDay);
    engineRef.current?.setSeasonPreference(season);
    engineRef.current?.setWeatherPhenomenon(weather);
    setIsNewBestDistance(false);
    setLastRunOutcome(null);
    if (musicPlayerRef.current && music.hasTrack && settings.musicEnabled && !hud.muted) {
      musicPlayerRef.current.seekToStart();
      musicPlayerRef.current.setDucked(false);
      musicPlayerRef.current.play();
    } else {
      musicPlayerRef.current?.pause();
    }
    if (hud.webglError) {
      setDismissWebglError(false);
      return;
    }
    engineRef.current?.startRace();
    setAppScreen('playing');
  };

  const handleRetryRace = () => {
    engineRef.current?.unlockAudio();
    setIsNewBestDistance(false);
    setLastRunOutcome(null);
    if (musicPlayerRef.current && music.hasTrack && settings.musicEnabled && !hud.muted) {
      musicPlayerRef.current.seekToStart();
      musicPlayerRef.current.setDucked(false);
      musicPlayerRef.current.play();
    } else {
      musicPlayerRef.current?.pause();
    }
    engineRef.current?.startRace();
    setAppScreen('playing');
  };

  const handleToggleMusicEnabled = () => {
    engineRef.current?.unlockAudio();
    const nextEnabled = !settings.musicEnabled;
    const updated = { ...settings, musicEnabled: nextEnabled };
    setSettings(updated);
    saveGameSettings(updated);
    if (musicPlayerRef.current && music.hasTrack) {
      musicPlayerRef.current.setMuted(hud.muted || !nextEnabled);
      if (nextEnabled && !hud.muted) {
        musicPlayerRef.current.play();
      } else {
        musicPlayerRef.current.pause();
      }
    }
  };

  const handleUploadMusic = (file: File) => {
    engineRef.current?.unlockAudio();
    saveMusicTrackFile(file).then((saved) => {
      musicPlayerRef.current?.loadBlobTrack(saved);
      const updated = { ...settings, musicEnabled: true };
      setSettings(updated);
      saveGameSettings(updated);
      musicPlayerRef.current?.setMuted(hud.muted);
      musicPlayerRef.current?.setVolume(updated.musicVolume * updated.masterVolume);
      musicPlayerRef.current?.play();
    });
  };

  const handleToggleCustomMusicPlay = () => {
    engineRef.current?.unlockAudio();
    musicPlayerRef.current?.togglePlay();
  };

  const handleClearCustomMusic = () => {
    clearSavedMusicTrack();
    musicPlayerRef.current?.clear();
  };

  const handleToggleMute = () => {
    engineRef.current?.unlockAudio();
    engineRef.current?.setMuted(!hud.muted);
  };

  const handleToggleCamera = () => {
    engineRef.current?.toggleCameraMode();
  };

  const handleTogglePause = () => {
    engineRef.current?.unlockAudio();
    engineRef.current?.togglePause();
  };

  const handleReturnToHome = () => {
    musicPlayerRef.current?.setDucked(true);
    engineRef.current?.returnToMainMenu();
    setAppScreen('home');
  };

  const handleOpenGarage = () => {
    engineRef.current?.unlockAudio();
    engineRef.current?.openGarageFromMenu();
    setAppScreen('garage');
  };

  const handleCloseGarage = () => {
    engineRef.current?.returnToMainMenu();
    setAppScreen('home');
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
      preferredMode: MODES[0].id,
      preferredTrack: TRACKS[0].id,
      preferredSeason: 'auto',
      preferredWeather: 'auto',
      bikeUpgrades: records.bikeUpgrades,
      bikeLiveries: records.bikeLiveries,
      unlockedLiveries: ['factory'],
      missions: records.missions,
    };
    savePersonalRecords(fresh);
    setRecords(fresh);
    engineRef.current?.selectBike('commuter');
    engineRef.current?.setTrack(TRACKS[0].id);
    engineRef.current?.setCareerStage(1);
  };

  const handleHorn = () => engineRef.current?.triggerHorn();
  const handleHighBeam = () => engineRef.current?.triggerHighBeamFlash();
  const handleTouchChange = (partial: Partial<TouchInputState>) => engineRef.current?.setTouchInput(partial);

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-[#0b0d11] select-none touch-none"
      style={{ touchAction: 'none', userSelect: 'none', overscrollBehavior: 'none' }}
    >
      {/* 3D WebGL Viewport */}
      <div ref={mountRef} className="fixed inset-0 h-full w-full" />

      {hud.webglError && !dismissWebglError ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0d12]/88 p-6 text-white backdrop-blur-sm">
          <div className="max-w-md nitro-chamfer border border-red-500/40 bg-[#141822] p-6 text-center shadow-2xl">
            <h1 className="font-display text-xl font-bold uppercase tracking-wider text-red-400">
              3D Graphics Unavailable
            </h1>
            <p className="mt-2 text-sm text-slate-300">{hud.webglError}</p>
            <div className="mt-5 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setDismissWebglError(false);
                  setEngineRetryKey((k) => k + 1);
                }}
                className="cursor-pointer rounded bg-amber-500 px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-950 transition hover:bg-amber-400"
              >
                Retry 3D
              </button>
              <button
                type="button"
                onClick={() => setDismissWebglError(true)}
                className="cursor-pointer rounded border border-slate-600 bg-slate-800/80 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-slate-200 transition hover:bg-slate-700"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {hud.webglError && dismissWebglError ? (
        <button
          type="button"
          onClick={() => setDismissWebglError(false)}
          className="fixed right-3 top-3 z-50 cursor-pointer rounded border border-red-500/40 bg-[#141822]/90 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-red-300 backdrop-blur-sm transition hover:border-red-400 hover:text-white"
        >
          3D Off · Retry
        </button>
      ) : null}

      {/* 1. Loading Screen */}
      {appScreen === 'loading' && (
        <LoadingScreen onComplete={() => setAppScreen('home')} />
      )}

      {/* 2. Home Screen */}
      {appScreen === 'home' && (
        <HomeScreen
          currentBike={getBikeConfig(records.preferredBike)}
          currentTrack={getTrackConfig(records.preferredTrack)}
          currentMode={getModeConfig(records.preferredMode)}
          coins={records.credits}
          xp={records.xp}
          careerStage={records.careerStage}
          bestDistance={records.bestDistanceMeters}
          musicEnabled={settings.musicEnabled}
          onToggleMusic={handleToggleMusicEnabled}
          onPlay={() => {
            handleStartRaceWithSetup(
              records.preferredMode,
              records.preferredTrack,
              -1,
              records.preferredSeason,
              records.preferredWeather
            );
          }}
          onModes={() => {
            engineRef.current?.unlockAudio();
            setAppScreen('modes');
          }}
          onGarage={handleOpenGarage}
          onSettings={() => {
            engineRef.current?.unlockAudio();
            setSettingsReturnTo('home');
            setAppScreen('settings');
          }}
          onStats={() => setAppScreen('stats')}
        />
      )}

      {/* 3. Garage Screen */}
      {appScreen === 'garage' && (
        <GarageScreen
          currentBikeId={records.preferredBike}
          coins={records.credits}
          unlockedBikes={BIKES.filter((b) => b.starter).map((b) => b.id)}
          bikeUpgrades={records.bikeUpgrades}
          currentLivery={records.bikeLiveries[records.preferredBike] ?? 'factory'}
          unlockedLiveries={records.unlockedLiveries}
          customColor={customColor}
          onSelectBike={handleSelectBike}
          onUnlockBike={(id, cost) => {
            if (records.credits >= cost) {
              const updated = { ...records, credits: records.credits - cost };
              setRecords(updated);
              savePersonalRecords(updated);
              handleSelectBike(id);
            }
          }}
          onUpgrade={(id, stat: UpgradeStatKey) => {
            const result = purchaseBikeUpgrade(id, stat);
            setRecords(result.records);
            engineRef.current?.setBikeUpgrades(result.records.bikeUpgrades);
          }}
          onSelectLivery={(livery: LiveryId) => {
            setCustomColor(null);
            const res = selectOrUnlockLivery(records.preferredBike, livery);
            setRecords(res.records);
            engineRef.current?.setBikeLiveries(res.records.bikeLiveries);
          }}
          onSelectColor={(color) => {
            setCustomColor(color);
            engineRef.current?.setCustomColor(color);
          }}
          onBack={handleCloseGarage}
        />
      )}

      {/* 4. Mode Select Screen */}
      {appScreen === 'modes' && (
        <ModeSelectScreen
          initialMode={records.preferredMode}
          initialTrack={records.preferredTrack}
          initialSeason={records.preferredSeason}
          initialWeather={records.preferredWeather}
          careerStage={records.careerStage}
          currentBike={getBikeConfig(records.preferredBike)}
          onStartRace={handleStartRaceWithSetup}
          onBack={() => setAppScreen('home')}
        />
      )}

      {/* 5. Settings Screen */}
      {appScreen === 'settings' && (
        <SettingsScreen
          settings={settings}
          musicState={music}
          onUpdateSettings={(newSet) => {
            engineRef.current?.unlockAudio();
            const updated = { ...settings, ...newSet };
            setSettings(updated);
            saveGameSettings(updated);
          }}
          onUploadMusic={handleUploadMusic}
          onToggleMusicPlay={handleToggleCustomMusicPlay}
          onClearMusic={handleClearCustomMusic}
          onResetHighScore={handleResetHighScore}
          onBack={() => setAppScreen(settingsReturnTo)}
        />
      )}

      {/* 6. Stats & Records Screen */}
      {appScreen === 'stats' && (
        <StatsRecordsModal
          bestDistance={records.bestDistanceMeters}
          topSpeedEver={records.bestPeakSpeedKmh}
          totalNearMisses={records.totalNearMisses}
          totalCoinsEarned={records.credits}
          bestScore={records.bestScore}
          bestRank={records.bestRank}
          totalOvertakes={records.totalOvertakes}
          totalRuns={records.totalRuns}
          careerStage={records.careerStage}
          onBack={() => setAppScreen('home')}
        />
      )}

      {/* 7. Playing / Race HUD */}
      {appScreen === 'playing' && (
        <>
          <RaceHud
            hud={hud}
            topMission={records.missions[0] ?? null}
            touchEnabled={touchEnabled}
            speedUnit={settings.speedUnit}
            showFps={settings.showFps}
            fpsValue={fpsValue}
            musicEnabled={settings.musicEnabled}
            onToggleMusic={handleToggleMusicEnabled}
            onTogglePause={handleTogglePause}
            onToggleMute={handleToggleMute}
            onToggleCamera={handleToggleCamera}
            onHorn={handleHorn}
            onHighBeam={handleHighBeam}
            onTouchChange={handleTouchChange}
          />
          <ControlsHintToast phase="racing" touchEnabled={touchEnabled} />
        </>
      )}

      {/* 8. Pause Overlay */}
      {appScreen === 'paused' && (
        <PauseOverlay
          onResume={handleTogglePause}
          onRestart={handleRetryRace}
          onSettings={() => {
            setSettingsReturnTo('paused');
            setAppScreen('settings');
          }}
          onHome={handleReturnToHome}
        />
      )}

      {/* 9. Game Over Screen */}
      {appScreen === 'gameover' && (
        <GameOverScreen
          snapshot={hud}
          status={lastRunOutcome?.status || 'wrecked'}
          bestDistance={records.bestDistanceMeters}
          isNewBestDistance={isNewBestDistance}
          outcome={lastRunOutcome}
          speedUnit={settings.speedUnit}
          onRetry={handleRetryRace}
          onGarage={handleOpenGarage}
          onHome={handleReturnToHome}
        />
      )}
    </div>
  );
}
