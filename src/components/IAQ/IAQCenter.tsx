import { memo, useState, useCallback } from 'react';
import { useAppContext } from '@/context/useAppContext';
import { FOCUS_RING_CLASS } from '@/components/shared/uiHelpers';
import { Language, type IAQRoomConfig } from '@/types';
import { WindowSchedule } from './WindowSchedule';
import { DIYHackGrid } from './DIYHackGrid';
import { TARGET_ACH, useIaqCalculations } from './iaqHelpers';

interface RangeSliderFieldProps {
  id: string;
  label: string;
  valueText: string;
  displayValue: string;
  min: string;
  max: string;
  step: string;
  value: number;
  describedBy?: string;
  onChange: (val: number) => void;
}

const RangeSliderField = memo(function RangeSliderField(props: RangeSliderFieldProps) {
  return (
    <div>
      <div className="flex justify-between text-xs font-semibold text-slate-300">
        <label htmlFor={props.id}>{props.label}</label>
        <span className="text-emerald-400 font-bold"><bdi dir="ltr">{props.displayValue}</bdi></span>
      </div>
      <input
        id={props.id}
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        aria-valuetext={props.valueText}
        aria-describedby={props.describedBy}
        onChange={(e) => {
          const val = parseFloat(e.target.value);
          if (Number.isFinite(val)) props.onChange(val);
        }}
        className={`w-full mt-2 min-h-6 accent-emerald-500 cursor-pointer ${FOCUS_RING_CLASS}`}
      />
    </div>
  );
});

const RoomControlsCard = memo(function RoomControlsCard({
  room, hasCadrDeficit, onAreaChange, onCadrChange,
}: {
  room: IAQRoomConfig; hasCadrDeficit: boolean; onAreaChange: (area: number) => void; onCadrChange: (cadr: number) => void;
}) {
  return (
    <div className="lg:col-span-5 bg-slate-800/40 border border-slate-500 rounded-2xl p-4 flex flex-col gap-4">
      <RangeSliderField
        id="room-area-range"
        label="Floor Area:"
        displayValue={`${room.areaSqMeters} m²`}
        valueText={`${room.areaSqMeters} square meters`}
        min="6" max="80" step="1"
        value={room.areaSqMeters}
        onChange={onAreaChange}
      />
      <RangeSliderField
        id="room-cadr-range"
        label="Purifier Clean Air Delivery Rate (CADR):"
        displayValue={`${room.purifierCadrM3H} m³/h`}
        valueText={`${room.purifierCadrM3H} cubic meters per hour`}
        min="0" max="600" step="20"
        value={room.purifierCadrM3H}
        describedBy={hasCadrDeficit ? 'cadr-deficit-alert' : undefined}
        onChange={onCadrChange}
      />
    </div>
  );
});

const IaqMetricsGrid = memo(function IaqMetricsGrid({
  requiredCadrM3H, roomVolumeM3, ceilingHeightMeters, effectiveAch, purifierCadrM3H, purificationTimeMins,
}: {
  requiredCadrM3H: number; roomVolumeM3: number; ceilingHeightMeters: number; effectiveAch: number; purifierCadrM3H: number; purificationTimeMins: number;
}) {
  return (
    <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div className="bg-slate-800/60 border border-slate-500 rounded-2xl p-4 flex flex-col justify-between">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Target CADR (4 ACH)</span>
        <div className="text-2xl font-black text-white mt-2"><bdi dir="ltr">{requiredCadrM3H}</bdi> <span className="text-xs font-normal text-slate-400">m³/h</span></div>
        <p className="text-[11px] text-slate-400 mt-2">Volume: <bdi dir="ltr">{roomVolumeM3} m³</bdi> (<bdi dir="ltr">{ceilingHeightMeters}m</bdi> ceiling).</p>
      </div>
      <div className="bg-slate-800/60 border border-slate-500 rounded-2xl p-4 flex flex-col justify-between">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Effective Air Changes</span>
        <div className="text-2xl font-black text-emerald-400 mt-2"><bdi dir="ltr">{effectiveAch}</bdi> <span className="text-xs font-normal text-slate-400">ACH</span></div>
        <p className="text-[11px] text-slate-400 mt-2">
          {effectiveAch >= TARGET_ACH ? <><span aria-hidden="true">✅</span> Meets hospital-grade clean room target.</> : <><span aria-hidden="true">⚠️</span> Sub-optimal air recycling rate.</>}
        </p>
      </div>
      <div className="bg-slate-800/60 border border-slate-500 rounded-2xl p-4 flex flex-col justify-between">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">80% Clean Time</span>
        <div className="text-2xl font-black text-sky-400 mt-2">{purifierCadrM3H <= 0 ? 'No Purifier' : <bdi dir="ltr">{purificationTimeMins} mins</bdi>}</div>
        <p className="text-[11px] text-slate-400 mt-2">Time required to filter out airborne ambient particles.</p>
      </div>
    </div>
  );
});

