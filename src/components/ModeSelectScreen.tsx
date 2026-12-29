import React, { useState } from 'react';
import {
  Building2,
  ChevronLeft,
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSun,
  Compass,
  Flag,
  Flower2,
  Infinity as InfinityIcon,
  Leaf,
  Moon,
  Mountain,
  Rainbow,
  RefreshCw,
  Route,
  Signpost,
  Snowflake,
  Sun,
  Sunrise,
  Sunset,
  Timer,
  Trophy,
  Wind,
} from 'lucide-react';
import {
  BikeSpec,
  GameMode,
  RoadZoneId,
  SeasonPreference,
  WeatherPhenomenonId,
} from '../game/types';

interface ModeSelectScreenProps {
  initialMode?: GameMode;
  initialSeason?: SeasonPreference;
  initialWeather?: WeatherPhenomenonId;
  careerStage: number;
  currentBike: BikeSpec;
  onStartRace: (
    mode: GameMode,
    roadType: RoadZoneId,
    timeOfDay: number,
    season: SeasonPreference,
    weather: WeatherPhenomenonId
  ) => void;
  onBack: () => void;
}

const MODES: {
  id: GameMode;
  name: string;
  desc: string;
  tag: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'stage',
    name: 'Career Stage',
    desc: 'Finish top 3 before the target rally arch to unlock higher stages and bonus credits.',
    tag: 'Career Progression',
    Icon: Trophy,
  },
  {
    id: 'endless',
    name: 'Endless Rush',
    desc: 'Infinite highway & dirt-shoulder run across all Indian corridors. Checkpoints restore armor.',
    tag: 'Endurance Run',
    Icon: InfinityIcon,
  },
  {
    id: 'time_attack',
    name: '90s Sprint',
    desc: 'Beat the 90-second countdown. Thread near-misses and clean overtakes for peak score.',
    tag: 'Time Attack',
    Icon: Timer,
  },
];

const ROADS: {
  id: RoadZoneId;
  name: string;
  desc: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'national_highway',
    name: 'National Highway',
    desc: 'Wide 4-lane divided expressway built for flat-out speed.',
    Icon: Route,
  },
  {
    id: 'state_highway',
    name: 'State Highway',
    desc: 'Undivided 2-way corridor with oncoming trucks and sweeping bends.',
    Icon: Mountain,
  },
  {
    id: 'district_road',
    name: 'District & Dirt Verge',
    desc: 'Dusty gravel shoulders, speed breakers, village junctions, and cattle.',
    Icon: Signpost,
  },
  {
    id: 'marketplace',
    name: 'City Bazaar',
    desc: 'Tight urban gaps packed with auto-rickshaws and street traffic.',
    Icon: Building2,
  },
];

const SEASONS: {
  id: SeasonPreference;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'auto', label: 'Auto Cycle', Icon: RefreshCw },
  { id: 'spring', label: 'Spring Bloom', Icon: Flower2 },
  { id: 'summer', label: 'Desert Heat', Icon: Sun },
  { id: 'monsoon', label: 'Monsoon Mud', Icon: CloudRain },
  { id: 'winter', label: 'Winter Mist', Icon: Snowflake },
];

const WEATHERS: {
  id: WeatherPhenomenonId;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'auto', label: 'Dynamic', Icon: CloudSun },
  { id: 'clear', label: 'Clear Sky', Icon: Sun },
  { id: 'cyclone', label: 'Cyclone', Icon: Wind },
  { id: 'rainbow', label: 'Rainbow', Icon: Rainbow },
  { id: 'snowfall', label: 'Snowfall', Icon: Snowflake },
  { id: 'lightning', label: 'Lightning', Icon: CloudLightning },
  { id: 'autumn_leaves', label: 'Autumn Leaves', Icon: Leaf },
  { id: 'indian_sakura', label: 'Cherry Blossom', Icon: Flower2 },
];

const TIMES: {
  label: string;
  hour: number;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { label: 'Morning Sun', hour: 8.0, Icon: Sunrise },
  { label: 'Golden Sunset', hour: 18.0, Icon: Sunset },
  { label: 'Midnight', hour: 23.5, Icon: Moon },
  { label: 'Dynamic 24h', hour: -1, Icon: Compass },
];

