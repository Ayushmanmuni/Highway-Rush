import React from 'react';
import {
  ChevronLeft,
  Coins,
  Flag,
  Gauge,
  Medal,
  Route,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';

interface StatsRecordsModalProps {
  bestDistance: number;
  topSpeedEver: number;
  totalNearMisses: number;
  totalCoinsEarned: number;
  bestScore?: number;
  bestRank?: number;
  totalOvertakes?: number;
  totalRuns?: number;
  careerStage?: number;
  onBack: () => void;
}

export const StatsRecordsModal: React.FC<StatsRecordsModalProps> = ({
  bestDistance,
  topSpeedEver,
  totalNearMisses,
  totalCoinsEarned,
  bestScore = 0,
  bestRank = 6,
  totalOvertakes = 0,
  totalRuns = 0,
  careerStage = 1,
  onBack,
}) => {
  const rankLabel =
    totalRuns === 0
      ? '--'
      : bestRank === 1
      ? '1ST'
      : bestRank === 2
      ? '2ND'
      : bestRank === 3
      ? '3RD'
      : `${bestRank}TH`;

  const statTiles = [
    {
      label: 'Best Distance',
      value: `${Math.round(bestDistance).toLocaleString()} m`,
      accent: 'text-orange-400',
      Icon: Route,
    },
    {
      label: 'Top Speed Record',
      value: `${Math.round(topSpeedEver)} km/h`,
      accent: 'text-amber-300',
      Icon: Gauge,
    },
    {
      label: 'Best Race Score',
      value: bestScore.toLocaleString(),
      accent: 'text-white',
      Icon: Trophy,
    },
    {
      label: 'Best Finish Rank',
      value: rankLabel,
      accent: 'text-amber-300',
      Icon: Medal,
    },
    {
      label: 'Total Near Misses',
      value: totalNearMisses.toLocaleString(),
      accent: 'text-orange-300',
      Icon: Target,
    },
    {
      label: 'Total Overtakes',
      value: totalOvertakes.toLocaleString(),
      accent: 'text-emerald-400',
      Icon: Zap,
    },
    {
      label: 'Career Stage',
      value: `Stage ${careerStage}`,
      accent: 'text-amber-400',
      Icon: Flag,
    },
    {
      label: 'Available Credits',
      value: totalCoinsEarned.toLocaleString(),
      accent: 'text-amber-300',
      Icon: Coins,
    },
  ];

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-between bg-[#0b0d12]/96 p-4 sm:p-6 md:p-8 text-white select-none overflow-y-auto nitro-scroll">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 border-b border-orange-500/20 pb-4">
        <button
          type="button"
          onClick={onBack}
          className="flex h-11 items-center gap-1.5 px-4 -skew-x-12 border border-orange-500/35 bg-[#12161f] hover:border-orange-400 transition-colors active:scale-95 whitespace-nowrap shrink-0"
        >
          <ChevronLeft className="h-4 w-4 skew-x-12 text-orange-400" />
          <span className="skew-x-12 font-display text-xs sm:text-sm font-bold uppercase tracking-wider">
            Back
          </span>
        </button>

        <div className="text-center">
          <h1 className="font-display text-xl sm:text-3xl font-bold italic uppercase tracking-wide text-white">
            Xtreme Records
          </h1>
          <p className="text-xs text-slate-400 tabular-nums">{totalRuns} Completed Runs</p>
        </div>

        <div className="w-20" />
      </header>

      <main className="mx-auto my-auto w-full max-w-5xl py-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {statTiles.map(({ label, value, accent, Icon }) => (
            <div
              key={label}
              className="nitro-chamfer-sm border border-orange-500/25 bg-[#12151d] p-5 flex flex-col justify-between gap-4 shadow-[0_12px_28px_rgba(0,0,0,0.45)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {label}
                </span>
                <Icon className={`h-4 w-4 ${accent}`} />
              </div>
              <div className={`font-mono text-2xl sm:text-3xl font-bold tabular-nums ${accent}`}>
                {value}
              </div>
            </div>
          ))}
        </div>
      </main>

      <footer className="mx-auto w-full max-w-5xl text-center text-xs text-slate-500">
        Updated automatically after every run
      </footer>
    </div>
  );
};
