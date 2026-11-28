import { memo } from 'react';
import type { DailyRoutinePlan, RoutineHour } from '@/types';

interface RoutineTimelineProps {
  routinePlan: DailyRoutinePlan;
  zoneName: string;
}

const RECOMMENDATION_STYLES: Record<string, { row: string; badge: string }> = {
  'indoor-only': {
    row: 'bg-red-950/20 border-red-400/60',
    badge: 'bg-red-900 text-red-200 border border-red-400/60',
  },
  'safe-outdoor': {
    row: 'bg-emerald-950/20 border-emerald-400/60',
    badge: 'bg-emerald-900 text-emerald-200 border border-emerald-400/60',
  },
  'moderate-caution': {
    row: 'bg-slate-800/40 border-slate-500',
    badge: 'bg-amber-900 text-amber-200 border border-amber-400/60',
  },
};

const TimelineSlotRow = memo(function TimelineSlotRow({ slot }: { slot: RoutineHour }) {
  const style = RECOMMENDATION_STYLES[slot.recommendation] ?? RECOMMENDATION_STYLES['moderate-caution'];
  const riskColor = slot.inversionLikelihood === 'high' ? 'text-red-400' : 'text-emerald-400';

  return (
    <div className={`p-4 rounded-2xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${style.row}`}>
      <div className="flex items-center gap-4 min-w-[130px]">
        <span className="text-base font-black text-white font-mono"><bdi dir="ltr">{slot.timeLabel}</bdi></span>
        <span className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-full ${style.badge}`}>
          {(slot.recommendation || 'moderate-caution').replace('-', ' ')}
        </span>
      </div>
      <div className="flex-1">
        <h3 className="font-bold text-white text-sm">{slot.activity}</h3>
        <p className="text-xs text-slate-300 mt-0.5">{slot.healthImpactNotes}</p>
      </div>
      <div className="flex items-center gap-4 text-xs min-w-[170px] justify-end">
        <div className="text-end">
          <div className="text-slate-400 text-[10px]">Predicted AQI</div>
          <div className="font-bold text-white"><bdi dir="ltr">{slot.predictedAQI}</bdi></div>
        </div>
        <div className="text-end">
          <div className="text-slate-400 text-[10px]">Inversion Risk</div>
          <div className={`font-bold capitalize ${riskColor}`}>{slot.inversionLikelihood}</div>
        </div>
      </div>
    </div>
  );
});

/**
 * Hour-by-hour routine exposure timeline for a generated daily plan.
 */
export const RoutineTimeline = memo(function RoutineTimeline({ routinePlan, zoneName }: RoutineTimelineProps) {
  return (
    <div className="bg-slate-900/60 border border-slate-500 rounded-3xl p-6 flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <span aria-hidden="true">📅</span> Hour-by-Hour Exposure & Routine Timeline
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Tailored for {routinePlan.persona} in {zoneName}
        </p>
      </div>
      <div className="flex flex-col gap-3">
        {routinePlan.hourlySchedule.map((slot) => (
          <TimelineSlotRow key={slot.hour} slot={slot} />
        ))}
      </div>
    </div>
  );
});