const RoomSelectorStrip = memo(function RoomSelectorStrip({
  rooms, selectedRoomId, onSelect,
}: {
  rooms: IAQRoomConfig[]; selectedRoomId: string; onSelect: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {rooms.map((room) => (
        <button
          key={room.roomId}
          type="button"
          aria-pressed={room.roomId === selectedRoomId}
          onClick={() => onSelect(room.roomId)}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${FOCUS_RING_CLASS} ${
            room.roomId === selectedRoomId ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-md shadow-emerald-950/40' : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-500'
          }`}
        >
          {room.roomName}
        </button>
      ))}
    </div>
  );
});

const CadrDeficitNotice = memo(function CadrDeficitNotice({ cadrDeficit }: { cadrDeficit: number }) {
  if (cadrDeficit <= 0) return null;
  return (
    <div id="cadr-deficit-alert" role="status" className="bg-amber-950/40 border border-amber-400 rounded-2xl p-4 flex items-center gap-2 text-xs text-amber-200">
      <span className="text-lg" aria-hidden="true">🛠️</span>
      <div>
        <strong>CADR Deficit Detected:</strong> Your current setup is short by{' '}
        <strong className="text-white"><bdi dir="ltr">{cadrDeficit} m³/h</bdi></strong>. Build a low-cost DIY Corsi-Rosenthal Box to achieve full 4 ACH protection!
      </div>
    </div>
  );
});

/**
 * Indoor Air Quality (IAQ) CADR calculator, window ventilation schedule, and DIY purification hacks.
 */
export const IAQCenter = memo(function IAQCenter() {
  const { rooms, updateRoom, selectedZone, language } = useAppContext();
  const [selectedRoomId, setSelectedRoomId] = useState<string>(rooms[0]?.roomId ?? '');
  const [liveStatus, setLiveStatus] = useState('');
  const iaq = useIaqCalculations(rooms, selectedRoomId, updateRoom);
  const handleSelectRoom = useCallback((id: string) => {
    setSelectedRoomId(id);
    const next = rooms.find((r) => r.roomId === id);
    if (next) setLiveStatus(`Selected ${next.roomName}.`);
  }, [rooms]);

  return (
    <section aria-label="Indoor Air Quality and Low-Cost Hack Center" lang={language !== Language.English ? 'en' : undefined} className="flex flex-col gap-6 fade-in">
      <div role="status" aria-live="polite" className="sr-only">
        {liveStatus || `Target ${iaq.requiredCadrM3H} cubic meters per hour; current effective ${iaq.effectiveAch} ACH.`}
      </div>
      <div className="bg-slate-900/70 border border-slate-500 rounded-3xl p-6 backdrop-blur-md flex flex-col gap-5">
        <div>
          <h1 className="text-xl font-black text-white flex items-center gap-2"><span aria-hidden="true">💨</span> Room CADR & Indoor Air Quality (IAQ) Calculator</h1>
          <p className="text-xs text-slate-400 mt-1">Calculate Clean Air Delivery Rate (CADR) requirements, air changes per hour (ACH), and purification duration.</p>
        </div>
        <RoomSelectorStrip rooms={rooms} selectedRoomId={selectedRoomId} onSelect={handleSelectRoom} />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <RoomControlsCard room={iaq.activeRoom} hasCadrDeficit={iaq.cadrDeficit > 0} onAreaChange={iaq.handleAreaChange} onCadrChange={iaq.handleCadrChange} />
          <IaqMetricsGrid
            requiredCadrM3H={iaq.requiredCadrM3H} roomVolumeM3={iaq.roomVolumeM3} ceilingHeightMeters={iaq.activeRoom.ceilingHeightMeters}
            effectiveAch={iaq.effectiveAch} purifierCadrM3H={iaq.activeRoom.purifierCadrM3H} purificationTimeMins={iaq.purificationTimeMins}
          />
        </div>
        <CadrDeficitNotice cadrDeficit={iaq.cadrDeficit} />
      </div>
      <WindowSchedule currentAqi={selectedZone.aqi} />
      <DIYHackGrid />
    </section>
  );
});
