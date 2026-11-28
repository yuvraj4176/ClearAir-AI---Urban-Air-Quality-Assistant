import { useState, useMemo, useCallback } from 'react';
import { useAppContext } from '@/context/useAppContext';
import {
  dijkstraLowestExposure,
  calculateCommuteMetrics,
  type DijkstraResult,
} from '@/lib/aqiCompute';
import { TRANSIT_NODES, TRANSIT_GRAPH } from '@/lib/constants';
import { TransitMode, type TransitNode, type TransitRouteComparison } from '@/types';

const ALL_TRANSIT_MODES: TransitMode[] = [
  TransitMode.Metro,
  TransitMode.ElectricBus,
  TransitMode.DieselBus,
  TransitMode.Cycling,
  TransitMode.Walking,
  TransitMode.EV,
  TransitMode.GasCar,
];

const DEFAULT_ROUTE_DISTANCE_KM = 8.0;

function resolvePathNodes(result: DijkstraResult | null): TransitNode[] {
  if (!result) return [];
  return result.path.map(
    (nodeId) =>
      TRANSIT_NODES.find((n) => n.id === nodeId) || {
        id: nodeId,
        name: nodeId,
        zoneId: '',
        isMetro: false,
        isCleanCorridor: false,
      }
  );
}

/**
 * Computes the lowest-exposure transit route via Dijkstra and multi-modal commute comparisons.
 */
export function useExposureRouting() {
  const { selectedZone } = useAppContext();
  const [originId, setOriginId] = useState<string>('N-HOME');
  const [destinationId, setDestinationId] = useState<string>('N-WORK');

  const originNode = useMemo(
    () => TRANSIT_NODES.find((n) => n.id === originId) || TRANSIT_NODES[0],
    [originId]
  );
  const destNode = useMemo(
    () => TRANSIT_NODES.find((n) => n.id === destinationId) || TRANSIT_NODES[TRANSIT_NODES.length - 1],
    [destinationId]
  );
  const lowestExposureResult = useMemo(
    () => dijkstraLowestExposure(TRANSIT_GRAPH, originId, destinationId),
    [originId, destinationId]
  );
  const pathNodes = useMemo(() => resolvePathNodes(lowestExposureResult), [lowestExposureResult]);
  const routeDistanceKm = useMemo(
    () => lowestExposureResult?.totalDistance ?? DEFAULT_ROUTE_DISTANCE_KM,
    [lowestExposureResult]
  );
  const modalComparisons = useMemo<TransitRouteComparison[]>(() => {
    if (routeDistanceKm <= 0) return [];
    return ALL_TRANSIT_MODES.map((mode) => calculateCommuteMetrics(routeDistanceKm, mode, selectedZone.aqi));
  }, [routeDistanceKm, selectedZone.aqi]);

  const setOrigin = useCallback((id: string) => setOriginId(id), []);
  const setDestination = useCallback((id: string) => setDestinationId(id), []);

  return {
    nodes: TRANSIT_NODES,
    originId,
    destinationId,
    originNode,
    destNode,
    setOrigin,
    setDestination,
    lowestExposureResult,
    pathNodes,
    routeDistanceKm,
    modalComparisons,
  };
}
