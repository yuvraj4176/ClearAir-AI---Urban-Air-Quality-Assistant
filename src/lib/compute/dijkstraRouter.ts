// ============================================================
// src/lib/compute/dijkstraRouter.ts
// Dijkstra pathfinding for minimum cumulative smog exposure
// ============================================================

import { hasOwnKey } from './asserts';

/**
 * Directed weighted edge in the urban transit exposure graph.
 */
export interface PathEdge {
  to: string;
  distanceKm: number;
  exposureRate: number; // Pollutant intensity multiplier (1.0 = clean, 3.5 = smog hotspot)
}

/**
 * Shortest lowest-exposure path result returned by Dijkstra routing.
 */
export interface DijkstraResult {
  path: string[];
  totalDistance: number;
  totalExposure: number;
}

interface DijkstraState {
  distances: Record<string, number>;
  kmDistances: Record<string, number>;
  previous: Record<string, string | null>;
  unvisited: Set<string>;
}

/**
 * Reconstructs the shortest path from start to target using the previous node map.
 */
function reconstructPath(previous: Record<string, string | null>, target: string): string[] {
  const path: string[] = [];
  let step: string | null = target;
  while (step !== null) {
    path.unshift(step);
    step = hasOwnKey(previous, step) ? previous[step] : null;
  }
  return path;
}

/**
 * Finds the unvisited node with the lowest cumulative exposure distance.
 */
function findClosestNode(unvisited: Set<string>, distances: Record<string, number>): string | null {
  let closest: string | null = null;
  let minExposure = Infinity;
  for (const node of unvisited) {
    if (distances[node] < minExposure) {
      minExposure = distances[node];
      closest = node;
    }
  }
  return closest;
}

function initDijkstraState(graph: Record<string, PathEdge[]>, start: string): DijkstraState {
  const distances: Record<string, number> = {};
  const kmDistances: Record<string, number> = {};
  const previous: Record<string, string | null> = {};
  const unvisited = new Set<string>();

  for (const node of Object.keys(graph)) {
    distances[node] = Infinity;
    kmDistances[node] = Infinity;
    previous[node] = null;
    unvisited.add(node);
  }

  distances[start] = 0;
  kmDistances[start] = 0;
  return { distances, kmDistances, previous, unvisited };
}

function relaxNeighbors(current: string, neighbors: PathEdge[] | undefined, state: DijkstraState): void {
  if (!neighbors) return;
  const { distances, kmDistances, previous, unvisited } = state;
  for (const edge of neighbors) {
    if (!unvisited.has(edge.to) || !hasOwnKey(distances, edge.to)) continue;

    const alt = distances[current] + edge.distanceKm * edge.exposureRate;
    if (alt < distances[edge.to]) {
      distances[edge.to] = alt;
      kmDistances[edge.to] = kmDistances[current] + edge.distanceKm;
      previous[edge.to] = current;
    }
  }
}

/**
 * Dijkstra lowest-exposure pathfinding algorithm.
 * Optimizes for minimum cumulative exposure = Sum(distanceKm * exposureRate).
 */
export function dijkstraLowestExposure(
  graph: Record<string, PathEdge[]>,
  start: string,
  target: string
): DijkstraResult | null {
  if (!hasOwnKey(graph, start) || !hasOwnKey(graph, target)) return null;
  if (start === target) return { path: [start], totalDistance: 0, totalExposure: 0 };

  const state = initDijkstraState(graph, start);

  while (state.unvisited.size > 0) {
    const current = findClosestNode(state.unvisited, state.distances);
    if (!current) break;

    if (current === target) {
      return {
        path: reconstructPath(state.previous, target),
        totalDistance: Math.round(state.kmDistances[target] * 100) / 100,
        totalExposure: Math.round(state.distances[target] * 100) / 100,
      };
    }

    state.unvisited.delete(current);
    relaxNeighbors(current, hasOwnKey(graph, current) ? graph[current] : undefined, state);
  }

  return null;
}
