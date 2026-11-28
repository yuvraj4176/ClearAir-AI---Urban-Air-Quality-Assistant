import { memo, useState, useMemo, useCallback, useRef } from 'react';
import { useAppContext } from '@/context/useAppContext';
import { calculateCommunityOffset } from '@/lib/aqiCompute';
import { apiService } from '@/services/apiService';
import { TRANSLATIONS } from '@/lib/constants';
import { AlertCard } from '@/components/shared/AlertCard';
import { FOCUS_RING_CLASS } from '@/components/shared/uiHelpers';
import { Language, type CommunityAlert } from '@/types';
import { PledgeCard } from './PledgeCard';

const CommunityImpactBanner = memo(function CommunityImpactBanner({
  totalCo2Kg, totalPm25Grams, fallbackLang,
}: {
  totalCo2Kg: number; totalPm25Grams: number; fallbackLang?: string;
}) {
  return (
    <div lang={fallbackLang} className="bg-gradient-to-r from-emerald-950/60 to-slate-900/80 border border-emerald-400/60 rounded-3xl p-6 backdrop-blur-md flex flex-col md:flex-row md:items-center justify-between gap-6">
      <div>
        <span className="text-xs uppercase font-bold tracking-wider text-emerald-400">Collective Neighborhood Resilience Impact</span>
        <h1 className="text-2xl font-black text-white mt-1">Community Smog Abatement Dashboard</h1>
        <p className="text-xs text-slate-300 mt-1 max-w-xl leading-relaxed">
          When neighbors coordinate emission curbs—eliminating backyard burning, coordinating carpools, and wet-sweeping streets—local PM2.5 levels decrease by up to 28%.
        </p>
      </div>
      <div className="flex gap-4">
        <div className="bg-slate-900/80 border border-emerald-400/60 rounded-2xl p-4 text-center min-w-[140px]">
          <span className="text-[10px] text-slate-400 uppercase font-bold">CO₂ Prevented</span>
          <div className="text-3xl font-black text-emerald-400 mt-1"><bdi dir="ltr">{totalCo2Kg}</bdi> <span className="text-xs text-slate-400">kg</span></div>
        </div>
        <div className="bg-slate-900/80 border border-sky-400/60 rounded-2xl p-4 text-center min-w-[140px]">
          <span className="text-[10px] text-slate-400 uppercase font-bold">PM2.5 Averted</span>
          <div className="text-3xl font-black text-sky-400 mt-1"><bdi dir="ltr">{totalPm25Grams}</bdi> <span className="text-xs text-slate-400">g</span></div>
        </div>
      </div>
    </div>
  );
});

const AdvisoryOutputCard = memo(function AdvisoryOutputCard({
  aiAdvisory, isFallbackAdvisory, language, fallbackLang,
}: {
  aiAdvisory: string | null; isFallbackAdvisory: boolean; language: Language; fallbackLang?: string;
}) {
  return (
    <div role="status" aria-live="polite">
      {aiAdvisory && (
        <div
          role="region"
          aria-label="Generated community advisory"
          lang={isFallbackAdvisory && language !== Language.English ? 'en' : language}
          className={`p-4 bg-slate-800/80 border border-slate-500 rounded-2xl text-slate-100 text-sm leading-relaxed ${language === Language.Arabic && !isFallbackAdvisory ? 'font-arabic text-end' : ''}`}
        >
          <div lang={fallbackLang} className="flex items-center gap-2 text-xs font-bold text-emerald-400 mb-2">
            <span aria-hidden="true">📡</span>
            <span>Official Air Resilience Broadcast (<bdi dir="ltr">{language.toUpperCase()}</bdi>):</span>
          </div>
          <p>{aiAdvisory}</p>
        </div>
      )}
    </div>
  );
});

const AdvisoryBroadcastSection = memo(function AdvisoryBroadcastSection(props: {
  alerts: CommunityAlert[]; aiAdvisory: string | null; isFallbackAdvisory: boolean;
  isGenerating: boolean; language: Language; onGenerate: () => void; onDismissAlert: (id: string) => void;
}) {
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const ackBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const fallbackLang = props.language !== Language.English ? 'en' : undefined;
  const registerAckBtn = useCallback((id: string, el: HTMLButtonElement | null) => { ackBtnRefs.current[id] = el; }, []);
  const handleAcknowledge = useCallback((id: string) => {
    const idx = props.alerts.findIndex((a) => a.id === id);
    const nextTarget = props.alerts[idx + 1] ?? props.alerts[idx - 1];
    props.onDismissAlert(id);
    requestAnimationFrame(() => {
      if (nextTarget && ackBtnRefs.current[nextTarget.id]) ackBtnRefs.current[nextTarget.id]?.focus();
      else headingRef.current?.focus();
    });
  }, [props]);

  return (
    <div lang={fallbackLang} className="bg-slate-900/60 border border-slate-500 rounded-3xl p-6 flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 ref={headingRef} tabIndex={-1} className={`text-lg font-bold text-white flex items-center gap-2 ${FOCUS_RING_CLASS}`}>
            <span aria-hidden="true">📢</span> Multilingual Emergency Smog Advisories
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">Live automated broadcast generation for neighborhood associations and school boards.</p>
        </div>
        <button
          type="button" onClick={props.onGenerate} aria-disabled={props.isGenerating}
          className={`px-4 py-2 rounded-xl text-xs font-bold bg-emerald-700 text-white hover:bg-emerald-800 transition-all aria-disabled:bg-emerald-900 aria-disabled:text-slate-100 aria-disabled:cursor-wait ${FOCUS_RING_CLASS}`}
        >
          {props.isGenerating ? 'Synthesizing Broadcast…' : 'Generate Localized Advisory'}
        </button>
      </div>
      <AdvisoryOutputCard aiAdvisory={props.aiAdvisory} isFallbackAdvisory={props.isFallbackAdvisory} language={props.language} fallbackLang={fallbackLang} />
      <div className="flex flex-col gap-3">
        {props.alerts.map((alert) => <AlertCard key={alert.id} alert={alert} onAction={handleAcknowledge} variant="inline" registerButtonRef={registerAckBtn} />)}
      </div>
    </div>
  );
});

