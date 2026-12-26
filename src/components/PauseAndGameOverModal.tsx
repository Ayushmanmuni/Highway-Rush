import { CheckCircle2, Music, Pause, Play, RotateCcw, Settings, Trophy, Upload, Wrench } from 'lucide-react';
import { ChangeEvent, useRef } from 'react';
import { UPGRADE_MAX_LEVEL, getRiderLevelInfo, getUpgradeCost } from '../game/constants';
import { CustomMusicState } from '../game/customMusic';
import { HudSnapshot, PersonalRecords, RunOutcome, UpgradeStatKey } from '../game/types';

interface PauseAndGameOverModalProps {
  hud: HudSnapshot;
  records: PersonalRecords;
  isNewBestDistance: boolean;
  runOutcome: RunOutcome | null;
  music: CustomMusicState;
  onResume: () => void;
  onRestart: () => void;
  onGarage: (openShowroom?: boolean) => void;
  onMainMenu: () => void;
  onOpenSettings: () => void;
  onUploadMusic: (file: File) => void;
  onToggleMusicPlay: () => void;
  onChangeMusicVolume: (vol: number) => void;
}

const STAT_KEYS: UpgradeStatKey[] = ['engine', 'handling', 'brakes', 'armor'];

export function PauseAndGameOverModal({
  hud,
  records,
  isNewBestDistance,
  runOutcome,
  music,
  onResume,
  onRestart,
  onGarage,
  onMainMenu,
  onOpenSettings,
  onUploadMusic,
  onToggleMusicPlay,
  onChangeMusicVolume,
}: PauseAndGameOverModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (hud.phase !== 'paused' && hud.phase !== 'gameover') {
    return null;
  }

  const isPaused = hud.phase === 'paused';
  const distanceKm = (hud.distanceMeters / 1000).toFixed(2);
  const bestKm = (records.bestDistanceMeters / 1000).toFixed(2);
  const riderLevel = getRiderLevelInfo(records.xp);

  const upg = records.bikeUpgrades[hud.selectedBike];
  const hasAffordableUpgrade = STAT_KEYS.some((k) => {
    const lv = upg[k];
    return lv < UPGRADE_MAX_LEVEL && records.credits >= getUpgradeCost(k, lv);
  });

  const outcome = runOutcome ?? hud.runOutcome;
  const stageCleared =
    !isPaused && outcome?.status === 'victory' && hud.gameMode === 'stage' && hud.playerRank <= 3;

  let heading = 'Run Complete';
  let subtitle = isNewBestDistance
    ? 'New Personal Distance Record!'
    : `Finished at ${hud.zoneName} · ${hud.biomeName}`;

  if (isPaused) {
    heading = 'Race Paused';
    subtitle = `${hud.zoneName} · ${hud.biomeName} · ${hud.dayTime.formattedTime} (${hud.dayTime.phaseLabel})`;
  } else if (outcome?.status === 'victory') {
    heading = `Stage ${outcome.stageNumber} Complete!`;
    subtitle =
      hud.playerRank <= 3
        ? `Podium #${hud.playerRank} Finish — Stage ${records.careerStage} Unlocked`
        : `Crossed Finish Arch (#${hud.playerRank}) — Place Top 3 to Unlock Stage ${outcome.stageNumber + 1}`;
  } else if (outcome?.status === 'time_up') {
    heading = '90s Sprint Complete';
    subtitle = `${distanceKm} km Covered · ${hud.nearMisses} Near-Misses · ${hud.score.toLocaleString('en-IN')} pts`;
  } else if (outcome?.status === 'wrecked') {
    heading = hud.vehicleCategory === 'car' ? 'Car Wrecked' : 'Bike Wrecked';
    subtitle = isNewBestDistance
      ? `New Best Distance (${distanceKm} km) before crash at ${hud.zoneName}`
      : `Crashed at ${hud.zoneName} · ${hud.biomeName}`;
  }

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onUploadMusic(file);
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/92 backdrop-blur-sm p-4 sm:p-6 overflow-y-auto select-none">
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac"
        onChange={handleFileChange}
        className="hidden"
      />
      <div className="w-full max-w-xl py-2">
        <div className="flex items-baseline justify-between gap-4 border-b border-white/15 pb-3.5">
          <div>
            <h2
              className={`font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold ${
                stageCleared
                  ? 'text-amber-300'
                  : outcome?.status === 'wrecked' && !isPaused
                  ? 'text-red-300'
                  : 'text-white'
              }`}
            >
              {heading}
            </h2>
            <p className="mt-1 text-xs text-slate-300">{subtitle}</p>
          </div>
          <span className="font-[family-name:var(--font-display)] text-2xl font-bold text-amber-400 tabular-nums shrink-0">
            #{hud.playerRank} / {hud.totalRacers}
          </span>
        </div>

        {/* Summary Telemetry */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-4 border-b border-white/10 pb-4">
          <div>
            <div className="text-[11px] text-slate-400">Score</div>
            <div className="mt-0.5 font-[family-name:var(--font-mono)] text-lg font-bold text-amber-300 tabular-nums">
              {hud.score.toLocaleString('en-IN')}
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <span>Distance</span>
              {isNewBestDistance && !isPaused && (
                <span className="bg-amber-500 text-slate-950 font-black text-[9px] px-1 py-0.2 uppercase tracking-wide">
                  New Best!
                </span>
              )}
            </div>
            <div className="mt-0.5 font-[family-name:var(--font-mono)] text-lg font-bold text-white tabular-nums">
              {distanceKm} km
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Near-Misses</div>
            <div className="mt-0.5 font-[family-name:var(--font-mono)] text-lg font-bold text-emerald-400 tabular-nums">
              {hud.nearMisses}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Peak Speed</div>
            <div className="mt-0.5 font-[family-name:var(--font-mono)] text-lg font-bold text-white tabular-nums">
              {hud.peakSpeedKmh} km/h
            </div>
          </div>
        </div>

        {/* Commercial Reward Payout & Rider XP Breakdown */}
        {!isPaused && outcome && (
          <div className="mt-4 border border-white/12 bg-slate-900/65 p-3.5">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                <Trophy className="h-3.5 w-3.5" />
                <span>Run Payout</span>
              </span>
              <div className="flex items-center gap-3 font-[family-name:var(--font-mono)] text-xs tabular-nums">
                <span className="text-emerald-300 font-bold">+{outcome.xpEarned} XP</span>
                <span className="text-amber-300 font-bold">+₹{outcome.totalCreditsEarned}</span>
              </div>
            </div>

            <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] tabular-nums">
              <div className="flex justify-between sm:block">
                <span className="text-slate-400">Distance</span>
                <div className="font-[family-name:var(--font-mono)] text-white">+₹{outcome.distanceCredits}</div>
              </div>
              <div className="flex justify-between sm:block">
                <span className="text-slate-400">Near-Misses</span>
                <div className="font-[family-name:var(--font-mono)] text-emerald-300">+₹{outcome.nearMissCredits}</div>
              </div>
              <div className="flex justify-between sm:block">
                <span className="text-slate-400">Overtakes</span>
                <div className="font-[family-name:var(--font-mono)] text-sky-300">+₹{outcome.overtakeCredits}</div>
              </div>
              <div className="flex justify-between sm:block">
                <span className="text-slate-400">Podium / Mode</span>
                <div className="font-[family-name:var(--font-mono)] text-amber-300">+₹{outcome.podiumCredits}</div>
              </div>
            </div>

            {outcome.completedMissionTitles.length > 0 && (
              <div className="mt-2.5 pt-2 border-t border-white/10 space-y-1">
                {outcome.completedMissionTitles.map((title) => (
                  <div key={title} className="flex items-center justify-between text-[11px] text-emerald-300">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>Contract Cleared: {title}</span>
                    </span>
                  </div>
                ))}
                <div className="text-[11px] font-bold text-amber-300 text-right tabular-nums">
                  Contract Bonus: +₹{outcome.missionCredits}
                </div>
              </div>
            )}

            {/* Wallet & Rider Level Progress */}
            <div className="mt-3 pt-2 border-t border-white/10 flex items-center justify-between gap-4 text-[11px] tabular-nums">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span className="text-amber-300 font-semibold whitespace-nowrap">
                  Lv.{riderLevel.level} {riderLevel.title}
                </span>
                <div className="h-1.5 flex-1 bg-slate-950 overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all duration-300"
                    style={{ width: `${riderLevel.progressPct}%` }}
                  />
                </div>
              </div>
              <span className="font-[family-name:var(--font-mono)] font-bold text-white shrink-0">
                Wallet: ₹{records.credits.toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        )}

        {/* Standings List */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
            <span>Race Standings</span>
            <span className="tabular-nums">All-Time Best: {bestKm} km</span>
          </div>
          <div className="divide-y divide-white/10">
            {hud.standings.map((r) => (
              <div
                key={r.id}
                className={`flex items-center justify-between py-1.5 text-xs tabular-nums ${
                  r.isPlayer ? 'text-amber-300 font-bold' : 'text-slate-200'
                }`}
              >
                <span>
                  #{r.rank} · {r.name}
                </span>
                <span className="font-[family-name:var(--font-mono)]">
                  {(r.distance / 1000).toFixed(2)} km
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Background Music Controls */}
        <div className="mt-3.5 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Music className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span className="text-slate-300 truncate max-w-[190px]">
              {music.trackName ?? 'No custom music'}
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {music.hasTrack && (
              <>
                <button
                  type="button"
                  onClick={onToggleMusicPlay}
                  className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 font-semibold transition-colors"
                >
                  {music.isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
                  <span>{music.isPlaying ? 'Pause' : 'Play'}</span>
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(music.volume * 100)}
                  onChange={(e) => onChangeMusicVolume(Number(e.target.value) / 100)}
                  aria-label="Background music volume"
                  className="w-16 accent-amber-400 cursor-pointer"
                />
              </>
            )}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 font-semibold transition-colors"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{music.hasTrack ? 'Swap Track' : 'Add Music'}</span>
            </button>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onMainMenu}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-white/15 text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <span>Main Menu</span>
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-white/15 text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>Settings</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onGarage(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-white/15 text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <span>Garage</span>
            </button>

            {isPaused ? (
              <>
                <button
                  type="button"
                  onClick={onRestart}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-white/15 text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Restart</span>
                </button>
                <button
                  type="button"
                  onClick={onResume}
                  className="inline-flex items-center gap-1.5 rounded-md bg-amber-500 hover:bg-amber-400 px-5 py-2 text-xs font-bold text-slate-950 transition-colors whitespace-nowrap shrink-0"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Resume</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onRestart}
                className="inline-flex items-center gap-1.5 rounded-md bg-amber-500 hover:bg-amber-400 px-5 py-2 text-xs font-bold text-slate-950 transition-colors whitespace-nowrap shrink-0"
              >
                {stageCleared ? (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Next Stage ({records.careerStage})</span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Race Again</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
