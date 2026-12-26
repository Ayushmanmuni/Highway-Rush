import { AlertTriangle, Sliders, Volume2, X } from 'lucide-react';
import { useState } from 'react';
import { GameSettings } from '../game/settings';

interface SettingsModalProps {
  isOpen: boolean;
  settings: GameSettings;
  onUpdateSettings: (newSettings: GameSettings) => void;
  onResetHighScore: () => void;
  onClose: () => void;
}

export function SettingsModal({
  isOpen,
  settings,
  onUpdateSettings,
  onResetHighScore,
  onClose,
}: SettingsModalProps) {
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  if (!isOpen) return null;

  const handleChange = <K extends keyof GameSettings>(key: K, val: GameSettings[K]) => {
    onUpdateSettings({
      ...settings,
      [key]: val,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 backdrop-blur-sm p-4 animate-fadeIn select-none">
      <div className="w-full max-w-md border border-white/15 bg-slate-900/95 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/15 pb-4">
          <div className="flex items-center gap-2">
            <Sliders className="h-5 w-5 text-amber-400" />
            <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-white">
              Game Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white transition-colors p-1"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-xs text-slate-200">
          {/* Audio Section */}
          <div className="space-y-3">
            <div className="font-semibold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <Volume2 className="h-4 w-4" />
              <span>Audio Mixing</span>
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span>Master Volume</span>
                <span className="font-[family-name:var(--font-mono)] text-amber-300">
                  {Math.round(settings.masterVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.masterVolume * 100)}
                onChange={(e) => handleChange('masterVolume', Number(e.target.value) / 100)}
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span>Music Volume</span>
                <span className="font-[family-name:var(--font-mono)] text-amber-300">
                  {Math.round(settings.musicVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.musicVolume * 100)}
                onChange={(e) => handleChange('musicVolume', Number(e.target.value) / 100)}
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span>SFX Volume</span>
                <span className="font-[family-name:var(--font-mono)] text-amber-300">
                  {Math.round(settings.sfxVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.sfxVolume * 100)}
                onChange={(e) => handleChange('sfxVolume', Number(e.target.value) / 100)}
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>
          </div>

          {/* Controls & Sensitivity Section */}
          <div className="pt-3 border-t border-white/10 space-y-3">
            <div className="font-semibold uppercase tracking-wider text-sky-300">
              Controls &amp; Steering
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span>Steering Sensitivity</span>
                <span className="font-[family-name:var(--font-mono)] text-sky-300">
                  {settings.steeringSensitivity.toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                min={50}
                max={200}
                value={Math.round(settings.steeringSensitivity * 100)}
                onChange={(e) => handleChange('steeringSensitivity', Number(e.target.value) / 100)}
                className="w-full accent-sky-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="text-[11px] text-slate-300 mb-1.5">Control Mode</div>
              <div className="grid grid-cols-3 gap-2">
                {(['auto', 'touch', 'keyboard'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => handleChange('controlMode', mode)}
                    className={`py-1.5 px-2 text-center text-xs font-bold border capitalize transition-colors ${
                      settings.controlMode === mode
                        ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                        : 'border-white/15 bg-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Graphics Quality Section */}
          <div className="pt-3 border-t border-white/10 space-y-3">
            <div className="font-semibold uppercase tracking-wider text-emerald-300">
              Graphics Quality
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['low', 'medium', 'high'] as const).map((qual) => (
                <button
                  key={qual}
                  type="button"
                  onClick={() => handleChange('graphicsQuality', qual)}
                  className={`py-1.5 px-2 text-center text-xs font-bold border capitalize transition-colors ${
                    settings.graphicsQuality === qual
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                      : 'border-white/15 bg-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  {qual}
                </button>
              ))}
            </div>
          </div>

          {/* Reset High Score */}
          <div className="pt-3 border-t border-white/10">
            {!showResetConfirm ? (
              <button
                type="button"
                onClick={() => setShowResetConfirm(true)}
                className="w-full py-2 border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-red-300 font-semibold text-xs transition-colors"
              >
                Reset High Scores &amp; Records
              </button>
            ) : (
              <div className="border border-red-500/60 bg-red-950/50 p-3 space-y-2 text-center">
                <div className="flex items-center justify-center gap-1.5 text-red-300 font-bold">
                  <AlertTriangle className="h-4 w-4" />
                  <span>Are you absolutely sure?</span>
                </div>
                <p className="text-[11px] text-slate-300">
                  This will permanently reset distance records, credits, and career stage.
                </p>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowResetConfirm(false)}
                    className="flex-1 py-1.5 bg-slate-800 text-slate-200 text-xs font-semibold hover:bg-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetHighScore();
                      setShowResetConfirm(false);
                    }}
                    className="flex-1 py-1.5 bg-red-600 hover:bg-red-500 text-white text-xs font-bold"
                  >
                    Confirm Reset
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 pt-3 border-t border-white/15 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors"
          >
            Save &amp; Close
          </button>
        </div>
      </div>
    </div>
  );
}
