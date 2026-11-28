import { memo, useState, useCallback } from 'react';
import { useAppContext } from '@/context/useAppContext';
import { useAirAnalytics } from '@/hooks/useAirAnalytics';
import { Sparkline } from '@/components/shared/Sparkline';
import { ZoneCard } from '@/components/shared/ZoneCard';
import { getStatusPillClass, type StatusTone } from '@/components/shared/statusStyles';
import { FOCUS_RING_CLASS } from '@/components/shared/uiHelpers';
import { Language, type PollutantReading, type UrbanZone } from '@/types';
import type { InversionRiskResult } from '@/lib/aqiCompute';
import { SmogHeatmap } from './SmogHeatmap';

const POLLUTANT_STATUS_TONE: Record<string, StatusTone> = {
  Hazardous: 'danger', Critical: 'danger', Unhealthy: 'warn', Moderate: 'warn', High: 'warn',
};

const SimulationControlsBar = memo(function SimulationControlsBar({
  lastUpdated, onSimulateSpike, onSimulateClean,
}: {
  lastUpdated: number; onSimulateSpike: () => void; onSimulateClean: () => void;
}) {
  return (
    <div className="mt-6 pt-4 border-t border-slate-500 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-slate-400 font-medium">Telemetry Simulation Engine:</span>
        <button
          type="button"
          onClick={onSimulateSpike}
          className="px-3 py-1.5 rounded-xl text-xs font-bold bg-red-900/60 border border-red-400 text-red-200 hover:bg-red-800/80 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-300"
        >
          <span aria-hidden="true">⚡</span> Simulate Winter Smog Spike (<bdi dir="ltr">+45 AQI</bdi>)
        </button>
        <button
          type="button"
          onClick={onSimulateClean}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-900/60 border border-emerald-400 text-emerald-200 hover:bg-emerald-800/80 transition-all ${FOCUS_RING_CLASS}`}
        >
          <span aria-hidden="true">🍃</span> Simulate Solar Wind Cleansing (<bdi dir="ltr">-50 AQI</bdi>)
        </button>
      </div>
      <span className="text-[11px] text-slate-400">
        Updated: <bdi dir="ltr">{new Date(lastUpdated).toLocaleTimeString()}</bdi>
      </span>
    </div>
  );
});

const TelemetryMeteorologyCards = memo(function TelemetryMeteorologyCards({
  zone, inversionStatus,
}: {
  zone: UrbanZone; inversionStatus: InversionRiskResult;
}) {
  const inversionClass = inversionStatus.isInversion
    ? 'bg-amber-950/40 border-amber-500/60 text-amber-200'
    : 'bg-emerald-950/30 border-emerald-500/60 text-emerald-200';

  return (
    <div className="flex flex-col sm:flex-row gap-3">
      <div className="bg-slate-800/60 border border-slate-500 rounded-2xl p-4 min-w-[200px]">
        <div className="flex items-center justify-between"><span className="text-xs text-slate-400 font-medium">Boundary Layer</span><span className="text-sm" aria-hidden="true">🌡️</span></div>
        <div className="text-base font-bold text-white mt-1">
          <bdi dir="ltr">{zone.temperatureC}°C</bdi> <span className="text-xs text-slate-400 font-normal">/ <bdi dir="ltr">{zone.humidityPercent}% RH</bdi></span>
        </div>
        <div className="text-xs text-slate-400 mt-1">Wind: <strong className="text-slate-200"><bdi dir="ltr">{zone.windSpeedKmh} km/h</bdi></strong></div>
      </div>
      <div className={`rounded-2xl p-4 min-w-[230px] border transition-all ${inversionClass}`}>
        <div className="flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-wider">Inversion Risk</span><span aria-hidden="true">{inversionStatus.isInversion ? '⚠️' : '✅'}</span></div>
        <div className="text-sm font-black mt-1 capitalize">{inversionStatus.severity} Risk</div>
        <p className="text-[11px] text-slate-300 mt-1 leading-snug line-clamp-2">{inversionStatus.rationale}</p>
      </div>
    </div>
  );
});

const TelemetryHeroBanner = memo(function TelemetryHeroBanner({
  zone, aqiCategory, aqiColor, inversionStatus, onSimulateSpike, onSimulateClean,
}: {
  zone: UrbanZone; aqiCategory: string; aqiColor: string; inversionStatus: InversionRiskResult; onSimulateSpike: () => void; onSimulateClean: () => void;
}) {
  return (
    <div className="bg-slate-900/70 border border-slate-500 rounded-3xl p-6 relative overflow-hidden backdrop-blur-md">
      <div className="absolute -end-24 -top-24 w-80 h-80 rounded-full blur-3xl opacity-20 pointer-events-none" style={{ backgroundColor: aqiColor }} />
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase font-bold tracking-wider text-slate-400">Selected Hyperlocal Sector</span>
            <span className="w-1.5 h-1.5 rounded-full bg-slate-500" aria-hidden="true" />
            <span className="text-xs text-slate-300 font-semibold">{zone.zoneName}</span>
          </div>
          <div className="flex items-baseline gap-4 mt-2">
            <h1 className="text-5xl font-black text-white tracking-tight" style={{ color: aqiColor }}>
              <span className="sr-only">{zone.zoneName} Air Quality Index: </span><bdi dir="ltr">{zone.aqi}</bdi>
            </h1>
            <div>
              <span className="text-lg font-bold text-white block leading-snug">{aqiCategory}</span>
              <span className="text-xs text-slate-400">Dominant Pollutant: <strong className="text-slate-200"><bdi dir="ltr">{zone.dominantPollutant}</bdi></strong></span>
            </div>
          </div>
        </div>
        <TelemetryMeteorologyCards zone={zone} inversionStatus={inversionStatus} />
      </div>
      <SimulationControlsBar lastUpdated={zone.lastUpdated} onSimulateSpike={onSimulateSpike} onSimulateClean={onSimulateClean} />
    </div>
  );
});

const PollutantSparklinesPanel = memo(function PollutantSparklinesPanel({
  zoneName, pollutants,
}: {
  zoneName: string; pollutants: PollutantReading[];
}) {
  return (
    <div className="lg:col-span-5 bg-slate-900/60 rounded-3xl border border-slate-500 p-6 flex flex-col justify-between gap-4">
      <div>
        <h2 className="text-lg font-bold text-white flex items-center gap-2"><span aria-hidden="true">📈</span> Pollutant Trend Sparklines</h2>
        <p className="text-xs text-slate-400 mt-0.5">Multi-parameter gas and particle telemetry ({zoneName})</p>
      </div>
      <div className="flex flex-col gap-3">
        {pollutants.map((p) => {
          const pillClass = getStatusPillClass(POLLUTANT_STATUS_TONE[p.status] ?? 'good');
          return (
            <div key={p.type} className="bg-slate-800/40 border border-slate-600 rounded-2xl p-3 flex items-center justify-between gap-3">
              <div className="min-w-[90px]">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-sm text-white"><bdi dir="ltr">{p.type}</bdi></span>
                  <span className="text-[10px] text-slate-400">(<bdi dir="ltr">{p.unit}</bdi>)</span>
                </div>
                <div className="text-xs font-semibold text-slate-200 mt-0.5">
                  <bdi dir="ltr">{p.current}</bdi> <span className="text-[10px] text-slate-400">/ max <bdi dir="ltr">{p.threshold}</bdi></span>
                </div>
              </div>
              <div className="flex-1 flex justify-center">
                <Sparkline values={p.history} color={p.current > p.threshold ? '#ef4444' : '#10b981'} width={130} height={32} label={`${p.type} 7-hour trend`} />
              </div>
              <div className="text-end min-w-[70px]">
                <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${pillClass}`}>{p.status}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="text-[11px] text-slate-400 bg-slate-800/30 rounded-xl p-3 border border-slate-600">
        <span aria-hidden="true">💡</span> <strong>Winter Smog Insight:</strong> Secondary PM2.5 formation surges when ambient humidity exceeds 75% in the presence of vehicle-emitted NO2 and sulfur precursors.
      </div>
    </div>
  );
});

