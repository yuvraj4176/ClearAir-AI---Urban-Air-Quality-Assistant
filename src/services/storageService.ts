// ============================================================
// src/services/storageService.ts
// Offline-first resilient browser persistence with runtime-validated parsing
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
import {
  DEFAULT_ZONES,
  DEFAULT_PERSONAS,
  DEFAULT_ROOMS,
  DEFAULT_PLEDGES,
} from '@/lib/constants';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isUrbanZone(value: unknown): value is UrbanZone {
  if (!isRecord(value)) return false;
  return (
    typeof value.zoneId === 'string' &&
    typeof value.zoneName === 'string' &&
    typeof value.aqi === 'number' &&
    Number.isFinite(value.aqi) &&
    Array.isArray(value.history)
  );
}

function isUrbanZoneArray(value: unknown): value is UrbanZone[] {
  return Array.isArray(value) && value.length > 0 && value.every(isUrbanZone);
}

function isPersonaProfile(value: unknown): value is PersonaProfile {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.sensitivityLevel === 'string' &&
    typeof value.subCategory === 'string'
  );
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

function isIAQRoomConfig(value: unknown): value is IAQRoomConfig {
  if (!isRecord(value)) return false;
  return (
    typeof value.roomId === 'string' &&
    typeof value.roomName === 'string' &&
    typeof value.areaSqMeters === 'number' &&
    typeof value.ceilingHeightMeters === 'number' &&
    typeof value.purifierCadrM3H === 'number'
  );
}

function isIAQRoomArray(value: unknown): value is IAQRoomConfig[] {
  return Array.isArray(value) && value.length > 0 && value.every(isIAQRoomConfig);
}

function isCommunityPledge(value: unknown): value is CommunityPledge {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.category === 'string' &&
    typeof value.currentParticipants === 'number' &&
    typeof value.userPledged === 'boolean'
  );
}

function isCommunityPledgeArray(value: unknown): value is CommunityPledge[] {
  return Array.isArray(value) && value.length > 0 && value.every(isCommunityPledge);
}

function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && Object.values(Language).some((lang) => lang === value);
}

function isAccessibilityMode(value: unknown): value is AccessibilityMode {
  return typeof value === 'string' && Object.values(AccessibilityMode).some((mode) => mode === value);
}

