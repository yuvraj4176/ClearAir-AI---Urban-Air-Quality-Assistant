import { memo, useState, useCallback } from 'react';
import { useAppContext } from '@/context/useAppContext';
import { apiService } from '@/services/apiService';
import { getStatusPillClass } from '@/components/shared/statusStyles';
import { FOCUS_RING_CLASS } from '@/components/shared/uiHelpers';
import { Language, type DailyRoutinePlan, type PersonaProfile } from '@/types';
import { RoutineTimeline } from './RoutineTimeline';

const PersonaSelector = memo(function PersonaSelector({
  personas, activePersonaId, onSelect,
}: {
  personas: PersonaProfile[]; activePersonaId: string; onSelect: (persona: PersonaProfile) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-xs font-semibold text-slate-300">Target Family & Commuter Persona:</legend>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {personas.map((p) => {
          const isSelected = p.id === activePersonaId;
          const cardStyle = isSelected
            ? 'bg-slate-800/90 border-emerald-500 shadow-md shadow-emerald-950/40 ring-1 ring-emerald-500/50'
            : 'bg-slate-800/30 border-slate-500 hover:border-slate-400 text-slate-400';
          const badgeStyle = getStatusPillClass(p.sensitivityLevel === 'high' ? 'danger' : 'warn');
          return (
            <button key={p.id} type="button" aria-pressed={isSelected} onClick={() => onSelect(p)} className={`p-3.5 rounded-2xl border text-start transition-all ${FOCUS_RING_CLASS} ${cardStyle}`}>
              <div className="flex items-center justify-between">
                <span className={`font-bold text-sm ${isSelected ? 'text-white' : 'text-slate-300'}`}>{p.name}</span>
                <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${badgeStyle}`}>{p.sensitivityLevel} Risk</span>
              </div>
              <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">{p.description}</p>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
});

const RoutineKpiGrid = memo(function RoutineKpiGrid({ plan }: { plan: DailyRoutinePlan }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="bg-emerald-950/40 border border-emerald-500/60 rounded-2xl p-5 flex flex-col justify-between">
        <div>
          <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-400">Optimal Outdoor Activity Window</span>
          <div className="text-2xl font-black text-white mt-1"><bdi dir="ltr">{plan.optimalOutdoorWindow.startHour}:00 – {plan.optimalOutdoorWindow.endHour}:00</bdi></div>
        </div>
        <p className="text-xs text-emerald-200 mt-2 leading-relaxed">{plan.optimalOutdoorWindow.rationale}</p>
      </div>
      <div className="bg-slate-900/60 border border-slate-500 rounded-2xl p-5 flex flex-col justify-between">
        <div>
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Predicted PM2.5 Inhaled Dose</span>
          <div className="text-2xl font-black text-sky-400 mt-1"><bdi dir="ltr">{plan.totalExposureScore} µg·h</bdi></div>
        </div>
        <p className="text-xs text-slate-300 mt-2 leading-relaxed">Avoiding morning inversion peaks reduces pulmonary particulate intake by ~42%.</p>
      </div>
      <div className="bg-slate-900/60 border border-slate-500 rounded-2xl p-5 flex flex-col justify-between">
        <div>
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Estimated Carbon Abatement</span>
          <div className="text-2xl font-black text-emerald-400 mt-1"><bdi dir="ltr">{plan.carbonOffsetKg} kg CO₂</bdi></div>
        </div>
        <p className="text-xs text-slate-300 mt-2 leading-relaxed">Achieved by consolidating errands and shifting peak motorized transit trips.</p>
      </div>
    </div>
  );
});

const RoutineResults = memo(function RoutineResults({ plan, zoneName }: { plan: DailyRoutinePlan; zoneName: string }) {
  return (
    <div className="flex flex-col gap-6 fade-in">
      <RoutineKpiGrid plan={plan} />
      <RoutineTimeline routinePlan={plan} zoneName={zoneName} />
      <div className="bg-slate-900/60 border border-slate-500 rounded-3xl p-6">
        <h2 className="text-base font-bold text-white flex items-center gap-2 mb-3"><span aria-hidden="true">💡</span> Expert Smog Defense Directives</h2>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-300">
          {plan.generalAdvice.map((advice, i) => (
            <li key={i} className="flex items-start gap-2 bg-slate-800/40 p-3 rounded-xl border border-slate-600">
              <span className="text-emerald-400 font-bold" aria-hidden="true">✔</span><span>{advice}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
});

const RoutineHeaderBar = memo(function RoutineHeaderBar({ isLoading, onGenerate }: { isLoading: boolean; onGenerate: () => void }) {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div>
        <h1 className="text-xl font-black text-white flex items-center gap-2">
          <span aria-hidden="true">🤖</span> GenAI Daily Routine & Smog Exposure Optimizer
        </h1>
        <p className="text-xs text-slate-400 mt-1">Select your family or lifestyle vulnerability profile to generate hour-by-hour exposure mitigation routines.</p>
      </div>
      <button
        type="button" onClick={onGenerate} aria-disabled={isLoading}
        className={`px-6 py-3 rounded-2xl font-bold text-sm bg-gradient-to-r from-emerald-700 to-teal-700 text-white hover:from-emerald-800 hover:to-teal-800 transition-all shadow-lg shadow-emerald-950/50 aria-disabled:from-emerald-900 aria-disabled:to-teal-900 aria-disabled:text-slate-100 aria-disabled:cursor-wait flex items-center justify-center gap-2 ${FOCUS_RING_CLASS}`}
      >
        <span aria-hidden="true">{isLoading ? '' : '✨'}</span>
        <span>{isLoading ? 'Optimizing with Gemini AI…' : 'Generate Smart Schedule'}</span>
      </button>
    </div>
  );
});

/**
 * GenAI-powered daily schedule and smog exposure optimizer with persona selection.
 */
export const DailyRoutineOptimizer = memo(function DailyRoutineOptimizer() {
  const { personas, activePersona, setActivePersona, selectedZone, language, routinePlan, setRoutinePlan } = useAppContext();
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const handleGenerate = useCallback(async () => {
    if (isLoading) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      setRoutinePlan(await apiService.generateDailyRoutine({ persona: activePersona, zone: selectedZone, language }));
    } catch {
      setErrorMessage('Unable to generate AI schedule right now. Please retry in a moment.');
    } finally {
      setIsLoading(false);
    }
  }, [isLoading, activePersona, selectedZone, language, setRoutinePlan]);

  return (
    <section aria-label="GenAI Daily Routine and Exposure Optimizer" aria-busy={isLoading} lang={language !== Language.English ? 'en' : undefined} className="flex flex-col gap-6 fade-in">
      <div className="bg-slate-900/70 border border-slate-500 rounded-3xl p-6 backdrop-blur-md flex flex-col gap-5">
        <RoutineHeaderBar isLoading={isLoading} onGenerate={handleGenerate} />
        <PersonaSelector personas={personas} activePersonaId={activePersona.id} onSelect={setActivePersona} />
        <div role="status" aria-live="polite" className="sr-only">
          {isLoading ? 'Generating personalized air quality daily schedule with Gemini AI…' : routinePlan ? 'Schedule ready.' : ''}
        </div>
        {errorMessage && (
          <div role="alert" className="p-3 bg-amber-950/40 border border-amber-400 rounded-xl text-amber-200 text-xs flex items-center gap-2">
            <span aria-hidden="true">⚠️</span><span>{errorMessage}</span>
          </div>
        )}
      </div>
      {routinePlan && <RoutineResults plan={routinePlan} zoneName={selectedZone.zoneName} />}
    </section>
  );
});
