'use client';

import React from 'react';
import { Radio, Volume2, VolumeX } from 'lucide-react';
import { RadioSpot } from '@/lib/radio-schedule';

interface ExpoRadioBannerProps {
  spot: RadioSpot | null;
  audioBlocked: boolean;
  hudVisible?: boolean;
  onUnlockAudio: () => void;
  onOpenBooth: (boothId: string) => void;
}

export function ExpoRadioBanner({
  spot,
  audioBlocked,
  hudVisible = false,
  onUnlockAudio,
  onOpenBooth,
}: ExpoRadioBannerProps) {
  if (!spot) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Exhibition Radio Announcement"
      className={`pointer-events-none fixed right-3 left-3 z-20 flex justify-center transition-all sm:top-4 ${
        hudVisible ? 'top-[76px]' : 'top-3'
      }`}
    >
      <div className="pointer-events-auto flex w-full max-w-md min-w-0 items-center gap-2 rounded-2xl border border-slate-200/85 bg-white/92 px-2.5 py-2 shadow-md sm:gap-2.5 sm:px-3">
        {/* Animated Audio Playing Visualizer Bars */}
        <div
          className="flex h-7 w-7 shrink-0 items-center justify-center gap-0.5 rounded-xl bg-sky-600 text-white"
          aria-hidden="true"
        >
          <span className="h-2.5 w-0.5 animate-bounce rounded-full bg-white [animation-delay:0ms]" />
          <span className="h-4 w-0.5 animate-bounce rounded-full bg-white [animation-delay:150ms]" />
          <span className="h-3 w-0.5 animate-bounce rounded-full bg-white [animation-delay:300ms]" />
        </div>

        <button
          type="button"
          onClick={() => onOpenBooth(spot.boothId)}
          className="min-w-0 flex-1 text-left"
        >
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-700">
            <Radio className="h-3 w-3 shrink-0" />
            <span className="truncate">Expo Radio</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0 font-mono">{spot.boothCode}</span>
          </div>
          <p className="truncate text-xs font-medium text-slate-800">
            {spot.announcementText}
          </p>
        </button>

        {audioBlocked ? (
          <button
            type="button"
            onClick={onUnlockAudio}
            aria-label="Turn on sound to listen to exhibition radio"
            className="flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-900 transition-colors hover:bg-amber-200"
          >
            <VolumeX className="h-3.5 w-3.5 shrink-0" />
            <span>Unmute</span>
          </button>
        ) : (
          <span
            className="flex shrink-0 items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-800"
            title="Audio playing — ensure device sound is on"
          >
            <Volume2 className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">On Air</span>
          </span>
        )}
      </div>
    </div>
  );
}
