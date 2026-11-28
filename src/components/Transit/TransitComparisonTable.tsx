import { memo } from 'react';
import type { TransitRouteComparison } from '@/types';
import { getStatusPillClass, type StatusTone } from '@/components/shared/statusStyles';

interface TransitComparisonTableProps {
  modalComparisons: TransitRouteComparison[];
}

const HEALTH_RISK_TONE: Record<string, StatusTone> = {
  severe: 'danger',
  moderate: 'warn',
  low: 'neutral',
  minimal: 'good',
};

function getDoseColorClass(doseUg: number): string {
  if (doseUg > 40) return 'text-red-400';
  if (doseUg > 20) return 'text-amber-400';
  return 'text-emerald-400';
}

const ComparisonRow = memo(function ComparisonRow({ item }: { item: TransitRouteComparison }) {
  const badgeClass = getStatusPillClass(HEALTH_RISK_TONE[item.healthRiskRating] ?? 'good');

  return (
    <tr className={`hover:bg-slate-800/30 transition-colors ${item.isRecommended ? 'bg-emerald-950/20 font-semibold' : ''}`}>
      <td className="py-3.5 px-3 flex items-center gap-2">
        {item.isRecommended && (
          <>
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse motion-reduce:animate-none" title="Recommended Option" aria-hidden="true" />
            <span className="sr-only">(Recommended)</span>
          </>
        )}
        <span className="text-white">{item.modeLabel}</span>
      </td>
      <td className="py-3.5 px-3 whitespace-nowrap"><bdi dir="ltr">{item.durationMinutes} mins</bdi></td>
      <td className="py-3.5 px-3 font-mono font-bold">
        <span className={getDoseColorClass(item.pm25ExposureDoseUg)}><bdi dir="ltr">{item.pm25ExposureDoseUg} µg</bdi></span>
      </td>
      <td className="py-3.5 px-3 whitespace-nowrap"><bdi dir="ltr">{item.co2EmissionsKg} kg</bdi></td>
      <td className="py-3.5 px-3">
        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${badgeClass}`}>
          {item.healthRiskRating}
        </span>
      </td>
      <td className="py-3.5 px-3 text-slate-300 max-w-xs">{item.advisory}</td>
    </tr>
  );
});

/**
 * Multi-modal transit comparison table displaying duration, PM2.5 dose, CO2 footprint, and health risk.
 */
export const TransitComparisonTable = memo(function TransitComparisonTable({
  modalComparisons,
}: TransitComparisonTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-start text-xs text-slate-200 border-collapse">
        <caption className="sr-only">
          Comparison of transit modes by duration, PM2.5 exposure dose, carbon emissions, and health risk
        </caption>
        <thead>
          <tr className="border-b border-slate-500 text-slate-400 uppercase text-[10px] tracking-wider">
            <th scope="col" className="py-3 px-3">Transit Mode</th>
            <th scope="col" className="py-3 px-3">Duration</th>
            <th scope="col" className="py-3 px-3">PM2.5 Inhaled Dose</th>
            <th scope="col" className="py-3 px-3">CO₂ Footprint</th>
            <th scope="col" className="py-3 px-3">Health Risk</th>
            <th scope="col" className="py-3 px-3">Clinical Advisory</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-700/60">
          {modalComparisons.map((item) => (
            <ComparisonRow key={item.mode} item={item} />
          ))}
        </tbody>
      </table>
    </div>
  );
});
