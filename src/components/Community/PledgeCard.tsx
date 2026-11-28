import { memo } from 'react';
import type { CommunityPledge } from '@/types';
import { getStatusPillClass } from '@/components/shared/statusStyles';
import { FOCUS_RING_CLASS } from '@/components/shared/uiHelpers';

interface PledgeCardProps {
  pledge: CommunityPledge;
  onToggle: (id: string) => void;
  pledgedLabel: string;
  pledgeNowLabel: string;
  fallbackLang?: string;
}

const PledgeProgressBar = memo(function PledgeProgressBar({ pledge, progress, fallbackLang }: { pledge: CommunityPledge; progress: number; fallbackLang?: string }) {
  return (
    <>
      <div lang={fallbackLang} className="flex justify-between text-xs text-slate-400">
        <span>
          Participation: <strong className="text-white"><bdi dir="ltr">{pledge.currentParticipants}</bdi></strong> / <bdi dir="ltr">{pledge.targetParticipants}</bdi> households
        </span>
        <span className="font-bold text-emerald-400"><bdi dir="ltr">{progress}%</bdi></span>
      </div>
      <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
          style={{ width: `${progress}%` }}
          role="progressbar"
          aria-valuenow={pledge.currentParticipants}
          aria-valuemin={0}
          aria-valuemax={pledge.targetParticipants}
          aria-label={`${pledge.title} progress`}
        />
      </div>
    </>
  );
});

const PledgeProgressFooter = memo(function PledgeProgressFooter({
  pledge, progress, pledgeNowLabel, fallbackLang, onToggle,
}: {
  pledge: CommunityPledge; progress: number; pledgeNowLabel: string; fallbackLang?: string; onToggle: (id: string) => void;
}) {
  const btnStyle = pledge.userPledged
    ? 'bg-slate-800 text-slate-200 hover:bg-slate-700 border border-slate-500'
    : 'bg-emerald-700 text-white hover:bg-emerald-800 shadow-md shadow-emerald-950/40';

  return (
    <div className="flex flex-col gap-2">
      <PledgeProgressBar pledge={pledge} progress={progress} fallbackLang={fallbackLang} />
      <div className="flex items-center justify-between pt-3 border-t border-slate-600 mt-1">
        <span lang={fallbackLang} className="text-xs text-slate-400">
          Est. Relief: <strong className="text-slate-200"><bdi dir="ltr">~{pledge.estimatedEmissionReductionKg} kg CO₂ / wk</bdi></strong>
        </span>
        <button
          type="button"
          lang={pledge.userPledged ? fallbackLang : undefined}
          onClick={() => onToggle(pledge.id)}
          aria-pressed={pledge.userPledged}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${FOCUS_RING_CLASS} ${btnStyle}`}
        >
          {pledge.userPledged ? 'Cancel Pledge' : pledgeNowLabel}
        </button>
      </div>
    </div>
  );
});

/**
 * Displays a community emission-reduction pledge card with participation progress and toggle control.
 */
export const PledgeCard = memo(function PledgeCard({
  pledge, onToggle, pledgedLabel, pledgeNowLabel, fallbackLang,
}: PledgeCardProps) {
  const progress = Math.min(100, Math.round((pledge.currentParticipants / pledge.targetParticipants) * 100));
  const cardStyle = pledge.userPledged
    ? 'bg-slate-900/80 border-emerald-500 shadow-lg shadow-emerald-950/30 ring-1 ring-emerald-500/40'
    : 'bg-slate-900/60 border-slate-500';
  const badgeClass = getStatusPillClass('good');

  return (
    <div className={`p-5 rounded-3xl border flex flex-col justify-between gap-4 transition-all ${cardStyle}`}>
      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 lang={fallbackLang} className="font-bold text-white text-base leading-snug">{pledge.title}</h3>
          {pledge.userPledged && (
            <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${badgeClass}`}>{pledgedLabel}</span>
          )}
        </div>
        <p lang={fallbackLang} className="text-xs text-slate-300 mt-2 leading-relaxed">{pledge.impactDescription}</p>
      </div>
      <PledgeProgressFooter pledge={pledge} progress={progress} pledgeNowLabel={pledgeNowLabel} fallbackLang={fallbackLang} onToggle={onToggle} />
    </div>
  );
});
