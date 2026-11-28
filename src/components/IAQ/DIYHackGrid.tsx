import { memo } from 'react';
import { DIY_HACKS } from '@/lib/constants';
import { getStatusPillClass } from '@/components/shared/statusStyles';

/**
 * Displays low-cost, peer-reviewed DIY indoor air purification hack cards.
 */
export const DIYHackGrid = memo(function DIYHackGrid() {
  const costBadgeClass = getStatusPillClass('good');

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <span aria-hidden="true">💡</span> Low-Cost & DIY Indoor Air Purification Hacks
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Peer-reviewed open-source solutions proven to deliver high CADR at minimal household expense.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {DIY_HACKS.map((hack) => (
          <div
            key={hack.id}
            className="bg-slate-900/60 border border-slate-500 rounded-2xl p-5 flex flex-col justify-between gap-3 hover:border-slate-400 transition-all"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-white text-sm">{hack.title}</h3>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${costBadgeClass}`}>
                  {hack.costRating}
                </span>
              </div>
              <div className="text-xs text-emerald-400 font-semibold mt-1">
                Clean Air Output: <bdi dir="ltr">{hack.cadrDelivery}</bdi>
              </div>
              <div className="text-xs text-slate-300 mt-2">
                <strong>Materials:</strong> {hack.materials}
              </div>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">{hack.instructions}</p>
            </div>
            <div className="pt-3 border-t border-slate-600 text-[11px] text-sky-400 font-medium">
              <span aria-hidden="true">🎯</span> {hack.efficiencyBonus}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
});
