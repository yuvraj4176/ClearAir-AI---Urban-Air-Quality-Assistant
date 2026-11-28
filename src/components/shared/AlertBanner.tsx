import { memo } from 'react';
import type { CommunityAlert } from '@/types';
import { AlertCard } from './AlertCard';

interface AlertBannerProps {
  alerts: CommunityAlert[];
  onDismiss: (id: string) => void;
}

/**
 * Assertive floating emergency smog notification banner (`role="alert"`).
 */
export const AlertBanner = memo(function AlertBanner({ alerts, onDismiss }: AlertBannerProps) {
  if (!alerts || alerts.length === 0) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      aria-atomic="false"
      className="fixed bottom-4 right-4 left-4 md:left-auto md:w-96 z-50 flex flex-col gap-2 pointer-events-none"
    >
      {alerts.slice(0, 2).map((alert) => (
        <AlertCard key={alert.id} alert={alert} onAction={onDismiss} variant="floating" />
      ))}
    </div>
  );
});