const PledgesSection = memo(function PledgesSection({
  pledges, pledgedLabel, pledgeNowLabel, fallbackLang, onToggle,
}: {
  pledges: ReturnType<typeof useAppContext>['pledges']; pledgedLabel: string; pledgeNowLabel: string; fallbackLang?: string; onToggle: (id: string) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div lang={fallbackLang}>
        <h2 className="text-lg font-bold text-white flex items-center gap-2"><span aria-hidden="true">🤝</span> Neighborhood Emission Reduction Pledges</h2>
        <p className="text-xs text-slate-400 mt-0.5">Join collective community pacts to eliminate localized winter pollution hotspots.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {pledges.map((pledge) => <PledgeCard key={pledge.id} pledge={pledge} onToggle={onToggle} pledgedLabel={pledgedLabel} pledgeNowLabel={pledgeNowLabel} fallbackLang={fallbackLang} />)}
      </div>
    </div>
  );
});

function useCommunityActions() {
  const { pledges, togglePledge, alerts, dismissAlert, selectedZone, language } = useAppContext();
  const [aiAdvisory, setAiAdvisory] = useState<string | null>(null);
  const [isFallbackAdvisory, setIsFallbackAdvisory] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [liveStatus, setLiveStatus] = useState('');

  const collectiveMetrics = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of pledges) counts[p.category] = p.currentParticipants;
    return calculateCommunityOffset(counts);
  }, [pledges]);

  const handleGenerateAdvisory = useCallback(async () => {
    if (isGenerating) return;
    setIsGenerating(true);
    try {
      setAiAdvisory(await apiService.generateEmergencyAdvisory(selectedZone, language));
      setIsFallbackAdvisory(false);
    } catch {
      setAiAdvisory(`URGENT NOTICE for ${selectedZone.zoneName}: AQI is ${selectedZone.aqi}. Please activate indoor filtration, seal doors, and assist vulnerable neighbors.`);
      setIsFallbackAdvisory(true);
    } finally {
      setIsGenerating(false);
    }
  }, [isGenerating, selectedZone, language]);

  const handleTogglePledge = useCallback((pledgeId: string) => {
    const target = pledges.find((p) => p.id === pledgeId);
    togglePledge(pledgeId);
    if (target) setLiveStatus(`${target.title}: ${target.userPledged ? 'pledge cancelled' : 'pledge joined'}.`);
  }, [pledges, togglePledge]);

  return { alerts, dismissAlert, pledges, language, aiAdvisory, isFallbackAdvisory, isGenerating, liveStatus, collectiveMetrics, handleGenerateAdvisory, handleTogglePledge };
}

/**
 * Neighborhood collective pledges, live emission offsets, and multilingual emergency advisories.
 */
export const CommunityHub = memo(function CommunityHub() {
  const {
    alerts, dismissAlert, pledges, language, aiAdvisory, isFallbackAdvisory,
    isGenerating, liveStatus, collectiveMetrics, handleGenerateAdvisory, handleTogglePledge,
  } = useCommunityActions();
  const t = Object.prototype.hasOwnProperty.call(TRANSLATIONS, language) ? TRANSLATIONS[language] : TRANSLATIONS.en;
  const fallbackLang = language !== Language.English ? 'en' : undefined;

  return (
    <section aria-label="Community Action and Collective Impact Hub" className="flex flex-col gap-6 fade-in">
      <div role="status" aria-live="polite" className="sr-only">{liveStatus}</div>
      <CommunityImpactBanner totalCo2Kg={collectiveMetrics.totalCo2Kg} totalPm25Grams={collectiveMetrics.totalPm25Grams} fallbackLang={fallbackLang} />
      <AdvisoryBroadcastSection
        alerts={alerts} aiAdvisory={aiAdvisory} isFallbackAdvisory={isFallbackAdvisory}
        isGenerating={isGenerating} language={language} onGenerate={handleGenerateAdvisory} onDismissAlert={dismissAlert}
      />
      <PledgesSection pledges={pledges} pledgedLabel={t.pledged || 'Pledged Active'} pledgeNowLabel={t.pledgeNow || 'Take the Pledge'} fallbackLang={fallbackLang} onToggle={handleTogglePledge} />
    </section>
  );
});
