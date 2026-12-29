import { useEffect, useState } from 'react';

interface ControlsHintToastProps {
  phase: string;
  touchEnabled: boolean;
}

export function ControlsHintToast({ phase, touchEnabled }: ControlsHintToastProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (phase === 'racing') {
      setVisible(true);
      const timer = setTimeout(() => {
        setVisible(false);
      }, 3200);
      return () => clearTimeout(timer);
    }
    setVisible(false);
  }, [phase]);

  if (!visible) return null;

  return (
    <div className="pointer-events-none fixed top-20 sm:top-24 left-1/2 -translate-x-1/2 z-30 select-none px-3">
      <div className="nitro-chamfer-sm border border-orange-500/50 bg-[#0f1218]/94 px-4 py-2 text-center text-[11px] sm:text-xs text-slate-200 shadow-2xl">
        {touchEnabled ? (
          <span>Left pad steers · Right pads boost, brake, &amp; throttle</span>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <span>
              <kbd className="bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-orange-300">W/S</kbd> Gas/Brake
            </span>
            <span>
              <kbd className="bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-orange-300">A/D</kbd> Steer
            </span>
            <span>
              <kbd className="bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">Shift</kbd> Nitro
            </span>
            <span>
              <kbd className="bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-orange-300">Space</kbd> Horn
            </span>
            <span>
              <kbd className="bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-yellow-200">F</kbd> Dipper
            </span>
            <span>
              <kbd className="bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-slate-200">C</kbd> Camera
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
