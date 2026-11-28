// ============================================================
// src/services/storageValidators.ts
// Runtime schema & prototype-safety validators for persisted & API data
// ============================================================

import {
  Language,
  AccessibilityMode,
  type UrbanZone,
  type PersonaProfile,
  type DailyRoutinePlan,
  type IAQRoomConfig,
  type CommunityPledge,
} from '@/types';

const UNSAFE_PROTO_KEYS = ['__proto__', 'constructor', 'prototype'] as const;
const ALLOWED_SUBCATEGORIES = new Set([
  'infant',
  'elderly',
  'asthmatic',
  'school-run',
  'cyclist',
  'transit-rider',
  'neighborhood-lead',
]);
const ALLOWED_SENSITIVITIES = new Set(['high', 'moderate', 'low']);
const ALLOWED_RECOMMENDATIONS = new Set(['safe-outdoor', 'moderate-caution', 'indoor-only', 'mask-required']);
const ALLOWED_INVERSIONS = new Set(['low', 'moderate', 'high']);
const ALLOWED_PLEDGE_CATEGORIES = new Set([
  'carpool',
  'clean-heating',
  'dust-control',
  'waste-management',
  'vulnerable-care',
]);

/**
 * Recursively detects own `__proto__`, `constructor`, or `prototype` keys in parsed JSON.
 */
export function hasUnsafeProtoKeysDeep(value: unknown, depth = 0): boolean {
  if (depth > 16 || value === null || typeof value !== 'object') return false;
  if (Array.isArray(value)) {
    return value.some((item) => hasUnsafeProtoKeysDeep(item, depth + 1));
  }
  if (UNSAFE_PROTO_KEYS.some((key) => Object.prototype.hasOwnProperty.call(value, key))) {
    return true;
  }
  return Object.values(value).some((child) => hasUnsafeProtoKeysDeep(child, depth + 1));
}

export function isSafeRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  return !UNSAFE_PROTO_KEYS.some((key) => Object.prototype.hasOwnProperty.call(value, key));
}

/** Checks whether a value is a trimmed non-empty string within an optional max length. */
export function isNonEmptyString(value: unknown, maxLen = 200): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLen;
}

function isFiniteInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function isIntInRange(value: unknown, min: number, max: number): value is number {
  return isFiniteInRange(value, min, max) && Number.isInteger(value);
}

function hasValidZoneMetrics(value: Record<string, unknown>): boolean {
  return (
    isFiniteInRange(value.aqi, 0, 2000) &&
    isFiniteInRange(value.pm25, 0, 2000) &&
    isFiniteInRange(value.pm10, 0, 2000) &&
    isFiniteInRange(value.no2, 0, 1000) &&
    isFiniteInRange(value.temperatureC, -50, 60) &&
    isFiniteInRange(value.windSpeedKmh, 0, 250)
  );
}

function isUrbanZone(value: unknown): value is UrbanZone {
  if (!isSafeRecord(value)) return false;
  if (!isNonEmptyString(value.zoneId, 50) || !isNonEmptyString(value.zoneName, 100)) return false;
  if (typeof value.inversionRisk !== 'boolean' || !hasValidZoneMetrics(value)) return false;
  return Array.isArray(value.history) && value.history.every((n) => isFiniteInRange(n, 0, 2000));
}

/** Validates non-empty UrbanZone array from persistence. */
export function isUrbanZoneArray(value: unknown): value is UrbanZone[] {
  return Array.isArray(value) && value.length > 0 && value.length <= 50 && value.every(isUrbanZone);
}

function hasValidPersonaEnums(value: Record<string, unknown>): boolean {
  return (
    typeof value.subCategory === 'string' &&
    ALLOWED_SUBCATEGORIES.has(value.subCategory) &&
    typeof value.sensitivityLevel === 'string' &&
    ALLOWED_SENSITIVITIES.has(value.sensitivityLevel)
  );
}

/** Validates PersonaProfile payload from persistence. */
export function isPersonaProfile(value: unknown): value is PersonaProfile {
  if (!isSafeRecord(value)) return false;
  if (!isNonEmptyString(value.id, 50) || !isNonEmptyString(value.name, 100)) return false;
  if (!hasValidPersonaEnums(value)) return false;
  return (
    isIntInRange(value.preferredStartHour, 0, 23) &&
    isIntInRange(value.preferredEndHour, 0, 23) &&
    value.preferredStartHour <= value.preferredEndHour
  );
}

function hasValidSlotEnums(slot: Record<string, unknown>): boolean {
  return (
    typeof slot.recommendation === 'string' &&
    ALLOWED_RECOMMENDATIONS.has(slot.recommendation) &&
    typeof slot.inversionLikelihood === 'string' &&
    ALLOWED_INVERSIONS.has(slot.inversionLikelihood)
  );
}

