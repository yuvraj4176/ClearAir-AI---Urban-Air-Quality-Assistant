import { useMemo, useCallback } from 'react';
import {
  calculateRoomVolume,
  calculateRequiredCADR,
  estimatePurificationTime,
} from '@/lib/aqiCompute';
import type { IAQRoomConfig } from '@/types';

export const TARGET_ACH = 4;
const FALLBACK_NATURAL_ACH = 0.3;
const NO_PURIFIER_TIME_MINS = 999;
const TARGET_PURIFICATION_EFFICIENCY = 0.8;
const MIN_ROOM_AREA_M2 = 4;
const MAX_ROOM_AREA_M2 = 80;
const MAX_CADR_M3H = 600;

function clampFinite(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

/**
 * Computes room volume, target CADR, effective ACH, purification time, and room update handlers.
 */
export function useIaqCalculations(
  rooms: IAQRoomConfig[],
  selectedRoomId: string,
  updateRoom: (roomId: string, updates: Partial<IAQRoomConfig>) => void
) {
  const activeRoom = useMemo(() => rooms.find((r) => r.roomId === selectedRoomId) || rooms[0], [rooms, selectedRoomId]);
  const roomVolumeM3 = useMemo(
    () => calculateRoomVolume(activeRoom.areaSqMeters, activeRoom.ceilingHeightMeters),
    [activeRoom.areaSqMeters, activeRoom.ceilingHeightMeters]
  );
  const requiredCadrM3H = useMemo(() => calculateRequiredCADR(roomVolumeM3, TARGET_ACH), [roomVolumeM3]);
  const effectiveAch = useMemo(
    () => (activeRoom.purifierCadrM3H <= 0 ? FALLBACK_NATURAL_ACH : Math.round((activeRoom.purifierCadrM3H / roomVolumeM3) * 10) / 10),
    [activeRoom.purifierCadrM3H, roomVolumeM3]
  );
  const purificationTimeMins = useMemo(
    () =>
      activeRoom.purifierCadrM3H <= 0
        ? NO_PURIFIER_TIME_MINS
        : estimatePurificationTime(roomVolumeM3, activeRoom.purifierCadrM3H, TARGET_PURIFICATION_EFFICIENCY),
    [roomVolumeM3, activeRoom.purifierCadrM3H]
  );
  const cadrDeficit = useMemo(() => Math.max(0, requiredCadrM3H - activeRoom.purifierCadrM3H), [requiredCadrM3H, activeRoom.purifierCadrM3H]);
  const handleAreaChange = useCallback(
    (area: number) =>
      updateRoom(activeRoom.roomId, {
        areaSqMeters: clampFinite(area, MIN_ROOM_AREA_M2, MAX_ROOM_AREA_M2, activeRoom.areaSqMeters),
      }),
    [activeRoom.roomId, activeRoom.areaSqMeters, updateRoom]
  );
  const handleCadrChange = useCallback(
    (cadr: number) => {
      const safeCadr = clampFinite(cadr, 0, MAX_CADR_M3H, activeRoom.purifierCadrM3H);
      updateRoom(activeRoom.roomId, { purifierCadrM3H: safeCadr, hasAirPurifier: safeCadr > 0 });
    },
    [activeRoom.roomId, activeRoom.purifierCadrM3H, updateRoom]
  );

  return { activeRoom, roomVolumeM3, requiredCadrM3H, effectiveAch, purificationTimeMins, cadrDeficit, handleAreaChange, handleCadrChange };
}
