'use client';

import React from 'react';
import { Compass, Navigation } from 'lucide-react';
import { BOOTH_SPECS } from '@/lib/expo-data';
import {
  describeHallZone,
  findNearestBoothWithDistance,
  formatCompassHeading,
  formatDistanceAndEta,
  Vec2,
} from '@/lib/navigation';

interface NavigationHudProps {
  attendee: { x: number; z: number; yaw: number };
  remainingDistance: number;
  activePath: Vec2[];
}

export function NavigationHud({
  attendee,
  remainingDistance,
  activePath,
}: NavigationHudProps) {
  const { cardinal, degrees } = formatCompassHeading(attendee.yaw);
  const zoneLabel = describeHallZone(attendee);
  const nearest = findNearestBoothWithDistance(attendee, BOOTH_SPECS);
  const { distanceLabel, etaLabel } = formatDistanceAndEta(remainingDistance);

  return (
    <aside
      aria-label="Navigation Telemetry HUD"
      className="pointer-events-none fixed top-3 left-3 z-20 flex flex-col gap-1.5 rounded-2xl border border-slate-200/80 bg-white/88 px-3.5 py-2.5 text-slate-900 shadow-sm sm:top-4 sm:left-4"
    >
      <div className="flex items-center gap-2.5 text-xs">
        <span className="flex items-center gap-1 font-mono font-semibold text-sky-700 tabular-nums">
          <Compass className="h-3.5 w-3.5" />
          {cardinal} · {degrees}°
        </span>
        <span className="text-slate-300" aria-hidden="true">
          |
        </span>
        <span className="font-semibold text-slate-800">{zoneLabel}</span>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 tabular-nums">
        <span className="font-mono">
          X {attendee.x.toFixed(1)}m · Z {attendee.z.toFixed(1)}m
        </span>
        {nearest && (
          <>
            <span aria-hidden="true">·</span>
            <span>
              Nearest:{' '}
              <strong className="font-semibold text-slate-800">
                {nearest.booth.code}
              </strong>{' '}
              ({Math.round(nearest.distance)}m)
            </span>
          </>
        )}
      </div>

      {activePath.length > 1 && (
        <div className="flex items-center gap-1.5 border-t border-slate-200/70 pt-1.5 text-[11px] font-semibold text-sky-700 tabular-nums">
          <Navigation className="h-3 w-3" />
          <span>
            Route Active: {distanceLabel} · {etaLabel}
          </span>
        </div>
      )}
    </aside>
  );
}
