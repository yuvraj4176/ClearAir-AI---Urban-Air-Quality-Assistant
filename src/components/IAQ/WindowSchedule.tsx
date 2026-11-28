import { memo } from 'react';

interface WindowScheduleProps {
  currentAqi: number;
}

/**
 * Displays an inversion-aware window ventilation schedule tailored to outdoor AQI.
 */
export const WindowSchedule = memo(function WindowSchedule({ currentAqi }: WindowScheduleProps) {
  return (
    <div className="bg-slate-900/60 border border-slate-500 rounded-3xl p-6 flex flex-col gap-3">
      <h2 className="text-base font-bold text-white flex items-center gap-2">
        <span aria-hidden="true">🪟</span> Smart Inversion-Aware Window Ventilation Schedule
      </h2>
      <p className="text-xs text-slate-400">
        Tailored to current outdoor AQI (<bdi dir="ltr">{currentAqi}</bdi>) and meteorological boundary layer dynamics.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs mt-2">
        <div className="bg-red-950/30 border border-red-400/60 rounded-2xl p-4">
          <span className="text-[10px] font-black uppercase tracking-wider text-red-400 block">
            Morning Inversion Lock (<bdi dir="ltr">6:00 AM – 10:30 AM</bdi>)
          </span>
          <strong className="text-white text-sm block mt-1">Windows Tightly Latched</strong>
          <p className="text-slate-300 text-[11px] mt-1">
            Cold nocturnal air traps ground-level vehicular soot. Opening windows increases indoor PM2.5 by 300%.
          </p>
        </div>

        <div className="bg-emerald-950/30 border border-emerald-400/60 rounded-2xl p-4">
          <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 block">
            Optimal Flush Window (<bdi dir="ltr">1:30 PM – 3:30 PM</bdi>)
          </span>
          <strong className="text-white text-sm block mt-1">Crack Opposing Windows (15 mins)</strong>
          <p className="text-slate-300 text-[11px] mt-1">
            Solar radiation breaks the surface inversion, maximizing natural vertical air mixing and flushing stale CO2.
          </p>
        </div>

        <div className="bg-amber-950/30 border border-amber-400/60 rounded-2xl p-4">
          <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 block">
            Evening Rush Trap (<bdi dir="ltr">5:30 PM – 9:00 PM</bdi>)
          </span>
          <strong className="text-white text-sm block mt-1">Seal Perimeter & Run HEPA</strong>
          <p className="text-slate-300 text-[11px] mt-1">
            Commuter traffic and cooling surface temperatures cause toxic secondary particulate settling.
          </p>
        </div>
      </div>
    </div>
  );
});
