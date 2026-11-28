import { memo, useState, useMemo, useCallback } from 'react';
import { useAppContext } from '@/context/useAppContext';
import { calculateCommunityOffset } from '@/lib/aqiCompute';
import { apiService } from '@/services/apiService';
import { TRANSLATIONS } from '@/lib/constants';
import { AlertCard } from '@/components/shared/AlertCard';
import type { CommunityAlert, Language } from '@/types';
import { PledgeCard } from './PledgeCard';

const CommunityImpactBanner = memo(function CommunityImpactBanner({
  totalCo2Kg,
  totalPm25Grams,
}: {
  totalCo2Kg: number;
  totalPm25Grams: number;
}) {
  return (
    <div className="bg-gradient-to-r from-emerald-950/60 to-slate-900/80 border border-emerald-500/40 rounded-3xl p-6 backdrop-blur-md flex flex-col md:flex-row md:items-center justify-between gap-6">
      <div>
        <span className="text-xs uppercase font-bold tracking-wider text-emerald-400">
          Collective Neighborhood Resilience Impact
        </span>
        <h1 className="text-2xl font-black text-white mt-1">Community Smog Abatement Dashboard</h1>
        <p className="text-xs text-slate-300 mt-1 max-w-xl leading-relaxed">
          When neighbors coordinate emission curbs—eliminating backyard burning, coordinating carpools, and wet-sweeping streets—local PM2.5 levels decrease by up to 28%.
        </p>
      </div>
      <div className="flex gap-4">
        <div className="bg-slate-900/80 border border-emerald-500/40 rounded-2xl p-4 text-center min-w-[140px]">
          <span className="text-[10px] text-slate-400 uppercase font-bold">CO₂ Prevented</span>
          <div className="text-3xl font-black text-emerald-400 mt-1">
            {totalCo2Kg} <span className="text-xs text-slate-400">kg</span>
          </div>
        </div>
        <div className="bg-slate-900/80 border border-sky-500/40 rounded-2xl p-4 text-center min-w-[140px]">
          <span className="text-[10px] text-slate-400 uppercase font-bold">PM2.5 Averted</span>
          <div className="text-3xl font-black text-sky-400 mt-1">
            {totalPm25Grams} <span className="text-xs text-slate-400">g</span>
          </div>
        </div>
      </div>
    </div>
  );
});

interface AdvisorySectionProps {
  alerts: CommunityAlert[];
  aiAdvisory: string | null;
  isGenerating: boolean;
  language: Language;
  onGenerate: () => void;
  onDismissAlert: (id: string) => void;
}

const AdvisoryBroadcastSection = memo(function AdvisoryBroadcastSection(props: AdvisorySectionProps) {
  return (
    <div className="bg-slate-900/60 border border-slate-700/50 rounded-3xl p-6 flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <span aria-hidden="true">📢</span> Multilingual Emergency Smog Advisories
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">Live automated broadcast generation for neighborhood associations and school boards.</p>
        </div>
        <button
          type="button"
          onClick={props.onGenerate}
          disabled={props.isGenerating}
          className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-700 text-white hover:bg-emerald-600 transition-all focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-50"
        >
          {props.isGenerating ? 'Synthesizing Broadcast…' : 'Generate Localized Advisory'}
        </button>
      </div>
      {props.aiAdvisory && (
        <div
          role="region"
          aria-label="Generated community advisory"
          className={`p-4 bg-slate-800/80 border border-slate-700 rounded-2xl text-slate-100 text-sm leading-relaxed ${props.language === 'ar' ? 'font-arabic text-right' : ''}`}
        >
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-400 mb-2">
            <span aria-hidden="true">📡</span>
            <span>Official Air Resilience Broadcast ({props.language.toUpperCase()}):</span>
          </div>
          <p>{props.aiAdvisory}</p>
        </div>
      )}
      <div className="flex flex-col gap-3">
        {props.alerts.map((alert) => (
          <AlertCard key={alert.id} alert={alert} onAction={props.onDismissAlert} variant="inline" />
        ))}
      </div>
    </div>
  );
});

const PledgesSection = memo(function PledgesSection({
  pledges,
  pledgedLabel,
  pledgeNowLabel,
  onToggle,
}: {
  pledges: ReturnType<typeof useAppContext>['pledges'];
  pledgedLabel: string;
  pledgeNowLabel: string;
  onToggle: (id: string) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <span aria-hidden="true">🤝</span> Neighborhood Emission Reduction Pledges
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">Join collective community pacts to eliminate localized winter pollution hotspots.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {pledges.map((pledge) => (
          <PledgeCard key={pledge.id} pledge={pledge} onToggle={onToggle} pledgedLabel={pledgedLabel} pledgeNowLabel={pledgeNowLabel} />
        ))}
      </div>
    </div>
  );
});

/**
 * Neighborhood collective pledges, live emission offsets, and multilingual emergency advisories.
 */
export const CommunityHub = memo(function CommunityHub() {
  const { pledges, togglePledge, alerts, dismissAlert, selectedZone, language } = useAppContext();
  const [aiAdvisory, setAiAdvisory] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const t = Object.prototype.hasOwnProperty.call(TRANSLATIONS, language) ? TRANSLATIONS[language] : TRANSLATIONS.en;

  const collectiveMetrics = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of pledges) counts[p.category] = p.currentParticipants;
    return calculateCommunityOffset(counts);
  }, [pledges]);

  const handleGenerateAdvisory = useCallback(async () => {
    setIsGenerating(true);
    try {
      setAiAdvisory(await apiService.generateEmergencyAdvisory(selectedZone, language));
    } catch {
      setAiAdvisory(`URGENT NOTICE for ${selectedZone.zoneName}: AQI is ${selectedZone.aqi}. Please activate indoor filtration, seal doors, and assist vulnerable neighbors.`);
    } finally {
      setIsGenerating(false);
    }
  }, [selectedZone, language]);

  return (
    <section aria-label="Community Action and Collective Impact Hub" className="flex flex-col gap-6 fade-in">
      <CommunityImpactBanner totalCo2Kg={collectiveMetrics.totalCo2Kg} totalPm25Grams={collectiveMetrics.totalPm25Grams} />
      <AdvisoryBroadcastSection
        alerts={alerts}
        aiAdvisory={aiAdvisory}
        isGenerating={isGenerating}
        language={language}
        onGenerate={handleGenerateAdvisory}
        onDismissAlert={dismissAlert}
      />
      <PledgesSection
        pledges={pledges}
        pledgedLabel={t.pledged || 'Pledged Active'}
        pledgeNowLabel={t.pledgeNow || 'Take the Pledge'}
        onToggle={togglePledge}
      />
    </section>
  );
});
