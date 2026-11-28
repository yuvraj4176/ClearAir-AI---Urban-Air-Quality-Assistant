// ============================================================
// src/test/apiService.test.ts
// Frontend API client tests for apiService
// ============================================================

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { apiService } from '@/services/apiService';
import { DEFAULT_PERSONAS, DEFAULT_ZONES } from '@/lib/constants';
import { Language, type DailyRoutinePlan } from '@/types';

function buildValidRoutineResponse(): DailyRoutinePlan {
  return {
    generatedAt: Date.now(),
    persona: DEFAULT_PERSONAS[0].name,
    optimalOutdoorWindow: {
      startHour: 13,
      endHour: 16,
      rationale: 'Thermal dispersion window',
    },
    hourlySchedule: [
      {
        hour: 8,
        timeLabel: '08:00',
        activity: 'Indoor study',
        recommendation: 'indoor-only',
        predictedAQI: 180,
        smogDispersionFactor: 0.35,
        inversionLikelihood: 'high',
        healthImpactNotes: 'Stay indoors with HEPA active.',
        environmentalOffsetNotes: 'Avoided car trip.',
      },
    ],
    totalExposureScore: 120,
    carbonOffsetKg: 2.4,
    generalAdvice: ['Run HEPA filter continuously.'],
  };
}

function mockAbortableFetch() {
  return vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
    return new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        reject(new DOMException('The operation was aborted.', 'AbortError'));
      });
    });
  });
}

describe('apiService', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.useRealTimers();
  });

  describe('generateDailyRoutine', () => {
    it('returns validated DailyRoutinePlan on 200 success', async () => {
      const expectedPlan = buildValidRoutineResponse();
      const fetchMock = vi.fn().mockResolvedValue(
        new Response(JSON.stringify(expectedPlan), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
      globalThis.fetch = fetchMock;

      const payload = {
        persona: DEFAULT_PERSONAS[0],
        zone: DEFAULT_ZONES[0],
        language: Language.English,
      };
      const result = await apiService.generateDailyRoutine(payload);

      expect(result).toEqual(expectedPlan);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(url).toBe('/api/routine-insights');
      expect(init.method).toBe('POST');
      expect(init.body).toBe(JSON.stringify(payload));
      expect(init.signal).toBeInstanceOf(AbortSignal);
    });

    it('aborts and rejects when request exceeds 10s AbortController timeout', async () => {
      vi.useFakeTimers();
      globalThis.fetch = mockAbortableFetch();

      const promise = apiService.generateDailyRoutine({
        persona: DEFAULT_PERSONAS[0],
        zone: DEFAULT_ZONES[0],
        language: Language.English,
      });
      const assertion = expect(promise).rejects.toThrow('The operation was aborted.');

      await vi.advanceTimersByTimeAsync(10_000);
      await assertion;
    });

    it('falls back to HTTP status message on non-JSON error body and surfaces JSON error messages', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue(
        new Response('Bad Gateway', {
          status: 502,
          headers: { 'Content-Type': 'text/plain' },
        }),
      );

      await expect(
        apiService.generateDailyRoutine({
          persona: DEFAULT_PERSONAS[0],
          zone: DEFAULT_ZONES[0],
          language: Language.English,
        }),
      ).rejects.toThrow('HTTP 502 failed to generate routine');

      globalThis.fetch = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: 'Rate limit exceeded' }), {
          status: 429,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

      await expect(
        apiService.generateDailyRoutine({
          persona: DEFAULT_PERSONAS[0],
          zone: DEFAULT_ZONES[0],
          language: Language.English,
        }),
      ).rejects.toThrow('Rate limit exceeded');
    });

    it('rejects malformed or invalid DailyRoutinePlan response shapes', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ persona: 'Test', hourlySchedule: [], generalAdvice: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

      await expect(
        apiService.generateDailyRoutine({
          persona: DEFAULT_PERSONAS[0],
          zone: DEFAULT_ZONES[0],
          language: Language.English,
        }),
      ).rejects.toThrow('Malformed daily routine payload received from server');
    });
  });

  describe('generateEmergencyAdvisory', () => {
    it('returns validated advisory string on 200 success', async () => {
      const advisoryText = 'EMERGENCY SMOG ADVISORY: Seal windows and wear N95 respirators.';
      const fetchMock = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ advisory: advisoryText }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
      globalThis.fetch = fetchMock;

      const result = await apiService.generateEmergencyAdvisory(DEFAULT_ZONES[0], Language.English);

      expect(result).toBe(advisoryText);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(url).toBe('/api/emergency-advisory');
      expect(init.method).toBe('POST');
      expect(init.body).toBe(JSON.stringify({ zone: DEFAULT_ZONES[0], language: Language.English }));
    });

    it('aborts and rejects when request exceeds 10s AbortController timeout', async () => {
      vi.useFakeTimers();
      globalThis.fetch = mockAbortableFetch();

      const promise = apiService.generateEmergencyAdvisory(DEFAULT_ZONES[0], Language.English);
      const assertion = expect(promise).rejects.toThrow('The operation was aborted.');

      await vi.advanceTimersByTimeAsync(10_000);
      await assertion;
    });

    it('falls back to HTTP status message on non-JSON error body', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue(
        new Response('<html>503 Service Unavailable</html>', {
          status: 503,
          headers: { 'Content-Type': 'text/html' },
        }),
      );

      await expect(apiService.generateEmergencyAdvisory(DEFAULT_ZONES[0], Language.English)).rejects.toThrow(
        'HTTP 503 failed to generate advisory',
      );
    });

    it('rejects invalid advisory response shapes', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ advisory: '   ' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

      await expect(apiService.generateEmergencyAdvisory(DEFAULT_ZONES[0], Language.English)).rejects.toThrow(
        'Malformed advisory payload received from server',
      );

      globalThis.fetch = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ wrongField: 'text' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

      await expect(apiService.generateEmergencyAdvisory(DEFAULT_ZONES[0], Language.English)).rejects.toThrow(
        'Malformed advisory payload received from server',
      );
    });
  });
});
