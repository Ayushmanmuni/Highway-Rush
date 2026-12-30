import React, { useMemo, useState } from 'react';
import {
  Bike,
  CarFront,
  Check,
  ChevronLeft,
  Coins,
  Lock,
  MoveHorizontal,
  Palette,
  Sliders,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  LIVERIES,
  LIVERY_ORDER,
  UPGRADE_DEFS,
  UPGRADE_MAX_LEVEL,
  getUpgradeCost,
} from '../game/constants';
import { BIKES, getBikeConfig } from '../game/gameConfig';
import { BikeClassId, BikeUpgradeLevels, LiveryId, UpgradeStatKey } from '../game/types';

interface GarageScreenProps {
  currentBikeId: BikeClassId;
  coins: number;
  unlockedBikes: BikeClassId[];
  bikeUpgrades: Record<BikeClassId, BikeUpgradeLevels>;
  currentLivery: LiveryId;
  unlockedLiveries: LiveryId[];
  customColor: number | null;
  onSelectBike: (id: BikeClassId) => void;
  onUnlockBike: (id: BikeClassId, cost: number) => void;
  onUpgrade: (id: BikeClassId, stat: UpgradeStatKey, cost: number) => void;
  onSelectLivery: (livery: LiveryId) => void;
  onSelectColor: (color: number | null) => void;
  onBack: () => void;
}

const CUSTOM_PAINT_SWATCHES = [
  { name: 'Stock Paint', color: null, hex: '#ff5500' },
  { name: 'Obsidian Matte', color: 0x0f172a, hex: '#0f172a' },
  { name: 'Rally Crimson', color: 0xdc2626, hex: '#dc2626' },
  { name: 'Desert Orange', color: 0xf97316, hex: '#f97316' },
  { name: 'Acid Gold', color: 0xeab308, hex: '#eab308' },
  { name: 'Arctic White', color: 0xf8fafc, hex: '#f8fafc' },
  { name: 'Tactical Olive', color: 0x3f6212, hex: '#3f6212' },
  { name: 'Cobalt Steel', color: 0x0284c7, hex: '#0284c7' },
];

const UPGRADE_KEYS: UpgradeStatKey[] = ['engine', 'handling', 'brakes', 'armor'];

