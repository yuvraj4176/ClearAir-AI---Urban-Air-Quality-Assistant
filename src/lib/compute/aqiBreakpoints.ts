// ============================================================
// src/lib/compute/aqiBreakpoints.ts
// EPA AQI Category mapping, color coding, and sub-index calculation
// ============================================================

import { AQICategory } from '@/types';
import { assertFiniteNumber, linearInterpolation, type InterpolationRange } from './asserts';

const PM25_BREAKPOINTS: readonly InterpolationRange[] = [
  { bpLo: 0.0, bpHi: 12.0, iLo: 0, iHi: 50 },
  { bpLo: 12.1, bpHi: 35.4, iLo: 51, iHi: 100 },
  { bpLo: 35.5, bpHi: 55.4, iLo: 101, iHi: 150 },
  { bpLo: 55.5, bpHi: 150.4, iLo: 151, iHi: 200 },
  { bpLo: 150.5, bpHi: 250.4, iLo: 201, iHi: 300 },
  { bpLo: 250.5, bpHi: 350.4, iLo: 301, iHi: 400 },
  { bpLo: 350.5, bpHi: 500.4, iLo: 401, iHi: 500 },
];

const MAX_AQI_INDEX = 500;

function assertNonNegativeAQI(aqi: number): void {
  assertFiniteNumber(aqi, 'aqi');
  if (aqi < 0) {
    throw new RangeError(`AQI cannot be negative. Received: ${aqi}`);
  }
}

/**
 * Calculates the EPA AQI Category based on numerical AQI index (0-500+).
 */
export function calculateAQICategory(aqi: number): AQICategory {
  assertNonNegativeAQI(aqi);

  if (aqi <= 50) return AQICategory.Good;
  if (aqi <= 100) return AQICategory.Moderate;
  if (aqi <= 150) return AQICategory.UnhealthySensitive;
  if (aqi <= 200) return AQICategory.Unhealthy;
  if (aqi <= 300) return AQICategory.VeryUnhealthy;
  return AQICategory.Hazardous;
}

/**
 * Maps an AQI value to its standardized high-contrast design token hex color.
 */
export function getAQIColor(aqi: number): string {
  assertNonNegativeAQI(aqi);

  if (aqi <= 50) return '#10b981'; // Emerald 500
  if (aqi <= 100) return '#f59e0b'; // Amber 500
  if (aqi <= 150) return '#f97316'; // Orange 500
  if (aqi <= 200) return '#ef4444'; // Red 500
  if (aqi <= 300) return '#a855f7'; // Purple 500
  return '#fb7185'; // Rose 400 (high-contrast hazardous token for dark backgrounds)
}

/**
 * Computes AQI sub-index for PM2.5 concentration (ug/m3) using US-EPA breakpoints.
 */
export function calculatePM25SubIndex(pm25: number): number {
  assertFiniteNumber(pm25, 'pm25');
  if (pm25 < 0) {
    throw new RangeError(`PM2.5 concentration cannot be negative. Received: ${pm25}`);
  }

  // Round to one decimal place per EPA guideline
  const c = Math.round(pm25 * 10) / 10;
  const range = PM25_BREAKPOINTS.find((bp) => c <= bp.bpHi);
  return range ? linearInterpolation(c, range) : MAX_AQI_INDEX;
}
