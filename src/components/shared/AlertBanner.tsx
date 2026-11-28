import { memo, useMemo, useRef, useState, useCallback, type KeyboardEvent } from 'react';
import type { CommunityAlert } from '@/types';
import { AlertCard } from './AlertCard';

interface AlertBannerProps {
  alerts: CommunityAlert[];
  onDismiss: (id: string) => void;
}

function useAlertBannerFocus(visibleAlerts: CommunityAlert[], onDismiss: (id: string) => void) {
  const [liveStatus, setLiveStatus] = useState('');
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const registerButtonRef = useCallback((id: string, el: HTMLButtonElement | null) => {
    btnRefs.current[id] = el;
  }, []);

  const dismissWithFocus = useCallback(
    (id: string) => {
      const idx = visibleAlerts.findIndex((a) => a.id === id);
      const nextTarget = visibleAlerts[idx + 1] ?? visibleAlerts[idx - 1];
      const dismissedZone = visibleAlerts[idx]?.zone ?? 'zone';
      onDismiss(id);
      setLiveStatus(`Dismissed alert for ${dismissedZone}.`);
      requestAnimationFrame(() => {
        if (nextTarget && btnRefs.current[nextTarget.id]) btnRefs.current[nextTarget.id]?.focus();
        else document.getElementById('main-content')?.focus();
      });
    },
    [visibleAlerts, onDismiss]
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      if (e.key === 'Escape' && visibleAlerts.length > 0) {
        e.preventDefault();
        dismissWithFocus(visibleAlerts[0].id);
      }
    },
    [visibleAlerts, dismissWithFocus]
  );

  return { liveStatus, registerButtonRef, dismissWithFocus, handleKeyDown };
}

/**
 * Polite floating air quality alert banner landmark supporting Escape dismissal and focus restoration.
 */
export const AlertBanner = memo(function AlertBanner({ alerts, onDismiss }: AlertBannerProps) {
  const visibleAlerts = useMemo(() => (alerts ? alerts.slice(0, 2) : []), [alerts]);
  const { liveStatus, registerButtonRef, dismissWithFocus, handleKeyDown } = useAlertBannerFocus(visibleAlerts, onDismiss);

  return (
    <aside
      aria-label="Active air quality alerts"
      onKeyDown={handleKeyDown}
      className="fixed bottom-4 end-4 start-4 md:start-auto md:w-96 z-50 flex flex-col gap-2 pointer-events-none"
    >
      <div role="status" aria-live="polite" className="sr-only">{liveStatus}</div>
      {visibleAlerts.map((alert) => (
        <AlertCard key={alert.id} alert={alert} onAction={dismissWithFocus} variant="floating" registerButtonRef={registerButtonRef} />
      ))}
    </aside>
  );
});
