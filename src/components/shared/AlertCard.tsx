import { memo } from 'react';
import type { CommunityAlert } from '@/types';
import { getAlertSeverityTheme, type AlertSeverityTheme } from './statusStyles';
import { FOCUS_RING_CLASS } from './uiHelpers';

interface AlertCardProps {
  alert: CommunityAlert;
  onAction: (id: string) => void;
  variant: 'floating' | 'inline';
  registerButtonRef?: (id: string, el: HTMLButtonElement | null) => void;
}

interface AlertVariantProps {
  alert: CommunityAlert;
  theme: AlertSeverityTheme;
  onAction: (id: string) => void;
  registerButtonRef?: (id: string, el: HTMLButtonElement | null) => void;
}

const FloatingAlertCard = memo(function FloatingAlertCard({
  alert,
  theme,
  onAction,
  registerButtonRef,
}: AlertVariantProps) {
  return (
    <div className={`pointer-events-auto p-4 rounded-2xl border shadow-2xl backdrop-blur-md transition-all ${theme.container}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-lg animate-pulse motion-reduce:animate-none" aria-hidden="true">{theme.icon}</span>
          <div>
            <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border ${theme.zoneBadge}`}>
              {alert.zone}
            </span>
            <p className="font-bold text-sm text-white mt-1 leading-snug">{alert.headline}</p>
          </div>
        </div>
        <button
          ref={(el) => registerButtonRef?.(alert.id, el)}
          type="button"
          onClick={() => onAction(alert.id)}
          aria-label={`Dismiss alert for ${alert.zone}`}
          className={`text-slate-300 hover:text-white min-w-8 min-h-8 flex items-center justify-center rounded-lg ${FOCUS_RING_CLASS}`}
        >
          <span aria-hidden="true">✕</span>
        </button>
      </div>
      <p className="text-xs text-slate-200 mt-2 leading-relaxed">{alert.instructions}</p>
    </div>
  );
});

const InlineAlertCard = memo(function InlineAlertCard({
  alert,
  theme,
  onAction,
  registerButtonRef,
}: AlertVariantProps) {
  return (
    <div
      role="region"
      aria-label={`${alert.zone} smog alert`}
      className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${theme.container}`}
    >
      <div className="flex items-start gap-3">
        <span className="text-xl" aria-hidden="true">{theme.icon}</span>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-900 border border-slate-500 text-slate-300">
              {alert.zone}
            </span>
            <h3 className="font-bold text-sm text-white">{alert.headline}</h3>
          </div>
          <p className="text-xs text-slate-300 mt-1">{alert.instructions}</p>
        </div>
      </div>
      <button
        ref={(el) => registerButtonRef?.(alert.id, el)}
        type="button"
        onClick={() => onAction(alert.id)}
        className={`text-xs px-3 py-1.5 min-h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 self-end sm:self-center border border-slate-500 ${FOCUS_RING_CLASS}`}
      >
        Acknowledge
      </button>
    </div>
  );
});

/**
 * Shared alert card rendered in both the floating AlertBanner and inline CommunityHub list.
 */
export const AlertCard = memo(function AlertCard({ alert, onAction, variant, registerButtonRef }: AlertCardProps) {
  const theme = getAlertSeverityTheme(alert.severity);
  return variant === 'floating' ? (
    <FloatingAlertCard alert={alert} theme={theme} onAction={onAction} registerButtonRef={registerButtonRef} />
  ) : (
    <InlineAlertCard alert={alert} theme={theme} onAction={onAction} registerButtonRef={registerButtonRef} />
  );
});
