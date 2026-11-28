import {
  useState,
  useCallback,
  useMemo,
  type ReactNode,
} from 'react';
import {
  TabId,
  Language,
  AccessibilityMode,
  type UrbanZone,
  type PersonaProfile,
  type DailyRoutinePlan,
  type IAQRoomConfig,
  type CommunityPledge,
  type CommunityAlert,
} from '@/types';
import {
  DEFAULT_ZONES,
  DEFAULT_PERSONAS,
  DEFAULT_ALERTS,
} from '@/lib/constants';
import { storageService } from '@/services/storageService';
import type { AppContextValue } from './types';
import { AppContext } from './useAppContext';

function applyDocumentLanguage(lang: Language): void {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('dir', lang === Language.Arabic ? 'rtl' : 'ltr');
    document.documentElement.setAttribute('lang', lang);
    document.documentElement.classList.toggle('font-arabic', lang === Language.Arabic);
  }
}

function resolveInitialA11yMode(): AccessibilityMode {
  try {
    if (typeof window !== 'undefined' && window.localStorage.getItem('cleanair_accessibility_mode_v1') === null) {
      if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return AccessibilityMode.ReducedMotion;
      }
    }
  } catch {
    // Storage access blocked in sandboxed environments
  }
  return storageService.getAccessibilityMode();
}

function usePreferencesState() {
  const [activeTab, setActiveTabState] = useState<TabId>(TabId.Dashboard);
  const [activePersona, setActivePersonaState] = useState<PersonaProfile>(() => storageService.getActivePersona());
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = storageService.getLanguage();
    applyDocumentLanguage(saved);
    return saved;
  });
  const [accessibilityMode, setAccessibilityModeState] = useState<AccessibilityMode>(resolveInitialA11yMode);
  const [routinePlan, setRoutinePlanState] = useState<DailyRoutinePlan | null>(() => storageService.getRoutinePlan());

  const setActiveTab = useCallback((tab: TabId) => setActiveTabState(tab), []);
  const setActivePersona = useCallback((persona: PersonaProfile) => {
    setActivePersonaState(persona);
    storageService.saveActivePersona(persona);
  }, []);
  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    storageService.saveLanguage(lang);
    applyDocumentLanguage(lang);
  }, []);
  const setAccessibilityMode = useCallback((mode: AccessibilityMode) => {
    setAccessibilityModeState(mode);
    storageService.saveAccessibilityMode(mode);
  }, []);
  const setRoutinePlan = useCallback((plan: DailyRoutinePlan | null) => {
    setRoutinePlanState(plan);
    if (plan) storageService.saveRoutinePlan(plan);
  }, []);

  return {
    activeTab, setActiveTab,
    activePersona, setActivePersona,
    language, setLanguage,
    accessibilityMode, setAccessibilityMode,
    routinePlan, setRoutinePlan,
  };
}

function useZoneState() {
  const [zones, setZones] = useState<UrbanZone[]>(() => storageService.getZones());
  const [selectedZoneId, setSelectedZoneIdState] = useState<string>(() => storageService.getSelectedZoneId());

  const selectedZone = useMemo(
    () => zones.find((z) => z.zoneId === selectedZoneId) || zones[0] || DEFAULT_ZONES[0],
    [zones, selectedZoneId]
  );
  const setSelectedZoneId = useCallback((id: string) => {
    setSelectedZoneIdState(id);
    storageService.saveSelectedZoneId(id);
  }, []);
  const updateZone = useCallback((zoneId: string, updates: Partial<UrbanZone>) => {
    setZones((prev) => {
      const next = prev.map((z) => (z.zoneId === zoneId ? { ...z, ...updates, lastUpdated: Date.now() } : z));
      storageService.saveZones(next);
      return next;
    });
  }, []);

  return { zones, selectedZoneId, selectedZone, setSelectedZoneId, updateZone };
}

function useEnvironmentState() {
  const zoneState = useZoneState();
  const [rooms, setRooms] = useState<IAQRoomConfig[]>(() => storageService.getRooms());
  const [pledges, setPledges] = useState<CommunityPledge[]>(() => storageService.getPledges());
  const [alerts, setAlerts] = useState<CommunityAlert[]>(DEFAULT_ALERTS);

  const updateRoom = useCallback((roomId: string, updates: Partial<IAQRoomConfig>) => {
    setRooms((prev) => {
      const next = prev.map((r) => (r.roomId === roomId ? { ...r, ...updates } : r));
      storageService.saveRooms(next);
      return next;
    });
  }, []);
  const togglePledge = useCallback((pledgeId: string) => {
    setPledges((prev) => {
      const next = prev.map((p) => {
        if (p.id !== pledgeId) return p;
        const userPledged = !p.userPledged;
        return {
          ...p,
          userPledged,
          currentParticipants: userPledged ? p.currentParticipants + 1 : Math.max(0, p.currentParticipants - 1),
        };
      });
      storageService.savePledges(next);
      return next;
    });
  }, []);
  const dismissAlert = useCallback((id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  return { ...zoneState, rooms, updateRoom, pledges, togglePledge, alerts, dismissAlert };
}

/**
 * Provides global CleanAir AI state (zones, persona, language, accessibility, IAQ, pledges, alerts).
 */
export function AppContextProvider({ children }: { children: ReactNode }) {
  const prefs = usePreferencesState();
  const env = useEnvironmentState();

  const value = useMemo<AppContextValue>(
    () => ({ ...prefs, ...env, personas: DEFAULT_PERSONAS }),
    [prefs, env]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
