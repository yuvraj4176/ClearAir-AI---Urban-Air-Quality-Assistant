import { TabId } from '@/types';

export const TAB_ORDER: readonly TabId[] = [
  TabId.Dashboard,
  TabId.Routine,
  TabId.Transit,
  TabId.IAQ,
  TabId.Community,
];

export interface TabDefinition {
  id: TabId;
  label: string;
  icon: string;
}

export const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300';

export const FOCUS_RING_INSET_CLASS =
  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-300';

/**
 * Builds the ordered navigation tab list from the active translation dictionary.
 */
export function buildNavTabs(t: Record<string, string>): TabDefinition[] {
  return [
    { id: TabId.Dashboard, label: t.tabDashboard || 'Air Telemetry', icon: '📡' },
    { id: TabId.Routine, label: t.tabRoutine || 'Routine Optimizer', icon: '⏰' },
    { id: TabId.Transit, label: t.tabTransit || 'Low-Emission Transit', icon: '🚇' },
    { id: TabId.IAQ, label: t.tabIAQ || 'Indoor Air & Hacks', icon: '🌿' },
    { id: TabId.Community, label: t.tabCommunity || 'Community Action', icon: '🤝' },
  ];
}

/**
 * Resolves the next focusable tab index for RTL/LTR keyboard navigation.
 */
export function resolveNextTabIndex(key: string, currentIndex: number, isRtl: boolean): number {
  const nextKey = isRtl ? 'ArrowLeft' : 'ArrowRight';
  const prevKey = isRtl ? 'ArrowRight' : 'ArrowLeft';
  if (key === nextKey) return (currentIndex + 1) % TAB_ORDER.length;
  if (key === prevKey) return (currentIndex - 1 + TAB_ORDER.length) % TAB_ORDER.length;
  if (key === 'Home') return 0;
  if (key === 'End') return TAB_ORDER.length - 1;
  return -1;
}

export interface SparklineGeometry {
  min: number;
  max: number;
  points: { x: number; y: number }[];
  path: string;
}

/**
 * Computes normalized SVG coordinates and path data for a numeric telemetry series.
 */
export function buildSparklineGeometry(values: number[], width: number, height: number): SparklineGeometry {
  if (values.length === 0) {
    return { min: 0, max: 0, points: [], path: '' };
  }
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = max - min || 1;
  const step = width / Math.max(1, values.length - 1);

  const points = values.map((v, i) => ({
    x: i * step,
    y: height - ((v - min) / range) * (height - 6) - 3,
  }));

  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  return { min, max, points, path };
}
