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
      }, 3000);
      return () => clearTimeout(timer);
    } else {
      setVisible(false);
    }
  }, [phase]);

  if (!visible) return null;

  return (
    <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-30 animate-fadeIn select-none">
      <div className="bg-slate-950/88 border border-amber-400/50 px-4 py-2 text-center text-xs text-amber-200 shadow-xl backdrop-blur-sm">
        <div className="font-bold text-white mb-0.5">Race Started!</div>
        <div>
          {touchEnabled
            ? 'Use left touch pad to steer, right pads for throttle &amp; brakes.'
            : 'Use W/S or Arrow keys to drive, A/D to steer, Space for horn.'}
        </div>
      </div>
    </div>
  );
}