function hasValidSlotStrings(slot: Record<string, unknown>): boolean {
  return (
    isNonEmptyString(slot.timeLabel, 20) &&
    isNonEmptyString(slot.activity, 200) &&
    isNonEmptyString(slot.healthImpactNotes, 500)
  );
}

function isValidRoutineSlot(slot: unknown): boolean {
  if (!isSafeRecord(slot) || !hasValidSlotStrings(slot)) return false;
  if (!isIntInRange(slot.hour, 0, 23) || !isFiniteInRange(slot.predictedAQI, 0, 2000)) return false;
  return hasValidSlotEnums(slot);
}

function hasUniqueScheduleHours(slots: unknown[]): boolean {
  const seen = new Set<number>();
  for (const slot of slots) {
    if (!isSafeRecord(slot) || typeof slot.hour !== 'number' || seen.has(slot.hour)) return false;
    seen.add(slot.hour);
  }
  return true;
}

function hasValidPlanHeader(value: Record<string, unknown>): boolean {
  const validScores =
    isFiniteInRange(value.totalExposureScore, 0, 100000) &&
    isFiniteInRange(value.carbonOffsetKg, 0, 10000);
  if (!isNonEmptyString(value.persona, 120) || !validScores) return false;
  const win = value.optimalOutdoorWindow;
  if (!isSafeRecord(win) || !isIntInRange(win.startHour, 0, 23) || !isIntInRange(win.endHour, 0, 23)) {
    return false;
  }
  return win.startHour <= win.endHour && isNonEmptyString(win.rationale, 500);
}

function hasValidAdviceList(advice: unknown, minItems: number): boolean {
  return (
    Array.isArray(advice) &&
    advice.length >= minItems &&
    advice.length <= 10 &&
    advice.every((item) => isNonEmptyString(item, 300))
  );
}

function hasValidRoutineSchedule(schedule: unknown, minSlots: number): boolean {
  if (!Array.isArray(schedule) || schedule.length < minSlots || schedule.length > 24) {
    return false;
  }
  return schedule.every(isValidRoutineSlot) && hasUniqueScheduleHours(schedule);
}

/** Validates DailyRoutinePlan payload with configurable minimum schedule/advice lengths. */
export function isValidRoutinePlan(value: unknown, requireNonEmptySchedule = false): value is DailyRoutinePlan {
  if (!isSafeRecord(value) || !hasValidPlanHeader(value)) return false;
  const minCount = requireNonEmptySchedule ? 1 : 0;
  return (
    hasValidRoutineSchedule(value.hourlySchedule, minCount) &&
    hasValidAdviceList(value.generalAdvice, minCount)
  );
}

/** Validates DailyRoutinePlan payload from persistence. */
export function isDailyRoutinePlan(value: unknown): value is DailyRoutinePlan {
  return isValidRoutinePlan(value, false);
}

function isIAQRoomConfig(value: unknown): value is IAQRoomConfig {
  if (!isSafeRecord(value)) return false;
  return (
    isNonEmptyString(value.roomId, 50) &&
    isNonEmptyString(value.roomName, 100) &&
    isFiniteInRange(value.areaSqMeters, 1, 1000) &&
    isFiniteInRange(value.ceilingHeightMeters, 1, 20) &&
    isFiniteInRange(value.purifierCadrM3H, 0, 5000)
  );
}

/** Validates non-empty IAQRoomConfig array from persistence. */
export function isIAQRoomArray(value: unknown): value is IAQRoomConfig[] {
  return Array.isArray(value) && value.length > 0 && value.length <= 50 && value.every(isIAQRoomConfig);
}

function hasValidPledgeNumbers(value: Record<string, unknown>): boolean {
  return (
    isFiniteInRange(value.currentParticipants, 0, 1e8) &&
    isFiniteInRange(value.targetParticipants, 1, 1e8) &&
    isFiniteInRange(value.estimatedEmissionReductionKg, 0, 1e8)
  );
}

function isCommunityPledge(value: unknown): value is CommunityPledge {
  if (!isSafeRecord(value)) return false;
  if (!isNonEmptyString(value.id, 50) || !isNonEmptyString(value.title, 200)) return false;
  if (typeof value.category !== 'string' || !ALLOWED_PLEDGE_CATEGORIES.has(value.category)) return false;
  return typeof value.userPledged === 'boolean' && hasValidPledgeNumbers(value);
}

/** Validates non-empty CommunityPledge array from persistence. */
export function isCommunityPledgeArray(value: unknown): value is CommunityPledge[] {
  return Array.isArray(value) && value.length > 0 && value.length <= 50 && value.every(isCommunityPledge);
}

/** Validates Language enum value. */
export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && Object.values(Language).some((lang) => lang === value);
}

/** Validates AccessibilityMode enum value. */
export function isAccessibilityMode(value: unknown): value is AccessibilityMode {
  return typeof value === 'string' && Object.values(AccessibilityMode).some((mode) => mode === value);
}
