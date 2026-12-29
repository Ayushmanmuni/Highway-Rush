import React from 'react';
import { Home, Play, RotateCcw, Settings } from 'lucide-react';

interface PauseOverlayProps {
  onResume: () => void;
  onRestart: () => void;
  onSettings: () => void;
  onHome: () => void;
}

export const PauseOverlay: React.FC<PauseOverlayProps> = ({
  onResume,
  onRestart,
  onSettings,
  onHome,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0d12]/88 p-6 select-none">
      <div className="w-full max-w-md nitro-chamfer border border-orange-500/35 bg-[#10131a] p-7 shadow-[0_24px_64px_rgba(0,0,0,0.85)] space-y-6">
        <div className="xtreme-hazard h-1.5 w-full" />

        <div className="text-center space-y-1">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-orange-400">
            Stage Paused
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold italic uppercase tracking-wide text-white">
            Hold Position
          </h2>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={onResume}
            className="flex h-13 w-full items-center justify-center gap-2.5 -skew-x-12 bg-gradient-to-r from-[#ff7a1a] via-[#ff5500] to-[#ea4800] hover:brightness-110 text-slate-950 shadow-[0_10px_28px_rgba(255,85,0,0.4)] border border-amber-300/60 transition-all active:scale-98"
          >
            <Play className="h-4 w-4 skew-x-12 fill-slate-950" />
            <span className="skew-x-12 font-display text-base font-bold italic uppercase tracking-wider">
              Resume Stage
            </span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="flex h-12 w-full items-center justify-center gap-2.5 -skew-x-12 border border-white/15 bg-[#161a24] hover:border-orange-400/60 hover:bg-[#1d222f] text-white transition-colors active:scale-98"
          >
            <RotateCcw className="h-4 w-4 skew-x-12 text-orange-400" />
            <span className="skew-x-12 font-display text-sm font-bold uppercase tracking-wider">
              Restart Stage
            </span>
          </button>

          <button
            type="button"
            onClick={onSettings}
            className="flex h-12 w-full items-center justify-center gap-2.5 -skew-x-12 border border-white/15 bg-[#161a24] hover:border-amber-400/50 hover:bg-[#1d222f] text-white transition-colors active:scale-98"
          >
            <Settings className="h-4 w-4 skew-x-12 text-amber-300" />
            <span className="skew-x-12 font-display text-sm font-bold uppercase tracking-wider">
              Settings
            </span>
          </button>

          <button
            type="button"
            onClick={onHome}
            className="flex h-12 w-full items-center justify-center gap-2.5 -skew-x-12 border border-red-500/40 bg-red-950/35 hover:bg-red-950/55 text-red-300 transition-colors active:scale-98"
          >
            <Home className="h-4 w-4 skew-x-12" />
            <span className="skew-x-12 font-display text-sm font-bold uppercase tracking-wider">
              Main Menu
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
