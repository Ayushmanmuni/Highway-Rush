import { HelpCircle, X } from 'lucide-react';

interface HowToPlayModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function HowToPlayModal({ isOpen, onClose }: HowToPlayModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 backdrop-blur-sm p-4 animate-fadeIn select-none">
      <div className="w-full max-w-lg border border-white/15 bg-slate-900/95 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/15 pb-4">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-5 w-5 text-amber-400" />
            <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-white">
              How to Play &amp; Controls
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

        <div className="mt-4 space-y-4 text-xs text-slate-300 leading-relaxed max-h-[60vh] overflow-y-auto pr-1">
          <div>
            <h3 className="font-bold text-amber-300 uppercase tracking-wider text-[11px] mb-1">
              Objective &amp; Scoring
            </h3>
            <p>
              Race down busy Indian highways across changing day/night cycles, weather phenomena, and biomes. Earn score and credits by overtaking traffic, pulling off thrilling near-misses, and winning career stages.
            </p>
          </div>

          <div>
            <h3 className="font-bold text-sky-300 uppercase tracking-wider text-[11px] mb-1">
              Keyboard Controls
            </h3>
            <ul className="space-y-1 list-disc list-inside">
              <li><strong className="text-white">W / S</strong> or <strong className="text-white">Up / Down Arrow</strong>: Throttle &amp; Brake</li>
              <li><strong className="text-white">A / D</strong> or <strong className="text-white">Left / Right Arrow</strong>: Steer / Lean</li>
              <li><strong className="text-white">Spacebar</strong>: Horn (clears slow traffic &amp; cattle ahead)</li>
              <li><strong className="text-white">Shift</strong>: Nitro Boost (when meter is charged)</li>
              <li><strong className="text-white">F Key</strong>: High-Beam Dipper Flash (signals cars to yield)</li>
              <li><strong className="text-white">C Key</strong>: Cycle Camera Views</li>
              <li><strong className="text-white">Esc / P Key</strong>: Pause Game</li>
            </ul>
          </div>

          <div>
            <h3 className="font-bold text-emerald-300 uppercase tracking-wider text-[11px] mb-1">
              Touch / Mobile Controls
            </h3>
            <p>
              Use the intuitive on-screen touch pads (left thumb for steering/lean, right thumb for throttle, brake, horn, and boost). All controls are optimized for portrait &amp; landscape mobile play.
            </p>
          </div>

          <div>
            <h3 className="font-bold text-purple-300 uppercase tracking-wider text-[11px] mb-1">
              Garage &amp; Upgrades
            </h3>
            <p>
              Visit the Garage to customize vehicle paint liveries and tune Engine, Handling, Braking, and Armor stats to dominate higher career stages.
            </p>
          </div>
        </div>

        <div className="mt-6 pt-3 border-t border-white/15 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
