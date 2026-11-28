// ============================================================
// server/validators.ts
// Strict boundary type guards and input sanitization
// ============================================================

const CONTROL_CHAR_PATTERN = new RegExp(
  `[${String.fromCharCode(0)}-${String.fromCharCode(31)}]`,
  'g',
);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

function isNonEmptyString(v: unknown, maxLen?: number): v is string {
  if (typeof v !== 'string' || v.trim().length === 0) return false;
  return maxLen === undefined || v.length <= maxLen;
}

function isNumberInRange(v: unknown, min: number, max: number): v is number {
  return isFiniteNumber(v) && v >= min && v <= max;
}

/**
 * Strips ASCII control characters, trims whitespace, and truncates text to maxLen.
 */
export function sanitizeText(text: unknown, maxLen = 2000): string {
  if (typeof text !== 'string') return '';
  return text.replace(CONTROL_CHAR_PATTERN, '').trim().slice(0, maxLen);
}

/**
 * Sanitizes untrusted strings before interpolation into LLM prompts to mitigate prompt injection.
 */
export function sanitizePromptField(text: unknown, maxLen = 100): string {
  if (typeof text !== 'string') return '';
  const normalized = text.replace(/[\r\n\t`"{}]+/g, ' ');
  return sanitizeText(normalized, maxLen).replace(/\s+/g, ' ').trim();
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

const ALLOWED_SENSITIVITIES = new Set(['high', 'moderate', 'low']);

function hasValidPersonaStrings(obj: Record<string, unknown>): boolean {
  return (
    isNonEmptyString(obj.id, 50) &&
    isNonEmptyString(obj.name, 100) &&
    isNonEmptyString(obj.subCategory, 50)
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
  return isNumberInRange(p.preferredStartHour, 0, 23) && isNumberInRange(p.preferredEndHour, 0, 23);
}

const ALLOWED_RECOMMENDATIONS = new Set([
  'safe-outdoor',
  'moderate-caution',
  'indoor-only',
  'mask-required',
]);
const ALLOWED_INVERSIONS = new Set(['low', 'moderate', 'high']);

function validateOptimalWindow(win: unknown): boolean {
  if (!isRecord(win)) return false;
  return (
    isNumberInRange(win.startHour, 0, 23) &&
    isNumberInRange(win.endHour, 0, 23) &&
    typeof win.rationale === 'string'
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

function validateScheduleSlot(slot: unknown): boolean {
  if (!isRecord(slot)) return false;
  const hasStrings = [slot.timeLabel, slot.activity, slot.healthImpactNotes].every(
    (v) => typeof v === 'string',
  );
  if (!hasStrings) return false;
  if (!isFiniteNumber(slot.hour) || !isFiniteNumber(slot.predictedAQI) || slot.predictedAQI < 0) {
    return false;
  }
  return hasValidSlotEnums(slot);
}

function hasValidPlanMetrics(plan: Record<string, unknown>): boolean {
  return (
    isNonEmptyString(plan.persona) &&
    isFiniteNumber(plan.totalExposureScore) &&
    plan.totalExposureScore >= 0 &&
    isFiniteNumber(plan.carbonOffsetKg) &&
    plan.carbonOffsetKg >= 0
  );
}

/**
 * Validates structured LLM routine JSON before returning to clients.
 */
export function validateRoutinePlan(plan: unknown): boolean {
  if (!isRecord(plan) || !hasValidPlanMetrics(plan)) return false;
  if (!validateOptimalWindow(plan.optimalOutdoorWindow)) return false;
  if (!Array.isArray(plan.hourlySchedule) || plan.hourlySchedule.length === 0) return false;
  return plan.hourlySchedule.every(validateScheduleSlot) && Array.isArray(plan.generalAdvice);
}
