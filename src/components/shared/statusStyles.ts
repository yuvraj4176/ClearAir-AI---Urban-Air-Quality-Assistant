import type { CommunityAlert } from '@/types';

export type StatusTone = 'good' | 'warn' | 'danger' | 'neutral';

export const STATUS_PILL_CLASSES: Record<StatusTone, string> = {
  good: 'bg-emerald-950 text-emerald-400 border-emerald-500/50',
  warn: 'bg-amber-950 text-amber-400 border-amber-500/50',
  danger: 'bg-red-950 text-red-400 border-red-500/50',
  neutral: 'bg-slate-800 text-slate-300 border-slate-700',
};

/**
 * Returns the standardized Tailwind badge classes for a given semantic status tone.
 */
export function getStatusPillClass(tone: StatusTone): string {
  return STATUS_PILL_CLASSES[tone];
}

export interface AlertSeverityTheme {
  container: string;
  icon: string;
  zoneBadge: string;
}

/**
 * Returns styling tokens for emergency vs. warning community alerts.
 */
export function getAlertSeverityTheme(severity: CommunityAlert['severity']): AlertSeverityTheme {
  if (severity === 'emergency') {
    return {
      container: 'bg-red-950/90 border-red-500/80 text-red-100 shadow-red-950/50',
      icon: '🚨',
      zoneBadge: 'bg-red-900/60 border-red-500/50',
    };
  }
  return {
    container: 'bg-amber-950/90 border-amber-500/80 text-amber-100 shadow-amber-950/50',
    icon: '⚠️',
    zoneBadge: 'bg-amber-900/60 border-amber-500/50',
  };
}
