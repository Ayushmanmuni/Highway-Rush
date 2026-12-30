import React, { useEffect, useState } from 'react';
import * as THREE from 'three';
import { Flame, Gauge } from 'lucide-react';
import { BIKES, MODES, TRACKS } from '../game/gameConfig';

interface LoadingScreenProps {
  onComplete: () => void;
}

const TIPS = [
  'Flash your high-beam dipper or honk to push slow trucks out of your rally line.',
  'Carve close near-misses and ride the slipstream to ignite fiery Nitro surge.',
  'Watch unpainted speed breakers on District dirt-shoulder corridors above 74 km/h.',
  'Tune engine, suspension, ABS brakes, and frame guard in the Rally Hangar.',
  'Toggle built-in rally soundtrack or upload your own MP3 anytime in Audio Settings.',
];

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ onComplete }) => {
  const [assetRatio, setAssetRatio] = useState(0);
  const [displayPct, setDisplayPct] = useState(8);
  const [fading, setFading] = useState(false);
  const [tipIdx] = useState(() => Math.floor(Math.random() * TIPS.length));

  useEffect(() => {
    const prevOnProgress = THREE.DefaultLoadingManager.onProgress;
    const prevOnLoad = THREE.DefaultLoadingManager.onLoad;

    THREE.DefaultLoadingManager.onProgress = (_url, loaded, total) => {
      if (total > 0) {
        setAssetRatio(Math.min(1, loaded / total));
      }
      prevOnProgress?.(_url, loaded, total);
    };
    THREE.DefaultLoadingManager.onLoad = () => {
      setAssetRatio(1);
      prevOnLoad?.();
    };

    const bootFloor = window.setTimeout(() => {
      setAssetRatio(1);
    }, 1100);

    return () => {
      window.clearTimeout(bootFloor);
      THREE.DefaultLoadingManager.onProgress = prevOnProgress;
      THREE.DefaultLoadingManager.onLoad = prevOnLoad;
    };
  }, []);

  useEffect(() => {
    let completed = false;
    const timer = window.setInterval(() => {
      setDisplayPct((prev) => {
        const floorTarget = Math.max(prev + 12, Math.round(assetRatio * 100));
        const next = Math.min(100, floorTarget);
        if (next >= 100 && assetRatio >= 1 && !completed) {
          completed = true;
          window.clearInterval(timer);
          setFading(true);
          window.setTimeout(onComplete, 320);
        }
        return next;
      });
    }, 110);
    return () => window.clearInterval(timer);
  }, [assetRatio, onComplete]);

  const pct = Math.min(100, displayPct);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col justify-between bg-[#0b0d11] nitro-stripe p-6 sm:p-10 text-white select-none transition-opacity duration-300 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Top Brand Accent */}
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between border-b border-orange-500/25 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 -skew-x-12 items-center justify-center bg-gradient-to-br from-orange-500 via-red-500 to-amber-400 text-slate-950 shadow-[0_0_24px_rgba(255,85,0,0.4)]">
            <Gauge className="h-6 w-6 skew-x-12 stroke-[2.4]" />
          </div>
          <div>
            <h1 className="font-display text-lg sm:text-xl font-bold italic uppercase tracking-wider text-white">
              Highway Rush: Xtreme
            </h1>
            <p className="text-xs text-orange-300/80">All-Terrain India Rally Circuit</p>
          </div>
        </div>
        <span className="font-mono text-xl sm:text-2xl font-bold text-amber-400 tabular-nums">
          {pct}%
        </span>
      </div>

      {/* Center Telemetry Loader */}
      <div className="mx-auto w-full max-w-xl space-y-6">
        <div className="space-y-2 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-orange-400">
            Staging Rally Hangar &amp; Off-Road Sectors
          </p>
          <h2 className="font-display text-3xl sm:text-5xl font-bold italic uppercase tracking-tight text-white [text-wrap:balance]">
            Unleash The Grit
          </h2>
        </div>

        {/* Angled Rally Progress Bar */}
        <div className="space-y-2">
          <div className="h-4 w-full -skew-x-12 overflow-hidden border border-orange-500/35 bg-[#12151c] p-1">
            <div
              className="h-full bg-gradient-to-r from-red-600 via-orange-500 to-amber-400 transition-all duration-150"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
            <span>Loading 3D Bike, Rider &amp; Terrain</span>
            <span className="font-mono text-amber-300">{pct} / 100</span>
          </div>
        </div>

        {/* Concise Gameplay Tip */}
        <div className="nitro-chamfer-sm border border-orange-500/25 bg-[#12151c]/95 px-5 py-3.5">
          <div className="flex items-start gap-3">
            <Flame className="mt-0.5 h-4 w-4 shrink-0 text-orange-500" />
            <p className="text-xs sm:text-sm leading-relaxed text-slate-200">{TIPS[tipIdx]}</p>
          </div>
        </div>
      </div>

      {/* Clean Bottom Hazard Bar */}
      <div className="mx-auto w-full max-w-5xl space-y-2">
        <div className="h-1.5 w-full xtreme-hazard opacity-75" />
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>
            {TRACKS.length} Circuits · {BIKES.length} Vehicles · {MODES.length} Modes
          </span>
          <span>Touch &amp; Keyboard Ready</span>
        </div>
      </div>
    </div>
  );
};
