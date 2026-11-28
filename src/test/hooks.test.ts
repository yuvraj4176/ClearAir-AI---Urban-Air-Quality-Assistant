import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { AppContextProvider } from '@/context/AppContext';
import { useAirAnalytics } from '@/hooks/useAirAnalytics';
import { getStatusPillClass, getAlertSeverityTheme } from '@/components/shared/statusStyles';
import { buildSparklineGeometry, resolveNextTabIndex } from '@/components/shared/uiHelpers';

const wrapper = ({ children }: { children: ReactNode }) =>
  createElement(AppContextProvider, null, children);

describe('useAirAnalytics hook', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('simulates winter smog spike by raising AQI/PM2.5 and capping wind speed', () => {
    const { result } = renderHook(() => useAirAnalytics(), { wrapper });
    const initialAqi = result.current.currentZone.aqi;
    const initialPm25 = result.current.currentZone.pm25;

    act(() => {
      result.current.simulateSmogSpike();
    });

    expect(result.current.currentZone.aqi).toBe(Math.min(500, initialAqi + 45));
    expect(result.current.currentZone.pm25).toBe(Math.round((initialPm25 + 35) * 10) / 10);
    expect(result.current.currentZone.windSpeedKmh).toBeLessThanOrEqual(4.2);
    expect(result.current.currentZone.inversionRisk).toBe(true);
    expect(result.current.currentZone.history.at(-1)).toBe(result.current.currentZone.aqi);
  });

  it('simulates clean dispersion by lowering AQI/PM2.5 and clearing inversion risk', () => {
    const { result } = renderHook(() => useAirAnalytics(), { wrapper });
    const initialAqi = result.current.currentZone.aqi;
    const initialPm25 = result.current.currentZone.pm25;

    act(() => {
      result.current.simulateCleanDispersion();
    });

    expect(result.current.currentZone.aqi).toBe(Math.max(35, initialAqi - 50));
    expect(result.current.currentZone.pm25).toBe(Math.max(10, Math.round((initialPm25 - 40) * 10) / 10));
    expect(result.current.currentZone.windSpeedKmh).toBeGreaterThanOrEqual(14.0);
    expect(result.current.currentZone.inversionRisk).toBe(false);
  });

  it('computes 5-pollutant breakdown and switches selected zone', () => {
    const { result } = renderHook(() => useAirAnalytics(), { wrapper });
    expect(result.current.pollutantBreakdown).toHaveLength(5);
    expect(result.current.zones.length).toBeGreaterThan(1);

    const nextZone = result.current.zones[1];
    act(() => {
      result.current.setSelectedZoneId(nextZone.zoneId);
    });

    expect(result.current.selectedZoneId).toBe(nextZone.zoneId);
    expect(result.current.currentZone.zoneId).toBe(nextZone.zoneId);
  });
});

describe('Extracted pure UI helpers', () => {
  it('maps status tones and alert severities to expected theme classes', () => {
    expect(getStatusPillClass('good')).toContain('emerald');
    expect(getStatusPillClass('warn')).toContain('amber');
    expect(getStatusPillClass('danger')).toContain('red');
    expect(getStatusPillClass('neutral')).toContain('slate');

    expect(getAlertSeverityTheme('emergency').icon).toBe('🚨');
    expect(getAlertSeverityTheme('warning').icon).toBe('⚠️');
  });

  it('builds SVG sparkline geometry with valid SVG path and point count', () => {
    const geo = buildSparklineGeometry([10, 50, 30], 100, 40);
    expect(geo.min).toBe(10);
    expect(geo.max).toBe(50);
    expect(geo.points).toHaveLength(3);
    expect(geo.path.startsWith('M0.0,')).toBe(true);
    expect(geo.path).toContain('L50.0,');
    expect(buildSparklineGeometry([], 100, 40)).toEqual({ min: 0, max: 0, points: [], path: '' });
  });

  it('resolves LTR and RTL keyboard tab navigation indices', () => {
    expect(resolveNextTabIndex('ArrowRight', 0, false)).toBe(1);
    expect(resolveNextTabIndex('ArrowLeft', 0, false)).toBe(4);
    expect(resolveNextTabIndex('ArrowLeft', 0, true)).toBe(1);
    expect(resolveNextTabIndex('ArrowRight', 0, true)).toBe(4);
    expect(resolveNextTabIndex('Home', 3, false)).toBe(0);
    expect(resolveNextTabIndex('End', 1, false)).toBe(4);
    expect(resolveNextTabIndex('Enter', 2, false)).toBe(-1);
  });
});
