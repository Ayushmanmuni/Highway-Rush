import React from 'react';
import {
  Coins,
  Flag,
  Gauge,
  Home,
  Medal,
  RotateCcw,
  Route,
  Target,
  Trophy,
  Wrench,
} from 'lucide-react';
import { HudSnapshot, RunOutcome } from '../game/types';

interface GameOverScreenProps {
  snapshot: HudSnapshot;
  status: 'victory' | 'time_up' | 'wrecked';
  bestDistance: number;
  isNewBestDistance?: boolean;
  outcome?: RunOutcome | null;
  speedUnit?: 'kmh' | 'mph';
  onRetry: () => void;
  onGarage: () => void;
  onHome: () => void;
}

export const GameOverScreen: React.FC<GameOverScreenProps> = ({
  snapshot,
  status,
  bestDistance,
  isNewBestDistance = false,
  outcome = null,
  speedUnit = 'kmh',
  onRetry,
  onGarage,
  onHome,
}) => {
  const newBest = isNewBestDistance || snapshot.distanceMeters > bestDistance;
  const creditsEarned = outcome?.totalCreditsEarned ?? Math.round(snapshot.score / 10);
  const peakSpeedVal =
    speedUnit === 'mph'
      ? Math.round(snapshot.peakSpeedKmh * 0.621371)
      : Math.round(snapshot.peakSpeedKmh);
  const speedUnitLabel = speedUnit === 'mph' ? 'mph' : 'km/h';

  const titles = {
    victory: 'Stage Cleared',
    time_up: 'Time Expired',
    wrecked: 'Wrecked',
  };

  const subtitles = {
    victory: `Finished ${snapshot.playerRank}${snapshot.playerRank === 1 ? 'st' : snapshot.playerRank === 2 ? 'nd' : snapshot.playerRank === 3 ? 'rd' : 'th'} of ${snapshot.totalRacers}`,
    time_up: 'Sprint timer reached zero',
    wrecked: 'Chassis armor depleted',
  };

  const titleTone =
    status === 'victory'
      ? 'text-emerald-400'
      : status === 'time_up'
      ? 'text-amber-400'
      : 'text-orange-500';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0d12]/94 p-4 sm:p-6 select-none overflow-y-auto nitro-scroll">
      <div className="w-full max-w-xl nitro-chamfer border border-orange-500/35 bg-[#10131a] p-6 sm:p-8 shadow-[0_24px_64px_rgba(0,0,0,0.85)] space-y-6">
        <div className="xtreme-hazard h-1.5 w-full" />

        {/* Outcome Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-400">
              {snapshot.stateName} · {snapshot.zoneName}
            </p>
            <h2
              className={`font-display text-3xl sm:text-5xl font-bold italic uppercase leading-none mt-1 ${titleTone}`}
            >
              {titles[status]}
            </h2>
            <p className="mt-1 text-xs text-slate-300">{subtitles[status]}</p>
          </div>

          <div className="flex items-center gap-2 -skew-x-12 border border-orange-500/35 bg-[#171b24] px-4 py-2 shrink-0 self-start sm:self-auto">
            <Medal className="h-4 w-4 skew-x-12 text-amber-400" />
            <span className="skew-x-12 font-display text-lg font-bold text-white tabular-nums">
              Rank {snapshot.playerRank}/{snapshot.totalRacers}
            </span>
          </div>
        </div>

        {/* Telemetry Summary Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="border border-white/10 bg-[#151923] p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Route className="h-3.5 w-3.5 text-orange-400" />
                Distance
              </span>
              {newBest && (
                <span className="font-display text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  New Best
                </span>
              )}
            </div>
            <div className="font-mono text-xl sm:text-2xl font-bold text-amber-300 tabular-nums">
              {Math.round(snapshot.distanceMeters).toLocaleString()} m
            </div>
          </div>

          <div className="border border-white/10 bg-[#151923] p-4 space-y-1">
            <div className="flex items-center gap-1 text-xs text-slate-400">
              <Trophy className="h-3.5 w-3.5 text-white" />
              <span>Score</span>
            </div>
            <div className="font-mono text-xl sm:text-2xl font-bold text-white tabular-nums">
              {Math.round(snapshot.score).toLocaleString()}
            </div>
          </div>

          <div className="border border-white/10 bg-[#151923] p-4 space-y-1">
            <div className="flex items-center gap-1 text-xs text-slate-400">
              <Coins className="h-3.5 w-3.5 text-emerald-400" />
              <span>Credits</span>
            </div>
            <div className="font-mono text-xl sm:text-2xl font-bold text-emerald-400 tabular-nums">
              +{creditsEarned.toLocaleString()}
            </div>
          </div>

          <div className="border border-white/10 bg-[#151923] p-4 space-y-1">
            <div className="flex items-center gap-1 text-xs text-slate-400">
              <Gauge className="h-3.5 w-3.5 text-orange-400" />
              <span>Top Speed</span>
            </div>
            <div className="font-mono text-xl font-bold text-orange-300 tabular-nums">
              {peakSpeedVal} {speedUnitLabel}
            </div>
          </div>

          <div className="border border-white/10 bg-[#151923] p-4 space-y-1">
            <div className="flex items-center gap-1 text-xs text-slate-400">
              <Target className="h-3.5 w-3.5 text-amber-400" />
              <span>Near Misses</span>
            </div>
            <div className="font-mono text-xl font-bold text-amber-300 tabular-nums">
              {snapshot.nearMisses}
            </div>
          </div>

          <div className="border border-white/10 bg-[#151923] p-4 space-y-1">
            <div className="flex items-center gap-1 text-xs text-slate-400">
              <Flag className="h-3.5 w-3.5 text-slate-300" />
              <span>Best Record</span>
            </div>
            <div className="font-mono text-xl font-bold text-slate-200 tabular-nums">
              {Math.round(Math.max(bestDistance, snapshot.distanceMeters)).toLocaleString()} m
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-3 pt-1">
          <button
            type="button"
            onClick={onRetry}
            className="flex h-13 w-full items-center justify-center gap-2.5 -skew-x-12 bg-gradient-to-r from-[#ff7a1a] via-[#ff5500] to-[#ea4800] hover:brightness-110 text-slate-950 shadow-[0_10px_28px_rgba(255,85,0,0.4)] border border-amber-300/60 transition-all active:scale-98"
          >
            <RotateCcw className="h-4 w-4 skew-x-12" />
            <span className="skew-x-12 font-display text-base font-bold italic uppercase tracking-wider">
              Retry Stage
            </span>
          </button>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onGarage}
              className="flex h-12 items-center justify-center gap-2 -skew-x-12 border border-orange-500/35 bg-[#161a24] hover:border-orange-400 hover:bg-[#1e2330] text-white transition-colors active:scale-98"
            >
              <Wrench className="h-4 w-4 skew-x-12 text-orange-400" />
              <span className="skew-x-12 font-display text-sm font-bold uppercase tracking-wider">
                Garage
              </span>
            </button>

            <button
              type="button"
              onClick={onHome}
              className="flex h-12 items-center justify-center gap-2 -skew-x-12 border border-white/16 bg-[#161a24] hover:border-white/35 hover:bg-[#1e2330] text-white transition-colors active:scale-98"
            >
              <Home className="h-4 w-4 skew-x-12 text-slate-300" />
              <span className="skew-x-12 font-display text-sm font-bold uppercase tracking-wider">
                Main Menu
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
