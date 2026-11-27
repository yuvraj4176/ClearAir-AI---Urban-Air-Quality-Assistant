// ============================================================
// src/services/apiService.ts
// Frontend API client communicating with backend Express routes
// Per ARCHITECTURE_PATTERNS.md §1 & SECURITY_STANDARDS.md §1
// ============================================================

import type {
  UrbanZone,
  PersonaProfile,
  DailyRoutinePlan,
  Language,
} from '@/types';

export interface RoutineRequestPayload {
  persona: PersonaProfile;
  zone: UrbanZone;
  language: Language;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string) || '';
const REQUEST_TIMEOUT_MS = 10000;

async function fetchWithTimeout(input: string, init?: RequestInit, timeoutMs = REQUEST_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timerId);
  }
}

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as { error?: unknown };
    if (typeof body?.error === 'string' && body.error.trim().length > 0) {
      return body.error;
    }
  } catch {
    // Non-JSON error body
  }
  return fallback;
}

export const apiService = {
  async fetchHealth(): Promise<{ status: string; uptime: number }> {
    const res = await fetchWithTimeout(`${API_BASE}/api/health`);
    if (!res.ok) {
      throw new Error(`Health check failed with status ${res.status}`);
    }
    return (await res.json()) as { status: string; uptime: number };
  },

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

    return (await res.json()) as DailyRoutinePlan;
  },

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

    const data = (await res.json()) as { advisory?: unknown };
    if (typeof data.advisory !== 'string') {
      throw new Error('Malformed advisory payload received from server');
    }
    return data.advisory;
  },
};
