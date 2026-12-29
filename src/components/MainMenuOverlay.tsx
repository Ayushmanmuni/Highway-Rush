import {
  Bike,
  Car,
  Check,
  CloudLightning,
  Flag,
  Gamepad2,
  HelpCircle,
  Lock,
  Music,
  Play,
  RotateCw,
  Settings,
  Shield,
  Trophy,
  Upload,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { ChangeEvent, useRef, useState } from 'react';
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

interface MainMenuOverlayProps {
  selectedBike: BikeClassId;
  selectedSeason: SeasonPreference;
  selectedWeather: WeatherPhenomenonId;
  activePhenomenonLabel: string;
  records: PersonalRecords;
  muted: boolean;
  touchEnabled: boolean;
  music: CustomMusicState;
  onSelectBike: (id: BikeClassId) => void;
  onSelectMode: (mode: GameMode) => void;
  onSelectSeason: (season: SeasonPreference) => void;
  onSelectWeather: (weather: WeatherPhenomenonId) => void;
  onPurchaseUpgrade: (bike: BikeClassId, stat: UpgradeStatKey) => void;
  onSelectLivery: (bike: BikeClassId, livery: LiveryId) => void;
  onPlay: () => void;
  onToggleMute: () => void;
  onToggleTouch: () => void;
  onOpenSettings: () => void;
  onOpenHowToPlay: () => void;
  onUploadMusic: (file: File) => void;
  onToggleMusicPlay: () => void;
  onChangeMusicVolume: (vol: number) => void;
  onClearMusic: () => void;
}

const UPGRADE_ORDER: UpgradeStatKey[] = ['engine', 'handling', 'brakes', 'armor'];

export function MainMenuOverlay({
  selectedBike,
  selectedSeason,
  selectedWeather,
  activePhenomenonLabel,
  records,
  muted,
  touchEnabled,
  music,
  onSelectBike,
  onSelectMode,
  onSelectSeason,
  onSelectWeather,
  onPurchaseUpgrade,
  onSelectLivery,
  onPlay,
  onToggleMute,
  onToggleTouch,
  onOpenSettings,
  onOpenHowToPlay,
  onUploadMusic,
  onToggleMusicPlay,
  onChangeMusicVolume,
  onClearMusic,
}: MainMenuOverlayProps) {
  const [activeCategory, setActiveCategory] = useState<VehicleCategory>(
    BIKE_SPECS[selectedBike].category
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
    setActiveCategory(cat);
    const list = cat === 'bike' ? MOTORCYCLE_IDS : CAR_IDS;
    if (!list.includes(selectedBike)) {
      onSelectBike(list[0]);
    }
  };

  const visibleVehicleIds = activeCategory === 'bike' ? MOTORCYCLE_IDS : CAR_IDS;

  return (
    <div className="pointer-events-auto fixed inset-0 z-20 flex flex-col justify-between bg-slate-950/40 backdrop-blur-[1px] p-4 sm:p-7 select-none overflow-y-auto">
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Top Bar */}
      <header className="bg-slate-950/85 border border-white/15 px-4 py-3 sm:px-6 sm:py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-xl">
        <div className="flex flex-wrap items-center gap-4 min-w-0">
          <div>
            <h1 className="font-[family-name:var(--font-display)] text-lg sm:text-2xl font-black tracking-tight text-white whitespace-nowrap">
              HIGHWAY RUSH <span className="text-amber-400">INDIA</span>
            </h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-xs text-slate-300 tabular-nums">
              <span className="font-bold text-amber-300">
                Lv.{riderLevel.level} {riderLevel.title}
              </span>
              <span className="text-slate-500">·</span>
              <span>Stage {records.careerStage}</span>
              <span className="text-slate-500">·</span>
              <span>Best {bestKm} km</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 sm:gap-4 shrink-0">
          <div className="flex items-center gap-1.5 border border-amber-400/40 bg-slate-900/90 px-3 py-1.5 text-xs sm:text-sm font-bold text-amber-300 tabular-nums whitespace-nowrap">
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            <span className="font-[family-name:var(--font-mono)]">
              ₹{records.credits.toLocaleString('en-IN')}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleTouch}
            className={`inline-flex items-center gap-1.5 py-1.5 px-2 text-xs font-semibold transition-colors border-b-2 ${
              touchEnabled
                ? 'border-amber-400 text-amber-300'
                : 'border-transparent text-slate-300 hover:text-white'
            }`}
          >
            <Gamepad2 className="h-4 w-4" />
            <span>{touchEnabled ? 'Touch On' : 'PC Mode'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenHowToPlay}
            title="How to Play"
            className="p-2 border border-white/15 bg-slate-900 text-slate-200 hover:text-white hover:border-amber-400 transition-colors"
          >
            <HelpCircle className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            title="Settings"
            className="p-2 border border-white/15 bg-slate-900 text-slate-200 hover:text-white hover:border-amber-400 transition-colors"
          >
            <Settings className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute' : 'Mute'}
            className="p-2 text-slate-200 hover:text-amber-300 transition-colors"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main Unified Hub Body */}
      <div className="my-auto py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center max-w-[1200px] mx-auto w-full">
        {/* Left Column: Mode, Season & Weather */}
        <div className="lg:col-span-3 space-y-3 bg-slate-950/82 border border-white/15 p-4 shadow-xl">
          <div>
            <div className="flex items-center justify-between border-b border-white/15 pb-1.5 mb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                <Flag className="h-3.5 w-3.5" />
                <span>Race Mode</span>
              </span>
              <span className="font-[family-name:var(--font-mono)] text-xs text-slate-300">
                Goal {stageDistKm} km
              </span>
            </div>

            <div className="space-y-1">
              {GAME_MODE_ORDER.map((modeId) => {
                const m = GAME_MODE_META[modeId];
                const active = records.preferredMode === modeId;
                const title = modeId === 'stage' ? `Stage ${records.careerStage}` : m.name;
                return (
                  <button
                    key={modeId}
                    type="button"
                    onClick={() => onSelectMode(modeId)}
                    className={`w-full text-left px-2.5 py-1.5 border-l-2 transition-colors ${
                      active
                        ? 'border-amber-400 bg-slate-900 text-white'
                        : 'border-white/15 bg-slate-950 text-slate-300 hover:border-white/40 hover:text-white'
                    }`}
                  >
                    <div className="text-xs font-bold">{title}</div>
                    <div className="text-[10px] text-slate-400 truncate">{m.tagline}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-white/15">
            <div className="flex items-center justify-between text-xs text-slate-300 mb-1">
              <span className="font-semibold">Season</span>
              <span className="text-sky-300">{activeSeasonSpec ? activeSeasonSpec.indianName : 'Auto'}</span>
            </div>
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => onSelectSeason('auto')}
                className={`px-2 py-0.5 text-[11px] font-semibold border-b-2 ${
                  selectedSeason === 'auto' ? 'border-sky-400 bg-slate-900 text-sky-200' : 'border-transparent text-slate-300'
                }`}
              >
                Auto
              </button>
              {SEASON_ORDER.map((sid) => (
                <button
                  key={sid}
                  type="button"
                  onClick={() => onSelectSeason(sid)}
                  className={`px-2 py-0.5 text-[11px] font-semibold border-b-2 ${
                    selectedSeason === sid ? 'border-sky-400 bg-slate-900 text-sky-200' : 'border-transparent text-slate-300'
                  }`}
                >
                  {SEASON_SPECS[sid].name}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-white/15">
            <div className="flex items-center justify-between text-xs text-slate-300 mb-1">
              <span className="inline-flex items-center gap-1">
                <CloudLightning className="h-3 w-3 text-amber-300" />
                <span>Weather</span>
              </span>
              <span className="text-amber-300 truncate">{activePhenomenonLabel}</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {WEATHER_PHENOMENON_ORDER.map((wid) => {
                const active = selectedWeather === wid;
                const label = wid === 'auto' ? 'Auto' : PHENOMENON_SPECS[wid as ActivePhenomenonId].name.replace('Himalayan ', '').replace('Sunlit ', '');
                return (
                  <button
                    key={wid}
                    type="button"
                    onClick={() => onSelectWeather(wid)}
                    className={`px-2 py-0.5 text-[11px] font-semibold border-b-2 ${
                      active ? 'border-amber-400 bg-slate-900 text-amber-200' : 'border-transparent text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Center Column: Garage, Bike Selection, Stats & Paint */}
        <div className="lg:col-span-6 bg-slate-950/88 border border-white/15 p-4 sm:p-5 shadow-2xl space-y-4">
          <div className="flex items-center justify-between border-b border-white/15 pb-2">
            <div className="inline-flex border border-white/15 bg-slate-900">
              <button
                type="button"
                onClick={() => handleCategorySwitch('bike')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold transition-colors ${
                  activeCategory === 'bike' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Bike className="h-3.5 w-3.5" />
                <span>Motorcycles</span>
              </button>
              <button
                type="button"
                onClick={() => handleCategorySwitch('car')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold transition-colors ${
                  activeCategory === 'car' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Car className="h-3.5 w-3.5" />
                <span>Cars</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">Paint:</span>
              {LIVERY_ORDER.map((lid) => {
                const liv = LIVERIES[lid];
                const unlocked = records.unlockedLiveries.includes(lid);
                const isActive = activeLivery === lid;
                const hex = lid === 'factory' ? `#${spec.bodyColor.toString(16).padStart(6, '0')}` : liv.swatchHex;
                return (
                  <button
                    key={lid}
                    type="button"
                    onClick={() => onSelectLivery(selectedBike, lid)}
                    title={unlocked ? liv.name : `${liv.name} · ₹${liv.cost}`}
                    className={`relative flex h-5 w-5 items-center justify-center rounded-sm border ${
                      isActive ? 'border-amber-400 ring-1 ring-amber-400' : unlocked ? 'border-white/40' : 'border-white/20 opacity-50'
                    }`}
                    style={{ backgroundColor: hex }}
                  >
                    {isActive ? <Check className="h-3 w-3 text-white" /> : !unlocked ? <Lock className="h-2.5 w-2.5 text-white" /> : null}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Vehicle List */}
          <div className="flex flex-wrap gap-2">
            {visibleVehicleIds.map((id) => {
              const v = BIKE_SPECS[id];
              const active = id === selectedBike;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectBike(id)}
                  className={`px-3 py-1.5 text-xs font-bold border transition-colors ${
                    active ? 'border-amber-400 bg-amber-500/20 text-amber-200' : 'border-white/15 bg-slate-900 text-slate-300 hover:text-white'
                  }`}
                >
                  {v.name}
                </button>
              );
            })}
          </div>

          {/* Stats & Upgrades */}
          <div>
            <div className="flex items-baseline justify-between">
              <h2 className="font-[family-name:var(--font-display)] text-base font-bold text-white">
                {spec.name}
              </h2>
              <span className="font-[family-name:var(--font-mono)] text-xs text-amber-400 tabular-nums">
                {spec.displacement} · {effectiveTopSpeed} km/h · {effectiveMaxHp} HP
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5">
              {statValues.map((stat) => (
                <div key={stat.label}>
                  <div className="flex items-center justify-between text-[10px] text-slate-300 tabular-nums">
                    <span>{stat.label}</span>
                    <span className="text-amber-300">{stat.bonus ?? stat.value}</span>
                  </div>
                  <div className="mt-0.5 h-1.5 w-full bg-slate-900 overflow-hidden">
                    <div className="h-full bg-amber-500" style={{ width: `${stat.value}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
              {UPGRADE_ORDER.map((statKey) => {
                const def = UPGRADE_DEFS[statKey];
                const lv = upg[statKey];
                const maxed = lv >= UPGRADE_MAX_LEVEL;
                const cost = getUpgradeCost(statKey, lv);
                const canAfford = !maxed && records.credits >= cost;

                return (
                  <div key={statKey} className="border border-white/15 bg-slate-900 p-2 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-bold text-white">
                        <span className="truncate">{def.label}</span>
                        <span className="text-[9px] text-slate-400">Lv.{lv}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={maxed || !canAfford}
                      onClick={() => onPurchaseUpgrade(selectedBike, statKey)}
                      className={`mt-2 py-1 px-1 text-[10px] font-bold ${
                        maxed
                          ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                          : canAfford
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {maxed ? 'Max' : `₹${cost}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Music & Play CTA */}
        <div className="lg:col-span-3 space-y-4 bg-slate-950/82 border border-white/15 p-4 shadow-xl">
          <div>
            <div className="flex items-center justify-between border-b border-white/15 pb-1.5 mb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                <Music className="h-3.5 w-3.5" />
                <span>Ride Music</span>
              </span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs text-sky-300 hover:text-sky-200 font-semibold flex items-center gap-1"
              >
                <Upload className="h-3 w-3" />
                <span>{music.hasTrack ? 'Swap' : 'Add'}</span>
              </button>
            </div>
            {music.hasTrack && (
              <div className="flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={onToggleMusicPlay}
                  className="text-amber-300 font-semibold"
                >
                  {music.isPlaying ? 'Pause' : 'Play'}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(music.volume * 100)}
                  onChange={(e) => onChangeMusicVolume(Number(e.target.value) / 100)}
                  className="w-20 accent-amber-400 cursor-pointer"
                />
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-white/15 text-center space-y-3">
            <button
              type="button"
              onClick={onPlay}
              className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-amber-500 hover:bg-amber-400 active:scale-[0.98] py-4 text-base font-black text-slate-950 transition-all shadow-xl"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>START RACE</span>
            </button>
            <div className="text-[10px] text-slate-400">
              Drag background to rotate 360° vehicle showroom
            </div>
          </div>
        </div>
      </div>

      <footer className="text-center text-xs text-slate-400">
        Stage {records.careerStage} · Fully Procedural 3D WebGL Engine
      </footer>
    </div>
  );
}
