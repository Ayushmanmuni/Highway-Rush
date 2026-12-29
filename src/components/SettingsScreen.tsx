import React, { useRef, useState } from 'react';
import {
  ChevronLeft,
  Gamepad2,
  Monitor,
  Music,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { CustomMusicState } from '../game/customMusic';
import { GameSettings } from '../game/settings';

interface SettingsScreenProps {
  settings: GameSettings;
  musicState: CustomMusicState;
  onUpdateSettings: (newSettings: Partial<GameSettings>) => void;
  onUploadMusic: (file: File) => void;
  onToggleMusicPlay: () => void;
  onClearMusic: () => void;
  onResetHighScore: () => void;
  onBack: () => void;
}

const TABS: {
  id: 'audio' | 'graphics' | 'controls' | 'gameplay';
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'audio', label: 'Audio', Icon: Volume2 },
  { id: 'graphics', label: 'Graphics', Icon: Monitor },
  { id: 'controls', label: 'Controls', Icon: Gamepad2 },
  { id: 'gameplay', label: 'Gameplay', Icon: Sliders },
];

function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative flex h-8 w-14 -skew-x-12 items-center border p-1 transition-colors shrink-0 ${
        checked
          ? 'border-orange-400 bg-orange-500/25'
          : 'border-white/15 bg-[#12161f]'
      }`}
    >
      <span
        className={`h-5 w-5 transition-transform ${
          checked ? 'translate-x-6 bg-orange-400' : 'translate-x-0 bg-slate-500'
        }`}
      />
    </button>
  );
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  musicState,
  onUpdateSettings,
  onUploadMusic,
  onToggleMusicPlay,
  onClearMusic,
  onResetHighScore,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<'audio' | 'graphics' | 'controls' | 'gameplay'>('audio');
  const [resetConfirm, setResetConfirm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-[#0b0d12]/94 p-4 sm:p-6 md:p-8 text-white select-none overflow-y-auto nitro-scroll">
      {/* Top Header */}
      <header className="mx-auto flex w-full max-w-4xl items-center justify-between gap-4 border-b border-orange-500/25 pb-4">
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

        <h1 className="font-display text-xl sm:text-3xl font-bold italic uppercase tracking-wide text-white">
          Settings
        </h1>

        <div className="w-20" />
      </header>

      {/* Main Console */}
      <main className="mx-auto my-auto w-full max-w-4xl py-6">
        <div className="nitro-chamfer border border-white/14 bg-[#10131a]/95 p-5 sm:p-7 shadow-[0_20px_56px_rgba(0,0,0,0.75)] space-y-6">
          {/* Navigation Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {TABS.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex h-11 items-center justify-center gap-2 -skew-x-12 border text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap ${
                    active
                      ? 'border-orange-400 bg-gradient-to-r from-orange-500 to-amber-500 text-slate-950'
                      : 'border-white/12 bg-[#161a23] text-slate-300 hover:border-white/30 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 skew-x-12" />
                  <span className="skew-x-12">{label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab Body */}
          <div className="space-y-4 pt-1">
            {activeTab === 'audio' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4 border border-white/10 bg-[#161a23] p-4">
                  <div>
                    <div className="text-sm font-bold text-white">Music Soundtrack</div>
                    <div className="text-xs text-slate-400">
                      {settings.musicEnabled
                        ? musicState.hasTrack
                          ? 'Custom audio track active'
                          : 'Built-in Xtreme rally synth active'
                        : 'All background music muted'}
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.musicEnabled}
                    onChange={(next) => onUpdateSettings({ musicEnabled: next })}
                    label="Music Soundtrack"
                  />
                </div>

                <div className="space-y-2.5 border border-white/10 bg-[#161a23] p-4">
                  <div className="flex items-center justify-between text-sm font-semibold">
                    <span>Master Volume</span>
                    <span className="font-mono text-orange-400 tabular-nums">
                      {Math.round(settings.masterVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={settings.masterVolume}
                    onChange={(e) => onUpdateSettings({ masterVolume: parseFloat(e.target.value) })}
                    className="nitro-slider w-full"
                  />
                </div>

                <div className="space-y-2.5 border border-white/10 bg-[#161a23] p-4">
                  <div className="flex items-center justify-between text-sm font-semibold">
                    <span>Engine &amp; Effects Volume</span>
                    <span className="font-mono text-amber-400 tabular-nums">
                      {Math.round(settings.sfxVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={settings.sfxVolume}
                    onChange={(e) => onUpdateSettings({ sfxVolume: parseFloat(e.target.value) })}
                    className="nitro-slider w-full"
                  />
                </div>

                <div className="space-y-2.5 border border-white/10 bg-[#161a23] p-4">
                  <div className="flex items-center justify-between text-sm font-semibold">
                    <span>Music Volume</span>
                    <span className="font-mono text-orange-400 tabular-nums">
                      {Math.round(settings.musicVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={settings.musicVolume}
                    onChange={(e) => onUpdateSettings({ musicVolume: parseFloat(e.target.value) })}
                    className="nitro-slider w-full"
                  />
                </div>

                {/* Custom Race Music Upload & Player */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-orange-500/25 bg-[#161a23] p-4">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <Music className="h-4 w-4 text-orange-400 shrink-0" />
                      <span className="truncate">
                        {musicState.hasTrack ? musicState.trackName : 'Custom Ride Track (Optional)'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400">
                      {musicState.error
                        ? musicState.error
                        : musicState.hasTrack
                        ? musicState.isPlaying
                          ? 'Playing custom audio track'
                          : 'Paused — ready for race launch'
                        : 'Upload MP3, WAV, OGG, or M4A to override built-in rally synth'}
                    </div>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) onUploadMusic(file);
                      e.target.value = '';
                    }}
                  />

                  <div className="flex items-center gap-2 shrink-0">
                    {musicState.hasTrack && (
                      <button
                        type="button"
                        onClick={onToggleMusicPlay}
                        className="flex h-9 items-center gap-1.5 -skew-x-12 border border-orange-400/60 bg-orange-500/20 hover:bg-orange-500/35 px-3 text-xs font-bold uppercase tracking-wider text-orange-200 transition-colors whitespace-nowrap"
                      >
                        {musicState.isPlaying ? (
                          <Pause className="h-3.5 w-3.5 skew-x-12" />
                        ) : (
                          <Play className="h-3.5 w-3.5 skew-x-12" />
                        )}
                        <span className="skew-x-12">{musicState.isPlaying ? 'Pause' : 'Play'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex h-9 items-center gap-1.5 -skew-x-12 border border-white/18 bg-[#1e2430] hover:border-amber-400/70 px-3 text-xs font-bold uppercase tracking-wider text-white transition-colors whitespace-nowrap"
                    >
                      <Upload className="h-3.5 w-3.5 skew-x-12 text-amber-400" />
                      <span className="skew-x-12">{musicState.hasTrack ? 'Swap' : 'Upload'}</span>
                    </button>

                    {musicState.hasTrack && (
                      <button
                        type="button"
                        onClick={onClearMusic}
                        aria-label="Remove custom track"
                        className="flex h-9 w-9 items-center justify-center -skew-x-12 border border-red-500/40 bg-red-950/35 hover:bg-red-900/50 text-red-300 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5 skew-x-12" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'graphics' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-white/10 bg-[#161a23] p-4">
                  <div>
                    <div className="text-sm font-bold text-white">Graphics Quality</div>
                    <div className="text-xs text-slate-400">
                      Adjusts rendering resolution and shadow precision
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(['low', 'medium', 'high'] as const).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => onUpdateSettings({ graphicsQuality: q })}
                        className={`h-9 px-4 -skew-x-12 border text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap ${
                          settings.graphicsQuality === q
                            ? 'border-orange-400 bg-orange-500 text-slate-950'
                            : 'border-white/12 bg-[#10131a] text-slate-300 hover:border-white/30'
                        }`}
                      >
                        <span className="skew-x-12 inline-block">{q}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 border border-white/10 bg-[#161a23] p-4">
                  <div>
                    <div className="text-sm font-bold text-white">Dynamic Shadows</div>
                    <div className="text-xs text-slate-400">
                      Real-time vehicle and highway shadows
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.shadows}
                    onChange={(next) => onUpdateSettings({ shadows: next })}
                    label="Dynamic Shadows"
                  />
                </div>

                <div className="flex items-center justify-between gap-4 border border-white/10 bg-[#161a23] p-4">
                  <div>
                    <div className="text-sm font-bold text-white">FPS Counter</div>
                    <div className="text-xs text-slate-400">
                      Show frame rate readout in the race corner
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.showFps}
                    onChange={(next) => onUpdateSettings({ showFps: next })}
                    label="FPS Counter"
                  />
                </div>
              </div>
            )}

            {activeTab === 'controls' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-white/10 bg-[#161a23] p-4">
                  <div>
                    <div className="text-sm font-bold text-white">Control Input</div>
                    <div className="text-xs text-slate-400">
                      Auto-detect device or force Touch / Keyboard controls
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(['auto', 'touch', 'keyboard'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onUpdateSettings({ controlMode: mode })}
                        className={`h-9 px-3.5 -skew-x-12 border text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap ${
                          settings.controlMode === mode
                            ? 'border-orange-400 bg-orange-500 text-slate-950'
                            : 'border-white/12 bg-[#10131a] text-slate-300 hover:border-white/30'
                        }`}
                      >
                        <span className="skew-x-12 inline-block">{mode}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5 border border-white/10 bg-[#161a23] p-4">
                  <div className="flex items-center justify-between text-sm font-semibold">
                    <span>Steering Sensitivity</span>
                    <span className="font-mono text-amber-400 tabular-nums">
                      {settings.steeringSensitivity.toFixed(1)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="2.0"
                    step="0.1"
                    value={settings.steeringSensitivity}
                    onChange={(e) =>
                      onUpdateSettings({ steeringSensitivity: parseFloat(e.target.value) })
                    }
                    className="nitro-slider w-full"
                  />
                </div>
              </div>
            )}

            {activeTab === 'gameplay' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-white/10 bg-[#161a23] p-4">
                  <div>
                    <div className="text-sm font-bold text-white">Speedometer Unit</div>
                    <div className="text-xs text-slate-400">
                      Choose Kilometers per hour or Miles per hour
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(['kmh', 'mph'] as const).map((unit) => (
                      <button
                        key={unit}
                        type="button"
                        onClick={() => onUpdateSettings({ speedUnit: unit })}
                        className={`h-9 px-4 -skew-x-12 border text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap ${
                          settings.speedUnit === unit
                            ? 'border-amber-400 bg-amber-400 text-slate-950'
                            : 'border-white/12 bg-[#10131a] text-slate-300 hover:border-white/30'
                        }`}
                      >
                        <span className="skew-x-12 inline-block">
                          {unit === 'kmh' ? 'km/h' : 'mph'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-red-500/25 bg-red-950/15 p-4">
                  <div>
                    <div className="text-sm font-bold text-red-300">Reset Career &amp; Scores</div>
                    <div className="text-xs text-slate-400">
                      Clears personal bests, credits, and stage progress
                    </div>
                  </div>
                  {resetConfirm ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onResetHighScore();
                          setResetConfirm(false);
                        }}
                        className="h-9 px-4 bg-red-600 hover:bg-red-500 text-white text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap"
                      >
                        Confirm Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setResetConfirm(false)}
                        className="h-9 px-4 border border-white/15 bg-[#12161f] text-slate-200 text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setResetConfirm(true)}
                      className="flex h-9 items-center gap-1.5 border border-red-500/40 bg-red-950/40 hover:bg-red-900/50 px-4 text-xs font-bold uppercase tracking-wider text-red-300 transition-colors whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset Progress</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="mx-auto w-full max-w-4xl text-center text-xs text-slate-500">
        Changes save automatically on this device
      </footer>
    </div>
  );
};
