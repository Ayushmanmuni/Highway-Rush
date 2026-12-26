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
      }, 3400);
      return () => clearTimeout(timer);
    } else {
      setVisible(false);
    }
  }, [phase]);

  if (!visible) return null;

  return (
    <div className="pointer-events-none fixed top-20 sm:top-24 left-1/2 -translate-x-1/2 z-30 select-none px-3">
      <div className="rounded-xl border border-amber-400/40 bg-slate-950/82 px-4 py-2 text-center text-[11px] sm:text-xs text-slate-200 shadow-2xl backdrop-blur-md">
        {touchEnabled ? (
          <span>Left pad steers · Right pads boost, brake (to 0), &amp; throttle</span>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <span>
              <kbd className="rounded bg-white/12 px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-[10px] text-amber-300">W/S</kbd> Gas/Stop
            </span>
            <span>
              <kbd className="rounded bg-white/12 px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-[10px] text-amber-300">A/D</kbd> Steer
            </span>
            <span>
              <kbd className="rounded bg-white/12 px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-[10px] text-sky-300">Shift</kbd> Boost
            </span>
            <span>
              <kbd className="rounded bg-white/12 px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-[10px] text-amber-300">Space</kbd> Horn
            </span>
            <span>
              <kbd className="rounded bg-white/12 px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-[10px] text-yellow-200">F</kbd> Dipper
            </span>
            <span>
              <kbd className="rounded bg-white/12 px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-[10px] text-slate-200">C</kbd> Camera
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
