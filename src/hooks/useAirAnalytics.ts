import { useMemo, useCallback } from 'react';
import { useAppContext } from '@/context/useAppContext';
import {
  calculateAQICategory,
  getAQIColor,
  evaluateInversionRisk,
} from '@/lib/aqiCompute';
import { PollutantType, type PollutantReading, type UrbanZone } from '@/types';

const INVERSION_UPPER_DELTA_C = 3.2;
const NORMAL_UPPER_DELTA_C = -2.5;

const PM25_REF_MAX = 150;
const PM10_REF_MAX = 250;
const NO2_REF_MAX = 100;
const CO_REF_MAX = 9;
const O3_REF_MAX = 70;

const PM25_HISTORY_SCALE = 0.7;
const PM10_HISTORY_SCALE = 0.9;
const SYNTHETIC_NO2_HISTORY = [55, 68, 74, 82, 88, 92];
const SYNTHETIC_CO_HISTORY = [1.2, 1.8, 2.4, 3.1, 3.8, 4.0];
const SYNTHETIC_O3_HISTORY = [25, 28, 30, 32, 35, 34];

const PM25_HAZARD_THRESHOLD = 55;
const PM25_MODERATE_THRESHOLD = 35;
const PM25_DAILY_LIMIT = 35.4;
const PM10_DAILY_LIMIT = 154;
const NO2_DAILY_LIMIT = 53;
const CO_DAILY_LIMIT = 9.0;
const O3_DAILY_LIMIT = 70;

const MAX_AQI = 500;
const MIN_CLEAN_AQI = 35;
const MIN_CLEAN_PM25 = 10;
const SMOG_SPIKE_AQI_DELTA = 45;
const SMOG_SPIKE_PM25_DELTA = 35;
const SMOG_SPIKE_MAX_WIND_KMH = 4.2;
const CLEAN_DISPERSION_AQI_DELTA = 50;
const CLEAN_DISPERSION_PM25_DELTA = 40;
const CLEAN_DISPERSION_MIN_WIND_KMH = 14.0;

function resolvePm25Status(pm25: number): string {
  if (pm25 > PM25_HAZARD_THRESHOLD) return 'Hazardous';
  if (pm25 > PM25_MODERATE_THRESHOLD) return 'Moderate';
  return 'Good';
}

function buildPollutantBreakdown(zone: UrbanZone): PollutantReading[] {
  return [
    {
      type: PollutantType.PM25,
      current: zone.pm25,
      unit: 'µg/m³',
      aqiContribution: Math.round((zone.pm25 / PM25_REF_MAX) * 100),
      history: zone.history.map((v) => Math.round(v * PM25_HISTORY_SCALE)),
      threshold: PM25_DAILY_LIMIT,
      status: resolvePm25Status(zone.pm25),
    },
    {
      type: PollutantType.PM10,
      current: zone.pm10,
      unit: 'µg/m³',
      aqiContribution: Math.round((zone.pm10 / PM10_REF_MAX) * 100),
      history: zone.history.map((v) => Math.round(v * PM10_HISTORY_SCALE)),
      threshold: PM10_DAILY_LIMIT,
      status: zone.pm10 > PM10_DAILY_LIMIT ? 'Unhealthy' : 'Moderate',
    },
    {
      type: PollutantType.NO2,
      current: zone.no2,
      unit: 'ppb',
      aqiContribution: Math.round((zone.no2 / NO2_REF_MAX) * 100),
      history: [...SYNTHETIC_NO2_HISTORY, zone.no2],
      threshold: NO2_DAILY_LIMIT,
      status: zone.no2 > NO2_DAILY_LIMIT ? 'Unhealthy' : 'Acceptable',
    },
    {
      type: PollutantType.CO,
      current: zone.co,
      unit: 'ppm',
      aqiContribution: Math.round((zone.co / CO_REF_MAX) * 100),
      history: [...SYNTHETIC_CO_HISTORY, zone.co],
      threshold: CO_DAILY_LIMIT,
      status: zone.co > CO_DAILY_LIMIT ? 'Critical' : 'Safe',
    },
    {
      type: PollutantType.O3,
      current: zone.o3,
      unit: 'ppb',
      aqiContribution: Math.round((zone.o3 / O3_REF_MAX) * 100),
      history: [...SYNTHETIC_O3_HISTORY, zone.o3],
      threshold: O3_DAILY_LIMIT,
      status: zone.o3 > O3_DAILY_LIMIT ? 'High' : 'Normal',
    },
  ];
}

function buildSmogSpikePatch(zone: UrbanZone): Partial<UrbanZone> {
  const nextAqi = Math.min(MAX_AQI, zone.aqi + SMOG_SPIKE_AQI_DELTA);
  return {
    aqi: nextAqi,
    category: calculateAQICategory(nextAqi),
    pm25: Math.round((zone.pm25 + SMOG_SPIKE_PM25_DELTA) * 10) / 10,
    windSpeedKmh: Math.min(zone.windSpeedKmh, SMOG_SPIKE_MAX_WIND_KMH),
    inversionRisk: true,
    history: [...zone.history.slice(1), nextAqi],
  };
}

function buildCleanDispersionPatch(zone: UrbanZone): Partial<UrbanZone> {
  const nextAqi = Math.max(MIN_CLEAN_AQI, zone.aqi - CLEAN_DISPERSION_AQI_DELTA);
  return {
    aqi: nextAqi,
    category: calculateAQICategory(nextAqi),
    pm25: Math.max(MIN_CLEAN_PM25, Math.round((zone.pm25 - CLEAN_DISPERSION_PM25_DELTA) * 10) / 10),
    windSpeedKmh: Math.max(zone.windSpeedKmh, CLEAN_DISPERSION_MIN_WIND_KMH),
    inversionRisk: false,
    history: [...zone.history.slice(1), nextAqi],
  };
}

/**
 * Provides air quality telemetry, inversion risk evaluation, pollutant breakdowns,
 * and smog/dispersion simulation actions for the currently selected zone.
 */
export function useAirAnalytics() {
  const { zones, selectedZone, selectedZoneId, setSelectedZoneId, updateZone } = useAppContext();

  const aqiCategory = useMemo(() => calculateAQICategory(selectedZone.aqi), [selectedZone.aqi]);
  const aqiColor = useMemo(() => getAQIColor(selectedZone.aqi), [selectedZone.aqi]);
  const inversionStatus = useMemo(() => {
    const delta = selectedZone.inversionRisk ? INVERSION_UPPER_DELTA_C : NORMAL_UPPER_DELTA_C;
    return evaluateInversionRisk(selectedZone.temperatureC, selectedZone.temperatureC + delta, selectedZone.windSpeedKmh);
  }, [selectedZone.temperatureC, selectedZone.inversionRisk, selectedZone.windSpeedKmh]);
  const pollutantBreakdown = useMemo(() => buildPollutantBreakdown(selectedZone), [selectedZone]);

  const simulateSmogSpike = useCallback(
    () => updateZone(selectedZone.zoneId, buildSmogSpikePatch(selectedZone)),
    [selectedZone, updateZone]
  );
  const simulateCleanDispersion = useCallback(
    () => updateZone(selectedZone.zoneId, buildCleanDispersionPatch(selectedZone)),
    [selectedZone, updateZone]
  );

  return {
    zones, currentZone: selectedZone, selectedZoneId, setSelectedZoneId,
    aqiCategory, aqiColor, inversionStatus, pollutantBreakdown,
    simulateSmogSpike, simulateCleanDispersion,
  };
}