export const ModeSelectScreen: React.FC<ModeSelectScreenProps> = ({
  initialMode = 'stage',
  initialSeason = 'auto',
  initialWeather = 'auto',
  careerStage,
  currentBike,
  onStartRace,
  onBack,
}) => {
  const [selectedMode, setSelectedMode] = useState<GameMode>(initialMode);
  const [selectedRoad, setSelectedRoad] = useState<RoadZoneId>('national_highway');
  const [selectedSeason, setSelectedSeason] = useState<SeasonPreference>(initialSeason);
  const [selectedWeather, setSelectedWeather] = useState<WeatherPhenomenonId>(initialWeather);
  const [selectedTime, setSelectedTime] = useState<number>(8.0);

  const selectedModeObj = MODES.find((m) => m.id === selectedMode) ?? MODES[0];
  const selectedRoadObj = ROADS.find((r) => r.id === selectedRoad) ?? ROADS[0];

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-between bg-[#0b0d12]/94 p-4 sm:p-6 md:p-8 text-white select-none overflow-y-auto nitro-scroll">
      {/* Top Header */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 border-b border-orange-500/25 pb-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="flex h-11 items-center gap-1.5 px-4 -skew-x-12 border border-white/18 bg-[#141820] hover:border-orange-400/80 transition-colors active:scale-95 whitespace-nowrap shrink-0"
          >
            <ChevronLeft className="h-4 w-4 skew-x-12 text-orange-400" />
            <span className="skew-x-12 font-display text-xs sm:text-sm font-bold uppercase tracking-wider">
              Back
            </span>
          </button>

          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-3xl font-bold italic uppercase tracking-wide text-white truncate">
              Event Setup
            </h1>
            <p className="text-xs text-slate-400 truncate">
              Ride: {currentBike.name} · Stage {careerStage}
            </p>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-300 whitespace-nowrap">
          <Cloud className="h-4 w-4 text-orange-400" />
          <span>{selectedModeObj.name}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-amber-300">{selectedRoadObj.name}</span>
        </div>
      </header>

      {/* Center Configuration Board */}
      <main className="mx-auto my-auto w-full max-w-6xl space-y-6 py-5">
        {/* 1. Race Mode */}
        <section className="space-y-2.5">
          <h2 className="font-display text-xs font-bold uppercase tracking-[0.2em] text-orange-400">
            01. Race Mode
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {MODES.map((m) => {
              const active = selectedMode === m.id;
              const Icon = m.Icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMode(m.id)}
                  className={`nitro-chamfer border p-4 text-left transition-all flex flex-col justify-between gap-3 ${
                    active
                      ? 'border-orange-400 bg-gradient-to-br from-orange-500/20 via-[#151923] to-[#0e1118] shadow-[0_12px_32px_rgba(255,85,0,0.22)]'
                      : 'border-white/12 bg-[#131720]/90 hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`flex h-10 w-10 -skew-x-12 items-center justify-center ${
                        active ? 'bg-orange-500 text-slate-950' : 'bg-white/8 text-orange-400'
                      }`}
                    >
                      <Icon className="h-5 w-5 skew-x-12" />
                    </div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      {m.tag}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                      {m.name}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">{m.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. Starting Highway Zone */}
        <section className="space-y-2.5">
          <h2 className="font-display text-xs font-bold uppercase tracking-[0.2em] text-amber-400">
            02. Starting Corridor
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {ROADS.map((r) => {
              const active = selectedRoad === r.id;
              const Icon = r.Icon;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRoad(r.id)}
                  className={`nitro-chamfer-sm border p-3.5 text-left transition-all flex flex-col gap-2.5 ${
                    active
                      ? 'border-amber-400 bg-amber-500/15 shadow-[0_8px_24px_rgba(245,158,11,0.2)]'
                      : 'border-white/12 bg-[#131720]/90 hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Icon className={`h-5 w-5 ${active ? 'text-amber-300' : 'text-slate-400'}`} />
                    {active && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                        Selected
                      </span>
                    )}
                  </div>
                  <div>
                    <h3 className="font-display text-sm sm:text-base font-bold uppercase text-white">
                      {r.name}
                    </h3>
                    <p className="mt-0.5 text-xs leading-snug text-slate-300">{r.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. Season, Weather & Time of Day */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Season */}
          <div className="nitro-chamfer-sm border border-white/12 bg-[#131720]/90 p-4 space-y-2.5">
            <h2 className="font-display text-xs font-bold uppercase tracking-[0.18em] text-orange-400">
              03. Season Cycle
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
              {SEASONS.map((s) => {
                const active = selectedSeason === s.id;
                const Icon = s.Icon;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedSeason(s.id)}
                    className={`flex h-10 items-center gap-2 border px-2.5 text-left transition-colors ${
                      active
                        ? 'border-orange-400 bg-orange-500/18 text-white'
                        : 'border-white/10 bg-[#0d1016] text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-orange-300' : 'text-slate-400'}`} />
                    <span className="truncate text-xs font-semibold">{s.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Weather Phenomenon */}
          <div className="nitro-chamfer-sm border border-white/12 bg-[#131720]/90 p-4 space-y-2.5">
            <h2 className="font-display text-xs font-bold uppercase tracking-[0.18em] text-amber-400">
              04. Weather Event
            </h2>
            <div className="grid grid-cols-2 gap-2 max-h-[152px] overflow-y-auto pr-1 nitro-scroll">
              {WEATHERS.map((w) => {
                const active = selectedWeather === w.id;
                const Icon = w.Icon;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setSelectedWeather(w.id)}
                    className={`flex h-10 items-center gap-2 border px-2.5 text-left transition-colors ${
                      active
                        ? 'border-amber-400 bg-amber-500/18 text-white'
                        : 'border-white/10 bg-[#0d1016] text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-amber-300' : 'text-slate-400'}`} />
                    <span className="truncate text-xs font-semibold">{w.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Time of Day */}
          <div className="nitro-chamfer-sm border border-white/12 bg-[#131720]/90 p-4 space-y-2.5">
            <h2 className="font-display text-xs font-bold uppercase tracking-[0.18em] text-orange-400">
              05. Time of Day
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {TIMES.map((t) => {
                const active = selectedTime === t.hour;
                const Icon = t.Icon;
                return (
                  <button
                    key={t.label}
                    type="button"
                    onClick={() => setSelectedTime(t.hour)}
                    className={`flex h-[62px] flex-col justify-between border px-3 py-2 text-left transition-colors ${
                      active
                        ? 'border-orange-400 bg-orange-500/18 text-white'
                        : 'border-white/10 bg-[#0d1016] text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${active ? 'text-orange-300' : 'text-slate-400'}`} />
                    <span className="text-xs font-semibold truncate">{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Bottom Launch Bar */}
      <footer className="mx-auto flex w-full max-w-6xl flex-col sm:flex-row items-center justify-between gap-4 border-t border-white/10 pt-4">
        <div className="text-xs text-slate-300 text-center sm:text-left">
          <span className="font-semibold text-white">{selectedModeObj.name}</span>
          <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
          <span>{selectedRoadObj.name}</span>
          <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
          <span>{SEASONS.find((s) => s.id === selectedSeason)?.label}</span>
          <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
          <span>{WEATHERS.find((w) => w.id === selectedWeather)?.label}</span>
        </div>

        <button
          type="button"
          onClick={() =>
            onStartRace(selectedMode, selectedRoad, selectedTime, selectedSeason, selectedWeather)
          }
          className="flex h-13 w-full sm:w-auto items-center justify-center gap-3 px-10 -skew-x-12 bg-gradient-to-r from-red-600 via-orange-500 to-amber-400 hover:from-orange-500 hover:to-amber-300 text-slate-950 shadow-[0_12px_32px_rgba(255,85,0,0.42)] border border-amber-200/70 transition-all hover:-translate-y-0.5 active:translate-y-0 whitespace-nowrap shrink-0"
        >
          <Flag className="h-4 w-4 skew-x-12" />
          <span className="skew-x-12 font-display text-base sm:text-lg font-bold italic uppercase tracking-wider">
            Start Race
          </span>
        </button>
      </footer>
    </div>
  );
};
