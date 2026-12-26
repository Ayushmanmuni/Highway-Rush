import { Bike, HelpCircle, Play, Settings, Trophy, Wrench } from 'lucide-react';
import { PersonalRecords } from '../game/types';

interface MainMenuOverlayProps {
  records: PersonalRecords;
  onPlay: () => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onOpenHowToPlay: () => void;
}

export function MainMenuOverlay({
  records,
  onPlay,
  onOpenGarage,
  onOpenSettings,
  onOpenHowToPlay,
}: MainMenuOverlayProps) {
  const bestKm = (records.bestDistanceMeters / 1000).toFixed(2);

  return (
    <div className="pointer-events-auto fixed inset-0 z-20 flex flex-col items-center justify-between bg-slate-950/45 backdrop-blur-[2px] p-6 sm:p-10 select-none">
      {/* Top Bar with Settings & How to Play */}
      <div className="w-full max-w-5xl flex items-center justify-between">
        <div className="flex items-center gap-2 border border-amber-400/40 bg-slate-950/80 px-3.5 py-1.5 text-xs font-bold text-amber-300 tabular-nums">
          <Trophy className="h-4 w-4 text-amber-400" />
          <span>₹{records.credits.toLocaleString('en-IN')}</span>
          <span className="text-slate-500">·</span>
          <span>Best: {bestKm} km</span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenHowToPlay}
            title="How to Play"
            className="flex h-10 w-10 items-center justify-center border border-white/20 bg-slate-950/80 text-slate-200 hover:text-white hover:border-amber-400 transition-colors"
          >
            <HelpCircle className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            title="Settings"
            className="flex h-10 w-10 items-center justify-center border border-white/20 bg-slate-950/80 text-slate-200 hover:text-white hover:border-amber-400 transition-colors"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Center Game Title & Play CTA */}
      <div className="text-center space-y-6 drop-shadow-[0_4px_12px_rgba(0,0,0,0.95)] max-w-xl">
        <div className="inline-block border border-amber-400/50 bg-amber-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-300">
          Indian Highway Racing &amp; Simulation
        </div>
        <h1 className="font-[family-name:var(--font-display)] text-4xl sm:text-6xl font-black tracking-tight text-white drop-shadow-lg">
          HIGHWAY RUSH
          <span className="block text-2xl sm:text-3xl font-bold text-amber-400 mt-1">INDIA</span>
        </h1>
        <p className="text-xs sm:text-sm text-slate-300 max-w-md mx-auto leading-relaxed">
          Navigate chaotic national highways, weave through traffic with hair-raising near-misses, and master legendary Indian motorcycles and cars.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
          <button
            type="button"
            onClick={onPlay}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-3 rounded-md bg-amber-500 hover:bg-amber-400 active:scale-[0.98] px-8 py-4 text-lg font-black text-slate-950 transition-all shadow-2xl"
          >
            <Play className="h-6 w-6 fill-current" />
            <span>PLAY NOW</span>
          </button>

          <button
            type="button"
            onClick={onOpenGarage}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-md border border-white/25 bg-slate-900/90 hover:bg-slate-800 px-6 py-4 text-sm font-bold text-white transition-all shadow-xl"
          >
            <Wrench className="h-5 w-5 text-amber-400" />
            <span>Bike Select &amp; Garage</span>
          </button>
        </div>
      </div>

      {/* Bottom Footer Info */}
      <div className="text-center text-[11px] text-slate-400 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
        Stage {records.careerStage} · Fully Procedural 3D WebGL Engine
      </div>
    </div>
  );
}
