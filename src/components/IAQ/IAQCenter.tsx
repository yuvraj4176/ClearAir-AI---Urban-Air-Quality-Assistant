import { memo, useState } from 'react';
import { useAppContext } from '@/context/useAppContext';
import type { IAQRoomConfig } from '@/types';
import { WindowSchedule } from './WindowSchedule';
import { DIYHackGrid } from './DIYHackGrid';
import { TARGET_ACH, useIaqCalculations } from './iaqHelpers';

interface RoomControlsProps {
  room: IAQRoomConfig;
  onAreaChange: (area: number) => void;
  onCadrChange: (cadr: number) => void;
}

const RoomControlsCard = memo(function RoomControlsCard({ room, onAreaChange, onCadrChange }: RoomControlsProps) {
  return (
    <div className="lg:col-span-5 bg-slate-800/40 border border-slate-700/50 rounded-2xl p-4 flex flex-col gap-4">
      <div>
        <div className="flex justify-between text-xs font-semibold text-slate-300">
          <label htmlFor="room-area-range">Floor Area:</label>
          <span className="text-emerald-400 font-bold">{room.areaSqMeters} m²</span>
        </div>
        <input
          id="room-area-range"
          type="range"
          min="6"
          max="80"
          step="1"
          value={room.areaSqMeters}
          onChange={(e) => {
            const val = parseFloat(e.target.value);
            if (Number.isFinite(val)) onAreaChange(val);
          }}
          className="w-full mt-2 accent-emerald-500 cursor-pointer"
        />
      </div>
      <div>
        <div className="flex justify-between text-xs font-semibold text-slate-300">
          <label htmlFor="room-cadr-range">Purifier Clean Air Delivery Rate (CADR):</label>
          <span className="text-emerald-400 font-bold">{room.purifierCadrM3H} m³/h</span>
        </div>
        <input
          id="room-cadr-range"
          type="range"
          min="0"
          max="600"
          step="20"
          value={room.purifierCadrM3H}
          onChange={(e) => {
            const val = parseFloat(e.target.value);
            if (Number.isFinite(val)) onCadrChange(val);
          }}
          className="w-full mt-2 accent-emerald-500 cursor-pointer"
        />
      </div>
    </div>
  );
});

const IaqMetricsGrid = memo(function IaqMetricsGrid({
  requiredCadrM3H,
  roomVolumeM3,
  ceilingHeightMeters,
  effectiveAch,
  purifierCadrM3H,
  purificationTimeMins,
}: {
  requiredCadrM3H: number;
  roomVolumeM3: number;
  ceilingHeightMeters: number;
  effectiveAch: number;
  purifierCadrM3H: number;
  purificationTimeMins: number;
}) {
  return (
    <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-4 flex flex-col justify-between">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Target CADR (4 ACH)</span>
        <div className="text-2xl font-black text-white mt-2">
          {requiredCadrM3H} <span className="text-xs font-normal text-slate-400">m³/h</span>
        </div>
        <p className="text-[11px] text-slate-400 mt-2">Volume: {roomVolumeM3} m³ ({ceilingHeightMeters}m ceiling).</p>
      </div>
      <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-4 flex flex-col justify-between">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Effective Air Changes</span>
        <div className="text-2xl font-black text-emerald-400 mt-2">
          {effectiveAch} <span className="text-xs font-normal text-slate-400">ACH</span>
        </div>
        <p className="text-[11px] text-slate-400 mt-2">
          {effectiveAch >= TARGET_ACH ? '✅ Meets hospital-grade clean room target.' : '⚠️ Sub-optimal air recycling rate.'}
        </p>
      </div>
      <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-4 flex flex-col justify-between">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">80% Clean Time</span>
        <div className="text-2xl font-black text-sky-400 mt-2">
          {purifierCadrM3H <= 0 ? 'No Purifier' : `${purificationTimeMins} mins`}
        </div>
        <p className="text-[11px] text-slate-400 mt-2">Time required to filter out airborne ambient particles.</p>
      </div>
    </div>
  );
});

const RoomSelectorStrip = memo(function RoomSelectorStrip({
  rooms,
  selectedRoomId,
  onSelect,
}: {
  rooms: IAQRoomConfig[];
  selectedRoomId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {rooms.map((room) => (
        <button
          key={room.roomId}
          type="button"
          aria-pressed={room.roomId === selectedRoomId}
          onClick={() => onSelect(room.roomId)}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
            room.roomId === selectedRoomId ? 'bg-emerald-700 text-white shadow-md shadow-emerald-950/40' : 'bg-slate-800 text-slate-300 hover:bg-slate-700/70'
          }`}
        >
          {room.roomName}
        </button>
      ))}
    </div>
  );
});

/**
 * Indoor Air Quality (IAQ) CADR calculator, window ventilation schedule, and DIY purification hacks.
 */
export const IAQCenter = memo(function IAQCenter() {
  const { rooms, updateRoom, selectedZone } = useAppContext();
  const [selectedRoomId, setSelectedRoomId] = useState<string>(rooms[0]?.roomId ?? '');
  const iaq = useIaqCalculations(rooms, selectedRoomId, updateRoom);

  return (
    <section aria-label="Indoor Air Quality and Low-Cost Hack Center" className="flex flex-col gap-6 fade-in">
      <div className="bg-slate-900/70 border border-slate-700/50 rounded-3xl p-6 backdrop-blur-md flex flex-col gap-5">
        <div>
          <h1 className="text-xl font-black text-white flex items-center gap-2">
            <span aria-hidden="true">💨</span> Room CADR & Indoor Air Quality (IAQ) Calculator
          </h1>
          <p className="text-xs text-slate-400 mt-1">Calculate Clean Air Delivery Rate (CADR) requirements, air changes per hour (ACH), and purification duration.</p>
        </div>
        <RoomSelectorStrip rooms={rooms} selectedRoomId={selectedRoomId} onSelect={setSelectedRoomId} />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <RoomControlsCard room={iaq.activeRoom} onAreaChange={iaq.handleAreaChange} onCadrChange={iaq.handleCadrChange} />
          <IaqMetricsGrid
            requiredCadrM3H={iaq.requiredCadrM3H}
            roomVolumeM3={iaq.roomVolumeM3}
            ceilingHeightMeters={iaq.activeRoom.ceilingHeightMeters}
            effectiveAch={iaq.effectiveAch}
            purifierCadrM3H={iaq.activeRoom.purifierCadrM3H}
            purificationTimeMins={iaq.purificationTimeMins}
          />
        </div>
        {iaq.cadrDeficit > 0 && (
          <div className="bg-amber-950/40 border border-amber-500/50 rounded-2xl p-4 flex items-center gap-2 text-xs text-amber-200">
            <span className="text-lg" aria-hidden="true">🛠️</span>
            <div><strong>CADR Deficit Detected:</strong> Your current setup is short by <strong className="text-white">{iaq.cadrDeficit} m³/h</strong>. Build a low-cost DIY Corsi-Rosenthal Box to achieve full 4 ACH protection!</div>
          </div>
        )}
      </div>
      <WindowSchedule currentAqi={selectedZone.aqi} />
      <DIYHackGrid />
    </section>
  );
});
