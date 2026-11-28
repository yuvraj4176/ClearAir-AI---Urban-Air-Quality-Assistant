// ============================================================
// server/validators.ts
// Strict boundary type guards and input/output sanitization
// ============================================================

const CONTROL_CHAR_PATTERN = new RegExp(
  `[${String.fromCharCode(0)}-${String.fromCharCode(31)}${String.fromCharCode(127)}\\u2028\\u2029]`,
  'g',
);
const PROMPT_DELIMITER_PATTERN = /[\r\n\t`"'{}[\]<>\\#*|:]+/g;
const UNSAFE_PROTO_KEYS = ['__proto__', 'constructor', 'prototype'] as const;

export const ALLOWED_LANGUAGES = new Set(['en', 'hi', 'ar', 'es']);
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
const ALLOWED_RECOMMENDATIONS = new Set([
  'safe-outdoor',
  'moderate-caution',
  'indoor-only',
  'mask-required',
]);
const ALLOWED_INVERSIONS = new Set(['low', 'moderate', 'high']);

function hasUnsafeProtoKeys(obj: object): boolean {
  return UNSAFE_PROTO_KEYS.some((key) => Object.prototype.hasOwnProperty.call(obj, key));
}

function isRecord(v: unknown): v is Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  return !hasUnsafeProtoKeys(v);
}

function isNonEmptyString(v: unknown, maxLen?: number): v is string {
  if (typeof v !== 'string' || v.trim().length === 0) return false;
  return maxLen === undefined || v.length <= maxLen;
}

function isNumberInRange(v: unknown, min: number, max: number): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
}

function isIntegerInRange(v: unknown, min: number, max: number): v is number {
  return isNumberInRange(v, min, max) && Number.isInteger(v);
}

/**
 * Truncates text to maxLen and strips ASCII/Unicode control characters.
 */
export function sanitizeText(text: unknown, maxLen = 2000): string {
  if (typeof text !== 'string') return '';
  return text.slice(0, maxLen).replace(CONTROL_CHAR_PATTERN, '').trim();
}

/**
 * Truncates first and strips control characters and prompt delimiters before LLM use.
 */
export function sanitizePromptField(text: unknown, maxLen = 100): string {
  if (typeof text !== 'string') return '';
  return text
    .slice(0, maxLen)
    .replace(PROMPT_DELIMITER_PATTERN, ' ')
    .replace(CONTROL_CHAR_PATTERN, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Validates that a language input belongs to the supported localization set.
 */
export function isAllowedLanguage(lang: unknown): lang is 'en' | 'hi' | 'ar' | 'es' {
  return typeof lang === 'string' && ALLOWED_LANGUAGES.has(lang);
}

/**
 * Validated urban air-quality zone telemetry payload.
 */
export interface ValidatedZone {
  zoneId: string;
  zoneName: string;
  aqi: number;
  pm25: number;
  pm10: number;
  no2: number;
  temperatureC: number;
  windSpeedKmh: number;
  inversionRisk: boolean;
}

function hasValidZoneNumbers(obj: Record<string, unknown>): boolean {
  return (
    isNumberInRange(obj.aqi, 0, 2000) &&
    isNumberInRange(obj.pm25, 0, 2000) &&
    isNumberInRange(obj.pm10, 0, 2000) &&
    isNumberInRange(obj.no2, 0, 1000) &&
    isNumberInRange(obj.temperatureC, -50, 60) &&
    isNumberInRange(obj.windSpeedKmh, 0, 250)
  );
}

/**
 * Type guard validating an incoming zone telemetry object and its numeric bounds.
 */
export function validateZone(z: unknown): z is ValidatedZone {
  if (!isRecord(z)) return false;
  if (!isNonEmptyString(z.zoneId, 50) || !isNonEmptyString(z.zoneName, 100)) return false;
  if (typeof z.inversionRisk !== 'boolean') return false;
  return hasValidZoneNumbers(z);
}

/**
 * Validated user persona profile payload.
 */
export interface ValidatedPersona {
  id: string;
  name: string;
  subCategory: string;
  sensitivityLevel: 'high' | 'moderate' | 'low';
  preferredStartHour: number;
  preferredEndHour: number;
}

function hasValidPersonaStrings(obj: Record<string, unknown>): boolean {
  return (
    isNonEmptyString(obj.id, 50) &&
    isNonEmptyString(obj.name, 100) &&
    typeof obj.subCategory === 'string' &&
    ALLOWED_SUBCATEGORIES.has(obj.subCategory)
  );
}

/**
 * Type guard validating an incoming user persona profile.
 */
export function validatePersona(p: unknown): p is ValidatedPersona {
  if (!isRecord(p) || !hasValidPersonaStrings(p)) return false;
  if (typeof p.sensitivityLevel !== 'string' || !ALLOWED_SENSITIVITIES.has(p.sensitivityLevel)) {
    return false;
  }
  return (
    isIntegerInRange(p.preferredStartHour, 0, 23) &&
    isIntegerInRange(p.preferredEndHour, 0, 23) &&
    p.preferredStartHour <= p.preferredEndHour
  );
}

function validateOptimalWindow(win: unknown): boolean {
  if (!isRecord(win)) return false;
  return (
    isIntegerInRange(win.startHour, 0, 23) &&
    isIntegerInRange(win.endHour, 0, 23) &&
    win.startHour <= win.endHour &&
    isNonEmptyString(win.rationale, 500)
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

function hasValidSlotOptionals(slot: Record<string, unknown>): boolean {
  const validDispersion =
    slot.smogDispersionFactor === undefined || isNumberInRange(slot.smogDispersionFactor, 0, 1);
  const validOffset =
    slot.environmentalOffsetNotes === undefined ||
    (typeof slot.environmentalOffsetNotes === 'string' && slot.environmentalOffsetNotes.length <= 300);
  return validDispersion && validOffset;
}

function validateScheduleSlot(slot: unknown): boolean {
  if (!isRecord(slot)) return false;
  const validStrings =
    isNonEmptyString(slot.timeLabel, 20) &&
    isNonEmptyString(slot.activity, 200) &&
    isNonEmptyString(slot.healthImpactNotes, 500);
  if (!validStrings) return false;
  if (!isIntegerInRange(slot.hour, 0, 23) || !isNumberInRange(slot.predictedAQI, 0, 2000)) {
    return false;
  }
  return hasValidSlotEnums(slot) && hasValidSlotOptionals(slot);
}

function hasUniqueScheduleHours(slots: unknown[]): boolean {
  const seen = new Set<number>();
  for (const slot of slots) {
    if (!isRecord(slot) || typeof slot.hour !== 'number' || seen.has(slot.hour)) return false;
    seen.add(slot.hour);
  }
  return true;
}

function hasValidPlanMetrics(plan: Record<string, unknown>): boolean {
  const validTimestamp = plan.generatedAt === undefined || isNumberInRange(plan.generatedAt, 0, 9e15);
  return (
    validTimestamp &&
    isNonEmptyString(plan.persona, 120) &&
    isNumberInRange(plan.totalExposureScore, 0, 100000) &&
    isNumberInRange(plan.carbonOffsetKg, 0, 10000)
  );
}

function validateGeneralAdvice(advice: unknown): boolean {
  if (!Array.isArray(advice) || advice.length === 0 || advice.length > 10) return false;
  return advice.every((item) => isNonEmptyString(item, 300));
}

function hasValidSchedule(schedule: unknown): boolean {
  if (!Array.isArray(schedule) || schedule.length === 0 || schedule.length > 24) return false;
  return schedule.every(validateScheduleSlot) && hasUniqueScheduleHours(schedule);
}

/**
 * Validates structured LLM routine JSON before returning to clients.
 */
export function validateRoutinePlan(plan: unknown): boolean {
  if (!isRecord(plan) || !hasValidPlanMetrics(plan)) return false;
  if (!validateOptimalWindow(plan.optimalOutdoorWindow)) return false;
  return hasValidSchedule(plan.hourlySchedule) && validateGeneralAdvice(plan.generalAdvice);
}

/**
 * Sanitizes validated routine plan strings to strip any remaining control characters.
 */
export function sanitizeRoutinePlan(plan: Record<string, unknown>): Record<string, unknown> {
  const win = plan.optimalOutdoorWindow as Record<string, unknown>;
  const schedule = (plan.hourlySchedule as Record<string, unknown>[]).map((slot) => ({
    ...slot,
    timeLabel: sanitizeText(slot.timeLabel, 20),
    activity: sanitizeText(slot.activity, 200),
    healthImpactNotes: sanitizeText(slot.healthImpactNotes, 500),
    ...(typeof slot.environmentalOffsetNotes === 'string'
      ? { environmentalOffsetNotes: sanitizeText(slot.environmentalOffsetNotes, 300) }
      : {}),
  }));
  const advice = (plan.generalAdvice as string[]).map((item) => sanitizeText(item, 300));

  return {
    ...plan,
    persona: sanitizeText(plan.persona, 120),
    optimalOutdoorWindow: { ...win, rationale: sanitizeText(win.rationale, 500) },
    hourlySchedule: schedule,
    generalAdvice: advice,
  };
}

/**
 * Validates and sanitizes LLM-generated emergency advisory text.
 */
export function validateAndSanitizeAdvisory(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = sanitizeText(raw, 1000).replace(/\s+/g, ' ').trim();
  if (cleaned.length < 10 || /<script\b|javascript:/i.test(cleaned)) {
    return null;
  }
  return cleaned;
}
