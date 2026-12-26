import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  Flame,
  Lightbulb,
  MapPin,
  Megaphone,
  Moon,
  Pause,
  Shield,
  Sun,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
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

function formatRankParts(rank: number): { num: string; suffix: string } {
  if (rank === 1) return { num: '1', suffix: 'ST' };
  if (rank === 2) return { num: '2', suffix: 'ND' };
  if (rank === 3) return { num: '3', suffix: 'RD' };
  return { num: String(rank), suffix: 'TH' };
}

function formatCountdown(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function SpeedArcGauge({
  speedKmh,
  rpmRatio,
  gear,
  maxGears,
  isBoosting,
}: {
  speedKmh: number;
  rpmRatio: number;
  gear: number;
  maxGears: number;
  isBoosting: boolean;
}) {
  const radius = 36;
  const strokeWidth = 5.5;
  const circumference = 2 * Math.PI * radius;
  // 240° sweep arc (from 150° to 390°)
  const arcFraction = 240 / 360;
  const arcLength = circumference * arcFraction;
  const clampedRpm = Math.max(0, Math.min(1, speedKmh === 0 ? 0.04 : rpmRatio));
  const dashOffset = arcLength * (1 - clampedRpm);

  const arcColor = isBoosting
    ? '#38bdf8'
    : clampedRpm > 0.85
    ? '#ef4444'
    : clampedRpm > 0.62
    ? '#f59e0b'
    : '#10b981';

  const isStopped = speedKmh === 0;

  return (
    <div className="relative flex h-[84px] w-[84px] sm:h-[96px] sm:w-[96px] items-center justify-center shrink-0">
      <svg
        viewBox="0 0 96 96"
        className="h-full w-full -rotate-[210deg] overflow-visible"
        aria-hidden="true"
      >
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${arcLength} ${circumference}`}
        />
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke={arcColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${arcLength} ${circumference}`}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset,stroke] duration-75"
          style={{ filter: `drop-shadow(0 0 6px ${arcColor}88)` }}
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center pt-1">
        <span className="font-[family-name:var(--font-display)] text-2xl sm:text-[28px] font-bold leading-none text-white tabular-nums tracking-tight">
          {speedKmh}
        </span>
        <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-300">
          km/h
        </span>
        <div
          className={`mt-1 px-1.5 py-[1px] rounded text-[9px] font-[family-name:var(--font-mono)] font-bold leading-tight tabular-nums ${
            isStopped
              ? 'bg-amber-500/25 text-amber-300 border border-amber-400/40'
              : isBoosting
              ? 'bg-sky-500/30 text-sky-200 border border-sky-400/50'
              : 'bg-white/10 text-amber-300 border border-white/15'
          }`}
        >
          {isStopped ? 'STOP · N' : `G${gear}/${maxGears}`}
        </div>
      </div>
    </div>
  );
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
  const rankParts = formatRankParts(hud.playerRank);
  const healthPct = Math.max(0, Math.min(100, Math.round((hud.health / hud.maxHealth) * 100)));
  const healthBarClass =
    healthPct > 55
      ? 'from-emerald-500 to-emerald-400'
      : healthPct > 28
      ? 'from-amber-500 to-yellow-400'
      : 'from-red-600 to-rose-400 animate-pulse';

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
  const missionPct =
    topMission && topMission.target > 0
      ? Math.min(100, Math.round((topMission.progress / topMission.target) * 100))
      : 0;

  // Compact radar dots mapped relative to player (±150m window)
  const sortedPack = hud.standings ?? [];
  const activeAlert = hud.wrongSideWarning
    ? {
        tone: 'red' as const,
        icon: 'alert' as const,
        text: hud.dayTime.isNightMode
          ? 'Wrong-Side Ahead — Flash Dipper (F)!'
          : 'Wrong-Side Vehicle Ahead!',
      }
    : hud.speedBreakerWarning
    ? {
        tone: 'amber' as const,
        icon: 'alert' as const,
        text: 'Speed Breaker — Slow Below 74 km/h',
      }
    : hud.cattleWarning
    ? {
        tone: 'yellow' as const,
        icon: 'horn' as const,
        text: 'Cattle on Shoulder — Honk (Space)',
      }
    : hud.chowkWarning
    ? {
        tone: 'yellow' as const,
        icon: 'horn' as const,
        text: 'Village Chowk — Watch Cross Traffic',
      }
    : null;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between select-none">
      {/* Top Bar */}
      <div className="flex items-start justify-between gap-2 px-3 pt-2.5 sm:px-5 sm:pt-3.5">
        {/* TOP-LEFT: Position, Distance, Progress & Live Pack Radar */}
        <div className="min-w-0 max-w-[230px] sm:max-w-[275px] rounded-2xl border border-white/12 bg-slate-950/62 px-3 py-2.5 sm:px-3.5 sm:py-3 backdrop-blur-md shadow-[0_8px_28px_rgba(0,0,0,0.45)]">
          <div className="flex items-center justify-between gap-3">
            {/* Rank badge */}
            <div className="flex items-baseline gap-0.5 leading-none">
              <span className="font-[family-name:var(--font-display)] text-3xl sm:text-[34px] font-bold text-amber-400 tabular-nums">
                {rankParts.num}
              </span>
              <span className="font-[family-name:var(--font-display)] text-xs font-bold text-amber-300/90">
                {rankParts.suffix}
              </span>
              <span className="ml-0.5 text-[11px] font-medium text-slate-400 tabular-nums">
                /{hud.totalRacers}
              </span>
            </div>

            {/* Distance / Mode counter */}
            <div className="text-right">
              <div className="font-[family-name:var(--font-mono)] text-sm sm:text-base font-bold text-white tabular-nums leading-tight">
                {distanceKm}
                <span className="ml-0.5 text-[10px] font-semibold text-slate-400">
                  {hud.gameMode === 'stage' && hud.targetDistanceMeters > 0
                    ? `/${(hud.targetDistanceMeters / 1000).toFixed(1)}km`
                    : 'km'}
                </span>
              </div>
              {hud.gameMode === 'time_attack' ? (
                <div
                  className={`inline-flex items-center gap-1 text-[10px] font-[family-name:var(--font-mono)] font-bold tabular-nums ${
                    hud.timeRemainingSec <= 15 ? 'text-red-400 animate-pulse' : 'text-sky-300'
                  }`}
                >
                  <Timer className="h-3 w-3" />
                  {formatCountdown(hud.timeRemainingSec)}
                </div>
              ) : (
                <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  {hud.gameMode === 'stage' ? `Stage ${hud.careerStage}` : 'Endless'}
                </div>
              )}
            </div>
          </div>

          {/* Stage / Checkpoint Progress Bar */}
          {hud.gameMode === 'stage' && hud.targetDistanceMeters > 0 && (
            <div className="mt-2">
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-150"
                  style={{ width: `${stageProgressPct}%` }}
                />
              </div>
            </div>
          )}

          {hud.gameMode === 'endless' && (
            <div className="mt-2">
              <div className="flex items-center justify-between text-[9px] text-emerald-300/90 uppercase tracking-wider tabular-nums mb-0.5">
                <span>+15 HP Checkpoint</span>
                <span>{(nextCheckpointMeters / 1000).toFixed(1)} km</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-300 transition-all duration-150"
                  style={{ width: `${endlessProgressPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Compact Live Pack Radar */}
          {sortedPack.length > 1 && (
            <div className="mt-2.5 pt-2 border-t border-white/10">
              <div className="relative h-2.5 w-full rounded-full bg-white/8">
                <div className="absolute left-1/2 top-0 bottom-0 w-px bg-white/20" />
                {sortedPack.map((entry) => {
                  const clampedGap = Math.max(-140, Math.min(140, entry.gapMeters));
                  const leftPct = 50 + (clampedGap / 140) * 46;
                  return (
                    <div
                      key={entry.id}
                      title={`${entry.name} (${entry.gapMeters >= 0 ? '+' : ''}${Math.round(entry.gapMeters)}m)`}
                      className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-100 ${
                        entry.isPlayer
                          ? 'h-3 w-3 bg-amber-400 ring-2 ring-white shadow-[0_0_8px_rgba(251,191,36,0.9)] z-10'
                          : 'h-2 w-2 border border-white/60'
                      }`}
                      style={{
                        left: `${leftPct}%`,
                        backgroundColor: entry.isPlayer
                          ? undefined
                          : `#${entry.color.toString(16).padStart(6, '0')}`,
                      }}
                    />
                  );
                })}
              </div>
              <div className="mt-1 flex items-center justify-between gap-2 text-[10px] tabular-nums">
                <span className="truncate text-slate-400">
                  {hud.rivalsBehind ? (
                    <>
                      <span className="text-slate-300 font-semibold">
                        {hud.rivalsBehind.name.split(' ')[0]}
                      </span>{' '}
                      {Math.round(hud.rivalsBehind.gapMeters)}m
                    </>
                  ) : (
                    'Pack rear'
                  )}
                </span>
                <span className="truncate text-right text-slate-300">
                  {hud.rivalsAhead ? (
                    <>
                      <span className="text-sky-300 font-semibold">
                        {hud.rivalsAhead.name.split(' ')[0]}
                      </span>{' '}
                      +{Math.round(hud.rivalsAhead.gapMeters)}m
                    </>
                  ) : (
                    <span className="text-amber-300 font-semibold inline-flex items-center gap-0.5">
                      <Trophy className="h-2.5 w-2.5" /> Lead
                    </span>
                  )}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* TOP-CENTER: Score, Combo & Floating Hazard Alerts */}
        <div className="hidden sm:flex flex-col items-center gap-1.5 max-w-md text-center pt-0.5">
          <div className="flex items-center gap-2.5 rounded-full border border-white/12 bg-slate-950/60 px-4 py-1.5 backdrop-blur-md shadow-[0_6px_24px_rgba(0,0,0,0.4)]">
            <span className="font-[family-name:var(--font-mono)] text-base sm:text-lg font-bold text-white tabular-nums leading-none">
              {hud.score.toLocaleString('en-IN')}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              PTS
            </span>
            {hud.comboCount > 1 && (
              <span className="ml-1 rounded-full bg-amber-400/20 border border-amber-400/50 px-2 py-0.5 font-[family-name:var(--font-display)] text-xs font-extrabold text-amber-300 tabular-nums leading-none">
                ×{hud.comboCount}
              </span>
            )}
          </div>

          {hud.comboCount > 1 && hud.comboTimerRatio > 0 && (
            <div className="h-1 w-28 rounded-full bg-slate-950/75 overflow-hidden">
              <div
                className="h-full rounded-full bg-amber-400 transition-all duration-75"
                style={{ width: `${Math.round(hud.comboTimerRatio * 100)}%` }}
              />
            </div>
          )}

          {hud.lastComboText && (
            <div className="rounded-full bg-emerald-500/20 border border-emerald-400/45 px-3 py-0.5 font-[family-name:var(--font-display)] text-xs font-bold tracking-wider text-emerald-200 uppercase backdrop-blur-sm">
              {hud.lastComboText}
            </div>
          )}

          {activeAlert && (
            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-bold backdrop-blur-md shadow-lg ${
                activeAlert.tone === 'red'
                  ? 'border-red-400/70 bg-red-950/80 text-red-200 animate-pulse'
                  : activeAlert.tone === 'amber'
                  ? 'border-amber-400/70 bg-amber-950/80 text-amber-200'
                  : 'border-yellow-400/60 bg-slate-950/80 text-yellow-200'
              }`}
            >
              {activeAlert.icon === 'alert' ? (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Megaphone className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{activeAlert.text}</span>
            </div>
          )}

          {!activeAlert && hud.lastEventText && (
            <div
              className={`rounded-full px-3 py-0.5 text-[11px] font-semibold backdrop-blur-sm bg-slate-950/55 border border-white/10 ${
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

        {/* TOP-RIGHT: Location/Landmark, Clock, Controls & Contract */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5 shrink-0">
          <div className="flex items-center gap-2 rounded-2xl border border-white/12 bg-slate-950/62 px-3 py-2 backdrop-blur-md shadow-[0_8px_28px_rgba(0,0,0,0.45)]">
            {/* State/UT Location, Highway & Clock */}
            <div className="text-right pr-2.5 border-r border-white/12 min-w-0 max-w-[175px] sm:max-w-[235px]">
              <div className="flex items-center justify-end gap-1.5 text-[11px] sm:text-xs font-bold text-amber-300 truncate">
                <span className="rounded bg-amber-400/20 border border-amber-400/40 px-1 py-[1px] font-[family-name:var(--font-mono)] text-[9px] font-bold text-amber-200 shrink-0">
                  {hud.stateHighway}
                </span>
                <MapPin className="h-3 w-3 shrink-0" />
                <span className="truncate">{hud.stateName}</span>
              </div>
              <div className="mt-0.5 flex items-center justify-end gap-1.5 text-[10px] text-slate-300 whitespace-nowrap">
                <span className="truncate max-w-[100px] sm:max-w-[135px] text-sky-200">
                  {hud.minorPlace}
                </span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="inline-flex items-center gap-1 font-[family-name:var(--font-mono)] font-semibold text-white tabular-nums">
                  {hud.dayTime.isNightMode ? (
                    <Moon className="h-3 w-3 text-sky-300" />
                  ) : (
                    <Sun className="h-3 w-3 text-amber-400" />
                  )}
                  {hud.dayTime.formattedTime}
                </span>
              </div>
            </div>

            {/* Action Icons */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onToggleCamera}
                title="Switch Camera (C)"
                className="flex h-8 items-center gap-1 rounded-lg bg-white/8 hover:bg-white/16 px-2 text-[11px] font-semibold text-slate-100 transition-colors active:scale-95 whitespace-nowrap"
              >
                <Camera className="h-3.5 w-3.5 text-amber-400" />
                <span className="hidden md:inline">
                  {hud.cameraMode === 'cockpit' ? 'Cockpit' : 'Chase'}
                </span>
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={hud.muted ? 'Unmute' : 'Mute'}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/8 hover:bg-white/16 text-slate-100 transition-colors active:scale-95"
              >
                {hud.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={onTogglePause}
                aria-label="Pause race"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/8 hover:bg-white/16 text-slate-100 transition-colors active:scale-95"
              >
                <Pause className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Next Border, India Progress, Season & Weather Chips */}
          <div className="hidden sm:flex flex-wrap justify-end items-center gap-1.5 max-w-[340px]">
            <div className="inline-flex items-center gap-1 rounded-full border border-amber-400/25 bg-slate-950/60 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200 backdrop-blur-md tabular-nums">
              <span className="text-slate-400">Next →</span>
              <span>{hud.nextStateName}</span>
              <span className="text-slate-500">·</span>
              <span className="text-emerald-300 font-[family-name:var(--font-mono)]">
                {hud.statesVisitedCount}/36
              </span>
            </div>
            <div className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-slate-950/55 px-2.5 py-0.5 text-[10px] font-medium text-sky-200 backdrop-blur-md">
              <Wind className="h-2.5 w-2.5 text-sky-400" />
              <span>{hud.seasonName}</span>
              {hud.activePhenomenon !== 'clear' && (
                <>
                  <span className="text-slate-500">·</span>
                  <span className="text-emerald-300">{hud.phenomenonLabel}</span>
                </>
              )}
            </div>
            <div className="rounded-full border border-white/10 bg-slate-950/55 px-2.5 py-0.5 text-[10px] font-medium text-slate-300 backdrop-blur-md">
              {hud.stateRegion} · {hud.dayTime.phaseLabel}
            </div>
          </div>

          {topMission && (
            <div className="hidden sm:flex flex-col w-48 rounded-xl border border-emerald-400/20 bg-slate-950/58 px-2.5 py-1.5 backdrop-blur-md">
              <div className="flex items-center justify-between gap-2 text-[10px] tabular-nums">
                <span className="truncate font-semibold text-emerald-300">{topMission.title}</span>
                <span className="font-[family-name:var(--font-mono)] text-slate-300 shrink-0">
                  {Math.min(topMission.progress, topMission.target)}/{topMission.target}
                </span>
              </div>
              <div className="mt-1 h-1 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-400 transition-all duration-150"
                  style={{ width: `${missionPct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Score & Alert Row */}
      <div className="flex sm:hidden flex-col items-center gap-1 px-3 mt-1">
        <div className="flex items-center gap-2 rounded-full border border-white/12 bg-slate-950/60 px-3 py-1 backdrop-blur-md">
          <span className="font-[family-name:var(--font-mono)] text-sm font-bold text-white tabular-nums">
            {hud.score.toLocaleString('en-IN')} <span className="text-[9px] text-slate-400">PTS</span>
          </span>
          {hud.comboCount > 1 && (
            <span className="rounded bg-amber-400/25 px-1.5 text-[10px] font-bold text-amber-300 tabular-nums">
              ×{hud.comboCount}
            </span>
          )}
        </div>
        {activeAlert && (
          <div
            className={`rounded-full border px-3 py-0.5 text-[11px] font-bold backdrop-blur-md ${
              activeAlert.tone === 'red'
                ? 'border-red-400/70 bg-red-950/85 text-red-200'
                : 'border-amber-400/70 bg-amber-950/85 text-amber-200'
            }`}
          >
            {activeAlert.text}
          </div>
        )}
      </div>

      {/* GTA-Style Transparent Top-Center Place, Season & Checkpoint Banner */}
      {hud.gtaBanner && (
        <div
          key={hud.gtaBanner.id}
          className="gta-banner-anim pointer-events-none fixed top-24 sm:top-28 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center text-center px-4 w-full max-w-xl"
        >
          <div className="font-[family-name:var(--font-display)] text-2xl sm:text-4xl font-extrabold uppercase tracking-[0.14em] text-amber-300/95 [text-shadow:0_2px_12px_rgba(0,0,0,0.96),0_0_2px_rgba(0,0,0,1)]">
            {hud.gtaBanner.title}
          </div>
          {hud.gtaBanner.subtitle && (
            <div className="mt-0.5 font-[family-name:var(--font-sans)] text-xs sm:text-sm font-semibold tracking-[0.2em] uppercase text-white/90 [text-shadow:0_2px_8px_rgba(0,0,0,0.98)]">
              {hud.gtaBanner.subtitle}
            </div>
          )}
        </div>
      )}

      {/* Bottom Edge: Instrument Dashboard + Touch Controls */}
      <div className="mt-auto px-3 pb-3 pt-4 sm:px-5 sm:pb-4">
        <div className="flex items-end justify-between gap-2 sm:gap-4">
          {touchEnabled ? (
            <div className="pointer-events-auto flex items-center gap-2 touch-none">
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
                className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl border border-white/25 bg-slate-950/60 backdrop-blur-md text-white active:bg-amber-500 active:text-slate-950 touch-none"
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
                className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl border border-white/25 bg-slate-950/60 backdrop-blur-md text-white active:bg-amber-500 active:text-slate-950 touch-none"
              >
                <ArrowRight className="h-6 w-6" />
              </button>
            </div>
          ) : (
            <div className="hidden lg:block w-28" />
          )}

          {/* Sleek Glass Motorsport Telemetry Dashboard */}
          <div className="pointer-events-auto mx-auto flex items-center gap-3 sm:gap-4 rounded-2xl border border-white/14 bg-slate-950/68 px-3 py-1.5 sm:px-4 sm:py-2 backdrop-blur-xl shadow-[0_12px_36px_rgba(0,0,0,0.55)]">
            <SpeedArcGauge
              speedKmh={hud.speedKmh}
              rpmRatio={hud.rpmRatio}
              gear={hud.gear}
              maxGears={hud.maxGears}
              isBoosting={hud.isBoosting}
            />

            {/* Health + Boost Stacked Gauges */}
            <div className="flex flex-col gap-2 w-28 sm:w-40">
              {/* Integrity / Health */}
              <div>
                <div className="flex items-center justify-between text-[10px] tabular-nums mb-0.5">
                  <span className="inline-flex items-center gap-1 font-semibold uppercase tracking-wider text-slate-300">
                    <Shield
                      className={`h-3 w-3 ${
                        healthPct > 55
                          ? 'text-emerald-400'
                          : healthPct > 28
                          ? 'text-amber-400'
                          : 'text-red-400'
                      }`}
                    />
                    Armor
                  </span>
                  <span className="font-[family-name:var(--font-mono)] font-bold text-white">
                    {healthPct}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r transition-all duration-150 ${healthBarClass}`}
                    style={{ width: `${healthPct}%` }}
                  />
                </div>
              </div>

              {/* Slipstream / Boost */}
              <div>
                <div className="flex items-center justify-between text-[10px] tabular-nums mb-0.5">
                  <span className="inline-flex items-center gap-1 font-semibold uppercase tracking-wider text-slate-300">
                    <Flame
                      className={`h-3 w-3 ${
                        hud.isBoosting
                          ? 'text-amber-400'
                          : hud.isDrafting
                          ? 'text-sky-300'
                          : 'text-sky-500'
                      }`}
                    />
                    {hud.isBoosting ? 'Boost' : hud.isDrafting ? 'Drafting' : 'Nitro'}
                  </span>
                  <span className="font-[family-name:var(--font-mono)] font-bold text-sky-300">
                    {hud.boostCharge}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r transition-all duration-100 ${
                      hud.isBoosting
                        ? 'from-amber-400 to-yellow-200'
                        : hud.isDrafting
                        ? 'from-sky-400 to-cyan-200'
                        : 'from-sky-600 to-sky-400'
                    }`}
                    style={{ width: `${hud.boostCharge}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Quick Action Chips (compact icon-only on very narrow screens) */}
            <div className="flex flex-col gap-1.5 border-l border-white/12 pl-2.5 sm:pl-3">
              <button
                type="button"
                onClick={onHorn}
                aria-label="Horn"
                className={`inline-flex items-center justify-center sm:justify-start gap-1.5 rounded-lg border px-2 sm:px-2.5 py-1 text-[11px] font-semibold transition-all whitespace-nowrap ${
                  hud.hornActive
                    ? 'border-amber-400 bg-amber-400/25 text-amber-200 scale-105'
                    : 'border-white/12 bg-white/6 text-amber-300 hover:bg-white/14 active:scale-95'
                }`}
              >
                <Megaphone className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Horn</span>
                <kbd className="hidden md:inline ml-0.5 rounded bg-black/40 px-1 text-[9px] text-slate-300">Spc</kbd>
              </button>

              <button
                type="button"
                onClick={onHighBeam}
                aria-label="Dipper High Beam"
                className={`inline-flex items-center justify-center sm:justify-start gap-1.5 rounded-lg border px-2 sm:px-2.5 py-1 text-[11px] font-semibold transition-all whitespace-nowrap ${
                  hud.highBeamActive
                    ? 'border-yellow-300 bg-yellow-300/25 text-yellow-100 scale-105'
                    : hud.dayTime.isNightMode
                    ? 'border-yellow-400/40 bg-yellow-400/12 text-yellow-200 hover:bg-yellow-400/20'
                    : 'border-white/12 bg-white/6 text-slate-200 hover:bg-white/14 active:scale-95'
                }`}
              >
                <Lightbulb className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Dipper</span>
                <kbd className="hidden md:inline ml-0.5 rounded bg-black/40 px-1 text-[9px] text-slate-300">F</kbd>
              </button>
            </div>
          </div>

          {touchEnabled ? (
            <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 touch-none">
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
                className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl border border-sky-400/60 bg-slate-950/60 backdrop-blur-md text-sky-300 active:bg-sky-400 active:text-slate-950 touch-none"
              >
                <Flame className="h-5 w-5" />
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
                className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl border border-red-400/60 bg-slate-950/60 backdrop-blur-md text-red-300 active:bg-red-500 active:text-white touch-none"
              >
                <ArrowDown className="h-5 w-5" />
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
                className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl border-2 border-amber-400/80 bg-amber-500/30 backdrop-blur-md text-amber-100 active:bg-amber-500 active:text-slate-950 touch-none"
              >
                <ArrowUp className="h-6 w-6" />
              </button>
            </div>
          ) : (
            <div className="hidden lg:block w-28" />
          )}
        </div>
      </div>
    </div>
  );
}