function SegmentedBar({
  label,
  valueText,
  fillPct,
  accentClass,
}: {
  label: string;
  valueText: string;
  fillPct: number;
  accentClass: string;
}) {
  const segments = 10;
  const filledCount = Math.max(1, Math.min(segments, Math.round((fillPct / 100) * segments)));

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold uppercase tracking-wider text-slate-300">{label}</span>
        <span className="font-mono font-bold text-white tabular-nums">{valueText}</span>
      </div>
      <div className="grid grid-cols-10 gap-1">
        {Array.from({ length: segments }).map((_, idx) => (
          <div
            key={idx}
            className={`h-2 -skew-x-12 transition-colors ${
              idx < filledCount ? accentClass : 'bg-white/10'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

export const GarageScreen: React.FC<GarageScreenProps> = ({
  currentBikeId,
  coins,
  unlockedBikes,
  bikeUpgrades,
  currentLivery,
  unlockedLiveries,
  customColor,
  onSelectBike,
  onUnlockBike,
  onUpgrade,
  onSelectLivery,
  onSelectColor,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<'specs' | 'paint' | 'upgrades'>('specs');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'bike' | 'car'>('all');

  const activeSpec = getBikeConfig(currentBikeId);
  const isCar = activeSpec.category === 'car';
  const isUnlocked = unlockedBikes.includes(currentBikeId);
  const upgrades = bikeUpgrades[currentBikeId] || { engine: 0, handling: 0, brakes: 0, armor: 0 };
  const unlockCost = activeSpec.unlockCost || 2500;

  const filteredVehicles = useMemo(() => {
    return BIKES.filter((spec) =>
      categoryFilter === 'all' ? true : spec.category === categoryFilter
    );
  }, [categoryFilter]);

  const effectiveTopSpeed = activeSpec.topSpeedKmh + upgrades.engine * 6;
  const effectiveBoostSpeed = activeSpec.boostSpeedKmh + upgrades.engine * 7;
  const speedPct = Math.min(100, Math.round((effectiveTopSpeed / 265) * 100));
  const accelPct = Math.min(100, Math.round((activeSpec.accelProfile + upgrades.engine * 0.055) * 72));
  const handlingPct = Math.min(100, activeSpec.statBars.handling + upgrades.handling * 4);
  const armorPct = Math.min(100, activeSpec.statBars.durability + (upgrades.brakes + upgrades.armor) * 4);

  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex flex-col justify-between p-3 sm:p-5 md:p-6 text-white select-none">
      {/* TOP BAR */}
      <header className="flex items-center justify-between gap-3 pointer-events-auto">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="flex h-11 items-center gap-1.5 px-4 -skew-x-12 border border-white/18 bg-[#12161f]/95 hover:border-orange-400/80 hover:bg-[#191e2a] transition-colors active:scale-95 whitespace-nowrap shrink-0"
          >
            <ChevronLeft className="h-4 w-4 skew-x-12 text-orange-400" />
            <span className="skew-x-12 font-display text-xs sm:text-sm font-bold uppercase tracking-wider">
              Back
            </span>
          </button>

          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold italic uppercase tracking-wide text-white truncate">
              Rally Hangar
            </h1>
            <p className="hidden sm:block text-xs text-orange-300/80 truncate">
              {isCar ? 'Cars & 4x4' : 'Motorcycles'} · {activeSpec.name}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 nitro-chamfer-sm border border-amber-400/25 bg-[#10131a]/92 px-3.5 py-2 shrink-0">
          <Coins className="h-4 w-4 text-amber-400" />
          <span className="font-mono text-sm sm:text-base font-bold text-white tabular-nums">
            {coins.toLocaleString()}
          </span>
        </div>
      </header>

      {/* MIDDLE ROW: Open 3D Canvas on Left/Center + Solid Translucent Telemetry Drawer on Right */}
      <div className="my-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 py-2 min-h-0">
        {/* Left: Non-blocking 3D Orbit hint & floating vehicle title on desktop */}
        <div className="hidden lg:flex flex-col justify-between self-stretch py-6 pl-2 max-w-xs">
          <div className="space-y-1.5 drop-shadow-[0_4px_16px_rgba(0,0,0,0.95)]">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-orange-400">
              {isCar ? <CarFront className="h-4 w-4 text-amber-400" /> : <Bike className="h-4 w-4 text-orange-400" />}
              <span>{isCar ? 'Four-Wheel 4x4' : 'Two-Wheel Rally'}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-slate-200">{activeSpec.displacement}</span>
            </div>
            <h2 className="font-display text-4xl font-bold italic uppercase leading-none text-white">
              {activeSpec.name}
            </h2>
            <p className="text-xs leading-relaxed text-slate-300">{activeSpec.subtitle}</p>
          </div>

          <div className="inline-flex items-center gap-2 text-xs text-slate-300/90 drop-shadow">
            <MoveHorizontal className="h-4 w-4 text-orange-400" />
            <span>Drag vehicle to inspect 360°</span>
          </div>
        </div>

        {/* Right: Asphalt Xtreme Telemetry & Customization Panel */}
        <aside className="pointer-events-auto ml-auto w-full sm:max-w-md lg:w-[390px] nitro-chamfer border border-orange-500/25 bg-[#0e1118]/92 p-4 sm:p-5 shadow-[0_18px_48px_rgba(0,0,0,0.75)] flex flex-col gap-4 max-h-[44vh] sm:max-h-[48vh] lg:max-h-[58vh] overflow-y-auto nitro-scroll">
          {/* Compact mobile vehicle headline */}
          <div className="flex items-center justify-between gap-2 lg:hidden">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-orange-300">
                {isCar ? <CarFront className="h-3.5 w-3.5 text-amber-400" /> : <Bike className="h-3.5 w-3.5 text-orange-400" />}
                <span>{isCar ? 'Car / 4x4' : 'Bike'}</span>
                <span aria-hidden="true">·</span>
                <span>{activeSpec.displacement}</span>
              </div>
              <h2 className="font-display text-xl font-bold italic uppercase text-white truncate">
                {activeSpec.name}
              </h2>
            </div>
          </div>

          {/* Panel Tabs */}
          <div className="grid grid-cols-3 gap-1.5 bg-[#151923] p-1 border border-white/10">
            <button
              type="button"
              onClick={() => setActiveTab('specs')}
              className={`flex h-9 items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap ${
                activeTab === 'specs'
                  ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              <span>Specs</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('paint')}
              className={`flex h-9 items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap ${
                activeTab === 'paint'
                  ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Palette className="h-3.5 w-3.5" />
              <span>Paint</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('upgrades')}
              className={`flex h-9 items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap ${
                activeTab === 'upgrades'
                  ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Wrench className="h-3.5 w-3.5" />
              <span>Tune</span>
            </button>
          </div>

          {/* Tab 1: Segmented Stat Bars */}
          {activeTab === 'specs' && (
            <div className="space-y-3.5">
              <SegmentedBar
                label="Top Speed"
                valueText={`${effectiveTopSpeed} km/h (${effectiveBoostSpeed} Nitro)`}
                fillPct={speedPct}
                accentClass="bg-orange-500"
              />
              <SegmentedBar
                label="Acceleration"
                valueText={`${Math.round((activeSpec.accelProfile + upgrades.engine * 0.055) * 100)}%`}
                fillPct={accelPct}
                accentClass="bg-amber-400"
              />
              <SegmentedBar
                label="Handling"
                valueText={`${handlingPct} / 100`}
                fillPct={handlingPct}
                accentClass="bg-yellow-400"
              />
              <SegmentedBar
                label="Braking & Armor"
                valueText={`${activeSpec.maxHealth + upgrades.armor * 15} HP`}
                fillPct={armorPct}
                accentClass="bg-emerald-400"
              />
            </div>
          )}

          {/* Tab 2: Signature Liveries & Custom Metallic Respray */}
          {activeTab === 'paint' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Team Liveries
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {LIVERY_ORDER.map((livId) => {
                    const liv = LIVERIES[livId];
                    const owned = unlockedLiveries.includes(livId);
                    const active = currentLivery === livId && customColor === null;
                    return (
                      <button
                        key={livId}
                        type="button"
                        onClick={() => onSelectLivery(livId)}
                        disabled={!owned && coins < liv.cost}
                        className={`flex items-center justify-between gap-2 border px-3 py-2 text-left transition-colors disabled:opacity-45 ${
                          active
                            ? 'border-orange-400 bg-orange-500/18 text-white'
                            : 'border-white/10 bg-[#161a23] text-slate-200 hover:border-white/30'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-4 w-4 shrink-0 border border-white/30"
                            style={{ backgroundColor: liv.swatchHex }}
                          />
                          <span className="truncate text-xs font-semibold">{liv.name}</span>
                        </div>
                        <span className="font-mono text-[11px] text-amber-300 shrink-0 tabular-nums">
                          {owned ? (active ? 'ON' : 'OWN') : liv.cost}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 border-t border-white/10 pt-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Custom Paint
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {CUSTOM_PAINT_SWATCHES.map((swatch) => {
                    const active = customColor === swatch.color && swatch.color !== null;
                    return (
                      <button
                        key={swatch.name}
                        type="button"
                        title={swatch.name}
                        onClick={() => onSelectColor(swatch.color)}
                        className={`flex flex-col items-center gap-1 border p-2 transition-colors ${
                          active
                            ? 'border-orange-400 bg-orange-500/18'
                            : 'border-white/10 bg-[#161a23] hover:border-white/30'
                        }`}
                      >
                        <span
                          className="h-5 w-full border border-white/25"
                          style={{ backgroundColor: swatch.hex }}
                        />
                        <span className="w-full truncate text-center text-[10px] text-slate-300">
                          {swatch.name.split(' ')[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Performance Upgrades */}
          {activeTab === 'upgrades' && (
            <div className="space-y-2.5">
              {UPGRADE_KEYS.map((statKey) => {
                const def = UPGRADE_DEFS[statKey];
                const lv = upgrades[statKey] ?? 0;
                const maxed = lv >= UPGRADE_MAX_LEVEL;
                const cost = getUpgradeCost(statKey, lv);
                const canAfford = coins >= cost;
                return (
                  <div
                    key={statKey}
                    className="flex items-center justify-between gap-3 border border-white/10 bg-[#161a23] px-3.5 py-2.5"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wide text-white">
                          {def.label}
                        </span>
                        <span className="font-mono text-[11px] text-orange-300 tabular-nums">
                          Lv {lv}/{UPGRADE_MAX_LEVEL}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">{def.bonusDesc}</div>
                      <div className="grid grid-cols-4 gap-1 pt-0.5">
                        {Array.from({ length: UPGRADE_MAX_LEVEL }).map((_, idx) => (
                          <div
                            key={idx}
                            className={`h-1.5 -skew-x-12 ${
                              idx < lv ? 'bg-orange-400' : 'bg-white/10'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={maxed || !canAfford}
                      onClick={() => onUpgrade(currentBikeId, statKey, cost)}
                      className="flex h-10 min-w-[76px] items-center justify-center gap-1 -skew-x-12 bg-gradient-to-r from-orange-500 to-amber-400 hover:from-orange-400 disabled:bg-slate-800 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-slate-950 font-mono text-xs font-bold transition-colors whitespace-nowrap shrink-0 px-3"
                    >
                      {maxed ? (
                        <span className="skew-x-12">MAX</span>
                      ) : (
                        <>
                          <Coins className="h-3.5 w-3.5 skew-x-12" />
                          <span className="skew-x-12 tabular-nums">{cost}</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Equip / Buy Footer Action */}
          <div className="pt-2 border-t border-white/10">
            {isUnlocked ? (
              <div className="flex h-11 items-center justify-center gap-2 -skew-x-12 border border-emerald-400/50 bg-emerald-500/15 text-emerald-300">
                <Check className="h-4 w-4 skew-x-12" />
                <span className="skew-x-12 font-display text-sm font-bold uppercase tracking-wider">
                  Equipped &amp; Ready
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onUnlockBike(currentBikeId, unlockCost)}
                disabled={coins < unlockCost}
                className="flex h-11 w-full items-center justify-center gap-2 -skew-x-12 bg-gradient-to-r from-red-600 via-orange-500 to-amber-400 hover:from-orange-400 disabled:opacity-45 text-slate-950 font-display text-sm font-bold uppercase tracking-wider transition-colors"
              >
                <Lock className="h-4 w-4 skew-x-12" />
                <span className="skew-x-12 tabular-nums">
                  Buy for {unlockCost.toLocaleString()}
                </span>
              </button>
            )}
          </div>
        </aside>
      </div>

      {/* BOTTOM VEHICLE CAROUSEL STRIP */}
      <section className="pointer-events-auto space-y-2">
        {/* Category Filter Bar */}
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 bg-[#10131a]/92 border border-white/14 p-1">
            {(
              [
                { id: 'all', label: 'All Rides' },
                { id: 'bike', label: 'Motorcycles' },
                { id: 'car', label: 'Cars & 4x4' },
              ] as const
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`px-3 py-1.5 text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap ${
                  categoryFilter === cat.id
                    ? 'bg-orange-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-300 bg-[#10131a]/90 border border-white/10 px-3 py-1.5">
            <Sliders className="h-3.5 w-3.5 text-orange-400" />
            <span>{filteredVehicles.length} Vehicles Available</span>
          </span>
        </div>

        {/* Horizontal Rally Card Strip */}
        <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1 nitro-scroll">
          {filteredVehicles.map((vehicle) => {
            const selected = vehicle.id === currentBikeId;
            const vehicleIsCar = vehicle.category === 'car';
            const owned = unlockedBikes.includes(vehicle.id);
            return (
              <button
                key={vehicle.id}
                type="button"
                onClick={() => onSelectBike(vehicle.id)}
                className={`group relative flex min-w-[185px] sm:min-w-[205px] shrink-0 flex-col justify-between nitro-chamfer-sm border px-3.5 py-2.5 text-left transition-all active:scale-98 ${
                  selected
                    ? 'border-orange-400 bg-[#181c26]/95 shadow-[0_0_24px_rgba(255,85,0,0.3)]'
                    : 'border-white/14 bg-[#0f1219]/90 hover:border-white/35 hover:bg-[#161a24]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider">
                    {vehicleIsCar ? (
                      <CarFront className="h-3.5 w-3.5 text-amber-400" />
                    ) : (
                      <Bike className="h-3.5 w-3.5 text-orange-400" />
                    )}
                    <span className={vehicleIsCar ? 'text-amber-300' : 'text-orange-400'}>
                      {vehicleIsCar ? 'Car / 4x4' : 'Bike'}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-slate-400">{vehicle.displacement}</span>
                  </div>

                  {selected ? (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-orange-400">
                      Active
                    </span>
                  ) : !owned ? (
                    <Lock className="h-3 w-3 text-slate-500" />
                  ) : null}
                </div>

                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <span className="font-display text-sm sm:text-base font-bold uppercase text-white truncate">
                    {vehicle.name}
                  </span>
                  <span className="font-mono text-xs font-semibold text-amber-300 tabular-nums shrink-0">
                    {vehicle.topSpeedKmh}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
