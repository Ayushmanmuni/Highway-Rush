import {
  ArrowLeft,
  Bike,
  Car,
  Check,
  CloudLightning,
  Flag,
  Gamepad2,
  Lock,
  Music,
  Pause,
  Play,
  RotateCw,
  Shield,
  Sliders,
  Target,
  Trash2,
  Trophy,
  Upload,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { ChangeEvent, useEffect, useRef, useState } from 'react';
import {
  BIKE_SPECS,
  CAR_IDS,
  GAME_MODE_META,
  GAME_MODE_ORDER,
  LIVERIES,
  LIVERY_ORDER,
  MOTORCYCLE_IDS,
  PHENOMENON_SPECS,
  SEASON_ORDER,
  SEASON_SPECS,
  UPGRADE_DEFS,
  UPGRADE_MAX_LEVEL,
  WEATHER_PHENOMENON_ORDER,
  getRiderLevelInfo,
  getStageTargetMeters,
  getUpgradeCost,
} from '../game/constants';
import { CustomMusicState } from '../game/customMusic';
import {
  ActivePhenomenonId,
  BikeClassId,
  GameMode,
  LiveryId,
  PersonalRecords,
  SeasonId,
  SeasonPreference,
  UpgradeStatKey,
  VehicleCategory,
  WeatherPhenomenonId,
} from '../game/types';

interface GarageOverlayProps {
  showroomOpen: boolean;
  selectedBike: BikeClassId;
  selectedSeason: SeasonPreference;
  selectedWeather: WeatherPhenomenonId;
  activePhenomenonLabel: string;
  records: PersonalRecords;
  muted: boolean;
  touchEnabled: boolean;
  music: CustomMusicState;
  onToggleShowroom: (open: boolean) => void;
  onSelectBike: (id: BikeClassId) => void;
  onSelectMode: (mode: GameMode) => void;
  onSelectSeason: (season: SeasonPreference) => void;
  onSelectWeather: (weather: WeatherPhenomenonId) => void;
  onPurchaseUpgrade: (bike: BikeClassId, stat: UpgradeStatKey) => void;
  onSelectLivery: (bike: BikeClassId, livery: LiveryId) => void;
  onStartRace: () => void;
  onToggleMute: () => void;
  onToggleTouch: () => void;
  onUploadMusic: (file: File) => void;
  onToggleMusicPlay: () => void;
  onChangeMusicVolume: (vol: number) => void;
  onClearMusic: () => void;
}

const UPGRADE_ORDER: UpgradeStatKey[] = ['engine', 'handling', 'brakes', 'armor'];

export function GarageOverlay({
  showroomOpen,
  selectedBike,
  selectedSeason,
  selectedWeather,
  activePhenomenonLabel,
  records,
  muted,
  touchEnabled,
  music,
  onToggleShowroom,
  onSelectBike,
  onSelectMode,
  onSelectSeason,
  onSelectWeather,
  onPurchaseUpgrade,
  onSelectLivery,
  onStartRace,
  onToggleMute,
  onToggleTouch,
  onUploadMusic,
  onToggleMusicPlay,
  onChangeMusicVolume,
  onClearMusic,
}: GarageOverlayProps) {
  const [showControlsHelp, setShowControlsHelp] = useState(false);
  const [showroomCategory, setShowroomCategory] = useState<VehicleCategory>(
    BIKE_SPECS[selectedBike].category
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setShowroomCategory(BIKE_SPECS[selectedBike].category);
  }, [selectedBike]);

  const spec = BIKE_SPECS[selectedBike];
  const upg = records.bikeUpgrades[selectedBike];
  const activeLivery = records.bikeLiveries[selectedBike] ?? 'factory';
  const effectiveTopSpeed = spec.topSpeedKmh + upg.engine * 6;
  const effectiveMaxHp = spec.maxHealth + upg.armor * 15;
  const bestKm = (records.bestDistanceMeters / 1000).toFixed(2);
  const riderLevel = getRiderLevelInfo(records.xp);
  const activeSeasonSpec =
    selectedSeason === 'auto' ? null : SEASON_SPECS[selectedSeason as SeasonId];
  const stageDistKm = (getStageTargetMeters(records.careerStage) / 1000).toFixed(2);

  const hasAffordableUpgrade = UPGRADE_ORDER.some((k) => {
    const lv = upg[k];
    return lv < UPGRADE_MAX_LEVEL && records.credits >= getUpgradeCost(k, lv);
  });

  const statValues = [
    {
      label: 'Top Speed',
      value: Math.min(100, spec.statBars.speed + upg.engine * 4),
      bonus: upg.engine > 0 ? `+${upg.engine * 6} km/h` : null,
    },
    {
      label: 'Handling',
      value: Math.min(100, spec.statBars.handling + upg.handling * 4),
      bonus: upg.handling > 0 ? `+${upg.handling * 7}%` : null,
    },
    {
      label: 'Braking',
      value: Math.min(100, 68 + upg.brakes * 7),
      bonus: upg.brakes > 0 ? `+${upg.brakes * 10}%` : null,
    },
    {
      label: 'Durability',
      value: Math.min(100, spec.statBars.durability + upg.armor * 5),
      bonus: upg.armor > 0 ? `+${upg.armor * 15} HP` : null,
    },
  ];

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onUploadMusic(file);
    e.target.value = '';
  };

  const handleCategorySwitch = (cat: VehicleCategory) => {
    setShowroomCategory(cat);
    const list = cat === 'bike' ? MOTORCYCLE_IDS : CAR_IDS;
    if (!list.includes(selectedBike)) {
      onSelectBike(list[0]);
    }
  };

  const visibleVehicleIds = showroomCategory === 'bike' ? MOTORCYCLE_IDS : CAR_IDS;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between select-none overflow-y-auto md:overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac"
        onChange={handleFileChange}
        className="hidden"
      />

      {!showroomOpen ? (
        /* ==================== VIEW 1: RACE LAUNCH HUB ==================== */
        <>
          <header className="pointer-events-auto bg-gradient-to-b from-slate-950/94 via-slate-950/72 to-transparent px-4 pt-3 pb-5 sm:px-7 sm:pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
              <div className="flex flex-wrap items-center gap-4 min-w-0">
                <div>
                  <h1 className="font-[family-name:var(--font-display)] text-lg sm:text-2xl font-bold tracking-tight text-white whitespace-nowrap">
                    Highway Rush: India
                  </h1>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-300 tabular-nums">
                    <span className="font-semibold text-amber-300">
                      Lv.{riderLevel.level} {riderLevel.title}
                    </span>
                    <div className="h-1.5 w-16 bg-slate-900/90 overflow-hidden">
                      <div
                        className="h-full bg-amber-400 transition-all duration-300"
                        style={{ width: `${riderLevel.progressPct}%` }}
                      />
                    </div>
                    <span aria-hidden="true" className="text-slate-500">·</span>
                    <span>Stage {records.careerStage}</span>
                  </div>
                </div>

                <div className="hidden lg:flex items-center gap-3 border-l border-white/15 pl-4 text-xs text-slate-200 tabular-nums whitespace-nowrap">
                  <span>Best {bestKm} km</span>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span>Best Score {records.bestScore.toLocaleString('en-IN')}</span>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span>Top {records.bestPeakSpeedKmh} km/h</span>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span>Near-Misses {records.totalNearMisses}</span>
                </div>
              </div>

              <div className="flex items-center gap-3 sm:gap-4 shrink-0">
                <div className="flex items-center gap-1.5 border border-amber-400/40 bg-slate-950/90 px-3 py-1.5 text-xs sm:text-sm font-bold text-amber-300 tabular-nums whitespace-nowrap">
                  <Trophy className="h-3.5 w-3.5 text-amber-400" />
                  <span className="font-[family-name:var(--font-mono)]">
                    ₹{records.credits.toLocaleString('en-IN')}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={onToggleTouch}
                  title="Toggle On-Screen Touch Controls"
                  className={`inline-flex items-center gap-1.5 py-1.5 px-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    touchEnabled
                      ? 'border-amber-400 text-amber-300'
                      : 'border-transparent text-slate-200 hover:text-white'
                  }`}
                >
                  <Gamepad2 className="h-4 w-4" />
                  <span className="hidden sm:inline">{touchEnabled ? 'Touch On' : 'PC Mode'}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                  className="p-1.5 text-slate-100 hover:text-amber-300 transition-colors"
                >
                  {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </header>

          {/* Subtle edge-only gradient scrims (zero center coverage, zero boxed cards) */}
          <div className="pointer-events-none fixed inset-y-0 left-0 hidden md:block w-80 bg-gradient-to-r from-slate-950/72 via-slate-950/32 to-transparent -z-10" />
          <div className="pointer-events-none fixed inset-y-0 right-0 hidden md:block w-76 bg-gradient-to-l from-slate-950/72 via-slate-950/32 to-transparent -z-10" />

          {/* Open-Canvas Floating Controls (Center 360° Camera Stage 100% Unobstructed) */}
          <div className="pointer-events-none flex-1 flex flex-col md:flex-row md:items-start justify-between gap-4 px-4 sm:px-7 pt-2 pb-1">
            {/* Left Floating Rail: Race Mode, Season & Phenomenon */}
            <div className="pointer-events-auto w-full md:w-64 space-y-3 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] bg-slate-950/55 md:bg-transparent p-2 md:p-0">
              <div>
                <div className="flex items-center justify-between border-b border-white/15 pb-1">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    <Flag className="h-3.5 w-3.5" />
                    <span>Race Mode</span>
                  </span>
                  {records.preferredMode === 'stage' && (
                    <span className="font-[family-name:var(--font-mono)] text-[11px] text-slate-100 tabular-nums">
                      Goal {stageDistKm} km
                    </span>
                  )}
                </div>

                <div className="mt-1.5 grid grid-cols-3 md:grid-cols-1 gap-1">
                  {GAME_MODE_ORDER.map((modeId) => {
                    const m = GAME_MODE_META[modeId];
                    const active = records.preferredMode === modeId;
                    const title = modeId === 'stage' ? `Stage ${records.careerStage}` : m.name;
                    return (
                      <button
                        key={modeId}
                        type="button"
                        onClick={() => onSelectMode(modeId)}
                        className={`text-left px-2 py-1.5 border-l-2 transition-colors ${
                          active
                            ? 'border-amber-400 bg-slate-950/55 text-white'
                            : 'border-white/15 bg-slate-950/25 text-slate-200 hover:border-white/45 hover:text-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 text-xs font-bold whitespace-nowrap">
                          <span>{title}</span>
                          {modeId === 'stage' && (
                            <span className="font-[family-name:var(--font-mono)] text-[10px] text-amber-300">
                              Top 3
                            </span>
                          )}
                        </div>
                        <div className="hidden md:block mt-0.5 text-[10px] text-slate-300 leading-snug">
                          {m.tagline}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Season Selector */}
              <div className="pt-2 border-t border-white/15">
                <div className="flex items-center justify-between text-[11px] text-slate-200 mb-1.5">
                  <span className="font-semibold uppercase tracking-wider text-slate-300">
                    Season
                  </span>
                  <span className="text-sky-300 truncate ml-2">
                    {activeSeasonSpec ? activeSeasonSpec.indianName : 'Dynamic Cycle'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => onSelectSeason('auto')}
                    className={`px-2 py-0.5 text-[11px] font-semibold border-b-2 transition-colors whitespace-nowrap ${
                      selectedSeason === 'auto'
                        ? 'border-sky-400 bg-slate-950/55 text-sky-200'
                        : 'border-transparent bg-slate-950/25 text-slate-200 hover:text-white'
                    }`}
                  >
                    Auto
                  </button>
                  {SEASON_ORDER.map((sid) => {
                    const s = SEASON_SPECS[sid];
                    const active = selectedSeason === sid;
                    return (
                      <button
                        key={sid}
                        type="button"
                        onClick={() => onSelectSeason(sid)}
                        className={`px-2 py-0.5 text-[11px] font-semibold border-b-2 transition-colors whitespace-nowrap ${
                          active
                            ? 'border-sky-400 bg-slate-950/55 text-sky-200'
                            : 'border-transparent bg-slate-950/25 text-slate-200 hover:text-white'
                        }`}
                      >
                        {s.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Natural Weather Phenomena Selector */}
              <div className="pt-2 border-t border-white/15">
                <div className="flex items-center justify-between text-[11px] text-slate-200 mb-1.5">
                  <span className="inline-flex items-center gap-1 font-semibold uppercase tracking-wider text-slate-300">
                    <CloudLightning className="h-3 w-3 text-amber-300" />
                    <span>Phenomenon</span>
                  </span>
                  <span className="text-amber-300 truncate ml-2">{activePhenomenonLabel}</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {WEATHER_PHENOMENON_ORDER.map((wid) => {
                    const active = selectedWeather === wid;
                    const label =
                      wid === 'auto'
                        ? 'Auto'
                        : PHENOMENON_SPECS[wid as ActivePhenomenonId].name
                            .replace('Himalayan ', '')
                            .replace('Sunlit ', '')
                            .replace(' Fall', '')
                            .replace(' Vortex', '')
                            .replace(' Storm', '');
                    return (
                      <button
                        key={wid}
                        type="button"
                        onClick={() => onSelectWeather(wid)}
                        className={`px-2 py-0.5 text-[11px] font-semibold border-b-2 transition-colors whitespace-nowrap ${
                          active
                            ? 'border-amber-400 bg-slate-950/55 text-amber-200'
                            : 'border-transparent bg-slate-950/25 text-slate-200 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Subtle Top Center 360° Orbit Cue (never touches vehicle) */}
            <div className="pointer-events-none hidden lg:flex items-center justify-center pt-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-slate-100 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
                <RotateCw className="h-3.5 w-3.5 text-amber-400" />
                <span>Drag background to spin 360°</span>
              </div>
            </div>

            {/* Right Floating Rail: Active Contracts, Ride Music & Controls */}
            <div className="pointer-events-auto w-full md:w-64 space-y-3 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] bg-slate-950/55 md:bg-transparent p-2 md:p-0">
              <div>
                <div className="flex items-center justify-between border-b border-white/15 pb-1">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                    <Target className="h-3.5 w-3.5" />
                    <span>Active Contracts</span>
                  </span>
                  <span className="text-[10px] text-slate-300">Auto-Payout</span>
                </div>

                <div className="mt-2 space-y-2">
                  {records.missions.map((m) => {
                    const pct = Math.min(100, Math.round((m.progress / Math.max(1, m.target)) * 100));
                    const progLabel =
                      m.kind === 'distance_run'
                        ? `${(m.progress / 1000).toFixed(1)}/${(m.target / 1000).toFixed(1)}km`
                        : `${m.progress}/${m.target}`;
                    return (
                      <div key={m.id}>
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-white truncate">{m.title}</span>
                          <span className="font-[family-name:var(--font-mono)] text-amber-300 shrink-0 tabular-nums">
                            +₹{m.rewardCredits}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-2">
                          <div className="h-1 flex-1 bg-slate-950/75 overflow-hidden">
                            <div
                              className="h-full bg-emerald-400 transition-all duration-300"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="font-[family-name:var(--font-mono)] text-[10px] text-slate-200 tabular-nums shrink-0">
                            {progLabel}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Ride Music Loader */}
              <div className="pt-2 border-t border-white/15 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Music className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                    <span className="text-slate-100 font-medium truncate max-w-[145px]">
                      {music.trackName ?? 'Ride Music (Optional)'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{music.hasTrack ? 'Swap' : 'Add MP3'}</span>
                  </button>
                </div>

                {music.hasTrack && (
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={onToggleMusicPlay}
                      className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 font-semibold"
                    >
                      {music.isPlaying ? (
                        <Pause className="h-3.5 w-3.5" />
                      ) : (
                        <Play className="h-3.5 w-3.5 fill-current" />
                      )}
                      <span>{music.isPlaying ? 'Pause' : 'Play'}</span>
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(music.volume * 100)}
                      onChange={(e) => onChangeMusicVolume(Number(e.target.value) / 100)}
                      aria-label="Background music volume"
                      className="w-24 accent-amber-400 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={onClearMusic}
                      title="Remove track"
                      className="text-slate-300 hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Compact Controls Drawer */}
              <div className="pt-2 border-t border-white/15">
                <button
                  type="button"
                  onClick={() => setShowControlsHelp((s) => !s)}
                  className="flex w-full items-center justify-between text-[11px] font-semibold text-slate-200 hover:text-white"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Sliders className="h-3.5 w-3.5 text-sky-300" />
                    <span>Controls & Keybinds</span>
                  </span>
                  <span>{showControlsHelp ? 'Hide' : 'Show'}</span>
                </button>
                {showControlsHelp && (
                  <div className="mt-1.5 space-y-1 text-[10px] text-slate-200 tabular-nums">
                    <div className="flex justify-between">
                      <span>Throttle / Brake</span>
                      <span className="font-[family-name:var(--font-mono)] text-white">
                        {touchEnabled ? 'Right Pads' : 'W / S or ↑ / ↓'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Steer / Lean</span>
                      <span className="font-[family-name:var(--font-mono)] text-white">
                        {touchEnabled ? 'Left Pads' : 'A / D or ← / →'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Horn / Boost / Dipper</span>
                      <span className="font-[family-name:var(--font-mono)] text-amber-300">
                        Space / Shift / F
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Camera View</span>
                      <span className="font-[family-name:var(--font-mono)] text-emerald-300">
                        C Key
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Race Launch Strip */}
          <div className="pointer-events-auto bg-gradient-to-t from-slate-950/96 via-slate-950/86 to-transparent px-4 pb-4 pt-6 sm:px-7 sm:pb-5">
            <div className="mx-auto flex w-full max-w-[1060px] flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-white/15 pt-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 items-center justify-center border border-amber-400/40 bg-slate-900/90 text-amber-400 shrink-0">
                  {spec.category === 'car' ? <Car className="h-5 w-5" /> : <Bike className="h-5 w-5" />}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-[family-name:var(--font-display)] text-base sm:text-lg font-bold text-white truncate">
                      {spec.name}
                    </span>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                      {spec.category === 'car' ? 'Car' : 'Motorcycle'}
                    </span>
                  </div>
                  <div className="font-[family-name:var(--font-mono)] text-[11px] text-slate-300 tabular-nums">
                    {spec.displacement} · {effectiveTopSpeed} km/h · {effectiveMaxHp} HP ·{' '}
                    {LIVERIES[activeLivery].name}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onToggleShowroom(true)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold border transition-colors whitespace-nowrap ${
                    hasAffordableUpgrade
                      ? 'border-emerald-400/75 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                      : 'border-white/25 bg-slate-900/90 text-white hover:border-amber-400/70 hover:text-amber-200'
                  }`}
                >
                  <Wrench className="h-4 w-4" />
                  <span>
                    {hasAffordableUpgrade ? 'Garage & Showroom (Upgrade Ready)' : 'Garage & Showroom'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onStartRace}
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-amber-500 hover:bg-amber-400 active:scale-[0.98] px-6 py-2.5 text-sm font-bold text-slate-950 transition-all whitespace-nowrap shadow-lg"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>
                    {records.preferredMode === 'stage'
                      ? `Start Stage ${records.careerStage}`
                      : 'Start Race'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </>
      ) : (
        /* ==================== VIEW 2: DEDICATED GARAGE & SHOWROOM ==================== */
        <>
          <header className="pointer-events-auto bg-gradient-to-b from-slate-950/95 via-slate-950/75 to-transparent px-4 pt-3 pb-4 sm:px-7 sm:pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onToggleShowroom(false)}
                  className="inline-flex items-center gap-1.5 border border-white/20 bg-slate-900/90 px-3 py-1.5 text-xs font-bold text-white hover:border-amber-400 hover:text-amber-300 transition-colors whitespace-nowrap"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back to Race Hub</span>
                </button>
                <div>
                  <h1 className="font-[family-name:var(--font-display)] text-lg sm:text-xl font-bold text-white">
                    Garage &amp; Showroom
                  </h1>
                  <p className="text-[11px] text-slate-300">
                    Inspect motorcycles &amp; cars, customize paint &amp; tune upgrades
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="flex items-center gap-1.5 border border-amber-400/40 bg-slate-950/95 px-3 py-1.5 text-xs sm:text-sm font-bold text-amber-300 tabular-nums whitespace-nowrap">
                  <Trophy className="h-3.5 w-3.5 text-amber-400" />
                  <span className="font-[family-name:var(--font-mono)]">
                    ₹{records.credits.toLocaleString('en-IN')}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                  className="p-1.5 text-slate-100 hover:text-amber-300 transition-colors"
                >
                  {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </header>

          {/* Wide Open Turntable Center Stage (Pointer Drag Goes Directly to WebGL Canvas) */}
          <div className="pointer-events-none flex-1 flex items-start justify-center pt-1">
            <div className="inline-flex items-center gap-1.5 bg-slate-950/75 border border-white/15 px-3 py-1 text-[11px] font-medium text-slate-200">
              <RotateCw className="h-3.5 w-3.5 text-amber-400" />
              <span>Drag vehicle to inspect 360°</span>
            </div>
          </div>

          {/* Bottom Showroom Vehicle Picker, Paint, Telemetry & Tuning Dock */}
          <div className="pointer-events-auto bg-gradient-to-t from-slate-950/98 via-slate-950/92 to-transparent px-4 pb-4 pt-5 sm:px-7 sm:pb-5">
            <div className="mx-auto w-full max-w-[1080px]">
              {/* Category Switcher (Motorcycles vs Cars) + Vehicle List + Paint + Equip & Race */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-white/15 pb-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="inline-flex border border-white/15 bg-slate-900/90">
                    <button
                      type="button"
                      onClick={() => handleCategorySwitch('bike')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                        showroomCategory === 'bike'
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Bike className="h-3.5 w-3.5" />
                      <span>Motorcycles ({MOTORCYCLE_IDS.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCategorySwitch('car')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                        showroomCategory === 'car'
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Car className="h-3.5 w-3.5" />
                      <span>Cars ({CAR_IDS.length})</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 border-l border-white/15 pl-3">
                    {visibleVehicleIds.map((id) => {
                      const v = BIKE_SPECS[id];
                      const active = id === selectedBike;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onSelectBike(id)}
                          className={`pb-1 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap border-b-2 ${
                            active
                              ? 'border-amber-400 text-amber-400'
                              : 'border-transparent text-slate-300 hover:text-white'
                          }`}
                        >
                          {v.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3">
                  {/* Livery Paint Swatches */}
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-slate-400">Paint:</span>
                    {LIVERY_ORDER.map((lid) => {
                      const liv = LIVERIES[lid];
                      const unlocked = records.unlockedLiveries.includes(lid);
                      const isActive = activeLivery === lid;
                      const hex =
                        lid === 'factory'
                          ? `#${spec.bodyColor.toString(16).padStart(6, '0')}`
                          : liv.swatchHex;
                      const canAfford = records.credits >= liv.cost;

                      return (
                        <button
                          key={lid}
                          type="button"
                          onClick={() => onSelectLivery(selectedBike, lid)}
                          title={
                            unlocked ? liv.name : `${liv.name} · Unlock for ₹${liv.cost}`
                          }
                          className={`relative flex h-6 w-6 items-center justify-center rounded-sm border transition-transform hover:scale-105 ${
                            isActive
                              ? 'border-amber-400 ring-1 ring-amber-400'
                              : unlocked
                              ? 'border-white/35'
                              : canAfford
                              ? 'border-amber-300/60 opacity-85'
                              : 'border-white/15 opacity-45'
                          }`}
                          style={{ backgroundColor: hex }}
                        >
                          {isActive ? (
                            <Check className="h-3.5 w-3.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
                          ) : !unlocked ? (
                            <Lock className="h-3 w-3 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={onStartRace}
                    className="inline-flex items-center justify-center gap-2 rounded-md bg-amber-500 hover:bg-amber-400 active:scale-[0.98] px-5 py-2 text-xs sm:text-sm font-bold text-slate-950 transition-all whitespace-nowrap shadow-lg"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Equip &amp; Race</span>
                  </button>
                </div>
              </div>

              {/* Specs & 4 Tuning Upgrades */}
              <div className="mt-3 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                <div className="lg:col-span-4">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <h2 className="font-[family-name:var(--font-display)] text-base sm:text-lg font-bold text-white">
                      {spec.name}
                    </h2>
                    <span className="font-[family-name:var(--font-mono)] text-[11px] text-amber-400 tabular-nums">
                      {spec.displacement} · {effectiveTopSpeed} km/h · {effectiveMaxHp} HP
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-300 leading-snug">{spec.subtitle}</p>

                  <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5">
                    {statValues.map((stat) => (
                      <div key={stat.label}>
                        <div className="flex items-center justify-between text-[10px] text-slate-200 tabular-nums">
                          <span>{stat.label}</span>
                          <span className="text-amber-300">{stat.bonus ?? stat.value}</span>
                        </div>
                        <div className="mt-0.5 h-1.5 w-full bg-slate-900 overflow-hidden">
                          <div
                            className="h-full bg-amber-500 transition-all duration-200"
                            style={{ width: `${stat.value}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {UPGRADE_ORDER.map((statKey) => {
                    const def = UPGRADE_DEFS[statKey];
                    const lv = upg[statKey];
                    const maxed = lv >= UPGRADE_MAX_LEVEL;
                    const cost = getUpgradeCost(statKey, lv);
                    const canAfford = !maxed && records.credits >= cost;

                    return (
                      <div
                        key={statKey}
                        className="border border-white/15 bg-slate-900/90 p-2.5 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1 text-xs font-bold text-white">
                            <span className="inline-flex items-center gap-1">
                              {statKey === 'armor' ? (
                                <Shield className="h-3.5 w-3.5 text-emerald-400" />
                              ) : (
                                <Zap className="h-3.5 w-3.5 text-amber-400" />
                              )}
                              {def.label}
                            </span>
                            <span className="font-[family-name:var(--font-mono)] text-[10px] text-slate-400 tabular-nums">
                              Lv.{lv}/{UPGRADE_MAX_LEVEL}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[10px] text-slate-300">{def.bonusDesc}</div>
                          <div className="mt-2 flex items-center gap-1">
                            {[0, 1, 2, 3].map((pip) => (
                              <div
                                key={pip}
                                className={`h-1.5 flex-1 ${
                                  pip < lv ? 'bg-amber-400' : 'bg-slate-800'
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={maxed || !canAfford}
                          onClick={() => onPurchaseUpgrade(selectedBike, statKey)}
                          className={`mt-2.5 w-full py-1.5 px-2 text-[11px] font-bold transition-colors tabular-nums whitespace-nowrap ${
                            maxed
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35 cursor-default'
                              : canAfford
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                              : 'bg-slate-800 text-slate-400 border border-white/10 cursor-not-allowed'
                          }`}
                        >
                          {maxed ? 'Maxed Out' : `Upgrade ₹${cost}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
