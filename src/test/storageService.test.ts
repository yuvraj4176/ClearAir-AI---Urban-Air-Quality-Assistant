// ============================================================
// src/test/storageService.test.ts
// Unit tests for storageService persistence, validation, and error recovery
// ============================================================

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { storageService } from '@/services/storageService';
import {
  DEFAULT_ZONES,
  DEFAULT_PERSONAS,
  DEFAULT_ROOMS,
  DEFAULT_PLEDGES,
} from '@/lib/constants';
import { AccessibilityMode, Language, type DailyRoutinePlan } from '@/types';

const SAMPLE_ROUTINE: DailyRoutinePlan = {
  generatedAt: 1700000000000,
  persona: 'Asthmatic Child & Family',
  optimalOutdoorWindow: {
    startHour: 13,
    endHour: 15,
    rationale: 'Afternoon solar mixing lowers surface particulate levels.',
  },
  hourlySchedule: [],
  totalExposureScore: 42,
  carbonOffsetKg: 1.2,
  generalAdvice: ['Use HEPA filtration indoors.'],
};

describe('storageService', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('round-trips valid values for all storage keys', () => {
    const updatedZones = [{ ...DEFAULT_ZONES[0], aqi: 99 }];
    storageService.saveZones(updatedZones);
    expect(storageService.getZones()[0].aqi).toBe(99);

    storageService.saveSelectedZoneId('Z-RIVERSIDE');
    expect(storageService.getSelectedZoneId()).toBe('Z-RIVERSIDE');

    storageService.saveActivePersona(DEFAULT_PERSONAS[1]);
    expect(storageService.getActivePersona().id).toBe(DEFAULT_PERSONAS[1].id);

    storageService.saveLanguage(Language.Hindi);
    expect(storageService.getLanguage()).toBe(Language.Hindi);

    storageService.saveAccessibilityMode(AccessibilityMode.HighContrast);
    expect(storageService.getAccessibilityMode()).toBe(AccessibilityMode.HighContrast);

    const updatedRooms = [{ ...DEFAULT_ROOMS[0], purifierCadrM3H: 300 }];
    storageService.saveRooms(updatedRooms);
    expect(storageService.getRooms()[0].purifierCadrM3H).toBe(300);

    const updatedPledges = [{ ...DEFAULT_PLEDGES[0], userPledged: false }];
    storageService.savePledges(updatedPledges);
    expect(storageService.getPledges()[0].userPledged).toBe(false);
  });

  it('persists and removes routine plans via saveRoutinePlan and removeRoutinePlan', () => {
    expect(storageService.getRoutinePlan()).toBeNull();

    storageService.saveRoutinePlan(SAMPLE_ROUTINE);
    expect(storageService.getRoutinePlan()).toEqual(SAMPLE_ROUTINE);

    storageService.removeRoutinePlan();
    expect(storageService.getRoutinePlan()).toBeNull();
  });

  it('recovers gracefully from corrupt JSON in localStorage', () => {
    localStorage.setItem('cleanair_zones_v1', '{not-valid-json');
    localStorage.setItem('cleanair_routine_plan_v1', 'undefined');

    expect(storageService.getZones()).toEqual(DEFAULT_ZONES);
    expect(storageService.getRoutinePlan()).toBeNull();
  });

  it('rejects wrong-type JSON payloads and returns safe defaults', () => {
    localStorage.setItem('cleanair_zones_v1', JSON.stringify({ bad: true }));
    localStorage.setItem('cleanair_selected_zone_id_v1', JSON.stringify(12345));
    localStorage.setItem('cleanair_active_persona_v1', JSON.stringify('invalid-persona'));
    localStorage.setItem('cleanair_routine_plan_v1', JSON.stringify({ persona: 42 }));
    localStorage.setItem('cleanair_iaq_rooms_v1', JSON.stringify([]));
    localStorage.setItem('cleanair_community_pledges_v1', JSON.stringify({}));
    localStorage.setItem('cleanair_language_v1', JSON.stringify('fr'));
    localStorage.setItem('cleanair_accessibility_mode_v1', JSON.stringify('unknown-mode'));

    expect(storageService.getZones()).toEqual(DEFAULT_ZONES);
    expect(storageService.getSelectedZoneId()).toBe(DEFAULT_ZONES[0].zoneId);
    expect(storageService.getActivePersona()).toEqual(DEFAULT_PERSONAS[0]);
    expect(storageService.getRoutinePlan()).toBeNull();
    expect(storageService.getRooms()).toEqual(DEFAULT_ROOMS);
    expect(storageService.getPledges()).toEqual(DEFAULT_PLEDGES);
    expect(storageService.getLanguage()).toBe(Language.English);
    expect(storageService.getAccessibilityMode()).toBe(AccessibilityMode.Standard);
  });

  it('handles localStorage write and remove errors without throwing', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });

    expect(() => storageService.saveZones(DEFAULT_ZONES)).not.toThrow();
    expect(() => storageService.saveSelectedZoneId('Z-CENTRAL')).not.toThrow();
    expect(() => storageService.saveActivePersona(DEFAULT_PERSONAS[0])).not.toThrow();
    expect(() => storageService.saveRoutinePlan(SAMPLE_ROUTINE)).not.toThrow();
    expect(() => storageService.saveLanguage(Language.Arabic)).not.toThrow();
    expect(() => storageService.saveAccessibilityMode(AccessibilityMode.ReducedMotion)).not.toThrow();
    expect(() => storageService.saveRooms(DEFAULT_ROOMS)).not.toThrow();
    expect(() => storageService.savePledges(DEFAULT_PLEDGES)).not.toThrow();
    expect(() => storageService.removeRoutinePlan()).not.toThrow();
  });

  it('rejects empty arrays, invalid nested fields, and prototype-pollution keys', () => {
    localStorage.setItem('cleanair_zones_v1', '[]');
    localStorage.setItem('cleanair_iaq_rooms_v1', '[]');
    localStorage.setItem('cleanair_community_pledges_v1', '[]');
    expect(storageService.getZones()).toEqual(DEFAULT_ZONES);
    expect(storageService.getRooms()).toEqual(DEFAULT_ROOMS);
    expect(storageService.getPledges()).toEqual(DEFAULT_PLEDGES);

    localStorage.setItem('cleanair_zones_v1', '{"__proto__":{"polluted":true}}');
    localStorage.setItem('cleanair_active_persona_v1', '{"constructor":{"polluted":true},"id":"p1","name":"n"}');
    localStorage.setItem(
      'cleanair_routine_plan_v1',
      JSON.stringify({ ...SAMPLE_ROUTINE, generalAdvice: [{ badObject: true }] })
    );
    localStorage.setItem(
      'cleanair_community_pledges_v1',
      JSON.stringify([{ ...DEFAULT_PLEDGES[0], category: 'toString' }])
    );
    localStorage.setItem(
      'cleanair_iaq_rooms_v1',
      JSON.stringify([{ ...DEFAULT_ROOMS[0], areaSqMeters: -10 }])
    );

    expect(storageService.getZones()).toEqual(DEFAULT_ZONES);
    expect(storageService.getActivePersona()).toEqual(DEFAULT_PERSONAS[0]);
    expect(storageService.getRoutinePlan()).toBeNull();
    expect(storageService.getPledges()).toEqual(DEFAULT_PLEDGES);
    expect(storageService.getRooms()).toEqual(DEFAULT_ROOMS);
  });

  it('rejects invalid routine plan windows, duplicate schedule hours, and invalid zone metrics', () => {
    // startHour > endHour in optimalOutdoorWindow
    localStorage.setItem(
      'cleanair_routine_plan_v1',
      JSON.stringify({
        ...SAMPLE_ROUTINE,
        optimalOutdoorWindow: { startHour: 18, endHour: 10, rationale: 'Inverted' },
      })
    );
    expect(storageService.getRoutinePlan()).toBeNull();

    // non-object optimalOutdoorWindow
    localStorage.setItem(
      'cleanair_routine_plan_v1',
      JSON.stringify({ ...SAMPLE_ROUTINE, optimalOutdoorWindow: 'bad' })
    );
    expect(storageService.getRoutinePlan()).toBeNull();

    // duplicate hour in hourlySchedule
    localStorage.setItem(
      'cleanair_routine_plan_v1',
      JSON.stringify({
        ...SAMPLE_ROUTINE,
        hourlySchedule: [
          {
            hour: 8,
            timeLabel: '08:00',
            activity: 'Walk',
            recommendation: 'safe-outdoor',
            predictedAQI: 40,
            inversionLikelihood: 'low',
            healthImpactNotes: 'Clear air',
          },
          {
            hour: 8,
            timeLabel: '08:30',
            activity: 'Run',
            recommendation: 'safe-outdoor',
            predictedAQI: 40,
            inversionLikelihood: 'low',
            healthImpactNotes: 'Clear air',
          },
        ],
      })
    );
    expect(storageService.getRoutinePlan()).toBeNull();

    // invalid zone history & out-of-range temperature
    localStorage.setItem(
      'cleanair_zones_v1',
      JSON.stringify([{ ...DEFAULT_ZONES[0], temperatureC: 120 }])
    );
    expect(storageService.getZones()).toEqual(DEFAULT_ZONES);

    // invalid persona preferredStartHour > preferredEndHour
    localStorage.setItem(
      'cleanair_active_persona_v1',
      JSON.stringify({ ...DEFAULT_PERSONAS[0], preferredStartHour: 20, preferredEndHour: 6 })
    );
    expect(storageService.getActivePersona()).toEqual(DEFAULT_PERSONAS[0]);
  });
});
