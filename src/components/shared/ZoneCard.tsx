import { memo } from 'react';
import type { UrbanZone } from '@/types';
import { getAQIColor } from '@/lib/aqiCompute';
import { FOCUS_RING_CLASS } from './uiHelpers';

interface ZoneCardProps {
  zone: UrbanZone;
  isSelected: boolean;
  onSelect: (zoneId: string) => void;
}

const ZoneMetricsGrid = memo(function ZoneMetricsGrid({ zone }: { zone: UrbanZone }) {
  return (
    <div className="grid grid-cols-3 gap-2 text-center text-xs py-2 px-3 bg-slate-800/40 rounded-xl border border-slate-600">
      <div>
        <div className="text-slate-400 text-[10px] uppercase">PM2.5</div>
        <div className="font-bold text-slate-100"><bdi dir="ltr">{zone.pm25} µg</bdi></div>
      </div>
      <div>
        <div className="text-slate-400 text-[10px] uppercase">Wind</div>
        <div className="font-bold text-slate-100"><bdi dir="ltr">{zone.windSpeedKmh} km/h</bdi></div>
      </div>
      <div>
        <div className="text-slate-400 text-[10px] uppercase">Temp</div>
        <div className="font-bold text-slate-100"><bdi dir="ltr">{zone.temperatureC}°C</bdi></div>
      </div>
    </div>
  );
});

/**
 * Displays an urban monitoring zone card with AQI badge, key metrics, and selection control.
 */
export const ZoneCard = memo(function ZoneCard({ zone, isSelected, onSelect }: ZoneCardProps) {
  const aqiColor = getAQIColor(zone.aqi);
  const cardBorder = isSelected
    ? 'bg-slate-900/90 border-emerald-500 shadow-lg shadow-emerald-950/40'
    : 'bg-slate-900/60 border-slate-500 hover:border-slate-400';
  const btnStyle = isSelected
    ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-md shadow-emerald-900/30'
    : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white border border-slate-500';

  return (
    <div
      role="article"
      aria-label={`${zone.zoneName} air quality status`}
      className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-all ${cardBorder}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-bold text-white text-sm leading-snug">{zone.zoneName}</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Primary: <span className="text-slate-200 font-semibold">{zone.dominantPollutant}</span>
          </p>
        </div>
        <div
          className="px-2.5 py-1 rounded-xl text-xs font-black text-white flex items-center gap-1 shadow-inner"
          style={{ backgroundColor: `${aqiColor}25`, borderColor: aqiColor, borderWidth: '1px' }}
        >
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: aqiColor }} aria-hidden="true" />
          <bdi dir="ltr">AQI {zone.aqi}</bdi>
        </div>
      </div>
      <ZoneMetricsGrid zone={zone} />
      {zone.inversionRisk && (
        <div className="flex items-center gap-1.5 text-xs text-amber-400 bg-amber-950/40 px-2.5 py-1 rounded-lg border border-amber-500/60">
          <span aria-hidden="true">⚠️</span>
          <span className="font-medium">Atmospheric Inversion Trap</span>
        </div>
      )}
      <button
        type="button"
        onClick={() => onSelect(zone.zoneId)}
        aria-pressed={isSelected}
        className={`w-full py-2 rounded-xl text-xs font-semibold transition-all ${FOCUS_RING_CLASS} ${btnStyle}`}
      >
        {isSelected ? 'Active Telemetry' : 'Switch Telemetry'}
      </button>
    </div>
  );
});
