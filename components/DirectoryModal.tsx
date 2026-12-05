'use client';

import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  Navigation,
  Search,
  X,
} from 'lucide-react';
import {
  BOOTH_SPECS,
  EXPO_ZONES,
  ExpoZone,
} from '@/lib/expo-data';
import { formatDistanceAndEta } from '@/lib/navigation';

interface DirectoryModalProps {
  open: boolean;
  attendeePos: { x: number; z: number };
  visitedIds: string[];
  bookmarkedSessionIds: string[];
  onClose: () => void;
  onWalkToBooth: (boothId: string) => void;
  onOpenBoothDetails: (boothId: string) => void;
}

export function DirectoryModal({
  open,
  attendeePos,
  visitedIds,
  bookmarkedSessionIds,
  onClose,
  onWalkToBooth,
  onOpenBoothDetails,
}: DirectoryModalProps) {
  const [query, setQuery] = useState('');
  const [zone, setZone] = useState<ExpoZone | 'All' | 'Saved'>('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return BOOTH_SPECS.filter((b) => {
      if (zone === 'Saved') {
        const hasSaved = b.sessions.some((s) =>
          bookmarkedSessionIds.includes(s.id)
        );
        if (!hasSaved) return false;
      } else if (zone !== 'All' && b.zone !== zone) {
        return false;
      }
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        b.tagline.toLowerCase().includes(q) ||
        b.zone.toLowerCase().includes(q)
      );
    });
  }, [query, zone, bookmarkedSessionIds]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="Exhibitor Directory and Itinerary"
      className="pointer-events-auto fixed inset-0 z-40 flex items-end justify-center bg-slate-900/45 p-0 sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Exhibitor Directory
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">
              {visitedIds.length} of {BOOTH_SPECS.length} booths visited ·{' '}
              {bookmarkedSessionIds.length} saved sessions
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close exhibitor directory"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search & Filter Controls */}
        <div className="space-y-2.5 border-b border-slate-100 px-5 py-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <label htmlFor="booth-search" className="sr-only">
              Search booths
            </label>
            <input
              id="booth-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search exhibitor, booth code, or topic..."
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
            <button
              type="button"
              onClick={() => setZone('All')}
              className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                zone === 'All'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              All ({BOOTH_SPECS.length})
            </button>
            <button
              type="button"
              onClick={() => setZone('Saved')}
              className={`flex min-h-[38px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                zone === 'Saved'
                  ? 'bg-sky-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              Saved ({bookmarkedSessionIds.length})
            </button>
            {EXPO_ZONES.map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZone(z)}
                className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  zone === z
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {z}
              </button>
            ))}
          </div>
        </div>

        {/* Booth List */}
        <div className="flex-1 divide-y divide-slate-100 overflow-y-auto px-5">
          {filtered.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-slate-700">
                No matching booths found
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Try clearing your search or switching back to All Zones.
              </p>
            </div>
          ) : (
            filtered.map((b) => {
              const dist = Math.hypot(
                b.entrance.x - attendeePos.x,
                b.entrance.z - attendeePos.z
              );
              const { distanceLabel } = formatDistanceAndEta(dist);
              const isVisited = visitedIds.includes(b.id);
              const savedCount = b.sessions.filter((s) =>
                bookmarkedSessionIds.includes(s.id)
              ).length;

              return (
                <div
                  key={b.id}
                  className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onOpenBoothDetails(b.id);
                      onClose();
                    }}
                    className="min-w-0 flex-1 text-left focus-visible:outline-none"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-sm"
                        style={{ backgroundColor: b.accentHex }}
                        aria-hidden="true"
                      />
                      <span className="font-mono font-semibold text-slate-900">
                        {b.code}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{b.zone}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {distanceLabel} away
                      </span>
                      {isVisited && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-700">
                            <Check className="h-3.5 w-3.5" /> Visited
                          </span>
                        </>
                      )}
                      {savedCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-sky-700">
                            {savedCount} saved
                          </span>
                        </>
                      )}
                    </div>
                    <p className="mt-0.5 font-display text-base font-semibold text-slate-900">
                      {b.name}
                    </p>
                    <p className="truncate text-xs text-slate-600">
                      {b.tagline}
                    </p>
                  </button>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onOpenBoothDetails(b.id);
                        onClose();
                      }}
                      className="min-h-[42px] rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                    >
                      Details
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onWalkToBooth(b.id);
                        onClose();
                      }}
                      className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-700"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      Walk Here
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
