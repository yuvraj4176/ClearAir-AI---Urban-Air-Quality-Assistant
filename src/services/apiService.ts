// ============================================================
// src/services/apiService.ts
// Frontend API client communicating with backend Express routes
// ============================================================

import type {
  UrbanZone,
  PersonaProfile,
  DailyRoutinePlan,
  Language,
} from '@/types';

/**
 * Request payload sent to the AI daily routine optimization endpoint.
 */
export interface RoutineRequestPayload {
  persona: PersonaProfile;
  zone: UrbanZone;
  language: Language;
}

const rawApiBase: unknown = import.meta.env.VITE_API_BASE_URL;
const API_BASE = typeof rawApiBase === 'string' ? rawApiBase : '';
const REQUEST_TIMEOUT_MS = 10000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isDailyRoutinePlan(value: unknown): value is DailyRoutinePlan {
  if (!isRecord(value)) return false;
  return (
    typeof value.persona === 'string' &&
    isRecord(value.optimalOutdoorWindow) &&
    typeof value.optimalOutdoorWindow.startHour === 'number' &&
    typeof value.optimalOutdoorWindow.endHour === 'number' &&
    Array.isArray(value.hourlySchedule) &&
    Array.isArray(value.generalAdvice)
  );
}

async function fetchWithTimeout(input: string, init?: RequestInit, timeoutMs = REQUEST_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timerId);
  }
}

function extractErrorString(body: unknown): string | null {
  if (!isRecord(body) || typeof body.error !== 'string') return null;
  return body.error.trim().length > 0 ? body.error : null;
}

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const body: unknown = await res.json();
    return extractErrorString(body) ?? fallback;
  } catch {
    return fallback;
  }
}

/**
 * Frontend HTTP client for CleanAir AI backend routes.
 */
export const apiService = {
  /** Requests an AI-generated daily smog mitigation routine for a persona and zone. */
  async generateDailyRoutine(payload: RoutineRequestPayload): Promise<DailyRoutinePlan> {
    const res = await fetchWithTimeout(`${API_BASE}/api/routine-insights`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const msg = await parseErrorMessage(res, `HTTP ${res.status} failed to generate routine`);
      throw new Error(msg);
    }

    const data: unknown = await res.json();
    if (!isDailyRoutinePlan(data)) {
      throw new Error('Malformed daily routine payload received from server');
    }
    return data;
  },

  /** Requests an AI-generated emergency smog advisory for the specified zone and language. */
  async generateEmergencyAdvisory(zone: UrbanZone, language: Language): Promise<string> {
    const res = await fetchWithTimeout(`${API_BASE}/api/emergency-advisory`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ zone, language }),
    });

    if (!res.ok) {
      const msg = await parseErrorMessage(res, `HTTP ${res.status} failed to generate advisory`);
      throw new Error(msg);
    }

    const data: unknown = await res.json();
    if (!isRecord(data) || typeof data.advisory !== 'string') {
      throw new Error('Malformed advisory payload received from server');
    }
    return data.advisory;
  },
};
