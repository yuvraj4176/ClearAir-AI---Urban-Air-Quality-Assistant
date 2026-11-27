// ============================================================
// src/services/storageService.ts
// Offline-first resilient browser persistence with safeParse<T>()
// Per CODING_CONVENTIONS.md §5 & ARCHITECTURE_PATTERNS.md §4.2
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

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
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

export const storageService = {
  getZones(): UrbanZone[] {
    if (typeof window === 'undefined') return DEFAULT_ZONES;
    return safeParse<UrbanZone[]>(localStorage.getItem(STORAGE_KEYS.ZONES), DEFAULT_ZONES);
  },

  saveZones(zones: UrbanZone[]): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEYS.ZONES, JSON.stringify(zones));
    } catch {
      // Storage quota or sandboxed iframe
    }
  },

  getSelectedZoneId(): string {
    if (typeof window === 'undefined') return DEFAULT_ZONES[0].zoneId;
    return safeParse<string>(localStorage.getItem(STORAGE_KEYS.SELECTED_ZONE), DEFAULT_ZONES[0].zoneId);
  },

  saveSelectedZoneId(zoneId: string): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEYS.SELECTED_ZONE, JSON.stringify(zoneId));
    } catch {
      // Ignored
    }
  },

  getActivePersona(): PersonaProfile {
    if (typeof window === 'undefined') return DEFAULT_PERSONAS[0];
    return safeParse<PersonaProfile>(localStorage.getItem(STORAGE_KEYS.PERSONA), DEFAULT_PERSONAS[0]);
  },

  saveActivePersona(persona: PersonaProfile): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEYS.PERSONA, JSON.stringify(persona));
    } catch {
      // Ignored
    }
  },

  getRoutinePlan(): DailyRoutinePlan | null {
    if (typeof window === 'undefined') return null;
    const parsed = safeParse<DailyRoutinePlan | null>(localStorage.getItem(STORAGE_KEYS.ROUTINE), null);
    if (
      !parsed ||
      typeof parsed.persona !== 'string' ||
      !parsed.optimalOutdoorWindow ||
      !Array.isArray(parsed.hourlySchedule) ||
      !Array.isArray(parsed.generalAdvice)
    ) {
      return null;
    }
    return parsed;
  },

  getLanguage(): Language {
    if (typeof window === 'undefined') return Language.English;
    const parsed = safeParse<Language>(localStorage.getItem(STORAGE_KEYS.LANGUAGE), Language.English);
    return Object.values(Language).includes(parsed) ? parsed : Language.English;
  },

  saveLanguage(language: Language): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEYS.LANGUAGE, JSON.stringify(language));
    } catch {
      // Ignored
    }
  },

  getAccessibilityMode(): AccessibilityMode {
    if (typeof window === 'undefined') return AccessibilityMode.Standard;
    const parsed = safeParse<AccessibilityMode>(
      localStorage.getItem(STORAGE_KEYS.ACCESSIBILITY_MODE),
      AccessibilityMode.Standard
    );
    return Object.values(AccessibilityMode).includes(parsed) ? parsed : AccessibilityMode.Standard;
  },

  saveAccessibilityMode(mode: AccessibilityMode): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEYS.ACCESSIBILITY_MODE, JSON.stringify(mode));
    } catch {
      // Ignored
    }
  },

  saveRoutinePlan(plan: DailyRoutinePlan): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEYS.ROUTINE, JSON.stringify(plan));
    } catch {
      // Ignored
    }
  },

  getRooms(): IAQRoomConfig[] {
    if (typeof window === 'undefined') return DEFAULT_ROOMS;
    return safeParse<IAQRoomConfig[]>(localStorage.getItem(STORAGE_KEYS.ROOMS), DEFAULT_ROOMS);
  },

  saveRooms(rooms: IAQRoomConfig[]): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEYS.ROOMS, JSON.stringify(rooms));
    } catch {
      // Ignored
    }
  },

  getPledges(): CommunityPledge[] {
    if (typeof window === 'undefined') return DEFAULT_PLEDGES;
    return safeParse<CommunityPledge[]>(localStorage.getItem(STORAGE_KEYS.PLEDGES), DEFAULT_PLEDGES);
  },

  savePledges(pledges: CommunityPledge[]): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEYS.PLEDGES, JSON.stringify(pledges));
    } catch {
      // Ignored
    }
  },
};
