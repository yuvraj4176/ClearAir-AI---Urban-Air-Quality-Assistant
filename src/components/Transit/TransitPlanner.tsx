import { memo, useState, useCallback } from 'react';
import { useExposureRouting } from '@/hooks/useExposureRouting';
import { useAppContext } from '@/context/useAppContext';
import { FOCUS_RING_CLASS } from '@/components/shared/uiHelpers';
import { Language, type TransitNode } from '@/types';
import type { DijkstraResult } from '@/lib/aqiCompute';
import { TransitComparisonTable } from './TransitComparisonTable';

const WaypointSelector = memo(function WaypointSelector({
  nodes, originId, destinationId, isIdentical, onOriginChange, onDestinationChange,
}: {
  nodes: TransitNode[]; originId: string; destinationId: string; isIdentical: boolean; onOriginChange: (id: string) => void; onDestinationChange: (id: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="origin-select" className="text-xs font-semibold text-slate-300">Commute Origin Waypoint:</label>
        <select id="origin-select" value={originId} onChange={(e) => onOriginChange(e.target.value)} className={`bg-slate-800 border border-slate-500 rounded-xl px-3 py-2 text-sm text-white ${FOCUS_RING_CLASS}`}>
          {nodes.map((node) => (
            <option key={node.id} value={node.id} className="bg-slate-900 text-white">
              {node.name} {node.isCleanCorridor ? '(Clean Corridor)' : ''}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="destination-select" className="text-xs font-semibold text-slate-300">Destination Waypoint:</label>
        <select
          id="destination-select"
          value={destinationId}
          aria-describedby={isIdentical ? 'identical-waypoint-note' : undefined}
          onChange={(e) => onDestinationChange(e.target.value)}
          className={`bg-slate-800 border border-slate-500 rounded-xl px-3 py-2 text-sm text-white ${FOCUS_RING_CLASS}`}
        >
          {nodes.map((node) => <option key={node.id} value={node.id} className="bg-slate-900 text-white">{node.name}</option>)}
        </select>
      </div>
    </div>
  );
});

const RouteBreadcrumbs = memo(function RouteBreadcrumbs({
  result, pathNodes, routeDistanceKm,
}: {
  result: DijkstraResult; pathNodes: TransitNode[]; routeDistanceKm: number;
}) {
  return (
    <div className="bg-slate-800/40 border border-slate-500 rounded-2xl p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
          Optimal Clean-Air Trajectory (Dijkstra Min-Exposure Cost: <bdi dir="ltr">{result.totalExposure}</bdi>)
        </span>
        <span className="text-xs text-slate-300 font-medium">Distance: <strong className="text-white"><bdi dir="ltr">{routeDistanceKm} km</bdi></strong></span>
      </div>
      <nav aria-label="Lowest pollution route steps">
        <ol className="flex flex-wrap items-center gap-2 text-xs">
          {pathNodes.map((n, idx) => {
            const nodeClass = n.isMetro ? 'bg-sky-950/80 text-sky-300 border-sky-400/60' : n.isCleanCorridor ? 'bg-emerald-950/80 text-emerald-300 border-emerald-400/60' : 'bg-slate-800 text-slate-300 border-slate-500';
            return (
              <li key={n.id} className="flex items-center gap-2">
                <span className={`px-3 py-1.5 rounded-xl font-semibold border flex items-center gap-1.5 ${nodeClass}`}>
                  <span aria-hidden="true">{n.isMetro ? '🚇' : n.isCleanCorridor ? '🌲' : '📍'}</span>
                  <span>{n.name}</span>
                </span>
                {idx < pathNodes.length - 1 && <span className="text-slate-400 font-bold inline-block rtl:rotate-180" aria-hidden="true">➔</span>}
              </li>
            );
          })}
        </ol>
      </nav>
    </div>
  );
});

const ModalComparisonSection = memo(function ModalComparisonSection({
  zoneName, zoneAqi, routeDistanceKm, modalComparisons,
}: {
  zoneName: string; zoneAqi: number; routeDistanceKm: number; modalComparisons: ReturnType<typeof useExposureRouting>['modalComparisons'];
}) {
  return (
    <div className="bg-slate-900/60 border border-slate-500 rounded-3xl p-6 flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2"><span aria-hidden="true">⚖️</span> Multi-Modal Exposure & Carbon Comparison</h2>
          <p className="text-xs text-slate-400 mt-0.5">Evaluated against current ambient air quality in {zoneName} (<bdi dir="ltr">AQI {zoneAqi}</bdi>)</p>
        </div>
        <span className="text-xs text-slate-400">Trip Length: <strong className="text-slate-200"><bdi dir="ltr">{routeDistanceKm} km</bdi></strong></span>
      </div>
      {routeDistanceKm > 0 ? (
        <TransitComparisonTable modalComparisons={modalComparisons} />
      ) : (
        <p id="identical-waypoint-note" className="text-xs text-emerald-300 bg-emerald-950/30 border border-emerald-400/60 rounded-2xl p-4">
          Origin and destination waypoints are identical (0 km) — zero commute exposure.
        </p>
      )}
    </div>
  );
});

function useTransitState() {
  const routing = useExposureRouting();
  const [liveStatus, setLiveStatus] = useState('');
  const handleOriginChange = useCallback((id: string) => {
    routing.setOrigin(id);
    setLiveStatus(`Commute origin changed to ${routing.nodes.find((n) => n.id === id)?.name ?? id}.`);
  }, [routing]);
  const handleDestChange = useCallback((id: string) => {
    routing.setDestination(id);
    setLiveStatus(`Destination changed to ${routing.nodes.find((n) => n.id === id)?.name ?? id}.`);
  }, [routing]);
  return { ...routing, liveStatus, handleOriginChange, handleDestChange };
}

/**
 * Multi-modal route exposure calculator and Dijkstra clean-corridor pathfinder.
 */
export const TransitPlanner = memo(function TransitPlanner() {
  const { selectedZone, language } = useAppContext();
  const { nodes, originId, destinationId, lowestExposureResult, pathNodes, routeDistanceKm, modalComparisons, liveStatus, handleOriginChange, handleDestChange } =
    useTransitState();

  return (
    <section aria-label="Low-Emission Commute & Transit Planner" lang={language !== Language.English ? 'en' : undefined} className="flex flex-col gap-6 fade-in">
      <div role="status" aria-live="polite" className="sr-only">{liveStatus}</div>
      <div className="bg-slate-900/70 border border-slate-500 rounded-3xl p-6 backdrop-blur-md flex flex-col gap-5">
        <div>
          <h1 className="text-xl font-black text-white flex items-center gap-2"><span aria-hidden="true">🚇</span> Low-Exposure Commute & Transit Path Optimizer</h1>
          <p className="text-xs text-slate-400 mt-1">Dijkstra-powered algorithm identifying subterranean and clean-air corridors to bypass surface smog hotspots.</p>
        </div>
        <WaypointSelector nodes={nodes} originId={originId} destinationId={destinationId} isIdentical={routeDistanceKm <= 0} onOriginChange={handleOriginChange} onDestinationChange={handleDestChange} />
        {lowestExposureResult && <RouteBreadcrumbs result={lowestExposureResult} pathNodes={pathNodes} routeDistanceKm={routeDistanceKm} />}
      </div>
      <ModalComparisonSection zoneName={selectedZone.zoneName} zoneAqi={selectedZone.aqi} routeDistanceKm={routeDistanceKm} modalComparisons={modalComparisons} />
    </section>
  );
});
