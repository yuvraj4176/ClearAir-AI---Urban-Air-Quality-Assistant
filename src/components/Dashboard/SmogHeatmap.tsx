import { memo } from 'react';
import type { UrbanZone } from '@/types';
import { getAQIColor } from '@/lib/aqiCompute';
import { FOCUS_RING_CLASS } from '@/components/shared/uiHelpers';

interface SmogHeatmapProps {
  zones: UrbanZone[];
  selectedZoneId: string;
  onSelectZone: (zoneId: string) => void;
}

const NODE_COORDINATES = [
  { cx: 300, cy: 160 },
  { cx: 160, cy: 75 },
  { cx: 450, cy: 90 },
  { cx: 460, cy: 235 },
  { cx: 170, cy: 230 },
];

const GRID_Y = [60, 120, 180, 240];
const GRID_X = [120, 240, 360, 480];

const AQI_TIERS = [
  { max: 50, code: 'G', label: 'Good (0-50)', textClass: 'text-emerald-400', dotClass: 'bg-emerald-500' },
  { max: 100, code: 'M', label: 'Moderate (51-100)', textClass: 'text-amber-400', dotClass: 'bg-amber-500' },
  { max: 150, code: 'USG', label: 'Sensitive (101-150)', textClass: 'text-orange-400', dotClass: 'bg-orange-500' },
  { max: 200, code: 'UNH', label: 'Unhealthy (151-200)', textClass: 'text-red-400', dotClass: 'bg-red-500' },
  { max: 300, code: 'V.UNH', label: 'Very Unhealthy (201-300)', textClass: 'text-purple-400', dotClass: 'bg-purple-500' },
  { max: Infinity, code: 'HAZ', label: 'Hazardous (301+)', textClass: 'text-rose-400', dotClass: 'bg-rose-400' },
] as const;

function getAqiTier(aqi: number) {
  return AQI_TIERS.find((tier) => aqi <= tier.max) ?? AQI_TIERS[AQI_TIERS.length - 1];
}

const HeatmapLegend = memo(function HeatmapLegend() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 pt-2 border-t border-slate-500">
      <span>EPA Breakpoints:</span>
      <div className="flex flex-wrap items-center gap-3">
        {AQI_TIERS.map((tier) => (
          <span key={tier.code} className={`flex items-center gap-1 ${tier.textClass}`}>
            <span className={`w-2 h-2 rounded-full ${tier.dotClass}`} aria-hidden="true" />
            <span>[{tier.code}] <bdi dir="ltr">{tier.label}</bdi></span>
          </span>
        ))}
      </div>
    </div>
  );
});

const HeatmapNodeButton = memo(function HeatmapNodeButton({
  zone,
  pos,
  isSelected,
  onSelectZone,
}: {
  zone: UrbanZone;
  pos: { cx: number; cy: number };
  isSelected: boolean;
  onSelectZone: (zoneId: string) => void;
}) {
  const color = getAQIColor(zone.aqi);
  const tier = getAqiTier(zone.aqi);
  const ringStyle = isSelected ? 'ring-2 ring-emerald-400 bg-slate-900 shadow-lg shadow-emerald-950/60' : 'bg-slate-950/90 hover:bg-slate-900';

  return (
    <button
      type="button"
      onClick={() => onSelectZone(zone.zoneId)}
      aria-pressed={isSelected}
      aria-label={`${zone.zoneName}: AQI ${zone.aqi}, ${zone.category}${isSelected ? ', selected' : ''}`}
      style={{
        left: `${(pos.cx / 600) * 100}%`,
        top: `${(pos.cy / 320) * 100}%`,
        borderColor: color,
      }}
      className={`absolute -translate-x-1/2 -translate-y-1/2 min-w-12 min-h-12 px-2 py-1 rounded-2xl border-2 flex flex-col items-center justify-center text-center transition-all ${ringStyle} ${FOCUS_RING_CLASS}`}
    >
      <span className="text-[9px] font-black tracking-wider leading-none" style={{ color }}>
        {tier.code}{isSelected ? ' ✓' : ''}
      </span>
      <bdi dir="ltr" className="text-xs font-black text-white leading-tight">{zone.aqi}</bdi>
      <span className="text-[10px] font-semibold text-slate-200 leading-none">{zone.zoneName.split(' ')[0]}</span>
    </button>
  );
});

const HeatmapCanvas = memo(function HeatmapCanvas({ zones, selectedZoneId, onSelectZone }: SmogHeatmapProps) {
  return (
    <div dir="ltr" className="w-full bg-[#020817] rounded-2xl border border-slate-500 p-4 overflow-hidden relative min-h-[260px]">
      <svg viewBox="0 0 600 320" aria-hidden="true" role="presentation" className="w-full h-auto min-h-[220px] max-h-[340px] block">
        <defs>
          <linearGradient id="smogGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1e293b" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#0f172a" stopOpacity="0.8" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="600" height="320" fill="url(#smogGrad)" rx="12" />
        {GRID_Y.map((y) => (
          <line key={`grid-h-${y}`} x1="20" y1={y} x2="580" y2={y} stroke="#475569" strokeWidth="0.6" strokeDasharray="3 3" />
        ))}
        {GRID_X.map((x) => (
          <line key={`grid-v-${x}`} x1={x} y1="20" x2={x} y2="300" stroke="#475569" strokeWidth="0.6" strokeDasharray="3 3" />
        ))}
        <g stroke="#64748b" strokeWidth="1" opacity="0.4">
          <path d="M 50 40 Q 150 20 250 50 T 450 40" fill="none" strokeDasharray="4 4" />
          <path d="M 100 160 Q 250 140 380 170 T 550 150" fill="none" strokeDasharray="4 4" />
          <path d="M 80 270 Q 220 250 360 280 T 520 260" fill="none" strokeDasharray="4 4" />
        </g>
      </svg>
      <div className="absolute inset-4" role="group" aria-label="Interactive urban air quality monitoring pins">
        {zones.map((zone, idx) => (
          <HeatmapNodeButton
            key={zone.zoneId}
            zone={zone}
            pos={NODE_COORDINATES[idx] || { cx: 200 + idx * 60, cy: 150 }}
            isSelected={zone.zoneId === selectedZoneId}
            onSelectZone={onSelectZone}
          />
        ))}
      </div>
    </div>
  );
});

/**
 * Spatial smog dispersion grid with accessible keyboard sector buttons, 6-tier EPA legend, and screen-reader twin list.
 */
export const SmogHeatmap = memo(function SmogHeatmap({ zones, selectedZoneId, onSelectZone }: SmogHeatmapProps) {
  return (
    <div className="lg:col-span-7 bg-slate-900/60 rounded-3xl border border-slate-500 p-6 flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <span aria-hidden="true">🗺️</span> Urban Smog Heatmap & Dispersion Grid
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">Real-time spatial visualization across municipal telemetry monitoring nodes</p>
      </div>
      <ul className="sr-only" aria-label="Urban air quality heatmap description">
        {zones.map((zone) => (
          <li key={zone.zoneId}>
            Sector {zone.zoneName}{zone.zoneId === selectedZoneId ? ' (Currently selected)' : ''}: AQI is {zone.aqi}, Category {zone.category}, PM2.5 is {zone.pm25} micrograms per cubic meter, dominant pollutant is {zone.dominantPollutant}, inversion risk is {zone.inversionRisk ? 'Active hazard' : 'Normal atmospheric mixing'}.
          </li>
        ))}
      </ul>
      <HeatmapCanvas zones={zones} selectedZoneId={selectedZoneId} onSelectZone={onSelectZone} />
      <HeatmapLegend />
    </div>
  );
});
