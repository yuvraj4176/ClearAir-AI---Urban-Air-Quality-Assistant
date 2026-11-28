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
import {
  hasUnsafeProtoKeysDeep,
  isNonEmptyString,
  isUrbanZoneArray,
  isPersonaProfile,
  isDailyRoutinePlan,
  isIAQRoomArray,
  isCommunityPledgeArray,
  isLanguage,
  isAccessibilityMode,
} from './storageValidators';

function safeParse<T>(
  raw: string | null,
  fallback: T,
  isValid: (value: unknown) => value is T
): T {
  if (!raw) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (hasUnsafeProtoKeysDeep(parsed)) return fallback;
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
    return safeParse(
      localStorage.getItem(STORAGE_KEYS.SELECTED_ZONE),
      DEFAULT_ZONES[0].zoneId,
      (value): value is string => isNonEmptyString(value, 50)
    );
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