function safeParse<T>(
  raw: string | null,
  fallback: T,
  isValid: (value: unknown) => value is T
): T {
  if (!raw) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isValid(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function safeSetItem(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota exceeded or sandboxed iframe
  }
}

const STORAGE_KEYS = {
  ZONES: 'cleanair_zones_v1',
  SELECTED_ZONE: 'cleanair_selected_zone_id_v1',
  PERSONA: 'cleanair_active_persona_v1',
  ROUTINE: 'cleanair_routine_plan_v1',
  ROOMS: 'cleanair_iaq_rooms_v1',
  PLEDGES: 'cleanair_community_pledges_v1',
  LANGUAGE: 'cleanair_language_v1',
  ACCESSIBILITY_MODE: 'cleanair_accessibility_mode_v1',
} as const;

/**
 * Resilient browser localStorage persistence service with schema validation.
 */
export const storageService = {
  /** Retrieves persisted urban air quality zones, falling back to defaults. */
  getZones(): UrbanZone[] {
    if (typeof window === 'undefined') return DEFAULT_ZONES;
    return safeParse(localStorage.getItem(STORAGE_KEYS.ZONES), DEFAULT_ZONES, isUrbanZoneArray);
  },

  /** Persists urban air quality zones to localStorage. */
  saveZones(zones: UrbanZone[]): void {
    safeSetItem(STORAGE_KEYS.ZONES, zones);
  },

  /** Retrieves the currently selected urban zone identifier. */
  getSelectedZoneId(): string {
    if (typeof window === 'undefined') return DEFAULT_ZONES[0].zoneId;
    return safeParse(localStorage.getItem(STORAGE_KEYS.SELECTED_ZONE), DEFAULT_ZONES[0].zoneId, isNonEmptyString);
  },

  /** Persists the selected urban zone identifier. */
  saveSelectedZoneId(zoneId: string): void {
    safeSetItem(STORAGE_KEYS.SELECTED_ZONE, zoneId);
  },

  /** Retrieves the active user vulnerability persona profile. */
  getActivePersona(): PersonaProfile {
    if (typeof window === 'undefined') return DEFAULT_PERSONAS[0];
    return safeParse(localStorage.getItem(STORAGE_KEYS.PERSONA), DEFAULT_PERSONAS[0], isPersonaProfile);
  },

  /** Persists the active user vulnerability persona profile. */
  saveActivePersona(persona: PersonaProfile): void {
    safeSetItem(STORAGE_KEYS.PERSONA, persona);
  },

  /** Retrieves the persisted AI daily routine plan if valid, or null. */
  getRoutinePlan(): DailyRoutinePlan | null {
    if (typeof window === 'undefined') return null;
    return safeParse<DailyRoutinePlan | null>(
      localStorage.getItem(STORAGE_KEYS.ROUTINE),
      null,
      (value): value is DailyRoutinePlan | null => value === null || isDailyRoutinePlan(value)
    );
  },

  /** Persists the generated AI daily routine plan. */
  saveRoutinePlan(plan: DailyRoutinePlan): void {
    safeSetItem(STORAGE_KEYS.ROUTINE, plan);
  },

  /** Removes the persisted daily routine plan from localStorage. */
  removeRoutinePlan(): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.removeItem(STORAGE_KEYS.ROUTINE);
    } catch {
      // Storage unavailable in sandboxed iframe
    }
  },

  /** Retrieves the user's selected UI language, defaulting to English. */
  getLanguage(): Language {
    if (typeof window === 'undefined') return Language.English;
    return safeParse(localStorage.getItem(STORAGE_KEYS.LANGUAGE), Language.English, isLanguage);
  },

  /** Persists the user's selected UI language. */
  saveLanguage(language: Language): void {
    safeSetItem(STORAGE_KEYS.LANGUAGE, language);
  },

  /** Retrieves the user's accessibility display mode, defaulting to Standard. */
  getAccessibilityMode(): AccessibilityMode {
    if (typeof window === 'undefined') return AccessibilityMode.Standard;
    return safeParse(
      localStorage.getItem(STORAGE_KEYS.ACCESSIBILITY_MODE),
      AccessibilityMode.Standard,
      isAccessibilityMode
    );
  },

  /** Persists the user's accessibility display mode. */
  saveAccessibilityMode(mode: AccessibilityMode): void {
    safeSetItem(STORAGE_KEYS.ACCESSIBILITY_MODE, mode);
  },

  /** Retrieves persisted indoor air quality room configurations. */
  getRooms(): IAQRoomConfig[] {
    if (typeof window === 'undefined') return DEFAULT_ROOMS;
    return safeParse(localStorage.getItem(STORAGE_KEYS.ROOMS), DEFAULT_ROOMS, isIAQRoomArray);
  },

  /** Persists indoor air quality room configurations. */
  saveRooms(rooms: IAQRoomConfig[]): void {
    safeSetItem(STORAGE_KEYS.ROOMS, rooms);
  },

  /** Retrieves persisted community action pledges. */
  getPledges(): CommunityPledge[] {
    if (typeof window === 'undefined') return DEFAULT_PLEDGES;
    return safeParse(localStorage.getItem(STORAGE_KEYS.PLEDGES), DEFAULT_PLEDGES, isCommunityPledgeArray);
  },

  /** Persists community action pledges. */
  savePledges(pledges: CommunityPledge[]): void {
    safeSetItem(STORAGE_KEYS.PLEDGES, pledges);
  },
};