function useDashboardAnnouncements() {
  const analytics = useAirAnalytics();
  const [liveStatus, setLiveStatus] = useState('');

  const handleSpike = useCallback(() => {
    analytics.simulateSmogSpike();
    setLiveStatus(`Simulated winter smog spike in ${analytics.currentZone.zoneName}.`);
  }, [analytics]);

  const handleClean = useCallback(() => {
    analytics.simulateCleanDispersion();
    setLiveStatus(`Simulated solar wind cleansing in ${analytics.currentZone.zoneName}.`);
  }, [analytics]);

  const handleSelectZone = useCallback(
    (zoneId: string) => {
      analytics.setSelectedZoneId(zoneId);
      const target = analytics.zones.find((z) => z.zoneId === zoneId);
      if (target) setLiveStatus(`Selected ${target.zoneName}, AQI ${target.aqi}, ${target.category}.`);
    },
    [analytics]
  );

  return { ...analytics, liveStatus, handleSpike, handleClean, handleSelectZone };
}

/**
 * Primary hyperlocal AQI telemetry dashboard with simulation controls, spatial heatmap, sparklines, and zone cards.
 */
export const AirTelemetryDashboard = memo(function AirTelemetryDashboard() {
  const { language } = useAppContext();
  const {
    zones, currentZone, selectedZoneId, aqiCategory, aqiColor,
    inversionStatus, pollutantBreakdown, liveStatus, handleSpike, handleClean, handleSelectZone,
  } = useDashboardAnnouncements();

  return (
    <section
      aria-label="Hyperlocal AQI Telemetry Dashboard"
      lang={language !== Language.English ? 'en' : undefined}
      className="flex flex-col gap-6 fade-in"
    >
      <div role="status" aria-live="polite" className="sr-only">{liveStatus}</div>
      <TelemetryHeroBanner
        zone={currentZone} aqiCategory={aqiCategory} aqiColor={aqiColor}
        inversionStatus={inversionStatus} onSimulateSpike={handleSpike} onSimulateClean={handleClean}
      />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <SmogHeatmap zones={zones} selectedZoneId={selectedZoneId} onSelectZone={handleSelectZone} />
        <PollutantSparklinesPanel zoneName={currentZone.zoneName} pollutants={pollutantBreakdown} />
      </div>
      <div className="flex flex-col gap-3">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <span aria-hidden="true">🏙️</span> Monitored Urban Sectors ({zones.length})
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {zones.map((zone) => (
            <ZoneCard key={zone.zoneId} zone={zone} isSelected={zone.zoneId === selectedZoneId} onSelect={handleSelectZone} />
          ))}
        </div>
      </div>
    </section>
  );
});
