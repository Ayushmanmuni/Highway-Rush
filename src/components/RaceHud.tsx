import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  Flame,
  Lightbulb,
  Megaphone,
  Moon,
  Pause,
  Sun,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ActiveMission, HudSnapshot, TouchInputState } from '../game/types';

interface RaceHudProps {
  hud: HudSnapshot;
  topMission: ActiveMission | null;
  touchEnabled: boolean;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onHorn: () => void;
  onHighBeam: () => void;
  onTouchChange: (partial: Partial<TouchInputState>) => void;
}

function formatRankOrdinal(rank: number): string {
  if (rank === 1) return '1st';
  if (rank === 2) return '2nd';
  if (rank === 3) return '3rd';
  return `${rank}th`;
}

function formatCountdown(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function RaceHud({
  hud,
  topMission,
  touchEnabled,
  onTogglePause,
  onToggleMute,
  onToggleCamera,
  onHorn,
  onHighBeam,
  onTouchChange,
}: RaceHudProps) {
  const healthPct = Math.max(0, Math.min(100, Math.round((hud.health / hud.maxHealth) * 100)));
  const healthColor =
    healthPct > 55 ? 'bg-emerald-500' : healthPct > 28 ? 'bg-amber-500' : 'bg-red-500';
  const distanceKm = (hud.distanceMeters / 1000).toFixed(2);

  const stageProgressPct =
    hud.gameMode === 'stage' && hud.targetDistanceMeters > 0
      ? Math.min(100, Math.round((hud.distanceMeters / hud.targetDistanceMeters) * 100))
      : 0;
  const nextCheckpointMeters = (Math.floor(hud.distanceMeters / 1500) + 1) * 1500;
  const endlessProgressPct = Math.min(
    100,
    Math.round(((hud.distanceMeters % 1500) / 1500) * 100)
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between select-none">
      {/* Subtle Top Scrim */}
      <div className="bg-gradient-to-b from-slate-950/78 via-slate-950/38 to-transparent px-3 pt-2.5 pb-6 sm:px-6 sm:pt-4">
        <div className="flex items-start justify-between gap-2 sm:gap-4">
          {/* Top-Left: Rank, Mode Objective & Location */}
          <div className="drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] min-w-0 max-w-[260px] sm:max-w-xs">
            <div className="flex items-baseline gap-2 sm:gap-3">
              <span className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold text-amber-400 tabular-nums leading-none">
                {formatRankOrdinal(hud.playerRank)}
                <span className="text-xs sm:text-sm font-medium text-slate-300">/{hud.totalRacers}</span>
              </span>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span className="font-[family-name:var(--font-mono)] text-sm sm:text-lg font-semibold text-white tabular-nums">
                {distanceKm}
                {hud.gameMode === 'stage' && hud.targetDistanceMeters > 0
                  ? ` / ${(hud.targetDistanceMeters / 1000).toFixed(2)} km`
                  : ' km'}
              </span>
            </div>

            {hud.gameMode === 'stage' && hud.targetDistanceMeters > 0 && (
              <div className="mt-1.5">
                <div className="flex items-center justify-between text-[10px] text-amber-200 tabular-nums">
                  <span>Stage {hud.careerStage} Finish</span>
                  <span>{stageProgressPct}%</span>
                </div>
                <div className="mt-0.5 h-1.5 w-full bg-slate-950/75 overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all duration-150"
                    style={{ width: `${stageProgressPct}%` }}
                  />
                </div>
              </div>
            )}

            {hud.gameMode === 'time_attack' && (
              <div className="mt-1 inline-flex items-center gap-1.5 text-xs font-bold tabular-nums">
                <Timer
                  className={`h-3.5 w-3.5 ${
                    hud.timeRemainingSec <= 15 ? 'text-red-400' : 'text-sky-300'
                  }`}
                />
                <span
                  className={`font-[family-name:var(--font-mono)] ${
                    hud.timeRemainingSec <= 15 ? 'text-red-300' : 'text-white'
                  }`}
                >
                  {formatCountdown(hud.timeRemainingSec)}
                </span>
                <span className="text-[11px] font-medium text-slate-300">90s Sprint</span>
              </div>
            )}

            {hud.gameMode === 'endless' && (
              <div className="mt-1.5">
                <div className="flex items-center justify-between text-[10px] text-emerald-200 tabular-nums">
                  <span>Next +15 HP Checkpoint</span>
                  <span>{(nextCheckpointMeters / 1000).toFixed(1)} km</span>
                </div>
                <div className="mt-0.5 h-1.5 w-full bg-slate-950/75 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-150"
                    style={{ width: `${endlessProgressPct}%` }}
                  />
                </div>
              </div>
            )}

            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs text-slate-200">
              <span className="font-medium text-white">{hud.zoneName}</span>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span className="text-amber-300 font-medium">{hud.biomeName}</span>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span className="text-sky-300 font-medium">{hud.seasonName}</span>
              {hud.activePhenomenon !== 'clear' && (
                <>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <span className="text-emerald-300 font-medium">{hud.phenomenonLabel}</span>
                </>
              )}
            </div>
            <div className="mt-0.5 text-[10px] sm:text-[11px] font-medium text-sky-200/90 truncate">
              {hud.surfaceHint}
            </div>
          </div>

          {/* Top-Center Live Score, Near-Miss Combo & Warnings */}
          <div className="flex flex-col items-center gap-1 max-w-md text-center drop-shadow-[0_2px_8px_rgba(0,0,0,0.98)]">
            <div className="flex items-baseline gap-2.5">
              <span className="font-[family-name:var(--font-mono)] text-base sm:text-xl font-bold text-white tabular-nums">
                {hud.score.toLocaleString('en-IN')}
                <span className="ml-1 text-[10px] font-semibold text-slate-300 uppercase">pts</span>
              </span>
              {hud.comboCount > 1 && (
                <span className="font-[family-name:var(--font-display)] text-sm sm:text-base font-extrabold text-amber-400 tabular-nums">
                  x{hud.comboCount}
                </span>
              )}
            </div>

            {hud.comboCount > 1 && hud.comboTimerRatio > 0 && (
              <div className="h-1 w-24 sm:w-28 bg-slate-950/70 overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-75"
                  style={{ width: `${Math.round(hud.comboTimerRatio * 100)}%` }}
                />
              </div>
            )}

            {hud.lastComboText && (
              <div className="font-[family-name:var(--font-display)] text-xs sm:text-sm font-bold tracking-wider text-emerald-300 uppercase">
                {hud.lastComboText}
              </div>
            )}

            <div className="hidden md:flex flex-col items-center gap-1">
              {hud.wrongSideWarning && (
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-red-300">
                  <AlertTriangle className="h-3.5 w-3.5 text-red-400 shrink-0" />
                  <span>
                    {hud.dayTime.isNightMode
                      ? 'Wrong-Side Traffic Ahead — Flash High-Beam (F) & Steer!'
                      : 'Wrong-Side Vehicle Ahead — Steer Clear!'}
                  </span>
                </div>
              )}

              {!hud.wrongSideWarning && hud.speedBreakerWarning && (
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-200">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span>Unpainted Speed Breaker Ahead — Brake Under 74 km/h</span>
                </div>
              )}

              {!hud.wrongSideWarning && !hud.speedBreakerWarning && (hud.chowkWarning || hud.cattleWarning) && (
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                  <Megaphone className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span>
                    {hud.cattleWarning
                      ? 'Cattle Near Shoulder — Honk (Space) to Nudge Back'
                      : 'Village Chowk Ahead — Watch for Emerging Bikes'}
                  </span>
                </div>
              )}

              {hud.lastEventText && (
                <div
                  className={`text-xs font-semibold ${
                    hud.lastEventTone === 'emerald'
                      ? 'text-emerald-300'
                      : hud.lastEventTone === 'crimson'
                      ? 'text-red-300'
                      : 'text-amber-300'
                  }`}
                >
                  {hud.lastEventText}
                </div>
              )}
            </div>
          </div>

          {/* Top-Right: 24h Clock, Controls, Health & Compact Mission Tracker */}
          <div className="pointer-events-auto flex flex-col items-end gap-1.5 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] shrink-0">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="flex items-center gap-1.5 pr-2 border-r border-white/20">
                {hud.dayTime.isNightMode ? (
                  <Moon className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-sky-300 shrink-0" />
                ) : (
                  <Sun className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-amber-400 shrink-0" />
                )}
                <div className="text-right">
                  <div className="font-[family-name:var(--font-mono)] text-xs sm:text-sm font-semibold text-white tabular-nums leading-tight">
                    {hud.dayTime.formattedTime}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-200 leading-tight whitespace-nowrap">
                    {hud.dayTime.phaseLabel}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onToggleCamera}
                title="Switch Camera (C)"
                className="inline-flex items-center gap-1 py-1 px-1.5 text-xs font-semibold text-slate-100 hover:text-amber-300 active:scale-95 transition-colors whitespace-nowrap shrink-0"
              >
                <Camera className="h-4 w-4 text-amber-400" />
                <span className="hidden sm:inline">{hud.cameraMode === 'cockpit' ? 'Cockpit' : 'Chase'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                aria-label={hud.muted ? 'Unmute' : 'Mute'}
                className="p-1.5 text-slate-100 hover:text-amber-300 active:scale-95 transition-colors"
              >
                {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={onTogglePause}
                aria-label="Pause race"
                className="p-1.5 text-slate-100 hover:text-amber-300 active:scale-95 transition-colors"
              >
                <Pause className="h-4 w-4" />
              </button>
            </div>

            <div className="w-36 sm:w-48">
              <div className="flex items-center justify-between text-[11px] tabular-nums">
                <span className="font-medium text-slate-200">Health</span>
                <span className="font-[family-name:var(--font-mono)] font-semibold text-white">
                  {hud.health}/{hud.maxHealth}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full bg-slate-950/65 overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${healthColor}`}
                  style={{ width: `${healthPct}%` }}
                />
              </div>
            </div>

            {topMission && (
              <div className="hidden sm:block text-[10px] text-slate-300 text-right tabular-nums max-w-[200px] truncate">
                Contract: <span className="text-emerald-300 font-semibold">{topMission.title}</span>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Compact Warning Row */}
        <div className="mt-1.5 flex md:hidden flex-col items-center gap-0.5 text-center drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
          {hud.wrongSideWarning && (
            <div className="text-[11px] font-bold text-red-300">Wrong-Side Traffic Ahead!</div>
          )}
          {!hud.wrongSideWarning && hud.speedBreakerWarning && (
            <div className="text-[11px] font-bold text-amber-300">Speed Breaker Ahead — Slow &lt;74 km/h</div>
          )}
          {!hud.gtaBanner && !hud.wrongSideWarning && !hud.speedBreakerWarning && hud.lastEventText && (
            <div className="text-[11px] font-semibold text-amber-300">{hud.lastEventText}</div>
          )}
        </div>
      </div>

      {/* GTA-Style Transparent Top-Center Place, Season & Checkpoint Banner */}
      {hud.gtaBanner && (
        <div
          key={hud.gtaBanner.id}
          className="gta-banner-anim pointer-events-none fixed top-20 sm:top-24 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center text-center px-4 w-full max-w-xl"
        >
          <div className="font-[family-name:var(--font-display)] text-2xl sm:text-4xl font-extrabold uppercase tracking-[0.14em] text-amber-300/95 [text-shadow:0_2px_10px_rgba(0,0,0,0.95),0_0_2px_rgba(0,0,0,1)]">
            {hud.gtaBanner.title}
          </div>
          {hud.gtaBanner.subtitle && (
            <div className="mt-0.5 font-[family-name:var(--font-sans)] text-xs sm:text-sm font-semibold tracking-[0.22em] uppercase text-white/90 [text-shadow:0_2px_8px_rgba(0,0,0,0.98)]">
              {hud.gtaBanner.subtitle}
            </div>
          )}
        </div>
      )}

      {/* Bottom Edge: Unboxed Telemetry + Ergonomic Mobile/PC Controls */}
      <div className="bg-gradient-to-t from-slate-950/88 via-slate-950/48 to-transparent px-3 pb-3 pt-6 sm:px-6 sm:pb-5">
        <div className="flex items-end justify-between gap-2 sm:gap-4">
          {touchEnabled ? (
            <div className="pointer-events-auto flex items-center gap-2 sm:gap-3 touch-none">
              <button
                type="button"
                aria-label="Steer Left"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onTouchChange({ left: true });
                }}
                onPointerUp={() => onTouchChange({ left: false })}
                onPointerLeave={() => onTouchChange({ left: false })}
                onPointerCancel={() => onTouchChange({ left: false })}
                className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-xl border border-white/30 bg-slate-950/55 text-white active:bg-amber-500 active:text-slate-950 touch-none"
              >
                <ArrowLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                aria-label="Steer Right"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onTouchChange({ right: true });
                }}
                onPointerUp={() => onTouchChange({ right: false })}
                onPointerLeave={() => onTouchChange({ right: false })}
                onPointerCancel={() => onTouchChange({ right: false })}
                className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-xl border border-white/30 bg-slate-950/55 text-white active:bg-amber-500 active:text-slate-950 touch-none"
              >
                <ArrowRight className="h-6 w-6" />
              </button>
            </div>
          ) : (
            <div className="hidden lg:block w-36" />
          )}

          {/* Center Unboxed Telemetry Strip */}
          <div className="pointer-events-auto mx-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-2 sm:gap-x-6 drop-shadow-[0_2px_6px_rgba(0,0,0,0.98)]">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="flex items-baseline gap-1">
                <span className="font-[family-name:var(--font-display)] text-3xl sm:text-4xl font-bold text-white tabular-nums leading-none">
                  {hud.speedKmh}
                </span>
                <span className="text-[11px] sm:text-xs font-medium text-slate-300">km/h</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="font-[family-name:var(--font-mono)] text-xs font-bold text-amber-400 tabular-nums">
                  G{hud.gear}/{hud.maxGears}
                </span>
                <div className="mt-1 h-1.5 w-10 sm:w-12 bg-slate-950/75 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-75 ${
                      hud.rpmRatio > 0.85 ? 'bg-red-500' : 'bg-amber-400'
                    }`}
                    style={{ width: `${Math.round(hud.rpmRatio * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="w-24 sm:w-32 border-l border-white/20 pl-3 sm:pl-4">
              <div className="flex items-center justify-between text-[11px] tabular-nums">
                <span className="font-semibold text-slate-200">
                  {hud.isBoosting ? 'Boost' : hud.isDrafting ? 'Draft' : 'Slipstream'}
                </span>
                <span className="font-[family-name:var(--font-mono)] text-sky-300">
                  {hud.boostCharge}%
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full bg-slate-950/75 overflow-hidden">
                <div
                  className={`h-full transition-all duration-100 ${
                    hud.isBoosting ? 'bg-amber-400' : hud.isDrafting ? 'bg-sky-400' : 'bg-sky-500'
                  }`}
                  style={{ width: `${hud.boostCharge}%` }}
                />
              </div>
            </div>

            <div className="flex items-center gap-3 border-l border-white/20 pl-3 sm:pl-4">
              <button
                type="button"
                onClick={onHorn}
                className={`inline-flex items-center gap-1 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  hud.hornActive
                    ? 'text-amber-300 scale-105'
                    : 'text-amber-400 hover:text-amber-300 active:scale-95'
                }`}
              >
                <Megaphone className="h-4 w-4" />
                <span>Horn</span>
              </button>

              <button
                type="button"
                onClick={onHighBeam}
                className={`inline-flex items-center gap-1 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  hud.highBeamActive
                    ? 'text-yellow-300 scale-105'
                    : hud.dayTime.isNightMode
                    ? 'text-yellow-300 hover:text-yellow-200'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                <Lightbulb className="h-4 w-4" />
                <span>Dipper (F)</span>
              </button>
            </div>

            {(hud.rivalsAhead || hud.rivalsBehind) && (
              <div className="hidden lg:flex items-center gap-3 border-l border-white/20 pl-4 text-xs text-slate-200 tabular-nums whitespace-nowrap">
                {hud.rivalsAhead && (
                  <span>
                    Ahead: <strong className="text-white">{hud.rivalsAhead.name.split(' ')[0]}</strong> +
                    {Math.round(hud.rivalsAhead.gapMeters)}m
                  </span>
                )}
                {hud.rivalsBehind && (
                  <span>
                    Behind: <strong className="text-slate-200">{hud.rivalsBehind.name.split(' ')[0]}</strong>{' '}
                    {Math.round(hud.rivalsBehind.gapMeters)}m
                  </span>
                )}
              </div>
            )}
          </div>

          {touchEnabled ? (
            <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2.5 touch-none">
              <button
                type="button"
                aria-label="Slipstream Boost"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onTouchChange({ boost: true });
                }}
                onPointerUp={() => onTouchChange({ boost: false })}
                onPointerLeave={() => onTouchChange({ boost: false })}
                onPointerCancel={() => onTouchChange({ boost: false })}
                className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-xl border border-sky-400/60 bg-slate-950/55 text-sky-300 active:bg-sky-400 active:text-slate-950 touch-none"
              >
                <Flame className="h-5 w-5 sm:h-6 sm:w-6" />
              </button>
              <button
                type="button"
                aria-label="Brake"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onTouchChange({ brake: true });
                }}
                onPointerUp={() => onTouchChange({ brake: false })}
                onPointerLeave={() => onTouchChange({ brake: false })}
                onPointerCancel={() => onTouchChange({ brake: false })}
                className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-xl border border-red-400/60 bg-slate-950/55 text-red-300 active:bg-red-500 active:text-white touch-none"
              >
                <ArrowDown className="h-5 w-5 sm:h-6 sm:w-6" />
              </button>
              <button
                type="button"
                aria-label="Throttle"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onTouchChange({ throttle: true });
                }}
                onPointerUp={() => onTouchChange({ throttle: false })}
                onPointerLeave={() => onTouchChange({ throttle: false })}
                onPointerCancel={() => onTouchChange({ throttle: false })}
                className="flex h-15 w-15 sm:h-16 sm:w-16 items-center justify-center rounded-xl border-2 border-amber-400/80 bg-amber-500/30 text-amber-200 active:bg-amber-500 active:text-slate-950 touch-none"
              >
                <ArrowUp className="h-6 w-6 sm:h-7 sm:w-7" />
              </button>
            </div>
          ) : (
            <div className="hidden lg:block w-36" />
          )}
        </div>
      </div>
    </div>
  );
}
