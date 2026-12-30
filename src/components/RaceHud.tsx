import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  CloudLightning,
  CloudRain,
  Flame,
  Lightbulb,
  Megaphone,
  Moon,
  Music,
  Pause,
  Shield,
  Snowflake,
  Sun,
  Timer,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { ActiveMission, HudSnapshot, TouchInputState } from '../game/types';

interface RaceHudProps {
  hud: HudSnapshot;
  topMission: ActiveMission | null;
  touchEnabled: boolean;
  speedUnit?: 'kmh' | 'mph';
  showFps?: boolean;
  fpsValue?: number;
  musicEnabled?: boolean;
  onToggleMusic?: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onHorn: () => void;
  onHighBeam: () => void;
  onTouchChange: (partial: Partial<TouchInputState>) => void;
}

const SEGMENT_INDICES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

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

function formatLapTime(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec)) return '--:--.--';
  const clamped = Math.max(0, sec);
  const mins = Math.floor(clamped / 60);
  const rem = clamped - mins * 60;
  const whole = Math.floor(rem);
  const hundredths = Math.floor((rem - whole) * 100);
  return `${mins}:${String(whole).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

function formatSectorTime(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec)) return '--.-';
  return sec.toFixed(1);
}

function formatDelta(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec)) return '--.--';
  const sign = sec <= 0 ? '-' : '+';
  return `${sign}${Math.abs(sec).toFixed(2)}s`;
}

function SpeedArcGauge({
  speedDisplay,
  unitLabel,
  speedKmh,
  rpmRatio,
  gear,
  maxGears,
  isBoosting,
}: {
  speedDisplay: number;
  unitLabel: string;
  speedKmh: number;
  rpmRatio: number;
  gear: number;
  maxGears: number;
  isBoosting: boolean;
}) {
  const radius = 38;
  const strokeWidth = 5.5;
  const circumference = 2 * Math.PI * radius;
  const arcFraction = 240 / 360;
  const arcLength = circumference * arcFraction;
  const clampedRpm = Math.max(0, Math.min(1, speedKmh === 0 ? 0.04 : rpmRatio));
  const dashOffset = arcLength * (1 - clampedRpm);

  const arcColor = isBoosting
    ? '#facc15'
    : clampedRpm > 0.85
    ? '#ef4444'
    : clampedRpm > 0.58
    ? '#ff5500'
    : '#f59e0b';

  const isStopped = speedKmh === 0;

  return (
    <div className="relative flex h-[86px] w-[86px] sm:h-[98px] sm:w-[98px] items-center justify-center shrink-0">
      <svg
        viewBox="0 0 96 96"
        className="h-full w-full -rotate-[210deg] overflow-visible"
        aria-hidden="true"
      >
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="rgba(8,10,14,0.34)"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth={strokeWidth}
          strokeLinecap="butt"
          strokeDasharray={`${arcLength} ${circumference}`}
        />
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke={arcColor}
          strokeWidth={strokeWidth}
          strokeLinecap="butt"
          strokeDasharray={`${arcLength} ${circumference}`}
          strokeDashoffset={dashOffset}
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center pt-1 [text-shadow:0_2px_8px_rgba(0,0,0,0.95)]">
        <span className="font-display text-2xl sm:text-[30px] font-bold italic leading-none text-white tabular-nums tracking-tight">
          {speedDisplay}
        </span>
        <span className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.14em] text-slate-200">
          {unitLabel}
        </span>
        <span
          className={`mt-0.5 px-1.5 py-[1px] font-mono text-[9px] font-bold leading-tight tabular-nums ${
            isStopped
              ? 'bg-orange-500/35 text-orange-200'
              : isBoosting
              ? 'bg-amber-400/40 text-yellow-100'
              : 'bg-black/45 text-amber-300'
          }`}
        >
          {isStopped ? 'N' : `G${gear}/${maxGears}`}
        </span>
      </div>
    </div>
  );
}

function SegmentedBar({
  pct,
  activeColor,
  boostGlow = false,
}: {
  pct: number;
  activeColor: 'emerald' | 'amber' | 'red' | 'nitro' | 'boost';
  boostGlow?: boolean;
}) {
  const litCount = Math.round((Math.max(0, Math.min(100, pct)) / 100) * SEGMENT_INDICES.length);

  return (
    <div className="flex items-center gap-[3px]">
      {SEGMENT_INDICES.map((idx) => {
        const lit = idx < litCount;
        let bg = 'bg-white/15';
        if (lit) {
          if (activeColor === 'emerald') bg = 'bg-emerald-400';
          else if (activeColor === 'red') bg = 'bg-red-500';
          else if (activeColor === 'boost') bg = idx >= 7 ? 'bg-yellow-300' : 'bg-amber-400';
          else if (activeColor === 'nitro') {
            bg = idx >= 7 ? 'bg-amber-300' : idx >= 4 ? 'bg-orange-500' : 'bg-red-500';
          } else {
            bg = 'bg-amber-400';
          }
        }
        return (
          <span
            key={idx}
            className={`h-2.5 flex-1 -skew-x-12 ${bg} ${
              boostGlow && lit ? 'shadow-[0_0_8px_rgba(251,191,36,0.75)]' : ''
            }`}
          />
        );
      })}
    </div>
  );
}

export function RaceHud({
  hud,
  topMission,
  touchEnabled,
  speedUnit = 'kmh',
  showFps = false,
  fpsValue = 60,
  musicEnabled = true,
  onToggleMusic,
  onTogglePause,
  onToggleMute,
  onToggleCamera,
  onHorn,
  onHighBeam,
  onTouchChange,
}: RaceHudProps) {
  const rankParts = formatRankParts(hud.playerRank);
  const speedDisplay =
    speedUnit === 'mph' ? Math.round(hud.speedKmh * 0.621371) : hud.speedKmh;
  const speedUnitLabel = speedUnit === 'mph' ? 'mph' : 'km/h';

  const healthPct = Math.max(0, Math.min(100, Math.round((hud.health / hud.maxHealth) * 100)));
  const healthTone: 'emerald' | 'amber' | 'red' =
    healthPct > 55 ? 'emerald' : healthPct > 28 ? 'amber' : 'red';

  const lapProgressPct = Math.min(100, Math.max(0, Math.round((hud.trackProgressRatio ?? 0) * 100)));
  const slipPct = Math.min(100, Math.max(0, Math.round((hud.tireSlipRatio ?? 0) * 100)));
  const brakeHeatPct = Math.min(100, Math.max(0, Math.round((hud.brakeTempRatio ?? 0) * 100)));
  const draftPct = Math.min(100, Math.max(0, Math.round((hud.draftStrength ?? 0) * 100)));
  const tireTempColor =
    hud.tireTempC >= 110
      ? 'text-red-400'
      : hud.tireTempC >= 74
      ? 'text-emerald-300'
      : 'text-sky-300';

  const renderWeatherIcon = () => {
    if (hud.activePhenomenon === 'lightning') return <CloudLightning className="h-3.5 w-3.5 text-sky-300" />;
    if (hud.activePhenomenon === 'snowfall') return <Snowflake className="h-3.5 w-3.5 text-cyan-200" />;
    if (hud.activePhenomenon === 'cyclone') return <Wind className="h-3.5 w-3.5 text-teal-300" />;
    if (hud.seasonId === 'monsoon') return <CloudRain className="h-3.5 w-3.5 text-sky-300" />;
    if (hud.dayTime.isNightMode) return <Moon className="h-3.5 w-3.5 text-sky-200" />;
    return <Sun className="h-3.5 w-3.5 text-amber-300" />;
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between select-none">
      {/* TOP BAR: Closed-Loop Circuit Telemetry + Minimap + Sector Splits */}
      <div className="flex items-start justify-between gap-2 px-3 pt-2.5 sm:px-5 sm:pt-3.5">
        {/* TOP-LEFT: Rank, Lap/Best, Progress & SVG Circuit Minimap */}
        <div className="flex items-start gap-2.5 min-w-0 [text-shadow:0_2px_10px_rgba(0,0,0,0.95)]">
          {hud.minimapPath && (
            <svg
              viewBox="0 0 100 100"
              className="h-[68px] w-[68px] sm:h-[82px] sm:w-[82px] shrink-0 overflow-visible drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]"
              aria-hidden="true"
            >
              <path
                d={hud.minimapPath}
                fill="none"
                stroke="rgba(0,0,0,0.65)"
                strokeWidth="7"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <path
                d={hud.minimapPath}
                fill="none"
                stroke="rgba(255,255,255,0.48)"
                strokeWidth="2.8"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {hud.minimapDots.map((dot) => (
                <circle
                  key={dot.id}
                  cx={dot.x}
                  cy={dot.y}
                  r={dot.isPlayer ? 4.4 : 2.9}
                  fill={dot.isPlayer ? '#ff6a00' : `#${dot.color.toString(16).padStart(6, '0')}`}
                  stroke={dot.isPlayer ? '#fef08a' : '#ffffff'}
                  strokeWidth={dot.isPlayer ? 1.6 : 0.9}
                />
              ))}
            </svg>
          )}

          <div className="w-36 sm:w-44">
            <div className="flex items-baseline justify-between gap-1.5">
              <div className="flex items-baseline gap-0.5 leading-none">
                <span className="font-display text-2xl sm:text-3xl font-bold italic text-orange-400 tabular-nums">
                  {rankParts.num}
                </span>
                <span className="font-display text-[11px] font-bold text-amber-300">
                  {rankParts.suffix}
                </span>
                <span className="ml-0.5 text-[10px] font-semibold text-white/70 tabular-nums">
                  /{hud.totalRacers}
                </span>
              </div>

              <div className="font-mono text-[11px] sm:text-xs font-bold text-white tabular-nums">
                {hud.gameMode === 'time_attack' ? (
                  <span
                    className={`inline-flex items-center gap-1 ${
                      hud.timeRemainingSec <= 15 ? 'text-red-400' : 'text-amber-300'
                    }`}
                  >
                    <Timer className="h-3 w-3" />
                    {formatCountdown(hud.timeRemainingSec)}
                  </span>
                ) : (
                  <span>
                    LAP {hud.lap}
                    {hud.totalLaps > 0 ? (
                      <span className="text-white/65">/{hud.totalLaps}</span>
                    ) : null}
                  </span>
                )}
              </div>
            </div>

            <div className="mt-1 flex items-center justify-between font-mono text-[11px] tabular-nums">
              <span className="font-bold text-white">{formatLapTime(hud.lapTimeSec)}</span>
              <span className="text-[10px] text-amber-300/90">
                PB {formatLapTime(hud.bestLapTimeSec)}
              </span>
            </div>

            <div className="mt-1 h-1 w-full bg-black/45 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#ff5500] to-amber-300"
                style={{ width: `${lapProgressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* TOP-CENTER: Score + Live Telemetry Delta + Sector Splits (S1/S2/S3) */}
        <div className="flex flex-col items-center gap-1 text-center [text-shadow:0_2px_10px_rgba(0,0,0,0.95)]">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-lg sm:text-2xl font-bold text-white tabular-nums leading-none">
              {hud.score.toLocaleString('en-IN')}
            </span>
            {hud.comboCount > 1 && (
              <span className="font-display text-sm sm:text-base font-bold italic text-amber-300 tabular-nums leading-none">
                ×{hud.comboCount}
              </span>
            )}
            {hud.lapDeltaSec !== null && (
              <span
                className={`px-1.5 py-[1px] font-mono text-xs sm:text-sm font-bold tabular-nums -skew-x-12 ${
                  hud.lapDeltaSec <= 0
                    ? 'bg-emerald-500/35 text-emerald-300'
                    : 'bg-red-500/35 text-red-300'
                }`}
              >
                <span className="inline-block skew-x-12">{formatDelta(hud.lapDeltaSec)}</span>
              </span>
            )}
          </div>

          {/* Sector Splits S1 / S2 / S3 */}
          <div className="flex items-center gap-1.5 font-mono text-[10px] tabular-nums">
            {[0, 1, 2].map((idx) => {
              const secNum = idx + 1;
              const isCurrent = hud.sectorIndex === secNum;
              const split = hud.sectorTimesSec[idx];
              const best = hud.bestSectorTimesSec[idx];
              const isBest = split !== null && best !== null && split <= best + 0.001;
              return (
                <div
                  key={secNum}
                  className={`flex items-center gap-1 px-1.5 py-[1px] ${
                    isCurrent
                      ? 'bg-orange-500/45 text-amber-200 ring-1 ring-amber-400/60'
                      : 'bg-black/40 text-white/75'
                  }`}
                >
                  <span className="font-bold">S{secNum}</span>
                  <span className={isBest ? 'text-purple-300 font-bold' : ''}>
                    {formatSectorTime(split)}
                  </span>
                </div>
              );
            })}
          </div>

          {hud.comboCount > 1 && hud.comboTimerRatio > 0 && (
            <div className="h-[3px] w-24 bg-black/45 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#ff5500] to-amber-300"
                style={{ width: `${Math.round(hud.comboTimerRatio * 100)}%` }}
              />
            </div>
          )}

          {hud.lastComboText && (
            <div className="font-display text-[11px] sm:text-xs font-bold tracking-widest text-amber-300 uppercase">
              {hud.lastComboText}
            </div>
          )}
        </div>

        {/* TOP-RIGHT: Compact Floating Weather/Sector Tag + Action Icons */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5 shrink-0">
          <div className="flex items-center gap-1.5">
            <div className="hidden sm:flex items-center gap-1.5 bg-black/35 px-2.5 py-1.5 text-[11px] font-semibold text-white/90 [text-shadow:0_1px_4px_rgba(0,0,0,0.9)]">
              {renderWeatherIcon()}
              <span className="max-w-[140px] truncate text-white/90">{hud.trackName}</span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span className="font-mono text-amber-300">{hud.stateHighway}</span>
              {showFps && (
                <span className="ml-1 font-mono text-[10px] text-emerald-300 tabular-nums">
                  {fpsValue}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={onToggleCamera}
              title="Switch Camera (C)"
              aria-label="Switch Camera"
              className="flex h-9 w-9 items-center justify-center bg-black/45 hover:bg-black/70 text-orange-400 active:scale-95"
            >
              <Camera className="h-4 w-4" />
            </button>

            {onToggleMusic && (
              <button
                type="button"
                onClick={onToggleMusic}
                title={musicEnabled ? 'Music On' : 'Music Off'}
                aria-label={musicEnabled ? 'Turn Music Off' : 'Turn Music On'}
                className={`flex h-9 w-9 items-center justify-center active:scale-95 ${
                  musicEnabled
                    ? 'bg-orange-500/35 text-orange-300'
                    : 'bg-black/45 text-slate-400 hover:text-white'
                }`}
              >
                <Music className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={hud.muted ? 'Unmute' : 'Mute'}
              className="flex h-9 w-9 items-center justify-center bg-black/45 hover:bg-black/70 text-white active:scale-95"
            >
              {hud.muted ? (
                <VolumeX className="h-4 w-4 text-red-400" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onTogglePause}
              aria-label="Pause race"
              className="flex h-9 w-9 items-center justify-center bg-gradient-to-br from-[#ff7a1a] to-[#ea4800] hover:brightness-110 text-slate-950 active:scale-95"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>

          {showFps && (
            <div className="sm:hidden font-mono text-[10px] font-bold text-emerald-300 [text-shadow:0_1px_4px_rgba(0,0,0,0.95)]">
              {fpsValue} FPS
            </div>
          )}

          {topMission && topMission.target > 0 && (
            <div className="hidden sm:flex items-center gap-2 w-36">
              <div className="h-1 flex-1 bg-black/45 overflow-hidden">
                <div
                  className="h-full bg-amber-400"
                  style={{
                    width: `${Math.min(100, Math.round((topMission.progress / topMission.target) * 100))}%`,
                  }}
                />
              </div>
              <span className="font-mono text-[10px] font-bold text-amber-200 tabular-nums [text-shadow:0_1px_4px_rgba(0,0,0,0.95)]">
                {Math.min(topMission.progress, topMission.target)}/{topMission.target}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Starting Lights 3-2-1-GO Overlay */}
      {hud.countdownLabel && (
        <div className="pointer-events-none fixed inset-x-0 top-1/3 -translate-y-1/2 z-30 flex flex-col items-center justify-center text-center">
          <div
            key={hud.countdownLabel}
            className={`font-display text-6xl sm:text-8xl font-bold italic uppercase tracking-wider drop-shadow-[0_6px_28px_rgba(0,0,0,0.95)] ${
              hud.countdownLabel === 'GO!' ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {hud.countdownLabel}
          </div>
          <div className="mt-1 font-sans text-xs font-bold uppercase tracking-[0.26em] text-white/85 [text-shadow:0_2px_8px_rgba(0,0,0,0.95)]">
            {hud.countdownLabel === 'GO!' ? 'Full Throttle' : hud.trackName}
          </div>
        </div>
      )}

      {/* Transparent Top-Center Lap/Banner Callout */}
      {hud.gtaBanner && !hud.countdownLabel && (
        <div
          key={hud.gtaBanner.id}
          className="gta-banner-anim pointer-events-none fixed top-24 sm:top-28 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center text-center px-4 w-full max-w-xl"
        >
          <div className="font-display text-2xl sm:text-4xl font-bold italic uppercase tracking-[0.14em] text-orange-400 [text-shadow:0_2px_12px_rgba(0,0,0,0.96),0_0_2px_rgba(0,0,0,1)]">
            {hud.gtaBanner.title}
          </div>
          {hud.gtaBanner.subtitle && (
            <div className="mt-0.5 font-sans text-xs sm:text-sm font-semibold tracking-[0.2em] uppercase text-white/90 [text-shadow:0_2px_8px_rgba(0,0,0,0.98)]">
              {hud.gtaBanner.subtitle}
            </div>
          )}
        </div>
      )}

      {/* BOTTOM BAR: Speedometer + Armor/Nitro + Tire/Brake/Draft Visualizers */}
      <div className="mt-auto px-3 pb-3 pt-2 sm:px-5 sm:pb-4 bg-gradient-to-t from-black/45 via-black/15 to-transparent">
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
                className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center nitro-chamfer-sm border border-orange-500/45 bg-black/50 text-white active:bg-orange-500 active:text-slate-950 touch-none"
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
                className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center nitro-chamfer-sm border border-orange-500/45 bg-black/50 text-white active:bg-orange-500 active:text-slate-950 touch-none"
              >
                <ArrowRight className="h-6 w-6" />
              </button>
            </div>
          ) : (
            <div className="hidden lg:block w-24" />
          )}

          {/* Open Visualizer Telemetry Cluster */}
          <div className="pointer-events-auto mx-auto flex items-center gap-3 sm:gap-4">
            <SpeedArcGauge
              speedDisplay={speedDisplay}
              unitLabel={speedUnitLabel}
              speedKmh={hud.speedKmh}
              rpmRatio={hud.rpmRatio}
              gear={hud.gear}
              maxGears={hud.maxGears}
              isBoosting={hud.isBoosting}
            />

            <div className="flex flex-col gap-2 w-32 sm:w-44 [text-shadow:0_1px_6px_rgba(0,0,0,0.95)]">
              <div>
                <div className="flex items-center justify-between text-[10px] tabular-nums mb-0.5">
                  <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-white/90">
                    <Shield
                      className={`h-3 w-3 ${
                        healthTone === 'emerald'
                          ? 'text-emerald-400'
                          : healthTone === 'amber'
                          ? 'text-amber-400'
                          : 'text-red-400'
                      }`}
                    />
                    Armor
                  </span>
                  <span className="font-mono font-bold text-white">{healthPct}%</span>
                </div>
                <SegmentedBar pct={healthPct} activeColor={healthTone} />
              </div>

              <div>
                <div className="flex items-center justify-between text-[10px] tabular-nums mb-0.5">
                  <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-white/90">
                    <Flame
                      className={`h-3 w-3 ${
                        hud.isBoosting
                          ? 'text-yellow-300'
                          : hud.isDrafting
                          ? 'text-cyan-300'
                          : 'text-orange-400'
                      }`}
                    />
                    {hud.isBoosting ? 'Xtreme' : hud.isDrafting ? `Draft ${draftPct}%` : 'Nitro'}
                  </span>
                  <span className="font-mono font-bold text-amber-300">{hud.boostCharge}%</span>
                </div>
                <SegmentedBar
                  pct={hud.boostCharge}
                  activeColor={hud.isBoosting ? 'boost' : 'nitro'}
                  boostGlow={hud.isBoosting || hud.isDrafting}
                />
              </div>

              {/* Compact Tire Thermal, Slip & Brake Rotor Heat Micro-Bars */}
              <div className="grid grid-cols-3 gap-1.5 pt-0.5 font-mono text-[9px] tabular-nums">
                <div>
                  <div className="flex justify-between text-white/75">
                    <span>TIRE</span>
                    <span className={`font-bold ${tireTempColor}`}>{hud.tireTempC}°</span>
                  </div>
                  <div className="mt-0.5 h-1 bg-white/15 overflow-hidden">
                    <div
                      className={`h-full ${
                        hud.tireTempC >= 110
                          ? 'bg-red-500'
                          : hud.tireTempC >= 74
                          ? 'bg-emerald-400'
                          : 'bg-sky-400'
                      }`}
                      style={{
                        width: `${Math.min(100, Math.max(10, Math.round(((hud.tireTempC - 35) / 100) * 100)))}%`,
                      }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-white/75">
                    <span>SLIP</span>
                    <span className={slipPct > 55 ? 'text-amber-300 font-bold' : 'text-white/90'}>
                      {slipPct}%
                    </span>
                  </div>
                  <div className="mt-0.5 h-1 bg-white/15 overflow-hidden">
                    <div
                      className={`h-full ${slipPct > 65 ? 'bg-red-500' : 'bg-amber-400'}`}
                      style={{ width: `${slipPct}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-white/75">
                    <span>BRK</span>
                    <span className={brakeHeatPct > 50 ? 'text-orange-400 font-bold' : 'text-white/90'}>
                      {brakeHeatPct}%
                    </span>
                  </div>
                  <div className="mt-0.5 h-1 bg-white/15 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-red-500"
                      style={{ width: `${brakeHeatPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1.5 pl-1">
              <button
                type="button"
                onClick={onHorn}
                aria-label="Horn"
                title="Horn (Space)"
                className={`flex h-8 w-8 items-center justify-center -skew-x-12 active:scale-95 ${
                  hud.hornActive
                    ? 'bg-orange-500 text-slate-950'
                    : 'bg-black/45 text-orange-300 hover:bg-black/70'
                }`}
              >
                <Megaphone className="h-3.5 w-3.5 skew-x-12" />
              </button>

              <button
                type="button"
                onClick={onHighBeam}
                aria-label="Dipper High Beam"
                title="Dipper (F)"
                className={`flex h-8 w-8 items-center justify-center -skew-x-12 active:scale-95 ${
                  hud.highBeamActive
                    ? 'bg-yellow-300 text-slate-950'
                    : hud.dayTime.isNightMode
                    ? 'bg-yellow-400/30 text-yellow-200 hover:bg-yellow-400/45'
                    : 'bg-black/45 text-slate-200 hover:bg-black/70'
                }`}
              >
                <Lightbulb className="h-3.5 w-3.5 skew-x-12" />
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
                className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center nitro-chamfer-sm border border-amber-400/70 bg-black/50 text-amber-300 active:bg-amber-400 active:text-slate-950 touch-none"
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
                className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center nitro-chamfer-sm border border-red-500/70 bg-black/50 text-red-300 active:bg-red-500 active:text-white touch-none"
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
                className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center nitro-chamfer-sm border-2 border-orange-400 bg-orange-500/40 text-orange-100 active:bg-orange-500 active:text-slate-950 touch-none"
              >
                <ArrowUp className="h-6 w-6" />
              </button>
            </div>
          ) : (
            <div className="hidden lg:block w-24" />
          )}
        </div>
      </div>
    </div>
  );
}
