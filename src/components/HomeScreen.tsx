import React from 'react';
import {
  Bike,
  CarFront,
  Coins,
  Flag,
  Music,
  Play,
  Route,
  Settings,
  Trophy,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { getRiderLevelInfo } from '../game/constants';
import { getModeConfig, getTrackConfig } from '../game/gameConfig';
import { BikeSpec, ModeConfig, TrackConfig } from '../game/types';

interface HomeScreenProps {
  currentBike: BikeSpec;
  currentTrack?: TrackConfig;
  currentMode?: ModeConfig;
  coins: number;
  xp: number;
  careerStage: number;
  bestDistance: number;
  musicEnabled: boolean;
  onToggleMusic: () => void;
  onPlay: () => void;
  onModes?: () => void;
  onGarage: () => void;
  onSettings: () => void;
  onStats: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  currentBike,
  currentTrack,
  currentMode,
  coins,
  xp,
  careerStage,
  bestDistance,
  musicEnabled,
  onToggleMusic,
  onPlay,
  onModes,
  onGarage,
  onSettings,
  onStats,
}) => {
  const levelInfo = getRiderLevelInfo(xp);
  const isCar = currentBike.category === 'car';
  const trackCfg = currentTrack ?? getTrackConfig();
  const modeCfg = currentMode ?? getModeConfig();

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-4 sm:p-6 md:p-8 text-white select-none">
      {/* Subtle perimeter vignette so HUD stays crisp without hiding the live 3D orbiting bike */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#0a0c10]/72 via-transparent to-[#0a0c10]/88"
      />

      {/* TOP BAR: Rider Profile + Credits & Utility Buttons */}
      <header className="relative z-10 flex items-start justify-between gap-3 pointer-events-auto">
        {/* Left: Rider Rank & Stage */}
        <div className="flex items-center gap-3 nitro-chamfer-sm border border-orange-500/25 bg-[#0f1218]/90 px-3.5 py-2.5 shadow-[0_10px_30px_rgba(0,0,0,0.5)]">
          <div className="flex h-10 w-10 -skew-x-12 items-center justify-center bg-gradient-to-br from-orange-500 via-red-500 to-amber-400 font-display text-xl font-bold text-slate-950 shadow-[0_0_18px_rgba(255,85,0,0.4)]">
            <span className="skew-x-12 tabular-nums">{levelInfo.level}</span>
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm sm:text-base font-bold uppercase tracking-wide text-white truncate">
              {levelInfo.title}
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-300 tabular-nums whitespace-nowrap">
              <span className="text-orange-400 font-semibold">Stage {careerStage}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>Best {Math.round(bestDistance).toLocaleString()} m</span>
            </div>
          </div>
        </div>

        {/* Right: Credits & Icon Actions */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 nitro-chamfer-sm border border-amber-400/25 bg-[#0f1218]/90 px-3.5 py-2.5 shadow-[0_10px_30px_rgba(0,0,0,0.5)]">
            <Coins className="h-4 w-4 text-amber-400 shrink-0" />
            <span className="font-mono text-sm sm:text-base font-bold text-white tabular-nums">
              {coins.toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleMusic}
            aria-label={musicEnabled ? 'Mute Music' : 'Enable Music'}
            title={musicEnabled ? 'Music: ON' : 'Music: OFF'}
            className={`flex h-11 items-center gap-1.5 px-3 nitro-chamfer-sm border transition-colors active:scale-95 ${
              musicEnabled
                ? 'border-orange-400/60 bg-orange-500/20 text-orange-300 hover:bg-orange-500/30'
                : 'border-white/15 bg-[#0f1218]/90 text-slate-400 hover:text-white'
            }`}
          >
            {musicEnabled ? <Music className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            <span className="hidden sm:inline font-display text-xs font-bold uppercase tracking-wider">
              {musicEnabled ? 'Music' : 'Muted'}
            </span>
          </button>

          <button
            type="button"
            onClick={onStats}
            aria-label="Career Records"
            title="Career Records"
            className="flex h-11 w-11 items-center justify-center nitro-chamfer-sm border border-white/15 bg-[#0f1218]/90 text-slate-200 hover:border-amber-400/70 hover:text-amber-300 transition-colors active:scale-95"
          >
            <Trophy className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onSettings}
            aria-label="Settings"
            title="Settings"
            className="flex h-11 w-11 items-center justify-center nitro-chamfer-sm border border-white/15 bg-[#0f1218]/90 text-slate-200 hover:border-orange-400/70 hover:text-orange-300 transition-colors active:scale-95"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* BOTTOM WORKSPACE: Brand Title + Equipped Ride Plaque (Left) & Asphalt Xtreme Action Dock (Right) */}
      <div className="relative z-10 mt-auto flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between pointer-events-auto">
        {/* Bottom-Left: Game Title + Equipped Machine Readout */}
        <div className="max-w-lg space-y-3">
          <div>
            <div className="inline-flex items-center gap-2 mb-1">
              <span className="h-2 w-6 xtreme-hazard" aria-hidden="true" />
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-orange-400">
                {trackCfg.name} · {modeCfg.name}
              </p>
            </div>
            <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-bold italic uppercase leading-[0.92] tracking-tight text-white drop-shadow-[0_6px_24px_rgba(0,0,0,0.9)]">
              Highway <span className="text-orange-500">Xtreme</span>
            </h1>
          </div>

          <div className="inline-flex items-center gap-4 nitro-chamfer-sm border border-orange-500/25 bg-[#0f1218]/92 px-4 py-3 shadow-[0_12px_32px_rgba(0,0,0,0.55)]">
            <div
              className={`flex h-10 w-10 items-center justify-center -skew-x-12 ${
                isCar ? 'bg-amber-500/20 text-amber-300' : 'bg-orange-500/25 text-orange-400'
              }`}
            >
              {isCar ? (
                <CarFront className="h-5 w-5 skew-x-12" />
              ) : (
                <Bike className="h-5 w-5 skew-x-12" />
              )}
            </div>
            <div className="min-w-0">
              <div className="font-display text-base font-bold uppercase tracking-wide text-white truncate">
                {currentBike.name}
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-300 tabular-nums whitespace-nowrap">
                <span className={isCar ? 'text-amber-300 font-semibold' : 'text-orange-400 font-semibold'}>
                  {isCar ? 'Car / 4x4' : 'Bike'}
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>{currentBike.displacement}</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="font-mono text-white">{currentBike.topSpeedKmh} km/h</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom-Right: Asphalt Xtreme Skewed Arcade Dock */}
        <div className="flex flex-col sm:flex-row sm:items-end gap-3 w-full lg:w-auto">
          <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
            <button
              type="button"
              onClick={onGarage}
              className="group flex h-12 sm:h-14 items-center justify-center gap-2 px-4 sm:px-5 -skew-x-12 border border-white/18 bg-[#131720]/92 hover:border-orange-400/80 hover:bg-[#1a202c] transition-all active:scale-95 whitespace-nowrap shrink-0"
            >
              <Wrench className="h-4 w-4 skew-x-12 text-orange-400 group-hover:text-amber-300" />
              <span className="skew-x-12 font-display text-xs sm:text-sm font-bold uppercase tracking-wider text-white">
                Garage
              </span>
            </button>

            {onModes && (
              <button
                type="button"
                onClick={onModes}
                className="group flex h-12 sm:h-14 items-center justify-center gap-2 px-4 sm:px-5 -skew-x-12 border border-white/18 bg-[#131720]/92 hover:border-orange-400/80 hover:bg-[#1a202c] transition-all active:scale-95 whitespace-nowrap shrink-0"
              >
                <Route className="h-4 w-4 skew-x-12 text-orange-300 group-hover:text-amber-200" />
                <span className="skew-x-12 font-display text-xs sm:text-sm font-bold uppercase tracking-wider text-white">
                  Mode
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onStats}
              className="group flex h-12 sm:h-14 items-center justify-center gap-2 px-4 sm:px-5 -skew-x-12 border border-white/18 bg-[#131720]/92 hover:border-amber-400/80 hover:bg-[#1a202c] transition-all active:scale-95 whitespace-nowrap shrink-0"
            >
              <Trophy className="h-4 w-4 skew-x-12 text-amber-400 group-hover:text-amber-300" />
              <span className="skew-x-12 font-display text-xs sm:text-sm font-bold uppercase tracking-wider text-white">
                Records
              </span>
            </button>

            <button
              type="button"
              onClick={onSettings}
              className="group flex h-12 sm:h-14 items-center justify-center gap-2 px-4 sm:px-5 -skew-x-12 border border-white/18 bg-[#131720]/92 hover:border-white/45 hover:bg-[#1a202c] transition-all active:scale-95 whitespace-nowrap shrink-0"
            >
              <Settings className="h-4 w-4 skew-x-12 text-slate-300 group-hover:text-white" />
              <span className="skew-x-12 font-display text-xs sm:text-sm font-bold uppercase tracking-wider text-white">
                Settings
              </span>
            </button>
          </div>

          {/* Dominant Primary Action: PLAY RACE */}
          <button
            type="button"
            onClick={onPlay}
            className="group flex h-14 sm:h-16 items-center justify-center gap-3 px-8 sm:px-10 -skew-x-12 bg-gradient-to-r from-red-600 via-orange-500 to-amber-400 hover:from-orange-500 hover:to-amber-300 text-slate-950 shadow-[0_12px_36px_rgba(255,85,0,0.45)] border border-amber-200/70 transition-all hover:-translate-y-0.5 active:translate-y-0 active:scale-98 whitespace-nowrap shrink-0"
          >
            <Play className="h-5 w-5 skew-x-12 fill-slate-950" />
            <span className="skew-x-12 font-display text-lg sm:text-xl font-bold italic uppercase tracking-wider">
              Play Race
            </span>
            <Flag className="h-4 w-4 skew-x-12 opacity-80" />
          </button>
        </div>
      </div>
    </div>
  );
};
